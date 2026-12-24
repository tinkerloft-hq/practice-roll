<script lang="ts">
  import type { Note } from "@starter/domain";
  import { DateTime } from "effect";
  import { onMount } from "svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { api } from "#lib/api.js";
  import { authClient } from "#lib/auth.js";
  import { identify, resetAnalytics } from "#lib/analytics.js";
  import { m } from "#lib/paraglide/messages.js";

  let { user }: { user: { id: string; name: string; email: string } } = $props();

  let notes = $state<ReadonlyArray<Note>>([]);
  let body = $state("");
  let error = $state<string | null>(null);

  const load = async () => {
    notes = await api((client) => client.notes.list());
  };

  onMount(() => {
    identify(user);
    load().catch((e: unknown) => (error = String(e)));
  });

  async function add(event: SubmitEvent) {
    event.preventDefault();
    error = null;
    try {
      await api((client) => client.notes.create({ payload: { body } }));
      body = "";
      await load();
    } catch (e) {
      error = String(e);
    }
  }

  async function remove(note: Note) {
    await api((client) => client.notes.remove({ params: { id: note.id } }));
    await load();
  }

  async function signOut() {
    await authClient.signOut();
    resetAnalytics();
  }
</script>

<section class="flex flex-col gap-6">
  <div class="flex items-center justify-between">
    <h1 class="text-2xl font-semibold">{m.greeting({ name: user.name })}</h1>
    <Button variant="outline" onclick={signOut}>{m.sign_out()}</Button>
  </div>

  <form class="flex gap-2" onsubmit={add}>
    <Input bind:value={body} placeholder={m.note_placeholder()} maxlength={2000} required />
    <Button type="submit">{m.add_note()}</Button>
  </form>

  {#if error}
    <p class="text-sm text-destructive" role="alert">{error}</p>
  {/if}

  <h2 class="text-lg font-medium">{m.notes_title()}</h2>
  {#if notes.length === 0}
    <p class="text-muted-foreground">{m.notes_empty()}</p>
  {:else}
    <ul class="flex flex-col gap-2">
      {#each notes as note (note.id)}
        <li class="flex items-start justify-between gap-4 rounded-lg border p-3">
          <div>
            <p>{note.body}</p>
            <time
              class="text-xs text-muted-foreground"
              datetime={DateTime.formatIso(note.createdAt)}
            >
              {DateTime.toDate(note.createdAt).toLocaleString()}
            </time>
          </div>
          <Button variant="ghost" size="sm" onclick={() => remove(note)}>×</Button>
        </li>
      {/each}
    </ul>
  {/if}
</section>
