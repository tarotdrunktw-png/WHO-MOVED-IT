# Phase 19 A–B HF04

- Restore visible dynamic vocabulary in inactive multiplayer board and waiting room; deterministic idle deck is display-only, authoritative frames still determine active words. No external preview controls or direct navigation.
- Convert experimental loader path to a file URL for Windows Node ESM.
- Assert all idle dynamic words are drawn in waiting and QUESTION states.
- Verified on Linux Node 22: 46 recovery, 24 signaling, 15 Cloudflare, 5 UI checks. Windows Node 26 and full Vitest/Vite build remain for local validation.
