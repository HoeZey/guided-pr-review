---
key: 15-09
type: story
parent: 15-ui-redesign
status: todo
blocked_by: [15-06]
blocks: []
---

# 15-09: Say how many lines are hidden

**Title:** Say how many lines are hidden
**Type:** Story
**Parent:** 15-ui-redesign
**From PRD:** [Implementation notes, Code](../../prd.md#code-in-guide-and-diff)
**Seam(s):** Code components and shell rendered with page data

**What it delivers:** Between two parts of a file, the reviewer reads how many lines are left out and where they are, not a raw @@ header.

**Scope (in):**

- A row that says N lines hidden in place of every @@ header
- The function or class name after it, when git gives one
- In Guide, a link to the chapter when the hidden lines hold changes from it

**Scope (out):**

- Showing the hidden lines
- The rows of the hide-unchanged setting

**Touches:** shared domain / UI / tests

**Acceptance criteria:**

- [ ] No @@ header shows in Guide or Diff, in unified and split layout
- [ ] A part that starts at line 20 after one that ended at line 7 says 12 lines hidden
- [ ] One line reads 1 line hidden
- [ ] Nothing shows where no line is hidden, for example at the start of a new file
- [ ] When the hidden lines hold changes from chapter 4, the row ends with: with changes from chapter 4, as a link
- [ ] When later changes in the file belong to another chapter, a last row says: Later lines hidden, with changes from chapter 4
- [ ] When the line numbers are not known, the row says Lines hidden without a number

**Blocked by:** 15-06
**Blocks:** none
**Parallel-eligible:** no
