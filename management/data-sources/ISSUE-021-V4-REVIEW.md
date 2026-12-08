# ISSUE-021 v4 國際服 100 階裝備整合

2026-12-09。本機輸入為使用者提供的 `wwm-100-codex-review-v4/`。原 README、六份 JSON、128 張原圖均納入 SHA-256 清單。dev 的 `data/staging/equipment-affixes/100.json` Git blob 為 `ce244557e140bf4ecb91ef468e8997c9969da57d`，與資料包基準一致。

## 差異與採用範圍

| 項目 | v4 整合結果 |
| --- | --- |
| 滿值與範圍 | 保留舊來源，另收 v4 的範圍、候選與部位限制。全奇術增傷保留觀察 10.6%、預估下限 6.8% 和預估上限 11.4%。普通精準上限 9.4% 與時雨兩件套 9.3% 分開。 |
| 品質與基礎屬性 | 接入七類裝備各兩種品質。武器採使用者確認的共用規則。紫腕甲外防 23 以使用者確認為來源。無對應值時維持未知。 |
| 普通定音 | 60 條武學、技能類別、上下限和原圖。未能對應正式技能 ID 或確定部位適用性時保留未知或待審核。 |
| 止戈定音 | 94 條共七類詞庫，包含武器共用池、環、佩及四個防具部位。保存紫／金條件摘要、原圖及共用效果 ID。萬軍破保留真氣傷害與定身／耐力欄位。PvP 篩選同 ID 去重，混合品質保持未定。 |
| 套裝 | V4 武器飾品與防具分開。弓箭與射玦須各一件且同套才計算一次同版本已驗證兩件效果。其基礎值、登錄詞綴、承音與調律不參與人物合成。 |
| 相容性 | 選用欄位保留舊匯入及資料庫記錄。無類別的舊版套裝沿用歷史計數。有類別的版本化套裝才啟用主要裝備分組。 |
| 未完成的版本驗證 | 原圖無足夠證據證實每筆資料所屬 build、完整普通定音部位池、完整調律步進及斷獄尾端技能。條件式四件套與逐條 PvP 事件仍待版本化規則。 |

## 變更路徑

- 審核資料
  - `data/staging/equipment-affixes/100-v4-review.json`
  - `data/staging/equipment-affixes/100-attunements-v4.json`
- Web
  - `apps/web/src/equipment/EquipmentCards.tsx`
  - `apps/web/src/equipment/EquipmentWorkspace.tsx`
  - `apps/web/src/equipment/editor-model.ts`
  - `apps/web/src/equipment/tier100-review.ts`
  - `apps/web/src/equipment/tier100-review.test.ts`
  - `apps/web/src/player/database.ts`
- 套件與測試
  - `packages/game-data/src/equipment-context.ts`
  - `packages/game-data/src/equipment-rules.ts`
  - `packages/game-data/src/index.ts`
  - `packages/game-data/src/schemas.ts`
  - `packages/stat-engine/src/aggregate.ts`
  - `packages/stat-engine/src/sets.test.ts`
  - `packages/combat-engine/src/simulation.ts`
  - `packages/combat-engine/src/simulation.test.ts`
  - `packages/optimizer/src/index.ts`
  - `tests/e2e/equipment-editor.spec.ts`
- 管理
  - `management/overview/DEVELOPMENT-OVERVIEW.md`
  - `management/plans/STEP-PLAN.md`
  - `management/progress/STATUS.md`
  - `management/progress/CHANGELOG.md`
  - `management/issues/ISSUE-021-LEVEL-100-EQUIPMENT-RULES.md`
  - `management/data-sources/UPDATE-LOG.md`
  - `management/data-sources/ISSUE-021-V4-REVIEW.md`
  - `management/tests/TEST-RUNS.md`
  - `management/tests/logs/tier100-v4-2026-12-09/build.log`
  - `management/tests/logs/tier100-v4-2026-12-09/lint.log`
  - `management/tests/logs/tier100-v4-2026-12-09/unit-first.log`
  - `management/tests/logs/tier100-v4-2026-12-09/unit-second.log`
  - `management/tests/logs/tier100-v4-2026-12-09/unit-third.log`
  - `management/tests/logs/tier100-v4-2026-12-09/unit.log`
  - `management/tests/logs/tier100-v4-2026-12-09/e2e.log`
