# 鳴金·虹獨立測試模板

從專案根目錄執行，兩個指令可以各自執行。

```powershell
node --preserve-symlinks-main tools/check-splendor-template.mjs data/staging/splendor-templates/external.json
node --preserve-symlinks-main tools/check-splendor-template.mjs data/staging/splendor-templates/player.json
node --preserve-symlinks --preserve-symlinks-main --test tools/check-splendor-template.test.mjs
```

## 外部資訊

`external.json` 固定來源提交與 55 秒快照的基準。檢查 39 個循環項目可引用 35 筆技能中的對應資料、各項次數與係數可讀，並以來源基準總傷除以時間，得到參考 DPS。結果標示「包含預估資料」。要從頭重算並驗證國際服模型，還需原來源完整基準面板與裝備／心法突破／套裝條件、來源適用伺服器與 build、敵人資料、完整公式和逐動作施放／命中／增益時序。來源授權與正式發布審核仍待確認。

## 玩家實測

`player.json` 使用 2026-11-28 玩家面板備份的 34 個欄位。複製模板到同一目錄即可保留相對來源路徑。填寫 `context` 的實際遊戲 build、伺服器、敵人與等級、裝備與套裝、心法與突破、增益與測試條件。核對面板截圖與傷害紀錄為同一配置後，才把 `sameConfigurationConfirmed` 設為 true。

- `singleSkill` 填武學技能、變體（例如蓄力階段）、證據位置，以及每次完整施放的總傷。固定敵人與條件，保留每次命中結果，包括零。單技能輸出平均傷害。
- `rotation` 填實際操作順序和錄影／日誌位置，從同一種起始狀態記錄多輪完整 60 秒，每輪總傷各填一筆。輸出實測平均總傷及其除以 60 所得的 DPS。建議按需求規格採集三組可重現的測試。
- 要用同一機體做公式校準，另補完整面板（會意總值與實算、直接會心／會意、無相穿透、各傷害加成），確認面板是否已含裝備、心法及暫時增益，並保存各段命中時間與普通／會心／會意結果。

目前玩家樣本為空，兩項均回傳 UNKNOWN 與缺項。兩份模板仍是本地測試資料，Web 匯入及正式資料發布沿用既有流程。
