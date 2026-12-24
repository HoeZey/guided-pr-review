---
key: 15-11
type: story
parent: 15-ui-redesign
status: todo
blocked_by: [15-02]
blocks: []
---

# 15-11: Search Home

**Title:** Search Home
**Type:** Story
**Parent:** 15-ui-redesign
**From PRD:** [Implementation notes, Home](../../prd.md#home)
**Seam(s):** Shell rendered with page data

**What it delivers:** A reviewer types part of what they remember and Home keeps only the matching pull requests.

**Scope (in):**

- A search field in the Home header
- Matches on title, number, repository, author and branch names
- Collapsed groups open when they have a match

**Scope (out):**

- Searching inside descriptions or code
- Searching pull requests that are not on Home
- A keyboard shortcut

**Touches:** shared domain / UI / tests

**Acceptance criteria:**

- [ ] Typing a number, an author, a repository or a branch name leaves only matching cards
- [ ] Every typed word has to match, in any order and any case
- [ ] A number matches with and without the hash sign
- [ ] Groups without a match disappear, and group titles show the number of matches
- [ ] Merged and closed opens while it has a match, and goes back to how it was when the search is cleared
- [ ] Without a match, Home says so and offers Clear search
- [ ] Escape in the field clears it

**Blocked by:** 15-02
**Blocks:** none
**Parallel-eligible:** no
