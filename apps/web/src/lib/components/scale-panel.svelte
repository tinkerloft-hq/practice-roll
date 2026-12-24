<script lang="ts">
  import { m } from "#lib/paraglide/messages.js";
  import { fromHome, homeOf, type Scale, type Song, spell } from "#lib/song.js";

  let { song, scale, onhome }: { song: Song; scale: Scale; onhome: (home: number) => void } =
    $props();

  const home = $derived(homeOf(song.home, scale));
  const name = (pitch: number) => spell(pitch, scale.notes);
  const why = $derived.by(() => {
    if (song.home !== null) return m.home_yours();
    if (scale.home_sure)
      return m.home_sure({
        agree: scale.home_agree.length,
        cues: scale.home_cues,
        note: name(home),
      });
    return m.home_split({ note: name(home), other: name(scale.home_runner_up) });
  });
  const kinit = $derived.by(() => {
    const hit = scale.kinits.filter((k) => k.home === home);
    const names = (hit.length > 0 ? hit : scale.kinits).map((k) => `${name(k.home)} ${k.name}`);
    return names.length > 0 ? m.kinit_one({ name: names.join(` ${m.or()} `) }) : m.kinit_none();
  });
</script>

<section class="flex flex-wrap items-center gap-x-6 gap-y-4" aria-label={m.scale()}>
  <ol class="flex gap-4 font-heading text-3xl leading-none">
    {#each fromHome(scale.notes, home) as pitch (pitch)}
      <li
        class={["border-b-2 pb-1", pitch === home ? "border-primary" : "border-transparent"]}
        aria-current={pitch === home || undefined}
      >
        {name(pitch)}
      </li>
    {/each}
  </ol>
  <label class="flex items-center gap-2 text-sm text-muted-foreground">
    {m.home_note()}
    <select
      class="control"
      value={home}
      onchange={(event) => onhome(Number(event.currentTarget.value))}
    >
      {#each scale.notes as pitch (pitch)}
        <option value={pitch}>{name(pitch)}</option>
      {/each}
    </select>
  </label>
  <p class="min-w-0 flex-[1_1_22rem] text-pretty">{why} {kinit}</p>
</section>
