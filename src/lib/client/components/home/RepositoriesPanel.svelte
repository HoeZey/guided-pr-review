<script lang="ts">
  import { tick } from "svelte";
  import Check from "@lucide/svelte/icons/check";
  import X from "@lucide/svelte/icons/x";
  import type { ConfiguredRepository } from "$lib/shared/contracts/catalog";
  import { repositoryCatalogError, type HomeOverview } from "$lib/shared/domain/overview";
  import {
    checkAdoScope,
    editAdoScope,
    formatLastSynced,
    filteredSearchableRepositories,
    homeUi,
    addRepository,
    removeRepository,
  } from "$lib/client/state/home.svelte";
  import { connectionUi, loadConnections } from "$lib/client/state/connection.svelte";

  let {
    configured,
    catalogErrors,
    lastSynced,
  }: {
    configured: ConfiguredRepository[];
    catalogErrors: HomeOverview["catalogErrors"];
    lastSynced: HomeOverview["lastSynced"];
  } = $props();

  const searchable = $derived(filteredSearchableRepositories());
  let openMenu = $state<"github" | "azure-devops" | null>(null);
  let confirmRemove = $state<string | null>(null);
  let dialog = $state<HTMLDialogElement>();
  let closeButton = $state<HTMLButtonElement>();
  let pressedOutside = false;

  $effect(() => {
    if (!dialog) return;
    if (homeUi.repositoriesOpen && !dialog.open) {
      dialog.showModal();
      closeButton?.focus();
    } else if (!homeUi.repositoriesOpen && dialog.open) {
      dialog.close();
    }
  });

  /**
   * The backdrop belongs to the dialog element, and so do the strips beside a menu that reaches
   * below the content. Only the place of the pointer tells them apart.
   */
  function isOutside(event: MouseEvent): boolean {
    if (!dialog || event.target !== dialog) return false;
    const box = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= box.left &&
      event.clientX < box.right &&
      event.clientY >= box.top &&
      event.clientY < box.bottom;
    return !inside;
  }

  /** Escape, the close button and a click outside all end here. */
  async function onClose(): Promise<void> {
    homeUi.repositoriesOpen = false;
    openMenu = null;
    confirmRemove = null;
    homeUi.addError = null;
    await tick();
    // Safari does not focus a clicked button, so the dialog cannot give focus back by itself.
    document.querySelector<HTMLElement>("[data-open-repositories]")?.focus();
  }

  // The panel can be scrolled past the add button while its menu is still in view.
  function intoView(el: HTMLElement): void {
    el.scrollIntoView?.({ block: "nearest" });
  }

  function repoLabel(row: { provider: string; owner: string; name: string }): string {
    if (row.provider === "azure-devops") return row.name;
    return `${row.owner} / ${row.name}`;
  }

  function menuCandidates(provider: "github" | "azure-devops") {
    const added = new Set(
      configured
        .filter((repo) => repo.provider === provider)
        .map((repo) => `${repo.host}:${repo.owner}/${repo.name}`),
    );
    return searchable.filter(
      (row) => row.provider === provider && !added.has(`${row.host}:${row.owner}/${row.name}`),
    );
  }

  $effect(() => {
    if (!openMenu && !confirmRemove) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (openMenu && !target.closest(".repo-add")) openMenu = null;
      if (confirmRemove && !target.closest(".repo-row")) confirmRemove = null;
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  });
</script>

<!-- Escape is the keyboard way out. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
  class="repos-panel"
  aria-labelledby="repos-title"
  bind:this={dialog}
  onclose={() => void onClose()}
  onpointerdown={(event) => (pressedOutside = isOutside(event))}
  onclick={(event) => {
    if (pressedOutside && isOutside(event)) dialog?.close();
  }}
