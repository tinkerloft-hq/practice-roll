<script lang="ts">
  import { m } from "#lib/paraglide/messages.js";
  import { site } from "#lib/site.js";

  let { title, description, path }: { title: string; description: string; path: string } = $props();

  const address = $derived(`${site}${path}`);
  const app = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: m.app_name(),
    url: `${site}/`,
    description: m.tagline(),
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  });
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={address} />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content={m.app_name()} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={address} />
  <meta property="og:image" content="{site}/share.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html `<script type="application/ld+json">${app}${"<"}/script>`}
</svelte:head>
