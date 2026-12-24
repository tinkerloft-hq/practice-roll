<script lang="ts">
  import { partColor, partLabel } from "#lib/labels.js";
  import { m } from "#lib/paraglide/messages.js";
  import { channel, type Player } from "#lib/player.svelte.js";
  import { clock, type Part } from "#lib/song.js";

  let { player }: { player: Player } = $props();
</script>

{#snippet row(id: string, label: string, readable: boolean)}
  <tr class="border-t" style:accent-color="var({partColor(id)})">
    <th scope="row" class="text-left font-medium">{label}</th>
    <td>
      <label class="grid min-h-10 cursor-pointer place-items-center">
        <input
          type="radio"
          name="hear"
          class="size-4.5 cursor-pointer"
          checked={player.hear === id}
          onchange={() => player.listen(id)}
          aria-label={m.hear_part({ part: label })}
        />
      </label>
    </td>
    <td>
      {#if readable}
        <label class="grid min-h-10 cursor-pointer place-items-center">
          <input
            type="checkbox"
            class="size-4.5 cursor-pointer"
            checked={player.shown.has(id)}
            onchange={(event) => player.show(id, event.currentTarget.checked)}
            aria-label={m.show_part({ part: label })}
          />
        </label>
      {/if}
    </td>
  </tr>
{/snippet}

{#snippet group(title: string, owner: "song" | number, parts: ReadonlyArray<Part>)}
  <tr>
    <th scope="colgroup" colspan="3" class="pt-4 pb-1 text-left font-normal text-muted-foreground">
      {title}
    </th>
  </tr>
  {#each parts as part (part.id)}
    {@render row(channel(owner, part.id), partLabel(part.id), part.notes !== null)}
  {/each}
{/snippet}

<table class="w-full border-collapse text-sm">
  <thead class="text-muted-foreground">
    <tr>
      <th scope="col" class="pb-2 text-left font-normal">{m.part()}</th>
      <th scope="col" class="w-14 pb-2 font-normal">{m.hear()}</th>
      <th scope="col" class="w-14 pb-2 font-normal">{m.notes()}</th>
    </tr>
  </thead>
  <tbody>
    {@render row("mix", m.full_mix(), false)}
    {#if player.section}
      {@const { start, seconds, parts } = player.section}
      {@render group(
        m.close_split({ from: clock(start), to: clock(start + seconds) }),
        start,
        parts,
      )}
    {/if}
    {@render group(m.whole_song(), "song", player.song.parts)}
  </tbody>
</table>
