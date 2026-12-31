<script lang="ts">
  import { onMount } from "svelte";
  import { partLabel } from "#lib/labels.js";
  import { m } from "#lib/paraglide/messages.js";
  import type { Player, Range } from "#lib/player.svelte.js";
  import { type Colors, drawPart, watchColors } from "#lib/roll.js";
  import type { Part } from "#lib/song.js";

  let { player, part }: { player: Player; part: Part } = $props();

  type Hold =
    { kind: "edge"; edge: 0 | 1 } | { kind: "press"; x: number; time: number; moved: boolean };

  let canvas: HTMLCanvasElement;
  let width = $state(0);
  let colors = $state.raw<Colors | null>(null);
  let overEdge = $state(false);
  let hold: Hold | null = null;

  $effect(() => {
    if (!colors || width === 0) return;
    const { stretch, time, looping, loop } = player;
    const view = { stretch, time, looping, loop, audible: player.audible(part.id) };
    drawPart(canvas, view, part, colors);
  });

  onMount(() => watchColors(canvas, (read) => (colors = read)));

  const timeAt = (x: number) => {
    const [from, to] = player.stretch;
    return Math.max(from, Math.min(to, from + (x / width) * (to - from)));
  };
  const edgeAt = (x: number) => {
    if (!player.looping) return null;
    const [from, to] = player.stretch;
    const place = (time: number) => ((time - from) / (to - from)) * width;
    return ([0, 1] as const).find((edge) => Math.abs(place(player.loop[edge]) - x) < 10) ?? null;
  };

  function press(event: PointerEvent) {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    const x = event.offsetX;
    const edge = edgeAt(x);
    hold =
      edge === null ? { kind: "press", x, time: timeAt(x), moved: false } : { kind: "edge", edge };
  }

  function move(event: PointerEvent) {
    const x = event.offsetX;
    if (!hold) return void (overEdge = edgeAt(x) !== null);
    const at = timeAt(x);
    if (hold.kind === "edge") {
      const [from, to] = player.loop;
      const range: Range = hold.edge === 0 ? [at, to] : [from, at];
      if (range[1] - range[0] > 0.3) player.loop = range;
    } else if (hold.moved || Math.abs(x - hold.x) > 6) {
      if (Math.abs(at - hold.time) < 0.3) return;
      hold.moved = true;
      player.loop = [Math.min(at, hold.time), Math.max(at, hold.time)];
      player.looping = true;
    }
  }

  function release(event: PointerEvent) {
    const done = hold;
    hold = null;
    if (!done) return;
    if (done.kind === "edge" || done.moved) player.repeat(player.loop);
    else if (event.type === "pointerup") player.seek(done.time);
  }
</script>

<canvas
  bind:this={canvas}
  bind:clientWidth={width}
  class={["block h-14 w-full touch-pan-y", overEdge ? "cursor-ew-resize" : "cursor-pointer"]}
  aria-label={m.wave_label({ part: partLabel(part.id) })}
  onpointerdown={press}
  onpointermove={move}
  onpointerup={release}
  onpointercancel={release}
></canvas>
