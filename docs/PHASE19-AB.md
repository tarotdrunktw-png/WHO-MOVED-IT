# Phase 19 A–B
- Cosmetic public-progress event selection: room + completed-answer count; 28% shared bucket, then 25% per-seat bucket for remaining events. No secret role input. Hash buckets are deterministic, not cryptographic randomness.
- Four local text/tint events, 6.5 seconds, local toggle, no input overlay. Reduced motion respected. No audio or physical movement changes yet. No server changes.
- New room / reset clears event state; reconnect/remount may repeat a historical cue, and a paused client can miss a cue. Full sync/recovery semantics planned for 19-H.
- Includes HF04 modal and UTF-8 DOM test fix. No workflows or lockfile replacement.
- Verified recovery 36, signaling 24, Cloudflare 15, previous UI stubs 3; event selector 400 samples and new widget lifecycle assertions; full Vitest and Vite build not run here.