>
  <div class="repos-sheet">
    <header>
      <h2 id="repos-title">Repositories</h2>
      <button
        type="button"
        class="icon-btn"
        data-close-repositories
        aria-label="Close"
        title="Close"
        bind:this={closeButton}
        onclick={() => dialog?.close()}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </header>
    <div data-home-controls>
      {#if lastSynced}
        <p class="home-meta">Last synced {formatLastSynced(lastSynced)}</p>
      {/if}
      {#snippet hostSection(provider: "github" | "azure-devops", label: string)}
        {@const account = connectionUi.connections.find((row) => row.provider === provider)}
        <section class="host-section" data-host={provider}>
          <h2 class="host-heading">
            {#if provider === "github"}
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"
                />
              </svg>
            {:else}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#0078D4"
                  d="M0 8.877L2.247 5.91l8.405-3.416V.022l7.37 5.393L2.966 8.338v8.225L0 15.707zm24-4.45v14.651l-5.753 4.9-9.303-3.057v3.056l-5.978-7.416 15.057 1.798V5.415z"
                />
              </svg>
            {/if}
            <span class="host-name">{label}</span>
            {#if account?.status === "connected" && account.login}
              <span class="host-account" data-connection={provider} title={account.login}>
                {account.login}
              </span>
            {/if}
          </h2>
          {#if account && account.status !== "connected"}
            <p class="home-error" data-connection={provider}>
              {account.recovery}
              <button
                type="button"
                class="ghost"
                data-retry-connection={provider}
                disabled={connectionUi.busy}
                onclick={() => void loadConnections("POST")}
              >
                Retry
              </button>
            </p>
          {/if}
          {#if provider === "azure-devops"}
            <form
              class="home-ado-fields"
              onsubmit={(event) => {
                event.preventDefault();
                void checkAdoScope();
              }}
            >
              <label>
                Organization
                <input
                  data-ado-organization
                  bind:value={homeUi.adoOrganization}
                  oninput={editAdoScope}
                />
              </label>
              <label>
                Project
                <input data-ado-project bind:value={homeUi.adoProject} oninput={editAdoScope} />
              </label>
              <div class="ado-check">
                <button
                  type="submit"
                  class="ghost"
                  data-check-ado
                  disabled={homeUi.adoCheck?.status === "checking"}
                >
                  Check
                </button>
                <span role="status" data-ado-check={homeUi.adoCheck?.status}>
                  {#if homeUi.adoCheck?.status === "checking"}
                    Checking
                  {:else if homeUi.adoCheck?.status === "ok"}
                    <Check size={16} aria-hidden="true" />
                    {homeUi.adoCheck.count}
                    {homeUi.adoCheck.count === 1 ? "repository" : "repositories"}
                  {:else if homeUi.adoCheck?.status === "failed"}
                    {homeUi.adoCheck.message}
                  {/if}
                </span>
              </div>
            </form>
          {/if}
          <div class="repo-list">
          {#each configured.filter((repo) => repo.provider === provider) as repo (repo.provider + repo.host + repo.id)}
            {@const catalogError = repositoryCatalogError(catalogErrors, repo)}
            <p class="home-meta repo-row" data-configured-repository={repo.id}>
              <span class="repo-text">
                <span class="repo-name" title={repoLabel(repo)}>
                  {repoLabel(repo)}{repo.origin ? " · origin" : ""}
                </span>
                {#if catalogError}
                  <span class="repo-error" data-catalog-error={repo.id}>{catalogError.message}</span>
                {/if}
              </span>
              <button
                type="button"
                class="repo-remove"
                data-remove-repository={repo.id}
                aria-label={`Remove ${repoLabel(repo)}`}
                disabled={homeUi.repositoryBusy}
                onclick={() => {
                  confirmRemove = repo.id;
                }}
              >
                ×
              </button>
              {#if confirmRemove === repo.id}
                <span class="repo-confirm">
                  Remove {repoLabel(repo)}?
                  <button
                    type="button"
                    class="ghost"
                    data-confirm-remove={repo.id}
                    disabled={homeUi.repositoryBusy}
                    onclick={() => {
                      confirmRemove = null;
                      void removeRepository(repo.id);
                    }}
                  >
                    Remove
                  </button>
                  <button type="button" class="ghost" onclick={() => (confirmRemove = null)}>Cancel</button>
                </span>
              {/if}
            </p>
          {/each}
          </div>
          <div class="repo-add">
            <button
              type="button"
              class="repo-add-toggle"
              data-open-repo-menu={provider}
              aria-label={`Add ${label} repository`}
              aria-expanded={openMenu === provider}
              onclick={() => {
                openMenu = openMenu === provider ? null : provider;
                homeUi.addError = null;
              }}
            >
              +
            </button>
            {#if homeUi.addError?.provider === provider}
              <p class="home-error" role="alert" data-add-error={provider} use:intoView>
                {homeUi.addError.message}
              </p>
            {/if}
            {#if openMenu === provider}
              <div class="repo-menu">
                <input
                  data-repository-search
                  bind:value={homeUi.repositoryInput}
                  placeholder="Filter"
                  aria-label="Search repositories"
                />
                {#each menuCandidates(provider) as candidate (`${candidate.host}:${candidate.owner}/${candidate.name}`)}
                  <button
                    type="button"
                    data-add-repository={`${candidate.owner}/${candidate.name}`}
                    disabled={homeUi.repositoryBusy}
                    onclick={() => void addRepository(candidate)}
                  >
                    {repoLabel(candidate)}
                  </button>
                {:else}
                  <p class="home-meta">
                    {provider === "azure-devops" && homeUi.adoCheck?.status === "edited"
                      ? "Press Check first"
                      : "No repositories"}
                  </p>
                {/each}
              </div>
            {/if}
          </div>
        </section>
      {/snippet}
      {@render hostSection("github", "GitHub")}
      {@render hostSection("azure-devops", "Azure DevOps")}
      {#if homeUi.repositoryError}
        <p class="home-error" data-repository-error>{homeUi.repositoryError}</p>
      {/if}
      {#if connectionUi.busy && connectionUi.connections.length === 0}
        <p class="home-meta">Connecting</p>
      {/if}
      {#if connectionUi.error}
        <p class="home-error">{connectionUi.error}</p>
      {/if}
    </div>
  </div>
</dialog>
