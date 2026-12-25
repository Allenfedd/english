# 英語實戰 v6.1+ 文件導覽

> 全站文件採「4 核心檔零重複」架構，每項事實僅存在唯一來源。

## 核心文件
1. **[01_PRODUCT_AND_ARCHITECTURE.md](./01_PRODUCT_AND_ARCHITECTURE.md)**
   - 產品哲學、**24 節點文法總表（`G01`–`G24`）**、模組檔案地圖、**20 個儲存鍵總表**、**全站命名 ↔ 底層技術鍵對照表**、備份合併／Gist 同步、與 4 條工程禁忌。
2. **[02_AI_COACH_AND_RUBRICS.md](./02_AI_COACH_AND_RUBRICS.md)**
   - 三層 Coach System Prompt 規則、模型鏈與額度保護、寫作批改官方 IELTS 5–8.5 Rubric 與前端防幻覺硬規則、3 篇範文校準集規範、各模組互動 AI JSON 契約索引、`customMission` 口說規格。
3. **[03_ROADMAP_BACKLOG.md](./03_ROADMAP_BACKLOG.md)**
   - 暫緩項目規格封存（**A1 120 秒口說錄音轉錄批改＋45 秒縮時重講＋IndexedDB 音檔輪替**）與後續演進筆記。
4. **[04_DAILY_GENERATOR_SPEC.md](./04_DAILY_GENERATOR_SPEC.md)**
   - 每日標準包（R1–R10、生成規則 7–11、交錯波浪難度）與 **週末深讀實戰包（W2/W5 完整 Schema）** 的唯一生成與校驗規格。

## 工具與自動化測試
- **`tools/handout_v2/`**：對齊 v6.1+ 欄位與 MS Edge 導讀模式的講義 v2 技能檔（`SKILL.md`、`rw_template_v2.html`、`speaking_template_v2.html`），可直接同步回 Gemini 技能。
- **`tests/`**：Node 22 `node:test` 自動化測試套件（`phase1_validator.test.mjs`、`phase2_srs_and_merge.test.mjs`、`phase3_4_5_full_loop.test.mjs`）。
- **`archive/legacy_tutor/`**：已封存之舊家教 v1 Prompt 與產包腳本。
