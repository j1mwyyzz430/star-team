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

