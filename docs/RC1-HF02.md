# RC1-HF02 — Player-facing UI cleanup

Base: RC1-HF01 cumulative archive (280/280 verified).
- Footer displays RC1-HF02 · 1.0.0-rc.1.hf.2, using the same version as the feedback report. RC gate version and QA identification are updated; manifest schema remains RC1.
- Room board no longer mounts the performance diagnostics toggle or panel; the underlying diagnostic implementation is retained but not accessible via the board. QA center is unchanged.
- No change to Cloudflare, gameplay, transport, physics or rendering algorithms.
- Board removal was checked by Phase 19 UI checks and recovery tests; updated version is checked by RC gate tests. Full Vitest, Vite build and real browser checks remain local tasks.
- RC manifest digest changes; previous acceptance reports are stale. GOLD kit must be updated for the new commit.
