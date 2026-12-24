import assert from "node:assert/strict";
import { test } from "node:test";
import { GuideV1 } from "../contracts/guide.ts";
import {
  collapsedOnDiff,
  filesForDiff,
  guideFileKey,
  markViewed,
  parseViewed,
  selectGuidePath,
  serializeViewed,
  splitPaths,
  chapterNumbers,
  unmarkViewed,
  wordSegments,
  pairWordDiff,
  overlaySegments,
  splitRows,
  withUnchangedGaps,
  compareDirPaths,
  fileTree,
  orderedDiffFiles,
  pruneTree,
  guideStops,
  stepGuide,
  parseDiffLayout,
  guideSpyFileIndex,
  shownDiffCounts,
  formatCopy,
} from "./guide-view.ts";

function guide(chapters: GuideV1["chapters"], omitted?: GuideV1["omitted"]): GuideV1 {
  return GuideV1.parse({
    version: 1,
    title: "T",
    base: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    head: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    chapters,
    omitted,
  });
}

function file(
  path: string,
  hunks: NonNullable<GuideV1["chapters"][0]["files"][0]["hunks"]>,
) {
  return { path, language: "python", hunks };
}

test("filesForDiff is directory-tree-sorted and one row per path", () => {
  const data = guide([
    {
      id: "core",
      kind: "core",
      title: "Core",
      why: "Behavior.",
      files: [
        file("z.py", [{ oldStart: 1, lines: [{ type: "added", content: "z", newLine: 1 }] }]),
        file("a.py", [{ oldStart: 10, lines: [{ type: "added", content: "a1", newLine: 10 }] }]),
      ],
    },
    {
      id: "tests",
      kind: "tests",
      title: "Tests",
      why: "Assert.",
      files: [
        file("a.py", [{ oldStart: 4, lines: [{ type: "added", content: "a0", newLine: 4 }] }]),
      ],
    },
  ]);
  const rows = filesForDiff(data);
  assert.deepEqual(
    rows.map((row) => row.path),
    ["a.py", "z.py"],
  );
  assert.equal(rows.length, 2);
});

test("filesForDiff orders a path hunks by oldStart", () => {
  const data = guide([
    {
      id: "core",
      kind: "core",
      title: "Core",
      why: "Behavior.",
      files: [
        file("a.py", [{ oldStart: 10, lines: [{ type: "added", content: "later", newLine: 10 }] }]),
      ],
    },
    {
      id: "tests",
      kind: "tests",
      title: "Tests",
      why: "Assert.",
      files: [
        file("a.py", [{ oldStart: 4, lines: [{ type: "added", content: "earlier", newLine: 4 }] }]),
      ],
    },
  ]);
  const [row] = filesForDiff(data);
  assert.deepEqual(
    (row.hunks || []).map((hunk) => hunk.oldStart),
    [4, 10],
  );
});

test("filesForDiff adds omitted paths as stubs", () => {
  const data = guide(
    [
      {
        id: "core",
        kind: "core",
        title: "Core",
        why: "Behavior.",
        files: [file("a.py", [{ lines: [{ type: "added", content: "a", newLine: 1 }] }])],
      },
    ],
    [{ path: "docs/diagram.png", reason: "binary" }],
  );
  const rows = filesForDiff(data);
  assert.deepEqual(
    rows.map((row) => row.path),
    ["docs/diagram.png", "a.py"],
  );
  const stub = rows[0];
  assert.equal(stub.stub, true);
  assert.equal(stub.reason, "binary");
});

