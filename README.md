# 廢土求生 RUS

RUS 是一款以繁體中文呈現的瀏覽器廢土生存遊戲。你在探索、戰鬥與搜集之間往返，把資源帶回基地，逐步發展後院、商人、車庫與車組，再挑戰各區域的 Boss 編組。

- **直接遊玩：** https://san1tater.github.io/rus/
- **場景編輯器：** https://san1tater.github.io/rus/editor/
- **原始碼：** https://github.com/San1tater/rus

遊戲以原生 HTML、CSS、JavaScript 和 Canvas 2D 執行，不需帳號或後端。存檔留在目前瀏覽器的 `localStorage`，不會跨裝置同步。

> 網頁與遊戲資料目前標示為 **v17.5**（存檔鍵 `wasteland_save_v17_5`）。原始碼中較大的數字是修復批次標記，不代表另一個對外發布版本。

## 開始遊玩

開啟上方遊戲連結即可遊玩。要在本機執行或修改程式，先在專案根目錄啟動靜態伺服器：

```bash
python3 -m http.server 8000
```

接著開啟 `http://localhost:8000/`；世界場景編輯器位於 `http://localhost:8000/editor/`。請透過 HTTP 執行，不要直接以 `file://` 開啟：Service Worker、資產載入與離線快取需要網站來源。

## 遊戲內容

### 探索、戰鬥與搜刮

在廢棄工廠、廢棄實驗室、郊區公路、輻射沼澤與廢土核心之間探索。路線與場景由 STRATA 世界資料驅動；探索會遇到敵人、戰利品、事件與 Boss 戰。

戰鬥不是單一命中率或血條交換：武器射程、散佈、連射後座、瞄準、射手狀態、碰撞位置和掩護都會影響射擊。命中部位有各自的生命與護甲；彈藥穿深決定能否穿甲，爆炸物則以破片及目標暴露情況結算。武器包含手槍、衝鋒槍、步槍、機槍、狙擊槍、霰彈槍、近戰武器與投擲物。

### Boss 編組與載具

各區域提供 I／II 階 Boss 編組。敵方成員有個別裝備、護甲、生命、彈藥與行動；玩家可逐一交戰，而不是只攻擊一條共用 Boss 血條。掃蕩會消耗指定資源，並以載具支援完成實際戰鬥與結算。

車庫負責載具解鎖、研究與升級；車站管理車長、炮手、駕駛、載員裝備和車載彈鏈。載具戰依部位裝甲、彈種、ERA／APS 與車內部件判定，載員也能隨行或下車作戰。

### 基地、後院與商人

基地提供建築升級、技能、熟練度、工作台、護甲車間、軍械庫、無線電與車輛研究。後院有作物、土壤、儲藏、堆肥、蒸餾、僕人工作與守衛防禦；食物、體力、商人產線及定時襲擊構成持續的資源管理循環。

商人介面包含商品分類、刷新、交易、產線與堆疊數量調整。花園與襲擊戰報可查看摘要，並開啟戰鬥細節。

## 存檔、離線與資產

- 進度與偏好保存在瀏覽器 `localStorage` 的 `wasteland_save_v17_5`；清除網站資料會一併清除存檔。
- 頁面隱藏、離開或重新開啟時會保存狀態；符合條件的離線時段會進行探索、基地與後院結算。離線結算不是雲端同步。
- Service Worker 按需下載 PNG，驗證 SHA-256 後以內容定址方式快取；首次使用某些素材時需要網路。
- `js/asset-manifest.js` 是產生檔，請勿手動編輯。改動 `icons/` 或 `images/` 中的 PNG 後，重新產生並檢查 manifest：

```bash
python3 assets/build_manifest.py
python3 assets/build_manifest.py --check
```

## STRATA WORLD 編輯器

`/editor/` 是獨立的世界場景編排工具。它可檢視區域與路線、編輯場景節點和素材、預覽場景、檢查資料、復原編輯，並匯出或寫回世界資料。遊戲與編輯器共用 STRATA 場景模型及執行期；若要更動路線或場景，從 `editor/` 與 `js/strata-world.js` 開始。

## 專案導覽

```text
index.html                 遊戲入口與腳本載入順序
styles.css                 遊戲介面樣式
sw.js                      PNG 資產快取與離線支援
js/
  00–08                    工具、資料、資產與遊戲狀態
  09–14b                   傷害、幾何、繪製、共用介面與頁面殼層
  15–18                    探索、步戰、Boss 編組與載具戰
  19–25                    車庫、車站、後院、商人、基地與遊戲啟動
  scene-model.js           場景資料模型
  strata-runtime.js        場景執行期
  strata-world.js          遊戲世界路線與場景資料
  *_annotation.js          載具外觀與部位標註
editor/                    STRATA WORLD 編輯器
assets/                    素材處理與 manifest 建置工具
icons/, images/            遊戲圖標與場景素材
```

主要資料與邏輯來源：

| 要修改的內容 | 從這裡開始 |
| --- | --- |
| 武器、彈藥、護甲、消耗品 | `js/02-data-items.js` |
| 敵人、區域、Boss 與載具資料 | `js/03-data-enemies.js`、`js/04-data-regions.js`、`js/05-data-vehicles.js`、`js/06-data-boss.js` |
| 傷害、穿透、爆炸與掩護 | `js/09-damage.js`、`js/09a-cover.js`、`js/09b-human-geometry.js`、`js/18-vehicle-combat.js` |
| 探索、步戰與 Boss 編組 | `js/15-explore.js`、`js/16-combat.js`、`js/17e-boss-squad-data.js`、`js/17f-boss-squad.js` |
| 後院、商人與襲擊 | `js/07-data-garden.js`、`js/21a-garden-core.js`–`js/23-garden-raid.js` |
| 存檔、建築、技能與啟動 | `js/08-state.js`、`js/24-base.js`、`js/25-boot.js` |
| 世界場景與編輯器 | `js/strata-world.js`、`js/strata-runtime.js`、`editor/` |

遊戲使用經典全域腳本，載入順序是執行契約：新增或拆分模組時，需同步更新 `index.html`，並確認依賴先於使用者載入。載具標註、場景資料與 PNG manifest 也有對應的生成／載入流程。

## 開發檢查

本專案沒有套件安裝或編譯流程。修改後可先檢查 PNG manifest：

```bash
python3 assets/build_manifest.py --check
```

再以本機 HTTP 網站驗證主要路徑：載入遊戲並切換四個主頁籤、進行探索與戰鬥、檢查存檔和離線恢復、操作後院與商人、進入車庫／車站與 Boss 編組，最後確認 `/editor/` 能讀取世界資料。修改腳本載入或資產時，也要檢查瀏覽器主控台與網路請求。
