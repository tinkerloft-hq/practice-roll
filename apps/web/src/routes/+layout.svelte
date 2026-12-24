<script lang="ts">
  import type { Path } from "$app/types";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { getLocale, locales, localizeHref } from "#lib/paraglide/runtime.js";
  import { m } from "#lib/paraglide/messages.js";
  import { initAnalytics } from "#lib/analytics.js";
  import favicon from "#lib/assets/favicon.svg";
  import "./layout.css";
  import { onMount } from "svelte";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();

  onMount(initAnalytics);
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
  <title>{m.app_name()}</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-2xl flex-col gap-8 px-4 py-8">
  <header class="flex items-center justify-between">
    <a href={resolve("/")} class="text-lg font-semibold">{m.app_name()}</a>
    <nav class="flex gap-2 text-sm">
      {#each locales as locale (locale)}
        <a
          href={resolve(localizeHref(page.url.pathname, { locale }) as Path)}
          data-sveltekit-reload
          class={[
            "rounded px-2 py-1",
            locale === getLocale() ? "bg-muted font-medium" : "text-muted-foreground",
          ]}
        >
          {locale.toUpperCase()}
        </a>
      {/each}
    </nav>
  </header>

  <main class="flex-1">
    {@render children()}
  </main>
</div>
