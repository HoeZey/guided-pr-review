<script lang="ts">
  import Search from "@lucide/svelte/icons/search";
  import { onMount, tick } from "svelte";
  import { HOME_PATH, reviewLandingTab } from "$lib/shared/domain/overview";
  import { projectDiscussionThreads } from "$lib/shared/domain/comment-slots";
  import { commentsEnabled, type HomePageData, type ReviewPageData, type ReviewTab } from "$lib/shared/page-data";
  import { fetchJson } from "$lib/client/browser/fetch";
  import {
    bindReviewChrome,
    currentDiffLayout,
    resizeRail,
    spyCurrent,
  } from "$lib/client/browser/interaction";
  import { homeUi } from "$lib/client/state/home.svelte";
  import { prefs, setDiffMode, setHideUnchanged, setTheme } from "$lib/client/state/preferences.svelte";
  import {
    adoptLegacyTab,
    adoptReviewPage,
    bindReview,
    currentReviewPage,
    session,
    setTab,
  } from "$lib/client/state/review.svelte";
  import {
    loadReviewThreads,
    retryReviewThreads,
    threadSession,
  } from "$lib/client/state/threads.svelte";
  import DiffStats from "./code/DiffStats.svelte";
  import DiffView from "./diff/DiffView.svelte";
  import DiscussionView from "./discussion/DiscussionView.svelte";
  import GuideView from "./guide/GuideView.svelte";
  import HomeActions from "./home/HomeActions.svelte";
  import HomeView from "./home/HomeView.svelte";
  import OutcomeBody from "./outcomes/OutcomeBody.svelte";
  import OutcomeRail from "./outcomes/OutcomeRail.svelte";
  import ProviderIcon from "./ProviderIcon.svelte";

  let { data }: { data: HomePageData | ReviewPageData } = $props();

  let displayOpen = $state(false);
  let guideView = $state<ReturnType<typeof GuideView>>();
  let openedCommentsFor = $state<string | null>(null);

  const view = $derived(data.kind);
  const review = $derived(data.kind === "review" ? currentReviewPage(data) : null);
  const title = $derived(data.kind === "home" ? "Home" : review?.title ?? data.title);
  const landingTab = $derived(review?.guide ? reviewLandingTab(review.guide) : "guide");
  const rawTab = $derived(
    review && session.reviewId === review.reviewId ? session.tab : (review?.tab ?? landingTab),
  );
  const tab = $derived(!commentsEnabled() && rawTab === "discussion" ? landingTab : rawTab);
  const layout = $derived(currentDiffLayout());
  const nextTheme = $derived(prefs.theme === "dark" ? "light" : "dark");
  const themeLabel = $derived(nextTheme === "dark" ? "Dark" : "Light");
  const host = $derived(review?.guide?.source);
  const hostGithub = $derived(host ? /github/i.test(host.host) : false);
  const hostLabel = $derived(hostGithub ? "Open in GitHub" : "Open in Azure DevOps");

  $effect.pre(() => {
    if (data.kind === "review" && data.status === "ok") {
      bindReview(data.reviewId, data.guide ?? {}, undefined, data.tab);
      adoptReviewPage(data);
    }
  });

  $effect(() => {
    if (typeof window === "undefined" || !commentsEnabled()) return;
    if (data.kind !== "review" || data.status !== "ok") {
      openedCommentsFor = null;
      return;
    }
    const id = data.reviewId;
    if (openedCommentsFor === id) return;
    openedCommentsFor = id;
    void loadReviewThreads({
      reviewId: id,
      hosted: Boolean(data.guide?.source),
      reason: "open",
    });
  });

  onMount(() => {
    adoptLegacyTab();
    if (data.kind !== "review" || data.status !== "ok") return;
    if (data.activeId != null && data.activeId !== data.reviewId) {
      void fetchJson(`/api/reviews/${data.reviewId}/active`, { method: "POST" }).catch(() => undefined);
    }
    if (!commentsEnabled()) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const page = session.page;
      if (!page || page.kind !== "review") return;
      void loadReviewThreads({
        reviewId: page.reviewId,
        hosted: Boolean(page.guide?.source),
        reason: "focus",
      });
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  });

  function selectTab(next: ReviewTab): void {
    if (!review) return;
    if (session.reviewId !== review.reviewId) {
      bindReview(review.reviewId, review.guide ?? {}, undefined, review.tab);
    }
    setTab(next);
  }

  /** A hidden element cannot be scrolled to, so show Guide first. */
  async function openInGuide(chapterId: string, path: string, id: string): Promise<void> {
    selectTab("guide");
    await tick();
    guideView?.jumpFile(chapterId, path, id);
  }

  function pickLayout(next: "unified" | "split"): void {
    displayOpen = true;
    setDiffMode(next, tab);
  }

  function clearSearchOnEscape(event: KeyboardEvent): void {
    if (event.key !== "Escape" || !homeUi.search) return;
    // The browser empties a search field on Escape by itself, also during a composition.
    event.preventDefault();
    // That Escape belongs to the input method. Safari marks it with key code 229 only.
    if (event.isComposing || event.keyCode === 229) return;
    homeUi.search = "";
  }

  function toggleTheme(): void {
    displayOpen = true;
    setTheme(nextTheme);
  }

  const tabs: { id: ReviewTab; label: string }[] = [
    { id: "guide", label: "Guide" },
    { id: "diff", label: "Diff" },
  ];
  if (commentsEnabled()) tabs.push({ id: "discussion", label: "Discussion" });
  const discussionCount = $derived(projectDiscussionThreads(threadSession.threads).length);
