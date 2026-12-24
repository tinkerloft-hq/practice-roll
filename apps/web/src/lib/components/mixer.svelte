<script lang="ts">
  import { partColor, partLabel } from "#lib/labels.js";
  import { m } from "#lib/paraglide/messages.js";
  import type { Player } from "#lib/player.svelte.js";
  import Icon from "./icon.svelte";

  let { player, onpick }: { player: Player; onpick: () => void } = $props();
</script>

<ul class="grid gap-0.5">
  {#each player.parts as { id, notes } (id)}
    {@const label = partLabel(id)}
    {@const chosen = id === player.selected}
    {@const alone = player.alone.has(id)}
    {@const muted = player.muted.has(id)}
    <li
      class={[
        "grid grid-cols-[minmax(0,1fr)_4.5rem_2.75rem_2.75rem] items-center gap-1 rounded-lg py-1 pr-1 pl-3 @2xl:grid-cols-[minmax(0,1fr)_2.25rem_2.25rem] @2xl:gap-0 @2xl:pt-1.5 @2xl:pb-2",
        chosen && "bg-muted",
        !player.audible(id) && "text-muted-foreground",
      ]}
      style:--part="var({partColor(id)})"
    >
      <button
        type="button"
        class="flex h-11 min-w-0 items-center gap-2.5 text-left font-medium @2xl:h-9"
        disabled={!notes}
        aria-pressed={notes ? chosen : undefined}
        title={notes ? m.show_part({ part: label }) : undefined}
        onclick={() => {
          player.wanted = id;
          onpick();
        }}
      >
        <span
          class={["size-3 shrink-0 rounded-sm bg-(--part)", !player.audible(id) && "opacity-35"]}
        ></span>
        <span class="truncate">{label}</span>
      </button>
      <button
        type="button"
        class="toggle"
        aria-pressed={alone}
        aria-label={m.hear_only({ part: label })}
        title={m.hear_only({ part: label })}
        onclick={() => player.toggleAlone(id)}
      >
        <Icon name="headphones" />
      </button>
      <button
        type="button"
        class="toggle"
        aria-pressed={muted}
        aria-label={m.mute_part({ part: label })}
        title={m.mute_part({ part: label })}
        onclick={() => player.toggleMute(id)}
      >
        <Icon name={muted ? "mute" : "sound"} />
      </button>
      <input
        type="range"
        min="0"
        max="100"
        value={player.volume(id) * 100}
        style:--at="{player.volume(id) * 100}%"
        class="volume col-start-2 row-start-1 w-full @2xl:col-span-3 @2xl:col-start-1 @2xl:row-start-2 @2xl:w-[calc(100%-0.5rem)]"
        aria-label={m.volume_part({ part: label })}
        oninput={(event) => player.setVolume(id, event.currentTarget.valueAsNumber / 100)}
      />
    </li>
  {/each}
</ul>

<style>
  .toggle {
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 1;
    border-radius: var(--radius-md);
    color: var(--muted-foreground);
  }
  .toggle:hover {
    background: var(--secondary);
  }
  .toggle[aria-pressed="true"] {
    background: var(--part);
    color: var(--background);
  }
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
