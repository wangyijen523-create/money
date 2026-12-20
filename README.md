# 債見！｜小團體分帳 PWA

## 課程附件

[作品授權與來源](docs/rights.md) · [測試與訪談同意單](docs/consent.md) · [AI 協作紀錄](docs/ai-log.md) · [套件授權原文](docs/notices.txt)

本公開版只附空白確認欄。請將填寫後的授權與同意證明另行私下繳交。

React 18、Vite、Tailwind CSS、Lucide React、Express、Multer、Prisma 6 與 PostgreSQL。只需一個 Node 服務，同源提供 REST API 與前端。所有金額以新台幣整數元儲存。

## 作業導讀

[線上操作](https://zhaijian.onrender.com/) · 程式基準版本 8257e1a

大學生聚餐常由不同人先墊錢，且每筆消費的參與者不一定相同。「債見」會依各筆分攤與還款紀錄計算每人的淨額，並將本人負擔的金額計入個人收支。

| 項目 | 檔案與用途 |
|---|---|
| 前端程式 | client/src/main.jsx 為主畫面，Entry.jsx 處理帳目，Budget.jsx 顯示統計 |
| 後端程式 | server/index.js 處理 API，server/settlement.js 計算分攤與結算，server/ai.js 串接選用的 AI 服務 |
| 資料庫 | server/prisma/schema.prisma 定義資料表，migrations/ 建表及升級，seed.js 建立預設類別 |
| 分類資料 | [categories.csv](data/categories.csv) 收錄 7 種收入和 8 種支出類別，可用 Excel 開啟 |
| 測試資料 | [example.json](data/example.json) 收錄虛構成員、三筆消費、一次部分還款及預期結果 |
| 測試程式 | [check.js](data/check.js) 直接使用網站分帳函數驗算，另有 server/*.test.js 自動化測試 |

## 快速驗算（只需 Node.js 22）

解壓後在 package.json 所在目錄執行下列指令。此步驟不用安裝套件、啟動資料庫或設定 AI 金鑰。

```sh
node data/check.js
```

範例中 payer 為付款人，total 為總額，weights 的鍵是參與成員，值依模式表示參與、指定金額或份數。payments 的 from 是還款人，to 是收款人，amount 是還款金額。

| 消費 | 付款人 | 小明負擔 | 小美負擔 | 小華負擔 |
|---|---|---:|---:|---:|
| 晚餐 901 元，平均分攤 | 小明 | 301 | 300 | 300 |
| 飲料 120 元，指定金額 | 小美 | 70 | 0 | 50 |
| 車資 150 元，按 1 比 2 | 小華 | 50 | 100 | 0 |

小明先墊付 901 元，扣除自己負擔的 421 元，應收 480 元。小美先還 80 元後，小美、小華各需再付小明 200 元。正數表示應收，負數表示應付。程式會檢查還款前後總額與每人淨額，成功時顯示「驗算通過」。

範例僅供離線驗算，不會寫入網站。資料來自專案預設分類與人工設計的虛構案例，不含真實帳目、收據、訪談紀錄或使用者憑證。完整網站啟動方式如下。

## 本機啟動

安裝 Node.js 22 LTS 與 npm。準備一個空的 PostgreSQL 資料庫，帳號需能建立表格。若有 Docker，可用下列指令啟動本機專用資料庫。已安裝 PostgreSQL 的使用者可以直接建立 zhaijian 資料庫。

```sh
docker run --name zhaijian-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=zhaijian -p 127.0.0.1:5432:5432 -v zhaijian-data:/var/lib/postgresql/data -d postgres:16
```

在解壓後含 package.json 的資料夾中執行。Windows PowerShell 可用 Copy-Item 代替 cp。

```sh
cp .env.example .env
# 自備資料庫時，先修改 .env 的 DATABASE_URL
npm install
npm run dev
```

開啟 http://localhost:5173 。Vite 代理 /api 至 3000 埠。若更改 PORT，開發時請一併改 client/vite.config.js。啟動會自動產生 Prisma Client、套用 migration 並建立 8 種支出類別及 7 種收入類別。重複執行 seed 會保留已存在的群組和帳目異動。

## 四個分頁

- 群組　建立或加入群組，點群組名稱查看群組帳目，切換到「結算與還款」記錄還款。
- 個人　用「新增帳目」記錄自己的收入與支出，並查看自己在各群組的分攤。
- 收支　查看每日明細、月結餘及分類圓餅圖。
- 我的　切換外觀、查看常用功能，分組查看自己的信用徽章。

個人帳本依本瀏覽器的有效群組身分讀取分攤明細，含既有帳目。每筆只列本人實際負擔的金額（含分配給付款人的尾數），按台灣時間歸入原消費日期。零元、代墊給他人的部分和還款均不另計支出。點選來源可回原群組修改，修改或刪除會反映在個人統計。自行輸入的個人帳目會保留，若先前手動記過同筆消費，請自行核對。

## 個人收支

選「統計月份」查看整月結餘及收入、支出兩張類別圓餅圖。選「單日明細」或點全月統整的日期可查當日交易，切換全部、收入或支出。新增與編輯時可修改記帳日期。舊資料以台灣時間回填日期。

在記帳表單先選收支類型，再點「新增或刪除類別」。預設與自訂選項都能刪除，僅影響目前個人帳本，歷史帳目保留。重新新增同名類別可恢復。

## 三分鐘試用

1. 初次使用會自動建立個人帳本。點新增帳目可選收入或支出，點收支可切換月份、查看分類支出。月份以台灣時間計算。個人帳本不能邀請其他成員，憑證保存在目前瀏覽器。
2. 點群組管理 → 建立群組。可直接分享 6 碼邀請碼，朋友點「加入群組」填入邀請碼和暱稱即可。也可以點邀請並複製完整連結，朋友開啟後會自動填入 6 碼邀請碼，只需輸入暱稱。新版連結包含 join 與 code，舊版 #code= 連結也能解析。連結若已被截斷，請重新複製完整連結。已加入的瀏覽器會直接開啟群組。請勿公開分享邀請碼或連結。也可以用另一個瀏覽器測試。未開表單時約每 7 秒同步。
3. 選「新增帳目」後填入類別、物品名稱、數量與總金額。選擇付款人、分攤方式和成員。點帳目查看每人負擔、編輯或刪除。修改紀錄保留操作者與前後快照。
4. 在群組內點「結算與還款」，再選「已還款」，輸入實際收到的金額。這是手動記錄，不會發動銀行轉帳。部分還款後會重新配對，請以最新清單為準。提醒有 8 種語氣、48 句內建文案，可點「換一句」再複製或下載 PNG，點「分享到 LINE」會帶入文字，請選擇聊天室並確認送出。圖片須下載後自行附加。
5. 「我的」列出此瀏覽器已加入的各群組徽章。在群組內點「我的徽章」可單獨查看該組。連續欠款起算 24 小時內還清可得秒還達人，墊付筆數最多者並列墊錢天使，付完最後一筆者獲結清王。
6. 正式版透過 HTTPS 或 localhost 使用。Android Chrome 選「安裝應用程式」，iOS Safari 選「分享 → 加入主畫面」。Service Worker 快取靜態介面，帳本讀寫、圖片辨識需要網路。

## 推送 GitHub

在 GitHub 選 New repository，建立空白的 zhaijian 儲存庫，略過自動新增 README。先確認已設定 Git 使用者及 GitHub 認證。將下列 YOUR_NAME 換成帳號或組織。

```sh
git init
git add .github .gitignore .env.example README.md package.json package-lock.json render.yaml client server
git status
git commit -m "Initial release of Zhaijian"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/zhaijian.git
git push -u origin main
```

確認 GitHub Actions 的 CI 通過。請保留隱藏目錄 .github 與 migration SQL，不要提交 .env 或真實金鑰。

## Render Blueprint 部署

1. 登入 [Render Dashboard](https://dashboard.render.com/)，使用 New → Blueprint。連接 GitHub，授權讀取剛推送的儲存庫。
2. 選取 main 分支，Blueprint 路徑使用根目錄 render.yaml，輸入 Blueprint 名稱。核對新加坡區的 Web Service 與 PostgreSQL。預設使用 free，若帳戶已用完免費額度，請先檢查可用方案及價格再變更 YAML。免費服務可能休眠，免費資料庫有到期限制，長期使用前請安排備份與升級。
3. 選 Apply 或 Deploy Blueprint。Render 會自動注入內部 DATABASE_URL。ipAllowList 為空，資料庫僅允許內網連接。無需在本機執行遠端 migration。
4. Build 執行 npm ci && npm run build。Start 執行 npm run setup && npm start，先套用 migration 與 seed，再監聽 Render 指定的 PORT。等待 /health 回應 ok，開啟 Render 提供的 HTTPS 網址。
5. 確認個人帳本與群組管理可開啟，使用第二台裝置測試邀請。後續推送 main 可觸發自動部署。若啟動失敗，查 Logs 中 Prisma 的錯誤碼、資料庫狀態和 DATABASE_URL 綁定。
6. 選用真實 AI 時，在 Web Service → Environment 新增 AI_API_KEY，使用 OpenAI API 金鑰，AI_MODEL 預設 gpt-4o-mini。儲存並重新部署。未設定時可以附圖並手動輸入。設定後選照片可點「AI 辨識並填入」，請核對結果再存檔。辨識失敗不會填入範例資料。

## 升級與刪除群組

部署時套用 002_personal、003_receipts、004_leave 與 005_budget。既有群組以最早的成員 CUID 判定建立者，舊邀請碼仍可搭配原群組連結使用。舊示範帳本停止公開存取，資料庫中的歷史資料不會清除。新版 seed 只建立類別。

建立者可在群組首頁點「刪除群組」，也能從個人帳本的「群組管理」點群組名稱旁的「刪除群組」，再輸入完整名稱確認。請使用建立群組時的同一個瀏覽器。所有成員的群組資料、帳目、徽章及還款將在同一筆交易中永久刪除。刪除或退出群組後，個人收支不再計入該群組的分攤，原本手動輸入的個人帳目不受影響。

## 加入者退出群組

群組首頁或群組管理清單點「退出群組」，核對餘額後選「確認退出」。退出立即取消存取權，保留歷史帳目與欠款。剩餘成員可記錄還款。已退出者不再列入新帳目，未結清前仍佔一個結算名額。重新加入可用原暱稱，但會取得新身分，舊款項仍記在原身分下。

## 資料與權限

- 私人群組以瀏覽器 localStorage 中的隨機成員憑證識別。請使用可信裝置並保管邀請資訊。清除瀏覽器資料、切換瀏覽器或裝置無法恢復原身分。成員共管帳本，皆可編輯、刪除和替其他成員記錄還款。此設計適用互信小組。
- 選取瀏覽器可讀取的照片，單張上限 20 MB。瀏覽器壓縮為最長邊 2400 像素的 JPEG，儲存時一併寫入 PostgreSQL。帳目明細可放大檢視，編輯可更換或移除。群組內成員皆可讀取附件，刪除帳目會同步刪除照片。只有點選 AI 辨識才會將收據傳至 OpenAI，催款只傳語氣。正式對外開放前請評估存取限制、API 支出與個資保護。
- API 以 /api 為前綴。GET /catalog 讀類別，POST /groups 建立或加入。私人群組以 Authorization Bearer 憑證存取 /g/:id。GET 讀帳本，POST /expenses 新增，PUT 或 DELETE /expenses/:eid 修改或刪除，POST /payments 還款，POST /ai 上傳 receipt 或傳入 tone。異動帶入最新 revision，過期時請重新整理後再試。
- 平均和按份數先無條件捨去小數，尾數歸付款人。未勾選付款人時額外建立權重為零的尾數列。指定金額需合計等於總額。淨額等於墊付減分攤，加已付還款減已收還款。
- 每組上限 16 人。排除零淨額後，以子集合動態規劃找出最多個互不相交的零和分組。每個 k 人連通分組至少需要 k−1 次轉帳，組內逐筆抵銷即可達下界。時間 O(n × 2^n)，空間 O(2^n)。

## 驗證

```sh
npm run check
npm test
npm run build
npm run setup
npm start
```

正式建置後可開 http://localhost:3000 。另開終端執行 node server/integration.js 可驗證雙人入群、權限、部分還款、版本衝突、徽章和收據附件權限。此測試會留下測試群組，請使用拋棄式資料庫，維持 3000 埠並清空 AI_API_KEY。CI 每次 push 與 pull request 均使用獨立 PostgreSQL 執行以上檢查。
