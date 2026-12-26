import assert from "node:assert/strict";
import { test } from "node:test";
import { parseUnifiedDiff } from "./parse-unified.ts";

test("keeps a removed line that looks like an old-path header", () => {
  const [file, ...rest] = parseUnifiedDiff(`diff --git a/db/report.sql b/db/report.sql
index 1111111..2222222 100644
--- a/db/report.sql
+++ b/db/report.sql
@@ -1,4 +1,3 @@
 select id
--- old comment
-from orders
+from invoices
 where id > 1;
`);
  assert.deepEqual(rest, []);
  assert.equal(file.path, "db/report.sql");
  assert.equal(file.additions, 1);
  assert.equal(file.deletions, 2);
  assert.deepEqual(file.hunks?.[0].lines, [
    { type: "context", content: "select id", oldLine: 1, newLine: 1 },
    { type: "removed", content: "-- old comment", oldLine: 2 },
    { type: "removed", content: "from orders", oldLine: 3 },
    { type: "added", content: "from invoices", newLine: 2 },
    { type: "context", content: "where id > 1;", oldLine: 4, newLine: 3 },
  ]);
});

test("keeps added lines that look like a new-path header", () => {
  const [file, ...rest] = parseUnifiedDiff(`diff --git a/notes.txt b/notes.txt
index 1111111..2222222 100644
--- a/notes.txt
+++ b/notes.txt
@@ -1 +1,4 @@
 first
+++ b/other.txt
+++ /dev/null
+last
`);
  assert.deepEqual(rest, []);
  assert.equal(file.path, "notes.txt");
  assert.equal(file.additions, 3);
  assert.deepEqual(file.hunks?.[0].lines, [
    { type: "context", content: "first", oldLine: 1, newLine: 1 },
    { type: "added", content: "++ b/other.txt", newLine: 2 },
    { type: "added", content: "++ /dev/null", newLine: 3 },
    { type: "added", content: "last", newLine: 4 },
  ]);
});

test("reads the headers after a hunk that ends in a header look-alike", () => {
  const files = parseUnifiedDiff(`diff --git a/a.lua b/a.lua
index 1111111..2222222 100644
--- a/a.lua
+++ b/a.lua
@@ -1 +0,0 @@
--- first
@@ -9 +8 @@ function run()
--- second
\\ No newline at end of file
+-- third
\\ No newline at end of file
diff --git a/b.lua b/b.lua
index 3333333..4444444 100644
--- a/b.lua
+++ b/b.lua
@@ -1 +1 @@
-x = 1
+x = 2
`);
  assert.deepEqual(
    files.map((file) => [file.path, file.additions, file.deletions]),
    [
      ["a.lua", 1, 2],
      ["b.lua", 1, 1],
    ],
  );
  assert.deepEqual(files[0].hunks?.[1].lines, [
    { type: "removed", content: "-- second", oldLine: 9 },
    { type: "added", content: "-- third", newLine: 8 },
  ]);
});

test("decodes a quoted path and keeps its lines out of the file before it", () => {
  const files = parseUnifiedDiff(`diff --git a/plain.ts b/plain.ts
index 1111111..2222222 100644
--- a/plain.ts
+++ b/plain.ts
@@ -1 +1 @@
-one
+two
diff --git "a/caf\\303\\251.ts" "b/caf\\303\\251.ts"
index 3333333..4444444 100644
--- "a/caf\\303\\251.ts"
+++ "b/caf\\303\\251.ts"
@@ -1 +1,2 @@
-three
+four
+five
`);
  assert.deepEqual(
    files.map((file) => [file.path, file.language, file.additions, file.deletions]),
    [
      ["plain.ts", "typescript", 1, 1],
      ["café.ts", "typescript", 2, 1],
    ],
  );
});

test("decodes quoted paths that only the diff --git header names", () => {
  const files = parseUnifiedDiff(`diff --git "a/\\303\\274.bin" "b/\\303\\274.bin"
new file mode 100644
index 0000000..1111111
Binary files /dev/null and "b/\\303\\274.bin" differ
diff --git "a/gone-\\303\\251.ts" "b/gone-\\303\\251.ts"
deleted file mode 100644
index 1111111..0000000
--- "a/gone-\\303\\251.ts"
+++ /dev/null
@@ -1 +0,0 @@
-one
diff --git a/cafe.png "b/caf\\303\\251 b/menu.png"
similarity index 90%
rename from cafe.png
rename to "caf\\303\\251 b/menu.png"
index 1111111..2222222 100644
Binary files a/cafe.png and "b/caf\\303\\251 b/menu.png" differ
diff --git "a/caf\\303\\251.png" b/cafe.png
similarity index 90%
rename from "caf\\303\\251.png"
rename to cafe.png
index 1111111..2222222 100644
Binary files "a/caf\\303\\251.png" and b/cafe.png differ
`);
  assert.deepEqual(
    files.map((file) => file.path),
    ["ü.bin", "gone-é.ts", "café b/menu.png", "cafe.png"],
  );
});

test("decodes every escape git uses and drops the tab it adds after a path with a space", () => {
  const paths = [
    [String.raw`"b/say \"hi\" \\ now.ts"` + "\t", String.raw`say "hi" \ now.ts`],
    [String.raw`"b/\a\b\t\n\v\f\r\001.ts"`, "\x07\b\t\n\v\f\r\x01.ts"],
    [String.raw`"b/naïve\t\360\237\230\200.ts"`, "naïve\t😀.ts"],
    ["b/my file.ts\t", "my file.ts"],
  ];
  for (const [printed, path] of paths) {
    const header = printed.replace(/\t$/, "");
    const [file] = parseUnifiedDiff(`diff --git ${header.replace("b/", "a/")} ${header}
index 1111111..2222222 100644
--- ${printed.replace("b/", "a/")}
+++ ${printed}
@@ -1 +1 @@
-one
+two
`);
    assert.equal(file?.path, path);
    assert.equal(file.language, "typescript");
  }
});
