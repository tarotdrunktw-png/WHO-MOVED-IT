# HF05-F1～J 整合交付（部分實作，E3 基準）

## 已實作
- F1a：GameCore、RoomAuthority、NetworkSaucer、DwellSelection、SpiritDriver、RoomChat、AuthorityRuntime 的內部快照擷取。含角色、淘汰命運、回合、問答、投票、怨念、送仙旗標、碟子、字庫、靈體目標與計時資料。快照不加入公開 view 或 Worker postMessage；未保存到雲端，未實作 restore。活躍拖曳指令不保存。隨機生成器未保存，聊天歷史不在此快照。
- G：手機 portrait/landscape、安全區、觸控按鈕、對話欄、表單及投票排版的 CSS 改進。
- H：單指 primary pointer、capture 失敗保護、放開與取消時解除 capture；沿用原本權威端驗證、座標換算與 1.5 秒 dwell。
- I：遊戲設定內提供可選手動 TURN URI、username、credential，僅在目前頁面記憶體保存，重新整理即消失。支援 DNS/IPv4 TURN URI，不支援 IPv6 literal、多 server 或自動 credential broker。設定後只影響新建 RoomLink，未提供服務商、憑證或正式中繼。每位測試者可自行配置短期憑證。不可提交長期憑證到 GitHub。
- J：下列整合驗收流程。沒有完成真實瀏覽器／手機／TURN／遷移驗收。

## 未完成：F1b/F2
不把含全體秘密身分的快照送給一般玩家或候選房主。當前 browser-authoritative 架構本來即信任房主；換房主後新房主也能讀取其持有的私密狀態。如果要求連房主本人都不能查看其他角色，必須將權威規則放入可信伺服器（例如 DO），這是架構變更，需要重新衡量用量及成本。這份更新不啟用對局中接管，不改動 E3 選舉與信令。

## 安裝
以已套用 E3 及之前更新的 repo 為基準，在乾淨工作樹解壓縮本 ZIP 至 repo 根目錄。不要覆蓋尚未備份的自訂修改。本 ZIP 不包含 E3 前的累積檔案。先 npm.cmd install（如尚未安裝）、npm.cmd run typecheck、npm.cmd test、npm.cmd run build、node --test cloudflare/test.mjs、npm.cmd run test:signaling，再 git add / commit / push。此次不需要 Wrangler deploy。

## 已執行驗證
- Node 22.16.0：cloudflare/test.mjs + shared-room.node.mjs + short-invite.node.mjs，35 pass / 0 fail。
- 全域 tsc strict：main.ts 與 authority-worker.ts 及其遞迴匯入，通過。不是完整 tsconfig + Vitest + Vite build。
- 獨立 Node assertion：快照內容、複製隔離、公開 view 無 rage/core、回答與物理擷取；TURN 驗證、讀取副本、清除，通過。
- 尚未執行完整 Vitest/Vite、手機實機及實際 TURN 連線。

## J 實機驗收清單
1. 桌面 Chrome / Edge / Firefox；Android Chrome 與 iOS Safari，320/375/390/430/768 px portrait 與 landscape。檢查橫向溢出、safe area、文字輸入鍵盤、投票按鈕與視窗滾動。
2. 4～6 人，手機與桌面混合，Wi-Fi 與 4G/5G；各模式問答、秘密角色、送仙、怨念、淘汰、討論、投票均維持。
3. 觸控拖曳、第二指忽略、取消、切換背景、重連、旋轉；不得卡住 held、不得越權或重複確認。
4. 提供可用短期 TURN 憑證後建立新連線，在 WebRTC getStats / chrome://webrtc-internals 檢查 selected candidate pair；relay 才算實際中繼。不可輸出憑證到診斷。
5. E3 大廳房主關閉／恢復、連續選舉、舊憑證拒絕。對局內故障仍按既有流程，不宣稱無縫恢復。
6. F1b/F2 完成後才增加：每個 phase 隨機故障、投票及送仙原子性、重放命令、跨 epoch stale 封包、故障時不重新分配秘密身分、不重複選字、回復計時、低於四人規則、第二次遷移、快照過期清理、保密性。
