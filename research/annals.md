# 編年史篇章（Chapter of the Annals）

2026-12-26 補查，API area entity gameVersion 14.4.0；上游原始碼 [a7d3778](https://github.com/jiaweing/megacharged/tree/a7d377867797de97ab03231d21009e3dcc75dbf2)。玩家回報繁中名稱為「編年史篇章」，屬玩家背包的戰利品、持有上限 30、迷霧內及紊亂隧道右中使用探測儀挖地取得。上限已由其後實機截圖確認（見末節），未獲獨立 API 原始材料列，不將任務需求 20 當成上限。

## 可核查證據

- [紊亂隧道 area](https://mocodb-api.titan.tf/api/entities/area/tangled-tunnels) 的 `data.map.zones` 有 quest2，英名 Find Chapters of the Annals、目標 Chapter of the Annals ×20。區域為圓，原生格中心 (125.5,79.5)、半徑 10 格，網站既有 `huntData.quests` 對應中心 (818,510)、半徑 20 像素。這是任務提示範圍，不能當作探測儀精確出生點或必然可挖出的地點。
- 同一 area 的 poi p21 為 quest archeologist，原生格 (78,67)；它是 NPC 地點，未證明和這個任務提示圈間有特定發放關係。poi 未列名稱含 detector、digging、excav 的固定點。
- [mocointel 2026-12-01 社群貼文](https://x.com/mocointel/status/2127855829663584611)（[可讀鏡像](https://nitter.cf/mocointel/status/2127855829663584611)）確認金屬探測儀可找到埋藏寶箱，寶箱內含該材料。[Nana 整理 HX 試玩內容](https://note.com/nanana_moco/n/n3bf7fe350064?hl=en) 亦提及迷霧內由考古學家交付金屬探測儀的挖寶目標。兩者為社群來源，並未提供每場寶箱數、每箱篇章數、刷新規則或 30 上限數值。

## 為何背包戰利品不在 material API？

2026-12-26 查詢 [material 清單](https://mocodb-api.titan.tf/api/entities/material) 有 44 項，無 Chapter of the Annals；[event 清單](https://mocodb-api.titan.tf/api/entities/event) 有 7 項，未檢出此名稱或探測儀。[獨立材料 endpoint](https://mocodb-api.titan.tf/api/entities/material/chapter-of-the-annals) 回傳 404；[搜尋](https://mocodb-api.titan.tf/api/search?q=Chapter%20of%20the%20Annals) 空結果。這些負結果不是遊戲不存在道具的證據。

上游 [materials.ts L107–125](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/materials.ts#L107-L125) 的 buildMaterials 只建置怪物、首領、事件或友方 loot profile 掉落／已發行日常任務要求的材料；非這些來源的特殊挖寶材料可能被排除。原始 resources.csv 的 MaxStorageCount 欄確實是匯入材料的上限欄（[L28–30](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/materials.ts#L28-L30)），但此材料的原始資料列未公開。另 [quests?area=tangled-tunnels](https://mocodb-api.titan.tf/api/quests?area=tangled-tunnels) 回傳七條任務線，不含這個未命名任務；area 的 questArea 仍保留其收集目標。另有 Scanner Search 任務線收集各區 Data（隧道 ×10），不能混同為編年史篇章。

## 幾何核對：右中任務圈附近的迷霧

現行 area API 的 23 個迷霧輪廓中，與 quest2 圓有交集者為 fog19、fog18。中心到輪廓最近距離分別為 7.382、9.513 格，均不超過半徑 10。fog19 標有 Boss fight；fog18 無 Boss fight 標記。僅表示地理位置相交，**不表示這兩場有挖寶或為篇章來源**。單憑任務圈相交不能定位挖寶迷霧，也不能把整個半徑內範圍視為可挖礦區；另見下一節 NPC 幾何核對。
重現：`node research/annals-audit.mjs`（需能連公開 API，亦可傳入已取得的 area JSON）。

## 2026-12-26 第二次補查：探測儀與考古學家

玩家回憶神廟邊緣及神像殿堂右下的迷霧由考古學家任務提供探測儀；紊亂隧道右中是唯一已知不在迷霧內的探測儀任務，探測儀會在地圖上生成供玩家撿取。此為玩家回報，不是已完整枚舉的遊戲機制。使用時會朝最近的編年史目標發送波動，波碰到精準座標會變為金色，此時切換成鏟子挖掘。玩家感覺每次篇章位置有變化；是否隨機、是否為固定候選點抽選尚未確認。其後實測確認隧道探測儀可在同一點重生，見末節。

API 14.4.0 的 NPC POI 與迷霧輪廓 point-in-polygon 核對：

| 區域 | POI／原生格 | 所在迷霧 | 迷霧配置 |
|---|---|---|---|
| [神廟邊緣](https://mocodb-api.titan.tf/api/entities/area/temples-edge) | p7 quest archeologist (85,98) | fog14 | Tikku，quest 1011 step 35；2 spawners；未公開 energy cost |
| [神像殿堂](https://mocodb-api.titan.tf/api/entities/area/hall-of-idols) | p21 quest archeologist (89.5,42.5) | fog23 | energy cost 15；16 spawners；未公開 quest rule |

兩個 NPC 均在對應輪廓內（距離 0）。神像殿堂 fog6 雖然中心看似接近，NPC 至該輪廓距離為 6.519 格，並非所在迷霧。上述資料與玩家回憶區域相符，但仍未取得發放探測儀的腳本；spawners 數不等於篇章數、考古學家數或敵人同時在場數。兩區未檢出固定探測儀 POI。重現：`node research/detector-audit.mjs`（亦可傳入兩區已取得的 API JSON）。

### 生成位置與上限待驗證

區分探測儀自身出生位置、埋藏目標生成位置、探測波／金色命中位置及掘出篇章數。不同次找到不同地點不足以證明完全隨機；可能是固定候選點、重新抽選或隨挖掘進度更新最近目標。尚無公開算法、生成上限、刷新時間或固定可挖座標。

建議先在隧道野外任務區記錄同場連續挖掘，再比較重新進圖（注意任務進度、背包持有數、其他玩家干擾）。每次記錄探測儀拾取點、金色命中位置、實際挖掘位置、所得數量、是否重新生成，以及正負結果。若多輪反覆出現相同點，才有證據支持有限候選點假設；無重複不能直接證明連續隨機。另測達 30 個後是否仍能挖、掉地或不再入包。

## 後續網站分類

既有任務攻略已含 quest2，但「戰利品優先」過往只列怪物來源。後續可另建「特殊取得／挖掘」資料類別，保留取得來源與玩家回報上限的證據層級；不要建立虛構怪物、圖片或出生點。可用任務提示圈及已確認考古學家所在迷霧呈現區域級資料；目前隧道固定探測儀位置已由截圖近似定位（見末節），網站可用有證據的固定取得點表示，不將觀測的寶箱點當作固定生成點。關注清完迷霧與交付任務後是否仍能從野外取得，以及探測儀是在特定區域或可攜至其他地點。


## 2026-12-26 實機截圖補證：固定探測儀重生與獨立挖寶點

玩家提供 8 張連續場景截圖（原檔 2048×945；本研究只記錄檔名與觀察，不公開原圖及玩家名稱）。

| 截圖檔名 | 可見資訊 |
|---|---|
| 1000021055.webp | 左上篇章數 30，畫面明示「編年史篇章已達上限」；地上發光探測儀位於右中圓形遺跡北側草地；另一玩家持探測儀。玩家補充撿走後有新的探測儀在同一點生成。補充為玩家實測，非單張截圖可驗證的重生過程。 |
| 1000021057.webp | 無進行中的任務；仍可持探測儀發出藍色方向波，右下工具介面有鏟子。 |
| 1000021059.webp / 1000021061.webp | 圓環西北方向的水池邊草地，金色光柱與隨後出土的寶箱（挖掘點 A）。 |
| 1000021063.webp / 1000021065.webp | 同一水池遺跡的右側路緣，金色光柱、出土寶箱與 999 顯示（挖掘點 B）。 |
| 1000021067.webp / 1000021069.webp | 另一處水道旁草地、牆邊，金色光柱、出土寶箱與 999 顯示（挖掘點 C）。 |

**持有上限 30 有直接截圖證據。** 無進行中任務時仍可探測並挖出寶箱；第一張有已達上限提示，之後沒有入包數量增量的可見記錄，不能由 999 讀作戰利品數量。未確認每箱篇章數量、刷新間隔、挖出的掉落物是否被其他玩家取得或滿包時如何處理。三個不同挖掘位置亦不足以證明完全隨機。

### 隧道探測儀座標估算

第一張的右上雷達：圓環對應原生地圖中央偏右小菱形孔（campaign.js tunnels path ring 16 的 bounds [819,513,829,523]，中心 [824,518]），北方兩小長方孔中心 [797,460]、[797,484]。手動讀取截圖上的雷達中心 [1764,271]、[1708,155]、[1708,204]，用相同尺度平移配準得約 2.015 截圖像素 / 原生地圖像素，三點殘差小於約 1.4 px。玩家雷達位置 [1742,259] 對應原生地圖約 [813.6,511.7]。用第一張主畫面的玩家地面 [1057,505]、圓環估計中心 [1685,800]、探測儀發光接地點 [1300,420] 作局部比例換算，得到 **[817.6,509.8]**，接近網站任務中心 [818,510]（API 原生格 [125.5,79.5]）。主畫面透視及環心部分出畫造成數格不確定性，這不是遊戲腳本的精確座標；若網站以 [818,510] 標註，應標為實測近似「探測儀取得點」，不把它當篇章生成點，也不代表所有探測儀可能生成點均已找全。重現估算：`node research/detector-position.mjs`。

