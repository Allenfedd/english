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
- **英文講義 v2（1v1 家教規則與雙模板）**：`tools/handout_v2/SKILL.md`、`rw_template_v2.html`、`speaking_template_v2.html`
- **規格文件**：`docs/01_PRODUCT_AND_ARCHITECTURE.md` ～ `docs/04_DAILY_GENERATOR_SPEC.md`
- **迭代歷史**：以 `git log --oneline -n 15` 為準，不另維護手寫 `CHANGELOG.md`。

## 3. 四大工程禁忌（絕不可違反）
1. 頂層 `root.innerHTML` 容器**禁止**加 `.fade-in`（會造成全螢幕閃黑）。
2. **禁止**覆寫 `.hidden { display: none !important; }`（桌面版導覽依賴 Tailwind `lg:flex`）。
3. 所有 `localStorage` 與 `IndexedDB` 讀寫一律包在 `try/catch` 內。
4. 絕不可破壞或清空既有 `state.words` 與 `recentHistory` 結構。

## 4. 驗證與交付
- 修改後必跑：
  ```bash
  node --test tests/phase1_validator.test.mjs tests/phase2_srs_and_merge.test.mjs tests/phase3_4_5_full_loop.test.mjs
  ```
- 修改 JS/MJS 檔案請以 `node --check <file>` 確認語法。
- 除非使用者明確要求，**不要主動 `git push`**。
- 使用台灣繁體中文溝通，保留既有與本次修改無關的註解。
