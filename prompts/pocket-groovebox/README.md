---
title: Pocket Groovebox
author: your-handle
mode: no-tools
tool: claude-code
model: claude-opus-5-5
---

# Pocket Groovebox

A 16-step drum machine and bass synth in a single HTML file, generated in one answer by Claude Code with all its tools turned off.

- **Category:** TIP No-Tools 1K (947 bytes)
- **What you get:** five synthesized drum tracks and a bass line, swing, per-track mixing, a randomizer that stays musical, and beats you share by copying the URL.

## Why it works

- **The first line sets the output format.** "One self-contained HTML file and nothing else" keeps the answer directly runnable, which No-Tools needs since nothing can fix it afterwards.
- **"No samples" closes the obvious shortcut.** The app cannot load audio files, so it has to synthesize every sound.
- **The last line targets a known failure.** Drum machines built on `setTimeout` drift. Naming the right technique (scheduling ahead on the `AudioContext` clock) costs a few bytes and saves the groove.
- **Sharing through the URL hash** gives the app a real feature without a server.
