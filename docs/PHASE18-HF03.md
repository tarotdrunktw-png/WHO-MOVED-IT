# Phase 18 A–L HF03 — cumulative repair candidate

完整來源包（以 HF04 + HF02 累積包重建），不含 .github/workflows、node_modules、dist 或任何實際服務金鑰。請於乾淨 clone 套用，保留既有部署 workflow。既有 Phase 17 Final Cloudflare 已部署者無需再次部署；此版不改 Cloudflare 後端。新版 WORD_PROTOCOL=2、deck.version=2、PROFILE_VERSION=2，所有玩家重新整理並新開房；不支援舊版 Phase 18 人物快照，禁止將舊 seed 按新規則重新抽成不同人物。

## Audit disposition
- A/C/K: independently combine occupation/residence, death context, keepsake, relation, color, family, name, era, personality. Broad public clues and persona groups of three prevent unique fixed-case lookup. Stories remain fictional and templated; no cryptographic privacy against an inspecting host. 
- B: twelve distinct motion envelopes, bounded speed/sway, temperament adjustment; guarded sly/chaotic characters may give a stable alternative for selected sensitive fields, others withhold; discovered facts remain stable. No unrestricted fabrication or LLM.
- D/E: 17 categories, at most 3 pages each, 12x12 dynamic positions, unused positions unselectable; base, numeric, player and control cells separate. Shared board authoritatively changes only during answers; lobby/other phases use clearly labelled local preview. Practice uses same category logic.
- F: public-input optional vocabulary quotas 30/25/20/15/10 (common/persona group/story group/question/random); reserve all potential factual answers first; sparse quotas redistribute. Actual counts need not equal exact quotas. No secret seed or actual hidden fact passed into deck.
- F+: conservative open-question grammar, subject, leading/compound/negative filtering, exact normalized answer checks and explicit aliases. Complex paraphrases may not unlock; safer than false unlocks. All factions share validation.
- G/H/I: known gender/family/color, death location, known yes/no, selected compound questions, history topic retention and follow-ups, unknown/real world questions clarify or decline; actual selection through physical dwell. Not arbitrary Chinese comprehension; no external API. History may contain false human answers, but not canonical facts.
- J: relational disposition affects sensitive answers, emotion, movement, and departure willingness. Quoted/negated terms filtered conservatively. Existing ritual probability rules unchanged.
- K: profile/word protocol fence, no full briefing in normal seeker view before result, existing checkpoint restores new profile and deck. Host and elected successor retain authority access; not anti-cheat.
- L: hide developer finish/abort controls by default, reject commands in normal Worker; explicit test fixture opt-in only. Offline two-round guided session uses actual RoomAuthority and physical dwell, 3 scripted practice players follow student's vote, no network, known zero manipulators, accelerated simulation. Not a full independent social AI opponent. 

## Executed in packaging environment
- `node scripts/test-recovery.mjs`: 36 passed, includes training two rounds, invalid clue questions, motion styles, old checkpoint rejection, worker command gate, dialogue examples.
- `npm run test:signaling`: 24 passed.
- `node --test cloudflare/test.mjs`: 15 passed.
- `node scripts/test-phase18-ui.mjs`: 2 DOM/Canvas stub checks, including lobby preview and synchronized answer board.
- Strict TypeScript compilation of web main and authority Worker entries and dependencies: passed.
- Full Vitest and Vite production build NOT executed: offline npm install returned ENOTCACHED for @types/node. Real browser/multiplayer/mobile/host migration acceptance not executed. Local full suite required before deployment.

## Local verification
`node scripts/verify-phase18.mjs` before editing any files. Install dependencies and run `npm.cmd run typecheck`, `npm.cmd run test:recovery`, `npm.cmd run test:signaling`, `node --test cloudflare/test.mjs`, `node scripts/test-phase18-ui.mjs`, `npm.cmd test`, `npm.cmd run build`. Stop on failure. `npm.cmd run dev`: footer HF03; practice 17 categories and complete AI tutorial; test all modes with fresh multiplayer rooms. Existing workflow remains unchanged; push only after checks.
