# 星星小隊工作紀錄

## 2026-12-11 香港時間｜Antigravity 交接

- 核對基線：main 於核對時為 849b3ed。之後請以最新遠端版本及部署紀錄為準。
- 本輪只處理交接及程式備份。備份分支 backup/pre-redesign-20261211-849b3ed。正式學生資料由老師在使用中的裝置另行匯出。
- 此基線已有火影卡池、SR／SSR／SSSR 影片及個別角色專屬片。最近提交處理預載與過早截斷影片。視覺升級與 25 張素材匯入待辦。
- 本輪核對 Git 檔案和提交紀錄。未進行真機、登入或正式雲端寫入測試。

## 之後每次工作追加

香港日期、工作分支、起始 SHA、變更摘要、檔案及卡片 ID、新增或替換、測試裝置與結果、未驗項目、PR 或功能提交、發布狀態、回退點、下一步。避免記錄學生姓名、相片、備份內容及憑證。

## 2026-12-11 香港時間｜第一批：冷霧珠光背景與懸浮毛玻璃導覽

- 工作分支：`feat/ui-redesign`（起始基線 `main` = `849b3ed`，帶入交接文件提交 `b38b655`）
- 變更摘要：
  - 新增獨立設計系統樣式 [theme-glass.css](../theme-glass.css)（冷霧珠光白底色 `#F2F4F9 → #E7ECF5`、懸浮毛玻璃膠囊導覽列、可收合「班級管理 ⚙」下拉選單、同步錯誤/衝突直接可見警告條、右上角毛玻璃 Toast、`.calm` 與 `prefers-reduced-motion` 減動保護）。
  - 新增輕量原生互動腳本 [ui-glass.js](../ui-glass.js)（管理選單開關狀態機、Esc 關閉與焦點歸還、MutationObserver 監聽 `#sync`/`#retry`/`#reload` 自動切換燈號與直接浮現異常橫幅）。
  - 調整 [index.html](../index.html) 頁頭結構，保留所有既有 `id`、`data-*`、原節點事件綁定與 7 個分頁；透過 `scripts/build-google-index.py` 同步重建 [google-backend/Index.html](../google-backend/Index.html)（Apps Script `Code.gs` 與核心邏輯檔未動）。
  - 更新既有 Playwright 測試透過「班級管理 ⚙」點選收進選單的管理按鈕（`tests/browser_sync.py`、`browser_card_pools.py`、`browser_mecha_motion.py`、`browser_classroom.py`、`browser_classes.py`、`browser_deduction_audio.py`、`browser_student_audio.py`）。
- 卡片 ID／素材：無新增或替換。
- 測試裝置與結果（隔離假學生與模擬後端）：
  - `node --test tests/*.test.cjs`：36/36 全數通過（含 `google-backend/Index.html` 鏡像一致性檢查）。
  - Chromium Playwright：`browser_card_pools`、`browser_mecha_motion`、`browser_rewards`、`browser_awakening`、`browser_student_audio`、`browser_deduction_audio`、`browser_wheel_alignment` 全數通過。
  - 模擬視口截圖檢查：`1280×800`、`1024×768`、`390×844` 無橫向溢出（`<=1px`），點學生卡只加 1 ★，管理選單 Esc 歸還焦點正常，模擬同步失敗即時亮紅燈並直接顯示重試橫幅。
- 未驗項目：尚未在實機 iPad Safari（真機觸控、backdrop-filter 效能、主畫面全螢幕）及正式雲端後端驗證。
- 發布狀態：僅於 `feat/ui-redesign` 分支本批提交，尚未合併至 `main`（GitHub Pages 仍維持 `849b3ed`）。
- 回退點：標籤 `v-stable-before-redesign`（`849b3ed`）、備份分支 `backup/pre-redesign-20261211-849b3ed`。
- 下一步：實作第二批（學生卡排版、T0 邊框收斂、星能槽、加星短促粒子與觸控/滑鼠微互動）。

## 2026-12-11 香港時間｜第二批：學生神獸卡全面升級與短促加星粒子

- 工作分支：`feat/ui-redesign`（承接第一批 `ac0a0c9`）
- 變更摘要：
  - 調整 [index.html](../index.html) 的 `studentCardMarkup`：加入等級階層屬性 `data-lv-tier`、單一 `button.add-student[data-add]` 內右上角發光 `＋` 寶石視覺標記（確保點一下只加一星，無巢狀按鈕）、底部資訊遮罩層與精巧可及性編輯圖示鈕（保留原 `id`、`data-add`/`data-sub`/`data-edit`、`.level-badge` 與 `.skin-border` 契約）；同步以 `scripts/build-google-index.py` 重建 [google-backend/Index.html](../google-backend/Index.html)。
  - 擴充 [theme-glass.css](../theme-glass.css)：學生卡網格 3 欄（間距 `18–22px`）於 `1280×800` 與 `1024×768` 一屏完整呈現兩排 6 張卡；角色原畫靠右、頭像姓名靠左；`Lv.` 徽章內嵌於分級色圓形頭像光環底緣；10 顆小星星升級為發光星能刻度槽；彩色星星 `×N` 加上高對比深色底框；T0 卡片收斂舊拼貼外溢邊框，改為雙層圓角金屬細框＋柔和呼吸光暈＋斜向淡虹光掃光（Holo Foil）；缺席學生連同外框套用 `opacity: 0.35; filter: grayscale(0.75)` 並停用動畫；`.calm` 與 `prefers-reduced-motion: reduce` 立即停用粒子、掃光與傾斜。
  - 擴充 [ui-glass.js](../ui-glass.js)：加星時於右上角觸發短促（620ms 自動銷毀）原生 Canvas 金色爆星粒子（中央留給原畫）；僅在細指標滑鼠環境啟用輕微 3D 傾斜（±2.8°），觸控裝置（iPad）維持乾脆按壓回饋。