</script>

<div
  id="app"
  data-view={view}
  data-tab={view === "review" ? tab : undefined}
  use:bindReviewChrome={{
    displayOpen: () => displayOpen,
    setDisplayOpen: (open) => {
      displayOpen = open;
    },
  }}
>
  <header>
    <div class="header-bar">
      <div class="header-left">
        <a class="brand-link" href={HOME_PATH} data-home>
          <img class="brand" src="/logo.svg" width="28" height="28" alt="" />
        </a>
        {#if view === "review"}
          <a class="back-link icon-btn" href={HOME_PATH} data-home aria-label="Back to Home" title="Back to Home">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3 5 8l5 5" /></svg>
          </a>
        {/if}
        <h1>{title}</h1>
        {#if review?.guide}
          <DiffStats additions={review.guide.additions ?? 0} deletions={review.guide.deletions ?? 0} />
        {/if}
      </div>
      {#if data.kind === "home" && data.status === "ok"}
        <div class="home-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            data-home-search
            placeholder="Search title, number, author or branch"
            aria-label="Search pull requests"
            bind:value={homeUi.search}
            onkeydown={clearSearchOnEscape}
          />
        </div>
      {/if}
      <div class="header-actions">
        {#if data.kind === "home" && data.status === "ok"}
          <HomeActions {data} />
          <button
            type="button"
            class="icon-btn square-toggle theme-toggle"
            aria-pressed={prefs.theme === "light" ? "true" : "false"}
            aria-label="Switch to {themeLabel} theme"
            title="Switch to {themeLabel} theme"
            onclick={() => setTheme(nextTheme)}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>
          </button>
        {:else if view === "review"}
          {#if host?.kind === "pull-request" && host.webUrl}
            <a class="icon-btn host-link" href={host.webUrl} target="_blank" rel="noreferrer" aria-label={hostLabel} title={hostLabel}>
              <ProviderIcon github={hostGithub} />
            </a>
          {/if}
          <details class="display-menu" data-display-menu bind:open={displayOpen}>
            <summary class="icon-btn" aria-label="Display">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
            </summary>
            <div class="display-panel">
              <div class="display-modes" role="radiogroup" aria-label="Diff layout">
                <!-- svelte-ignore a11y_role_supports_aria_props_implicit -->
                <button type="button" class="display-mode" data-diff-mode="unified" aria-selected={layout === "unified" ? "true" : "false"} onclick={() => pickLayout("unified")}>
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="2.5" y="2.5" width="11" height="11" rx="1.5" /><path d="M5 6h6M5 8h6M5 10h6" /></svg>
                  Unified
                </button>
                <!-- svelte-ignore a11y_role_supports_aria_props_implicit -->
                <button type="button" class="display-mode" data-diff-mode="split" aria-selected={layout === "split" ? "true" : "false"} onclick={() => pickLayout("split")}>
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="2.5" width="5.5" height="11" rx="1.5" /><rect x="9" y="2.5" width="5.5" height="11" rx="1.5" /></svg>
                  Split
                </button>
              </div>
              <div class="display-toggles">
                <button
                  type="button"
                  class="ghost"
                  data-hide-unchanged
                  aria-pressed={prefs.hideUnchanged ? "true" : "false"}
                  onclick={() => {
                    displayOpen = true;
                    setHideUnchanged(!prefs.hideUnchanged);
                  }}
                >
                  {prefs.hideUnchanged ? "Show unchanged" : "Hide unchanged"}
                </button>
                <button
                  type="button"
                  class="icon-btn square-toggle theme-toggle"
                  aria-pressed={prefs.theme === "light" ? "true" : "false"}
                  aria-label="Switch to {themeLabel} theme"
                  title="Switch to {themeLabel} theme"
                  onclick={toggleTheme}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>
                </button>
              </div>
            </div>
          </details>
        {/if}
      </div>
    </div>
    {#if view === "review"}
      <div class="view-tabs main-tabs" role="tablist">
        {#each tabs as item}
          <button
            type="button"
            role="tab"
            data-tab={item.id}
            aria-selected={tab === item.id ? "true" : "false"}
            onclick={() => selectTab(item.id)}
          >
            {item.label}{item.id === "discussion" && discussionCount ? ` (${discussionCount})` : ""}
          </button>
        {/each}
        {#if commentsEnabled() && threadSession.loading && threadSession.threads.length === 0 && !threadSession.error}
          <p class="tab-loading" role="status">
            Loading comments<span class="tab-dots" aria-hidden="true"><span>.</span><span>.</span><span>.</span></span>
          </p>
        {/if}
      </div>
      {#if review?.outdatedWarning}
        <div class="review-banner" role="status">{review.outdatedWarning}</div>
      {/if}
      {#if commentsEnabled() && threadSession.error}
        <div class="review-banner" role="alert">
          {threadSession.error}
          <button type="button" class="ghost" data-retry-comments onclick={() => void retryReviewThreads()}>Retry</button>
        </div>
      {/if}
    {/if}
  </header>
  {#if data.status === "loading"}
    <p class="boot">Loading…</p>
  {:else if data.status === "error"}
    <p class="err">{data.error}</p>
  {:else if data.kind === "home"}
    <HomeView {data} />
  {:else if review}
    {#if review.guide}
      <GuideView
        bind:this={guideView}
        guide={review.guide}
        diff={review.diff}
        catalog={review.catalog}
        outdatedWarning={review.outdatedWarning}
        hidden={tab !== "guide"}
      />
      <DiffView guide={review.guide} files={review.diff?.files} visible={tab === "diff"} onopenchapter={openInGuide} />
    {/if}
    {#if tab === "review"}
      <nav aria-label="Code Review">
        <button type="button" class="col-handle" data-rail="sidebar" aria-label="Resize file list" use:resizeRail></button>
        <div class="nav-label">Code Review</div>
        {#if review.guide}
          <OutcomeRail base={review.guide.base} head={review.guide.head} outcomes={review.outcomes} />
        {/if}
      </nav>
      <main
        use:spyCurrent={{
          active: true,
          selector: ".outcome-section",
          onHit: (el) => {
            if (el.id) session.selectedOutcomeSection = el.id;
          },
        }}
      >
        <div class="main-inner">
          {#if review.guide}
            <OutcomeBody base={review.guide.base} head={review.guide.head} outcomes={review.outcomes} />
          {/if}
        </div>
      </main>
    {:else if commentsEnabled() && tab === "discussion"}
      <DiscussionView />
    {:else if !review.guide && tab === "guide"}
      <main>
        <div class="main-inner">
          <div data-tab-panel="guide">Fake Guide</div>
        </div>
      </main>
    {:else if !review.guide && tab === "diff"}
      <main>
        <div class="main-inner">
          <div data-tab-panel="diff">Fake Diff</div>
        </div>
      </main>
    {/if}
  {/if}
</div>
