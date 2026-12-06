# Phase 17 HF05-F1～J + 遊玩說明／新手教學：整合候選版

## 範圍及信任模型
- 累積補丁涵蓋 HF05-A、D、Ritual、E1～E3、F1～J 以及本次教學，需套用於至少 Phase17 HF04 的專案。保留 GitHub Pages 正常的 deploy-pages.yml；不包含 static.yml、不會自行 push 或部署。
- 保留 browser authoritative host、GitHub Pages、Cloudflare Durable Object signaling、WebRTC P2P。瀏覽器房主有權讀取整場秘密資訊；新任房主亦然。候選人、一般玩家不能透過 checkpoint API 取得全體秘密。這不是防惡意房主的架構；若要防作弊，需把核心秘密決策移至可信雲端服務。
- **對局中房主接管為實驗功能，預設不勾選**，建立房間時可明確啟用。等待大廳選舉維持既有功能。所有遊戲模式皆同樣有送仙選項及教學。
- 未啟用實驗接管時，快照為定期 best-effort 備援；啟用時，重要狀態先經雲端確認，再對玩家發布。無法確認則停止權威運算。物理位置約 2.5 秒嘗試擷取一次，但網路或背景節流可能延長，沒有嚴格回滾秒數保證。

## 新功能
- F1：完整邏輯快照、問答、角色、淘汰、投票、送仙、怨念、聊天記錄及速率、靈體規劃、碟子及已確認 dwell；依捕獲時間換算相對計時；不重新分配角色。持久化 checkpoint 限 owner/epoch/matchId/sequence/revision，100KB payload 上限；解鎖、解散或過期後清除；房間過期清理由後續請求觸發。重複寫入同一快照可安全重試。已提交亂數結果包含在快照；未來亂數使用新的 authority RNG，不承諾未提交亂數重放相同。未完成 dwell 及按住指令在恢復時重新開始。
- F2：協定 3 opt-in；房主失聯至少 15 秒且存在可恢復快照才選舉；新任 owner 才能讀取備援；重建獨立 P2P，保留玩家原 ID、房號、對局及投票。原 owner token 撤銷，原房主使用獨立 recovery token 當訪客重連；owner token 不寫入瀏覽器儲存。大廳仍相容協定 2。原房主在 90 秒遷移握手寬限後未回歸，維持原有離開懲罰及不足 4 人全員滅絕規則。兩種 lease 與房間 ID 變更阻擋舊連線，但不能抵抗惡意修改瀏覽器程式。
- G/H：延用手機直橫向、安全區、單指觸控、離開/背景取消拖曳。
- I：Cloudflare Realtime TURN 自動短期 ICE credentials，依 room owner/slot token 驗證，單 token 每 10 分鐘一次、全服務每天 100 次核發嘗試（UTC），2 小時 TTL。API key 只在 Worker secrets；無配置或失敗時仍走 STUN/P2P；手動 TURN 可覆蓋自動設定。這不是流量或費用上限；仍需設定帳單及監控。已建立中的連線未實作無縫憑證更新/ICE restart，長時間對局需實測。
- 教學：主選單玩法說明、新手教學、九章分頁與實際本機碟子練習；任何遊戲頁面的頂部說明可開 native dialog，不呼叫離開房間，不暫停正式倒數。練習切換章節或關閉時取消動畫及事件監聽。所有模式內容一致。

