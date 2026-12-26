import type { FileChange, GuideV1, Hunk } from "../contracts/guide.ts";
import { sectionText } from "./chapter-refs.ts";

type GuideFiles = Pick<GuideV1, "chapters" | "omitted">;

function sortHunks(hunks: Hunk[]): Hunk[] {
  return hunks.slice().sort((a, b) => (a.oldStart ?? a.newStart ?? 0) - (b.oldStart ?? b.newStart ?? 0));
}

function mergeFile(prev: FileChange, next: FileChange): FileChange {
  const hunks = sortHunks([...(prev.hunks || []), ...(next.hunks || [])]);
  const stub = Boolean(prev.stub && next.stub) && hunks.length === 0;
  const merged: FileChange = {
    path: prev.path,
    language: prev.language || next.language,
    hunks: hunks.length ? hunks : undefined,
  };
  if (stub) {
    merged.stub = true;
    merged.reason = prev.reason || next.reason;
  }
  return merged;
}

export function filesForDiff(guide: GuideFiles): FileChange[] {
  const map = new Map<string, FileChange>();
  for (const chapter of guide.chapters) {
    for (const file of chapter.files) {
      const prev = map.get(file.path);
      map.set(
        file.path,
        prev ? mergeFile(prev, file) : { ...file, hunks: file.hunks ? sortHunks(file.hunks) : undefined },
      );
    }
  }
  for (const item of guide.omitted || []) {
    if (map.has(item.path)) continue;
    map.set(item.path, { path: item.path, stub: true, reason: item.reason });
  }
  return [...map.values()].sort((a, b) => compareDirPaths(a.path, b.path));
}

/** The files of the Diff in tree order. A saved diff arrives in the provider's order. */
export function orderedDiffFiles(saved: FileChange[] | undefined, guide: GuideFiles): FileChange[] {
  return saved ? saved.slice().sort((a, b) => compareDirPaths(a.path, b.path)) : filesForDiff(guide);
}

export function compareDirPaths(a: string, b: string): number {
  const left = a.split("/");
  const right = b.split("/");
  const n = Math.min(left.length, right.length);
  for (let i = 0; i < n; i++) {
    const leftLast = i === left.length - 1;
    const rightLast = i === right.length - 1;
    if (leftLast !== rightLast) return leftLast ? 1 : -1;
    const cmp = left[i].localeCompare(right[i]);
    if (cmp) return cmp;
  }
  return left.length - right.length;
}

type DirBucket = {
  dirs: Map<string, DirBucket>;
  files: { name: string; path: string }[];
};

export type FileTreeFile = { kind: "file"; name: string; path: string };
export type FileTreeDir = {
  kind: "dir";
  name: string;
  path: string;
  children: FileTreeNode[];
};
export type FileTreeNode = FileTreeFile | FileTreeDir;

function emptyBucket(): DirBucket {
  return { dirs: new Map(), files: [] };
}

function insertPath(bucket: DirBucket, parts: string[], full: string): void {
  if (parts.length === 1) {
    bucket.files.push({ name: parts[0], path: full });
    return;
  }
  const head = parts[0];
  let next = bucket.dirs.get(head);
  if (!next) {
    next = emptyBucket();
    bucket.dirs.set(head, next);
  }
  insertPath(next, parts.slice(1), full);
}

function nodesFrom(bucket: DirBucket, prefix: string): FileTreeNode[] {
  const dirs: FileTreeNode[] = [...bucket.dirs.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, child]) => {
      const path = prefix ? `${prefix}/${name}` : name;
      return { kind: "dir", name, path, children: nodesFrom(child, path) };
    });
  const files: FileTreeNode[] = bucket.files
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((file) => ({ kind: "file", name: file.name, path: file.path }));
  return [...dirs, ...files];
}

