"""Faster and smaller DeFormer inference. Same maths: on bench/, scores match the original code (bench/README.md)."""
import torch
import torch.nn.functional as F
from deformer.model.deformer import DeFormer
from deformer.model.layers import JointAttention, ResidualAttention, ResidualMLP

ROWS = 4          # attention rows per step on a laptop
TOKENS = 65536    # MLP tokens per step on a laptop


def _turn(x, norm, cos, sin):
    """RMS norm and rotary embedding in one pass over memory."""
    s = norm.scale.float()
    swapped = s.view(-1, 2).flip(-1).flatten()
    sign = torch.tensor([-1., 1.], device=s.device).repeat(len(s) // 2)
    size = torch.linalg.vector_norm(x, dim=-1, keepdim=True, dtype=torch.float32)
    gain = torch.rsqrt(size.square() / x.shape[-1] + norm.eps).to(x.dtype)
    y = x * (cos * s).to(x.dtype)
    y.addcmul_(x.unflatten(-1, (-1, 2)).flip(-1).flatten(-2), (sin * swapped * sign).to(x.dtype))
    return y.mul_(gain)


def _attention(self, x, ids):
    B, L, C = x.shape
    q, k, v = self.qkv(x).view(B, L, 3, self.num_heads, self.head_dim).permute(2, 0, 3, 1, 4)
    with torch.autocast(x.device.type, enabled=False):
        cos, sin = self.rope(ids)
        q, k = _turn(q, self.q_norm, cos, sin), _turn(k, self.k_norm, cos, sin)
    return self.out(F.scaled_dot_product_attention(q, k, v).transpose(1, 2).reshape(B, L, C))


# In place is safe below: every caller passes a tensor it never reads again.
def _attn_by_rows(self, x):
    for p in x.split(ROWS):
        p += self.attn(self.norm(p), self.ids)
    return x


def _mlp_by_tokens(self, x):
    flat = x.reshape(-1, x.shape[-1])
    for p in flat.split(TOKENS):
        p += self.mlp(self.norm(p))
    return flat.view(x.shape)


def _axial(block, h):
    """AxialJointBlock on h [K, Fr, T, C], updated in place."""
    K, Fr, T, C = h.shape
    for i in range(0, Fr, ROWS):
        rows = h[:, i:i + ROWS]                                        # [K, r, T, C]
        y = block.time_attn(rows.permute(1, 0, 2, 3).reshape(-1, K * T, C))
        h[:, i:i + ROWS] = y.view(-1, K, T, C).permute(1, 0, 2, 3)
    for i in range(0, T, ROWS):
        rows = h[:, :, i:i + ROWS]                                     # [K, Fr, r, C]
        y = block.freq_attn(rows.permute(2, 0, 1, 3).reshape(-1, K * Fr, C))
        h[:, :, i:i + ROWS] = y.view(-1, K, Fr, C).permute(1, 2, 0, 3)
    for k in range(K):
        h[k] = block.mlp(h[k])


def _decode_one(self, x, levels, k):
    for i, (fusion, up, (skip, sizes, sizes_in)) in enumerate(zip(self.fusions, self.upsamplers, reversed(levels))):
        x = fusion(x, skip)
        x = up.slots[k](x, sizes, sizes_in) if i == len(self.fusions) - 1 else up(x, sizes, sizes_in)
    return x


def _forward_small(self, mix, additivity_mask=None):
    assert mix.shape[0] == 1 and additivity_mask is None
    L, b = mix.shape[-1], self.bottleneck
    sync = torch.mps.synchronize if mix.device.type == "mps" else (lambda: None)   # lets Metal free buffers
    spec = self._stft(torch.nn.functional.pad(mix, (0, self.cfg.stft_padding())))
    with torch.autocast(mix.device.type, dtype=torch.bfloat16, enabled=mix.device.type == "mps"):
        latent, levels = self._encode(spec)
        z = latent[0].permute(1, 2, 0)                                 # [Fr, T, C]
        h = b.expand(z).view(*z.shape[:2], b.n_slots, b.width).permute(2, 0, 1, 3) + b.embed
        h = h.contiguous()
        for block in b.blocks:
            _axial(block, h)
            sync()
        out = []
        for k in range(b.n_slots):
            s = b.contract(h[k]) * b.affine_scale[k] + b.affine_shift[k]
            out.append(_decode_one(self, s.permute(2, 0, 1)[None], levels, k).float())
            sync()
    return self._istft(torch.cat(out), 1)[..., :L]


def enable(device):
    JointAttention.forward = _attention
    if device == "cuda":
        ResidualAttention.forward = lambda self, x: self.attn(self.norm(x), self.ids).add_(x)
        ResidualMLP.forward = lambda self, x: self.mlp(self.norm(x)).add_(x)
        return
    ResidualAttention.forward, ResidualMLP.forward, DeFormer.forward = _attn_by_rows, _mlp_by_tokens, _forward_small
    if device == "mps":
        torch.mps.set_per_process_memory_fraction(min(1., 7 * 2**30 / torch.mps.recommended_max_memory()))
