<script lang="ts">
  let { class: className = "size-7" }: { class?: string } = $props();
</script>

<svg viewBox="0 0 32 32" class={["shrink-0", className]} aria-hidden="true">
  <rect width="32" height="32" rx="8" class="fill-primary" />
  <g class="fill-primary-foreground">
    <rect x="6" y="19.5" width="8" height="4.5" rx="1.5" />
    <rect x="12" y="13.75" width="6" height="4.5" rx="1.5" opacity=".7" />
    <rect x="16" y="8" width="10" height="4.5" rx="1.5" />
  </g>
</svg>
