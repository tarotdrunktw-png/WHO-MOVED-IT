# Phase 22 — Player Archive
基準：Phase21-Memory-Chapters，使用者已確認 main d0cd78a92110aecdc3b47e4d9e976c3c819b41e9；原包 249/249 SHA256 驗證通過。

- 主選單新增玩家紀錄與收藏。最近 500 場正式計分多人對局，顯示場次、勝率、陣營場次、最高分、秘密任務及記憶章節收藏；八項成就依保留紀錄即時計算。
- 單機 localStorage，無帳號、雲端、外部服務或新 Cloudflare 部署。不保存聊天、其他玩家名稱或 ID、秘密感知、未驗證的完整故事。結算才保存虛構靈體姓名及本局驗證解鎖章節。
- 權威端生成獨立隨機對局識別碼，僅結算計分時傳送；備援快照保存，重複結算不重複計入。舊快照沒有識別碼時不計入收藏；可繼續原遊戲流程。離線教學與測試介面不記錄，ABORTED / EXTINCTION 不計分。
- 同一網站來源及瀏覽器設定檔共用紀錄，並非跨裝置玩家身分。500 場以外的舊紀錄淘汰，統計與成就可能變動；清除瀏覽器資料也會移除。沒有防作弊保證，不是排行榜。UI 清除須手動確認。

驗證：Recovery 89/89、Archive 4/4、Signaling 24/24、Cloudflare 15/15，既有 DOM/Web Audio stub 19 項；入口及 Worker 針對性 TypeScript 檢查通過。未安裝 Vite/Vitest，未執行完整 npm test/build、真實瀏覽器或多裝置驗收。無新依賴。
