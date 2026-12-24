<script lang="ts">
  import type { Path } from "$app/types";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { onMount } from "svelte";
  import Practice from "#lib/components/practice.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import { troubleText } from "#lib/labels.js";
  import { Library } from "#lib/library.svelte.js";
  import { m } from "#lib/paraglide/messages.js";
  import { getLocale, locales, localizeHref } from "#lib/paraglide/runtime.js";

  const library = new Library();
  let picker: HTMLInputElement;
  let chosen = $state<string | null>(null);
  let over = $state(false);

  const song = $derived(library.songs.find((s) => s.id === chosen) ?? library.songs[0]);
  const progress = $derived.by(() => {
    const now = library.adding?.progress;
    if (now?.step === "queued") return m.wait_queue({ position: now.ahead });
    return now?.step === "sending" ? m.wait_upload() : m.wait_split();
  });

  onMount(() => void library.load());

  async function add(file: File | undefined) {
    if (!file) return;
    const id = await library.add(file);
    if (id) chosen = id;
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    over = false;
    void add(event.dataTransfer?.files[0]);
  }

  async function remove() {
    if (!song || !confirm(m.remove_confirm({ title: song.title }))) return;
    await library.remove(song.id);
  }
</script>

<svelte:head>
  <title>{song ? `${song.title}, ${m.app_name()}` : m.app_name()}</title>
  <meta name="description" content={m.tagline()} />
</svelte:head>

<svelte:window
  ondragover={(event) => {
    event.preventDefault();
    over = true;
  }}
  ondragleave={(event) => (over = event.relatedTarget !== null)}
  ondrop={drop}
/>

<header class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-3 lg:px-6">
  <h1 class="mr-auto font-heading text-xl font-medium">{m.app_name()}</h1>
  {#if library.songs.length > 0}
    <label class="min-w-0 max-sm:order-last max-sm:w-full">
      <span class="sr-only">{m.song()}</span>
      <select
        class="control w-full sm:w-88"
        value={song?.id}
        onchange={(event) => (chosen = event.currentTarget.value)}
      >
        {#each library.songs as { id, title } (id)}
          <option value={id}>{title}</option>
        {/each}
      </select>
    </label>
  {/if}
  <Button disabled={library.adding !== null} onclick={() => picker.click()}>
    {library.adding ? m.adding() : m.add_song()}
  </Button>
  <nav class="flex text-sm">
    {#each locales as locale (locale)}
      <a
        href={resolve(localizeHref(page.url.pathname, { locale }) as Path)}
        data-sveltekit-reload
        class={[
          "rounded px-2 py-1",
          locale === getLocale() ? "bg-muted font-medium" : "text-muted-foreground",
        ]}>{locale.toUpperCase()}</a
      >
    {/each}
  </nav>
  <input
    bind:this={picker}
    type="file"
    hidden
    accept="audio/*,.mp3,.wav,.m4a,.flac,.ogg,.aac,.aiff,.opus"
    onchange={(event) => {
      const [file] = event.currentTarget.files ?? [];
      event.currentTarget.value = "";
      void add(file);
    }}
  />
</header>

<main
  class={[
    "mx-auto grid max-w-360 gap-6 p-4 lg:p-6",
    over && "outline-2 -outline-offset-8 outline-primary outline-dashed",
  ]}
>
  {#if library.trouble}
    <p class="text-destructive" role="alert">{troubleText(library.trouble)}</p>
  {/if}
  {#if library.adding}
    <section class="grid gap-1" aria-live="polite">
      <h2 class="font-heading text-lg">{library.adding.title}</h2>
      <p class="text-muted-foreground">{progress}. {m.wait_hint()}</p>
    </section>
  {/if}
  {#if song}
    {#key song.id}
      <Practice {library} {song} />
    {/key}
    <Button variant="ghost" size="sm" class="justify-self-end" onclick={remove}>
      {m.remove_song()}
    </Button>
  {:else if library.loaded && !library.adding}
    <section class="grid justify-items-start gap-4 py-16">
      <h2 class="font-heading text-2xl">{m.drop_title()}</h2>
      <p class="max-w-[65ch] text-muted-foreground">{m.drop_text()}</p>
      <Button variant="outline" onclick={() => picker.click()}>{m.choose_file()}</Button>
    </section>
  {/if}
</main>
