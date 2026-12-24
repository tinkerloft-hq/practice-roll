<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { prefersReducedMotion } from "svelte/motion";
  import { m } from "#lib/paraglide/messages.js";
  import type { Player, Range } from "#lib/player.svelte.js";
  import { aim, type Colors, drawRoll, layout, ruler, watchColors } from "#lib/roll.js";
  import { tone, warmPiano } from "#lib/sound.js";
  import Icon from "./icon.svelte";

  let { player, embedded }: { player: Player; embedded: boolean } = $props();

  type Hold =
    | {
        kind: "pan";
        x: number;
        y: number;
        time: number;
        top: number;
        resume: boolean;
        moved: boolean;
      }
    | { kind: "edge"; edge: 0 | 1 }
    | { kind: "ruler"; x: number; time: number; moved: boolean }
    | { kind: "keys"; midi: number }
    | { kind: "pinch"; apart: number; span: number };

  const spans: Range = [2.5, 30];
  let roll: HTMLCanvasElement;
  let size = $state.raw({ width: 0, height: 0 });
  let colors = $state.raw<Colors | null>(null);
  let span = $state(10);
  let top = $state(78);
  let tapped = $state<number | null>(null);
  let cursor = $state("grab");
  let hold: Hold | null = null;
  const fingers = new Map<number, Range>();

  const clamp = (value: number, [low, high]: Range) => Math.max(low, Math.min(high, value));
  const place = $derived(layout(size.width, size.height, player.time, { span, top, tapped }));
  const line = $derived(player.selected ? (player.tracks.get(player.selected) ?? []) : []);
  const moveTop = (to: number) => (top = clamp(to, [21 + place.rows, 108]));

  $effect(() => {
    if (colors && size.width > 0) drawRoll(roll, player, { span, top, tapped }, colors);
  });

  let glide = 0;
  function showLine() {
    cancelAnimationFrame(glide);
    const target = clamp(aim(line, player.time, span, place.rows), [21 + place.rows, 108]);
    const step = () => {
      const left = target - top;
      if (prefersReducedMotion.current || Math.abs(left) < 0.03) return void (top = target);
      top += left * 0.16;
      glide = requestAnimationFrame(step);
    };
    step();
  }

  $effect(() => {
    void player.selected;
    if (size.width > 0) untrack(showLine);
  });

  const next = $derived(
    line.find(([start, end]) => end > player.time && start < player.time + span / 3)?.[2],
  );
  $effect(() => {
    if (next === undefined || !player.playing || hold) return;
    if (untrack(() => next > top - 1 || next < top - place.rows + 2)) untrack(showLine);
  });

  onMount(() => {
    const resize = new ResizeObserver(() => {
      const first = size.width === 0;
      size = { width: roll.clientWidth, height: roll.clientHeight };
      if (!first) return;
      span = place.narrow ? 6 : 10;
      top = aim(line, player.time, span, place.rows);
    });
    resize.observe(roll);
    warmPiano();
    const unwatch = watchColors(roll, (read) => (colors = read));
    return () => {
      cancelAnimationFrame(glide);
      resize.disconnect();
      unwatch();
    };
  });

  let fade: ReturnType<typeof setTimeout>;
  function tap(midi: number) {
    void tone(midi);
    tapped = midi;
    clearTimeout(fade);
    fade = setTimeout(() => (tapped = null), 450);
  }

  const zoom = (by: number) => (span = clamp(span * by, spans));
  const inSong = (time: number) => clamp(time, [0, player.song.duration]);
  const edgeAt = (x: number) => {
    if (!player.looping) return null;
    const near = ([0, 1] as const).filter((edge) => Math.abs(place.x(player.loop[edge]) - x) < 14);
    return near[0] ?? null;
  };
  const apart = () => {
    const [a, b] = [...fingers.values()];
    return a && b ? Math.max(30, Math.hypot(a[0] - b[0], a[1] - b[1])) : null;
  };

  function press(event: PointerEvent) {
    if (event.button !== 0) return;
    roll.setPointerCapture(event.pointerId);
    cancelAnimationFrame(glide);
    const { offsetX: x, offsetY: y } = event;
    fingers.set(event.pointerId, [x, y]);
    const between = apart();
    if (between) hold = { kind: "pinch", apart: between, span };
    else if (x < place.keys) {
      if (y < ruler) return;
      hold = { kind: "keys", midi: place.midiAt(y) };
      tap(hold.midi);
    } else if (y < ruler) {
      const edge = edgeAt(x);
      hold =
        edge === null
          ? { kind: "ruler", x, time: inSong(place.timeAt(x)), moved: false }
          : { kind: "edge", edge };
    } else {
      const { time, playing: resume } = player;
      hold = { kind: "pan", x, y, time, top, resume, moved: false };
    }
  }

  function move(event: PointerEvent) {
    const { offsetX: x, offsetY: y } = event;
    if (!hold) {
      if (x < place.keys) cursor = "pointer";
      else if (y < ruler) cursor = edgeAt(x) === null ? "text" : "ew-resize";
      else cursor = "grab";
      return;
    }
    fingers.set(event.pointerId, [x, y]);
    if (hold.kind === "pinch") {
      const between = apart();
      if (between) span = clamp((hold.span * hold.apart) / between, spans);
    } else if (hold.kind === "pan") {
      if (!hold.moved && Math.hypot(x - hold.x, y - hold.y) < 5) return;
      if (!hold.moved && hold.resume) player.halt();
      hold.moved = true;
      cursor = "grabbing";
      player.time = inSong(hold.time - (x - hold.x) / place.perSecond);
      moveTop(hold.top + (y - hold.y) / place.row);
    } else if (hold.kind === "keys") {
      const midi = place.midiAt(y);
      if (midi !== hold.midi) tap(midi);
      hold.midi = midi;
    } else if (hold.kind === "edge") {
      const at = inSong(place.timeAt(x));
      const [from, to] = player.loop;
      const range: Range = hold.edge === 0 ? [at, to] : [from, at];
      if (range[1] - range[0] > 0.3) player.loop = range;
    } else if (hold.moved || Math.abs(x - hold.x) > 6) {
      hold.moved = true;
      const at = inSong(place.timeAt(x));
      if (Math.abs(at - hold.time) < 0.3) return;
      player.loop = [Math.min(at, hold.time), Math.max(at, hold.time)];
      player.looping = true;
    }
  }

  function release(event: PointerEvent) {
    fingers.delete(event.pointerId);
    const done = hold;
    hold = null;
    cursor = "grab";
    if (!done) return;
    if (done.kind === "pan" && done.moved) {
      player.seek(player.time);
      if (done.resume) void player.play();
    } else if (done.kind === "pan" && event.type === "pointerup") {
      const time = place.timeAt(done.x);
      const midi = place.midiAt(done.y);
      const hit = [...player.tracks].some(
        ([id, notes]) =>
          (id === player.selected || player.audible(id)) &&
          notes.some((n) => n[2] === midi && n[0] <= time + 0.05 && n[1] >= time - 0.05),
      );
      if (hit) tap(midi);
    } else if (done.kind === "ruler" && !done.moved) player.seek(done.time);
    else if (done.kind === "ruler" || done.kind === "edge") player.repeat(player.loop);
  }

  function wheel(event: WheelEvent) {
    const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    if (embedded && !event.ctrlKey && !sideways) return;
    event.preventDefault();
    cancelAnimationFrame(glide);
    if (event.ctrlKey) zoom(Math.exp(event.deltaY * 0.01));
    else if (sideways) player.seek(player.time + event.deltaX / place.perSecond);
    else moveTop(top - event.deltaY / place.row / 2);
  }

  const wheeled = (node: HTMLCanvasElement) => {
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  };
</script>

<div class="relative size-full">
  <canvas
    bind:this={roll}
    {@attach wheeled}
    class={["absolute inset-0 block size-full", embedded ? "touch-pan-y" : "touch-none"]}
    style:cursor
    aria-label={m.roll_label()}
    onpointerdown={press}
    onpointermove={move}
    onpointerup={release}
    onpointercancel={release}
  ></canvas>
  <div
    class="absolute right-3 bottom-3 hidden overflow-hidden rounded-lg border bg-background @2xl:flex"
  >
    <button
      type="button"
      class="grid h-9 w-9.5 place-items-center hover:bg-muted"
      aria-label={m.zoom_out()}
      title={m.zoom_out()}
      onclick={() => zoom(1 / 0.7)}><Icon name="minus" /></button
    >
    <button
      type="button"
      class="grid h-9 w-9.5 place-items-center hover:bg-muted"
      aria-label={m.zoom_in()}
      title={m.zoom_in()}
      onclick={() => zoom(0.7)}><Icon name="plus" /></button
    >
  </div>
</div>
