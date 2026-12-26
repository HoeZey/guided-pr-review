---
status: signed
---

# PRD: UI redesign of Home, Guide and Diff

## Problem

Home shows every pull request as a small card with branch names, in the order
the repositories were added, so the newest request can sit anywhere. There is
no search and no hint of size, and every card says Open in Azure DevOps, also
for GitHub. In the Guide the explanation is a narrow column of small text that
does not say when a file also belongs to another chapter. In the code, line
numbers scroll out of view, the two split sides scroll apart, hidden lines show
as raw @@ headers, and keywords use the same red as deleted lines.

## Goal

A reviewer finds the right pull request on Home, sees how big it is, and reads
its guide next to the code without losing line numbers or chapter context.

## Non-goals

- Progress rings, reviewed counts, or a featured review to continue
- A chapter or progress bar in the header; the dots at the left edge stay
- A chapter list in the opening section; the overview at the dots has it
- An option to wrap long lines
- New keyboard shortcuts
- The app writing a guide or calling a model

## User stories

- As a reviewer, I want the newest requests on top, with their size, so that I
  can pick what to review next.
- As a reviewer, I want to search Home so that I can open a pull request I know
  by title, number, author or branch.
- As a reviewer, I want one click to copy the prompt for a missing or outdated
  guide so that I can paste it into my coding agent.
- As a reviewer, I want the description and size above the first chapter so
  that I know what the change is for before I read code.
- As a reviewer, I want terms from the explanation highlighted in the code so
  that I can find what the text is about.
- As a reviewer, I want to see which other chapters cover a file, in Guide and
  in Diff, so that I know when I am looking at one part of it.
- As a reviewer, I want both split sides to scroll together with the line
  numbers in view so that I can compare long lines.

## Implementation notes

The mockup shows layout, spacing and states. This document wins where the two
differ. Whatever the mockup shows differently and this document does not name
stays as it is in the app.

### Home

- One card per line. Large title, then one line with repository, number, author
  and age. Your own pull requests leave out the author. Branch names go. Local
  changes show their range in place of a number.
- Groups and titles: To review, Your pull requests, Your drafts, Other saved,
  Local changes, Merged and closed. Each title shows its number of cards.
  Merged and closed starts collapsed. Remembering a collapsed group stays.
- Every group is sorted newest first on the catalog date. GitHub gives the last
  update, Azure DevOps the creation date. A review without a catalog entry uses
  the date it was added.
- Cards show added and deleted lines, from the saved diff. A review without a
  saved diff shows none. The review summary contract gains these two optional
  numbers, and the server computes them; Home does not load whole diffs.
- Search covers title, number, repository, author and branch names, matches
  every typed word, and opens the collapsed group when it has a match. No match
  shows a line with Clear search.
- The book icon keeps its three colours. The outdated book also gets a small
  dot, so the state does not depend on colour alone. Clicking the grey or the
  yellow book copies the prompt and confirms it. The green book does nothing.
- The prompt is /guided-pr-review followed by the pull request URL, or by the
  range for local changes.
- The provider icon and its label follow the card's provider.
- Repositories move to a side panel behind a button in the header. It keeps
  sign-in state, errors, last sync, repository search, add, and remove with
  confirmation. Because the panel is closed by default, Home shows a notice
  when a provider with a configured repository is signed out, with the command
  to run and Try again.
- The refresh dot, and the opening, updating and error messages on cards, stay.

### Review page

- Guide is the first tab, Diff the second. A review without a guide still opens
  on Diff.
- The gear menu stays, with layout, hide unchanged lines and theme.

### Guide

- An opening section above the first chapter: title, author, branches, number
  of files, added and deleted lines, commits, guide state, and the pull request
  description. A value the review does not have is left out.
- The explanation column gets wider and its text larger, to the sizes in the
  mockup. The chapter Reviewed checkbox stays.
- Code terms in the explanation are underlined. Hover or keyboard focus
  highlights the term in that chapter's code. A click goes to its definition,
  or to the first match when there is none. No tooltip. A term without a match
  in the chapter stays plain.
- A file that is also in other chapters says Also in chapter x in its header,
  with a link to each.
- Without a guide, the tab shows the prompt with a copy button.

### Diff

