<script lang="ts">
  import { shownDiffCounts } from "$lib/shared/domain/guide-view";

  let { additions, deletions, compact = false }: { additions: number; deletions: number; compact?: boolean } =
    $props();

  const short = new Intl.NumberFormat("en-US", { notation: "compact" });

  const shown = $derived(shownDiffCounts({ additions, deletions }));
  /** Compact is 9,999 up to four digits, then 10k and 1.2m. */
  function format(count: number): string {
    if (!compact) return String(count);
    return count < 10_000 ? count.toLocaleString("en-US") : short.format(count).toLowerCase();
  }
</script>

{#if shown.additions != null || shown.deletions != null}
  <span class="stats"
    >{#if shown.additions != null}<span class="add">+{format(shown.additions)}</span>{/if}{#if shown.additions != null && shown.deletions != null}{" "}{/if}{#if shown.deletions != null}<span class="del">−{format(shown.deletions)}</span>{/if}</span
  >
{/if}
