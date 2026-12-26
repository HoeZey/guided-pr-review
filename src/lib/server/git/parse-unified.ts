import type { FileChange, Hunk } from "../../shared/contracts/guide.ts";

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

// Git quotes each path on its own, and always quotes one that has a double quote in it.
const GIT_HEADER = /^diff --git (?:"a\/(?:[^"\\]|\\.)*"|a\/[^"]+) ("b\/(?:[^"\\]|\\.)*"|b\/[^"]+)$/;
// Git ends the path with a tab when it contains a space.
const NEW_PATH = /^\+\+\+ (?:("b\/(?:[^"\\]|\\.)*"|b\/[^"\t]+)\t?|\/dev\/null)$/;

const PATH_ESCAPES: Record<string, string> = {
  a: "\x07",
  b: "\b",
  t: "\t",
  n: "\n",
  v: "\v",
  f: "\f",
  r: "\r",
};

export function parseUnifiedDiff(text: string): FileChange[] {
  const files: FileChange[] = [];
  let current: DraftFile | undefined;
  let hunk: DraftHunk | undefined;

  const flushHunk = () => {
    if (!current || !hunk) return;
    current.hunks.push({
      header: hunk.header,
      oldStart: hunk.oldStart,
      newStart: hunk.newStart,
      lines: hunk.lines,
    });
    hunk = undefined;
  };

  const flushFile = () => {
    flushHunk();
    if (!current) return;
    files.push(toFileChange(current));
    current = undefined;
  };

  for (const raw of text.split(/\r?\n/)) {
    if (hunk && readHunkLine(hunk, raw)) continue;
    const gitHeader = raw.match(GIT_HEADER);
    if (gitHeader) {
      flushFile();
      current = { path: decodePath(gitHeader[1]), hunks: [], binary: false };
      continue;
    }
    if (!current) continue;
    if (/^Binary files /.test(raw) || /^GIT binary patch$/.test(raw)) {
      current.binary = true;
      continue;
    }
    const plusPath = raw.match(NEW_PATH);
    if (plusPath) {
      if (plusPath[1]) current.path = decodePath(plusPath[1]);
      continue;
    }
    const hunkHeader = raw.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
    if (hunkHeader) {
      flushHunk();
      hunk = {
        header: raw,
        oldStart: Number(hunkHeader[1]),
        newStart: Number(hunkHeader[3]),
        oldLine: Number(hunkHeader[1]),
        newLine: Number(hunkHeader[3]),
        oldLeft: Number(hunkHeader[2] ?? 1),
        newLeft: Number(hunkHeader[4] ?? 1),
        lines: [],
      };
    }
  }
  flushFile();
  return files;
}

type Line = Hunk["lines"][number];

type DraftFile = {
  path: string;
  hunks: Hunk[];
  binary: boolean;
};

type DraftHunk = {
  header: string;
  oldStart: number;
  newStart: number;
  oldLine: number;
  newLine: number;
  oldLeft: number;
  newLeft: number;
  lines: Line[];
};

// The @@ header says how many lines follow. Until they are read, a line is
// content even when it looks like a file header. False means it is not content.
function readHunkLine(hunk: DraftHunk, raw: string): boolean {
  if (hunk.oldLeft <= 0 && hunk.newLeft <= 0) return false;
  const content = raw.slice(1);
  if (raw.startsWith("+")) {
    hunk.lines.push({ type: "added", content, newLine: hunk.newLine });
    hunk.newLine += 1;
    hunk.newLeft -= 1;
    return true;
  }
  if (raw.startsWith("-")) {
    hunk.lines.push({ type: "removed", content, oldLine: hunk.oldLine });
    hunk.oldLine += 1;
    hunk.oldLeft -= 1;
    return true;
  }
  if (raw.startsWith(" ")) {
    hunk.lines.push({ type: "context", content, oldLine: hunk.oldLine, newLine: hunk.newLine });
    hunk.oldLine += 1;
    hunk.newLine += 1;
    hunk.oldLeft -= 1;
    hunk.newLeft -= 1;
    return true;
  }
  return false;
}

// Takes a path as git prints it, with its a/ or b/ prefix. Git quotes unusual
// names like C strings and writes non-ASCII bytes as octal escapes. The latin1
// round trip keeps one character per byte until all escapes are decoded.
function decodePath(printed: string): string {
  if (!printed.startsWith('"')) return printed.slice(2);
  const bytes = Buffer.from(printed.slice(3, -1), "utf8")
    .toString("latin1")
    .replace(/\\([0-7]{3}|.)/g, (_, escape: string) =>
      escape.length === 3
        ? String.fromCharCode(parseInt(escape, 8))
        : (PATH_ESCAPES[escape] ?? escape),
    );
  return Buffer.from(bytes, "latin1").toString("utf8");
}

function toFileChange(draft: DraftFile): FileChange {
  if (draft.binary) {
    return { path: draft.path, stub: true, reason: "binary" };
  }
  let additions = 0;
  let deletions = 0;
  for (const hunk of draft.hunks) {
    for (const line of hunk.lines) {
      if (line.type === "added") additions += 1;
      if (line.type === "removed") deletions += 1;
    }
  }
  const file: FileChange = {
    path: draft.path,
    hunks: draft.hunks,
    additions,
    deletions,
  };
  const language = languageForPath(draft.path);
  if (language) file.language = language;
  return file;
}

function languageForPath(path: string): string | undefined {
  const ext = path.split(".").pop() || "";
  return LANG_BY_EXT[ext];
}
