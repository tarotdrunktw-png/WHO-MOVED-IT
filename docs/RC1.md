# Version 1.0.0-rc.1 — release candidate

Base: WHO-MOVED-IT-Phase25-Public-Beta-Cumulative.zip (274/274 SHA256 verified). Phase 23 push confirmed by user; later pushes not confirmed in this conversation. RC1 is not final 1.0. No gameplay, network protocol, Cloudflare worker or deployment workflow changes. Internal npm version is unchanged.

## Changes
- Visible RC1 title, footer and player information; local beta report now carries 1.0.0-rc.1; QA version identifies this candidate. Existing safety and privacy notices retained.
- `node scripts/rc-gate.mjs automated`: runs 14 fail-fast command groups (manifest, global typecheck, recovery, archive, performance, QA, beta, RC, signaling, Cloudflare, both UI scripts, Vitest, Vite). Stores status locally in WMI-RC1-automated.json, bound to exact manifest SHA256. Failed or missing commands block the automated gate.
- `node scripts/rc-gate.mjs template`: creates WMI-RC1-manual.json with 22 pending checks; will not overwrite an existing file. Complete these through actual testing, then edit status to pass or fail; do not mark untested cases pass. The file is local and Git-ignored. The gate is a local engineering workflow, not signed/tamperproof evidence.
- `node scripts/rc-gate.mjs ready`: verifies current manifest contents, both report versions and digests, exact required check sets (no duplicate/missing cases), and all pass. Exit 1 if incomplete. Does not tag, commit or deploy anything. Candidate deployment can precede manual approval; final 1.0 cannot be claimed yet.
- Manifest covers packaged files, not extra files left in a user's existing checkout. Review git status and local changes before committing. Regenerate manifest and retest if any packaged file is intentionally edited. Do not publish local QA/evidence reports.

## Manual checks (all initially pending)
| ID | Actual acceptance activity |
|---|---|
| players4 / players5 / players6 | Complete real 4/5/6 player games on separate clients |
| zero / one / two | Blind human play in zero, one and two manipulator conditions; two only where supported |
| privacy | Check private roles, sensing, missions, recipient views and diagnostic exports |
| skills | Exercise all four skills and secret mission conditions |
| ritual | Voting, runoff and ritual outcomes |
| speech | Dialogue, spontaneous speech, story chapters |
| horror | All audio/visual categories, opt-in and safety mode |
| archive | Collection and duplicate prevention |
| resume | Disconnect/rejoin within existing grace period; test expired grace too |
| handoff | Host migration and recovered state |
| android / ios / desktop | Android Chrome, iOS Safari, Windows Chrome and Edge actual devices |
| soak | Real 60-minute session; observe memory, audio and rendering |
| deploy | Verify deployed RC version and matching clients |
| security-review | Review trusted-host limits, transport privacy, deployment and dependencies; document residual risks |
| blocking-defects | Triage reports; no unresolved release-blocking defect |
| balance-review | Review real blind test results by mode and player count; agree on acceptable balance with owner |

## Validation limits
See RC1-TEST-RESULTS.txt. Full Vitest, full global tsc, Vite build, Windows deployment, actual browsers and real human sessions were not available here. Targeted strict tsc and Node/UI stubs are not a substitute. No automatic Git push or Cloudflare deployment. If candidate fails, keep last confirmed good version or use reviewed revert; avoid force-push. After all gates pass, owner must separately approve a final release/tag.
