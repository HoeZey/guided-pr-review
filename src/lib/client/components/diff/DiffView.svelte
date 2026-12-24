<script lang="ts">
  import Search from "@lucide/svelte/icons/search";
  import type { FileChange, GuideV1 } from "$lib/shared/contracts/guide";
  import { chapterNumbers, fileDiffStats, fileTree, orderedDiffFiles, pruneTree } from "$lib/shared/domain/guide-view";
  import { guidePresentsWalkthrough } from "$lib/shared/domain/overview";
  import { headerThreads, projectComposerAnchor, projectInlineThreads, threadsAfter } from "$lib/shared/domain/comment-slots";
  import { composerSession } from "$lib/client/state/composer.svelte";
  import CodeFile from "../code/CodeFile.svelte";
  import type { FileChapters } from "../code/project";
  import { chapterLinks } from "../guide/project";
  import { prefs } from "$lib/client/state/preferences.svelte";
  import { resizeRail } from "$lib/client/browser/interaction";
  import {
    selectDiffPath,
    session,
    setPathViewed,
    toggleCollapsed,
    toggleCollapsedDir,
  } from "$lib/client/state/review.svelte";
  import { threadSession } from "$lib/client/state/threads.svelte";
  import FileTree from "./FileTree.svelte";

  let {
    guide,
    files,
    visible = true,
    onopenchapter = () => {},
  }: {
    guide: GuideV1;
    files?: FileChange[];
    visible?: boolean;
    onopenchapter?: (chapterId: string, path: string, id: string) => void;
  } = $props();

  const rows = $derived(orderedDiffFiles(files, guide));
  const tree = $derived(fileTree(rows.map((row) => row.path)));
  const counts = $derived(Object.fromEntries(rows.map((row) => [row.path, fileDiffStats(row)])));

  let filter = $state("");
  // Folders closed while filtering. The saved ones stay as they are for when the filter is cleared.
  let filterShut = $state(new Set<string>());
  const query = $derived(filter.trim().toLowerCase());
  const shownTree = $derived(
    query
      ? pruneTree(
          tree,
          new Set(rows.map((row) => row.path).filter((path) => path.toLowerCase().includes(query))),
        )
      : tree,
  );

  function toggleDir(path: string): void {
    if (!query) return toggleCollapsedDir(path);
    const next = new Set(filterShut);
    if (!next.delete(path)) next.add(path);
    filterShut = next;
  }
  const ids = $derived(
    Object.fromEntries(rows.map((row, index) => [row.path, `diff-file-${index}`])),
  );
  const selected = $derived(
    session.selectedDiffPath && rows.some((row) => row.path === session.selectedDiffPath)
      ? session.selectedDiffPath
      : (rows[0]?.path ?? null),
  );
  // A review without a guide has no chapters to name.
  const numbers = $derived(
    chapterNumbers(guidePresentsWalkthrough(guide) ? guide.chapters : []),
  );

  function explainedIn(path: string): FileChapters | undefined {
    const list = numbers.get(path);
    if (!list) return undefined;
    return { lead: "Explained in", links: chapterLinks(guide.chapters, list, path, onopenchapter) };
  }

  const viewed = $derived(session.viewed);
  const collapsed = $derived(session.collapsed);
  const collapsedDirs = $derived(query ? filterShut : session.collapsedDirs);
  const slots = $derived(
    projectInlineThreads(threadSession.threads, rows, {
      layout: prefs.diffLayout,
      hideUnchanged: prefs.hideUnchanged,
      surface: "diff",
    }),
  );
  const composerSlot = $derived(
    threadSession.hosted && composerSession.target?.kind === "create"
      ? projectComposerAnchor(composerSession.target.anchor, rows, {
          layout: prefs.diffLayout,
          hideUnchanged: prefs.hideUnchanged,
          surface: "diff",
        })
      : null,
  );

  function jump(path: string, id: string, root: HTMLElement | null): void {
    selectDiffPath(path);
    (root?.querySelector(`[id="${id}"]`) as HTMLElement | null)?.scrollIntoView?.({
      behavior: "auto",
      block: "start",
    });
  }

  function spyFiles(node: HTMLElement, active: boolean) {
    if (typeof IntersectionObserver === "undefined") return {};
    let observer: IntersectionObserver | null = null;
    function bind(on: boolean) {
      observer?.disconnect();
      observer = null;
      if (!on) return;
      observer = new IntersectionObserver(
        (entries) => {
          const hit = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
          const path = (hit?.target as HTMLElement | undefined)?.dataset.path;
          if (path) selectDiffPath(path);
        },
        { root: node, rootMargin: "0px 0px -70% 0px", threshold: 0 },
      );
      node.querySelectorAll(".file[id]").forEach((el) => observer?.observe(el));
    }
    bind(active);
    return {
      update(on: boolean) {
        bind(on);
      },
      destroy() {
        observer?.disconnect();
      },
    };
  }

  let mainEl: HTMLElement | null = $state(null);
</script>

<nav aria-label="Files" hidden={!visible}>
  <button type="button" class="col-handle" data-rail="sidebar" aria-label="Resize file list" use:resizeRail></button>
  <div class="nav-label">Files</div>
  <div class="tree-filter">
    <Search size={16} aria-hidden="true" />
    <input
      type="search"
      placeholder="Filter files"
      aria-label="Filter files"
      bind:value={filter}
      oninput={() => (filterShut = new Set())}
    />
  </div>
  <FileTree
    nodes={shownTree}
    {selected}
    {viewed}
    {collapsedDirs}
    {ids}
    {counts}
    onjump={(path, id) => jump(path, id, mainEl)}
    ontoggleDir={toggleDir}
  />
  {#if query && !shownTree.length}
    <p class="nav-empty" role="status">No file matches.</p>
  {/if}
</nav>
<main bind:this={mainEl} hidden={!visible} use:spyFiles={visible}>
  <div class="main-inner">
    {#each rows as file, i (file.path)}
      <CodeFile
        {file}
        id={ids[file.path] ?? `diff-file-${i}`}
        layout={prefs.diffLayout}
        hideUnchanged={prefs.hideUnchanged}
        collapsed={collapsed.has(file.path)}
        viewed={viewed.has(file.path)}
        theme={prefs.theme}
        also={explainedIn(file.path)}
        headerThreads={headerThreads(slots, i)}
        afterThreads={(hunkIndex, itemIndex, side) => threadsAfter(slots, i, hunkIndex, itemIndex, side)}
        commentable={threadSession.hosted}
        headerComposer={composerSlot?.kind === "header" && composerSlot.fileIndex === i}
        afterComposer={(hunkIndex, itemIndex, side) =>
          composerSlot?.kind === "after" &&
          composerSlot.fileIndex === i &&
          composerSlot.hunkIndex === hunkIndex &&
          composerSlot.itemIndex === itemIndex &&
          composerSlot.side === side}
        ontoggle={toggleCollapsed}
        onviewed={setPathViewed}
      />
    {/each}
    <p class="hint">j / k jump files · drag rail edges · ⌘B split · viewed stays collapsed on Diff</p>
  </div>
</main>