- A file header says Explained in chapter x, with a link to each chapter.
- The dots at the left edge show in Guide only, not over the file tree.
- The file tree keeps its nesting, indents, plain root files and spaced folder
  paths. It gains added and deleted lines per file and a filter box.
- The code shows files in the same order as the tree.

### Code, in Guide and Diff

- Long lines scroll sideways. Line numbers stay in view. In split layout both
  sides scroll together.
- A row that says N lines hidden replaces the raw @@ header, followed by the
  function or class name when git gives one. In the Guide it also says when the
  hidden lines hold changes from another chapter, with a link. The length of a
  file is not stored, so after the last part of a file the row only shows for
  later changes that belong to another chapter, without a number.
- Syntax colours use no red or green; those mean deleted and added.

### Look

- Atkinson Hyperlegible Next for text and Mono for code, served by the app
  itself. The Google Fonts request goes.
- Slate dark and light themes from the mockup, with the current indigo as the
  accent. Yellow means an outdated guide and nothing else.

### Base

- Build from feature/15-ui-redesign, which has the app code of develop.
  Feature 14 is not merged and changes the same shell, stylesheet, Guide and
  code components, so whichever lands second has conflicts to solve.

## Testing / seams

**Seam(s):** the app shell rendered with page data, in the existing component
and server-render tests; the Home projection as a pure function; one browser
test against the running app with made-up data, only for what needs real layout:
scrolling, sticky line numbers and term highlighting.

**Why this seam:** nearly every decision here is visible in the rendered shell,
and sorting, grouping and counts are decided in the projection.

**What a good test is here:** the newest request comes first whatever the
repository order; a GitHub card says Open in GitHub; clicking the yellow book
copies the prompt with that pull request's URL; a review without a saved diff
shows no counts; scrolling the left split side moves the right one by the same
amount.

**Prior art:** the shell, home, guide, diff and code component tests, the
overview domain tests, and the interaction parity browser test. That last one
still expects a Review tab the app no longer has, so it needs repair first.

## Trade-offs (decided)

| Decision | Chose | Rejected | Why |
| --- | --- | --- | --- |
| Home layout | Cards, one per line | Flat list | Easier to tell apart. |
| Size of a change | Added and deleted numbers | Coloured blocks | The blocks needed explaining. |
| Guide navigation | Dots with overview on hover | Bar in the header | The dots reach single files. |
| Opening section | No chapter list | Chapter list | The overview at the dots already gives it. |
| Long lines | Scroll | Wrap, or a switch | Keeps indentation readable; no extra setting. |
| File tree | Nested, as today | Flat groups per folder | Files at one indent are hard to read. |
| Menu | Gear icon, as today | A View button | Already known. |

## Open questions (intentionally deferred)

- Whether the Context tab from feature 12 is still needed next to the opening
  section, and whether Resources belongs. Revisit when this feature is built.
- New shortcuts. Revisit after use.

## Success criteria

- With two repositories, the newest open request is the first card in To
  review, whichever repository was added first.
- Typing a number, author or branch on Home leaves only matching cards.
- Every hosted card opens and names its own provider.
- A click on a grey or yellow book puts the right prompt on the clipboard.
- With a provider signed out that has a repository, Home says so while the
  repositories panel is closed.
- A review with a guide opens on Guide, with the opening section first.
- Hovering an underlined term highlights it in the chapter's code, and the same
  works with the keyboard.
- A file in two chapters links to the other chapter in Guide, and to both in
  Diff.
- On a line wider than the screen, line numbers stay visible, and both split
  sides move together.
- No raw @@ header shows in Guide or Diff.
- File order is the same in the tree and in the code.
- The app makes no request to Google Fonts.
- Text and icons meet WCAG AA contrast in both themes.
- Collapsed groups, resizing, Reviewed checkboxes, j, k and the file tree
  shortcut work as before.

## Out of scope

- Context and Resources tabs, feature 12
- Comments, feature 14
- The cross-site request problem on the MCP endpoint
- Packaging the app as a Claude Code plugin

## References

- [Design mockup](mockup.html), all data in it is made up
- [Fonts and their licences](fonts/README.md)
- [Tickets](INDEX.md)
- Design decisions made in chat, 23 and 24 December 2026
