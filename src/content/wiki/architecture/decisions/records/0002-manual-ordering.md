---
title: "ADR 0002: Manual Sidebar Ordering"
description: "Notes and categories can pin their order with integers."
createdAt: 2026-12-27
updatedAt: 2026-12-27
tags: ["architecture", "adr", "navigation"]
isPinned: false
order: 10
growthStage: "evergreen"
---

# ADR 0002: Manual Sidebar Ordering

Alphabetical sorting works for most notes, but curated paths benefit from explicit ordering. Notes declare `order` in frontmatter, categories declare it in `_nav.json`, and unordered items keep the alphabetical fallback.
