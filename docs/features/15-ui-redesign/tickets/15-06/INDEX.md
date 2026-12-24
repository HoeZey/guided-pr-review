---
key: 15-06
type: story
parent: 15-ui-redesign
status: todo
blocked_by: [15-01]
blocks: [15-09]
---

# 15-06: Link a file to its other chapters

**Title:** Link a file to its other chapters
**Type:** Story
**Parent:** 15-ui-redesign
**From PRD:** [Implementation notes, Guide](../../prd.md#guide)
**Seam(s):** Shell rendered with page data

**What it delivers:** A reviewer who looks at one part of a file sees which chapters hold the rest, and gets there with one click.

**Scope (in):**

- In Guide, a file that is also in other chapters says Also in chapter x, with a link to each
- In Diff, a file says Explained in chapter x, with a link to each chapter that has it

**Scope (out):**

- Hidden lines, 15-09
- Navigation in the header

**Touches:** shared domain / UI / tests

**Acceptance criteria:**

- [ ] A file in chapters 1 and 3 says Also in chapter 3 in chapter 1, and Also in chapter 1 in chapter 3
- [ ] The same file says Explained in chapters 1 and 3 in Diff
- [ ] A link in Diff opens Guide at that file in that chapter; a link in Guide scrolls to it
- [ ] The chapter's title shows on hover of the link
- [ ] A file in one chapter only says nothing in Guide
- [ ] A review without a guide, and an omitted file, say nothing in Diff

**Blocked by:** 15-01
**Blocks:** 15-09
**Parallel-eligible:** no
