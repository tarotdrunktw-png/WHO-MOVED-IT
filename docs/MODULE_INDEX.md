# Module index
| Module | Status | Scope |
|---|---|---|
| apps/web | Scaffold | HTML/CSS/TS boot screen |
| packages/shared-protocol | Scaffold | Confirmed constants only |
| packages/game-core, game-host, game-client | Reserved | State, authority, view |
| packages/network-interface, network-webrtc | Reserved | Transport and signaling |
| packages/voice-interface, voice-webrtc | Reserved | Voice |
| packages/spirit-ai, semantic-engine | Reserved | Rule engine and optional semantic model |
| packages/physics, renderer, ui, platform-interface | Reserved | Interaction, presentation, portability |
| data, assets, models | Reserved | Content |
| tests/unit | Scaffold | Confirmed constants tests |
| root config | Scaffold | Vite, TypeScript, Vitest |

Phase 19-X HF01: `packages/game-host/src/authority.ts` and `worker-runtime.ts` own the opening confirmation gate; `apps/web/src/spirit-profile-ui.ts`, `deduction-ui.ts`, `authority-ui.ts` and `style.css` own the private modal flow, review and timed notification. Regression cases are in `tests/unit/checkpoint-recovery.node.cjs` and `phase19-ui.node.mjs`.

Phase 19-Z A–D: `packages/spirit-ai/src/brain.ts` (base persona policy), `strategy.ts` (contextual utility decision and private record validation), `dialogue.ts` (guarded truth/lie/farewell), `packages/game-host/src/authority.ts` (integration, durable plan/decision memory), `spontaneous.ts`, `deduction.ts`, `hand-test.ts` (event policies), `packages/game-core/src/index.ts` (bounded ritual adjustment), `training.ts` + `apps/web/src/spirit-training.ts` (offline-only diagnostics). Regression/simulation coverage in `tests/unit/checkpoint-recovery.node.cjs`.

Phase 19-Y: `packages/game-host/src/deduction.ts`, `assessment.ts`, `authority.ts`, `apps/web/src/deduction-ui.ts`, `investigation.ts`, `spirit-training.ts` own countermeasures, missions, shared evidence, scoring and training; see `PHASE19-Y.md`.

Phase 19-C–H: `packages/shared-protocol/src/horror.ts` defines bounded public cosmetic cues and direction; `packages/game-host/src/horror.ts` selects persona/strategy-weighted cues and validates authority-only recipient/checkpoint data; `authority.ts` issues recipient-specific cues after completed answers/speech and ritual outcomes. `apps/web/src/horror-events.ts` owns presentation/deadline and noninteractive effects, `horror-audio.ts` owns local Web Audio graph, `horror-preferences.ts` owns local mix/safety, `style.css` owns visual overlays, `network-board.ts` forwards only accepted frames for friction sound, `authority-ui.ts` and `spirit-training.ts` integrate the renderer. `main.ts` connects menu/F8 preferences and both training routes. Tests: `checkpoint-recovery.node.cjs`, `phase19-ui.node.mjs`. See `PHASE19-C-H.md`.

Phase 24: `apps/web/src/qa-center.ts` owns bounded session diagnostics, privacy allowlists, local JSON export and 19 manual acceptance checks; `main.ts` opens the QA dialog and captures global browser errors; `authority-ui.ts` supplies allowlisted phase/reconnect/fatal events. `scripts/test-phase24.mjs` runs `tests/unit/phase24-qa.node.cjs`. `scripts/verify-phase24-release.ps1` runs local release-gate tests without publishing. See `PHASE24.md`.

Phase 25: `apps/web/src/beta-release.ts` owns public Beta information, allowlisted local bug report and optional QA data; `main.ts`, `index.html`, `style.css` integrate version and notice. `scripts/test-phase25.mjs` runs `tests/unit/phase25-beta.node.cjs`; `scripts/verify-phase25-release.ps1` extends the automated release gate. See `PHASE25.md`.