function compactNodes(nodes: FileTreeNode[]): FileTreeNode[] {
  return nodes.map((node) => {
    if (node.kind !== "dir") return node;
    let name = node.name;
    let path = node.path;
    let children = compactNodes(node.children);
    while (children.length === 1 && children[0].kind === "dir") {
      const only = children[0];
      name = `${name} / ${only.name}`;
      path = only.path;
      children = only.children;
    }
    return { kind: "dir", name, path, children };
  });
}

export function fileTree(paths: string[]): FileTreeNode[] {
  const root = emptyBucket();
  for (const path of paths) {
    const parts = path.split("/").filter(Boolean);
    if (!parts.length) continue;
    insertPath(root, parts, path);
  }
  return compactNodes(nodesFrom(root, ""));
}

/** The tree with only these files and the folders that hold them, under the same folder names. */
export function pruneTree(nodes: FileTreeNode[], keep: ReadonlySet<string>): FileTreeNode[] {
  return nodes.flatMap((node): FileTreeNode[] => {
    if (node.kind === "file") return keep.has(node.path) ? [node] : [];
    const children = pruneTree(node.children, keep);
    return children.length ? [{ ...node, children }] : [];
  });
}

export type GuideStop = { chapterId: string; path: string };

export function guideStops(
  chapters: { id: string; files: { path: string }[] }[],
): GuideStop[] {
  return chapters.flatMap((ch) =>
    (ch.files || [])
      .filter((file) => file.path)
      .map((file) => ({ chapterId: ch.id, path: file.path })),
  );
}

export function stepGuide(
  stops: GuideStop[],
  chapterId: string,
  path: string,
  delta: number,
): GuideStop | null {
  if (!stops.length) return null;
  const i = stops.findIndex((stop) => stop.chapterId === chapterId && stop.path === path);
  const from = i < 0 ? 0 : i;
  const j = Math.min(stops.length - 1, Math.max(0, from + delta));
  return stops[j];
}

export function selectGuidePath(
  files: { path: string }[],
  selected: string | null,
  viewed: ReadonlySet<string>,
  chapterId?: string,
  split?: ReadonlySet<string>,
): string | null {
  const keyFor = (path: string) =>
    chapterId !== undefined && split?.has(path) ? guideFileKey(path, chapterId) : path;
  if (selected && files.some((file) => file.path === selected)) return selected;
  return files.find((file) => !viewed.has(keyFor(file.path)))?.path || files[0]?.path || null;
}

export function guideSpyFileIndex(
  files: { top: number; bottom: number }[],
  probe: number,
  atEnd: boolean,
): number {
  if (!files.length) return -1;
  if (atEnd) return files.length - 1;
  let idx = 0;
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (file.top <= probe && file.bottom > probe) return i;
    if (file.top <= probe) idx = i;
  }
  return idx;
}

/** Added and deleted lines of one file: its own counts, else its hunk lines. */
export function fileDiffStats(file: FileChange): { additions: number; deletions: number } {
  if (typeof file.additions === "number" || typeof file.deletions === "number") {
    return { additions: file.additions || 0, deletions: file.deletions || 0 };
  }
  const totals = { additions: 0, deletions: 0 };
  for (const hunk of file.hunks || []) {
    for (const line of hunk.lines || []) {
      if (line.type === "added") totals.additions += 1;
      if (line.type === "removed") totals.deletions += 1;
    }
  }
  return totals;
}

export function diffStats(files: readonly FileChange[]): { additions: number; deletions: number } {
  const totals = { additions: 0, deletions: 0 };
  for (const file of files) {
    const stats = fileDiffStats(file);
    totals.additions += stats.additions;
    totals.deletions += stats.deletions;
  }
  return totals;
}

export function shownDiffCounts(s: { additions: number; deletions: number }): {
  additions?: number;
  deletions?: number;
} {
  const out: { additions?: number; deletions?: number } = {};
  if (s.additions > 0) out.additions = s.additions;
  if (s.deletions > 0) out.deletions = s.deletions;
  return out;
}

