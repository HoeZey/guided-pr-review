---
status: draft
---

# PRD: Review context

## Problem

A chaptered review opens on the file walkthrough. The screen never says where
the code sits, what it did before this change, or what done means. That setup
exists only in the agent's head. A separate HTML report is not part of this
app.

## Goal

A reviewer can open Context and read where the change sits, what was wrong,
and what done means, for the same commit as the Guide.

## Non-goals

- Replacing the Guide or changing what a chapter contains
- A before-diagram or any diagram on this tab
- A findings list, a verdict, or an approve control
- Fetching Jira or any ticket system
- The app calling a model or writing the prose
- An HTML report, a quiz, an alternative design, or an in-page chat

## User stories

- As a reviewer, I want three lines of setup before the files so that I know
  where the code sits, what it did before, and who uses the result.
- As a reviewer, I want the problem, the goal, and an optional done-means so
  that I know what this change is for.
- As a reviewer, I want a short glossary so that the domain words in this
  change are defined once.
- As a reviewer, I want an empty Context tab when the agent has not written
  one so that I know to ask for it.
- As an agent, I want to send the context with the chapters so that one write
  keeps the setup on the same commit as the Guide.

## Implementation notes

- Context is optional on Guide v1, beside chapters. A stored guide with no
  context still parses. Chapters and their coverage check are unchanged.
- chapter_review accepts context. Present replaces the stored context. Absent
  clears context only. Resources are left as they are. A rejected call leaves
  the stored guide unchanged.
- Shape: exactly three context lines; one to eight terms, each a term and a
  one-line meaning; problem; goal; optional done-means of one to three lines;
  optional ticket of one line. The ticket is copied from the branch name or
  the saved pull request text. The agent does not look it up.
- The skill asks for about five to eight terms. Fewer is valid when the
  change needs fewer. The agent does not pad.
- Prose uses the existing guide copy formatter: paragraphs, code spans, and
  bold. Raw HTML is escaped, not rendered.
- The Context tab is first, before Guide. Opening a review still lands on
  Guide when it is chaptered, and on Diff when it is not. A stored tab of
  context reopens Context. A stored tab of review still opens Guide.
- Empty copy, when context is missing: heading "No context", body "Ask your
  coding agent to write the context for this review."
- The chaptering skill sends context on every chapter_review. It still must
  not write findings, an approval, or a Standards or Spec grade.

## Testing / seams

**Seam(s):** chapter_review, then the Context tab on the review page.

**Why this seam:** The agent already writes the guide through chapter_review,
and the review page already switches tabs. The new behavior is visible at
those two boundaries.

**What a good test is here:** A chapter_review that includes a valid context
stores it and the Context tab shows the three lines, the glossary, the
problem, and the goal. A call that omits context clears it. A call that
breaks the shape is rejected and the previous guide remains. A guide with no
context shows the empty copy.

**Prior art:** chapter_review store tests, and the Guide SSR tests for the
copy formatter and the empty guide.

## Trade-offs (decided)

| Decision | Chose | Rejected | Why |
|---|---|---|---|
| Where the setup lives | A Context tab in this app | A generated HTML report | The review screen already holds the walkthrough. |
| What the agent stores | Optional context on Guide v1 | A second stored document | One write stays on the same commit as the chapters. |
| Missing context on a later chapter_review | Clear it | Keep the previous context | An older chaptering pass must not leave setup for a different write. |
| Diagram | None | A before-flow diagram | The Guide is the walkthrough. A diagram renderer is a separate decision. |

## Open questions (intentionally deferred)

- How a four-pass review combines with Standards and Spec. Revisit after a
  comparison on a real review, before any change to the outcome shape or the
  hidden Code Review tab.
- An in-page chat that continues the chaptering agent. Revisit only if the
  app is allowed to call a model.
- An alternative design section. Revisit if a reviewer asks for it after
  using Context.

## Success criteria

- Context is the first tab. Guide and Diff still open as they do today.
- A chaptered review with context shows the three lines, the terms, the
  problem, and the goal. Done-means and the ticket show only when present.
- A chapter_review that omits context leaves the tab empty.
- An invalid context is rejected and does not change the stored guide.
- A guide saved before this field still opens.
- The tab does not show a verdict, a finding, or a diagram.

## Out of scope

- Resources, and any change to what a resource item contains
- Unhiding the Code Review tab
- Changing chapter order, chapter kinds, or diff coverage
- Discussion, comments, or provider writes

## References

- Plan: Context and Resources tabs
- A colleague's PR review skill, section "Before review"
- [10 Guide quality](../10-guide-quality/README.md)
