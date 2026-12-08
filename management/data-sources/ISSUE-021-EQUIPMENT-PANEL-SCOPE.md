# ISSUE-021 裝備與人物面板範圍

原盤點 832 列依這階段的實際依賴收斂如下。重疊的候選索引與已確認原圖以同一組證據驗收。這是功能驗收，正式公開資料沿用 ISSUE-021 的獨立狀態。

| 原盤點覆蓋 | 列數 | 本階段分類與處理 |
| --- | ---: | --- |
| 共通版本、來源、階段及承音 | 7 | Build 確證與授權主要影響正式公開發布。已知裝備可在明示版本中試用。階段、步進與完整互斥組合影響完整合法性驗證。沿用明確承音實值或適用普通詞 0.94 預估。 |
| V4 14 筆基礎值與舊 42 件 | 56 | 部位、武器類型、品質與內部 ID 由專案對應。現有紫金基礎值與武器共用規則直接沿用。藍裝及未覆蓋的品質留待同階證據。 |
| 固定／普通／舊候選與定音 | 524 | 固定 36、普通 52、舊候選 348、共用及池邊界 28、普通武學 60。重疊數字沿用，部位資格、互斥、未知級別與未見詞條才影響完整生成或合法驗證。武學定音需可選與可看，技能係數與戰鬥 ID 暫緩。 |
| 主要套裝與弓箭套裝 | 59 | 兩件靜態值由屬性合成處理，缺生效門檻只影響該套完整驗證。動態四件套進入效果顯示，正式事件僅影響後續戰鬥。 |
| 止戈與舊候選 | 186 | 94 已知效果可見，按 PvP、品質及效果 ID 區分。舊 88 個候選位置與 4 筆共通缺口仍保留。舊 96 組與混合品質事件不阻塞裝備／面板。 |

## 真正需要補充的最小資料

1. **完整生成與合法性**：每種武器和缺項部位的普通調律／正常定音可選池，以及目前缺少的跨詞互斥、階段和精度規則。若仍有螢幕未覆蓋的止戈部位，僅補該部分。已確認的固定詞、第二至第五條不重複、同系滿值與既有 94 條沿用。未知下限或步進只影響完整驗證。
2. **人物面板數值**：100 級人物純基礎面板或同條件來源、五維衍生與百分率實算換算、武器在主副位置對基本攻擊的取值規則。已知裝備值仍可列出來源。需要計算心法、天賦或其他來源時，才補相應效果或提供已含該來源的面板。
3. **靜態套裝完整性**：只補缺少的套裝生效門檻或套裝作用欄位，例如驚弦、追影的生效等級。弓箭配對、飲羽 98 級及已有套裝數字可直接引用。

隨階級等級變化的實值、合法詞庫或換算需有相應版本證據。條件戰鬥、原始技能 ID、舊 96 組名冊與公開發布授權分開追蹤。

## 功能分類與驗收邊界

- **生成**：可用 V4 紫金與專案收錄的武器，以角色位置候選池及已知滿值生成。缺證據的品質、部位資格與數值維持候選或未知。
- **合法性**：驗證詞綴位置、第二到第五條重複、已知界限與已登錄互斥。未收錄的互斥及步進影響完整驗證，可保存已知數值。
- **數值計算**：已備妥基礎面板輸入與裝備合成。缺乏同條件基值或五維公式時，相關總值維持未知。開發版雙武器基本攻擊暫採加總，列為預估。
- **數值顯示**：已收錄屬性即使缺資料亦有未知狀態。介面整合項目歸專案處理。
- **後續戰鬥**：技能係數、冷卻、循環與條件式事件延後。止戈先保留選擇、適用性及說明。
- **正式公開發布**：來源授權及正式 Build 核實由 ISSUE-021 管理。
- **內部映射**：專案 ID 用於武器類型、裝備位置、詞條與效應。主副位置只保存在配置，持有及生成由同一裝備庫的來源分類管理。

開發測試使用 `data/staging/equipment-affixes/100-equipment-panel-development-v2.json`，透過「角色與配置 → 匯入玩家備份」載入。有已存配置時，編輯畫面會比較草稿與已儲存版本。舊版資料包、原 100.json 與玩家備份仍可使用。

## 本輪檔案路徑

- `apps/web/src/equipment/EquipmentCards.tsx`
- `apps/web/src/equipment/EquipmentWorkspace.tsx`
- `apps/web/src/equipment/tier100-development.test.ts`
- `apps/web/src/equipment/tier100-review.ts`
- `apps/web/src/player/CharacterPanel.tsx`
- `apps/web/src/player/CharacterWorkspace.test.tsx`
- `apps/web/src/player/CharacterWorkspace.tsx`
- `apps/web/src/player/database.ts`
- `data/staging/equipment-affixes/100-equipment-panel-development-v2.json`
- `packages/game-data/src/equipment-context.ts`
- `packages/game-data/src/equipment-rules.ts`
- `packages/game-data/src/player-entities.ts`
- `packages/game-data/src/schemas.ts`
- `packages/game-data/src/weapon-types.json`
- `packages/stat-engine/src/aggregate.ts`
- `packages/stat-engine/src/character-panel.ts`
- `packages/stat-engine/src/index.ts`
- `tests/e2e/equipment-editor.spec.ts`
- `tools/build-tier100-development.mjs`
- `management/data-sources/ISSUE-021-EQUIPMENT-PANEL-SCOPE.md`
- `management/data-sources/UPDATE-LOG.md`
- `management/issues/ISSUE-021-LEVEL-100-EQUIPMENT-RULES.md`
- `management/overview/DEVELOPMENT-OVERVIEW.md`
- `management/plans/STEP-PLAN.md`
- `management/progress/CHANGELOG.md`
- `management/progress/STATUS.md`
- `management/tests/TEST-RUNS.md`
- `management/tests/logs/equipment-panel-2026-12-09/build-first.log`
- `management/tests/logs/equipment-panel-2026-12-09/build.log`
- `management/tests/logs/equipment-panel-2026-12-09/e2e-first.log`
- `management/tests/logs/equipment-panel-2026-12-09/e2e.log`
- `management/tests/logs/equipment-panel-2026-12-09/lint-first.log`
- `management/tests/logs/equipment-panel-2026-12-09/lint.log`
- `management/tests/logs/equipment-panel-2026-12-09/test.log`
