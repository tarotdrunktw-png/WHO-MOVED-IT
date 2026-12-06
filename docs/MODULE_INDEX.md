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
