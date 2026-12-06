# Phase 19-Y integrated — Y01–Y12 implementation

Base: `WHO-MOVED-IT-Phase19-Y-Preview02-Cumulative.zip`, verified 221/221 files. Cumulative package; previous source and historical manifests retained. No Cloudflare or deployment workflow changes.

## Implemented scope

- Y01: original manifest verification, changed-file review and regression checks. This is not a comprehensive penetration test.
- Y02: passive sampling 25% → 34% per active player on effective motion; valid-pair gate focus 88%, passive 76%; real-contributor base bias focus 65%, passive 50% before fatigue and countermeasures. No-motion has no positive sensing evidence. Same observation format and sampling for zero/human modes.
- Y03: existing conceal (2/match), misdirect (1/match), recover (1/round) plus ghost (1/match/player). Ghost is a whole-answer handover, available only before any meaningful movement or selected words. All manual input is rejected until that answer finishes, including other manipulators in a two-manipulator match. It consumes the activator's charge, uses the actual SpiritDriver, physical 1.5-second dwell, and the current Spirit Brain plan. No public role/source label. The normal audit reveals source only at RESULT. Existing conceal/misdirect are bounded sensing biases, not guaranteed false accusations. Recover reduces fatigue by 25.
- Y04: four randomly assigned private manipulator objective variants at actual multiplayer intro: retained target word, target word in two distinct normal answers, target word during spontaneous speech, survive a normally completed match. Word tasks require actual human contribution and retained tokens; autonomous ghost movement does not satisfy them. The speech objective depends on a spontaneous opportunity. Objectives are optional achievements and do not alter team wins. Existing seekers retain their investigation instruction and identical intro confirmation flow.
- Y05/Y06: existing opt-in authentic clue sharing (up to two valid observations/player/round), public investigation ledger, and private recall. Evidence ranker considers zero, one and (six seats) two suspects; deduplicates observations, discounts correlated same-turn evidence, and incorporates completed public hand tests with weak, non-conclusive weights. Uses own private clues and voluntarily shared evidence only. When active roster changes, uses current-round evidence; otherwise uses accumulated records. Inconclusive is an explicit state, not a forced accusation. No probability-of-guilt display and no automatic voting.
- Y07: ghost handover uses the actual Spirit Brain profile and strategy; public cooperation affects goal-specific strategy scores symmetrically. Existing fatigue, conceal and misdirection remain applied to actual physical contributors only. Checkpoints retain charges, objectives, strategy context and ghost state. No public exposure of internal AI decision trace.
- Y08: first final vote without a strict majority permits one additional secret vote in all modes; no role data is exposed and stale votes rejected. Second inconclusive vote uses original outcome rule. Unanimous ritual and exact active-set verdict remain unchanged. Zero-mode not guessed from format or UI. Initial sensing and inference balance calibrated with the blind model below, not a claim of equal faction win rates.
- Y09: result-only individual 0–100 score, S/A/B/C/D grades and title. Seekers: team win 30, answered questions 20, valid senses 20, public sharing 10, correct final ballot or successful unanimous ritual 20. Manipulators: team win 30, participation 20, actual contributing answers/speech 20, survive 10, secret mission 20. Categories are capped, no score for aborted/extinction matches. Team outcome unchanged. Score is computed per recipient; no early leakage.
- Y10: touch targets, wrapped skill/share buttons, scrollable mission and sensing dialogs, focus outlines, 16px note input, safe-area sizing and result text wrapping. CSS and UI stubs tested; physical mobile browser layout not yet verified.
- Y11: updated guide, phase-specific coaching in the existing seeker tutorial, and separate offline manipulator tutorial using the real authority, all four skill commands, and actual board input. No external APIs or network room. Tutorial bots follow the learner's choices; the tutorial is not a blind competitive AI match.
- Y12: added tests for ghost physical handover and restore, all four mission types, runoff and result score, manipulator training, and 1,400 blind evidence-model scenarios. The historical full scripted match test (21 matches, 216 physically selected answers) also passes. `PHASE19-Y-BLIND-RESULTS.json` contains initial and calibrated results.

## Validation

- Recovery/core: 80/80 (includes the new tests, full scripted matches and 1,400-case evidence model).
- Signaling: 24/24; Cloudflare: 15/15; Phase18 UI DOM/canvas stubs: 5; Phase19 UI DOM stubs: 11.
- TypeScript 5.8.3 strict isolated entry and worker compilation, plus compilation performed by the recovery and UI test scripts: passed.
- Full project Vitest and Vite production build not run here (only TypeScript installed in this environment). Run locally before committing. No real Windows Chrome, mobile browser, or live peer-to-peer acceptance testing. No server deployment necessary.

## Balance limitations

The calibrated 100-match-per-condition model, skills enabled, yielded strict-majority exact-set outcomes: 4 seats zero 78/100, one 50/100; 5 seats zero 81/100, one 86/100; 6 seats zero 78/100, one 89/100, two 17/100. These are model outcomes, **not actual player win rates**. Uncertain hypotheses were modeled as no-manipulator ballots; scripted hand-test approval and sharing are assumptions. Two-manipulator matches remain difficult in the model and five/six-seat single-manipulator matches may favor seekers. Do not interpret these as fully balanced production rates; playtest and tune before final release. No automatic role exposure, and no live multiplayer deployment was performed here.

## Local installation

Extract over the existing project, not over node_modules. Run `node scripts/verify-phase18.mjs`, then typecheck, recovery, signaling, Cloudflare, phase18 and phase19 UI tests, full Vitest and build. Stop on any failure. Review `git status` before commit; GitHub workflow is not included or overwritten.
