<script lang="ts">
  import { onMount, type Snippet, untrack } from "svelte";
  import { count } from "#lib/count.js";
  import { partColor, partLabel } from "#lib/labels.js";
  import type { Library } from "#lib/library.svelte.js";
  import { m } from "#lib/paraglide/messages.js";
  import { type FileAddress, Player } from "#lib/player.svelte.js";
  import { homeOf, type Song, spell } from "#lib/song.js";
  import Icon from "./icon.svelte";
  import Mixer from "./mixer.svelte";
  import Overview from "./overview.svelte";
  import Parts from "./parts.svelte";
  import PianoRoll from "./piano-roll.svelte";
  import ScaleBar from "./scale.svelte";
  import Splitting from "./splitting.svelte";
  import Transport from "./transport.svelte";

  interface Props {
    song: Song;
    address: FileAddress;
    onhome: (home: number) => void;
    onerror: () => void;
    /** A part to start without, for the pages about playing along. */
    without?: string;
    /** Offers close splits. Left out for the demo, which is already split. */
    library?: Library;
    /** Shown before the title. Without it the player sits inside a page that has its own header. */
    back?: Snippet;
  }

  let { song, address, onhome, onerror, without, library, back }: Props = $props();
  const embedded = $derived(!back);

  const player = untrack(() => new Player(song, address, onerror));
  untrack(() => without && player.toggleMute(without));
  $effect.pre(() => {
    player.song = song;
  });
  onMount(() => () => player.destroy());

  /** Songs split on this computer have no notes until a passage is split online. */
  const readable = $derived([song, ...song.sections].some((s) => s.parts.some((p) => p.notes)));

  let root: HTMLElement;
  let view = $state<"parts" | "notes">("parts");
  let open = $state(false);
  let started = $state(false);
  $effect(() => {
    if (!player.playing || started) return;
    started = true;
    if (embedded) count("demo");
  });

  const about = $derived.by(() => {
    const { scale, home: picked } = player.heard;
    if (!scale) return "";
    const home = homeOf(picked, scale);
    const kinit = scale.kinits.find((k) => k.home === home);
    const said = kinit ? [m.kinit_one({ name: `${spell(home, scale.notes)} ${kinit.name}` })] : [];
    if (picked === null && !scale.home_sure)
      said.push(m.home_unsure({ note: spell(scale.home_runner_up, scale.notes) }));
    return said.join(" ");
  });

  function keys(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("select")) return;
    if (embedded && !player.playing && !(target && root.contains(target))) return;
    if (event.code === "Space") {
      if (target?.closest("button, a") && !player.playing) return;
      player.toggle();
    } else if (target?.closest("input")) return;
    else if (event.code === "ArrowLeft") player.seek(player.time - 2);
    else if (event.code === "ArrowRight") player.seek(player.time + 2);
    else if (event.code === "KeyL") player.toggleLoop();
    else if (event.code === "Escape") open = false;
    else return;
    event.preventDefault();
  }
</script>

<svelte:window onkeydown={keys} />

<section
  bind:this={root}
  class="@container relative h-full overflow-hidden"
  aria-label={song.title}