test("markViewed puts a Guide-viewed path into the Diff collapsed set", () => {
  const next = markViewed(new Set<string>(), new Set(["other.py"]), "a.py");
  assert.equal(next.viewed.has("a.py"), true);
  const onDiff = collapsedOnDiff(next.viewed, next.collapsed);
  assert.equal(onDiff.has("a.py"), true);
  assert.equal(onDiff.has("other.py"), true);
  const expanded = collapsedOnDiff(next.viewed, new Set());
  assert.equal(expanded.has("a.py"), true);
  const cleared = unmarkViewed(next.viewed, next.collapsed, "a.py");
  assert.equal(cleared.viewed.has("a.py"), false);
  assert.equal(collapsedOnDiff(cleared.viewed, cleared.collapsed).has("a.py"), false);

  const once = splitPaths([
    { files: [{ path: "a.py" }, { path: "a.py" }] },
    { files: [{ path: "b.py" }] },
  ]);
  assert.equal(once.has("a.py"), false);
  const split = splitPaths([
    { files: [{ path: "a.py" }] },
    { files: [{ path: "a.py" }, { path: "b.py" }] },
  ]);
  assert.equal(split.has("a.py"), true);
  assert.equal(split.has("b.py"), false);

  const key = guideFileKey("a.py", "chapter-1");
  assert.equal(guideFileKey("a.py"), "a.py");
  assert.equal(key, "chapter-1\0a.py");
  const stored = markViewed(new Set<string>(), new Set(["other.py"]), key);
  assert.deepEqual([...parseViewed(serializeViewed(stored.viewed))], [key]);
  assert.equal(collapsedOnDiff(stored.viewed, stored.collapsed).has("a.py"), false);
  const files = [{ path: "a.py" }, { path: "b.py" }];
  assert.equal(selectGuidePath(files, null, stored.viewed, "chapter-2", split), "a.py");
  assert.equal(selectGuidePath(files, null, stored.viewed, "chapter-1", split), "b.py");
});

test("viewed set round-trips through JSON", () => {
  const raw = serializeViewed(new Set(["b.py", "a.py"]));
  assert.equal(raw, '["a.py","b.py"]');
  assert.deepEqual([...parseViewed(raw)], ["a.py", "b.py"]);
  assert.equal(parseViewed("not-json").size, 0);
  assert.equal(parseViewed(null).size, 0);
});

test("wordSegments marks the renamed token on a worked example", () => {
  const { before, after } = wordSegments(
    "maps = list_maps(model.workflow_id)",
    "maps = list_maps(snapshot.workflow_id)",
  );
  assert.deepEqual(
    before.filter((seg) => seg.changed).map((seg) => seg.text),
    ["model"],
  );
  assert.deepEqual(
    after.filter((seg) => seg.changed).map((seg) => seg.text),
    ["snapshot"],
  );
});

test("pairWordDiff pairs a deleted line with the following added line", () => {
  const lined = pairWordDiff([
    { type: "context", content: "keep" },
    { type: "removed", content: "maps = list_maps(model.workflow_id)" },
    { type: "added", content: "maps = list_maps(snapshot.workflow_id)" },
    { type: "added", content: "extra = 1" },
  ]);
  assert.deepEqual(
    lined[1].segments?.filter((seg) => seg.changed).map((seg) => seg.text),
    ["model"],
  );
  assert.deepEqual(
    lined[2].segments?.filter((seg) => seg.changed).map((seg) => seg.text),
    ["snapshot"],
  );
  assert.equal(lined[0].segments, undefined);
  assert.equal(lined[3].segments, undefined);
});

test("overlaySegments marks changed ranges on highlighter tokens", () => {
  const painted = overlaySegments(
    [
      { content: "maps = list_maps(", color: "#111" },
      { content: "model", color: "#00f" },
      { content: ".workflow_id)", color: "#111" },
    ],
    wordSegments(
      "maps = list_maps(model.workflow_id)",
      "maps = list_maps(snapshot.workflow_id)",
    ).before,
  );
  assert.deepEqual(
    painted.filter((tok) => tok.changed).map((tok) => tok.content),
    ["model"],
  );
});

