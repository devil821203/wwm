# ISSUE-021 國際服 100 階 PvE 開發包

目標 Build 為 **1.0.334.64785**，已核實 Build 維持 `null`。開發包透過「角色與配置 → 匯入玩家備份」選取 `data/staging/equipment-affixes/100-pve-development-v1.json`。之後可在角色與裝備編輯器選取該版本，從同一裝備庫儲存配裝。包內只有版本資料，匯入時沿用既有合併與衝突檢查。

以 `node tools/build-tier100-development.mjs --check` 核對產物。原 100.json 與正式資料保持原樣。開發標記搭配現有合成測試隔離機制。套件使用專案自建的物品、武學與事件 ID。檔內缺少真實技能係數和時間，條目可供測試搭配明示的合成公式。

## 盤點收斂

以下依 832 列原盤點的主要處理原因分組。同一證據最多審核一次，分組數量是盤點列數。

| 主要處理原因 | 來源列 | 處理方式 |
| --- | ---: | --- |
| 版本、授權及共通條件 | 7 | 版本與發布狀態分欄。已確認的規則直接沿用。 |
| 裝備身分與基礎屬性 | 56 | V4 14 筆基礎值及共用武器規則整合為 16 件定義。外部 42 件保留對照，授權未核即維持候選。 |
| 普通詞綴的數值及部位 | 436 | 固定 36、普通 52、外部索引 348。相同名字及同系數字共用資料，紫金共用數值，部位限制單獨保留。 |
| 普通定音部位與事件 | 88 | 共用詞與池邊界 28、武學定音 60。用專案 ID 對應事件類型，部位待核的項目仍屬開發候選。 |
| 套裝靜態門檻及執行機制 | 59 | 31 組兩件套按版及組別合成，條件式四件套依是否具足夠證據各自追蹤。 |
| 止戈、舊來源匿名位置及共通 PvP 機制 | 186 | 94 個效果、88 個舊來源配對候選、4 筆共通事項，維持 PvP 獨立驗收。 |

來源取捨：玉斗二件套採 V4 畫面同組的 99 級與外功 +91。舊實裝和先前審核中的 97 級屬另一筆觀察，保留在原檔。劍武學增傷採 7.4% 的使用者確認上限，舊實裝 7.0% 保留為目前值。外部承音的 3.384 與全武學上限 3.8% 分別屬推估與上限。兩者都不變更玩家觀察值。紫腕甲外防 23、全奇術上限 11.4%／下限 6.8% 以 V4 確認或預估狀態沿用。正式公開包須完成來源查核。

## 配裝與效果邊界

- 固定與普通調律從同階數值組取值。已確認承音優先，適用普通詞缺值時用 0.94 推估，未知精度不取整。普通定音及全奇術候選不套用普通承音估算。
- 已知手填數字可進開發版計算。缺少的下限、步進及互斥規則仍阻擋「已驗證合法」標記與工坊自動生成。計算實際依賴的未知值維持未知。
- 弓箭及射玦只在同套配對時合成靜態效果。套裝門檻欄位留存未知，飲羽保留 98 級。既有內含裝備的面板避免重複加成。
- 鳴金·虹先使用無名劍／槍的武學技、蓄力、特殊技事件。60 條均有本地武學、事件及效果類型；其他流派的正式技能、治療與護盾事件執行尚需資料或引擎配合。未匹配事件不加成；已裝配但無法判斷是否匹配時，只阻擋涉及該武學的傷害。
- 急風驟的空中重擊 10% 有開發倍率與事件守門，維持預估標記。擊倒與正式乘區獨立待核。玉斗需要目標和自身真氣比例及失衡判定，飛隼需要命中分支與刷新資料。其餘四件套依原逐條盤點追蹤。未達四件或防禦類效果不阻擋外向氣血 DPS。
- 止戈沿用 94 個 ID、紫金分列及 PvP 去重。混合品質優先未知，舊 96 組差額保留。

## 發布及最小補件

**PvE 正式發布**：補同 Build 的證據鏈及用途所需的角色攻擊面板換算、無名劍／槍命中係數和事件時序。若要正式驗收已裝配的四件套，再補該套的乘區與觸發邊界。若要開放自動生成，再補完整詞庫資格、下限、互斥及步進。既有截圖和使用者確認數值直接引用。

**PvP 正式發布**：補混合品質同效果的優先順序、仍需執行的事件證據，以及舊 96 組名冊或兩筆差額索引（僅在要求承接舊名冊時）。這些需求獨立於 PvE。

## 本輪檔案

- `data/staging/equipment-affixes/100-pve-development-v1.json`
- `tools/build-tier100-development.mjs`
- `apps/web/src/equipment/EquipmentWorkspace.tsx`
- `apps/web/src/equipment/tier100-development.test.ts`
- `packages/game-data/src/schemas.ts`
- `packages/game-data/src/equipment-rules.ts`
- `packages/stat-engine/src/aggregate.ts`
- `packages/stat-engine/src/damage.ts`
- `packages/stat-engine/src/engine.test.ts`
- `packages/combat-engine/src/simulation.ts`
- `packages/combat-engine/src/simulation.test.ts`
- `tests/e2e/equipment-editor.spec.ts`
- `management/data-sources/ISSUE-021-PVE-DEVELOPMENT.md`
- `management/data-sources/UPDATE-LOG.md`
- `management/issues/ISSUE-021-LEVEL-100-EQUIPMENT-RULES.md`
- `management/overview/DEVELOPMENT-OVERVIEW.md`
- `management/plans/STEP-PLAN.md`
- `management/progress/CHANGELOG.md`
- `management/progress/STATUS.md`
- `management/tests/TEST-RUNS.md`
- `management/tests/logs/tier100-pve-2026-12-09/lint.log`
- `management/tests/logs/tier100-pve-2026-12-09/build.log`
- `management/tests/logs/tier100-pve-2026-12-09/test-first.log`
- `management/tests/logs/tier100-pve-2026-12-09/test.log`
- `management/tests/logs/tier100-pve-2026-12-09/e2e.log`
