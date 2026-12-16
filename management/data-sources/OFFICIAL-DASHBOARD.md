# 國際服官方角色控制台資料匯入

查核日期 2026-12-16。對照 [官方角色頁](https://www.wherewindsmeetgame.com/m/2025h5sjgj/en/)、[官方角色頁公開請求模組](https://www.wherewindsmeetgame.com/m/zt/20251121182818/js/index-d8ad1edd.js) 與 [Where Builds Meet 固定提交](https://github.com/greydust/where-builds-meet/tree/da834d559da773ae8112a1978e5b7216a27dceb6)。查核只讀公開檔案並發出無帳號、無 UID、無 Cookie、無 Token 的官方 GET。

## API 與授權

- 官方角色頁使用 `GET https://s2.easebar.com/78ae9d90792a3e9b/role/roleInfo`。其前端包裝器接受 query params，但實際角色頁呼叫傳入 `null`，無查詢參數與 body。前端以 `access_token` 標頭帶入登入工作階段。
- 官方頁實測 HTTP 200。角色端點未登入時實測 HTTP 200，JSON 為 `{"status":false,"success":false,"code":-1,"msg":"未登录","data":null}`。官方前端以 JSON `code === 200` 判斷成功，成功後使用 `data` 並寫入原頁面的 `getAreaServer` 快取。角色成功回應的欄位來自公開前端與參考程式，尚無實際登入帳號實測。 [未登入回應快照](../../data/raw/official-global-dashboard/2026-12-16/role-info-unauthenticated.json)
- 來源為官方角色頁的無憑證 OPTIONS 實測 HTTP 200，允許官方網站來源、`GET`、`access_token` 標頭及憑證。模擬器的網域無需跨來源呼叫角色端點。
- 目前官方路徑依登入角色取資料，未確認官方 UID 查詢能力。Where Builds Meet 的 UID 查詢使用獨立的 CloudFront 網域及 `GET /v1/loadouts/{uid}`，目前程式對 401 會進行角色驗證，使用 `X-WBM-Verification`。此第三方功能沒有接入本專案。 [UID 客戶端原始碼](https://github.com/greydust/where-builds-meet/blob/da834d559da773ae8112a1978e5b7216a27dceb6/src/application/uidLoadout.ts)
- 本機書籤限官方角色頁來源及路徑。先取原頁面快取，必要時使用同一瀏覽器登入工作階段呼叫官方端點。資料僅送回目前瀏覽器的剪貼簿或手動複製視窗。模擬器接受白名單角色資料，不要求帳密、Cookie 或 Token。

## 已確認欄位與匯入規則

| 資料 | 已知欄位 | 匯入行為 |
| --- | --- | --- |
| 角色 | `roleName`、`level`，官方頁也可讀取角色 ID | 保存名稱及已回報等級，省略角色 ID。 |
| 裝備 | `wearEquips[slot]`、`wearEquipsDetailed[slot].exVo`、`baseAttrs`、`baseAffixes`、`suffix` | 保存官方道具 ID、原始詞條 ID、位置及數值。主副手 1／2，頭／胸／腿／腕 3／4／5／8，環／佩 10／11，射玦／弓 9／21。共用套裝資料使用已對照代碼，未明代碼保留。 |
| 武學 | `kongfuMain`、`kongfuSub`、`kongMainLevel`、`kongSubLevel` | 保留官方 ID 及可識別名稱、等級。 |
| 心法 | `passiveSlots`、`xinfaInfo[id].rank` | 保留順序、空槽與已回報階級。階級未回報時顯示未知。 |
| 奇術及養成 | `battleQs`、`battleQsLevel[id]`、`xiuWeiKungFu` | 匯入奇術 ID、可見等級及武學修為。 |
| 武庫、完整面板、技能效果 | 尚無已核實欄位或同版本公式 | 顯示已知裝備屬性小計。完整人物面板與 DPS 依後續欄位及版本資料解鎖。 |

兼容 `wwm-dashboard` v1、v2 及裸官方 response；錯誤回應、空裝或錯誤來源不得寫入。真實資料與裝備生成的版本分離。匯入透過既有備份合併交易儲存角色、裝備與配置，保留來源及數值。官網授權不延伸至批次擷取或他人資料。

## 本機快照與百階參考值

固定提交下人工讀取 `src/officialGearImport.ts`、書籤、UID 模組、匯入契約、`data/official` 對照、`data/gear.json`、`data/stat.json`、`data/attunement.json` 及兩份研究文件。原始檔案保存於本機忽略路徑 `.tools/official-research`，雜湊隨正規化資料保存。官方請求模組的 SHA-256 是 `65c58f8d46a96bd453f5b5420152398485d022ea9be1fd68f24b90851a92816b`。

未登入的官方回應快照以 UTF-8、LF 保存，SHA-256 為 `49488de4266c720f4b32d46ae6e38e955360083c00f35698cd9530dc5aa1ea8b`。官方實際道具 ID 隨匯入裝備保留，對照定義使用明確或由固定屬性確認的部位、階級與品質。缺少對照的 ID 保留在裝備來源資訊。

正規化結果位於 `data/staging/equipment-affixes/global-dashboard-reference.json`。官網 payload 中的裝備實值優先。只有唯一固定基礎屬性簽章可推定裝備階級與品質。用於核對的社群百階資料包含金色武器 75–175、金色衣服 13,758 氣血／25 外功防禦、紫色頭盔 6,192／23、外功詞條參考滿值 90.6、外功穿透定音 12.8、護甲定音傷害 7%。跨資料來源、角色 Build 和調律階段的適用性仍可能不同，參考上限及無官方實值時的參考基礎值標示預估，未回寫生成器或發布正式資料。

參考專案標記 GPL-3.0，隨正規化對照資料保留其授權文本與固定來源。專案授權與遊戲資料本身的權利分別記錄，後者未核。匯入程式為本專案實作。 [參考專案授權](https://github.com/greydust/where-builds-meet/blob/da834d559da773ae8112a1978e5b7216a27dceb6/LICENSE)
