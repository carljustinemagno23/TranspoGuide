# Agent Rules — Transpo (Antique Transportation Guide)

These rules apply to every AI agent or contributor working in this repository.

## Branching model

```
main            production / releases
 └── dev        integration branch — ALL work lands here first
      └── feature/<name>   short-lived work branches
```

- `dev` is the integration branch. Never commit work directly to `main`.
- Always create new work branches **from `dev`**, never from `main`:
  `git switch dev && git pull && git switch -c feature/<short-name>`
- Branch name prefixes: `feature/`, `fix/`, `ui/`, `docs/`, `chore/`.
- Every change must reach `dev` before it can reach `main`.

## Merging — owner only

- **Never run a merge yourself.** No `git merge`, no squash, no rebase-and-merge,
  no PR auto-merge. The repository owner (Jen) performs every merge by hand.
- Push the work branch and stop. Report the branch name and what changed.
- Never force-push, never delete branches, never rewrite shared history.
- Never push to `main`. Pushes go to the work branch only; `dev` receives
  changes through the owner's merge.

## UI design work — currently on hold

- No UI or design work for now. The owner will re-open this when ready.
- When it does resume: design first, get approval, then implement. Do not build
  new UI straight into `src/`, and never assume a delivery format — confirm it
  with the owner. Keep approved designs in their own `ui/<name>` branch.

## Checks before pushing

- `npm run lint` (TypeScript)
- `npm run build`
- Keep changes scoped to the branch's purpose.
