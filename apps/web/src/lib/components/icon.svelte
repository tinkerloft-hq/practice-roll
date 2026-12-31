<script lang="ts" module>
  const icons = {
    back: { d: "M14.5 6 8.5 12l6 6" },
    close: { d: "M6 6l12 12M18 6 6 18" },
    down: { d: "M7 10l5 5 5-5" },
    file: { d: "M12 15V4M7.5 8.5 12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" },
    headphones: {
      d: "M4 14v-2a8 8 0 0 1 16 0v2M4.5 14H6a1.5 1.5 0 0 1 1.5 1.5V19A1.5 1.5 0 0 1 6 20.5H4.5A1.5 1.5 0 0 1 3 19v-3.5A1.5 1.5 0 0 1 4.5 14zM18 14h1.5a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5H18a1.5 1.5 0 0 1-1.5-1.5v-3.5A1.5 1.5 0 0 1 18 14z",
    },
    loop: {
      d: "M17 2.5 20.5 6 17 9.5M3.5 11V9a3 3 0 0 1 3-3h14M7 21.5 3.5 18 7 14.5M20.5 13v2a3 3 0 0 1-3 3h-14",
    },
    minus: { d: "M5 12h14" },
    mute: { d: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5" },
    pause: { d: "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z", solid: true },
    play: {
      d: "M8 4.8v14.400a.8.8 0 0 0 1.200.7l11-7.200a.8.8 0 0 0 0-1.400l-11-7.200a.8.8 0 0 0-1.200.7z",
      solid: true,
    },
    plus: { d: "M5 12h14M12 5v14" },
    save: { d: "M12 4v11M7.5 10.5 12 15l4.5-4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" },
    sliders: { d: "M4 7h9M18 7h2M4 17h2M11 17h9M15.5 4.5v5M8.5 14.5v5" },
    sound: {
      d: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11",
    },
    start: { d: "M6 5v14M19 5.5v13L9 12z" },
    trash: { d: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.400L17.5 7M10 11v5M14 11v5" },
  } satisfies Record<string, { d: string; solid?: boolean }>;

  export type IconName = keyof typeof icons;
</script>

<script lang="ts">
  let { name, class: className = "size-5" }: { name: IconName; class?: string } = $props();
  const { d, solid = false }: { d: string; solid?: boolean } = $derived(icons[name]);
</script>

<svg
  viewBox="0 0 24 24"
  class={["block shrink-0", className]}
  fill={solid ? "currentColor" : "none"}
  stroke={solid ? "none" : "currentColor"}
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path {d} />
</svg>