/** The chapters that hold each path, numbered as the Guide shows them. */
export function chapterNumbers(chapters: { files: { path: string }[] }[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  chapters.forEach((chapter, index) => {
    for (const path of new Set(chapter.files.map((file) => file.path))) {
      out.set(path, [...(out.get(path) ?? []), index + 1]);
    }
  });
  return out;
}

/** A place in one file: the next line on each side. A stored guide need not have the old side. */
type Place = { old?: number; new: number };

/** One added or removed line, at the place it sits before. */
type Change = Place & { removed: boolean };

/** Below zero when a comes first. Removed lines in a row differ on the old side only; without it they tie. */
function comparePlaces(a: Place, b: Place, tie = 0): number {
  return a.new - b.new || (a.old === undefined || b.old === undefined ? tie : a.old - b.old);
}

/** Where a hunk starts, the place after its last line, and its changes. Unknown without line numbers. */
function hunkSpan(hunk: Hunk): { from: Place; to: Place; changes: Change[] } | undefined {
  let next = hunk.lines.find((line) => line.newLine !== undefined)?.newLine ?? hunk.newStart;
  if (next === undefined) return undefined;
  let old = hunk.lines.find((line) => line.oldLine !== undefined)?.oldLine ?? hunk.oldStart;
  const from = { old, new: next };
  const changes: Change[] = [];
  for (const { type, oldLine, newLine } of hunk.lines) {
    // A line on one side only sits before the next line of the other side.
    if (type !== "added") old = oldLine ?? old;
    if (type !== "removed") next = newLine ?? next;
    if (type !== "context") changes.push({ old, new: next, removed: type === "removed" });
    if (type !== "added" && old !== undefined) old += 1;
    if (type !== "removed") next += 1;
  }
  return { from, to: { old, new: next }, changes };
}

export type ChapterHunks = { number: number; hunks: Hunk[] };

/** What one row says is left out: how many lines, under which name, and which chapters change them. */
export type HiddenRow = { count: number | null; section: string; chapters: number[] };

/**
 * The lines one file leaves out: a row before each hunk that has any, and the chapters in others
 * that change lines after the last hunk. The file's length is not stored.
 */
export function hiddenRows(
  hunks: Hunk[],
  others: ChapterHunks[] = [],
): { before: (HiddenRow | null)[]; after: number[] } {
  const spans = hunks.map(hunkSpan);
  const elsewhere = others.map((other) => ({
    number: other.number,
    changes: other.hunks.flatMap((hunk) => hunkSpan(hunk)?.changes ?? []),
  }));
  const chaptersWith = (hidden: (change: Change) => boolean) =>
    elsewhere.filter((other) => other.changes.some(hidden)).map((other) => other.number);

  const before = hunks.map((hunk, i): HiddenRow | null => {
    const span = spans[i];
    const section = sectionText(hunk.header).trim();
    if (!span || (i > 0 && !spans[i - 1])) {
      return i > 0 || hunk.header ? { count: null, section, chapters: [] } : null;
    }
    // Chapter refs can list hunks out of file order, so look for every part above this one.
    const above = spans.filter(
      (other, j) => other !== undefined && (comparePlaces(other.from, span.from) || j - i) < 0,
    );
    const count = span.from.new - Math.max(1, ...above.map((other) => other!.to.new));
    if (count <= 0) return null;
    // Without old-side numbers, a removed line at the start of this part counts as above it.
    const chapters = chaptersWith(
      (change) =>
        above.every((other) => comparePlaces(change, other!.to) >= 0) &&
        comparePlaces(change, span.from, change.removed ? -1 : 0) < 0,
    );
    return { count, section, chapters };
  });

  if (!spans.length || !spans.every((span) => span !== undefined)) return { before, after: [] };
  const after = chaptersWith((change) => spans.every((span) => comparePlaces(change, span.to) >= 0));
  return { before, after };
}

export function splitPaths(chapters: { files: { path: string }[] }[]): Set<string> {
  return new Set([...chapterNumbers(chapters)].filter(([, list]) => list.length > 1).map(([path]) => path));
}

export function guideFileKey(path: string, chapterId?: string): string {
  if (chapterId === undefined) return path;
  return `${chapterId}\0${path}`;
}

export function markViewed(
  viewed: ReadonlySet<string>,
  collapsed: ReadonlySet<string>,
  path: string,
): { viewed: Set<string>; collapsed: Set<string> } {
  return {
    viewed: new Set([...viewed, path]),
    collapsed: new Set(collapsed),
  };
}

export function unmarkViewed(
  viewed: ReadonlySet<string>,
  collapsed: ReadonlySet<string>,
  path: string,
): { viewed: Set<string>; collapsed: Set<string> } {
  const nextViewed = new Set(viewed);
  nextViewed.delete(path);
  const nextCollapsed = new Set(collapsed);
  nextCollapsed.delete(path);
  return { viewed: nextViewed, collapsed: nextCollapsed };
}

export function collapsedOnDiff(
  viewed: ReadonlySet<string>,
  collapsed: ReadonlySet<string>,
): Set<string> {
  return new Set([...viewed, ...collapsed]);
}

export function serializeViewed(viewed: ReadonlySet<string>): string {
  return JSON.stringify([...viewed].sort());
}

export function parseViewed(raw: string | null): Set<string> {
  if (!raw) return new Set();
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return new Set();
    return new Set(data.filter((item): item is string => typeof item === "string"));
  } catch {
    return new Set();
  }
}

