# Changelog

## 0.2.0

Home, Guide and Diff have a new design, with new fonts and slate colours. Home
lists pull requests as cards, newest first, with the size of each change and a
search field. Repositories moved to a side panel. The Guide opens with the
pull request description, highlights the terms of an explanation in the code,
and gives the guide prompt to copy. The Diff keeps line numbers in view, links
a file to its other chapters, filters the file tree and says how many lines
are hidden.

A review that is opened again shows the latest guide. The diff keeps removed
lines that start with two dashes and reads quoted paths, and a renamed,
mode-changed or empty file no longer stops a review from opening. Azure DevOps
has no preset organization: fill it in and press Check. Large diffs resize and
scroll without lag.

## 0.1.1

The global git install keeps the app, its dependencies, and the skill links.
pr-guide stop stops the server. The skill calls the MCP with curl, so Cursor
does not need an MCP setup step. The production bundle command is npm run
build:app, because a script named build makes that install use npm's
temporary clone.

## 0.1.0

First demo release.
