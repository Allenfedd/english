# 英語實戰 v7.0 文件導覽

> 全站文件採「5 核心檔零重複」架構，每項事實僅存在唯一來源。

## 核心文件
1. **[01_PRODUCT_AND_ARCHITECTURE.md](./01_PRODUCT_AND_ARCHITECTURE.md)**
   - 產品哲學、**30 節點雙軌文法總表（`G01`–`G27` + `M01`–`M03`）**、分層模組檔案地圖（全專案 `<= 700L`）、**23 個 `localStorage` 鍵 + 2 座 IDB 宣告式清冊（`STORAGE_REGISTRY`）**、全站命名對照、備份合併／21 天滑動包同步／Gist 同步、與 4 條工程禁忌。
2. **[02_AI_COACH_AND_RUBRICS.md](./02_AI_COACH_AND_RUBRICS.md)**
   - 三層 Coach System Prompt 規則、模型鏈與額度保護、寫作批改官方 IELTS 5–8.5 Rubric 與前端防幻覺硬規則、3 篇範文校準集規範、各模組互動 AI JSON 契約索引、`customMission` 口說規格。
3. **[03_ROADMAP_BACKLOG.md](./03_ROADMAP_BACKLOG.md)**
   - 暫緩項目規格封存（**A1 120 秒口說錄音轉錄批改＋45 秒縮時重講＋IndexedDB 音檔輪替**）與後續演進筆記。
4. **[04_DAILY_GENERATOR_SPEC.md](./04_DAILY_GENERATOR_SPEC.md)**
   - 每日標準包（R1–R10、生成規則 1–12、交錯波浪難度）與 **週末深讀實戰包（W2/W5 完整 Schema）** 的唯一生成、抽籤與校驗規格。
5. **[05_QA_AND_REVIEW_GUIDE.md](./05_QA_AND_REVIEW_GUIDE.md)**
   - 10 層防學錯語言閘門（`linguistic_gate.mjs` `HARD_FAIL`/`WARN`、`grammar_canon.json`、雙盲考題實測）、講義骨架預組裝器（`build_handout_skeleton.mjs`）、`harper-cli` + `nltk` WordNet 檢查、異模型一鍵審稿包（`evals/review_latest.md`）與維護手冊。

## 自動化索引與測試工具
- **`docs/_CODEMAP.md`**（`< 22 KB`）& **`docs/_CONTRACTS.md`**：由 `gen_codemap.mjs` 與 `gen_contract_audit.mjs` 自動生成之函式行號、工廠契約、四方欄位矩陣與模組→測試反查表。
- **`tools/handout/`**：精簡版 1v1 家教講義技能檔與共用殼層（`SKILL.md`、`handout_shell.{css,js}`、`rw_template.html`、`speaking_template.html`）。
- **`scripts/qa/` & `evals/`**：零 Token 確定性防學錯閘門、WordNet 詞性比對、12 案例回歸基準與自動審稿包（詳見 `05_QA_AND_REVIEW_GUIDE.md`）。
- **`tests/`**：Node `node:test` 全自動回歸與 CI 守衛套件（含 `refactor_export_guard.test.mjs`、`p0_data_safety.test.mjs`、`anti_mislearning_pipeline.test.mjs`、`voice_and_exam_long.test.mjs`、`feature_modules_p1.test.mjs` 等）。
