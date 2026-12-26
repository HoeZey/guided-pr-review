# 15-08 plan

Branch: feature/15-08-move-repositories-to-panel. Layout and sizes: [mockup](../../mockup.html).
What the mockup shows and the PRD does not name stays as it is in the app.

## Where it is today, and how to change it

- The column is the aside with data-home-controls in HomeView. Move its content into its own component inside a native dialog; do not rebuild it. HomeView loads connections and repositories on mount, and that must stay so the notice works with the panel closed.
- account.recovery already holds the instruction text per provider. The commands are gh auth login and az login.
- HomeView closes its add menu and its remove question with a pointerdown listener on the document. Check both inside the dialog.
- Home tests look for data-home-controls, data-connection and data-retry-connection. Keep the attributes.
- The failed-sync mark on the button replaces what the open column shows today. Use the same small dot as on refresh.

## Focused checks

```bash
npx vitest run src/lib/client/components/home src/lib/client/components/shell.svelte.test.ts
npx vitest run --config vitest.ssr.config.ts src/lib/client/components/home
E2E_PORT=8798 npm run test:browser
npm run check:svelte
```

check:svelte has two known errors in GuideView on the base. Do not add to them.
