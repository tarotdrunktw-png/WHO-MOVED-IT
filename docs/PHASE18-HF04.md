# Phase 18 HF04 — Q&A visibility and spirit information modal

Base: Phase18-A-L-HF03 cumulative source. No authority/game-core, network protocol, Cloudflare, or workflow changes.

- Move the profile out of the Q&A panel to a native modal; its launcher remains beside the Q&A heading.
- Automatically show the case file after the existing identity briefing, once per mounted match; close manually or with Escape, reopen via the launcher. Updating discoveries does not reopen a closed dialog; the launcher displays progress. A newly mounted/recovered room can show the initial modal again. No network actions or timer pauses are introduced.
- Profile retains public clues and unlocked fields; only the existing authorized manipulator view renders private briefing. Result reveal unchanged. Reset/close on match end, waiting, fatal worker error and unmount.
- Keep the question input before the scrollable Q&A history; ensure visible active view, include phase in log render key, increase desktop minimum Q&A height, use responsive mobile layout. Existing question permission, composition, submit, and chat logic are retained.
- Apply the same modal in guided solo training and dispose it on leaving/restarting.
- Add UI regression checks for native dialog lifecycle and authorization using a DOM stub. Browser layout is not verified: Chromium headless timed out in this environment. Full Vite/Vitest remain local acceptance tasks.

Acceptance: 36 recovery tests, 24 signaling tests, 15 cloud tests, 3 UI component simulations, targeted strict TS entry checks. Verify full npm tests/build and real browser multiplayer before deployment.