test("splitRows puts a replace on one row and leftover adds on the right", () => {
  const rows = splitRows(
    pairWordDiff([
      { type: "context", content: "keep", oldLine: 1, newLine: 1 },
      { type: "removed", content: "old", oldLine: 2 },
      { type: "added", content: "new", newLine: 2 },
      { type: "added", content: "extra", newLine: 3 },
    ]),
  );
  assert.equal(rows.length, 3);
  assert.equal(rows[0].left?.content, "keep");
  assert.equal(rows[0].right?.content, "keep");
  assert.equal(rows[1].left?.type, "removed");
  assert.equal(rows[1].right?.type, "added");
  assert.equal(rows[1].right?.content, "new");
  assert.equal(rows[2].left, null);
  assert.equal(rows[2].right?.content, "extra");
});

test("splitRows puts leftover removes on the left", () => {
  const rows = splitRows(
    pairWordDiff([
      { type: "removed", content: "gone", oldLine: 1 },
      { type: "removed", content: "also", oldLine: 2 },
      { type: "added", content: "kept", newLine: 1 },
    ]),
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[0].left?.content, "gone");
  assert.equal(rows[0].right?.content, "kept");
  assert.equal(rows[1].left?.content, "also");
  assert.equal(rows[1].right, null);
});

test("withUnchangedGaps collapses a context run and keeps the add", () => {
  const out = withUnchangedGaps(
    [
      { type: "context", content: "a" },
      { type: "context", content: "b" },
      { type: "added", content: "c" },
      { type: "context", content: "d" },
    ],
    true,
    (line) => line.type === "context",
  );
  assert.equal(out.length, 3);
  assert.deepEqual(out[0], { type: "gap", count: 2 });
  assert.equal(out[1].type, "added");
  assert.deepEqual(out[2], { type: "gap", count: 1 });
});

test("compareDirPaths puts directories before files at each level", () => {
  const paths = ["README.md", "app/a.py", "app/routers/x.py", "tests/b.py"];
  assert.deepEqual(paths.slice().sort(compareDirPaths), [
    "app/routers/x.py",
    "app/a.py",
    "tests/b.py",
    "README.md",
  ]);
});

test("fileTree compact-folds single-child dirs and lists root files", () => {
  const tree = fileTree([
    ".gitignore",
    ".cursor/rules/personal/caveman.mdc",
    ".cursor/rules/personal/backticks.mdc",
    "app/a.py",
    "app/routers/x.py",
  ]);
  assert.deepEqual(tree, [
    {
      kind: "dir",
      name: ".cursor / rules / personal",
      path: ".cursor/rules/personal",
      children: [
        { kind: "file", name: "backticks.mdc", path: ".cursor/rules/personal/backticks.mdc" },
        { kind: "file", name: "caveman.mdc", path: ".cursor/rules/personal/caveman.mdc" },
      ],
    },
    {
      kind: "dir",
      name: "app",
      path: "app",
      children: [
        {
          kind: "dir",
          name: "routers",
          path: "app/routers",
          children: [{ kind: "file", name: "x.py", path: "app/routers/x.py" }],
        },
        { kind: "file", name: "a.py", path: "app/a.py" },
      ],
    },
    { kind: "file", name: ".gitignore", path: ".gitignore" },
  ]);
});

test("stepGuide walks to the next file then the next chapter", () => {
  const stops = guideStops([
    { id: "a", files: [{ path: "1.ts" }, { path: "2.ts" }] },
    { id: "b", files: [{ path: "3.ts" }] },
  ]);
  assert.deepEqual(stepGuide(stops, "a", "1.ts", 1), { chapterId: "a", path: "2.ts" });
  assert.deepEqual(stepGuide(stops, "a", "2.ts", 1), { chapterId: "b", path: "3.ts" });
  assert.deepEqual(stepGuide(stops, "b", "3.ts", 1), { chapterId: "b", path: "3.ts" });
  assert.deepEqual(stepGuide(stops, "a", "2.ts", -1), { chapterId: "a", path: "1.ts" });
});

