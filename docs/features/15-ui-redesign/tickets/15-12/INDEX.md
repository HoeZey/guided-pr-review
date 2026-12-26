---
key: 15-12
type: story
parent: 15-ui-redesign
status: todo
blocked_by: [15-01]
blocks: []
---

# 15-12: Copy the guide prompt from the book and the empty Guide

**Title:** Copy the guide prompt from the book and the empty Guide
**Type:** Story
**Parent:** 15-ui-redesign
**From PRD:** [Implementation notes, Home](../../prd.md#home)
**Seam(s):** Shell rendered with page data

**What it delivers:** One click copies the prompt that makes or updates a guide, from the book on a card or from the Guide tab of a review without one.

**Scope (in):**

- The grey and the yellow book copy the prompt and confirm it; the green book does nothing
- A small dot on the yellow book
- The Guide tab without a guide shows the prompt with a copy button

**Scope (out):**

- Starting an agent from the app
- A different prompt for an update

**Touches:** shared domain / UI / tests

**Acceptance criteria:**

- [ ] A click on the grey or the yellow book puts /guided-pr-review and that pull request's URL on the clipboard
- [ ] For local changes it is /guided-pr-review and the range
- [ ] The book confirms the copy on screen and to a screen reader, and does not open the review
- [ ] The yellow book has a dot; the grey and the green one do not
- [ ] The green book is not a button
- [ ] When the browser refuses the clipboard, the prompt shows as text that can be selected
- [ ] The Guide tab without a guide shows the same prompt with a copy button

**Blocked by:** 15-01
**Blocks:** none
**Parallel-eligible:** no
