---
status: draft
---

# PRD: Review resources

## Problem

A finished walkthrough never points at the library, practice, or document
this change depends on. Those pointers exist only if someone builds a
separate HTML report. This app does not build one.

## Goal

A reviewer can open Resources and read what this change uses, each item with
one real source link, for the same commit as the Guide.

## Non-goals

- A self-check quiz
- An alternative design
- A citation dump from a findings review
- Invented or unchecked links
- The app calling a model, fetching the links, or writing the items
- An HTML report or an in-page chat

## User stories

- As a reviewer, I want a short list of what this change uses so that I can
  learn the library or practice, not only the diff.
- As a reviewer, I want each item to name where this change uses it and to
  link a real source so that I can read further.
- As a reviewer, I want an empty Resources tab when the agent has not written
  one so that I know to ask for it.
- As an agent, I want to send the list with the chapters so that the links
  match the commit I just chaptered.

## Implementation notes

- Resources are optional on Guide v1, beside chapters. A stored guide with
  no resources still parses. This field does not read or clear context.
- chapter_review accepts resources. Present replaces the stored list. Absent
  clears resources only. A rejected call leaves the stored guide unchanged.
- Each item explains something this change uses, and links that thing's own
  documentation or a primary source. A change that adds a Pydantic validator
  links the Pydantic validator documentation. The list is not a review
  comment and not a citation for a finding.
- Shape: one to six items. The skill aims for four to six and writes fewer
  when the change does not support more. It does not invent filler.
- Each item has a name, a category, a meaning of two sentences, one sentence
  on where this change uses it, and one link with a title and an http or
  https URL. Category is one of: System design, Software design, Clean code,
  Testing, Coding, Library, Tool.
- The agent includes a link only after fetching the page. A missing link
  means the item is left out.
- Prose uses the existing guide copy formatter. Raw HTML is escaped. The link
  is a real anchor, not a span of prose.
- Resources sits after Diff. While Discussion is disabled, Resources is last.
  When Discussion is shown, it stays last. Opening a review still lands on
  Guide or Diff as it does today. A stored tab of resources reopens Resources.
- Empty copy, when resources are missing: heading "No resources", body "Ask
  your coding agent to write the resources for this review."
- The chaptering skill sends resources on every chapter_review. It still must
  not write findings, an approval, or a Standards or Spec grade.

## Testing / seams

**Seam(s):** chapter_review, then the Resources tab on the review page.

**Why this seam:** The agent already writes the guide through chapter_review,
and the review page already switches tabs. The list is visible there.

**What a good test is here:** A chapter_review that includes a valid list
stores it and the Resources tab shows each name, category, meaning, where it
is used, and a link to the given URL. A non-http URL is rejected and the
previous guide remains. A call that omits resources clears the list and
leaves context as it was. A guide with no resources shows the empty copy.

**Prior art:** chapter_review store tests, and the Guide SSR tests for the
copy formatter and the empty guide.

## Trade-offs (decided)

| Decision | Chose | Rejected | Why |
|---|---|---|---|
| What the tab holds | The learn list, each with one fetched link | A quiz, plus a separate source dump | The tab is for reading further, not for testing the reviewer. |
| How many items | One to six stored; the skill aims at four to six | A hard minimum of four | A small change should not fail chaptering for lack of filler. |
| Bad link | Reject the call | Store the item with no link | A resource without a real source is not a resource. |
| Missing list on a later chapter_review | Clear it | Keep the previous list | An older chaptering pass must not leave links for a different write. |

## Open questions (intentionally deferred)

- How a four-pass review combines with Standards and Spec. Those citations
  are not this list. Revisit after a comparison on a real review.
- An in-page chat that continues the chaptering agent. Revisit only if the
  app is allowed to call a model.
- An alternative design section. Revisit if a reviewer asks for it after
  using Resources.

## Success criteria

- Resources appears after Diff and does not change which tab opens a review.
- A stored list shows every item's name, category, meaning, where this change
  uses it, and a working link.
- A chapter_review that omits resources leaves the tab empty.
- A non-http URL, an unknown category, or an empty list is rejected and does
  not change the stored guide.
- A guide saved before this field still opens.
- The tab does not show a quiz, a verdict, or a finding.

## Out of scope

- Context, including writing it or clearing it
- Unhiding the Code Review tab
- Checking that the linked page still loads after it is stored
- Discussion, comments, or provider writes

## References

- Plan: Context and Resources tabs
- A colleague's PR review skill, section "Learnings"
- [12 Review context](../12-review-context/README.md)
