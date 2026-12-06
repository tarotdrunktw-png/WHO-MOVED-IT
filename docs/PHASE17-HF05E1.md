# Phase 17 HF05-E1 — 房主轉讓後端基礎

基準：HF05-A Cloudflare 信令服務；與 HF05-D/Ritual 前端相容。本次不改前端，不改既有遊戲規則，不改 GitHub Pages workflow。此為分段交付，不是完整自動接管功能。

## 安裝與驗證

將 cloudflare/ 內容覆蓋至先前 WMI-HF05A/cloudflare，使用 Node.js 22 執行 `node --test test.mjs`。再用 `npx.cmd --yes wrangler@4 deploy --config wrangler.toml` 部署。保留原本 RoomDirectory 類別、SQLite 表與 v1 migration，不需重建 Durable Object。若本機自行修改過 HF05-A，先比對再覆蓋。Health API 保持 WMI-HF05-A 相容。不要將 OAuth 資料、.wrangler 或 node_modules 上傳 GitHub。

## API (POST JSON; Authorization: Bearer <token>)

Base: `/__wmi/rooms/{code}/migration`。

- `/enable`: owner token, only unlocked room. Explicit opt-in; existing clients never call this. Do not manually enable production rooms yet.
- `/presence/{seat}`: joined guest token. Refresh availability; returns epoch, role, room, locked, hostStale. Promoted guest may recover its own new owner token.
- `/elect/{seat}`: joined guest token with presence within 10 s. Owner poll must have stopped for 15 s, room unlocked. Random candidate from eligible guests; offer expires after 5 s. All callers see the same offer while valid.
- `/accept/{seat}`: selected guest token with JSON `{ "epoch": 0 }` (use returned epoch). Requires fresh presence, matching offer, unlocked room and stale owner. SQLite transaction changes owner token and room host identity, increments epoch, removes promoted guest slot, resets remaining joined slots to reconnecting. Repeated accept with same previous epoch returns the same result to the promoted guest only.

Owner polling refreshes lastHost and cancels any pending offer. Old owner token cannot poll/close/create offers after successful transfer. Normal slot authentication remains unchanged. Database rows retain existing schema; migration data is optional JSON. Room code stays unchanged during migration; old room identity changes to the promoted seat ID. A subsequent private code rotation is a separate operation. Former host is not automatically restored as a guest.

## Remaining work / safety boundary

Do not enable migration with unmodified frontends. Current browser clients do not send presence, elect, accept, rebuild P2P links, or fence old direct P2P messages. The API fences the previous owner at the cloud service only; it does not fence existing data channels. Manual owner close still deletes the room. Automatic transfer during games is intentionally rejected because authoritative state restoration (including hidden roles, RNG-dependent outcomes, ritual rage and ballots, clocks and revisions) is not implemented. Next phase must implement client election/role transition, epoch validation and new-host handshake; in-match transfer needs authenticated state checkpoints, privacy review and recovery tests. Migration registration should occur only when compatible clients are present, and game-start transitions must be coordinated with the cloud lock. Actual 15 s liveness timeout depends on networking and polling; it is not proof of a disconnected device. Browser background throttling can also trigger it. Production Cloudflare deployment and mobile browser tests have not been performed here.

## Tests

Node.js SQLite simulator: original 5 tests plus 3 migration tests. Tests simulate the stale lease by editing timestamp in the isolated SQLite database; no waiting or live network required. Includes disabled default, unauthorized calls, pending seat exclusion, fresh owner denial, persistent election, wrong candidate/epoch denial, idempotent accept, old owner denial, re-handshake and locked match denial. Not a live Cloudflare integration test.