export type Seg = { text: string; changed: boolean };

function tokenize(text: string): string[] {
  return text.match(/\s+|\w+|[^\s\w]/g) ?? (text ? [text] : []);
}

function tokenChanged(left: string[], right: string[]): { left: boolean[]; right: boolean[] } {
  const n = left.length;
  const m = right.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      dp[i][j] =
        left[i - 1] === right[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  const leftChanged = Array(n).fill(true);
  const rightChanged = Array(m).fill(true);
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (left[i - 1] === right[j - 1]) {
      leftChanged[i - 1] = false;
      rightChanged[j - 1] = false;
      i -= 1;
      j -= 1;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      i -= 1;
    } else {
      j -= 1;
    }
  }
  return { left: leftChanged, right: rightChanged };
}

function mergeSegs(tokens: string[], changed: boolean[]): Seg[] {
  const out: Seg[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const last = out[out.length - 1];
    if (last && last.changed === changed[i]) last.text += tokens[i];
    else out.push({ text: tokens[i], changed: changed[i] });
  }
  return out;
}

export function wordSegments(before: string, after: string): { before: Seg[]; after: Seg[] } {
  if (before === after) {
    return {
      before: before ? [{ text: before, changed: false }] : [],
      after: after ? [{ text: after, changed: false }] : [],
    };
  }
  const left = tokenize(before);
  const right = tokenize(after);
  const changed = tokenChanged(left, right);
  return {
    before: mergeSegs(left, changed.left),
    after: mergeSegs(right, changed.right),
  };
}

export type DiffLine = {
  type: string;
  content: string;
  oldLine?: number;
  newLine?: number;
};

export type Lined = DiffLine & { segments?: Seg[] };

export function pairWordDiff(lines: DiffLine[]): Lined[] {
  const out: Lined[] = lines.map((line) => ({ ...line }));
  let i = 0;
  while (i < out.length) {
    if (out[i].type !== "removed") {
      i += 1;
      continue;
    }
    let delEnd = i;
    while (delEnd < out.length && out[delEnd].type === "removed") delEnd += 1;
    let addEnd = delEnd;
    while (addEnd < out.length && out[addEnd].type === "added") addEnd += 1;
    const n = Math.min(delEnd - i, addEnd - delEnd);
    for (let p = 0; p < n; p++) {
      const segs = wordSegments(out[i + p].content, out[delEnd + p].content);
      out[i + p].segments = segs.before;
      out[delEnd + p].segments = segs.after;
    }
    i = addEnd;
  }
  return out;
}

export type SplitRow = { left: Lined | null; right: Lined | null };

