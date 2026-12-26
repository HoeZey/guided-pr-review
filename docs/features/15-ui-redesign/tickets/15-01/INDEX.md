---
key: 15-01
type: story
parent: 15-ui-redesign
status: todo
blocked_by: []
blocks: [15-02, 15-03, 15-04, 15-06, 15-07, 15-08, 15-10, 15-12]
---

# 15-01: Use the new fonts and the slate colours

**Title:** Use the new fonts and the slate colours
**Type:** Story
**Parent:** 15-ui-redesign
**From PRD:** [Implementation notes, Look](../../prd.md#look)
**Seam(s):** Browser test on the running app with made-up data; server render of the shell

**What it delivers:** The whole app shows in the Atkinson fonts and the slate themes from the mockup, in dark and light. Keywords no longer share a colour with deleted lines. The browser test runs the app on made-up data, and every later ticket adds to it.

**Scope (in):**

- Atkinson Hyperlegible Next for text and Mono for code, served by the app, with the font licence next to them
- The mockup's dark and light slate values, indigo as the accent, yellow for an outdated guide only
- Syntax colours from the mockup in both themes
- A browser test that starts the app itself, on its own data folder and a port it is given, and never reaches a real gh or az sign-in
- The existing parity test runs again: it no longer expects the Review tab that the app removed

**Scope (out):**

- Layout, spacing and text sizes; the tickets after this one own those
- New syntax languages

**Touches:** UI styles / page template / syntax highlighting / browser test

**Acceptance criteria:**

- [ ] Home, Guide and Diff make no request to another host
- [ ] Text renders in Atkinson Hyperlegible Next and code in Atkinson Hyperlegible Mono, also with the network off
- [ ] No syntax colour is red or green in either theme, and deleted and added lines keep theirs
- [ ] Text on Home, Guide and Diff has a contrast of at least 4.5 to 1, and icons at least 3 to 1, in both themes
- [ ] The theme switch, the remembered theme and the split and hide-unchanged settings work as before
- [ ] npm run test:browser passes on a machine with no gh or az sign-in

**Blocked by:** none
**Blocks:** 15-02, 15-03, 15-04, 15-06, 15-07, 15-08, 15-10, 15-12
**Parallel-eligible:** yes
