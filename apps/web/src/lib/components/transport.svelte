<script lang="ts">
  import { m } from "#lib/paraglide/messages.js";
  import type { Player } from "#lib/player.svelte.js";
  import { clock } from "#lib/song.js";
  import Icon from "./icon.svelte";

  let { player }: { player: Player } = $props();

  const speeds = [0.5, 0.75, 1];
  const keys = Array.from({ length: 13 }, (_, i) => 6 - i);
</script>

<div class="mt-2 flex items-center gap-1 @2xl:gap-3.5">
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
  <select
    class="control ml-auto h-11 w-16 px-1 tabular-nums @2xl:hidden"
    aria-label={m.speed()}
    value={player.speed}
    onchange={(event) => player.setSpeed(Number(event.currentTarget.value))}
  >
    {#each speeds as speed (speed)}<option value={speed}>{speed * 100}%</option>{/each}
  </select>
  <select
    class="control h-11 w-17 px-1 tabular-nums @2xl:order-1 @2xl:w-auto @2xl:px-2.5"
    aria-label={m.key_change()}
    title={m.key_hint()}
    value={player.key}
    onchange={(event) => player.setKey(Number(event.currentTarget.value))}
  >
    {#each keys as key (key)}
      <option value={key}
        >{m.key_by({ steps: key > 0 ? `+${key}` : `${key}`.replace("-", "−") })}</option
      >
    {/each}
  </select>
  <div
    class="ml-auto hidden rounded-lg bg-muted p-0.75 @2xl:flex"
    role="group"
    aria-label={m.speed()}
  >
    {#each speeds as speed (speed)}
      <button
        type="button"
        class="h-9.5 rounded-md px-3 text-sm font-medium text-muted-foreground tabular-nums aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs"
        aria-pressed={player.speed === speed}
        onclick={() => player.setSpeed(speed)}>{speed * 100}%</button
      >
    {/each}
  </div>
  <button
    type="button"
    class="flex h-11 shrink-0 items-center gap-2 rounded-lg bg-muted px-3 text-sm font-medium hover:bg-secondary @2xl:order-2 aria-pressed:bg-primary aria-pressed:text-primary-foreground @2xl:px-3.5"
    aria-pressed={player.looping}
    aria-label={m.loop()}
    title={m.loop_hint()}
    onclick={() => player.toggleLoop()}
  >
    <Icon name="loop" />
    <span class="hidden @2xl:inline">{m.loop()}</span>
  </button>
</div>
