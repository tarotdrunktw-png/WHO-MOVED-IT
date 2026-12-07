# Phase 24 — QA instrumentation and closed-test preparation

Base: Phase23-Performance cumulative archive; verified 260/260 SHA256, user-confirmed Git commit 98208d71b9dda0768ca6047ca40b3a1aa41b91ec.

## Implemented
- Header button opens native, scrollable QA dialog in all main pages. Nineteen manual acceptance checks default to pending; tester can mark pass/fail and export them. This is a local session tool, not a public scoreboard or remote reporting service.
- Bounded memory log (200 recent events) records allowlisted phase transitions, page changes, reconnect requests, authority fatal events, script/resource error categories, unhandled rejections, visibility and online/offline changes. Deduplicates repeated phase views. No raw error text, stack trace, URL, IP, player identity, room code, game snapshot, private role, clue, chat or credential is exported. Phase/time data still describe session activity; export only with tester consent. Reconnect events represent requests, not proof of successful ICE recovery. Browser global error capture does not guarantee all worker or network faults are captured.
- JSON export and explicit clear; no upload and no persistent storage. Existing Phase23 performance diagnostics remain separate. Session reload clears QA history. No changes to authority rules, wire protocol, Cloudflare or workflows. No new dependencies.
- Added test:qa and a Windows verification script. No automatic git push. No claim of anti-cheat protection against a malicious host.

## Verified in this environment
Base manifest 260/260. Targeted strict TypeScript compile of main.ts and authority-worker.ts passed. Existing recovery 89/89, archive 4/4, performance 6/6, signaling 24/24, Cloudflare 15/15, Phase18 UI 6/6, Phase19 UI/audio 15/15. New QA 6/6 (allowlist privacy, bounded memory, status validation, copy/clear, dialog stub, capture cleanup). See PHASE24-TEST-RESULTS.txt.

## Not completed / release gate
This is closed-test preparation, not completed closed testing. A full source/security audit, actual multiplayer blind-balance measurements, cross-browser and hardware compatibility, real 60-minute soak, live reconnect/migration and final release readiness are not established. No gameplay defects are claimed fixed merely because regressions pass. No comprehensive error recovery implementation or raw stack collection is added. Full project typecheck/Vitest/Vite build remain pending in the user's installed environment. Browser QA export/appearance is only stub-tested here. Existing FPS/RTT exports are separate; do not treat online/offline events as network health proof. Human test results must be recorded before Phase25. Do not publish diagnostics with additional manually supplied private information.
