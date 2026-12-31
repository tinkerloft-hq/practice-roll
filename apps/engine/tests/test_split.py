import pytest

torch = pytest.importorskip("torch", reason="CI installs no models")

from practice_roll import split


def test_overlapping_pieces_join_back_into_the_same_sound():
    x = torch.rand(2, 2750) - .5
    seen = []

    def run(piece):
        seen.append(piece.shape[-1])
        return torch.stack([piece, piece * 2])

    out = split._chunks(x, run, 1000)
    assert set(seen) == {1000}
    assert torch.allclose(out, torch.stack([x, x * 2]), atol=1e-5)
