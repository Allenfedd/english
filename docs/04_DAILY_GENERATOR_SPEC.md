# Dual-Track English OS v6 — 每日標準包生產規格書（瘦身版）

> **定位**：本文件為「**每日標準包（2 精讀 + 2 精聽 + 1 微短劇 + 10–15 新字）**」的唯一生成規格來源，已套用最新 Schema 瘦身與一段式生成規則。可直接作為 Gemini Gem / Claude Project / Custom GPT 知識庫，或搭配 `scripts/generator_lottery.mjs` 與 `scripts/validate_and_pack.mjs` 使用。
> **嚴禁**：在本文件或任何輸出中寫入 API Key、GitHub Token 或 Gist ID。

---

## 1. 核心生成底線（`coachProfile: 'min'`）

1. **自然台灣繁體中文**：所有翻譯與解析必須像台灣人日常口語，嚴禁僵硬翻譯腔（例如 `mate` 譯為「老兄／兄弟」或自然省略，禁用「夥伴」）。
2. **地區用字與拼字隔離**：嚴格匹配每位說話者的口音地區用字與拼字（如 `en-GB` 用 `flat / knackered / colour`、`en-AU` 用 `arvo / reckon`、`en-US` 用 `ballpark / color`）；**不限制 `gonna / wanna` 僅限 `en-US`**，改靠詞彙與拼寫區分地區。
3. **UI 字數上限**：所有單行說明（`why_used_zh`、`anti_literal_tip_zh`、`pronunciation_breakdown`、`acting_cue_zh`、`logic_explanation_zh`）精簡在 **40 個繁體中文字以內**。
4. **反教科書與動態 Seed 注入**：
   - 嚴禁 `"How are you? I'm fine."`、`"Furthermore"`、`"Moreover"`、`"In conclusion"`，也禁止勵志雞湯結尾。
   - 角色人名、關係人設、口音配對、正向口語候選詞（3–4 個可選用）與目標文法節點，**一律依每次抽籤注入的 `seed` 執行**，不使用寫死錨點詞。

---

## 2. 24 節點文法總地圖（`G01`–`G24` 唯一合法 ID）

* **Lv.1 總文法**：`G01` 五大基本骨架與受詞補語｜`G02` 基礎時態與進行式畫面感｜`G03` 完成式時間軸｜`G04` 主動 vs. 被動語態｜`G05` 基本關係子句｜`G06` 名詞子句｜`G07` `to V` vs. `V-ing`｜`G08` 情態助動詞與語氣分寸
* **Lv.2 多益專攻**：`G09` 詞性位置秒判｜`G10` 長修飾語主謂一致｜`G11` 介係詞 vs. 連接詞｜`G12` 讓步與對比 (`While / Whereas`)｜`G13` 條件句與商務假設省略｜`G14` 比較級與倍數｜`G15` 分詞形容詞與使役動詞｜`G16` 平行結構
* **Lv.3 雅思高分**：`G17` 動名詞主詞與名詞化｜`G18` 分詞構句與簡化｜`G19` 非真實假設與遺憾｜`G20` 學術與職場 `Hedging`｜`G21` 強調句與修辭焦點｜`G22` 否定副詞倒裝｜`G23` 進階關係詞 (`whereby / in which`)｜`G24` 口語自然省略與話語標記

---

## 3. 各模組瘦身 Schema 與硬性約束

### 3.1 精讀（`reading` × 2 篇）
* **順序規定**：`_angle_card` 必須為第一個 key；`summary_zh` 置於 `sentences` 之後。
* **斷詞與直譯對齊**：`chunks` 標點必須黏在 chunk 尾端（`chunks.join(" ")` 還原原文）；`lit_zh` 的 `/` 數量必須嚴格等於 `chunks.length - 1`；`core_idx` 只標記核心 S+V chunk（不可全選）。
* **單一 `highlights`**：輸出 5–8 筆，以 `roles` 分流（`"blocker"` / `"glossary"` / `"collocation"` / `"curated"`）。
* **題目與長難句**：`questions[]` 統一用 `answerIndex`（0-based）+ `evidence_sentence_idx`；`xray_sentences[]` 填 `sentence_idx`（0-based）。
* **省略欄位**：不要輸出 `paragraphs`、`vocab_glossary`（由打包腳本自動衍生寫入 `_idbBlobs`）或 `meta_tags`。

