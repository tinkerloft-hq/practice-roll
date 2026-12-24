<script lang="ts">
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Label } from "#lib/components/ui/label/index.js";
  import { authClient } from "#lib/auth.js";
  import { m } from "#lib/paraglide/messages.js";

  let mode = $state<"sign-in" | "sign-up">("sign-in");
  let name = $state("");
  let email = $state("");
  let password = $state("");
  let error = $state<string | null>(null);
  let pending = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    pending = true;
    error = null;
    const result =
      mode === "sign-in"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name });
    pending = false;
    if (result.error) error = result.error.message ?? result.error.statusText;
  }
</script>

<Card.Root class="mx-auto max-w-sm">
  <Card.Header>
    <Card.Title>{mode === "sign-in" ? m.sign_in() : m.sign_up()}</Card.Title>
  </Card.Header>
  <Card.Content>
    <form class="flex flex-col gap-4" onsubmit={submit}>
      {#if mode === "sign-up"}
        <div class="grid gap-2">
          <Label for="name">{m.name()}</Label>
          <Input id="name" bind:value={name} autocomplete="name" required />
        </div>
      {/if}
      <div class="grid gap-2">
        <Label for="email">{m.email()}</Label>
        <Input id="email" type="email" bind:value={email} autocomplete="email" required />
      </div>
      <div class="grid gap-2">
        <Label for="password">{m.password()}</Label>
        <Input
          id="password"
          type="password"
          bind:value={password}
          autocomplete={mode === "sign-in" ? "current-password" : "new-password"}
          minlength={8}
          required
        />
      </div>
      {#if error}
        <p class="text-sm text-destructive" role="alert">{error}</p>
      {/if}
      <Button type="submit" disabled={pending}>
        {mode === "sign-in" ? m.sign_in() : m.sign_up()}
      </Button>
      <Button
        type="button"
        variant="link"
        onclick={() => (mode = mode === "sign-in" ? "sign-up" : "sign-in")}
      >
        {mode === "sign-in" ? m.sign_up() : m.sign_in()}
      </Button>
    </form>
  </Card.Content>
</Card.Root>
