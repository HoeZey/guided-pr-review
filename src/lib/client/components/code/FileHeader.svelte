<script lang="ts">
  import type { Snippet } from "svelte";
  import DiffStats from "./DiffStats.svelte";
  import { pathParts, type FileChapters } from "./project";

  let {
    path,
    stage = false,
    collapsed = false,
    viewed = false,
    stats,
    also,
    commentable = false,
    ontoggle,
    onviewed,
    onfilecomment,
    children,
  }: {
    path: string;
    stage?: boolean;
    collapsed?: boolean;
    viewed?: boolean;
    stats: { additions: number; deletions: number };
    also?: FileChapters;
    commentable?: boolean;
    ontoggle?: () => void;
    onviewed?: (viewed: boolean) => void;
    onfilecomment?: () => void;
    children?: Snippet;
  } = $props();

  const parts = $derived(pathParts(path));
</script>

<div class="file-head">
  <button
    type="button"
    class="chevron"
    data-toggle-path={path}
    aria-expanded={collapsed ? "false" : "true"}
    aria-label="Toggle file"
    onclick={() => ontoggle?.()}
  >
    {collapsed ? "▸" : "▾"}
  </button>
  {#if stage}
    <span class="file-title">
      <span class="path">{parts.name}</span>
      {#if parts.dir}<span class="dir">{parts.dir}</span>{/if}
    </span>
  {:else}
    <span class="path">{path}</span>
  {/if}
  <div class="rest">
    {#if also}
      <span class="also">
        {also.lead}
        {also.links.length > 1 ? "chapters" : "chapter"}
        {#each also.links as link, i (link.number)}
          {i === 0 ? "" : i === also.links.length - 1 ? " and " : ", "}<a
            href={link.href}
            title={link.title}
            onclick={(event) => {
              event.preventDefault();
              link.open();
            }}>{link.number}</a
          >
        {/each}
      </span>
    {/if}
    <div class="right">
      <DiffStats additions={stats.additions} deletions={stats.deletions} />
      {#if commentable}
        <button type="button" class="ghost" data-comment-file={path} onclick={() => onfilecomment?.()}>
          Comment
        </button>
      {/if}
      <label class="viewed">
        <input
          type="checkbox"
          data-viewed-path={path}
          checked={viewed}
          onchange={(event) => onviewed?.(event.currentTarget.checked)}
        />
        {stage ? "Reviewed" : "Viewed"}
      </label>
    </div>
  </div>
</div>
{@render children?.()}