test("parseDiffLayout keeps a saved Diff mode and falls back per tab", () => {
  assert.equal(parseDiffLayout("split", "unified"), "split");
  assert.equal(parseDiffLayout("unified", "split"), "unified");
  assert.equal(parseDiffLayout(null, "unified"), "unified");
  assert.equal(parseDiffLayout("nope", "split"), "split");
});

test("selectGuidePath keeps a path that is still in the chapter", () => {
  const files = [{ path: "a.ts" }, { path: "b.ts" }];
  assert.equal(selectGuidePath(files, "b.ts", new Set(["a.ts"])), "b.ts");
});

test("selectGuidePath uses the first unviewed path when the selection is missing", () => {
  const files = [{ path: "a.ts" }, { path: "b.ts" }];
  assert.equal(selectGuidePath(files, null, new Set()), "a.ts");
  assert.equal(selectGuidePath(files, "gone.ts", new Set(["a.ts"])), "b.ts");
});

test("selectGuidePath uses the first file when every path is viewed", () => {
  const files = [{ path: "a.ts" }, { path: "b.ts" }];
  assert.equal(selectGuidePath(files, null, new Set(["a.ts", "b.ts"])), "a.ts");
  assert.equal(selectGuidePath([], null, new Set()), null);
});

test("guideSpyFileIndex snaps to the last file at the end of the scroller", () => {
  const files = [
    { top: 0, bottom: 800 },
    { top: 800, bottom: 900 },
  ];
  assert.equal(guideSpyFileIndex(files, 16, false), 0);
  assert.equal(guideSpyFileIndex(files, 16, true), 1);
  assert.equal(guideSpyFileIndex(files, 820, false), 1);
  assert.equal(guideSpyFileIndex([], 16, true), -1);
});

test("shownDiffCounts omits a side when its count is zero", () => {
  assert.deepEqual(shownDiffCounts({ additions: 3, deletions: 0 }), { additions: 3 });
  assert.deepEqual(shownDiffCounts({ additions: 0, deletions: 2 }), { deletions: 2 });
  assert.deepEqual(shownDiffCounts({ additions: 0, deletions: 0 }), {});
  assert.deepEqual(shownDiffCounts({ additions: 4, deletions: 1 }), {
    additions: 4,
    deletions: 1,
  });
});

test("formatCopy reads Windows line ends and leaves fenced blocks as typed", () => {
  assert.equal(formatCopy("One.\r\n\r\nTwo."), "<p>One.</p><p>Two.</p>");
  assert.equal(formatCopy("```ts\nconst a = 1;\n```"), "<p>```ts<br>const a = 1;<br>```</p>");
});

test("formatCopy applies no bold to globs or inside code, and none across blocks", () => {
  const cases = [
    ["Covers src/** and test/** too.", "<p>Covers src/** and test/** too.</p>"],
    ["Covers src/** and **not** test/**.", "<p>Covers src/** and <strong>not</strong> test/**.</p>"],
    ["Changed paths:\n- src/**\n- test/**", "<p>Changed paths:<br>- src/**<br>- test/**</p>"],
    ["1. src/**\n2. test/**", "<p>1. src/**<br>2. test/**</p>"],
    ["> src/**\n> test/**", "<p>&gt; src/**<br>&gt; test/**</p>"],
    ["## In src/**\ntest/** too", "<p>## In src/**<br>test/** too</p>"],
    ["* **Pin the\n  version** first", "<p>* <strong>Pin the<br>  version</strong> first</p>"],
    [
      "Move `src/**/a.ts` to `lib/**/a.ts`.",
      "<p>Move <code>src/**/a.ts</code> to <code>lib/**/a.ts</code>.</p>",
    ],
    [
      "Covers src/** first.\n\nThen test/** too.",
      "<p>Covers src/** first.</p><p>Then test/** too.</p>",
    ],
    [
      "Covers src/** first.\n \t\nThen test/** too.",
      "<p>Covers src/** first.</p><p>Then test/** too.</p>",
    ],
    ["```py\na(**kwargs)\nb(**kwargs)\n```", "<p>```py<br>a(**kwargs)<br>b(**kwargs)<br>```</p>"],
    ["See **a\n```\nb\n```\nc** end.", "<p>See **a<br>```<br>b<br>```<br>c** end.</p>"],
    [
      "Pass `**kw`, **not** `**args`.",
      "<p>Pass <code>**kw</code>, <strong>not</strong> <code>**args</code>.</p>",
    ],
    [
      "**Pin `a/**/b` in\ntwo lines**.",
      "<p><strong>Pin <code>a/**/b</code> in<br>two lines</strong>.</p>",
    ],
  ];
  for (const [raw, html] of cases) assert.equal(formatCopy(raw), html);
});

