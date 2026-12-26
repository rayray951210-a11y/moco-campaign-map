# 戰役生成配置核對表

[返回研究交接](README.md) · 2026-12-26 · gameVersion 14.4.0

依網站收錄的 17 種小怪、5 種友方與 15 種首領逐一讀取 entity.data.spawns，再以 [campaign-1](https://mocodb-api.titan.tf/api/entities/campaign/campaign-1) 的 11 個 area key 篩選，共 291 筆彙總紀錄。點名稱可開啟當前 API。表中只列有紀錄的區域。

**數字是 placements 加總。** 「—」代表沒有相符紀錄，0 代表留有來源但未提供配置數量。非遭遇包含事件，遭遇不保證有精確迷霧座標。數字無法表示同時在場數、重生時間或掉落率。每種只查表中連結的實體，未合併其他別名或變體。

|種類|非遭遇配置|遭遇配置|
|---|---|---|
|[暴食魔](https://mocodb-api.titan.tf/api/entities/monster/drog)|落地區 26、神廟邊緣 164、青翠廢墟 199、紊亂隧道 166、精靈洞穴 138|落地區 25、神廟邊緣 166、青翠廢墟 133、紊亂隧道 101、神像殿堂 18、墮落精靈洞穴 166、蒸汽密室 60、精靈洞穴 65|
|[砍伐怪](https://mocodb-api.titan.tf/api/entities/monster/slasher)|落地區 3、神廟邊緣 45、青翠廢墟 29、紊亂隧道 21、神像殿堂 40、精靈洞穴 19|落地區 4、神廟邊緣 11、青翠廢墟 2、紊亂隧道 18、神像殿堂 4、墮落精靈洞穴 16、蒸汽密室 1、精靈洞穴 8|
|[跳跳龍](https://mocodb-api.titan.tf/api/entities/monster/jumper)|神廟邊緣 8、青翠廢墟 40|落地區 5、神廟邊緣 2、青翠廢墟 14、墮落精靈洞穴 5|
|[衝擊怪](https://mocodb-api.titan.tf/api/entities/monster/charger)|神廟邊緣 14、青翠廢墟 15、紊亂隧道 16、神聖花園 275|神廟邊緣 9、青翠廢墟 3、紊亂隧道 8、神聖花園 15、墮落精靈洞穴 3|
|[長鼻子](https://mocodb-api.titan.tf/api/entities/monster/snoutter)|神廟邊緣 22、青翠廢墟 15、精靈洞穴 13|神廟邊緣 13、青翠廢墟 2、紊亂隧道 8、墮落精靈洞穴 4、蒸汽密室 6、精靈洞穴 11|
|[爆爆獸](https://mocodb-api.titan.tf/api/entities/monster/boomer)|青翠廢墟 37、紊亂隧道 24、神聖花園 30、精靈洞穴 13|青翠廢墟 11、紊亂隧道 8、神聖花園 11、蒸汽密室 6、精靈洞穴 5|
|[精靈牢籠](https://mocodb-api.titan.tf/api/entities/monster/spirit-cage)|神廟邊緣 0、青翠廢墟 1|神廟邊緣 7、青翠廢墟 2、紊亂隧道 3|
|[長矛跳跳龍](https://mocodb-api.titan.tf/api/entities/monster/spear-jumper)|紊亂隧道 36、精靈洞穴 50|紊亂隧道 20、蒸汽密室 1、精靈洞穴 5|
|[噴火怪](https://mocodb-api.titan.tf/api/entities/monster/scorcher)|紊亂隧道 30、神像殿堂 111、精靈洞穴 16|紊亂隧道 24、神像殿堂 16、蒸汽密室 6、精靈洞穴 19|
|[憤怒根蔓](https://mocodb-api.titan.tf/api/entities/monster/angry-root)|神聖花園 218|神聖花園 91、神像殿堂 36|
|[劇毒花朵](https://mocodb-api.titan.tf/api/entities/monster/toxic-blossom)|神聖花園 18|—|
|[劇毒花叢](https://mocodb-api.titan.tf/api/entities/monster/toxic-bloom)|神聖花園 2|神聖花園 13、神像殿堂 7|
|[毒性樹苗](https://mocodb-api.titan.tf/api/entities/monster/toxic-sapling)|—|—|
|[植物嫩芽](https://mocodb-api.titan.tf/api/entities/monster/plant-bud)|神聖花園 29|神聖花園 24|
|[薩滿](https://mocodb-api.titan.tf/api/entities/monster/shaman)|神聖花園 16、神像殿堂 8、精靈洞穴 7|神聖花園 3、神像殿堂 6、蒸汽密室 2、精靈洞穴 3|
|[甦醒巨像](https://mocodb-api.titan.tf/api/entities/monster/awakened-idol)|神像殿堂 124|神像殿堂 17|
|[冰霜破壞獸](https://mocodb-api.titan.tf/api/entities/monster/frost-stomper)|神像殿堂 34、精靈洞穴 9|神像殿堂 8、精靈洞穴 6|
|[園丁](https://mocodb-api.titan.tf/api/entities/friendly/gardener)|神聖花園 25|—|
|[活潑精靈](https://mocodb-api.titan.tf/api/entities/friendly/plump-spirit)|神像殿堂 79、精靈洞穴 22|紊亂隧道 6、神像殿堂 4、蒸汽密室 4、精靈洞穴 8|
|[強壯精靈](https://mocodb-api.titan.tf/api/entities/friendly/hefty-spirit)|—|紊亂隧道 4|
|[神殿舞者](https://mocodb-api.titan.tf/api/entities/friendly/shrine-dancer)|神廟邊緣 0|—|
|[精靈](https://mocodb-api.titan.tf/api/entities/friendly/spirit)|神廟邊緣 0、青翠廢墟 4|青翠廢墟 2、紊亂隧道 1|
|[暴走藤蔓](https://mocodb-api.titan.tf/api/entities/boss/overgrown-vine)|—|神聖花園 5|
|[混沌墮落精靈](https://mocodb-api.titan.tf/api/entities/boss/chaos-corrupt-spirit)|—|墮落精靈洞穴 1、精靈洞穴 1|
|[跳跳龍老媽](https://mocodb-api.titan.tf/api/entities/boss/mama-jumper)|—|蒸汽密室 3|
|[巨型跳跳龍](https://mocodb-api.titan.tf/api/entities/boss/heavy-jumper)|—|精靈洞穴 3|
|[混沌粉碎怪](https://mocodb-api.titan.tf/api/entities/boss/chaos-smasher)|—|精靈洞穴 1|
|[混沌大老爹](https://mocodb-api.titan.tf/api/entities/boss/chaos-papa)|—|精靈洞穴 1|
|[大紅怪](https://mocodb-api.titan.tf/api/entities/boss/big-red)|紊亂隧道 1、神聖花園 3、精靈洞穴 1|紊亂隧道 2、蒸汽密室 3|
|[巨型爆爆獸](https://mocodb-api.titan.tf/api/entities/boss/heavy-boomer)|青翠廢墟 3、紊亂隧道 1、精靈洞穴 1|青翠廢墟 3|
|[巨型噴火怪](https://mocodb-api.titan.tf/api/entities/boss/heavy-scorcher)|神像殿堂 8|神像殿堂 1、先祖之焰 1|
|[巨型衝擊怪](https://mocodb-api.titan.tf/api/entities/boss/heavy-charger)|紊亂隧道 1|神聖花園 1|
|[毀滅者](https://mocodb-api.titan.tf/api/entities/boss/slayer)|神廟邊緣 0、青翠廢墟 1、精靈洞穴 2|青翠廢墟 1、紊亂隧道 1、神廟內部 1|
|[雜耍怪](https://mocodb-api.titan.tf/api/entities/boss/juggler)|神廟邊緣 1、青翠廢墟 1|落地區 1、神廟邊緣 2、青翠廢墟 1|
|[粉碎怪](https://mocodb-api.titan.tf/api/entities/boss/smasher)|神廟邊緣 1|神廟邊緣 2、紊亂隧道 2|
|[咀嚼者](https://mocodb-api.titan.tf/api/entities/boss/glutton)|精靈洞穴 1|神像殿堂 1|
|[墮落精靈](https://mocodb-api.titan.tf/api/entities/boss/corrupt-spirit)|神聖花園 3|—|

## 重現

在專案根目錄以 Node.js 18+ 執行。第一行驗證並列印離線快照，第二行從上游重新查詢並將差異印到標準錯誤，兩者都不寫入網站。

```sh
node research/audit.mjs
node research/audit.mjs --live
```

[快照](spawns.json) 中 areas 與 labels 按同一順序排列。mobs 的 path 接在 https://mocodb-api.titan.tf/api/entities/ 後。每個 sites 陣列元素依序為從 1 開始的區域序號、原始 zone、encounter、placements、randomEvent。此快照只保存戰役，非戰役對照見交接。區域 key 或實體 key 改變時請先確認對照，勿將連線錯誤算成零筆。版本變動時另存新快照並保留舊結果。
