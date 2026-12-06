# Phase 18-A–C — Spirit profile, personality, fictional case files

基準：Phase 17 `WHO-MOVED-IT-HF05F1-J-Tutorial-Integrated.zip`，已成功建置的 WHO-MOVED-IT-HF05-Final 專案。僅覆蓋本補丁內七個程式、測試、文件路徑；不變更 Cloudflare、房主選舉、勝負規則、部署 workflow 或現有詞盤。

## 已實作
- 權威端每個新對局獨立生成一個 32-bit 加密隨機種子，依種子建立同一份虛構人物檔案。12 組一致的故事、12 種人格、姓名與年齡變化；不使用真實人物。
- 普通玩家看見性別、年齡區間、年代、個性、語氣及生前線索。所有模式均呈現同一結構，無「真人操盤／系統靈體」標記。真人操盤者獲得完整虛構故事、姓名、精確年齡、年代、職業、死因、物件、關係、恐懼、喜好、執念與用詞提示。兩個操盤者扮演同一人。結算時可展開完整人物檔案。
- 資料與既有 SpiritDriver 的動作風格對應；本階段不聲稱系統已能依完整故事回答。舊語意引擎及詞盤仍保留。A–C 的人格偏好詞為扮演提示，不保證現有詞盤包含每個詞。
- 權威快照保留 profileSeed（使用既有 schema 1），新房主恢復原人物，不重抽。舊版無種子的對局恢復不新增虛構人物，以免改寫已發生的問答。後續版本應保留此版人物生成演算法與詞表順序，或明確引入 profile schema 遷移。
- 左側問答區可展開／收起靈體調查檔案；操盤者另有私密摺疊區。新手指南更新。所有文字使用 textContent，不以遠端資料注入 HTML。

## 安裝（PowerShell）
```powershell
Set-Location "$env:USERPROFILE\Documents\WHO-MOVED-IT-HF05-Final"
git status
# 確保 Phase 17 更新已提交且無未備份修改
 git pull --ff-only origin main
Expand-Archive -Path "$env:USERPROFILE\Downloads\WHO-MOVED-IT-Phase18-ABC-SpiritProfile.zip" -DestinationPath (Get-Location).Path -Force
npm.cmd run typecheck
npm.cmd run test:recovery
npm.cmd test
npm.cmd run build
# 每個命令均應成功才繼續
 git add .
 git commit -m "Phase 18 A-C fictional spirit profile and personality"
 git push origin main
```

## 驗收
- 同一房間所有玩家看見同樣的公開線索；普通玩家沒有秘密檔案；一或兩名操盤者可展開相同完整檔案；結算可查看完整檔案。
- 三種模式均有同一格式公開資訊；新局重新抽取。隨機抽取可能重複，不保證每局均不同。
- 實驗性房主接管保持原人物、原私密投票與身分。
- 用手機查看檔案，不阻擋碟盤、輸入及聊天；收起檔案後正常操作。
- 全員重新整理再建立新房間，勿混用版本。

## 測試記錄
- TypeScript strict 應用入口與 Worker 入口及遞迴依賴：通過（全域 tsc 5.8.3）。
- Node recovery assertions 17/17（原有 11、新增 6）。
- Cloudflare 與原信令回歸 39/39（15+24）。
- 本環境缺少 Vite/Vitest 相依套件，完整 npm build、Vitest、DOM 實機與瀏覽器 P2P 測試待執行。

## 限制
玩家瀏覽器權威架構無法阻止惡意房主檢查秘密狀態。靜態 JS 包也包含固定的故事／人格資料，可被閱讀並對照公開線索；種子不等於加密防作弊。這是一般遊戲 UI 的角色資料隔離，不是強安全保證。下一階段先完成分類詞盤與人格加權，再串接依事實回答、上下文記憶及自主物理選字；在這些完成前，不能把回答矛盾視為可靠的真人操盤證據。
