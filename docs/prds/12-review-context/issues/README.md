# Review context issues

From [12 Review context](../).

## Delivery graph

```text
01 Show the context for this review
```

01 has no blockers. It is parallel with 13-01 Show the resources for this
review. Neither story clears the other field.

## Checks

A story runs only the focused checks named in that issue. The full suite
runs once when the wave lands on the program branch:

npm test, npm run test:svelte, npm run check:architecture.

No test calls a model.

## Status

- [01 Show the context for this review](01-show-review-context.md) — todo
