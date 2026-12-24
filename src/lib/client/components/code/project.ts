import type { FileChange } from "$lib/shared/contracts/guide";
import {
  isUnchangedGap,
  pairWordDiff,
  splitRows,
  withUnchangedGaps,
  type DiffLine,
  type Lined,
  type SplitRow,
  type UnchangedGap,
} from "$lib/shared/domain/guide-view";

export type UnifiedItem = Lined | UnchangedGap;
export type SplitItem = SplitRow | UnchangedGap;

const LANG_BY_EXT: Record<string, string> = {
  py: "python",
  ts: "typescript",
  tsx: "tsx",
  js: "javascript",
  jsx: "jsx",
  json: "json",
  sh: "bash",
  bash: "bash",
  md: "markdown",
  rs: "rust",
  go: "go",
  yml: "yaml",
  yaml: "yaml",
  toml: "toml",
  html: "html",
  css: "css",
  java: "java",
};

export function languageFor(file: Pick<FileChange, "language" | "path">): string {
  if (file.language) return file.language;
  const ext = file.path.split(".").pop() || "";
  return LANG_BY_EXT[ext] || "";
}

/** Digits in the longest line number of a file, so all its rows get the same gutter. */
export function lineNumberDigits(file: Pick<FileChange, "hunks">): number {
  let last = 0;
  for (const hunk of file.hunks || []) {
    for (const line of hunk.lines || []) {
      last = Math.max(last, line.oldLine ?? 0, line.newLine ?? 0);
    }
  }
  return String(last).length;
}

export function pathParts(path: string): { name: string; dir: string } {
  const i = path.lastIndexOf("/");
  return i < 0 ? { name: path, dir: "" } : { name: path.slice(i + 1), dir: path.slice(0, i) };
}

/** The other places a file is in, as its header names them. */
export type FileChapters = {
  lead: "Also in" | "Explained in";
  links: { number: number; title: string; href: string; open: () => void }[];
};

function splitRowUnchanged(row: SplitRow): boolean {
  const types = [row.left?.type, row.right?.type].filter((t): t is string => Boolean(t));
  return types.length > 0 && types.every((t) => t === "context");
}

export function projectHunkLines(
  lines: DiffLine[],
  hideUnchanged: boolean,
): { unified: UnifiedItem[]; split: SplitItem[] } {
  const lined = pairWordDiff(lines);
  return {
    unified: withUnchangedGaps(lined, hideUnchanged, (line) => line.type === "context"),
    split: withUnchangedGaps(splitRows(lined), hideUnchanged, splitRowUnchanged),
  };
}

/**
 * How high the code of a file is, in pixels, before the browser has laid it out. The row heights
 * are the ones in global.css. Comments are not counted.
 */
export function codeHeight(hunks: (UnifiedItem | SplitItem)[][], hiddenRowCount: number): number {
  const rows = hunks.flat().reduce((sum, item) => sum + (isUnchangedGap(item) ? 24 : 20), 0);
  return rows + hiddenRowCount * 28;
}
