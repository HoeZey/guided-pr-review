---
status: todo
blocked_by: []
blocks: []
---

# Show the resources for this review

**Type:** Story

**From PRD:** [13 Review resources](../)

**Seam(s):** chapter_review, then the Resources tab on the review page

**What it delivers:** A reviewer opens Resources and reads what this change
uses, each item linking that thing's own documentation, for the same commit
as the Guide.

**Scope (in):**

- Resources are optional on Guide v1. A guide saved before the field still
  parses. This story does not write or clear context.
- chapter_review accepts resources. Present replaces the list. Absent
  clears resources only. A rejected call leaves the stored guide unchanged.
- Each item explains something this change uses and links that thing's own
  documentation or a primary source. A change that adds a Pydantic validator
  links the Pydantic validator documentation. The list is not a review
  comment and not a citation for a finding.
- Shape: one to six items. The skill aims for four to six and writes fewer
  when the change does not support more. It does not invent filler.
- Each item has a name, a category, a meaning of two sentences, one sentence
  on where this change uses it, and one link with a title and an http or
  https URL. The agent includes a link only after fetching the page.
  Category is one of: System design, Software design, Clean code, Testing,
  Coding, Library, Tool.
- Resources sits after Diff. While Discussion is disabled, Resources is
  last. When Discussion is shown, it stays last. Opening a review still
  lands on Guide or Diff as it does today. A stored tab of resources
  reopens Resources.
- Empty copy when resources are missing: heading "No resources", body "Ask
  your coding agent to write the resources for this review."
- Prose uses the existing guide copy formatter. Raw HTML is escaped. The
  link is a real anchor.
- The chaptering skill sends resources on every chapter_review. It still
  must not write findings, an approval, or a Standards or Spec grade.

**Scope (out):**

- Context, including writing it or clearing it
- A quiz, an alternative design, or a findings citation list
- Checking that a stored link still loads later
- Unhiding the Code Review tab

**Touches:** contracts / store / MCP / UI / skill / tests

**Acceptance criteria:**

- [ ] Resources appears after Diff, and opening a review still lands on Guide or Diff.
- [ ] A stored list shows each name, category, meaning, where this change uses it, and a link to the given URL.
- [ ] A chapter_review that omits resources leaves the tab empty and does not clear context.
- [ ] A non-http URL, an unknown category, or an empty list is rejected and does not change the stored guide.
- [ ] A guide saved before this field still opens.
- [ ] The tab shows no quiz, verdict, or finding.
- [ ] The skill tells the agent to send resources with every chapter_review, and to link the documentation of what the change uses.

**Blocked by:** none

**Blocks:** none

**Parallel-eligible:** yes

**Checks:** a guide contract test for a guide saved before the field; a store test for replace, clear-resources-only, and reject; an SSR test for the filled tab, the link, and the empty copy.
