# 五大支柱研究交接

**[主線交接 · v0.21.0](mainline-handoff.md)**　11 區任務索引、玩家校正的入口與解鎖條件、錄影查證與網站維護。新對話處理主線時先讀這份。

v0.21.0 [青翠廢墟三輪面具](https://rayray951210-a11y.github.io/moco-campaign-map/?story=1&area=ruins) 分段顯示 5、7、10。點路線可移動播放進度，點迷霧空白處、入口或編號可查資訊。跨區播放保留視角。

v0.20.1 [青翠廢墟 13 號](https://rayray951210-a11y.github.io/moco-campaign-map/?story=1&area=ruins&no=13) 開霧後從樞紐接往 14 號。8、10、13、15 號都已移除多餘的折返。三隻巨型爆爆獸仍是電池任務目標。

v0.20.0 [青翠廢墟](https://rayray951210-a11y.github.io/moco-campaign-map/?story=1&area=ruins) 依解鎖順序分組，主線 1–15，支線 16–21。進度頁頂端可改名、移動或刪除存檔。舊連結保留原地點，以下歷史紀錄沿用原始編號。

v0.19.1 [精靈洞穴路線](https://rayray951210-a11y.github.io/moco-campaign-map/?story=1&area=cave) 可看整區路線、各段順序與剩餘體力。選路段只換高亮，按「定位」才對準該路段。點迷霧只在圖上顯示小卡，黃條是入口，青色菱形是推估樞紐。

v0.17.0 [主線攻略](https://rayray951210-a11y.github.io/moco-campaign-map/?story=1&area=tunnels&fog=9) 顯示解鎖順序與每片體力。點編號定位入口。紅線是當前路段，青色 ↯ 表示任意位置傳送至已開站。攻略下方可選擇已開站。

v0.16.1 依任務停靠點、地形及逐片解鎖順序重算 58 段與 12 條傳送替代路線。半透明筆畫在重走處加深。[紊亂隧道 10 號](https://rayray951210-a11y.github.io/moco-campaign-map/?story=1&area=tunnels&fog=10) 打完大紅怪須折返找賈克斯。

v0.16.0 在[主線地圖](https://rayray951210-a11y.github.io/moco-campaign-map/?story=1&area=cave)點「進度」可勾選迷霧、記錄各區探索、定位未開入口及查看剩餘體力預算。支援多份本機存檔及 JSON 備份。

v0.15.9 全 11 區、146 片霧均已標入口與體力，共 154 道門。[精靈洞穴 1 號](https://rayray951210-a11y.github.io/moco-campaign-map/?story=1&area=cave&fog=1)可直接定位。建議主線 58 段、108 片共 1,325 點，另 38 片共 260 點。各區攻略列出 100% 計數。[第二場流程、門位與時間](hx-day2.md) · [第一場英文紀錄](hx-en.json) · [第二場英文紀錄](hx-day2-en.json)

## v0.13.1 大量目標與平移效能

- 用 v0.13.0 的小怪 2,077 點及全部 2,237 點重現。測試為跨區指定目標、一般野外含伏擊、可傳送，雷達 32 格、預留 6 格、每次傳送 3 秒、騎乘。每次啟動新 Node 程序，從首領依序切小怪和全部。五輪中位數分別為 652 → 106 ms、511 → 80 ms。這是停用背景執行緒及預先計算的本機 JavaScript 選取耗時，含模擬 DOM，不含瀏覽器實際繪圖。
- 原本兩種選取各觸發逾一萬次道路搜尋。現在重用距離、前驅及堆積陣列，按搜尋序號辨識有效格，保留相同的鄰居順序、斜走限制、掃描距離與傳送代價。十組新舊路線的分段、傳送、座標和秒數逐一比對一致。
- 120 點以上的指定目標交給共用規劃器的 Web Worker。忙碌時只排入最新需求，過期結果不改畫面。頁面最多保留 12 組完整結果，各規劃器另有 64 組分區快取。只在閒置且符合預設野外篩選時預先計算兩個常用分類，依完整座標和設定比對。Worker 無法使用時，主執行緒沿用相同規劃器。
- 平移時連同視窗外 40 至 96 px 的內容一起移動，超出緩衝或縮放時重繪。停止後更新標籤位置。模擬 1100 × 800 視窗、每幀移動 3 px、共 100 幀加上停止時刷新，圖示 Canvas 的重繪由 101 次降至 4 次，不代表實機幀率。
- 在根目錄執行 `node plan-smoke.cjs --performance` 可測試背景預先計算、連續切換、退出、錯誤回退、平移重繪與點擊位置。一般回歸測試仍為 `node plan-smoke.cjs` 和 `node sw-smoke.cjs`。

## v0.13.0 巡圖移速與計時

2026-12-27 玩家錄影，2340 × 1080，每秒取樣 5 次。將右上雷達的地形線條和 campaign.js 區域輪廓配準，比例約為每格 4.59 個錄影像素。累加穩定區間的相鄰位移，跳過開圖、傳送和突進等片段。下列數值是格網估計，未由遊戲參數驗證。原始影片不隨網站發布。

| 片段 | 狀態 | 距離 | 平均格／秒 |
|---|---|---:|---:|
| 044102 神聖花園 6.7–14.3 秒 | 騎乘 | 39.61 格 | 5.21 |
| 044320 青翠廢墟 3.1–11.5 秒 | 步行 | 28.98 格 | 3.45 |
| 044320 青翠廢墟 21.9–27.7 秒 | 步行 | 20.48 格 | 3.53 |

- 暫採步行 3.5、騎乘 5.25 格／秒，假設騎乘加速 50%。[上游角色數值](https://github.com/jiaweing/megacharged/blob/main/packages/game-data/src/stats/creature-rules.ts)有生物 MovementSpeed，但[坐騎匯入](https://github.com/jiaweing/megacharged/blob/main/tools/extract/src/import/cosmetic-items.ts)未列出玩家騎乘基礎速度。
- 玩家回報受擊、主動攻擊、使用技能、接近戰役工具箱治療站會下坐騎。待測治療站位置與觸發半徑、恢復騎乘的時間和條件。這版採固定移速，沒有把傳送旗視為治療站，也未假設遇怪就會進入戰鬥。
- 路線選擇以每次傳送秒數乘移速換算等價格數。播放列時鐘用格數除以移速再加傳送等待，倍率只影響顯示進度。跨區通道仍採圖上估計長度。驗證可執行 `node plan-smoke.cjs` 和 `node sw-smoke.cjs`。

## v0.12.0 跨區巡圖

- 選取巨型爆爆獸、一般野外，從全部地圖啟動跨區後，預設依序巡青翠廢墟、紊亂隧道、精靈洞穴。切換區域勾選可縮小範圍。選單區後切到跨區時，若原區仍有目標會優先從該區出發。
- 可傳送模式預設區間跳至站點，僅在同區比較步行和傳送時間。每區額外傳送上限不含跨區傳送，兩者都計入預估耗時。先祖之焰無站點，跨區時由通道進入，單區仍需自選起點。
- 單趟與環線使用 campaign.links 第 1 到 10 筆（從 0 編號），排除未確認的第 0 筆捷徑。將兩端對齊各自區域的道路格，以通道數決定下一區。環線沿通道返回起點。虛線通道長度為圖上估算，不在通道與傳送過程累計掃描面積。區內路線與跨區順序都沒有保證全域最短。
- 測試涵蓋跨區目標、過渡區域、分段定位、站點、手動出發、傳送上限、區域篩選及 18 組全戰役設定。快取最多保留 64 組區內目標路線。

## v0.11.0 巡圖規劃

- 目標模式以未合併的點位規劃。每輪從當前位置找最近可掃到新點的道路格，斜走需通過牆角檢查，再用直線縮短繞折。比較可用站點的結果，先選涵蓋較多點位，再選預估耗時短者。這是啟發式路線，沒有全域最短保證。
- 快速、均衡、保守分別預留 0、6、12 格，預設均衡。目標模式以雷達半徑減預留距離判斷是否掃到，所有選定點位套用相同距離。這些值是規劃假設，未由 PatrolChance 或實測推算，無法保證遇怪。全區模式沿用原覆蓋資料。
- 目標環線以道路回到起點。目標傳送以耗時乘步速作為轉移成本，比較可傳送與純步行方案。全區傳送沿用 warp.js 候選。站點位置仍為估計，先祖之焰需自選道路起點。迷霧區域點仍是參考位置。
- node plan-smoke.cjs 驗證巡圖入口、手機面板邏輯、站點與自選起點、環線、掃描距離及傳送上限。node sw-smoke.cjs 驗證版本快取。

## 生成資料

v0.9.0 spawn-profiles.js 依 mo.co DB campaign/campaign-1 的 11 個區域 API（14.4.0），比對怪物鍵及原生座標，保留 2140 組怪物／區域／座標。陣列順序為 SpawnChancePercent、NPCCountPercent、MinimumBlockedSeconds、NPCSpawnFrequencySec。缺值為 null，衝突或缺資料維持原圖示。數量參數可達 1000，無法當作遇怪率。爆爆獸 104 點全部對應。

v0.8.9 [花園與廢墟爆爆獸對照](garden-boomer.md) 更新玩家觀察、廢墟 37 點與三組生成欄位，沿用同一核對腳本。

2026-12-26 · [網站](https://rayray951210-a11y.github.io/moco-campaign-map/) · [地圖程式基準 v0.8.2](https://github.com/rayray951210-a11y/moco-campaign-map/tree/54357700e255526e41b4874673bdad21f7cb819f) · [上游程式基準](https://github.com/jiaweing/megacharged/tree/a7d377867797de97ab03231d21009e3dcc75dbf2)。本次查詢實體回傳 gameVersion 14.4.0，舊底圖註記 14.4.0.1，兩者分開追蹤。上游 HEAD 不保證等同線上 API 部署版。

[神聖花園爆爆獸野外／伏擊點核對](garden-boomer.md) · `node research/garden-boomer-audit.cjs`。API 14.4.0：30 個既有座標完全吻合，13 一般野外＋17 野外伏擊；11 筆迷霧配置未定位，未混進野外點。v0.8.8 增設伏擊選項、戰利品圖示避讓並修正詳情篩選。

## 2026-12-26 特殊戰利品補查

[編年史篇章、金屬探測儀與任務圈](annals.md) · `node research/annals-audit.mjs`。查到任務需求 20、挖寶來源；背包上限 30 已有玩家實機截圖顯示達上限。材料 API 遺漏不代表遊戲沒有這項戰利品。第二次補查以 NPC POI 與迷霧輪廓確認神廟邊緣 fog14、神像殿堂右下 fog23 的考古學家位置；玩家回報迷霧發放、隧道野外拾取、金色波動與換鏟挖掘，篇章生成規則仍未知。後續 8 張實機截圖支持無進行中任務時仍可挖寶、三個不同寶箱位置；玩家確認隧道固定探測儀撿取後重生，經雷達配準估算原生位置 [817.6,509.8]，接近 quest2 圓心 [818,510]。18.6 秒影片另確認可放下及再拾取探測儀、無任務時挖寶、一箱可見四個篇章圖示（不是保證固定掉落量）；玩家復查南側靠東牆沒有探測儀，判斷是臨時放下，不新增固定點。v0.8.6 已加入獨立挖掘分類／篇章戰利品及三個取得來源，保留既有攻略和備份格式。v0.8.7 新增玩家實機模型與圖示截圖（非原始模型／sprite），無額外外部載入。重現：`node research/detector-audit.mjs`、`node research/detector-position.mjs`。

## 2026-12-26 補查（v0.8.3）

[迷霧區域名單、zone 交叉比對及數量限制假設](fog.md) · `node research/fog-audit.cjs`。37 種快照中的 15/17 小怪有遭遇配置；未找到與已定位迷霧首領共用 zone 的小怪，仍不得由配置數量推算座標。網站找怪加入區域級資訊、修正複選方塊抖動原因及三個混沌首領預覽。原有 v0.8.2 是本研究的地圖基準，v0.8.3 不變更圖資及備份格式。

## 新對話可貼

> 請讀本倉庫 research/README.md 和 research/spawns.md，先跑 node research/audit.mjs。優先研究迷霧生成器與怪物實體的對應，先用神聖花園及神像殿堂的劇毒花叢作正例、毒性樹苗作未檢出對照。區分區域、迷霧編號、生成器與座標，列出可重現證據。不要把區域配置量畫成點。修改前先看目前 main 和根 README，保留既有標記與備份相容性。

## 先讀哪裡

- [戰役生成表](spawns.md)有 37 種 × 11 區的彙整、原始資料和查詢方式。這是網站既有名單的調查，未宣稱涵蓋遊戲全部物種。
- [根 README](../README.md) 有路線表、重建方式、版本沿革。[圖資索引](../map-sources/README.md) 有逐區截圖檔號、雷達及補拍缺口。舊文件內的「待補」要與後來的局部補孔和玩家更正交叉核對。
- [quest-reference.json](../quest-reference.json) 保留每區來源與任務步驟。[hunt.js](../hunt.js) 查 spots、rooms、drops、quests、stories、art。[app.js](../app.js) 查 localNames、makeCatalog、openQuest、drawQuest、drawHunt。篩選結果數字不能直接拿來當場上數量。
- [Megacharged](https://github.com/jiaweing/megacharged) 是社群資料庫及匯入工具。來源說明見 [上游 README](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/README.md)。倉庫沒有打包完整遊戲資料。公開 API 和原始碼可以互相核對。

## 目前最重要的修正

1. [markers.ts 245–317](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/markers.ts#L245-L317) 讀 encounter.spawners。沒有 zone 的項目跳過。可辨識的角色先記入 encounter=true，再檢查座標，只有首領會產生這條流程的地圖圖釘。迷霧中的小怪不能只靠 map.markers 查。反過來，[一般地圖配置](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/markers.ts#L192-L209) 記為 false。zone 名含 encounters 不足以自行改寫此欄。
2. [creatures.ts 70–86](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/creatures.ts#L70-L86) 依 area、zone、encounter、randomEvent 彙總。placements 表示配置筆數，unplaced 只保留來源、加零。匯總後沒有逐場 fog ID 或每隻的實際座標。不可從怪物數量倒推迷霧位置。
3. [劇毒種子](https://mocodb-api.titan.tf/api/entities/material/toxic-seed) 有三個材料來源。[神聖花園](https://mocodb-api.titan.tf/api/entities/area/sanctum-gardens-campaign-1) 的 dailyJobs 也列三種，這只證明材料關聯。劇毒花朵有花園非遭遇 18。劇毒花叢有花園非遭遇 2、遭遇 13，神像殿堂遭遇 7。後者 zone 尾碼竟為 ToxicBlossom，歸屬要看實體 TID_SHOOTING_PLANT_HARD，不能只比字串。
4. [毒性樹苗](https://mocodb-api.titan.tf/api/entities/monster/toxic-sapling) 為 ShootingPlant / TID_SHOOTING_PLANT。只有非戰役青翠廢墟 W01_OA02 的 W01_OA2_ResourceNodeEvent 20，以及 Team Wolf 道場 W00_DG_DOJO_WOLFSTICK1 的 Strong1 3，均為 false。戰役 11 區兩類均未檢出。技能召喚、未解析腳本仍待查。花園 fog5 有 5 個生成器且可見暴走藤蔓，不能推論剩下四個的種類。
5. 優先追 [zone-creatures.ts](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/zone-creatures.ts)、[markers.ts](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/markers.ts) 和 [上游建置入口](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/build.ts)。要找的最小證據為同版本 area key、encounter.code、spawner index、zone、character、實體 key 和可用的 x/y。多角色共用一個 spawner 時保留一對多。缺座標只列區域或場次。技能召喚另追角色技能和召喚目標，不能從掉落表推斷。

## 玩家實測與更正

以下來自玩家截圖、回報和遊戲觀察。未收錄對話原圖或玩家識別資訊。圖資索引以外的圖片若要重新量測需另取原圖。

- 紊亂隧道強壯精靈共 4 隻。fog9 防守 3 隻並擊殺 18，fog11 防守 1 隻並擊殺 1。API 同區配置 4，分場依玩家畫面和輪廓配對。戰鬥精靈收集 20 個精靈球棒，目標砍伐怪，獎勵升級核心。主線另一步 fog10 與活潑精靈擊敗大紅怪，勿與 fog11 合併。
- 神殿舞者在落地區 fog9、蒸汽密室 fog3 各一位，蒂庫任務。落地區右孔是圖騰柱，左孔是站點工具箱，均保留障礙。資料庫另有神廟邊緣非遭遇配置 0，不能據此新增第三個點或抹掉玩家證據。
- 園丁與精靈依花園、青翠廢墟分名，同為精靈圍巾。花園左上精靈與大紅怪共點為玩家觀察，左下大紅怪會遊走。共點不證明共用上限。保留友方與敵人分類，混沌系列目前沒有一般戰利品。繁中譯名以玩家提供為先，大泰瑞電池暫譯。
- [HX 影片](https://www.youtube.com/watch?v=SsrMz6uOUIE) 可輔助看常見範圍。玩家補報廢墟中上毀滅者、隧道右中巨型爆爆獸、多圖大紅怪，需核對遊走和版本。現有點位優先用公開資料，不把影片圈當出生界線。
- 任務圈外同圖擊殺仍可能掉暫時道具，換區不計為玩家回報。精靈球棒提示區包含當時地圖 20 個野外砍伐怪標記，外有 z39，是否能掉尚未驗證。精靈面具 5、7、10 三階段前兩段指定砍伐怪、爆爆獸，第三段來源不明。12 個提示區含 7 圓、5 多邊形，六條任務線共 27 步，非完整主線。

## 地圖與巡圖

- 先看戰役 100% 探索圖，圖示遮擋處用瞬間回家雷達、舊版高清圖交叉核對。過渡圖多數無怪，仍要保留通行與小洞。精靈洞穴中右傳送門旁裂孔有改版，不能整張套舊圖。站點工具箱實體缺口不可一律補掉，狹縫與斜菱孔先查像素和地格。保留截圖輪廓，只有疑點才近似。花園至隧道跳過先祖之焰的彎線尚未核准，預設不畫。
- 戰役原生座標換算見 [campaign-1](https://mocodb-api.titan.tf/api/entities/campaign/campaign-1) 的 worldX、worldY。局部點 (u,v) 對應 x = 375 + 2(worldX + u)，y = 347 − 2(worldY + v)。另依 app.js 的區域 bounds 投影到不同底圖，勿把像素當原生格。
- 雷達穿牆由玩家確認，步行仍須避牆。半徑 32 格為估值，30 格保守比較。無標點怪物的逐點巡迴、可標點怪物的半徑巡迴與地形覆蓋是三個不同問題。目前巡圖主體是地形覆蓋近似解。日常多出生點宜環線，戰役可任意處傳至指定站，路線可分段，不把瞬移算覆蓋。不要宣稱全域最短。
- 下一步用多張同版本雷達與大圖共同地標估計每格像素，記錄誤差。先比 30/32 格、完整與捨棄邊角覆蓋，再依實測移速、傳送時間比較。

## 尚未解決的生成機制

同 zone 可能僅共用設定。日常任務王難找是觀察，尚無證據要求玩家先殺其他王。每日圖與戰役分開驗證。建議多人在同一分流同步看候選點，交替比較只擊殺目標與同時清其他王。每輪保留零目擊和中途離場，分開記首次出現、巡邏、死亡與再次目擊。控制任務、迷霧進度和其他玩家干擾，再比較等待時間和同時在場上限。[空白記錄表](observations.csv) 不含玩家帳號。

## 維護原則

- 單區找怪、方塊複選、怪物或戰利品優先，預設野外首領。避免重新加回密集圈線、常駐小字或多個任務下拉。攻略收合保留覆蓋，結束還原清單與視角。圖示開關在圖層，失敗退回符號。保留 [Supercell 非官方聲明](https://supercell.com/en/fan-content-policy/) 和來源，外連及網域授權未獨立確認。
- 改動後跑 node plan-smoke.cjs。特別檢查手機窄屏、觸控平移、圖示失敗、任務切換後結束、個人備份、全顯示效能。手機版尚待實機確認。前端發版要同步 index.html 引用與 sw.js 快取版本。本次只補研究文件，未改網站。

## v0.9.8 迷霧位置、巡邏與指定目標

[fog-patrol.csv](fog-patrol.csv) 來自 mo.co DB API 14.4.0，依 campaign/campaign-1 的 linked 區域及 key 核對 11 張圖。逐區讀取 https://mocodb-api.titan.tf/api/entities/area/{area} 的 entity.data.map.markers，保留 146 筆 chaosFog 和 477 筆 monster/campaignBoss 帶 zones.PatrolChance 的標記。缺欄不當成 0。三種原值 250、500、1000，無單位佐證。花園三處大紅怪為 500、隧道一處 250。不可推算巡邏半徑或遇怪率。

依 [markers.ts](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/markers.ts#L245-L317)，迷霧標記取 nexus 或 lobby[0]，無法僅從標記分辨入口。各區 campaignBoss 的 68 筆 ID 和原始座標與 campaign.js 一致。以同區任一首領 [u,v,...,bx,by] 對應 X=bx+2*(x-u)，Y=by-2*(y-v)，製成 fog-sites.js。迷霧 eN 對應同區 eNb 開頭的首領。未據此猜測小怪位置。

指定目標沿同區既有路線每隔最多一格取樣，保留轉角，以滑動視窗先最大化覆蓋點數、再最小化連續路段長度。只納入已定位目標，迷霧房間使用中心。未計前往起點的路程，不保證全域最短。node plan-smoke.cjs 可重跑花園、廢墟、隧道爆爆獸案例。

## v0.9.9 指定目標與迷霧範圍

指定目標改用原生地形偶奇填充、四向相鄰格 BFS，每次前往最近能掃到新目標的格子。自動模式逐一比較 warps.starts 的估讀站點，先取覆蓋點多者，再取步行短者。未計傳送到第一站的時間，不保證全域最短。自選起點可覆蓋無站區域。舊版自由截取路段的結果不再適用。

同上 11 區 API 14.4.0 另取 data.map.zones 中 kind=chaosFog 的 rings，以同區 marker 關聯 fogSites，依上節座標換算保存於 fog-sites.js 的 fogRings。146 個標記均有範圍，35 個能對應首領、既有友方回報或考古學家。無對應不代表空房。node plan-smoke.cjs 驗證輪廓、廢墟首領、爆爆獸與路徑。

## v0.10.1 指定目標斜走

以八向 Dijkstra 取代四向 BFS，斜步成本為 √2。兩側都可走才允許斜穿格角。逐段檢查直線碰到的所有格子，略過多餘轉折，保留各段掃描終點。路長以折線歐氏距離計算。神廟邊緣站 A、32 格、野外雜耍怪與粉碎怪案例，60 格縮至約 48.87 格。未納入角色碰撞半徑。