## Windows 安裝
1. 確認 Git 專案在 main 分支且 `git status --short` 沒有未提交的修改。執行 `git pull --ff-only origin main`，保留舊 commit（`git rev-parse HEAD`）。
2. 解壓 ZIP 直接覆蓋 repo 根目錄，不把 ZIP 自身加入 repo。先前部分補丁不必再逐個安裝。
3. 執行 `npm.cmd install`、`npm.cmd run typecheck`、`npm.cmd test`、`npm.cmd run test:recovery`、`npm.cmd run test:signaling`、`node --test cloudflare/test.mjs`、`npm.cmd run build`，任何一步失敗先停止。
4. `npx.cmd --yes wrangler@4 deploy --config cloudflare/wrangler.toml`（先部署後端）。沿用 RoomDirectory DO，不需新建 migration。
5. 選用 TURN：Cloudflare Dashboard > Realtime > TURN Server 建立 TURN key。執行 `npx.cmd --yes wrangler@4 secret put TURN_KEY_ID --config cloudflare/wrangler.toml` 與 `npx.cmd --yes wrangler@4 secret put TURN_KEY_API_TOKEN --config cloudflare/wrangler.toml`，依互動提示輸入 key ID 與 key secret。勿把 secret 放在 wrangler.toml、GitHub 或聊天訊息中。必要時再 deploy；health 的 turnBroker=True 只代表存在設定，並非中繼驗證成功。官方文件：https://developers.cloudflare.com/realtime/turn/generate-credentials/ 。
6. `Invoke-RestMethod 'https://who-moved-it-signaling.mikeduolee.workers.dev/__wmi/health'`，預期包含 checkpointProtocol=1, inMatchMigrationProtocol=3, migrationProtocol=2, leaseFence=1, turnBroker=True/False。
7. `git add .`、`git commit -m "Phase 17 HF05 integrated recovery TURN and tutorial"`、`git push origin main`。Actions 只保留 Deploy game to GitHub Pages；所有玩家 Ctrl+F5、建立新房間。先以預設非實驗房間驗收，再測實驗接管。

## 實際驗收結果與限制（本次執行）
- Node v22.16.0：原有信令 24 項 + Cloudflare SQLite 模擬 15 項 = 39/39；新增快照/恢復/提交 ACK/TURN 客戶端 11/11；合計 50/50。保存 `docs/HF05-RECOVERY-TEST-RESULTS.txt`。
- 全域 TypeScript strict 針對 main.ts、authority-worker.ts 及其相依模組檢查通過，另 CJS 編譯的 recovery 模組通過。
- 完整 Vitest、Vite build 未執行：執行環境的 npm offline 安裝缺少 @types/node 套件，請在有網路的 Windows 開發環境跑完整命令。未完成真實 Chromium 多瀏覽器 WebRTC、Android、iOS、Cloudflare 正式部署或 TURN relay candidate 測試。因此本版為完整功能候選版，不是已驗收的正式版。
- 新的對局遷移尚需實際多瀏覽器/手機壓力測試，可能存在 handshake/背景節流/超時競爭問題。不要對公開陌生玩家啟用實驗接管，也不要把測試通過視為對抗惡意房主。

## J 驗收矩陣
- [ ] 安裝後 full typecheck、Vitest、build、兩套 Node 測試。
- [ ] GitHub Pages public/private 房間開房，4/5/6 人，3 種模式，每局 2/3 輪；送仙選項一致；非同意不觸發；失敗重投；正確勝負、全滅與隱藏結果。
- [ ] 說明從主選單、大廳及正式對局打開；前後章、Esc/關閉、單人練習、手機直橫向；正式對局不中斷或暫停。
- [ ] Windows Chrome/Edge/Firefox、Android Chrome、iOS Safari；輸入法、捲動、安全區、單指拖曳及取消操作。
- [ ] 同 Wi-Fi、跨 4G/5G；房主不使用特殊 Chrome 啟動參數；不靠本機 Node.js 開房。
- [ ] 非實驗房：大廳斷線重選；進行中不接管。
- [ ] 實驗房：至少 4 名玩家，選中接管，當前 question/answer/discussion/vote/final judgement 各測一次，原房主返回原席位；核對已發布票、聊天、身分、怨念、問答不重抽/不重複；舊房主 owner token 被拒絕；網路隔離和連續兩次轉讓；不足四人依舊規則處理。
- [ ] 故障注入：持久化拒絕、舊 epoch、重複序號、快照過大、離線、雲端重啟；未確認狀態不得發布。
- [ ] 配置 TURN 後，WebRTC getStats 驗證 selected candidate pair 為 relay（不是只看到候選 relay）；Wi-Fi/5G 互換，2 小時長連線、實際流量/費用。
- [ ] 完整驗收後才將 Phase17 標為正式完成。

## 回退
- 若問題只發生在實驗接管，新房間不要勾選該選項。若為 TURN，可先移除/撤銷 TURN key 及 secrets 或不勾選公共 STUN，保留原有 STUN/手動 TURN 方案；注意不勾 STUN 會限制跨網路能力。
- 若需回退整體：停止新房間，使用上一個正常 git commit 的程式重新部署 Cloudflare，再 revert 本次 GitHub commit（不可隨意 force push）；避免將新舊協定混用。額外 SQLite table 可保留但舊版不使用；不要為回退刪除原 RoomDirectory。新舊版本房間不應跨版本接管。
