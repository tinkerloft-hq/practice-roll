<script lang="ts">
  import AuthForm from "#lib/components/auth-form.svelte";
  import NotesPanel from "#lib/components/notes-panel.svelte";
  import { authClient } from "#lib/auth.js";

  const session = authClient.useSession();
</script>

{#if $session.isPending}
  <p class="text-muted-foreground">…</p>
{:else if $session.data}
  <NotesPanel user={$session.data.user} />
{:else}
  <AuthForm />
{/if}
