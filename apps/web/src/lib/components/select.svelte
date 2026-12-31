<script lang="ts">
  import type { HTMLSelectAttributes } from "svelte/elements";
  import { cn } from "#lib/utils.js";
  import Icon from "./icon.svelte";

  let {
    class: className,
    value = $bindable(),
    children,
    ...rest
  }: Omit<HTMLSelectAttributes, "class"> & { class?: string } = $props();
</script>

<!-- Draws its own arrow, because each browser puts theirs somewhere else. -->
<span
  class={cn("relative inline-flex h-9 shrink-0 rounded-lg bg-muted hover:bg-secondary", className)}
>
  <select
    class="field-sizing-content h-full cursor-pointer appearance-none rounded-[inherit] bg-transparent pr-7 pl-2.5 text-sm font-medium text-foreground tabular-nums @2xl:pr-9 @2xl:pl-3.5"
    bind:value
    {...rest}
  >
    {@render children?.()}
  </select>
  <Icon
    name="down"
    class="pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2 text-muted-foreground @2xl:right-3"
  />
</span>
