<script lang="ts">
  import { partLabel } from "#lib/labels.js";
  import { m } from "#lib/paraglide/messages.js";
  import type { Player } from "#lib/player.svelte.js";
  import Icon from "./icon.svelte";

  let { player, id }: { player: Player; id: string } = $props();

  const part = $derived(partLabel(id));
  const muted = $derived(player.muted.has(id));
</script>

<button
  type="button"
  class="toggle"
  aria-pressed={player.alone.has(id)}
  aria-label={m.hear_only({ part })}
  title={m.hear_only({ part })}
  onclick={() => player.toggleAlone(id)}
>
  <Icon name="headphones" />
</button>
<button
  type="button"
  class="toggle"
  aria-pressed={muted}
  aria-label={m.mute_part({ part })}
  title={m.mute_part({ part })}
  onclick={() => player.toggleMute(id)}
>
  <Icon name={muted ? "mute" : "sound"} />
</button>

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
</style>
