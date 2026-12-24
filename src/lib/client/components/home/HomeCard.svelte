<script lang="ts">
  import Book from "@lucide/svelte/icons/book";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import type { StoredAction } from "$lib/shared/contracts/catalog";
  import { pullRequestSyncKey } from "$lib/shared/contracts/provenance";
  import type { HomeCard } from "$lib/shared/domain/overview";
  import {
    cardAge,
    guideBookHover,
    homeCardAction,
    reviewPath,
  } from "$lib/shared/domain/overview";
  import { homeUi, queueHomeAction } from "$lib/client/state/home.svelte";
  import ProviderIcon from "../ProviderIcon.svelte";
  import DiffStats from "../code/DiffStats.svelte";

  let {
    card,
    actions: _actions,
    agentConnected,
    now,
  }: {
    card: HomeCard;
    actions: readonly StoredAction[];
    agentConnected: boolean;
    now: number;
  } = $props();

  const age = $derived(cardAge(card.date, now));
  const author = $derived(card.isAuthor ? undefined : card.author);
  const hostLabel = $derived(card.provider === "github" ? "Open in GitHub" : "Open in Azure DevOps");

  const diffOp = $derived(
    card.openTarget ? homeUi.diffOps[pullRequestSyncKey(card.openTarget)] : undefined,
  );
  const inflight = $derived(
    diffOp && !diffOp.error ? (diffOp.kind === "update-diff" ? "Updating" : "Opening") : undefined,
  );
  const failed = $derived(diffOp?.error);
  const kind = $derived(homeCardAction(card, agentConnected));
  const busy = $derived(Boolean(inflight));
  const pending = $derived(kind === "disabled-host" || busy);
  const bookHover = $derived(guideBookHover(card.bookStatus));

  function queueOpen(): void {
    if (!card.openTarget) return;
    void queueHomeAction({ kind: "open", target: card.openTarget });
  }
</script>

{#snippet body()}
  <span class="home-card-title">{card.title}</span>
  <span class="home-card-meta">
    {#if card.repository}
      <span class="repo-badge">{card.repository.owner} / {card.repository.name}</span>
      #{card.number}{:else if card.range}<span class="home-card-range">{card.range}</span
      >{/if}{#if author}{", "}{author}{/if}{#if age}{#if card.repository || card.range}{", "}{/if}<span
        aria-hidden="true">{age.short}</span
      ><span class="sr-only">{age.full}</span>{/if}
  </span>
{/snippet}

<div class="home-card" class:is-pending={pending}>
  {#if kind === "open-saved" && card.reviewId}
    <a class="home-card-open" href={reviewPath(card.reviewId)} data-open-review={card.reviewId}>
      {@render body()}
    </a>
  {:else if kind === "queue-open" && card.openTarget && !busy}
    <button type="button" class="home-card-open" data-queue-open onclick={queueOpen}>
      {@render body()}
    </button>
  {:else}
    <div class="home-card-open">{@render body()}</div>
  {/if}
  <div class="home-card-aside">
    {#if inflight}
      <span class="home-card-status">{inflight}</span>
    {:else if failed}
      <span class="home-card-status is-failed">{failed}</span>
    {:else if card.archivedLabel}
      <span
        class="home-card-status"
        class:is-merged={card.archivedLabel === "Merged"}
        class:is-closed={card.archivedLabel === "Closed"}
        data-archive-status={card.archivedLabel}
      >
        {card.archivedLabel}
      </span>
    {/if}
    <span class="home-card-size">
      <DiffStats additions={card.additions ?? 0} deletions={card.deletions ?? 0} grouped />
    </span>
    <span
      class="home-card-book"
      class:is-grey={card.bookStatus === "grey"}
      class:is-yellow={card.bookStatus === "yellow"}
      class:is-green={card.bookStatus === "green"}
      data-guide-book={card.bookStatus}
      aria-label={bookHover}
    >
      {#if card.bookStatus === "grey"}
        <Book size={20} aria-hidden="true" />
      {:else}
        <BookOpen size={20} aria-hidden="true" />
      {/if}
    </span>
    {#if card.webUrl}
      <a
        class="icon-btn host-link"
        href={card.webUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={hostLabel}
        title={hostLabel}
      >
        <ProviderIcon github={card.provider === "github"} />
      </a>
    {:else}
      <span class="host-link-space"></span>
    {/if}
  </div>
</div>
