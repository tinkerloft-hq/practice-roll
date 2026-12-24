<script lang="ts">
  import { Button } from "#lib/components/ui/button/index.js";
  import type { Library, SectionJob } from "#lib/library.svelte.js";
  import { m } from "#lib/paraglide/messages.js";
  import type { Player } from "#lib/player.svelte.js";
  import { clock } from "#lib/song.js";

  let { library, player }: { library: Library; player: Player } = $props();

  const seconds = $derived(library.engine?.section ?? 30);
  const minutes = $derived(Math.ceil((library.engine?.section_wait ?? 60) / 60));
  const next = $derived(
    Math.max(0, Math.min(Math.floor(player.time), Math.floor(player.song.duration) - seconds)),
  );
  const ready = $derived(player.song.sections.map((s) => s.start));
  const starts = $derived(
    [...new Set([...ready, ...library.startsUnderWay(player.id)])].toSorted((a, b) => a - b),
  );
  const status = (job: SectionJob | undefined) => {
    if (!job) return m.ready();
    if (job.step === "failed") return m.retry();
    return job.step === "working" ? m.splitting() : m.waiting();
  };

  async function split(start: number) {
    if (await library.split(player.id, start)) player.choose(start);
  }
</script>

<div class="mt-6 grid justify-items-start gap-3 border-t pt-4 text-sm">
  <p class="text-pretty text-muted-foreground">
    {m.close_hint({
      seconds,
      minutes: minutes > 1 ? m.about_minutes({ count: minutes }) : m.about_minute(),
    })}
  </p>
  <Button
    variant="outline"
    disabled={!library.engine || starts.includes(next)}
    onclick={() => split(next)}
  >
    {m.split_from({ time: clock(next) })}
  </Button>
  <ul class="grid w-full gap-1">
    {#each starts as start (start)}
      {@const job = library.job(player.id, start)}
      {@const failed = job?.step === "failed"}
      <li>
        <button
          type="button"
          class={[
            "flex min-h-9 w-full items-center justify-between gap-3 rounded-md px-2 hover:bg-muted disabled:cursor-not-allowed",
            start === player.start && "bg-accent",
          ]}
          aria-current={start === player.start || undefined}
          disabled={job !== undefined && !failed}
          onclick={() => (failed ? void split(start) : player.choose(start))}
        >
          {m.range({
            from: clock(start),
            to: clock(Math.min(start + seconds, player.song.duration)),
          })}
          <span class="text-muted-foreground">{status(job)}</span>
        </button>
      </li>
    {/each}
  </ul>
</div>
