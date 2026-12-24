<script lang="ts">
  import { Button } from "#lib/components/ui/button/index.js";
  import { m } from "#lib/paraglide/messages.js";
  import type { Player } from "#lib/player.svelte.js";
  import { clock } from "#lib/song.js";

  let { player }: { player: Player } = $props();
</script>

<div class="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-muted-foreground">
  <Button class="min-w-22" onclick={() => player.toggle()}>
    {player.playing ? m.pause() : m.play()}
  </Button>
  <output class="min-w-26 text-foreground tabular-nums">
    {clock(player.time)} / {clock(player.song.duration)}
  </output>
  <label class="flex items-center gap-2">
    {m.notes()}
    <select class="control" bind:value={player.mode}>
      <option value="line">{m.one_line()}</option>
      <option value="all">{m.all_notes()}</option>
    </select>
  </label>
  <label class="flex items-center gap-2">
    {m.speed()}
    <select
      class="control"
      value={player.speed}
      onchange={(event) => player.setSpeed(Number(event.currentTarget.value))}
    >
      {#each [0.5, 0.65, 0.8, 1] as speed (speed)}
        <option value={speed}>{speed * 100}%</option>
      {/each}
    </select>
  </label>
  <label class="flex items-center gap-2">
    {m.view()}
    <select
      class="control"
      value={player.span}
      onchange={(event) => player.setSpan(Number(event.currentTarget.value))}
    >
      {#each [5, 10, 20, 40] as span (span)}
        <option value={span}>{m.seconds_short({ count: span })}</option>
      {/each}
    </select>
  </label>
  <span class="flex min-h-9 items-center gap-3">
    {#if player.loop}
      {m.looping({ from: clock(player.loop[0]), to: clock(player.loop[1]) })}
      <Button variant="outline" size="sm" onclick={() => (player.loop = null)}>
        {m.clear_loop()}
      </Button>
    {:else}
      {m.loop_hint()}
    {/if}
  </span>
</div>
