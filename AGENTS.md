# AGENTS.md — 英語實戰 v6.1+（AI 開發協作規範）

> 本檔為所有 AI 模型（Carbon / Neon / Flash）的共同常駐規範。保持精簡，勿重複貼長規格。

## 1. 省額度定位原則（最重要）
- **禁止整檔讀取**大型檔案：`js/core.js`、`js/reading.js`、`js/listening.js`、`js/speaking.js`、`js/drama.js`、`js/grammar.js`、`js/voice.js`、`js/vocab.js`。
- 找函式或改功能前，**先讀 [docs/_CODEMAP.md](docs/_CODEMAP.md)** 或用 `rg -n "<關鍵字>" js/ scripts/` 定位精確行號，再用 `view_file` 只讀目標前後片段。
- 每次修改 `js/*.js` 或 `scripts/*.mjs` 完成後，順手執行：
  ```bash
  node scripts/gen_codemap.mjs
  node scripts/gen_contract_audit.mjs
  ```
  更新最新索引與系統契約活規格（純本機腳本、0 AI 額度）。

### 五條省額度讀檔規約（Phase C2）
1. **先查表再讀檔**：第一步只讀 `docs/_CODEMAP.md`（含函式 `Lstart-Lend` 與工廠表）及 `docs/_CONTRACTS.md` 第 7 節（模組→測試反查表），禁止盲開多個原始檔。
2. **UI 與邏輯嚴格分流**：改版面／文案／按鈕樣式只開 `*_render.js` 或 `core_ui.js`；改狀態／AI 參數／計分邏輯禁止打開 `*_render.js`。
3. **精準區間讀取**：對標記 `[LARGE]` 或超過 800 行的檔案，一律依 `_CODEMAP.md` 的 `Lstart-Lend` 切片讀取，嚴禁整檔讀入。
4. **改 Prompt 不讀演算法**：微調每日／週末產包規則只讀 `scripts/prompts/*.md` 與 `scripts/validate_and_pack.mjs` 對應驗證函式，不必讀 `generator_lottery.mjs` 抽籤邏輯。
5. **先跑局部測試再跑全量**：改完先依 `_CONTRACTS.md` 反查表跑對應單一測試檔，最後收口才跑一次 `node --test tests/*.test.mjs`。

## 2. 專案核心品質入口（單一事實來源）
- **每日／週末產包 Prompt**：`scripts/prompts/daily_pack.md`、`scripts/prompts/weekend_pack.md`（抽籤與組裝：`scripts/generator_lottery.mjs`）
- **產包校驗器（R1–R10 / W5）**：`scripts/validate_and_pack.mjs`
- **寫作批改 Rubric 與防幻覺**：`js/writing_coach.js`
- **英文講義（1v1 家教規則與雙模板）**：`tools/handout/SKILL.md`、`rw_template.html`、`speaking_template.html`
- **規格文件**：`docs/01_PRODUCT_AND_ARCHITECTURE.md` ～ `docs/05_QA_AND_REVIEW_GUIDE.md`（QA 工具鏈、自動審稿包 `evals/review_latest.md` 與本機維護見 `05`）
- **迭代歷史**：以 `git log --oneline -n 15` 為準，不另維護手寫 `CHANGELOG.md`。

## 3. 產包前聯網選題（今日／平日／週末學習）
- 收到「今日學習／平日學習／週末學習／產包」時，跑完 `generator_lottery.mjs` 後**先暫停**，不可直接寫 `raw_pack.json`。
- 先用 `search_web` 查近期真實新聞／趨勢（避開 `scripts/today_prompt.md` 禁忌清單：**虛構情境 21 天、真實新聞 10 天／有新進展新切角可放行**），整理 **15–20+ 個跨領域候選主題**（科技、商業經濟、科學環境、健康醫療、城市建築、旅遊消費、文化社會、生活娛樂等），**並附上精選推薦搭配**（逐一對應 `R1` / `R2` / `L1` / `L2` / `D1` 或週末各篇，寫明**推薦理由**：為何貼合該模組、文法目標、張力引擎與不撞題）供使用者挑選；僅在使用者明確說「不用查新聞／直接虛構」時才跳過。
- 列新聞來源**只寫乾淨媒體／機構名稱**（如 `ScienceDaily / Nature`、`Forbes`），**嚴禁**貼上 `vertexaisearch.cloud.google.com/grounding-api-redirect/...` 長轉址網址（避免 token 重複跳針）。
- **講義預設輸出純 JSON**：產出講義時預設只寫入 `data/handout/*.json` 並執行 `node scripts/extract_handout_json.mjs` 更新 `manifest.json`（腳本會**自動執行** `scripts/qa/handout_qa.mjs` 含本機 `tools/bin/harper-cli.exe` 離線文法檢查與 `nltk` WordNet 詞性檢查，看到 `[QA REPORT]` 請逐項覆核修正；僅在使用者明確要求離線單檔時才另外產出 `.html`）。

## 4. 四大工程禁忌（絕不可違反）
1. 頂層 `root.innerHTML` 容器**禁止**加 `.fade-in`（會造成全螢幕閃黑）。
2. **禁止**覆寫 `.hidden { display: none !important; }`（桌面版導覽依賴 Tailwind `lg:flex`）。
3. 所有 `localStorage` 與 `IndexedDB` 讀寫一律包在 `try/catch` 內。
4. 絕不可破壞或清空既有 `state.words` 與 `recentHistory` 結構。

## 5. 驗證與交付
- 修改後必跑：
  ```bash
  node --test tests/phase1_validator.test.mjs tests/phase2_srs_and_merge.test.mjs tests/phase3_4_5_full_loop.test.mjs
  ```
- 修改 JS/MJS 檔案請以 `node --check <file>` 確認語法。
- 除非使用者明確要求，**不要主動 `git push`**。
- 使用台灣繁體中文溝通，保留既有與本次修改無關的註解。
