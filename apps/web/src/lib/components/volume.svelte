<script lang="ts">
  import { partLabel } from "#lib/labels.js";
  import { m } from "#lib/paraglide/messages.js";
  import type { Player } from "#lib/player.svelte.js";

  let { player, id, class: className }: { player: Player; id: string; class?: string } = $props();

  const percent = $derived(player.volume(id) * 100);
</script>

<!-- Coloured by --part, which the row around it sets. -->
<input
  type="range"
  min="0"
  max="100"
  value={percent}
  style:--at="{percent}%"
  class={["volume", className]}
  aria-label={m.volume_part({ part: partLabel(id) })}
  oninput={(event) => player.setVolume(id, event.currentTarget.valueAsNumber / 100)}
/>

<style>
  .volume {
    height: 18px;
    margin: 0;
    appearance: none;
    background: none;
    cursor: pointer;
  }
  .volume::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(to right, var(--part) var(--at), var(--border) var(--at));
  }
  .volume::-webkit-slider-thumb {
    appearance: none;
    width: 14px;
    height: 14px;
    margin-top: -5px;
    border-radius: 7px;
    background: var(--part);
  }
  .volume::-moz-range-track {
    height: 4px;
    border-radius: 2px;
    background: var(--border);
  }
  .volume::-moz-range-progress {
    height: 4px;
    border-radius: 2px;
    background: var(--part);
  }
  .volume::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border: 0;
    border-radius: 7px;
    background: var(--part);
  }
</style>
