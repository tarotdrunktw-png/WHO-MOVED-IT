# Phase 09 Hotfix 01 — Reopen rooms after match end

- Root cause: mountAuthority previously returned `locked:()=>!!authority`, permanently locking the room after the first match. The shared-room heartbeat forwarded this value to the signaling store.
- Only non-RESULT matches keep the room locked. RESULT (including test abort or disconnect-triggered abort) automatically permits new join requests after the next host poll. No change to shared 8-character room codes or 1500ms dwell.
- Keep the last host result visible, enable Start Next Match only at capacity, instantiate a fresh authority and assign a revision greater than the previous match's last revision. Do not send the previous match's result to new players.
- Clear guest authority view and revision when the short-code guest disconnects/cancels. Manual mode releases disconnected seats even during active matches (which still abort on disconnect).
- Existing limitations: no mid-match reconnect; no host migration; signaling lock refresh follows the existing 1.2-second polling cadence and network latency. Phase 09 currently ends via abort or disconnect rather than a fully implemented vote/result UI.
- Local independent Node UI-stub assertions and focused TypeScript checks passed, as did the seven existing shared-room Node tests. Full Vitest, Windows PowerShell and real browser testing remain pending.
