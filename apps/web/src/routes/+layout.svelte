<script lang="ts">
  import favicon from "#lib/assets/favicon.svg";
  import { initAnalytics } from "#lib/analytics.js";
  import "./layout.css";
  import { onMount } from "svelte";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();

  onMount(initAnalytics);
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
