<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { projectHomeOverview, searchHomeGroups } from "$lib/shared/domain/overview";
  import type { HomePageData } from "$lib/shared/page-data";
  import {
    homeListed,
    homeRepositories,
    homeUi,
    leaveHome,
    loadRepositories,
    loadSearchableRepositories,
    seedAdoScope,
    refreshCatalog,
    stopHomeWatch,
    syncHomeWatch,
  } from "$lib/client/state/home.svelte";
  import { connectionUi, loadConnections } from "$lib/client/state/connection.svelte";
  import {
    HOME_GROUPS_KEY,
    browserLocalStorage,
    parseHomeGroups,
    writePref,
  } from "$lib/client/browser/preferences";
  import type { HomeGroup } from "$lib/shared/domain/overview";
  import HomeCard from "./HomeCard.svelte";
  import RepositoriesPanel from "./RepositoriesPanel.svelte";
  import SignInNotice from "./SignInNotice.svelte";

  let { data }: { data: HomePageData } = $props();

  const listed = $derived(homeListed(data));
  const configured = $derived(homeRepositories(data));
  const overview = $derived(projectHomeOverview(listed.reviews, listed.catalog));
  const searching = $derived(homeUi.search.trim() !== "");
  const groups = $derived(searchHomeGroups(overview.groups, homeUi.search));
  let sectionOpenState = $state<Record<string, boolean>>({});
  // A search opens every group with a match. Closing one then holds until the query changes.
  let closedInSearch = $state<Record<string, boolean>>({});
  // Ages are counted from here. The browser rewrites the server's ages when it hydrates.
  let now = $state(Date.now());

  function sectionOpen(group: HomeGroup): boolean {
    if (searching) return !closedInSearch[group.id];
    if (group.id in sectionOpenState) return sectionOpenState[group.id];
    return !group.collapsed;
  }

  function rememberSection(id: string, open: boolean): void {
    if (sectionOpenState[id] === open) return;
    sectionOpenState = { ...sectionOpenState, [id]: open };
    writePref(browserLocalStorage(), HOME_GROUPS_KEY, JSON.stringify(sectionOpenState));
  }

  function onSectionToggle(group: HomeGroup, event: Event): void {
    const details = event.currentTarget;
    if (!(details instanceof HTMLDetailsElement)) return;
    // The browser reports a toggle late, so a search may have removed the group by now.
    if (!details.isConnected) return;
    if (searching) {
      closedInSearch = { ...closedInSearch, [group.id]: !details.open };
      return;
    }
    // Clearing a search reports the restored state too, which is not a choice to remember.
    if (details.open === sectionOpen(group)) return;
    rememberSection(group.id, details.open);
  }

  function clearSearch(): void {
    homeUi.search = "";
    document.querySelector<HTMLInputElement>("[data-home-search]")?.focus();
  }

  $effect.pre(() => {
    void homeUi.search;
    closedInSearch = {};
  });

  $effect(() => {
    void listed;
    now = Date.now();
  });

  $effect(() => {
    syncHomeWatch(listed.actions);
    return () => stopHomeWatch();
  });

  onMount(() => {
    sectionOpenState = parseHomeGroups(browserLocalStorage()?.getItem(HOME_GROUPS_KEY) ?? null);
    void loadConnections();
    void loadRepositories();
    seedAdoScope(homeRepositories(data));
    void loadSearchableRepositories();
    void refreshCatalog("focus");
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      now = Date.now();
      void refreshCatalog("focus");
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  });

  onDestroy(() => {
    leaveHome();
  });
</script>

<main class="home-main">
  <div class="main-inner home-page">
    <div data-home-cards>
      <SignInNotice {configured} />
      {#if homeUi.pasteError}
        <p class="home-error">{homeUi.pasteError}</p>
      {/if}
      {#if homeUi.refreshError}
        <p class="home-error" data-refresh-error>{homeUi.refreshError}</p>
      {/if}
      <div class="home-search-none" role="status">
        {#if searching && !groups.length}
          <p>
            No pull request matches your search.
            <button type="button" class="ghost" data-clear-search onclick={clearSearch}>Clear search</button>
          </p>
        {/if}
      </div>
      {#each groups as group (group.id)}
        <details
          class="home-group"
          class:is-archived={group.collapsed}
          open={sectionOpen(group)}
          ontoggle={(event) => onSectionToggle(group, event)}
        >
          <summary>
            <h2>{group.title}</h2>
            <span class="home-group-count">{group.cards.length}</span>
          </summary>
          <div class="home-grid">
            {#each group.cards as card (card.id)}
              <HomeCard
                {card}
                {now}
                actions={listed.actions}
                agentConnected={listed.agentConnected}
              />
            {/each}
          </div>
        </details>
      {:else}
        {#if !searching}
          <p class="boot">No reviews yet. Add one from MCP.</p>
        {/if}
      {/each}
    </div>
    <RepositoriesPanel
      {configured}
      catalogErrors={overview.catalogErrors}
      lastSynced={overview.lastSynced}
    />
  </div>
</main>
