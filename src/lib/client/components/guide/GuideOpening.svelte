<script lang="ts">
  import BookOpen from "@lucide/svelte/icons/book-open";
  import type { CatalogSnapshot } from "$lib/shared/contracts/catalog";
  import type { GuideV1 } from "$lib/shared/contracts/guide";
  import type { ReviewDiff } from "$lib/shared/contracts/persistence";
  import { formatCopy } from "$lib/shared/domain/guide-view";
  import DiffStats from "../code/DiffStats.svelte";
  import { projectOpening } from "./project";

  let {
    guide,
    diff,
    catalog,
    outdatedWarning,
  }: {
    guide: GuideV1;
    diff?: ReviewDiff;
    catalog: CatalogSnapshot[];
    outdatedWarning?: string;
  } = $props();

  const opening = $derived(projectOpening(guide, diff, catalog, outdatedWarning));
  const bookLabel = $derived(opening.outdated ? "Guide out of date" : "Guide up to date");
</script>

<section class="guide-opening">
  <h2>{guide.title}</h2>
  <div class="opening-cols">
    <dl class="opening-facts">
      {#if opening.author}
        <dt>Author</dt>
        <dd>{opening.author}</dd>
      {/if}
      {#if opening.branches}
        <dt>Branch</dt>
        <dd><code>{opening.branches.from}</code> into <code>{opening.branches.into}</code></dd>
      {:else if opening.range}
        <dt>Branch</dt>
        <dd><code>{opening.range}</code></dd>
      {/if}
      {#if opening.files}
        <dt>Size</dt>
        <dd>
          {opening.files} {opening.files === 1 ? "file" : "files"}{#if opening.additions || opening.deletions}, <DiffStats additions={opening.additions} deletions={opening.deletions} />{/if}
        </dd>
      {/if}
      {#if opening.commits}
        <dt>Commits</dt>
        <dd>{opening.commits}</dd>
      {/if}
      <dt>Guide</dt>
      <dd>
        <span class="opening-book" class:is-outdated={opening.outdated} role="img" aria-label={bookLabel} title={bookLabel}>
          <BookOpen size={20} aria-hidden="true" />
        </span>
      </dd>
    </dl>
    {#if opening.description}
      <div class="desc">{@html formatCopy(opening.description)}</div>
    {/if}
  </div>
</section>
