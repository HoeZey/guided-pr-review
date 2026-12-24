---
key: 15-10
type: story
parent: 15-ui-redesign
status: todo
blocked_by: [15-01]
blocks: []
---

# 15-10: Highlight explanation terms in the code

**Title:** Highlight explanation terms in the code
**Type:** Story
**Parent:** 15-ui-redesign
**From PRD:** [Implementation notes, Guide](../../prd.md#guide)
**Seam(s):** Browser test on the running app with made-up data; shell rendered with page data

**What it delivers:** A reviewer points at a term in the explanation and sees where it is in the code next to it.

**Scope (in):**

- Code terms in the explanation are underlined when the chapter's code has them
- Hover or keyboard focus highlights every match in that chapter
- A click goes to the definition, or to the first match when there is none

**Scope (out):**

- A tooltip
- Matches in other chapters
- Terms in the opening section

**Touches:** shared domain / UI / browser code / tests

**Acceptance criteria:**

- [ ] Hovering an underlined term highlights its matches in that chapter's code, and leaving it clears them
- [ ] The same works with Tab and Enter
- [ ] A term that is a name matches whole names only: record does not match recorded
- [ ] A click scrolls the definition into view, and opens the file first when it is collapsed
- [ ] A code term without a match in the chapter looks like plain code and takes no focus
- [ ] It works in unified and split layout, in both themes, and after switching between them
- [ ] Highlighted text keeps a contrast of at least 4.5 to 1

**Blocked by:** 15-01
**Blocks:** none
**Parallel-eligible:** no
