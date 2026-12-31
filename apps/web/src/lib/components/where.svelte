<script lang="ts">
  import type { Library } from "#lib/library.svelte.js";
  import { m } from "#lib/paraglide/messages.js";

  let { library }: { library: Library } = $props();

  const id = $props.id();
</script>

<fieldset class="grid gap-2" disabled={library.adding !== null}>
  <legend class="sr-only">{m.where()}</legend>
  <div class="flex w-fit rounded-lg bg-muted p-0.75 text-sm font-medium">
    {#each [[false, m.where_online()], [true, m.where_here()]] as const as [here, label] (label)}
      <label
        class="grid h-9 cursor-pointer place-items-center rounded-md px-3 text-muted-foreground has-checked:bg-background has-checked:text-foreground has-checked:shadow-xs dark:has-checked:bg-input has-focus-visible:outline-2"
      >
        <input
          type="radio"
          class="sr-only"
          name={id}
          checked={library.here === here}
          onchange={() => library.choose(here)}
        />
        {label}
      </label>
    {/each}
  </div>
  <p class="max-w-[52ch] text-sm text-pretty text-muted-foreground">
    {library.here ? m.where_here_text() : m.where_online_text()}
  </p>
</fieldset>
