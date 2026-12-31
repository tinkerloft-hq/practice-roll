<script lang="ts">
  import type { Library } from "#lib/library.svelte.js";
  import { clock } from "#lib/song.js";
  import { m } from "#lib/paraglide/messages.js";

  let { adding }: { adding: NonNullable<Library["adding"]> } = $props();

  const percent = (done: number) => Math.round(done * 100);
  const known = $derived("done" in adding.progress ? adding.progress.done : null);
  const step = $derived.by(() => {
    const { progress } = adding;
    switch (progress.step) {
      case "queued":
        return m.wait_queue({ position: progress.ahead });
      case "sending":
        return m.wait_upload();
      case "model":
        return progress.done < 1
          ? m.wait_model({ percent: percent(progress.done) })
          : m.wait_ready();
      case "splitting":
        return progress.left === null
          ? m.wait_split()
          : m.wait_left({ percent: percent(progress.done), left: clock(progress.left) });
      default:
        return m.wait_split();
    }
  });
</script>

<section class="grid gap-3 rounded-xl border bg-card p-5" aria-live="polite">
  <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
    <h2 class="min-w-0 truncate font-heading text-lg font-semibold">{adding.title}</h2>
    <p class="text-sm text-muted-foreground">{adding.here ? m.wait_hint_here() : m.wait_hint()}</p>
  </div>
  {#if known === null}
    <span class="busy"></span>
  {:else}
    <progress class="done" value={known}></progress>
  {/if}
  <p class="text-sm">{step}</p>
</section>

<style>
  .done {
    width: 100%;
    height: 4px;
    appearance: none;
    border: 0;
    border-radius: 2px;
    overflow: hidden;
    background: var(--border);
  }
  .done::-webkit-progress-bar {
    background: var(--border);
  }
  .done::-webkit-progress-value {
    background: var(--primary);
  }
  .done::-moz-progress-bar {
    background: var(--primary);
  }
</style>
