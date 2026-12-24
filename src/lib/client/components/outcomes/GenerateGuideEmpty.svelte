<script lang="ts">
  import Check from "@lucide/svelte/icons/check";
  import Copy from "@lucide/svelte/icons/copy";
  import { createCopier } from "$lib/client/state/copy.svelte";

  let { prompt }: { prompt: string } = $props();

  const copier = createCopier();
</script>

<div class="outcome-empty">
  <h2>No guide</h2>
  <p>Ask your coding agent to generate a reading-order guide.</p>
  <div class="guide-prompt">
    <code>{prompt}</code>
    <button type="button" class="ghost" data-copy-prompt onclick={() => void copier.copy(prompt)}>
      {#if copier.word === "Copied"}
        <Check size={16} aria-hidden="true" />
      {:else}
        <Copy size={16} aria-hidden="true" />
      {/if}
      Copy prompt
    </button>
  </div>
  <p class="guide-prompt-said" role="status">{copier.word}</p>
</div>
