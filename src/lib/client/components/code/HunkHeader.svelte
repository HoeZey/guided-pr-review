<!-- What the file leaves out here, in place of git's @@ header. -->
<script lang="ts">
  import type { HiddenRow } from "$lib/shared/domain/guide-view";
  import type { FileChapters } from "./project";

  let {
    row,
    later = false,
    links = [],
  }: {
    row: HiddenRow;
    /** The row after the last part, where the number of lines is never known. */
    later?: boolean;
    links?: FileChapters["links"];
  } = $props();

  const named = $derived(links.filter((link) => row.chapters.includes(link.number)));
  const counted = $derived(
    row.count === null ? "Lines hidden" : `${row.count} ${row.count === 1 ? "line" : "lines"} hidden`,
  );
</script>

<div class="hunk-header">
  <span>
    {later ? "Later lines hidden" : counted}{#if named.length}, with changes from {named.length > 1
        ? "chapters"
        : "chapter"}
      {#each named as link, i (link.number)}
        {i === 0 ? "" : i === named.length - 1 ? " and " : ", "}<a
          href={link.href}
          title={link.title}
          onclick={(event) => {
            event.preventDefault();
            link.open();
          }}>{link.number}</a
        >
      {/each}
    {/if}
  </span>
  {#if row.section}<span class="place">{row.section}</span>{/if}
</div>
