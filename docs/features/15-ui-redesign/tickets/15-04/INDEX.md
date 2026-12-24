---
key: 15-04
type: story
parent: 15-ui-redesign
status: todo
blocked_by: [15-01]
blocks: []
---

# 15-04: Keep line numbers in view while code scrolls

**Title:** Keep line numbers in view while code scrolls
**Type:** Story
**Parent:** 15-ui-redesign
**From PRD:** [Implementation notes, Code](../../prd.md#code-in-guide-and-diff)
**Seam(s):** Browser test on the running app with made-up data; code components rendered with a fixture

**What it delivers:** Long lines scroll sideways without losing their line numbers, and in split layout both sides move together.

**Scope (in):**

- Line numbers and the plus or minus mark stay in place while code scrolls, in unified and split layout, in Guide and Diff
- Scrolling one split side moves the other by the same amount
- Added and deleted backgrounds cover the full scrolled width

**Scope (out):**

- An option to wrap lines
- Comments, which are switched off

**Touches:** UI / browser code / tests

**Acceptance criteria:**

- [ ] On a line wider than the screen, the line number is still visible after scrolling to its end, in unified and in split layout
- [ ] Scrolling the left side of a split hunk by 200px puts the right side at 200px, and the other way around
- [ ] When one side has only short lines, the other still scrolls to its end
- [ ] The background of an added or deleted line has no gap at the end of the line
- [ ] The page itself does not scroll sideways
- [ ] Resizing the split and the command B shortcut work as before

**Blocked by:** 15-01
**Blocks:** none
**Parallel-eligible:** no
