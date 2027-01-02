# AGENTS.md — 英語實戰 v7.0（AI 開發協作規範）

> 本檔為所有 AI 模型（Carbon / Neon / Flash）的共同常駐規範。保持精簡，勿重複貼長規格。

## 1. 省額度定位原則（最重要）
- 全專案所有 `js/**/*.js` 與 `scripts/**/*.mjs` 均受 **700 行上限 CI 守衛**約束並採分層子目錄架構（`js/core/`、`js/voice/`、`js/reading/`、`js/listening/`、`js/drama/`、`js/speaking/`、`js/vocab/`、`js/grammar/`、`js/strategy/`、`scripts/lib/`、`scripts/validators/`、`scripts/qa/`）。
- 找函式或改功能前，**先讀 [docs/_CODEMAP.md](docs/_CODEMAP.md)**（自動控管 `< 22 KB`）或用 `rg -n "<關鍵字>" js/ scripts/` 定位精確行號，再讀目標子模組。
- 每次修改 `js/**/*.js`、`css/app.css` 或 `scripts/**/*.mjs` 完成後，順手執行：
  ```bash
  node scripts/sync_asset_versions.mjs
  node scripts/gen_codemap.mjs
  node scripts/gen_contract_audit.mjs
  ```
  更新快取版本雜湊、最新函式索引與系統契約活規格（純本機腳本、0 AI 額度）。

### 五條省額度讀檔規約
1. **先查表再讀檔**：第一步只讀 `docs/_CODEMAP.md`（含函式 `Lstart-Lend` 與工廠表）及 `docs/_CONTRACTS.md` 第 7 節（模組→測試反查表），禁止盲開多個原始檔。
2. **UI 與邏輯嚴格分流**：改版面／文案／按鈕樣式只開對應 `*render*.js` 或 `js/core/ui_components.js`；改狀態／AI 參數／計分邏輯禁止打開 `*render*.js`。
3. **精準區間讀取**：對標記 `[LARGE]` 或超過 500 行的子模組，依 `_CODEMAP.md` 的 `Lstart-Lend` 切片讀取。
4. **改 Prompt 不讀演算法**：微調每日／週末產包規則只讀 `scripts/prompts/*.md` 與 `scripts/validators/*.mjs` 對應驗證函式，不必讀 `scripts/lib/lottery_*.mjs`。
5. **先跑局部測試再跑全量**：改完先依 `_CONTRACTS.md` 反查表跑對應單一測試檔，最後收口才跑一次 `node --test --test-reporter=dot tests/*.test.mjs`。

## 2. 專案核心品質入口（單一事實來源）
- **每日／週末產包 Prompt 與抽籤**：`scripts/prompts/daily_pack.md`、`scripts/prompts/weekend_pack.md`（抽籤與組裝：`scripts/generator_lottery.mjs` + `scripts/lib/*.mjs`）
- **產包校驗器與防學錯閘門**：`scripts/validate_and_pack.mjs`（`scripts/validators/*.mjs` + `scripts/qa/linguistic_gate.mjs` `HARD_FAIL` / `WARN`）
- **文法規範與防學錯詞表**：`data/grammar_canon.json`（30 節點 `G01`–`G27` + `M01`–`M03`）、`data/anti_mislearning_rules.json`
- **寫作批改 Rubric 與防幻覺**：`js/writing_coach.js`
- **英文講義（骨架預組裝、1v1 家教規則與雙模板）**：`scripts/build_handout_skeleton.mjs`、`tools/handout/SKILL.md`、`rw_template.html`、`speaking_template.html`、`handout_shell.{css,js}`
- **規格文件**：`docs/01_PRODUCT_AND_ARCHITECTURE.md` ～ `docs/05_QA_AND_REVIEW_GUIDE.md`（QA 工具鏈、自動審稿包 `evals/review_latest.md` 與本機維護見 `05`）
- **迭代歷史**：以 `git log --oneline -n 15` 為準，不另維護手寫 `CHANGELOG.md`。

## 3. 產包前聯網選題（今日／平日／週末學習）
- 收到「今日學習／平日學習／週末學習／產包」時，跑完 `generator_lottery.mjs` 後**先暫停**，不可直接寫 `raw_pack.json`。
- 先用 `search_web` 查近期真實新聞／趨勢（避開 `scripts/today_prompt.md` 禁忌清單：**虛構情境 21 天、真實新聞 10 天／有新進展新切角可放行**），整理 **15–20+ 個跨領域候選主題**（科技、商業經濟、科學環境、健康醫療、城市建築、旅遊消費、文化社會、生活娛樂等），**並附上精選推薦搭配**（逐一對應 `R1` / `R2` / `L1` / `L2` / `D1` 或週末各篇，寫明**推薦理由**：為何貼合該模組、文法目標、張力引擎與不撞題）供使用者挑選；僅在使用者明確說「不用查新聞／直接虛構」時才跳過。
- 列新聞來源**只寫乾淨媒體／機構名稱**（如 `ScienceDaily / Nature`、`Forbes`），**嚴禁**貼上 `vertexaisearch.cloud.google.com/grounding-api-redirect/...` 長轉址網址（避免 token 重複跳針）。
- **講義預設輸出純 JSON**：產出講義時先用 `node scripts/build_handout_skeleton.mjs --date YYYY-MM-DD` 預組裝確定性骨架，再寫入 `data/handout/*.json` 並執行 `node scripts/extract_handout_json.mjs` 更新 `manifest.json`（腳本會**自動執行** `scripts/qa/handout_qa.mjs` 與 `extract_review_digest.mjs`；僅在使用者明確要求離線單檔時才以 `scripts/bundle_handout_offline.mjs` 產出 `.html`）。

## 4. 四大工程禁忌（絕不可違反）
1. 頂層 `root.innerHTML` 容器**禁止**加 `.fade-in`（會造成全螢幕閃黑）。
2. **禁止**覆寫 `.hidden { display: none !important; }`（桌面版導覽依賴 Tailwind `lg:flex`）。
3. 所有 `localStorage` 與 `IndexedDB` 讀寫一律包在 `try/catch` 內，且新鍵須登記於 `js/core/storage_registry.js`。
4. 絕不可破壞或清空既有 `state.words` 與 `recentHistory` 結構。

## 5. 驗證與交付
- 修改後必跑：
  ```bash
  node --test --test-reporter=dot tests/*.test.mjs
  node scripts/sync_asset_versions.mjs --check
  ```
- 修改 JS/MJS 檔案請以 `node --check <file>` 確認語法。
- 除非使用者明確要求，**不要主動 `git push`**。
- 使用台灣繁體中文溝通，保留既有與本次修改無關的註解（註解精簡原則：只寫 Why／防呆理由／契約邊界）。
