<script lang="ts">
  import { shownDiffCounts } from "$lib/shared/domain/guide-view";

  let { additions, deletions, grouped = false }: { additions: number; deletions: number; grouped?: boolean } =
    $props();

  const shown = $derived(shownDiffCounts({ additions, deletions }));
  const format = (count: number) => (grouped ? count.toLocaleString("en-US") : String(count));
</script>

{#if shown.additions != null || shown.deletions != null}
  <span class="stats"
    >{#if shown.additions != null}<span class="add">+{format(shown.additions)}</span>{/if}{#if shown.additions != null && shown.deletions != null}{" "}{/if}{#if shown.deletions != null}<span class="del">−{format(shown.deletions)}</span>{/if}</span
  >
{/if}
