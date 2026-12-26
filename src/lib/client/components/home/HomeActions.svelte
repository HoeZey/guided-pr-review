<script lang="ts">
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
  import { projectHomeOverview, repositoryCatalogError } from "$lib/shared/domain/overview";
  import type { HomePageData } from "$lib/shared/page-data";
  import {
    homeListed,
    homeRepositories,
    homeUi,
    refreshCatalog,
  } from "$lib/client/state/home.svelte";

  let { data }: { data: HomePageData } = $props();
  const label = $derived(homeUi.hasNewChanges ? "New changes to pull" : "Refresh");

  const listed = $derived(homeListed(data));
  const catalogErrors = $derived(
    projectHomeOverview(listed.reviews, listed.catalog).catalogErrors,
  );
  const syncFailed = $derived(
    homeRepositories(data).some((repo) => repositoryCatalogError(catalogErrors, repo)),
  );
  const repositoriesLabel = $derived(
    syncFailed ? "Repositories, a repository failed to sync" : "Repositories",
  );
</script>

<button
  type="button"
  class="icon-btn refresh-btn"
  class:is-spinning={homeUi.refreshing}
  data-queue-refresh
  data-has-new-changes={homeUi.hasNewChanges ? "true" : undefined}
  aria-label={label}
  title={label}
  aria-busy={homeUi.refreshing ? "true" : undefined}
  disabled={homeUi.refreshing}
  onclick={() => void refreshCatalog("manual")}
>
  <RefreshCw class="refresh-icon" size={16} aria-hidden="true" />
  {#if homeUi.hasNewChanges}
    <span class="refresh-dot" data-refresh-dot aria-hidden="true"></span>
  {/if}
</button>
<button
  type="button"
  class="ghost repos-btn"
  data-open-repositories
  aria-haspopup="dialog"
  aria-label={repositoriesLabel}
  title={repositoriesLabel}
  onclick={() => (homeUi.repositoriesOpen = true)}
>
  <SlidersHorizontal size={16} aria-hidden="true" />
  <span class="repos-btn-label">Repositories</span>
  {#if syncFailed}
    <span class="refresh-dot" aria-hidden="true"></span>
  {/if}
</button>
