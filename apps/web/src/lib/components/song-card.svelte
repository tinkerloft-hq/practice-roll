<script lang="ts">
  import { onMount } from "svelte";
  import { m } from "#lib/paraglide/messages.js";
  import { type Colors, drawPreview, watchColors } from "#lib/roll.js";
  import { clock, type Song, trackOf } from "#lib/song.js";
  import Icon from "./icon.svelte";

  let { song, onremove }: { song: Song; onremove: () => void } = $props();

  let canvas: HTMLCanvasElement;
  let width = $state(0);
  let colors = $state.raw<Colors | null>(null);

  const tracks = $derived.by(() => {
    const ids = new Set([song, ...song.sections].flatMap((s) => s.parts.map((p) => p.id)));
    return [...ids].map((id) => [id, trackOf(song, id)] as const);
  });

  $effect(() => {
    if (colors && width > 0) drawPreview(canvas, song, tracks, colors);
  });

  onMount(() => watchColors(canvas, (read) => (colors = read)));
</script>

<li class="group relative">
  <a
    href="#{song.id}"
    class="grid overflow-hidden rounded-xl border bg-card outline-offset-2 transition-colors hover:border-ring focus-visible:outline-2 focus-visible:outline-ring"
  >
    <canvas bind:this={canvas} bind:clientWidth={width} class="block h-30 w-full bg-background p-3"
    ></canvas>
    <span class="grid gap-0.5 border-t py-3 pr-14 pl-4">
      <span class="truncate font-medium">{song.title}</span>
      <span class="text-sm text-muted-foreground tabular-nums">{clock(song.duration)}</span>
    </span>
  </a>
  <button
    type="button"
    class="absolute right-2 bottom-3 grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
    aria-label={m.remove_named({ title: song.title })}
    title={m.remove_song()}
    onclick={onremove}><Icon name="trash" /></button
  >
</li>
