---
title: "CI/CD Pipeline"
description: "Deployment pipeline using GitHub Actions."
createdAt: 2026-07-06
updatedAt: 2026-07-06
tags: ["ci-cd", "devops"]
isPinned: false
growthStage: "budding"
---

# CI/CD Pipeline

Our pipeline runs on every PR to `dev`:

1. Linting and formatting (`bun run lint`, `bun run format:check`)
2. Link validation (`bun run check:links`)
3. Affected unit tests (`bun run test:affected`)
4. Type checking (`bun run check`)
5. Build artifact generation (`bun run build`)

Pull requests run only tests reachable from the diff; pushes to `dev` and `main` run the full test suite.
