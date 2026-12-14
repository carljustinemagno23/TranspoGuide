# Agent Rules — Transpo (Antique Transportation Guide)

These rules apply to every AI agent or contributor working in this repository.

## Branching model

```
main            the only long-lived branch — all work lives here
 └── <type>/<name>   short-lived work branches, cut from main
```

- `main` is the integration branch and the default branch.
- Cut work branches from `main`:
  `git switch main && git pull && git switch -c feature/<short-name>`
- Branch name prefixes: `feature/`, `fix/`, `docs/`, `chore/`.
- Do not keep long-lived side branches (no `dev`, `staging`, `develop`).

## Commits and pushes

- Never force-push and never rewrite published history.
- Always pull before starting work so `main` is up to date.

## Merging — owner only

- **Never run a merge yourself.** No `git merge`, no squash, no rebase-and-merge,
  no PR auto-merge. The repository owner (Jen) performs every merge by hand.
- Push the work branch and stop. Report the branch name and what changed.

## UI design work — currently on hold

- No UI or design work for now. The owner will re-open this when ready.
- When it does resume: design first, get approval, then implement. Do not build
  new UI straight into `src/`, and never assume a delivery format — confirm it
  with the owner. Keep approved designs in their own `ui/<name>` branch.

## Checks before pushing

- `npm run lint` (TypeScript)
- `npm run build`
- Keep changes scoped to the branch's purpose.
