# 15-10 plan

Branch: feature/15-10-highlight-explanation-terms. Layout and sizes: [mockup](../../mockup.html).
What the mockup shows and the PRD does not name stays as it is in the app.

## Where it is today, and how to change it

- Code terms are the text between backticks. formatCopy turns them into code elements inside an HTML string, so underlined terms need a version of it that marks matches. Escaping stays first.
- The mockup uses the CSS Custom Highlight API with one named highlight, so syntax spans stay untouched. syntaxPaint replaces the inner HTML of a line after it loads, so build the ranges when the term is hovered, not earlier. When the browser lacks the API, the click still works.
- Find matches in the chapter's data, not in the DOM, to decide what gets an underline. The server render then has it too.
- Definition: the first match that follows def, class, function, func, fn, const, let, var, type, interface, enum, struct or async def on an added or unchanged line.
- Every match counts in the unified list; in split layout, search both panes.

## Focused checks

```bash
npx tsx --test src/lib/shared/domain/guide-view.test.ts
npx vitest run src/lib/client/components/guide src/lib/client/components/shell.svelte.test.ts
E2E_PORT=8800 npm run test:browser
npm run check:svelte
```

check:svelte has two known errors in GuideView on the base. Do not add to them.
