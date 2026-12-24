<script lang="ts">
  import { onMount } from "svelte";
  import { m } from "#lib/paraglide/messages.js";
  import type { Player } from "#lib/player.svelte.js";
  import { drawOverview, drawRoll, gutter, inOrder } from "#lib/roll.js";

  let { player }: { player: Player } = $props();

  let roll: HTMLCanvasElement;
  let overview: HTMLCanvasElement;
  let redraw = $state(0);
  const again = () => redraw++;

  $effect(() => {
    void redraw;
    drawRoll(roll, player);
    drawOverview(overview, player);
  });

  onMount(() => {
    const resize = new ResizeObserver(again);
    resize.observe(roll);
    const theme = new MutationObserver(again);
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    void document.fonts.ready.then(again);
    return () => {
      resize.disconnect();
      theme.disconnect();
    };
  });

  const timeAt = (event: PointerEvent) => {
    const box = roll.getBoundingClientRect();
    const x = Math.max(gutter, Math.min(box.width, event.clientX - box.left)) - gutter;
    return Math.max(
      0,
      Math.min(player.song.duration, player.view + (x / (box.width - gutter)) * player.span),
    );
  };

  function press(event: PointerEvent) {
    if (event.button !== 0) return;
    roll.setPointerCapture(event.pointerId);
    player.drag = [timeAt(event), timeAt(event)];
  }

  function move(event: PointerEvent) {
    if (player.drag) player.drag = [player.drag[0], timeAt(event)];
  }

  function release() {
    if (!player.drag) return;
    const range = inOrder(player.drag);
    player.drag = null;
    const { loop } = player;
    if (range[1] - range[0] > 0.15) player.loop = range;
    else if (loop && (range[0] < loop[0] || range[0] > loop[1])) player.loop = null;
    player.seek(range[0]);
  }

  function jump(event: MouseEvent) {
    const box = overview.getBoundingClientRect();
    const time = ((event.clientX - box.left) / box.width) * player.song.duration;
    player.loop = null;
    player.view = Math.max(0, Math.min(time - player.span / 4, player.song.duration - player.span));
    player.seek(time);
  }
</script>

<canvas
  bind:this={overview}
  class="mb-2 block h-9 w-full cursor-pointer rounded-md bg-muted"
  aria-hidden="true"
  onclick={jump}
></canvas>
<canvas
  bind:this={roll}
  class="block h-95 w-full cursor-crosshair touch-pan-y rounded-md lg:h-[clamp(360px,calc(100dvh-330px),680px)]"
  aria-label={m.piano_roll()}
  onpointerdown={press}
  onpointermove={move}
  onpointerup={release}
  onpointercancel={() => (player.drag = null)}
></canvas>