test("formatCopy pairs the backticks of a code span within its block", () => {
  const cases = [
    [
      "- Accept a ` as a quote\n- Run `npm test`",
      "<p>- Accept a ` as a quote<br>- Run <code>npm test</code></p>",
    ],
    ["Accept a `\n  1) Run `x`", "<p>Accept a `<br>  1) Run <code>x</code></p>"],
    ["Accept a `\n> Run `x`", "<p>Accept a `<br>&gt; Run <code>x</code></p>"],
    ["Accept a `\n### Run `x`", "<p>Accept a `<br>### Run <code>x</code></p>"],
    [
      "## Use ` here\nRun `npm test` first.",
      "<p>## Use ` here<br>Run <code>npm test</code> first.</p>",
    ],
    ["- Run `npm run\n  build` first", "<p>- Run <code>npm run<br>  build</code> first</p>"],
    [
      "Run `npm run\nbuild` and `npm test` first.",
      "<p>Run <code>npm run<br>build</code> and <code>npm test</code> first.</p>",
    ],
    ["Run `npm run\r\nbuild`.", "<p>Run <code>npm run<br>build</code>.</p>"],
    ["Type ``a`b`` or `c`.", "<p>Type <code>a`b</code> or <code>c</code>.</p>"],
    ["A stray ` here.\n\nThen `x`.", "<p>A stray ` here.</p><p>Then <code>x</code>.</p>"],
    ["A stray ` here.\n  \nThen `x`.", "<p>A stray ` here.</p><p>Then <code>x</code>.</p>"],
    ["Show `<b>&#42;</b>`.", "<p>Show <code>&lt;b&gt;&amp;#42;&lt;/b&gt;</code>.</p>"],
  ];
  for (const [raw, html] of cases) assert.equal(formatCopy(raw), html);
});

test("formatCopy leaves a fenced block as typed and formats the text around it", () => {
  const around = (block: string) => `A stray \` here.\n${block}\nThen \`x\`.\n\nLast \`z\`.`;
  const blocks = [
    "```sh\necho `date`\n\n\nls `a\n```",
    "~~~\necho `date`\n\nls\n~~~",
    "````md\n```\na `b\n```\n````",
    "- ```sh\n  echo `date`\n\n  ls\n  ```",
    "1. Run:\n\n    ```\n    a `b\n    ```",
    "> ```\n> a `b\n>\n> <i>\n> ```",
    "```md\n> ```\n> a `b`\n> ```\n```",
    // With only spaces in front, text at the margin does not end it, and a bare marker does.
    " ```sh\nnpm ci\n\necho `date` **x**\n ```",
    "- Run:\n  ```\n  a\n\n  b `c`\n```",
    "\t~~~\n\ta\n\n\nb `c`\n\nd `e\n\t~~~",
    "  ```md\n> ```\n> a `b`\n\n> ```\n  ```",
  ];
  for (const block of blocks) {
    const typed = block.replace(/</g, "&lt;").replace(/>/g, "&gt;");
    // Only the list text above a fence can start a new paragraph.
    const shown = typed.replace("Run:\n\n", "Run:</p><p>").replace(/\n/g, "<br>");
    assert.equal(
      formatCopy(around(block)),
      `<p>A stray \` here.<br>${shown}<br>Then <code>x</code>.</p><p>Last <code>z</code>.</p>`,
    );
  }
  // A long description can be cut inside a block.
  assert.equal(
    formatCopy("See `x`.\n```\na `b\n\nc` **d**"),
    "<p>See <code>x</code>.<br>```<br>a `b<br><br>c` **d**</p>",
  );
});

