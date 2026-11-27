---
title: Markdown Trap
author: fixture-author
mode: no-tools
tool: claude-code
model: claude-opus-5-5
---

# Markdown Trap

This description tries to inject HTML into the site.

<script>window.__injected = true; alert(1)</script>

<img src=x onerror="window.__injected = true; alert(1)">

The text after the HTML is still shown.
