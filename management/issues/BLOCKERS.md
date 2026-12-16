# 阻塞與人工驗收索引

更新日期 2026-12-17。以 [開發進度](../progress/STATUS.md)、[主線依賴](../overview/DEPENDENCIES.md) 與 [UI v2 驗收](../plans/UI-V2-ACCEPTANCE.md) 為準。

| 範圍 | 狀態 | 恢復條件 |
| --- | --- | --- |
| S14 全流派擴充 | BLOCKED | [ISSUE-016](ISSUE-016-S14-PATH-DATA.md) 缺獲准使用且對應國際服版本的技能係數、命中時序和特殊機制。S15、S16、S17 依既有步驟維持未開始。 |
| 鳴金·虹正式循環 | BLOCKED | 本機 55 秒參考 DPS 與套裝排序已可用。正式逐事件校準依 [ISSUE-020](ISSUE-020-CONFIGURATION-DPS-INPUTS.md)，缺同版本技能命中與條件套裝的觸發時序、敵人狀態和循環傷害樣本。 |
| 正式 100 階規則與發布 | BLOCKED | 金色頭胸及弓射玦配對已採用。完整規則與發布仍需補現有證據未涵蓋的互斥、網格、正式 Build 與授權。見 [ISSUE-021](ISSUE-021-LEVEL-100-EQUIPMENT-RULES.md)。 |
| UI-05、06、07／十九級面板與首領 | BLOCKED | [ISSUE-022](ISSUE-022-INTERNATIONAL-SOLO19.md) 需要同一角色、版本及來源分拆，五音、75 層、穿透、無相換算及首領／循環證據。 |
| UI-04、08、10 | MANUAL_PENDING | [UI v2 驗收](../plans/UI-V2-ACCEPTANCE.md) 記錄實機中文輸入法及正式版 P0。正式角色備份跨版本抽驗見 [ISSUE-023](ISSUE-023-WORKBENCH-LEGACY-LOADOUT.md)。正式入口切換依 P0 與人工驗收結果。 |
| 官方角色實服登入及完整面板 | MANUAL_PENDING / BLOCKED | 本機書籤、JSON 匯入及已知裝備小計可驗。實服登入需本人帳號流程，完整人物面板還缺同版本基值、武庫及效果資料。見 [ISSUE-024](ISSUE-024-OFFICIAL-DASHBOARD-PANEL.md)。 |

歷史問題：[ISSUE-017](ISSUE-017-S14-SNAPSHOT-INTEGRITY.md) 的固定快照已恢復、損壞成因未知；[ISSUE-018](ISSUE-018-COMBAT-SOURCE-IO.md) 的可運作回歸已重建、完整原始案例待備份；[ISSUE-019](ISSUE-019-OPTIMIZATION-CANCEL-RACE.md) 已有真實 Worker 取消回歸、歷史偶發競態待新證據。

原索引在提交 `3988603` 中的 Git blob `a7714b403349cf4b98408b5e270a69aaaf245d5b` 含無法解碼的位元組。此頁依現行問題單重建，歷史原件保留於 Git。
