---
title: "Troubleshooting Guide"
description: "Common issues and how to fix them."
createdAt: 2026-07-06
updatedAt: 2026-07-06
tags: ["troubleshooting", "help"]
isPinned: false
growthStage: "seedling"
---

# Troubleshooting

## Node Modules corrupted

If you encounter `ENOENT` errors during install, delete `node_modules` and run `bun install --frozen-lockfile` again.
