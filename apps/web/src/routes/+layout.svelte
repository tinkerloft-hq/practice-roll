<script lang="ts">
  import favicon from "#lib/assets/favicon.svg";
  import { countVisit } from "#lib/count.js";
  import "./layout.css";
  import { onMount } from "svelte";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();

  onMount(countVisit);
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
