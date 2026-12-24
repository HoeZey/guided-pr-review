# 15-04 plan

Branch: feature/15-04-keep-line-numbers-in-view. Layout and sizes: [mockup](../../mockup.html).
What the mockup shows and the PRD does not name stays as it is in the app.

## Where it is today, and how to change it

- CodeFile renders split hunks as two separate panes, .split-pane left and right, each with its own rows. That already suits one scroller per pane. Add a small action in src/lib/client/browser/interaction.ts that copies scrollLeft, and ignores the scroll event it caused itself.
- To let a pane with short lines follow the other, give both panes the width of the wider one.
- Keep the numbers in place with position sticky on the gutter and mark cells. They need an opaque background in the row's own colour, or code shows through.
- syncSplitCommentSpacers is on the same element. Leave it as it is.
- jsdom has no layout, so the scroll criteria belong in the browser test.

## Focused checks

```bash
npx vitest run src/lib/client/components/code src/lib/client/components/diff src/lib/client/components/guide
E2E_PORT=8794 npm run test:browser
npm run check:svelte
```

check:svelte has two known errors in GuideView on the base. Do not add to them.
