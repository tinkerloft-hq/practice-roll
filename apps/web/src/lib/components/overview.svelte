<script lang="ts">
  import { onMount } from "svelte";
  import type { Player } from "#lib/player.svelte.js";
  import { m } from "#lib/paraglide/messages.js";
  import { type Colors, drawOverview, watchColors } from "#lib/roll.js";
  import { clock } from "#lib/song.js";

  let { player }: { player: Player } = $props();

  let canvas: HTMLCanvasElement;
  let width = $state(0);
  let colors = $state.raw<Colors | null>(null);

  $effect(() => {
    if (colors && width > 0) drawOverview(canvas, player, colors);
  });

  onMount(() => watchColors(canvas, (read) => (colors = read)));

  const to = (event: PointerEvent) =>
    player.seek((event.offsetX / canvas.clientWidth) * player.song.duration);
</script>

<canvas
  bind:this={canvas}
  bind:clientWidth={width}
  class="block h-8 w-full cursor-pointer touch-none @2xl:h-10"
  role="slider"
  tabindex="0"
  aria-label={m.position()}
  aria-valuemin={0}
  aria-valuemax={Math.round(player.song.duration)}
  aria-valuenow={Math.round(player.time)}
  aria-valuetext={clock(player.time)}
  onpointerdown={(event) => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    to(event);
  }}
  onpointermove={(event) => {
    if (canvas.hasPointerCapture(event.pointerId)) to(event);
  }}
></canvas>
