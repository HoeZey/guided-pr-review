---
key: 15-ui-redesign
type: feature
phase: implement
skill: program
ticket: 15-01
layout: features
---

# 15 UI redesign

Home, Guide and Diff get easier to scan and read. No new data sources, and no
change to how a guide is written.

Contract: [prd.md](prd.md), signed 24 December 2026. Design reference:
[mockup.html](mockup.html), open it in a browser. The fonts it uses are in
[fonts/](fonts/README.md).

| key | status | layer | one-line | blocked by |
| --- | --- | --- | --- | --- |
| [15-01](tickets/15-01/INDEX.md) | todo | UI styles | Use the new fonts and the slate colours | none |
| [15-02](tickets/15-02/INDEX.md) | todo | shared domain | List pull requests as cards, newest first | 15-01 |
| [15-03](tickets/15-03/INDEX.md) | todo | UI | Open the Guide with the pull request description | 15-01 |
| [15-04](tickets/15-04/INDEX.md) | todo | UI | Keep line numbers in view while code scrolls | 15-01 |
| [15-05](tickets/15-05/INDEX.md) | todo | contract | Show the size of a change on each card | 15-02 |
| [15-06](tickets/15-06/INDEX.md) | todo | shared domain | Link a file to its other chapters | 15-01 |
| [15-07](tickets/15-07/INDEX.md) | todo | shared domain | Show size, a filter and one order in the file tree | 15-01 |
| [15-08](tickets/15-08/INDEX.md) | todo | UI | Move repositories to a side panel | 15-01 |
| [15-09](tickets/15-09/INDEX.md) | todo | shared domain | Say how many lines are hidden | 15-06 |
| [15-10](tickets/15-10/INDEX.md) | todo | shared domain | Highlight explanation terms in the code | 15-01 |
| [15-11](tickets/15-11/INDEX.md) | todo | shared domain | Search Home | 15-02 |
| [15-12](tickets/15-12/INDEX.md) | todo | shared domain | Copy the guide prompt from the book and the empty Guide | 15-01 |

Ticket order mixes Home, Guide and Diff on purpose, so stories that run at the
same time touch different files where possible.
