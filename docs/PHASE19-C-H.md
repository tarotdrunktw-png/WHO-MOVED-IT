# Phase 19-C–H — Advanced horror ambience and events

Base: `WHO-MOVED-IT-Phase19-Y-Cumulative.zip`, baseline verifier 225/225 matched. Cumulative archive, previous source and historical manifests retained. No dependencies, voice/microphone, remote audio assets, Cloudflare service or deployment workflow changes. User's full Phase19-Y production deployment has not been independently confirmed.

## Implemented

- C: local procedural Web Audio (low-frequency ambience, filtered wind, accepted-board-frame friction, directional knock, whisper-like, breath, sigh, cry-like and chuckle-like effects). User gesture required to enable audio. Synthetic sounds are not human recordings or intelligible spoken words. Master gain capped; compressor, bounded source count, smooth envelopes; friction samples no more often than 90 ms. No actual input or gameplay changes.
- D: noninteractive CSS visual layer for candle sway/extinguishing, cold haze, edge shadow, vibration, silence and other cues. Peripheral cosmetic tremor only; no actual saucer/hitbox displacement, camera shake, high-frequency flashes or actual new physical evidence. Direction is fictional azimuth, not an actual seat or human mover.
- E: authoritative decision after completed ordinary answers or completed spontaneous speech using the existing Spirit Brain strategy, anger, persona and relationship scores. Each of the 12 personalities has overlapping weighted repertoires. Initial event probability is 22–74% per eligible transition (not per second); normal cue length 6.5 s, with at least 3.5 s after the previous cue ends before another ordinary cue. Actual frequency also depends on answer durations. Intensity is coarse 1–3 and local effects can be reduced/disabled. An independent deterministic PRNG does not consume match RNG. Same fictional profile/public situation yields same cue selection in zero/human modes.
- F: 6 normal shared types (candle/extinguish/cold/vibration/knock/silence), 6 normal private types (shadow/whisper/breath/sigh/cry/chuckle), 3 shared ritual outcome types (fracture/collapse/release). Each private cue targets a single active player based on nonexclusive relationship weights, with no actual faction input. Only that recipient receives the private cue. Shared cue ID, deadline and type are identical across peers; stereo perception is relative to virtual orientation. Checkpoint-only recipient; no raw rage, profile seed or real mover in cue projection. No claim of malicious-host/modified-client protection.
- G: actual ritual result selects the shared 8-second success/failure/collapse cue; normal cooldown can be overridden only by an actual ritual outcome. Ongoing ambience uses existing public quiet/uneasy/ominous bands. No change to ritual odds, verdicts, missions or deduction mechanics. Sound and visual cues are atmosphere, not reliable role evidence.
- H: in-game master/ambient/event controls, four horror levels, reduce-motion, local toggle, global F8 safety. Settings local; audio explicit opt-in per mounted session. Hide/reconnect/briefing/intro/hand-test suppress extras, active cues expire by original absolute deadline, duplicate IDs ignored. Context and scheduled sources are stopped/closed when leaving. Real browser autoplay support and synchronization latency still need verification. Existing essential role/secret sense information is not removed by cosmetic safety mode.
- Both offline training modes use the same presentation. Existing manipulator training already accessible through guide; now also direct practice-menu route.

## Executed validation

| Test | Result |
|---|---|
| `node scripts/test-recovery.mjs` | 85 pass, 0 fail (includes 5 C–H tests, 12,000 seeded weighted planner evaluations, zero/human parity, audience projection, checkpoint/expiry, actual speech completion and actual ritual outcomes) |
| `npm run test:signaling` | 24 pass, 0 fail |
| `node --test cloudflare/test.mjs` | 15 pass, 0 fail |
| `node scripts/test-phase18-ui.mjs` | 5 PASS (DOM/canvas stubs) |
| `node scripts/test-phase19-ui.mjs` | 14 PASS (DOM/audio stubs; includes 3 C–H tests, all 15 audio cue graph branches, input passthrough CSS rule, dedupe, safety, pause, local settings, source limits and disposal) |
| Targeted strict TypeScript entry/worker | PASS using installed global TypeScript in isolated test environment |
| Chromium real browser smoke | BLOCKED: Chromium reported `net::ERR_BLOCKED_BY_ADMINISTRATOR` while navigating to local smoke fixture. No browser/audio playback success claimed. |
| Full Vitest, project-wide typecheck, Vite production build | Not run here: local Vite/Vitest and their type dependencies unavailable. Run in user's Windows project. |
| Real multi-device/phone, headphone volume and subjective audio/visual quality | Pending |

143 executed passing test cases/checks across recovery, signaling, Cloudflare and both UI scripts; nested planner cases not counted separately. Real synchronization timing, actual Web Audio quality and physical phone rendering are not certified by stubs. Audio activation is intentional; no autoplay.

## Install / test

Extract the cumulative archive over the existing project; run `node scripts/verify-phase18.mjs`. Then execute `npm.cmd run typecheck`, `npm.cmd run test:recovery`, `npm.cmd run test:signaling`, `node --test cloudflare/test.mjs`, `node scripts/test-phase18-ui.mjs`, `node scripts/test-phase19-ui.mjs`, `npm.cmd test`, `npm.cmd run build`; stop on any nonzero exit. Review changed files and ensure the existing deployment workflow is preserved. Commit and push only after local checks pass. No Cloudflare redeployment required. All clients should update and create a fresh room.

Manual acceptance: in both offline training routes and a 4–6-player room, enable sound, adjust the three volumes, test reduce-motion and F8, wait for completed answers/speech, compare private/shared cue delivery, verify no interception of drag/tap, pause and reconnect, and check actual ritual outcome effects. Use comfortable initial volume. Do not treat visual/audio events as actual movement evidence. The UI effects should remain clear when muted and must not affect actual saucer/dwell. Test on physical Android/iOS as well as Windows Chrome/Edge.
