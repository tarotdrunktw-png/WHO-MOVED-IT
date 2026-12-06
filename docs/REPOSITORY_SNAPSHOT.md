# Repository snapshot — Phase 17 HF04

Reconstructed from Phase 00–01 scaffold, historical phase documentation, the user's Phase14-Debug.zip (actual installed Phase 14 source), and ordered overlays: 14-HF01A, 14-HF01B, 14-HF01B1, 15, 16, 17, 17-HF01, 17-HF02, 17-HF03, 17-HF04. Historical source variants are superseded, not included as duplicate code. No git commit history was available; this is a source snapshot, not a reconstruction of historical commits. Added repository README, CI, npm start and test:signaling scripts, and ignore patterns. No gameplay code was intentionally changed during packaging.

Validation: Node v22.16.0, 24/24 Node signaling tests passed; standalone tsc --noEmit against apps/web/src/main.ts passed. npm offline install could not resolve @types/node; no lockfile, complete Vitest or Vite build produced. Run CI after upload. No production deployment or browser end-to-end tests performed. No license selected; repository visibility and licensing are owner's choice.
