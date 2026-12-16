# 資料更新執行紀錄

尚未執行來源更新；沒有已驗證的資料快照。

2026-11-18：依授權取得 where-datas-mine 單一武學檔的固定 commit 人工審核快照；Git blob 驗證、SHA-256 及結構摘要見 S14-MARTIAL-ARTS-REVIEW.md。遊戲資料權利／國際服版本未確認，無正式更新、差異發布或覆蓋。

2026-11-18：使用者確認候選快照為國際版並指示使用；已記錄 USER_CONFIRMED 地區證據，生成22項 staging 待審核清單並重驗來源 hash。具體版本與資料權利未核實；首次快照無前版，尚未發布或覆蓋正式資料。

2026-11-18：採用使用者提供的暫定國際服 1.0.334.64785 與人物上限18，更新 staging；已記錄假設來源，未推定所有可用等級，未發布正式資料。

2026-11-18：更正使用者資料：18為單人世界等級，角色等級100；staging 已分欄保存，先前18角色上限的解讀不再適用，官方上限未確認。

更正：使用者提供的是角色等級100，非明示最高上限；staging 已撤回 levelCap=100，保持未知並另存 characterLevel=100。

2026-11-18：使用者確認版本 1.0.334.64785 角色等級上限100；已記錄在 staging，單人世界等級18獨立保存，不推定完整可用等級清單。

## 2026-11-27 外部分類候選整理（未發布）

基於 b021a2cac8c1a723e0c2b5c06b8ca29197415010 單獨取得裝備／心法檔並記錄 SHA-256 及 Git blob；與社群計算器 commit 7fdf5fe9cc1f35352e5dec89ab07fe3aed202a2f 分別標識，整理至 data/staging/external-comparison-2026-11-27。來源版本 1.0.334.64785 為使用者指定，非來源自行證實；授權待核。這是候選整理，沒有可審核的完整版本差異與發布決策，U01–U10 未執行，未覆蓋或發布正式資料。

## 2026-11-28 鳴金虹技能循環候選（未發布）

從先前取得的 AruSeito 固定 commit 7fdf5fe9cc1f35352e5dec89ab07fe3aed202a2f 整理 55 秒循環及 35 筆技能，候選存於 data/staging/external-comparison-2026-11-27/splendor-rotation.json；39 動作引用完整。地區、遊戲 build 和資料權利仍待核，使用者指定版本分開記錄；逐動作時序缺失，不作正式資料發布。

2026-11-30：既有社群候選快照的固定提交、筆數及基準總傷檢查通過。遠端讀取遇快取缺失，本輪使用本機快照，未發布來源資料。
## 2026-12-01 100 階滿值玩家截圖

使用者提供兩張截圖並確認所示為滿值。目視轉寫 9 條，合併同值同名後為 8 個詞條，保存於 `data/staging/level-100-affix-maxima-2026-12-01.json`，保留每筆截圖順序及列號。JSON、逐列內容與格式檢查通過，資料待審核。
2026-12-01 補記：依使用者確認的等值及部位規則，新增 `data/staging/equipment-affixes/100.json`。八部位清單保留 96 階及 100 階既有截圖觀察的限制，待同階覆蓋確認。

## 2026-12-09 ISSUE-021 v4 資料包

使用者提供本機 README、6 份 JSON 及 128 張 WebP。保留原有輸入目錄，於 100-v4-review.json 記錄 135 檔 SHA-256。dev 原始 100.json 的 Git blob 仍為 ce244557e140bf4ecb91ef468e8997c9969da57d；來源標注的目標 build 與可核實的 build 分開保存。由原圖轉寫普通武學定音與止戈詞庫到 100-attunements-v4.json，仍為審核資料。

2026-12-09 ISSUE-021 第二階段：新增 100-pve-development-v1.json 可選匯入資料。以 V4 用戶截圖及確認規則為來源，目標 Build 1.0.334.64785，verifiedBuild=null，正式資料及 100.json 保留原樣。外部候選授權待核，沒有納入開發包或正式發布。

2026-12-09 裝備與面板階段：100-equipment-panel-development-v2.json 採獨立 ID。沿用 V4 的來源與已確認規則，擴充已收錄的武器類型與詞綴角色。未核實的完整合法性、角色換算和正式公開資料維持待審核。100.json 與舊開發包內容原樣保留。

## 2026-12-10 國際服單人十九級增量

國際服單人十九級增量與待驗證項目見 [ISSUE-022](../issues/ISSUE-022-INTERNATIONAL-SOLO19.md)。 快照與預估模型獨立，正式資料及既有傷害模型未覆蓋。

本機證據 `user-solo19-transcription` 於 2026-12-10 核對，為使用者截圖轉錄與操作回報，適用國際服單人世界 19 級、角色上限 100，具體 Build 未確認，公開授權待核。快照位於 `data/raw/user-game-reports/2026-12-10-solo19/evidence.json`，SHA-256 `7da503d5af7d3f7f86bcb98597797dc89521715bbcf1787552f3519c3088fac9`，供本機觀測與預估模型驗收。

## 2026-12-14 UI-00 來源盤點

`data/staging/equipment-affixes/100.json` 仍是待審核的部分上限與部位觀察，缺少適用 build、階段及完整詞池。`comparison-2026-11-27/player-panel-2026-11-28-import.json` 仍為實測觀察，未作裸裝基礎。交接包提到的 `100-equipment-panel-development-v2.json` 不在本機工作樹或需求包。此次沒有發布版本化資料。


UI-09：原 100.json 供唯讀待審核頁顯示；資料檔、來源與發布狀態保持原值。


工作台匯入版本可宣告裝備階級、位置詞池及面板群組；角色穿戴門檻與裝備階級分開。附錄需求包的 generation-preset.json 原樣複製為產品預設。原始遊戲快照、100.json、實測面板與來源登記未修改。


## 2026-12-16　工作台本機候選投影，未發布

已讀 sources.json 及 UPDATE-POLICY.md。檢查本機既有快照，與追蹤基線 b4c587c 的 data/ 和 equiement-recognition.md 無差異。未連網擷取、未新增授權、未改 100.json，未取得建議路徑 100-equipment-panel-development-v2.json 或 character-panel.ts。投影程式在 apps/web/src/loadout/review-100.ts。雜湊以本機 CRLF 快照計算，回歸檢查同一換行格式。

|來源|SHA-256|範圍|
|---|---|---|
|data/staging/external-comparison-2026-11-27/equipment.json|93d5a3211145566ae4371ca14fc37ea30fda2ba3ab49073284c0f7b90475cea2|國際服候選 121–126 六個金色部位，初始、調律、定音。社群指定武學技能 7% 映射至頭胸定音為預估|
|data/staging/equipment-affixes/100.json|03302ec935b0563c38193107118d799d8858662d98ca026274957870b5aeba1d|頭胸上限與可見部位取交集。百分數轉為比例，未移植 96 階數字|
|equiement-recognition.md|571f6760ee09cbb889f72dd089a87613c7089e93888bf4e588041f4d531528d3|000939 頭盔氣血 6879、防禦 25 跨品質參照為預估。000955、000957 飲羽僅 96 階配對觀察|

差異為新增程式內候選映射，原始來源不變。未標已審核。100 階衣服兩項基礎未知，不取 96 階值。來源授權與適用 build 見 ISSUE-021。面板另核對 comparison-2026-11-27/player-panel-2026-11-28.md 和對應 34 欄 JSON，未當作裸裝。panel-reference.json 的參數只來自交接包 TESTS.md P01–04，與 11 月紀錄隔離。
