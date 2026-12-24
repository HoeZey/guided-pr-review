<script lang="ts">
  import Book from "@lucide/svelte/icons/book";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import Check from "@lucide/svelte/icons/check";
  import { guideBookHover, type GuideBookStatus } from "$lib/shared/domain/overview";
  import { createCopier } from "$lib/client/state/copy.svelte";

  let { status, prompt }: { status: GuideBookStatus; prompt: string } = $props();

  const label = $derived(guideBookHover(status));
  const copier = createCopier();
  let root = $state<HTMLElement>();

  // The refused prompt stays up so it can be selected: Escape or a press elsewhere closes it.
  function onpointerdown(event: Event): void {
    if (!root?.contains(event.target as Node)) copier.dismiss();
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") copier.dismiss();
  }

  // The prompt opens below the book, which can be at the bottom edge of the window.
  function intoView(el: HTMLElement): void {
    el.scrollIntoView?.({ block: "nearest" });
  }
</script>

<svelte:window {onpointerdown} {onkeydown} />

{#snippet icon()}
  {#if copier.word === "Copied"}
    <Check size={20} aria-hidden="true" />
  {:else if status === "grey"}
    <Book size={20} aria-hidden="true" />
  {:else}
    <BookOpen size={20} aria-hidden="true">
      {#if status === "yellow"}
        <circle class="dot" cx="21" cy="3.5" r="4.5" />
      {/if}
    </BookOpen>
  {/if}
{/snippet}

{#if status === "green"}
  <span class="guide-book is-green" data-guide-book={status} role="img" aria-label={label}>
    {@render icon()}
  </span>
{:else}
  <span class="guide-book-wrap" bind:this={root}>
    <button
      type="button"
      class="guide-book is-{status}"
      class:has-said={copier.word || copier.refused}
      data-guide-book={status}
      aria-label={label}
      onclick={() => void copier.copy(prompt)}
    >
      {@render icon()}
    </button>
    <span class="guide-book-said" role="status">{copier.word}</span>
    {#if copier.refused}
      <code class="guide-book-prompt" data-prompt-text use:intoView>{prompt}</code>
    {/if}
  </span>
{/if}
