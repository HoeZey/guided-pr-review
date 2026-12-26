---
key: 15-08
type: story
parent: 15-ui-redesign
status: todo
blocked_by: [15-01]
blocks: []
---

# 15-08: Move repositories to a side panel

**Title:** Move repositories to a side panel
**Type:** Story
**Parent:** 15-ui-redesign
**From PRD:** [Implementation notes, Home](../../prd.md#home)
**Seam(s):** Shell rendered with page data

**What it delivers:** Home shows only pull requests. Repositories and sign-ins sit in a panel behind a button, and Home still says when a sign-in needs attention.

**Scope (in):**

- A Repositories button in the header that opens a side panel
- Everything the column has today: sign-in state, errors, last sync, organization and project, repository search, add, and remove with confirmation
- A notice on Home when a provider with a configured repository is signed out, with the command to run and Try again

**Scope (out):**

- New repository features
- Signing in from the app

**Touches:** UI / tests

**Acceptance criteria:**

- [ ] The panel opens from the button, takes focus, closes with Escape, the close button or a click outside, and returns focus to the button
- [ ] Adding, searching and removing a repository work in the panel as they do in the column today
- [ ] With a provider signed out that has a repository, Home says so while the panel is closed, and shows the command with a copy button
- [ ] Try again checks the sign-in and removes the notice when it worked
- [ ] A provider without a repository shows its state in the panel only
- [ ] A repository that failed to sync is marked on the Repositories button and explained in the panel
- [ ] Cards use the full width of the page

**Blocked by:** 15-01
**Blocks:** none
**Parallel-eligible:** no
