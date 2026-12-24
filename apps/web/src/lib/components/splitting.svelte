<script lang="ts">
  import { Button } from "#lib/components/ui/button/index.js";
  import type { Library, SectionJob } from "#lib/library.svelte.js";
  import { m } from "#lib/paraglide/messages.js";
  import type { Player } from "#lib/player.svelte.js";
  import { clock, nextSplit } from "#lib/song.js";

  let { library, player }: { library: Library; player: Player } = $props();

  const seconds = $derived(library.engine?.section ?? 30);
  const minutes = $derived(Math.ceil((library.engine?.section_wait ?? 60) / 60));
  const next = $derived(nextSplit(player.song, player.time, seconds));
  const waiting = $derived(library.startsUnderWay(player.id).toSorted((a, b) => a - b));
  const range = (from: number, length = seconds) =>
    m.range({ from: clock(from), to: clock(Math.min(from + length, player.song.duration)) });
  const status = (job: SectionJob | undefined) =>
    job?.step === "working" ? m.splitting() : m.waiting();

  async function split(start: number) {
    const done = await library.split(player.id, start);
    if (done && !player.playing) player.seek(start);
  }
</script>

<div class="grid justify-items-start gap-3 text-sm">
  {#if player.song.sections.length > 0}
    <p class="text-muted-foreground">{m.split_ready()}</p>
    <div class="flex flex-wrap gap-1.5">
      {#each player.song.sections as { start, seconds: length } (start)}
        <button
          type="button"
          class={[
            "h-8 rounded-md px-2.5 font-medium tabular-nums",
            player.section?.start === start ? "bg-accent" : "bg-muted hover:bg-secondary",
          ]}
          onclick={() => player.seek(start)}>{range(start, length)}</button
        >
      {/each}
    </div>
  {/if}
  {#each waiting as start (start)}
    {@const job = library.job(player.id, start)}
    {#if job?.step === "failed"}
      <Button variant="outline" onclick={() => split(start)}>
        {m.split_retry({ range: range(start) })}
      </Button>
    {:else}
      <div class="grid w-full gap-1.5" role="status">
        <span class="font-medium tabular-nums">{status(job)} {range(start)}</span>
        <span class="busy"></span>
      </div>
    {/if}
  {/each}
  {#if next !== null && !waiting.includes(next)}
    <p class="text-pretty text-muted-foreground">
      {m.split_why({
        minutes: minutes > 1 ? m.about_minutes({ count: minutes }) : m.about_minute(),
      })}
    </p>
    <Button variant="outline" disabled={!library.engine} onclick={() => split(next)}>
      {m.split_go({ range: range(next) })}
    </Button>
  {/if}
</div>
