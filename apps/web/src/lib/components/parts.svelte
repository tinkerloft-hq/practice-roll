<script lang="ts">
  import { Button } from "#lib/components/ui/button/index.js";
  import { partColor, partLabel } from "#lib/labels.js";
  import type { Library } from "#lib/library.svelte.js";
  import { m } from "#lib/paraglide/messages.js";
  import type { Player } from "#lib/player.svelte.js";
  import { type Format, formats, savePart, saveParts } from "#lib/save.js";
  import Hear from "./hear.svelte";
  import Icon from "./icon.svelte";
  import Select from "./select.svelte";
  import Splitting from "./splitting.svelte";
  import Volume from "./volume.svelte";
  import Wave from "./wave.svelte";

  const formatLabel = { m4a: m.format_m4a, wav: m.format_wav };

  interface Props {
    player: Player;
    onerror: () => void;
    library?: Library;
  }

  let { player, onerror, library }: Props = $props();

  let packing = $state(false);
  let format = $state<Format>("m4a");

  async function all() {
    packing = true;
    try {
      await saveParts(player, format);
    } catch {
      onerror();
    } finally {
      packing = false;
    }
  }
</script>

<div class="size-full overflow-y-auto overscroll-contain">
  <ul>
    {#each player.parts as part (part.id)}
      {@const label = partLabel(part.id)}
      <li
        class="grid grid-cols-[minmax(0,1fr)_2.75rem_2.75rem_2.75rem] items-center gap-x-1 border-b px-3.5 py-2 @2xl:grid-cols-[8.5rem_2.25rem_2.25rem_2.25rem_minmax(0,1fr)] @2xl:gap-x-0 @2xl:px-5"
        style:--part="var({partColor(part.id)})"
      >
        <span
          class={[
            "flex min-w-0 items-center gap-2.5 font-medium",
            !player.audible(part.id) && "text-muted-foreground",
          ]}
        >
          <span
            class={[
              "size-3 shrink-0 rounded-sm bg-(--part)",
              !player.audible(part.id) && "opacity-35",
            ]}
          ></span>
          <span class="truncate" title={label}>{label}</span>
        </span>
        <Hear {player} id={part.id} />
        <button
          type="button"
          class="grid aspect-square w-full place-items-center rounded-md text-muted-foreground hover:bg-secondary"
          aria-label={m.save_part({ part: label })}
          title={m.save_part({ part: label })}
          onclick={() => void savePart(player, part.id, format).catch(onerror)}
        >
          <Icon name="save" />
        </button>
        <Volume {player} id={part.id} class="col-span-4 row-start-3 w-full @2xl:row-start-2" />
        <div
          class="col-span-4 row-start-2 min-w-0 @2xl:col-span-1 @2xl:col-start-5 @2xl:row-span-2 @2xl:row-start-1 @2xl:pl-4"
        >
          <Wave {player} {part} />
        </div>
      </li>
    {/each}
  </ul>
  <div class="grid justify-items-start gap-6 px-3.5 py-5 @2xl:px-5">
    <div class="flex flex-wrap items-center gap-2">
      <Button variant="outline" disabled={packing} onclick={() => void all()}>
        <Icon name="save" />{packing ? m.save_packing() : m.save_all()}
      </Button>
      <Select
        class="rounded-md border bg-background shadow-xs hover:bg-muted dark:border-input dark:bg-input/30 dark:hover:bg-input/50"
        aria-label={m.save_format()}
        bind:value={format}
      >
        {#each formats as name (name)}<option value={name}>{formatLabel[name]()}</option>{/each}
      </Select>
    </div>
    {#if library}<Splitting {library} {player} />{/if}
  </div>
</div>
