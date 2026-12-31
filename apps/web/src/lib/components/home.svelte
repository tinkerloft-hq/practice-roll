<script lang="ts">
  import { onMount } from "svelte";
  import Adding from "#lib/components/adding.svelte";
  import Icon from "#lib/components/icon.svelte";
  import Logo from "#lib/components/logo.svelte";
  import Practice from "#lib/components/practice.svelte";
  import Seo from "#lib/components/seo.svelte";
  import SongCard from "#lib/components/song-card.svelte";
  import Where from "#lib/components/where.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import { demoAddress, demoSong, warmDemo } from "#lib/demo.js";
  import { partLabel, troubleText } from "#lib/labels.js";
  import { Library } from "#lib/library.svelte.js";
  import { m } from "#lib/paraglide/messages.js";
  import type { FileAddress } from "#lib/player.svelte.js";
  import type { Song } from "#lib/song.js";
  import { source } from "#lib/site.js";
  import { readFile } from "#lib/store.js";
  import { type Task, tasks } from "#lib/tasks.js";

  /** One of the pages about a single job, such as taking the bass out. Left out for the front page. */
  let { task }: { task?: Task } = $props();

  const library = new Library();
  let picker: HTMLInputElement;
  let chosen = $state("");
  let dragging = $state(false);
  let demo = $state.raw(demoSong);

  const song = $derived(library.songs.find((s) => s.id === chosen));
  const muted = $derived(demo.parts.find((part) => part.id === task?.part)?.id);
  const fresh = $derived(library.songs.length === 0);

  const readHash = () => (chosen = location.hash.slice(1));

  onMount(() => {
    readHash();
    void library.look();
    void library.load().then(() => {
      if (fresh) warmDemo();
      return library.reach();
    });
  });

  async function add(file: File | undefined) {
    if (!file) return;
    if (song) location.hash = "";
    scrollTo({ top: 0 });
    const id = await library.add(file);
    if (id) location.hash = id;
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    dragging = false;
    void add(event.dataTransfer?.files[0]);
  }

  async function remove({ id, title }: Song) {
    if (confirm(m.remove_confirm({ title }))) await library.remove(id);
  }

  const addressIn =
    (id: string): FileAddress =>
    async (name) => {
      const file = await readFile(id, name);
      if (!file) throw new Error(`no file ${name}`);
      return URL.createObjectURL(file);
    };
</script>

<Seo
  title={song
    ? `${song.title} · ${m.app_name()}`
    : task
      ? `${task.page()} · ${m.app_name()}`
      : m.home_title()}
  description={task ? task.text() : m.tagline()}
  path={task ? `/${task.path}` : "/"}
/>

<svelte:window
  onhashchange={readHash}
  ondragover={(event) => {
    event.preventDefault();
    dragging = true;
  }}
  ondragleave={(event) => (dragging = event.relatedTarget !== null)}
  ondrop={drop}
/>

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

