# 碟仙：誰在動？ / WHO MOVED IT?

四至六人多人網頁恐怖推理遊戲。此版本為 Phase 00–17 Hotfix 04 的整合原始碼快照，無須逐次安裝歷史補丁。

## 執行（Node.js 22 或以上）

```sh
npm install
npm run typecheck
npm test
npm run test:signaling
npm run build
npm start
```

開啟 `http://127.0.0.1:8787`。Windows PowerShell 如限制 npm.ps1，可用 `npm.cmd` 代替 `npm`。`npm run dev` 僅供前端開發；多人房間請使用 `npm start`（同源信令服務）。

## GitHub

將此資料夾內的所有內容（含 `.github`、`.gitignore`）提交到新 repository 的根目錄。GitHub Actions 會執行型別檢查、測試及建置，成功時附上 `web-build` artifact。初次 `npm install` 產生的 `package-lock.json` 建議一併提交，後續可將 CI 改用 `npm ci`。

**目前不是可單靠 GitHub Pages 運行的多人遊戲。** 現有客戶端依賴同源 `/__wmi/rooms` 信令 API，GitHub Pages 不提供 Node.js 執行環境。可將整個專案部署至支援 Node.js 的服務，或先本機執行。若要讓每個開房者的手機或電腦運算且不依賴私人主機，仍需部署獨立信令服務、修改 API 位址及進行跨平台驗證。

## 已整合功能

- 公開／私人房間、四至六人準備及開局、秘密操盤者。
- 即時碟子移動、1.5 秒選字、12 組動態詞庫、自主靈體回答。
- 六分鐘討論、公審、離席懲罰及訪客重連。
- WebRTC 即時座標通道、訪客插值與效能診斷。

## 已知限制

- 房主瀏覽器仍負責遊戲運算；背景節流會影響所有訪客。HF05 尚未實作。
- 房主轉移（14-HF01C）與語音（Phase 12）未實作；手機版尚未完成驗證。
- 現行信令服務為記憶體內房間資料，重啟服務會失去房間；未完成正式公開部署的安全審查。
- 跨網路 WebRTC 連線不保證成功，正式部署需評估 HTTPS、STUN/TURN。
- 此快照已通過 24 項 Node 信令測試與網頁入口獨立 TypeScript 檢查；完整 Vitest、Vite 建置及多人測試尚未在整合環境驗證。

## 目錄

`apps/web` 網頁、`packages` 遊戲模組、`scripts` 信令及靜態服務、`tests` 測試、`docs` 歷史設計與更新紀錄。歷史文件可能描述已被後續版本取代的行為，請以現行程式及本 README 為準。
