---
key: 15-02
type: story
parent: 15-ui-redesign
status: todo
blocked_by: [15-01]
blocks: [15-05, 15-11]
---

# 15-02: List pull requests as cards, newest first

**Title:** List pull requests as cards, newest first
**Type:** Story
**Parent:** 15-ui-redesign
**From PRD:** [Implementation notes, Home](../../prd.md#home)
**Seam(s):** Home projection as a pure function; shell rendered with page data

**What it delivers:** Home lists every pull request as one wide card with a large title, and the newest request is on top.

**Scope (in):**

- One card per line: title, then one line with repository, number, author and age; no branch names
- Your own pull requests leave out the author; local changes show their range in place of a number
- Groups named To review, Your pull requests, Your drafts, Other saved, Local changes, and Merged and closed, each with its number of cards
- Every group sorted newest first on the catalog date; a review without a catalog entry uses the date it was added
- The provider icon and its label follow the card's provider

**Scope (out):**

- Added and deleted lines, 15-05
- Search, 15-11
- Moving the repositories column, 15-08
- Copying a prompt from the book, 15-12

**Touches:** shared domain / UI / tests

**Acceptance criteria:**

- [ ] With two repositories, the newest open request is the first card in To review, whichever repository was added first
- [ ] A GitHub card says Open in GitHub and shows the GitHub icon; an Azure DevOps card does the same for Azure DevOps
- [ ] A card in To review shows repository, number, author and age on one line, and no branch name
- [ ] A card in Your pull requests shows no author
- [ ] Each group title shows its number of cards, and Merged and closed starts collapsed
- [ ] A group that was collapsed before the change is still collapsed after a reload
- [ ] Merged and Closed labels, the outdated state, and the opening, updating and error messages still show on cards
- [ ] A screen reader gets the age in full, for example 2 hours ago

**Blocked by:** 15-01
**Blocks:** 15-05, 15-11
**Parallel-eligible:** no
