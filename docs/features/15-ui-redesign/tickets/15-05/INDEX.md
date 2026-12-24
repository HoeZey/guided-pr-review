---
key: 15-05
type: story
parent: 15-ui-redesign
status: todo
blocked_by: [15-02]
blocks: []
---

# 15-05: Show the size of a change on each card

**Title:** Show the size of a change on each card
**Type:** Story
**Parent:** 15-ui-redesign
**From PRD:** [Implementation notes, Home](../../prd.md#home)
**Seam(s):** Shell rendered with page data; review list through the reviews service

**What it delivers:** Every card with a saved diff shows how many lines it adds and deletes.

**Scope (in):**

- Added and deleted lines on the card, from the saved diff
- Two optional numbers in the review summary, computed by the server

**Scope (out):**

- Loading whole diffs on Home
- Coloured blocks or a file count

**Touches:** contract / server / UI / tests

**Acceptance criteria:**

- [ ] A card shows the added and deleted lines of its saved diff, in green and red
- [ ] A review without a saved diff shows no numbers and leaves no zero behind
- [ ] The numbers line up from card to card
- [ ] The Home page data holds no diff files
- [ ] The list_reviews tool still answers, with the two numbers added

**Blocked by:** 15-02
**Blocks:** none
**Parallel-eligible:** no
