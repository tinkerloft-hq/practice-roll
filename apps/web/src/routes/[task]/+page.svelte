<script lang="ts">
  import Home from "#lib/components/home.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

{#key data.task.path}
  <Home task={data.task} />
{/key}