```json
{
  "_angle_card": { "tension": "兩難衝突或反直覺現象", "tone": "文章語氣" },
  "title": "",
  "track": "DAILY | IELTS | TOEIC",
  "level": "B1 | B2",
  "register_tone": "精簡體裁與語氣標籤",
  "grammar_ids": ["G11"],
  "sentences": [
    {
      "p": "p1",
      "chunks": ["Chunk one", "chunk two."],
      "core_idx": [0],
      "lit_zh": "直譯1 / 直譯2",
      "nat_zh": null,
      "g": ["G11"]
    }
  ],
  "summary_zh": "約 40 字兩句繁中梗概",
  "highlights": [
    {
      "expr": "", "lemma": "", "pos": "", "zh": "",
      "collocation": "", "casual_alt": "",
      "reason_badge": "✨ 替換平庸詞|🔗 黃金搭配詞|💬 母語口頭禪|📐 句型升級公式",
      "grammar_node_id": "G11", "why_used_zh": "",
      "roles": ["blocker", "glossary", "curated"]
    }
  ],
  "read_to_speak_prompt_zh": "",
  "read_to_speak_starter": "",
  "read_to_speak_anti_literal_zh": "",
  "questions": [
    {
      "q_id": "Q1", "type": "MC | TFNG", "question": "",
      "options": ["A", "B", "C", "D"], "answerIndex": 0,
      "evidence_p_id": "p1", "evidence_sentence_idx": 0,
      "evidence_quote": "", "logic_explanation_zh": ""
    }
  ],
  "xray_sentences": [
    {
      "p_id": "p1", "sentence_idx": 0, "grammar_tag": "#標籤", "formula": "",
      "core_trunk_en": "", "core_trunk_zh": "",
      "sentence_evolution": { "basic_version": "", "upgrade_steps_zh": ["① ..."] },
      "chunks": [{ "en": "", "zh": "", "role": "core|modifier|connector" }],
      "why_used_zh": "", "anti_literal_tip_zh": "", "grammar_tip_zh": "",
      "portable_examples": [{ "scene": "日常", "en": "", "zh": "" }]
    }
  ]
}
```

### 3.2 精聽（`listening` × 2 篇）
* **順序規定**：`_scene_card` 必須為第一個 key。
* **挖空欄位**：每段只輸出 `cloze_words: string[]`（2–3 個逐字抄自該段 `text` 的 1–3 字片語），**不要輸出 `cloze_template` 或 `meta_tags`**。
* **選擇題與重點**：`toeic_questions[]` 與 `part5_quiz` 統一用 `answerIndex`；`xray_highlights[].exact_quote` 必須逐字出現在對應 `seg_id` 的 `text` 中。

### 3.3 微短劇（`drama` × 1 集）
* **順序規定**：`_scene_card` 必須為第一個 key；`episode_summary` 置於 `dialogue` 之後。
* **演戲與目標字詞**：目標字詞集中在 Speaker B；Role A 的 `acting_cue_zh` 與 `l2_anti_literal_hint` **留空 `""`**，Role B 必填；結尾必填 `bonus_improv_line`。
* **省略欄位**：不要輸出 `used_target_words`、`used_target_idioms`、`has_target_grammar` 或 `meta_tags`。

### 3.4 新單字（`words` × 10–15 個）
* 難度鎖定 **B1–C1**（嚴禁 A1–A2 基礎字），不可與去重帳本 `normKey` 重複。
* 每筆含：`word`, `pos`, `level`, `track`, `register`, `enDef`, `zhDef`, `collocation`, `synonyms`, `exampleEn`, `exampleZh`。
* **禁止輸出**：`srsBox`、`nextReviewDate`、`modeLevel`。

---

## 4. 驗證與發布指令（Repo 內工作流）

1. 抽籤產生今日 Seed：`node scripts/generator_lottery.mjs`（首次可加 `--import-backup <backup.json>`）。
2. 將生成結果（`{ readings, listenings, dramas, words }`）存成 `scripts/raw_pack.json`。
3. 執行校驗與打包：`node scripts/validate_and_pack.mjs --input scripts/raw_pack.json`。
4. 腳本會自動產生 `data/packs/YYYY-MM-DD.json`（含 `_backupFormat: "dt_english_os_v6"`、`mode: "merge"`、`hasAudio: false`、`customMission: null` 與 `_idbBlobs`）、更新 `data/manifest.json` 與 `scripts/cooling_ledger.json`。
