---
key: 15-07
type: story
parent: 15-ui-redesign
status: todo
blocked_by: [15-01]
blocks: []
---

# 15-07: Show size, a filter and one order in the file tree

**Title:** Show size, a filter and one order in the file tree
**Type:** Story
**Parent:** 15-ui-redesign
**From PRD:** [Implementation notes, Diff](../../prd.md#diff)
**Seam(s):** Shell rendered with page data

**What it delivers:** The Diff file tree shows how big each file's change is, can be filtered, and lists files in the order the code shows them.

**Scope (in):**

- Added and deleted lines per file in the tree
- A filter box above the tree
- The code shows files in the same order as the tree
- The dots at the left edge show in Guide only

**Scope (out):**

- Changes to nesting, indents, root files or folder names
- Filtering the code itself

**Touches:** shared domain / UI / tests

**Acceptance criteria:**

- [ ] Each file in the tree shows its added and deleted lines, and they stay readable when the name is long
- [ ] Typing part of a path leaves only matching files and their folders, whatever the case, and opens collapsed folders that match
- [ ] Clearing the filter brings back the tree with the folders as they were
- [ ] A filter without a match says so
- [ ] The first file in the tree is the first file in the code, and so on to the last, with root files at the end
- [ ] No dots show over the file tree, and they are back on Guide
- [ ] Files stay indented under their folder, root files stand alone, and folder paths keep the space around the slash
- [ ] Resizing the tree, j and k work as before; typing j in the filter does not move the file

**Blocked by:** 15-01
**Blocks:** none
**Parallel-eligible:** no
