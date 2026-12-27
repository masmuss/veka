---
title: "ADR 0001: Client-Only Rendering"
description: "The wiki stays static and framework-free on the client."
createdAt: 2026-12-27
updatedAt: 2026-12-27
tags: ["architecture", "adr"]
isPinned: false
order: 10
growthStage: "evergreen"
---

# ADR 0001: Client-Only Rendering

We keep the site static and avoid client-side framework islands. Interactivity stays in small vanilla TypeScript scripts so pages ship minimal JavaScript and remain easy to cache.
