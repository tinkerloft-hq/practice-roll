<script lang="ts">
  import { partColor, partLabel } from "#lib/labels.js";
  import { m } from "#lib/paraglide/messages.js";
  import type { Player } from "#lib/player.svelte.js";
  import Hear from "./hear.svelte";
  import Volume from "./volume.svelte";

  let { player, onpick }: { player: Player; onpick: () => void } = $props();
</script>

<ul class="grid gap-0.5">
  {#each player.parts as { id, notes } (id)}
    {@const label = partLabel(id)}
    {@const chosen = id === player.selected}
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
      <Hear {player} {id} />
      <Volume
        {player}
        {id}
        class="col-start-2 row-start-1 w-full @2xl:col-span-3 @2xl:col-start-1 @2xl:row-start-2 @2xl:w-[calc(100%-0.5rem)]"
      />
    </li>
  {/each}
</ul>