>
  <div
    class="grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] @2xl:grid-cols-[15.5rem_minmax(0,1fr)]"
  >
    <header
      class="flex flex-wrap items-center gap-x-5 gap-y-2 border-b px-3.5 py-2.5 @2xl:col-span-2 @2xl:px-5 @2xl:py-3"
    >
      <div class="flex min-w-0 flex-1 items-center gap-3">
        {@render back?.()}
        <div class="min-w-0">
          <h2 class="truncate font-heading text-lg leading-tight font-semibold">{song.title}</h2>
          {#if about}
            <p class="truncate text-xs text-muted-foreground" title={about}>{about}</p>
          {/if}
        </div>
      </div>
      {#if readable}
        <div class="flex rounded-lg bg-muted p-0.75" role="group">
          {#each [["parts", m.parts(), undefined], ["notes", m.view_notes(), m.view_notes_hint()]] as const as [name, label, hint] (name)}
            <button
              type="button"
              class="h-8 rounded-md px-3 text-sm font-medium text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs dark:aria-pressed:bg-input"
              aria-pressed={view === name}
              title={hint}
              onclick={() => {
                view = name;
                open = false;
              }}>{label}</button
            >
          {/each}
        </div>
      {/if}
      {#if player.heard.scale}
        <div class="w-full @2xl:w-auto">
          <ScaleBar
            song={player.heard}
            scale={player.heard.scale}
            onhome={(home) => onhome((home - player.key + 24) % 12)}
          />
        </div>
      {/if}
    </header>

    {#if view === "notes"}
      <aside
        class={[
          "z-20 overflow-y-auto overscroll-contain bg-background p-3 @max-2xl:absolute @max-2xl:inset-x-0 @max-2xl:bottom-0 @max-2xl:max-h-[84%] @max-2xl:rounded-t-2xl @max-2xl:border-t @max-2xl:transition-[translate,visibility] @max-2xl:duration-250 motion-reduce:transition-none @2xl:col-start-1 @2xl:row-start-2 @2xl:border-r @2xl:p-2.5",
          !open && "@max-2xl:invisible @max-2xl:translate-y-full",
        ]}
        aria-label={m.parts()}
      >
        <div class="mb-1 flex items-center justify-between pl-3 @2xl:hidden">
          <h3 class="font-medium">{m.parts_volume()}</h3>
          <button
            type="button"
            class="grid size-11 place-items-center rounded-lg text-muted-foreground"
            aria-label={m.close()}
            onclick={() => (open = false)}><Icon name="close" /></button
          >
        </div>
        <Mixer {player} onpick={() => (open = false)} />
        {#if library}
          <div class="mx-2 mt-3 mb-1 border-t pt-4"><Splitting {library} {player} /></div>
        {/if}
      </aside>
    {/if}

    <div
      class={[
        "relative row-start-2 min-h-0 min-w-0",
        view === "notes" ? "@2xl:col-start-2" : "@2xl:col-span-2",
      ]}
    >
      {#if view === "notes"}
        <PianoRoll {player} {embedded} />
      {:else}
        <Parts {player} {onerror} {library} />
      {/if}
      {#if embedded && !started}
        <button
          type="button"
          class="absolute top-1/2 left-1/2 flex h-14 -translate-1/2 items-center gap-2 rounded-full bg-primary pr-6 pl-5 text-lg font-medium text-primary-foreground shadow-lg transition-transform hover:scale-105 active:scale-100 motion-reduce:transition-none"
          onclick={() => player.toggle()}><Icon name="play" class="size-6" />{m.listen()}</button
        >
      {/if}
    </div>

    <footer
      class="row-start-3 border-t px-3.5 pt-2 pb-3 @2xl:col-span-2 @2xl:px-5 @2xl:pt-2.5 @2xl:pb-3.5"
    >
      <Overview {player} />
      <Transport {player} />
      {#if view === "notes"}
        <button
          type="button"
          class="mt-2 flex h-11 w-full items-center gap-2.5 rounded-lg bg-muted px-3.5 text-sm font-medium @2xl:hidden"
          aria-expanded={open}
          onclick={() => (open = true)}
        >
          {#if player.selected}
            <span
              class="size-3 rounded-sm bg-(--part)"
              style:--part="var({partColor(player.selected)})"
            ></span>
            {partLabel(player.selected)}
          {/if}
          <span class="ml-auto font-normal text-muted-foreground">{m.parts_volume()}</span>
          <Icon name="sliders" class="size-5 text-muted-foreground" />
        </button>
      {/if}
    </footer>
  </div>
  {#if open}
    <button
      type="button"
      class="absolute inset-0 z-10 bg-black/40 @2xl:hidden"
      aria-label={m.close()}
      onclick={() => (open = false)}
    ></button>
  {/if}
</section>