test("formatCopy ends an open fence in a quote or a list at the next blank line", () => {
  const after = "After `x` and **b**.\n\n```\nc `d`\n\n```\nEnd `y`.";
  const shownAfter =
    "After <code>x</code> and <strong>b</strong>.</p><p>```<br>c `d`<br><br>```<br>End <code>y</code>.</p>";
  const cases = [
    ["> ```\n> a `b", "&gt; ```<br>&gt; a `b"],
    ["- ```\n  a `b", "- ```<br>  a `b"],
    ["- ```\n  a\n\n  b `c`", "- ```<br>  a</p><p>  b <code>c</code>"],
  ];
  for (const [open, shown] of cases) {
    assert.equal(formatCopy(`${open}\n\n${after}`), `<p>${shown}</p><p>${shownAfter}`);
  }
  // The next block can be a fence of its own.
  assert.equal(
    formatCopy("- ```\n  a\n\n```\nb `c`\n```\nEnd `y`."),
    "<p>- ```<br>  a</p><p>```<br>b `c`<br>```<br>End <code>y</code>.</p>",
  );
  // With only spaces in front, it ends there when no bare marker follows.
  assert.equal(
    formatCopy("1. Run:\n   ```\n   a `b\n\nAfter `x` and **b**."),
    "<p>1. Run:<br>   ```<br>   a `b</p><p>After <code>x</code> and <strong>b</strong>.</p>",
  );
  assert.equal(
    formatCopy("1. Run:\n   ```\n   a `b\n\n> ```\n> c `d`\n> ```\nEnd `y`."),
    "<p>1. Run:<br>   ```<br>   a `b</p><p>&gt; ```<br>&gt; c `d`<br>&gt; ```<br>End <code>y</code>.</p>",
  );
});

test("formatCopy renders paragraphs, code, and bold without raw HTML", () => {
  const html = formatCopy("Pin `SNAPSHOT`.\n\nThen **rebuild**.\nKeep <script>.");
  assert.equal(
    html,
    "<p>Pin <code>SNAPSHOT</code>.</p><p>Then <strong>rebuild</strong>.<br>Keep &lt;script&gt;.</p>",
  );
});

test("chapterNumbers gives the Guide's chapter numbers for each path", () => {
  const numbers = chapterNumbers([
    { files: [{ path: "a.py" }, { path: "a.py" }] },
    { files: [{ path: "b.py" }] },
    { files: [{ path: "a.py" }] },
  ]);
  assert.deepEqual([...numbers], [
    ["a.py", [1, 3]],
    ["b.py", [2]],
  ]);
});

test("orderedDiffFiles puts a saved diff in tree order without changing it", () => {
  const saved = [{ path: "README.md" }, { path: "app/a.py" }, { path: "app/routers/x.py" }];
  assert.deepEqual(
    orderedDiffFiles(saved, { chapters: [] }).map((file) => file.path),
    ["app/routers/x.py", "app/a.py", "README.md"],
  );
  assert.equal(saved[0].path, "README.md");
});

test("pruneTree keeps matching files and their folders under the same names", () => {
  const tree = fileTree(["pkg/src/a.ts", "pkg/util.ts", "docs/b.md", "README.md"]);
  assert.deepEqual(pruneTree(tree, new Set(["pkg/src/a.ts"])), [
    {
      kind: "dir",
      name: "pkg",
      path: "pkg",
      children: [
        {
          kind: "dir",
          name: "src",
          path: "pkg/src",
          children: [{ kind: "file", name: "a.ts", path: "pkg/src/a.ts" }],
        },
      ],
    },
  ]);
  assert.deepEqual(pruneTree(tree, new Set()), []);
});
