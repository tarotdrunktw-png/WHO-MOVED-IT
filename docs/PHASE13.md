# Phase 13 — discussion, voting, disconnect handling

Prerequisite: Phase 11 Hotfix 07B (Phase 12 voice intentionally skipped).

- Discussion deadline: 360000 ms, set and enforced by the host. All active players ready advances immediately. Clients show a remaining-time progress bar using a host time sample and a monotonic local clock. Input remains disabled on the board outside ANSWER.
- Both VOTE and FINAL_JUDGEMENT overlay the existing board; the Q&A and chat columns remain visible. Missing players can observe but cannot vote.
- Each active player submits one immutable secret ballot. The public view contains only number of ballots; each viewer also sees whether their own ballot was received. Commands scoped to the current phase revision tolerate concurrent ready and vote submissions without accepting votes from a different phase.
- Provisional ordinary vote rule: one active player (self-vote allowed) or no banishment. Strict majority (> half of active voters) needed to remove a player. Tie/no majority: nobody removed. The existing sacrifice and classic/unknown-mode rules apply.
- Final judgement: each active player chooses zero, one or (original six-player match) two active suspects. Strict majority of identical sets is required. No majority means no valid verdict; existing outcome logic resolves the match. Votes wait for all active voters; no vote timeout has been specified.
- Transient WebRTC disconnected state has a 15-second recovery grace. Persistent disconnect closes the link; existing host aborts active match when its roster changes. Lobby rejoin uses the original room's join flow; there is no ICE restart, host migration or active-match resume. Host abort is available in voting too.
- Host repeats critical snapshots every second to recover from a skipped send. No changes to saucer physics, 1500 ms dwell, signalling API or room privacy.
- Tests: new phase13.test.ts and UI regression in authority-reopen.test.ts. Existing discussion deadline assertions updated to six minutes. Windows installer runs existing room tests, typecheck, Vitest and production build; backs up and restores files on failure.
