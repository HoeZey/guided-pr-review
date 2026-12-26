<script lang="ts">
  import type { CatalogSnapshot } from "$lib/shared/contracts/catalog";
  import type { GuideV1 } from "$lib/shared/contracts/guide";
  import type { ReviewDiff } from "$lib/shared/contracts/persistence";
  import { formatCopy } from "$lib/shared/domain/guide-view";
  import { guidePrompt } from "$lib/shared/domain/overview";
  import DiffStats from "../code/DiffStats.svelte";
  import GuideBook from "../GuideBook.svelte";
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
        <GuideBook
          status={opening.outdated ? "yellow" : "green"}
          prompt={guidePrompt({ ...guide, webUrl: guide.source?.webUrl })}
        />
      </dd>
    </dl>
    {#if opening.description}
      <div class="desc">{@html formatCopy(opening.description)}</div>
    {/if}
  </div>
</section>
