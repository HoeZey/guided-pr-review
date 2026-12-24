import type { CatalogSnapshot } from "$lib/shared/contracts/catalog";
import type { FileChange, GuideV1 } from "$lib/shared/contracts/guide";
import type { ReviewDiff } from "$lib/shared/contracts/persistence";
import { pullRequestSyncKey } from "$lib/shared/contracts/provenance";
import { guideSpyFileIndex } from "$lib/shared/domain/guide-view";
import { catalogItemByKey, sourceCommitMoved, stripHeads } from "$lib/shared/domain/overview";
import { fileDiffStats, type FileChapters } from "../code/project";

export const OMITTED_CHAPTER_ID = "__omitted__";

export type GuideNavChapter = {
  id: string;
  kind: string;
  title: string;
  why: string;
  files: FileChange[];
  _omitted?: boolean;
};

/** What the Guide's opening section shows. An absent value is one the review does not have. */
export function projectOpening(
  guide: GuideV1,
  diff: ReviewDiff | undefined,
  catalog: readonly CatalogSnapshot[],
  outdatedWarning: string | undefined,
) {
  const source = guide.source;
  const item = source ? catalogItemByKey(catalog, pullRequestSyncKey(source)) : undefined;

  const changed = diff?.files ?? guide.chapters.flatMap((chapter) => chapter.files);
  const paths = new Set(changed.map((file) => file.path));
  if (!diff) for (const file of guide.omitted ?? []) paths.add(file.path);

  const stats = changed.map(fileDiffStats);
  let additions = stats.reduce((sum, file) => sum + file.additions, 0);
  let deletions = stats.reduce((sum, file) => sum + file.deletions, 0);
  if (!diff) {
    additions = guide.additions ?? additions;
    deletions = guide.deletions ?? deletions;
  }

  const commits = diff?.intent?.commits.length;
  // The same rule as the book on Home: a closed pull request cannot go out of date.
  const diffMoved =
    !!source &&
    !!diff &&
    (!item || item.status === "active") &&
    sourceCommitMoved(source.sourceCommit, diff.sourceCommit);

  return {
    author: item?.author,
    branches: source
      ? { from: stripHeads(source.sourceRef), into: stripHeads(source.targetRef) }
      : undefined,
    range: source ? undefined : guide.range,
    files: paths.size,
    additions,
    deletions,
    commits: commits ? `${commits}${diff?.intent?.truncated ? "+" : ""}` : undefined,
    outdated: Boolean(outdatedWarning) || diffMoved,
    description: diff?.intent?.description?.trim() || undefined,
  };
}

export function sectionId(chapterId: string): string {
  return `section-${chapterId}`;
}

export function fileId(chapterId: string, index: number): string {
  return `file-${chapterId}-${index}`;
}

export function chaptersForNav(data: Pick<GuideV1, "chapters" | "omitted">): GuideNavChapter[] {
  const list: GuideNavChapter[] = data.chapters.map((chapter) => ({
    id: chapter.id,
    kind: chapter.kind ?? "",
    title: chapter.title,
    why: chapter.why,
    files: chapter.files,
  }));
  if (data.omitted?.length) {
    list.push({
      id: OMITTED_CHAPTER_ID,
      kind: "noise",
      title: "Omitted",
      why: "Binary or unreadable paths.",
      files: [],
      _omitted: true,
    });
  }
  return list;
}

/** Links to a file in each of these chapters, by the numbers the Guide shows. */
export function chapterLinks(
  chapters: GuideV1["chapters"],
  numbers: number[],
  path: string,
  open: (chapterId: string, path: string, id: string) => void,
): FileChapters["links"] {
  return numbers.map((number) => {
    const chapter = chapters[number - 1];
    const id = fileId(chapter.id, chapter.files.findIndex((file) => file.path === path));
    return { number, title: chapter.title, href: `#${id}`, open: () => open(chapter.id, path, id) };
  });
}

export function progressParts(index: number, total: number): { idx: string; tot: string } {
  return {
    idx: String(index + 1).padStart(2, "0"),
    tot: String(total).padStart(2, "0"),
  };
}

export function readGuideSpy(main: HTMLElement): {
  chapterId: string | null;
  path: string | null;
} {
  const mainRect = main.getBoundingClientRect();
  const probe = mainRect.top + Math.min(120, mainRect.height * 0.4);
  const files = [...main.querySelectorAll<HTMLElement>(".file.stage")];
  const atEnd = main.scrollTop + main.clientHeight >= main.scrollHeight - 8;
  const idx = guideSpyFileIndex(
    files.map((el) => {
      const box = el.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom };
    }),
    probe,
    atEnd,
  );
  const file = idx >= 0 ? files[idx] : null;
  if (file) {
    const section = file.closest(".guide-section");
    const chapterId =
      section?.id.startsWith("section-") ? section.id.slice("section-".length) : null;
    return { chapterId, path: file.dataset.path ?? null };
  }
  const sections = main.querySelectorAll<HTMLElement>(".guide-section");
  let section: HTMLElement | null = null;
  for (const el of sections) {
    if (el.getBoundingClientRect().top <= probe) section = el;
  }
  const chapterId =
    section?.id.startsWith("section-") ? section.id.slice("section-".length) : null;
  return { chapterId, path: null };
}
