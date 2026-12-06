# WHO-MOVED-IT Phase 17 HF05-A + API connection

Baseline: Phase 17 HF04. Deploy the existing Worker `who-moved-it-signaling` in the Cloudflare account associated with `mikeduolee.workers.dev`. Use Node 22+.

1. Extract ZIP to a temporary folder. In PowerShell enter its `cloudflare` subdirectory.
2. `npx.cmd --yes wrangler@4 login` (authorize in browser, select correct Cloudflare account).
3. `npx.cmd --yes wrangler@4 deploy --config wrangler.toml` (if prompted, confirm replacing the existing Hello World Worker).
4. `Invoke-RestMethod 'https://who-moved-it-signaling.mikeduolee.workers.dev/__wmi/health'` should report `ok=True`, `version=1`, `service=WMI-HF05-A`. Verify bindings in dashboard. No manually created Durable Object required.
5. In the Git clone that was used to deploy Pages, copy `apps/web/src/room-ui-short.ts` from the patch to the same relative path; copy the entire `cloudflare` directory to repository root. Commit and push to `main`. Existing deploy-pages.yml will build and deploy. Do not copy any Wrangler credentials or node_modules; they are not included.
6. On the deployed GitHub Pages URL, reload both clients, create a public room, and verify it appears on another device. Then test private invite, 4–6 players, disconnect/reconnect. STUN defaults on for Pages; TURN not yet configured. Local Node server continues to use local API.

Only current `/__wmi/rooms` protocol is implemented, not obsolete `/__wmi/invites` endpoints. Single SQLite Durable Object directory, authenticated owner and slot tokens, expiry on requests, limited in-memory IP rate counters (not durable), restricted CORS to the Pages origin (not a substitute for authentication). No game authority migration or host failover yet. Browser host throttling remains. Free plan quotas and public service abuse need monitoring; requests and writes are incurred by polling. No external API secrets are embedded.

Verification: Node 22 SQLite adapter tests (5), original signaling suite (24), web entry TypeScript strict check. Cloudflare runtime, Wrangler deployment, Vite production build and real cross-network tests have not been executed in this environment.
