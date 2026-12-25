## Development

Use Bun 1.5.0+ with Node.js 26.13+ (pinned in `.nvmrc`). Install dependencies with `bun install`; do not reintroduce npm/pnpm/yarn lockfiles.

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

Run `bun run validate` before pushing (lint, format, link check, tests, typecheck, and build; all have enforced budgets). Local hooks are managed by hk via `hk.pkl`: pre-commit formats/lints staged files, commit-msg runs Commitlint, and pre-push runs `bun run validate`. CI mirrors these checks in parallel jobs and runs `bun run test:affected` on pull requests and the full `bun run test` suite on merge queue/dev/main pushes. Use `bun run audit:ci` to inspect GitHub Actions waiting/setup/running percentiles.

## Git workflow

- Open feature, fix, and Dependabot pull requests against `dev` and merge them with squash merge.
- Release changes with a `dev` → `main` pull request merged with a merge commit so `dev` history remains connected.
- Both branches are protected; `dev` requires linear history and is not auto-deleted.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
