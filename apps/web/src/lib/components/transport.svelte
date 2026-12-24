<script lang="ts">
  import { m } from "#lib/paraglide/messages.js";
  import type { Player } from "#lib/player.svelte.js";
  import { clock } from "#lib/song.js";
  import Icon from "./icon.svelte";

  let { player }: { player: Player } = $props();
</script>

<div class="mt-2 flex items-center gap-1.5 @2xl:gap-3.5">
  <button
    type="button"
    class={[
      "grid size-12 shrink-0 place-items-center @2xl:size-13 rounded-full bg-primary text-primary-foreground transition-transform hover:bg-primary/90 active:scale-95",
      player.playing && !player.moving && "loading",
    ]}
    aria-label={player.playing ? m.pause() : m.play()}
    onclick={() => player.toggle()}
  >
    <Icon name={player.playing ? "pause" : "play"} class="size-6" />
  </button>
  <button
    type="button"
    class="grid h-11 w-9 shrink-0 place-items-center rounded-lg hover:bg-muted"
    aria-label={m.to_start()}
    title={m.to_start()}
    onclick={() => player.seek(player.looping ? player.loop[0] : 0)}
  >
    <Icon name="start" />
  </button>
  <output class="text-base font-medium tabular-nums">
    {clock(player.time)}
    <span class="hidden font-normal text-muted-foreground @2xl:inline">
      / {clock(player.song.duration)}
    </span>
  </output>
  <div class="ml-auto flex rounded-lg bg-muted p-0.75" role="group" aria-label={m.speed()}>
    {#each [0.5, 0.75, 1] as speed (speed)}
      <button
        type="button"
        class="h-9.5 rounded-md px-1.5 text-[0.8125rem] font-medium text-muted-foreground tabular-nums aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs @2xl:px-3 @2xl:text-sm"
        aria-pressed={player.speed === speed}
        onclick={() => player.setSpeed(speed)}>{speed * 100}%</button
      >
    {/each}
  </div>
  <button
    type="button"
    class="flex h-11 shrink-0 items-center gap-2 rounded-lg bg-muted px-3 text-sm font-medium hover:bg-secondary aria-pressed:bg-primary aria-pressed:text-primary-foreground @2xl:px-3.5"
    aria-pressed={player.looping}
    aria-label={m.loop()}
    title={m.loop_hint()}
    onclick={() => player.toggleLoop()}
  >
    <Icon name="loop" />
    <span class="hidden @2xl:inline">{m.loop()}</span>
  </button>
</div>