{#snippet addButton(label: string)}
  <Button
    size="lg"
    class="h-12 gap-2.5 px-5 text-base"
    disabled={library.adding !== null}
    onclick={() => picker.click()}
  >
    <Icon name="file" />
    {library.adding ? m.adding() : label}
  </Button>
{/snippet}

{#if song}
  {#key song.id}
    <main class="h-dvh">
      <Practice
        {library}
        {song}
        address={addressIn(song.id)}
        onhome={(home) => void library.setHome(song.id, home)}
        onerror={() => (library.trouble = "play")}
      >
        {#snippet back()}
          <a
            href="#songs"
            class="-ml-2 flex h-10 items-center gap-0.5 rounded-lg pr-3 pl-1 text-sm font-medium text-muted-foreground hover:bg-muted"
          >
            <Icon name="back" />{m.songs()}
          </a>
        {/snippet}
      </Practice>
    </main>
  {/key}
{:else}
  <div class="mx-auto max-w-304 px-4 sm:px-8">
    <header class="flex h-18 items-center gap-2.5">
      <Logo />
      <span class="font-heading text-lg font-semibold">{m.app_name()}</span>
    </header>

    <main class="grid grid-cols-[minmax(0,1fr)] gap-10 pt-4 pb-20 sm:gap-14 sm:pt-8">
      {#if library.adding}
        <Adding adding={library.adding} />
      {/if}

      {#if fresh}
        <div class="first-visit contents">
          {#if !library.adding}
            <section
              class="grid items-start gap-x-12 gap-y-5 sm:gap-y-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
            >
              <h1
                class="max-w-[14ch] font-heading text-[clamp(2.5rem,7vw,4.75rem)] leading-[1.02] font-semibold tracking-[-0.03em] text-balance"
              >
                {task ? task.title() : m.hero_title()}
              </h1>
              <div class="grid gap-6">
                <p class="max-w-[52ch] text-lg text-pretty text-muted-foreground">
                  {task ? task.text() : m.hero_text()}
                </p>
                <div class="flex flex-wrap items-center gap-x-5 gap-y-3">
                  {@render addButton(m.add_song())}
                  <p class="text-sm text-muted-foreground">{m.hero_free()}</p>
                </div>
                {#if library.able}<Where {library} />{/if}
              </div>
            </section>
          {/if}

          <section class="grid gap-3" aria-labelledby="demo">
            <h2 id="demo" class="font-medium">
              {#if library.adding}
                {m.demo_wait()}
              {:else if muted}
                {m.task_demo({ part: partLabel(muted).toLowerCase() })}
              {:else}
                {m.demo_title()}
              {/if}
            </h2>
            <div class="h-150 overflow-hidden rounded-2xl border shadow-sm md:h-158">
              <Practice
                song={demo}
                address={demoAddress}
                without={muted}
                onhome={(home) => (demo = { ...demo, home })}
                onerror={() => (library.trouble = "play")}
              />
            </div>
            <p class="text-sm text-muted-foreground">
              <a
                class="underline underline-offset-3 hover:text-foreground"
                href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100174"
                rel="external">Long Stroll</a
              >, Kevin MacLeod (incompetech.com),
              <a
                class="underline underline-offset-3 hover:text-foreground"
                href="https://creativecommons.org/licenses/by/4.0/"
                rel="external">CC BY 4.0</a
              >. {m.demo_changes()}
            </p>
          </section>

          {#if task}
            <section class="grid gap-x-16 gap-y-8 border-t pt-10 sm:grid-cols-2">
              <div class="grid content-start gap-3">
                <h2 class="font-heading text-xl font-semibold">{m.how_title()}</h2>
                <ol class="grid list-decimal gap-2 pl-5 text-muted-foreground">
                  <li>{m.how_add()}</li>
                  <li>{m.how_mute({ part: partLabel(task.part) })}</li>
                  <li>{m.how_play()}</li>
                </ol>
              </div>
              <div class="grid content-start gap-3">
                <h2 class="font-heading text-xl font-semibold">{m.expect_title()}</h2>
                <p class="text-pretty text-muted-foreground">{task.expect()}</p>
              </div>
            </section>
          {/if}

          <section class="grid gap-x-10 gap-y-8 border-t pt-10 sm:grid-cols-3">
            {#each [[m.why_split(), m.why_split_text()], [m.why_slow(), m.why_slow_text()], [m.why_notes(), m.why_notes_text()]] as [title, text] (title)}
              <div class="grid content-start gap-2">
                <h2 class="font-heading text-xl font-semibold text-balance">{title}</h2>
                <p class="text-pretty text-muted-foreground">{text}</p>
              </div>
            {/each}
          </section>

          {#if !library.adding}
            <section
              class="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-accent px-6 py-8 sm:px-10"
            >
              <p
                class="max-w-[24ch] font-heading text-2xl leading-tight font-semibold text-balance"
              >
                {m.last_call()}
              </p>
              {@render addButton(m.add_song())}
            </section>
          {/if}
        </div>
      {:else}
        <section class="grid gap-6">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <h1 class="font-heading text-3xl font-semibold tracking-tight">{m.your_songs()}</h1>
            {@render addButton(m.add_song())}
          </div>
          {#if library.able}<Where {library} />{/if}
          <ul class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {#each library.songs as item (item.id)}
              <SongCard song={item} onremove={() => void remove(item)} />
            {/each}
          </ul>
        </section>
      {/if}
    </main>

    <footer class="grid gap-5 border-t py-8 text-sm text-pretty text-muted-foreground">
      <nav class="flex flex-wrap gap-x-5 gap-y-2" aria-label={m.more_ways()}>
        {#each tasks as { path, link } (path)}
          <a class="underline-offset-3 hover:text-foreground hover:underline" href="/{path}"
            >{link()}</a
          >
        {/each}
        <a
          class="underline-offset-3 hover:text-foreground hover:underline"
          href={source}
          rel="external">{m.source_code()}</a
        >
      </nav>
      <p class="max-w-[75ch]">{m.about_copy()}</p>
    </footer>
  </div>
{/if}

{#if library.trouble}
  <div
    class="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-lg items-center gap-3 rounded-xl bg-foreground py-2 pr-2 pl-4 text-sm text-background shadow-lg"
    role="alert"
  >
    <p class="mr-auto">{troubleText(library.trouble)}</p>
    {#if library.refused}
      <button
        type="button"
        class="h-10 shrink-0 rounded-lg px-3 font-medium underline underline-offset-3 hover:bg-background/15"
        onclick={() => {
          const file = library.refused ?? undefined;
          library.choose(true);
          void add(file);
        }}>{m.split_here_instead()}</button
      >
    {/if}
    <button
      type="button"
      class="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-background/15"
      aria-label={m.close()}
      onclick={() => (library.trouble = null)}><Icon name="close" /></button
    >
  </div>
{/if}

{#if dragging}
  <div
    class="pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-3xl border-3 border-dashed border-primary bg-background/90"
  >
    <p class="font-heading text-3xl font-semibold">{m.drop_now()}</p>
  </div>
{/if}
