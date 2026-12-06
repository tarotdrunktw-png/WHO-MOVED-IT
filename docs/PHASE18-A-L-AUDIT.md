# Phase 18 A–L HF02 — cumulative audit / repair

## Findings
The GitHub connector returned main commit `17ba29b71007f7ccd07541acd4ff62195ad497dd` (Update room-ui-short.ts), and its latest game deployment reported the same commit. The returned repository tree has no Phase18 category/profile/dialogue sources. This is the visible remote baseline at audit time, not proof of what exists in the user's local working tree. Earlier J–M ZIP is incremental; it does not contain the D–F category sources. Replaying all previously delivered ZIPs in sequence on HF04 does contain those sources. Single-player practice and chapter 8 really used the older board without a PublicDeck. The main menu also still said PHASE 17. Those are repaired here.

## Source path audit
| Stage | Source and integration | Result |
|---|---|---|
| A | spirit-ai/profile.ts; game-host/authority.ts; spirit-profile-ui.ts | One generated profile per new match, recipient-specific private briefing and public clues |
| B | profile.ts; spirit-driver.ts; dialogue.ts | 12 personas, six underlying motion styles; persona and mood-dependent wording |
| C | profile.ts | 12 coherent fictional story cases |
| D | semantic-engine/categories.ts, category-expansions.ts | 17 categories, 9,095 unique Han entries, 9,446 category entries |
| E | physics/board.ts, network-saucer.ts; network-board.ts; saucer-test.ts | Multiplayer tabs and page controls; practice now uses same category deck and UI navigation; dynamic cells per page usually 72, name pool 109, not 144 on every page |
| F | categories.ts, factual-reply.ts, discovery.ts; authority.ts | Public-seeded weighted deck, 3,783 category entries per question; possible answer vocabulary reserved; 12 progressive clues |
| G | spirit-ai/dialogue.ts | Rule-based intent and case facts; no external AI API |
| H | dialogue.ts; GameCore history | Prior question context, no general-purpose natural language understanding |
| I | spirit-driver.ts; authority.ts | Autonomous selection via the real board and dwell engine |
| J | game-core/spirit-attitude.ts, index.ts; dialogue.ts | Relationship and rage, derived from confirmed history and current question |
| K | authority.ts; worker-runtime.ts; checkpoint-recovery.node.cjs | Private views and state restoration; trusted browser host can still inspect secrets |
| L | player-guide.ts; main.ts; saucer-test.ts | Guide and new practice category board, visible PHASE 18 A–L · HF02 marker |

## HF02 changes
- Both main-menu practice and guide chapter 8 now use the same buildBoard, makePublicDeck, categoryPage and categoryBank functions as multiplayer. 17 tabs, at most three pages, local search, zoom, reset/redraw on a new practice question; switching pages cancels drag and resets dwell, and no legacy continue cell appears.
- Multiplayer retains authoritative synchronized board pages during ANSWER. Lobby and QUESTION still use a noninteractive preview, now explicitly labeled that categorized deck opens after submission. Old pre-Phase18 saved matches may still retain a legacy board: start a new room/match.
- No game rules, Cloudflare protocol or P2P protocol changed by HF02. Cloudflare files included in this cumulative ZIP are the earlier Phase17 integrated baseline and need no new deployment if already deployed. No .github workflows are included.
- The vocabulary pool includes generated combinations, not all manually linguistically audited. Each actual category uses the existing sampled subset, and the rule-based spirit is not an LLM. Existing browser authority architecture is not anti-cheat.

## Verification on reconstructed tree
- Strict TypeScript web entry and Worker entry: passed using global tsc, not full project tsc with npm dependencies.
- 31/31 compiled Node recovery/game assertions (new test covers actual frames in 4/5/6-player Classic and Unknown with 0/1 manipulators; the UI's pure-spirit mode maps to Unknown with zero manipulators).
- 24/24 local signaling; 15/15 Cloudflare simulated tests.
- 2 UI component checks in DOM/Canvas stub: practice navigation, search, draw and no continue; multiplayer navigation after actual authority frame and a category request.
- Chromium headless did not return even a simple page in this environment. No real browser, full Vitest or Vite build claim; run locally.

## Apply
This cumulative overlay contains all files delivered in HF05-F1–J-Tutorial-Integrated and Phase18 ABC, DF, DF-HF01, GI, JM, plus HF02. Requires complete Phase17 HF04 baseline or later. Use a clean clone (preserve previous local edits). Extract at repository root. Run `node scripts/verify-phase18.mjs` first; this checks exact SHA256 for all packaged source and baseline files. Run npm install, npm run typecheck, npm run test:recovery, npm run test:signaling, node --test cloudflare/test.mjs, node scripts/test-phase18-ui.mjs, npm test, npm run build. Stop if anything fails. Commit and push; only correct Vite Pages workflow should be enabled. Refresh all participants and start a new room. Confirm footer PHASE 18 A–L · HF02; test single-player practice, then submit a multiplayer question. Do not commit node_modules, credentials or other local data. No new Wrangler deployment is required on previously integrated Cloudflare.
