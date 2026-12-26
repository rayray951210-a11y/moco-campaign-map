# 迷霧小怪與生成限制補查

2026-12-26 · 離線快照 gameVersion 14.4.0，首領點位沿用前端已收錄資料。上游程式基準 a7d377867797de97ab03231d21009e3dcc75dbf2。

## 按區域找迷霧小怪

依 [spawns.json](spawns.json) 的 encounter=true 且 placements>0 彙總。網站已收錄的 17 種小怪中 15 種有遭遇配置，152 個彙總列、1266 筆配置量；這不是當場怪物數，也不是全遊戲物種清冊。精靈牢籠按既有分類列入，實際為遭遇物件。神廟內部與先祖之焰未檢出本清冊的小怪遭遇配置，不代表任何小怪都不可能出現。

|區域|遭遇配置小怪（配置筆數）|
|---|---|
|落地區|暴食魔 25、砍伐怪 4、跳跳龍 5|
|神廟邊緣|暴食魔 166、砍伐怪 11、跳跳龍 2、衝擊怪 9、長鼻子 13、精靈牢籠 7|
|青翠廢墟|暴食魔 133、砍伐怪 2、跳跳龍 14、衝擊怪 3、長鼻子 2、爆爆獸 11、精靈牢籠 2|
|紊亂隧道|暴食魔 101、砍伐怪 18、衝擊怪 8、長鼻子 8、爆爆獸 8、精靈牢籠 3、長矛跳跳龍 20、噴火怪 24|
|神聖花園|衝擊怪 15、爆爆獸 11、憤怒根蔓 91、劇毒花叢 13、植物嫩芽 24、薩滿 3|
|神像殿堂|暴食魔 18、砍伐怪 4、噴火怪 16、憤怒根蔓 36、劇毒花叢 7、薩滿 6、甦醒巨像 17、冰霜破壞獸 8|
|神廟內部|—|
|墮落精靈洞穴|暴食魔 166、砍伐怪 16、跳跳龍 5、衝擊怪 3、長鼻子 4|
|先祖之焰|—|
|蒸汽密室|暴食魔 60、砍伐怪 1、長鼻子 6、爆爆獸 6、長矛跳跳龍 1、噴火怪 6、薩滿 2|
|精靈洞穴|暴食魔 65、砍伐怪 8、長鼻子 11、爆爆獸 5、長矛跳跳龍 5、噴火怪 19、薩滿 3、冰霜破壞獸 6|

劇毒花朵只在花園非遭遇配置 18；劇毒花叢在花園遭遇 13、神像殿堂遭遇 7（zone 名為 ToxicBlossom，但實體是 Toxic Bloom）；毒性樹苗在 11 區沒有直接配置，召喚等間接機制仍未排除。

## 能不能由首領座標還原小怪位置？

以 (area key, zone, encounter=true) 比對 37 種快照中的跨實體 zone，未找到相同 zone 的兩種實體；38 筆網站迷霧首領圖釘中，與快照的小怪遭遇 zone 完全相符者為 0。故本輪沒有可據此定位的新小怪生成點。既有 Drog、Slasher 的兩筆遭遇標記及玩家提供的友方迷霧照舊；其他新確認的資料只進入找怪清單與區域說明。

[markers.ts](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/markers.ts#L245-L317) 會讀取 spawner.zone，先保存角色關聯，再檢查 x/y，只有 boss 有迷霧圖釘。[zone-creatures.ts](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/zone-creatures.ts) 保留同 zone 多個 NPC 列，所以 placements 也不能視作獨立生成器數。公開區域 fog stats 的 Spawners 僅是陣列長度；無法還原每筆 spawner.zone。下一步須取得同版本 map script.encounters[*].spawners 的明細並保留一對多，或用逐場錄影實測。

## 野外首領數量限制：可檢查的候選假設

現有 29 筆野外首領點（排除神廟邊緣區外疑點）共 15 個 (區域, zone)，生成頻率皆為 30 秒，最低阻擋皆為 60 秒；NPCCountPercent 原值為 20/25/33，同區設定一致。這些欄位不直接證明伺服器重生間隔或同時在場上限。[ZONE_STAT_COLUMNS](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/markers.ts#L24-L36) 只匯出設定，沒有執行生成器的遊戲伺服器程式。

下表最後一欄是試算「點數 × NPCCountPercent / 100」，不是上限。單點 zone 也得到 0.20–0.33 的非整數，不能據此判定不生成或取整規則。

|區域|怪物|同 zone 點數|NPCCountPercent|點數×設定/100（僅假設）|
|---|---|---:|---:|---:|
|神廟邊緣|Juggler|1|20|0.20|
|神廟邊緣|Smasher|1|20|0.20|
|青翠廢墟|Juggler|1|25|0.25|
|青翠廢墟|Heavy Boomer|3|25|0.75|
|青翠廢墟|Slayer|1|25|0.25|
|紊亂隧道|Big Red|1|25|0.25|
|紊亂隧道|Heavy Boomer|1|25|0.25|
|紊亂隧道|Heavy Charger|1|25|0.25|
|神聖花園|Corrupt Spirit|3|33|0.99|
|神聖花園|Big Red|3|33|0.99|
|神像殿堂|Heavy Scorcher|8|25|2.00|
|精靈洞穴|Heavy Boomer|1|33|0.33|
|精靈洞穴|Slayer|2|33|0.66|
|精靈洞穴|Big Red|1|33|0.33|
|精靈洞穴|Glutton|1|33|0.33|

建議先在神像殿堂 8 個巨型噴火怪點，同分流持續觀察是否曾同時出現 3 隻以上（可反駁固定上限 2 的候選）；神聖花園 3 個大紅怪點與 3 個墮落精靈點，觀察是否同類可同時出現 2 隻以上。再對照只清指定目標、同時清其他首領的交替實驗；記錄首次、移動、死亡、再生和其他玩家干擾。若只看到 1/2 隻並不能證明硬上限。每日圖另作實驗，不混用戰役設定。

## 混沌首領圖像

上游 [chaos.ts](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/chaos.ts#L6-L30) 說明混沌角色沒有獨立戰利品圖示，使用基底圖加混沌標記；[art-links.ts](https://github.com/jiaweing/megacharged/blob/a7d377867797de97ab03231d21009e3dcc75dbf2/tools/extract/src/import/art-links.ts#L106-L125) 還可能退回基底圖。2026-12-26 讀取下列三個 entity（14.4.0）均有獨立 still.urls["1x"]，網站 v0.8.3 改用該欄；不下載或重新散布素材。如圖片不可用，以 ✦ 代替而非一般版。

- [混沌墮落精靈](https://mocodb-api.titan.tf/api/entities/boss/chaos-corrupt-spirit)
- [混沌粉碎怪](https://mocodb-api.titan.tf/api/entities/boss/chaos-smasher)
- [混沌大老爹](https://mocodb-api.titan.tf/api/entities/boss/chaos-papa)

## 重現

```sh
node research/audit.mjs
node research/fog-audit.cjs
node plan-smoke.cjs
```

fog-audit 同時驗證網站區域級資料與快照一致。plan-smoke 包含方塊複選時保留節點、圖示失敗保留符號、迷霧無座標不畫點及原有巡圖/標記/任務測試。實機瀏覽器版面仍待核對。
