---
status: todo
blocked_by: []
blocks: []
---

# Show the context for this review

**Type:** Story

**From PRD:** [12 Review context](../)

**Seam(s):** chapter_review, then the Context tab on the review page

**What it delivers:** A reviewer opens Context and reads where the change
sits, what was wrong, and what done means, for the same commit as the Guide.

**Scope (in):**

- Context is optional on Guide v1. A guide saved before the field still
  parses. Chapters and coverage stay as they are.
- chapter_review accepts context. Present replaces it. Absent clears
  context only and leaves resources as they are. A rejected call leaves
  the stored guide unchanged.
- Shape: exactly three lines; one to eight terms, each with a one-line
  meaning; problem; goal; optional done-means of one to three lines;
  optional ticket of one line, copied from the branch name or the saved
  pull request text.
- The Context tab is first, before Guide. Opening a review still lands on
  Guide when it is chaptered, and on Diff when it is not. A stored tab of
  context reopens Context. A stored tab of review still opens Guide.
- Empty copy when context is missing: heading "No context", body "Ask your
  coding agent to write the context for this review."
- Prose uses the existing guide copy formatter. Raw HTML is escaped.
- The chaptering skill sends context on every chapter_review. It still
  must not write findings, an approval, or a Standards or Spec grade.
  About five to eight terms; fewer is valid; do not pad.

**Scope (out):**

- Resources
- A diagram, a verdict, or a finding on this tab
- Fetching a ticket system
- Unhiding the Code Review tab

**Touches:** contracts / store / MCP / UI / skill / tests

**Acceptance criteria:**

- [ ] Context is the first tab, and Guide and Diff still open as they do today.
- [ ] A chapter_review with context shows the three lines, the terms, the problem, and the goal. Done-means and the ticket show only when present.
- [ ] A chapter_review that omits context leaves the tab empty and does not clear resources.
- [ ] An invalid context is rejected and does not change the stored guide.
- [ ] A guide saved before this field still opens.
- [ ] The tab shows no verdict, finding, or diagram.
- [ ] The skill tells the agent to send context with every chapter_review.

**Blocked by:** none

**Blocks:** none

**Parallel-eligible:** yes

**Checks:** a guide contract test for a guide saved before the field; a store test for replace, clear-context-only, and reject; an SSR test for the filled tab and the empty copy.
