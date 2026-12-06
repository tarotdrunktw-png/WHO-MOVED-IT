# Phase 19-X HF01 — 秘密任務與感知介面優化

## 基準與修改
使用使用者上傳的 `WHO-MOVED-IT-Phase19-X-Deduction-Cumulative(2).zip`，原清單 207/207 SHA256 相符；保留既有推理、問答、離手、操盤及房主備援機制，未調整機率、任務獎懲、詞庫或 Cloudflare 程式。

- 正式多人開局保留5秒身分提示，再自動開啟靈體檔案。玩家點關閉或 Escape 後送出個別的 `intro-profile` 確認；權威確認後才開啟本人秘密任務。通靈者顯示調查目標，操盤者顯示既有指令詞及進度。兩者都有同形式視窗和確認按鈕。任務開局必須按「已閱讀，確認任務」，不可用 Escape 跳過。所有在場玩家確認前，權威端暫停正常指令、碟子及突發靈語；UI 顯示確認人數，不提供別人的確認 ID 或任務。確認依序驗證、同一階段容許並行送出、拒絕跨階段舊指令。
- 確認狀態隨 checkpoint 保存；斷線暫停沿用原規則，重連或遷移後未完成的人繼續相應步驟。離場後依現有不足四人等規則結算；不讓已離開的座位永久卡住確認。雲端備援模式須完成最後確認的 checkpoint ACK 才發布解鎖。瀏覽器房主仍受既有可信任權威假設限制。
- 收到新的有候選人的私人感知時，畫面中央黑字、淡色半透明襯底，完整顯示5秒，再淡出2秒。CSS 動畫7秒、前71.428571%保持不透明；獨立7秒計時器清理。支援的瀏覽器使用非阻塞手動 popover（不支援則一般 fixed overlay），pointer-events:none。連續到達的多筆依序顯示，同一 serial 不重播。已存在的重連歷史只供回顧，不重播；沒有明確感應只記入歷史；中斷、結算、離開時清除暫存提示。
- 問答標題區有「秘密感知」與「秘密任務」按鈕，使用獨立 dialog 回顧。原本常駐最新私人感知和任務文字移除。專注感應按鈕、虛擬手指顫動、證詞矛盾、筆記、離手測試及結算保留。私人感知資料仍只在各自權威 view，並非重新計算真實嫌疑。單人教學共享回顧及提示元件，保留原本教學開局（不新增真人全員確認流程）。
- 主選單版本 PHASE 19-X · HF01。請所有玩家更新並開新房，避免舊客戶端不會確認新開局閘門。

## 測試
Linux Node 22.16.0；執行 `npm run test:recovery` 63/63（新增3項）；`npm run test:signaling` 24/24；`node --test cloudflare/test.mjs` 15/15；`node scripts/test-phase18-ui.mjs` 5項 PASS；`node scripts/test-phase19-ui.mjs` 9項 PASS（含新開局與回顧、私密提示、7秒排程、CSS 5秒保持＋2秒淡出設定、重播抑制）；web main/authority worker strict TypeScript 入口檢查 PASS。DOM/Canvas stub、模擬計時器與 CSS 文字檢查不等同實際瀏覽器動畫驗收。完整 Vitest 與 Vite production build 未執行：封裝環境未裝完整專案依賴。Windows Node 26、手機瀏覽器與真人多人實測仍待使用者執行。

## 部署
備份本機改動，解壓累積 ZIP 至原專案；執行 `node scripts/verify-phase18.mjs`，再執行完整型別、recovery、signaling、Cloudflare、兩項 UI script、Vitest、build；全通過才 commit/push。核對 HEAD 與遠端 main SHA；部署後 Ctrl+F5。未修改 Cloudflare、GitHub Actions 或遠端 GitHub；不用重新部署 Cloudflare。Phase 19-Y 尚未開始。
