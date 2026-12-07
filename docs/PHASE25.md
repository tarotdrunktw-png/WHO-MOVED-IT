# Phase 25 — Public Beta preparation (0.1.0-beta.1)

Base: Phase24-Quality-Assurance cumulative ZIP, 267/267 SHA256 verified. User confirmed Phase23 commit 98208d71b9dda0768ca6047ca40b3a1aa41b91ec; Phase24 remote deployment has not been independently confirmed. This package is cumulative, not a claim that Phase24's manual acceptance is complete.

## Implemented
- Public Beta version in web title/footer, visible Beta information/report button on every main page, player notice on create/join. Actual release identifier 0.1.0-beta.1; internal npm package version retained to avoid dependency lockfile churn. No wire/protocol changes.
- Traditional Chinese information about fictional AI-generated spirit behavior, horror controls, room visibility, P2P/STUN/TURN, experimental checkpoint backup, host trust, local archives/resume data and known limits. This is a product notice, not a legal compliance audit or a guarantee of anonymity.
- Structured local-only bug report, eight categories, three severity levels. QA attachment defaults off on every open; explicit opt-in only. No free-text fields, automatic transmission or server-side collection. Allowlist reconstructs events/checks, removes unknown values, retains max 200 events and fixed 19 checks. Manual pass/fail remains user-reported; no inference of a pass. Exported files ignored by Git.
- Existing QA version/report name updated for Beta. Added four focused automated tests (report schema, invalid input, privacy, bounds, modal lifecycle). New `test:beta` and `scripts/verify-phase25-release.ps1` extend Phase24 automated gate. No changes to cloud worker, signaling, dependencies, gameplay or deployment workflows.

## Release / manual acceptance
1. Run the new PowerShell automated gate on Windows. It does not publish and does not claim manual readiness. Verify manifest, global typecheck, Vitest, Vite build, existing Node tests, new Beta tests, and UI stubs.
2. Before inviting the public, complete Phase24's 19 manual checks on actual browser/hardware with trusted players, including 4–6 players, zero/one/two manipulators, blind balance, reconnect/migration, 60-minute real soak, audio opt-in and safe mode. Review failures and security/privacy risks. Do not treat simulated outcomes as observed human win rates.
3. Review reports locally before sharing; no personal data, room codes, credentials or hidden roles. Categorized exports are intentionally not full reproduction steps; give sanitized steps separately when needed.
4. Use a private test cohort first if any blocking issue or manual gate remains unresolved. Check GitHub Pages Actions and deployed version after publishing. Same client version recommended for all players; reload with Ctrl+F5 if stale. No Cloudflare redeploy required by this change.
5. Rollback: use a reviewed revert commit or restore known-good source and rerun its tests; do not force-push or delete player data. Do not tag v1.0 until actual manual acceptance and defect triage complete.

## Validation
See PHASE25-TEST-RESULTS.txt. All reported results were rerun in this environment. Targeted strict TypeScript compile of main/worker passed; full installed-project Vitest/Vite/global typecheck and Windows PowerShell execution not performed here. No actual browser, real download, public deployment, legal/security audit, real multi-device performance or public Beta sessions verified. Beta preparation is implemented; public testing itself remains pending. No automatic commit/push.
