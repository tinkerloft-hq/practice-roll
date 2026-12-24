<script lang="ts">
  import type { Library } from "#lib/library.svelte.js";
  import { m } from "#lib/paraglide/messages.js";

  let { adding }: { adding: NonNullable<Library["adding"]> } = $props();

  const step = $derived.by(() => {
    const { progress } = adding;
    if (progress.step === "queued") return m.wait_queue({ position: progress.ahead });
    return progress.step === "sending" ? m.wait_upload() : m.wait_split();
  });
</script>

<section class="grid gap-3 rounded-xl border bg-card p-5" aria-live="polite">
  <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
    <h2 class="min-w-0 truncate font-heading text-lg font-semibold">{adding.title}</h2>
    <p class="text-sm text-muted-foreground">{m.wait_hint()}</p>
  </div>
  <span class="busy"></span>
  <p class="text-sm">{step}</p>
</section>