export function splitRows(lines: Lined[]): SplitRow[] {
  const rows: SplitRow[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.type === "context") {
      rows.push({ left: line, right: line });
      i += 1;
      continue;
    }
    if (line.type === "removed") {
      let delEnd = i;
      while (delEnd < lines.length && lines[delEnd].type === "removed") delEnd += 1;
      let addEnd = delEnd;
      while (addEnd < lines.length && lines[addEnd].type === "added") addEnd += 1;
      const nDel = delEnd - i;
      const nAdd = addEnd - delEnd;
      const n = Math.max(nDel, nAdd);
      for (let p = 0; p < n; p++) {
        rows.push({
          left: p < nDel ? lines[i + p] : null,
          right: p < nAdd ? lines[delEnd + p] : null,
        });
      }
      i = addEnd;
      continue;
    }
    rows.push({ left: null, right: line });
    i += 1;
  }
  return rows;
}

export type UnchangedGap = { type: "gap"; count: number };

export function isUnchangedGap(item: unknown): item is UnchangedGap {
  return typeof item === "object" && item !== null && (item as UnchangedGap).type === "gap";
}

export function withUnchangedGaps<T>(
  items: T[],
  hide: boolean,
  unchanged: (item: T) => boolean,
): (T | UnchangedGap)[] {
  if (!hide) return items;
  const out: (T | UnchangedGap)[] = [];
  let i = 0;
  while (i < items.length) {
    if (!unchanged(items[i])) {
      out.push(items[i]);
      i += 1;
      continue;
    }
    let j = i;
    while (j < items.length && unchanged(items[j])) j += 1;
    out.push({ type: "gap", count: j - i });
    i = j;
  }
  return out;
}

export type Painted = { content: string; color?: string; changed: boolean };

export function overlaySegments(
  tokens: { content: string; color?: string }[],
  segments: Seg[] | undefined,
): Painted[] {
  if (!segments?.length) {
    return tokens.map((tok) => ({ content: tok.content, color: tok.color, changed: false }));
  }
  const out: Painted[] = [];
  let segI = 0;
  let segOff = 0;
  for (const tok of tokens) {
    let tokOff = 0;
    while (tokOff < tok.content.length && segI < segments.length) {
      const seg = segments[segI];
      const take = Math.min(tok.content.length - tokOff, seg.text.length - segOff);
      if (take <= 0) break;
      out.push({
        content: tok.content.slice(tokOff, tokOff + take),
        color: tok.color,
        changed: seg.changed,
      });
      tokOff += take;
      segOff += take;
      if (segOff >= seg.text.length) {
        segI += 1;
        segOff = 0;
      }
    }
    if (tokOff < tok.content.length) {
      out.push({
        content: tok.content.slice(tokOff),
        color: tok.color,
        changed: false,
      });
    }
  }
  return out;
}

export type DiffLayout = "unified" | "split";

export function parseDiffLayout(raw: string | null, fallback: DiffLayout): DiffLayout {
  return raw === "unified" || raw === "split" ? raw : fallback;
}

