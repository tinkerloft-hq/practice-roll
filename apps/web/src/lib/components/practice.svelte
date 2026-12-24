<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { Library } from "#lib/library.svelte.js";
  import { m } from "#lib/paraglide/messages.js";
  import { Player } from "#lib/player.svelte.js";
  import type { Song } from "#lib/song.js";
  import PartsTable from "./parts-table.svelte";
  import PianoRoll from "./piano-roll.svelte";
  import ScalePanel from "./scale-panel.svelte";
  import SectionList from "./section-list.svelte";
  import Transport from "./transport.svelte";

  let { library, song }: { library: Library; song: Song } = $props();

  const player = untrack(() => new Player(song, () => (library.trouble = "play")));
  $effect.pre(() => {
    player.song = song;
  });
  onDestroy(() => player.destroy());

  function keys(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof Element && event.target.closest("select, button, input, a")) return;
    if (event.code === "Space") player.toggle();
    else if (event.code === "ArrowLeft") player.seek(player.time - 2);
    else if (event.code === "ArrowRight") player.seek(player.time + 2);
    else if (event.code === "Escape" && player.loop) player.loop = null;
    else return;
    event.preventDefault();
  }
</script>

<svelte:window onkeydown={keys} />

{#if song.scale}
  <ScalePanel {song} scale={song.scale} onhome={(home) => library.setHome(song.id, home)} />
{/if}
<div class="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
  <aside class="max-lg:order-last" aria-label={m.parts()}>
    <PartsTable {player} />
    <SectionList {library} {player} />
  </aside>
  <div class="min-w-0">
    <PianoRoll {player} />
    <Transport {player} />
  </div>
</div>
