<script lang="ts">
  import Check from "@lucide/svelte/icons/check";
  import Copy from "@lucide/svelte/icons/copy";
  import type { ConfiguredRepository } from "$lib/shared/contracts/catalog";
  import type { ConnectionView } from "$lib/shared/contracts/connections";
  import { discussionProviderLabel } from "$lib/shared/domain/comment-slots";
  import { connectionUi, loadConnections } from "$lib/client/state/connection.svelte";

  let { configured }: { configured: ConfiguredRepository[] } = $props();

  // A sign-in matters on Home only when a configured repository depends on it.
  const notConnected = $derived(
    connectionUi.connections.filter(
      (account) =>
        account.status !== "connected" &&
        configured.some((repo) => repo.provider === account.provider),
    ),
  );
  let copied = $state<{ provider: ConnectionView["provider"]; ok: boolean } | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;

  // Every other status, a timeout for example, can hit someone who is signed in.
  function isSignedOut(account: ConnectionView): boolean {
    return account.status === "login-required" || account.status === "expired";
  }

  function command(account: ConnectionView): string {
    return account.recovery ?? (account.provider === "github" ? "gh auth login" : "az login");
  }

  async function copy(account: ConnectionView): Promise<void> {
    let ok = true;
    try {
      await navigator.clipboard.writeText(command(account));
    } catch {
      ok = false;
    }
    copied = { provider: account.provider, ok };
    clearTimeout(timer);
    timer = setTimeout(() => (copied = null), 1500);
  }
</script>

{#each notConnected as account (account.provider)}
  {@const word = copied?.provider === account.provider ? (copied.ok ? "Copied" : "Could not copy") : ""}
  <div class="signin-notice" data-signed-out={account.provider}>
    <p>
      {#if isSignedOut(account)}
        {discussionProviderLabel(account.provider)} is signed out: run
      {:else}
        The {discussionProviderLabel(account.provider)} sign-in did not work. Try again, or run
      {/if}
      <code>{command(account)}</code>.
    </p>
    <span class="signin-copied" role="status">{word}</span>
    <button
      type="button"
      class="icon-btn"
      data-copy-command
      aria-label="Copy the command"
      title="Copy the command"
      onclick={() => void copy(account)}
    >
      {#if word === "Copied"}
        <Check size={16} aria-hidden="true" />
      {:else}
        <Copy size={16} aria-hidden="true" />
      {/if}
    </button>
    <button
      type="button"
      class="ghost"
      data-try-again
      disabled={connectionUi.busy}
      onclick={() => void loadConnections("POST")}
    >
      Try again
    </button>
    {#if connectionUi.error}
      <p class="home-error">{connectionUi.error}</p>
    {/if}
  </div>
{/each}