// A fence may sit in a list or a quote.
const FENCE = /^((?:&gt;|[ \t]|[-*+][ \t]|\d+[.)][ \t])*)(`{3,}(?!.*`)|~{3,})/;
// Code and bold stay inside one block. A blank line, a fence, a quote and a list item each start
// one, and a heading is one of its own. A fenced block starts with "&#" by the time this runs.
const BLOCK = /(^(?=[ \t]*(?:$|&gt;|&#|(?:[-*+]|\d+[.)])(?!\S)))|^[ \t]*#{1,6}(?!\S).*)/m;
const CODE_SPAN = /(?<!`)(`+)(?!`)(.+?)(?<!`)\1(?!`)/gs;
const BOLD = /\*\*(?=\S)([^*]+)(?<=\S)\*\*/g;

/** The line after the fenced block that starts here, or this same line when none does. */
function fenceEnd(lines: string[], start: number): number {
  const [, lead, fence] = FENCE.exec(lines[start]) ?? [];
  if (!fence) return start;
  // Only a mark on the fence's own line shows where the list or the quote ends.
  const mark = lead.trim();
  const close = new RegExp(`^(?:${mark && "&gt;|"}[ \\t])*${fence}${fence[0]}*[ \\t]*$`);
  let blank = 0;
  for (let at = start + 1; at < lines.length; at += 1) {
    // After a blank line, text at the margin is outside the list or the quote.
    if (blank && mark && /^\S/.test(lines[at])) break;
    if (close.test(lines[at])) return at + 1;
    if (lead && !lines[at].trim()) blank ||= at;
  }
  // Never closed: with something in front it ends at the blank line, at the margin with the text.
  return blank || lines.length;
}

/** One character of a name. In shell and YAML $ stands in front of a variable; elsewhere it is part of a name. */
function nameChar(lang: string): string {
  const dollar = /^(?:bash|yaml)$/.test(lang) ? "" : "$";
  const hyphen = /^(?:css|html|yaml|toml|json)$/.test(lang) ? "-" : "";
  return `[\\p{L}\\p{N}_${dollar}${hyphen}]`;
}

const DEFINES = /(?<![\p{L}\p{N}_$-])(?:def|class|function|func|fn|const|let|var|type|interface|enum|struct)\s+$/u;

/** Where a term stands in a line of code. A term that starts or ends a name matches whole names only. */
export function termMatches(text: string, term: string, lang: string): { start: number; end: number }[] {
  const typed = term.trim();
  if (!typed) return [];
  const name = nameChar(lang);
  const before = new RegExp(`^${name}`, "u").test(typed) ? `(?<!${name})` : "";
  const after = new RegExp(`${name}$`, "u").test(typed) ? `(?!${name})` : "";
  const body = typed.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
  return [...text.matchAll(new RegExp(before + body + after, "gu"))].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
}

/** Whether the match that starts here is the name being defined. */
export function isDefinition(text: string, start: number): boolean {
  return DEFINES.test(text.slice(0, start));
}

/** Whether a line that shows in these files holds the term. */
export function linesHaveTerm(
  files: (Pick<FileChange, "hunks" | "stub"> & { lang: string })[],
  term: string,
  hideUnchanged: boolean,
): boolean {
  return files.some(
    (file) =>
      !file.stub &&
      (file.hunks ?? []).some((hunk) =>
        (hunk.lines ?? []).some(
          (line) =>
            !(hideUnchanged && line.type === "context") &&
            termMatches(line.content, term, file.lang).length > 0,
        ),
      ),
  );
}

/** The HTML of a piece of prose. A code span that isTerm accepts becomes a button around its code. */
export function formatCopy(raw: string, isTerm?: (code: string) => boolean): string {
  // Typed text has no "&#" once it is escaped, so the last step restores only these.
  const asTyped = (code: string) => code.replace(/[*`~]/g, (mark) => `&#${mark.charCodeAt(0)};`);
  const lines = String(raw)
    .replace(/\r\n?/g, "\n")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .split("\n");
  for (let at = 0; at < lines.length; at += 1) {
    const end = fenceEnd(lines, at);
    if (end > at) lines.splice(at, end - at, asTyped(lines.slice(at, end).join("<br>")));
  }
  const html = lines
    .join("\n")
    .split(BLOCK)
    .map((block) =>
      block
        .replace(CODE_SPAN, (_, _ticks, code: string) => {
          const html = `<code>${asTyped(code)}</code>`;
          const typed = code.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
          return isTerm?.(typed) ? `<button type="button" class="term">${html}</button>` : html;
        })
        .replace(BOLD, "<strong>$1</strong>"),
    )
    .join("")
    .replace(/\n(?:[ \t]*\n)+/g, "</p><p>")
    .replace(/\n/g, "<br>")
    .replace(/&#(\d+);/g, (_, mark) => String.fromCharCode(Number(mark)));
  return `<p>${html}</p>`;
}
