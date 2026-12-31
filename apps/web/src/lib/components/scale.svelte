<script lang="ts">
  import { m } from "#lib/paraglide/messages.js";
  import { fromHome, homeOf, type Scale, type Song, spell } from "#lib/song.js";
  import { tone } from "#lib/sound.js";
  import Select from "./select.svelte";

  let { song, scale, onhome }: { song: Song; scale: Scale; onhome: (home: number) => void } =
    $props();

  const home = $derived(homeOf(song.home, scale));
  const name = (pitch: number) => spell(pitch, scale.notes);
</script>

<div class="flex items-center gap-1 text-sm font-medium" role="group" aria-label={m.song_notes()}>
  <span class="mr-1.5 hidden font-normal text-muted-foreground @4xl:inline">{m.song_notes()}</span>
  {#each fromHome(scale.notes, home) as pitch (pitch)}
    <button
      type="button"
      class={[
        "h-9 min-w-0 flex-1 rounded-md px-2 @2xl:min-w-10 @2xl:flex-none",
        pitch === home ? "bg-lane-home" : "bg-muted hover:bg-secondary",
      ]}
      title={m.hear_note({ note: name(pitch) })}
      onclick={() => void tone(pitch < home ? 72 + pitch : 60 + pitch)}>{name(pitch)}</button
    >
  {/each}
  <Select
    class="ml-1.5"
    aria-label={m.home_note()}
    value={home}
    onchange={(event) => onhome(Number(event.currentTarget.value))}
  >
    {#each scale.notes as pitch (pitch)}
      <option value={pitch}>{m.home_is({ note: name(pitch) })}</option>
    {/each}
  </Select>
</div>