- 卡片 ID／素材：無新增或替換。
- 測試裝置與結果（隔離假學生與模擬後端）：
  - `node --test tests/*.test.cjs`：36/36 全數通過（含 `progression.test.cjs` 與 `backend.test.cjs` 鏡像核對）。
  - Chromium Playwright：`browser_wheel_alignment`、`browser_mecha_motion`、`browser_card_pools` 全數通過。
  - 模擬視口實測：`1280×800`（第 6 張卡底緣 `674px < 800px`）、`1024×768`（第 6 張卡底緣 `636px < 768px`）、`390×844` 無橫向溢出與零卡片重疊；實拍 16:9 寬卡與 280×280 正方裁切均保持角色靠右清晰；加星短促粒子正常產生並自動銷毀；關閉動態時粒子數為 0。
- 未驗項目：尚未在實機 iPad Safari 確認觸控手感、動態名片與掃光效能。
- 發布狀態：僅於 `feat/ui-redesign` 分支提交，尚未合併至 `main`。
- 回退點：標籤 `v-stable-before-redesign`（`849b3ed`）、備份分支 `backup/pre-redesign-20261211-849b3ed`、第一批提交 `ac0a0c9`。
- 下一步：實作第三批（主題抽卡舞台限高與懸浮玻璃底座、覺醒全螢幕演出視覺升級與端到端流程驗收）。

## 2026-12-11 香港時間｜第三批：抽卡舞台一屏化與覺醒全螢幕三段式演出

- 工作分支：`feat/ui-redesign`（承接第二批 `aeef8f6`）
- 變更摘要：
  - 擴充 [theme-glass.css](../theme-glass.css)：鎖定主題抽卡海報 `#pool-hero` 高度上限 `350px`（寬度 100% 滿版無黑邊），並以隨卡池主色變換的環境光與毛玻璃召喚底座整合學員選擇、可用星星與召喚按鈕，於 `1280×800`、`1024×768` 與 `390×844` 皆一屏完成操作。
  - 升級 [skins/awakening-scenes.js](../skins/awakening-scenes.js) 與 [skins/awakening-scenes.css](../skins/awakening-scenes.css)：維持全螢幕 `100vw × 100dvh` 邊對邊遮罩與既有影片／白光轉場契約；單人非影片大星與彩色星覺醒升級為三段節奏（多層旋轉星辰魔法陣聚能 → 0.25 秒白金衝擊波閃光 → 全圖定格展開），左下角置入皇冠頭像與「覺醒達成」徽章、正中 100% 留給原畫、下方正中壓上鎏金大字標題（神獸名稱＋`LV.X · MYTHIC AWAKENING`）。
  - 完整保留現行 SR／SSR／SSSR 權重（30:10:3）、`gacha-sr/ssr/sssr.mp4?v=2` 與專屬片優先次序（`-gacha.mp4` 優先於 `-ultimate.mp4`）、Lv.100 神獸覺醒、Lv.120 神獸待機影片、機甲 1 大星解鎖與預載器。
  - 更新 [index.html](../index.html) 靜態資源版本號並以 `scripts/build-google-index.py` 重建 [google-backend/Index.html](../google-backend/Index.html)（核心檔案與 Apps Script `Code.gs` 全數未動）。
- 卡片 ID／素材：無新增或替換（25 張新卡留待後續上傳處理）。
- 測試裝置與結果（隔離假學生與模擬後端）：
  - `node --test tests/*.test.cjs`：36/36 全數通過（含 `google-backend/Index.html` 一致性核對）。
  - Chromium Playwright 既有回歸：`browser_awakening`（5 視口 `1280×822`、`1024×768`、`820×1180`、`390×844`、`844×390` 加上 popover fallback）、`browser_card_pools`（桌機 `1280×820` 與手機觸控 `390×844`）全數通過。
  - 端到端假學生驗收（`1280×800`、`1024×768`、`390×844`）：
    - 全 7 個分頁切換、加扣星、撤銷、全班加星、缺席鎖定皆無報錯與零橫向溢出；抽卡舞台於三視口皆一屏可見召喚按鈕且海報滿版。
    - 流程①（1 彩星 0 大星抽一次 → 餘 2 大星 0 彩星、只新增 1 卡）通過。
    - 流程②（抽中後關閉不即時裝備 → 重載 → 學生編輯找到並裝備儲存）通過。
    - 五條悟 `gojo-5-gacha.mp4` 13.2 秒長片自然播完揭曉、略過揭曉、Safari 自動播放拒播兜底、大星與彩色星全屏分別觸發、Lv.120 神獸待機影片皆實測通過。
- 未驗項目：真機 iPad Safari（實體觸控、影片帶音效播片、主畫面全螢幕底緣、真機雲端登入與正式試算表同步）仍需於預覽或合併後以測試班確認。
- 發布狀態：推上 `feat/ui-redesign` 並開啟 PR 交付預覽；`main` 與正式 GitHub Pages 仍保持 `849b3ed` 未動。
- 回退點：標籤 `v-stable-before-redesign`（`849b3ed`）、備份分支 `backup/pre-redesign-20261211-849b3ed`、第一批 `ac0a0c9`、第二批 `aeef8f6`。
- 下一步：老師檢視 PR 並於真機 iPad 測試；確認後合併至 `main`；待老師上傳 25 張新卡素材後再行編排擴池與機率報告。



