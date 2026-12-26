# 神聖花園・爆爆獸生成點核對（2026-12-26）
玩家實測：戰利品優先選爆爆獸尾巴、殘破面具、嫩芽外殼、劇毒種子；在花園地圖左下沒有找到爆爆獸，懷疑混入迷霧。

## 來源與結果
- [mo.co DB API 區域資料](https://mocodb-api.titan.tf/api/entities/area/sanctum-gardens-campaign-1)，gameVersion 14.4.0；[上游原始碼](https://github.com/jiaweing/megacharged)。
- [保留本次 API 點位與生成欄位](garden-boomer.json)，逐點換算原生地圖座標 x=167+2*xAPI、y=767-2*yAPI。
- 30 個 Boomer 點位與 hunt.js 全數吻合（含伏擊旗標）；全部 openarea，不屬於迷霧。

| 配置群組 | 設定點數 | SpawnChancePercent | NPCCountPercent | MinimumBlockedSeconds | NPCSpawnFrequencySec |
|---|---:|---:|---:|---:|---:|
| c01_m05_openarea_strong_Boomer | 13 | 100 | 5 | 30 | 15 |
| c01_m05_openarea_ambush_strong_Boomer | 17 | 10 | 10 | 60 | 15 |

迷霧另外有 c01_m05_encounters_ambush_strong_Boomer（11 筆配置），研究總表有區域層級紀錄，尚未定位到實際迷霧場次／座標；不可當成額外 11 個野外點。上述欄位為配置值，不是實際同時出現數量、逐次經過機率、保證刷新秒數或實測伺服器上限。玩家可能碰到未刷出、已被擊殺或正處於阻擋條件；普通生成點仍不能保證有怪。

## 網站修正 v0.8.8
- 獨立「伏擊」勾選（預設開啟，保持舊版點位完整），僅對野外有效。關掉後花園爆爆獸由 30 點降為 13 點；迷霧仍為獨立選項。
- 修正單一怪物詳情原本 fallback 到完整資料、可能穿透當前來源篩選的問題。被排除的怪物可看資訊，但不顯示座標。
- 戰利品優先用同掉落物同色；地圖以有限數量、避讓的戰利品徽章輔助辨識，未顯示徽章的點不刪除。可切回純色點。圖示沿用既有共享 WebP 圖片快取；無即時怪物位置。
- 測試：`node research/garden-boomer-audit.cjs`、`node plan-smoke.cjs`（包含四種戰利品畫面、切換伏擊/迷霧、徽章避讓、切換純色點、既有路線及任務）；`node sw-smoke.cjs`。

## v0.8.9 實測與廢墟對照

玩家確認花園左下有爆爆獸從地圖外跳進來，往返只看到一兩隻。體感青翠廢墟左下較好刷。未記錄跑圖時間、擊殺數與任務狀態，無法比較每分鐘產量。

[廢墟 API](https://mocodb-api.titan.tf/api/entities/area/overgrown-ruins-campaign-1) 的 [37 點快照](ruins-boomer.json) 與原生座標逐筆相符，換算為 [641+2x,1047-2y]。以下欄位沿用前表順序。

| 廢墟配置 | 點數 | SpawnChancePercent | NPCCountPercent | MinimumBlockedSeconds | NPCSpawnFrequencySec |
|---|---:|---:|---:|---:|---:|
| 一般（散布全區） | 8 | 100 | 60 | 30 | 10 |
| 一般 Quest_Spiritmask（集中左下） | 16 | 100 | 20 | 10 | 10 |
| 伏擊 Quest_Spiritmask（集中左下） | 13 | 5 | 20 | 10 | 10 |

任務名稱是否代表啟用條件仍未知。NPCCountPercent 的分母、上限與判定順序不明。不可將點數乘上欄位百分比推算可見隻數。廢墟左下較短的最低阻擋時間與玩家觀察相容，因果待驗證。建議固定相同時長，分別記錄各區一般及跳入數、任務狀態、其他玩家是否清場。
