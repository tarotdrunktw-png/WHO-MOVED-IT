# HF05-E3 — Lobby lease fence
Apply after HF05-E2. Deploy backend before frontend. No database migration.
- Authenticated owner poll returns epoch; authenticated guest presence returns hostAgeMs.
- Lobby transport uses a conservative 12-second lease versus 15-second election threshold. Charge full request delay. Reject older epoch confirmations.
- Recheck on visibilitychange and online; clean up listeners on disposal.
- Guest lobby packets and sends are blocked while lease is stale; a confirmed new room identity triggers E2 reconnect. Host lobby P2P send and receive also fenced. Confirmed 403/404 owner poll disposes old host.
- Existing active-match behavior retained. Initial handshake and legacy clients are not fully fenced; deploy both sides and refresh all players, create new room. Backend still enforces owner token on mutations. Browser local clock changes, suspension, in-flight packets and malicious clients are not a distributed security guarantee.
- No state backup / active-match migration. No changes to ritual rules.

Validation: Node 22 SQLite mock 11/11; original local signaling 24/24; four lease cases reproduced via Node assertions; strict tsc on main and authority-worker entrypoints passed. Full Vitest, Vite and real P2P browser acceptance pending.

Acceptance: create fresh room, join on four devices; disconnect host from Cloudflare while peer data channels remain open (DevTools request blocking on host only); guest should stop accepting lobby traffic as lease expires, cloud should elect after 15s; unblock old host, verify old owner cannot poll or start and old peer links close. Restore before lease expiration to verify no needless transfer. Test background/foreground and multiple transfers. Test active match separately: no migration expected. Health leaseFence:1 indicates backend revision. Deploy only after tests pass.
