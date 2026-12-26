---
key: 15-03
type: story
parent: 15-ui-redesign
status: todo
blocked_by: [15-01]
blocks: []
---

# 15-03: Open the Guide with the pull request description

**Title:** Open the Guide with the pull request description
**Type:** Story
**Parent:** 15-ui-redesign
**From PRD:** [Implementation notes, Guide](../../prd.md#guide)
**Seam(s):** Shell rendered with page data

**What it delivers:** A review opens on Guide, and the Guide starts with what the pull request is for, how big it is and who wrote it. The explanation next to the code is wider and larger.

**Scope (in):**

- Guide is the first tab and Diff the second
- An opening section above the first chapter: title, author, branches, number of files, added and deleted lines, commits, guide state and description
- A value the review does not have is left out, label included
- The explanation column and its text at the mockup's sizes

**Scope (out):**

- A chapter list in the opening section
- Changes to the header, its title and its counts
- The page for a review without a guide, 15-12
- The Context and Resources tabs of feature 12

**Touches:** UI / tests

**Acceptance criteria:**

- [ ] A review with a guide opens on Guide with the opening section first
- [ ] A review without a guide still opens on Diff, and a remembered tab still wins
- [ ] A local review shows no author and no empty label
- [ ] The description keeps its paragraphs and inline code, is shown in full, and any HTML in it shows as text
- [ ] The chapter Reviewed checkbox, the dots with their overview, j and k work as before
- [ ] At 1440px wide the explanation column is 340px and its text 16px; on a narrow window it sits above the code as today

**Blocked by:** 15-01
**Blocks:** none
**Parallel-eligible:** no
