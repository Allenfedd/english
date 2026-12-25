# 英語實戰 v6.1+ — 每日標準包與週末深讀包生產規格書

> **定位**：本文件為 **每日標準包（2 精讀 + 2 精聽 + 1 微短劇 + 10–15 新字 + 當日文法改錯）** 與 **週末深讀包（1 長篇閱讀 + 1 長篇聽力）** 的唯一生成與校驗規格來源。
> **嚴禁**：在本文件或任何輸出中寫入 API Key、GitHub Token 或 Gist ID。

---

## 1. 核心生成底線（規則 1–11）

1. **自然台灣繁體中文**：所有翻譯與解析必須像台灣人日常口語，嚴禁僵硬翻譯腔（例如禁用「夥伴」）。
2. **防直譯思考與雙層解析**：點出 Chinglish 地雷，同時提供「道地母語說法 vs. 普通平替」＋「可遷移實戰句型」。
3. **地區用字與拼字隔離（不限縮寫）**：靠真實地區詞彙與拼寫區分說話者，不限制 `gonna` / `wanna` 的口音歸屬。
4. **真實語流與大人感**：拒絕教科書式對稱問答與雞湯結尾；依 `rhythmPlan` 推進對話，單篇最多 1 輪語氣詞開場（2 輪 WARN、≥3 輪 ERROR）。
5. **UI 字數上限**：單行說明欄位（`why_used_zh`、`anti_literal_tip_zh`、`pronunciation_breakdown`、`acting_cue_zh`、`logic_explanation_zh`、`upgrade_steps_zh[]`、`word_order_restore_zh`）精簡在 **40 個繁體中文字以內**。
6. **反教科書與動態 Seed 注入**：角色、口音配對、城市、正向慣用語候選與目標文法節點一律由 `js/shared_matrix.js` 與 `generator_lottery.mjs` 抽籤注入。
7. **字數硬下限（R10）**：
   - `B1`：**260–350 字**｜`B2 / B2+`：**350–480 字**｜`C1`：**450–600 字**（由 `validate_and_pack.mjs` 強制 ERROR 退件）。
8. **長難句 3 步漸進升級（R1）**：
   - `sentence_evolution` 必須包含 `basic_version`（基礎直白）→ `mid_version`（進階過渡，不可與基礎句或原句相同）→ 原文高分句，`upgrade_steps_zh` 固定 2 筆，並附選填 `word_order_restore_zh`（中文語序還原）。
9. **主動回想與當日文法改錯（R2 / R3）**：
   - 每篇精讀必含 3 題 `recall_drills`（第 3 題 `scaffold_en` 可為 `null`）；頂層必含 `grammar_drills` 100% 覆蓋當日 `readings` + `listenings` + `dramas` 的 `grammar_ids` 聯集。
   - 若 `today_seed.targetErrors` 非空，`grammar_drills` + `recall_drills` 合計至少 `>= 30%`（且至少 1–2 題）必須標記 `"source": "error_log"` 與對應 `"e_ref"`，並**換新情境重出（不可照抄 `wrong_en`）**。
10. **螺旋舊字重現（R6）與主題呼應（B5）**：
    - `today_seed.reviewWords`（6–8 個）必須自然穿插：每篇精讀 `>= 2` 個、每篇精聽 `>= 1` 個、微短劇 `>= 1` 個，各模組以 `review_hits: string[]` 回報；**`reviewWords` 絕不可出現在當日新字 `words` 中**。
    - 若有 `inputThemes`，讓 1 篇精讀呼應其中 1 個主題，並附選填 `input_suggestion: { source_id, search_keywords, why_zh }`。
11. **單字品質三分法與辨析（R7）＋ 時間預算（R9）**：
    - `words[].register` 僅允許 `"口語" | "通用" | "正式"`；`synonyms` 最多 2 個且須能直接替換進例句；全包須有 4–6 個單字附 `confusables`（易混詞對照）與選填 `upgrade_from`。
    - 選填 `est_minutes`：平日總計建議 35–55 分鐘（週末上限 60 分鐘），超出僅發 WARN。

---

## 2. 交錯波浪難度矩陣（4 單元滾動佇列）

| 難度階梯 (`difficultyTier`) | Unit 1 | Unit 2 | Unit 3 | Unit 4 | 週末深讀包（`--weekend`） |
|---|---|---|---|---|---|
| **Tier 1｜穩健打底** | R1 `B1` + R2 `B2` | R1 `B1` + R2 `B2` | R1 `B1` + R2 `B2+` | R1 `B2` + R2 `B2` | 閱讀 `B2` ＋ 聽力 `B2` |
| **Tier 2｜進階交錯** | R1 `B1` + R2 `B2` | R1 `B2` + R2 `C1` | R1 `B1` + R2 `B2+` | R1 `B2` + R2 `C1` | 閱讀 `C1` ＋ 聽力 `B2–C1` |
| **Tier 3｜高分衝刺** | R1 `B2` + R2 `B2+` | R1 `B2` + R2 `C1` | R1 `B2` + R2 `B2+` | R1 `B2+` + R2 `C1` | 閱讀 `C1` ＋ 聽力 `C1` |

---

## 3. 每日標準包 Schema（v6.1+）

### 3.1 精讀（`readings[]` × 2）
```json
{
  "_angle_card": { "tension": "", "tone": "" },
  "title": "",
  "track": "DAILY | IELTS | TOEIC",
  "level": "B1 | B2 | B2+ | C1",
  "est_minutes": 12,
  "register_tone": "",
  "grammar_ids": ["G11"],
  "review_hits": ["commuter", "amend"],
  "input_suggestion": { "source_id": "npr_planet_money", "search_keywords": "transit pricing", "why_zh": "" },
  "sentences": [
    { "p": "p1", "chunks": ["Chunk 1", "chunk 2."], "core_idx": [0], "lit_zh": "直譯1 / 直譯2", "nat_zh": null, "g": ["G11"] }
  ],
  "summary_zh": "",
  "highlights": [
    { "expr": "", "lemma": "", "pos": "", "zh": "", "collocation": "", "casual_alt": "", "reason_badge": "", "grammar_node_id": "G11", "why_used_zh": "", "roles": ["blocker", "glossary", "curated"] }
  ],
  "read_to_speak_prompt_zh": "",
  "read_to_speak_starter": "Honestly, I think [你的立場] because [具體原因].",
  "read_to_speak_anti_literal_zh": "",
  "read_to_speak_models": {
    "casual": { "en": "兩句以內、每句 ≤ 14 字的自然口語示範。", "moves": ["立場", "舉例"] },
    "exam": { "en": "高分結構化示範。", "used_collocations": ["搭配詞1"], "moves": ["讓步", "觀點", "例證"] }
  },
  "questions": [
    { "q_id": "Q1", "type": "MC | TFNG", "question": "", "options": ["A", "B", "C", "D"], "answerIndex": 0, "evidence_p_id": "p1", "evidence_sentence_idx": 0, "evidence_quote": "", "logic_explanation_zh": "" }
  ],
  "xray_sentences": [
    {
      "p_id": "p1", "sentence_idx": 0, "grammar_tag": "#標籤", "formula": "",
      "core_trunk_en": "", "core_trunk_zh": "",
      "sentence_evolution": {
        "basic_version": "基礎直白句",
        "mid_version": "進階過渡句（必填且異於前後）",
        "upgrade_steps_zh": ["① 基礎→進階升級點", "② 進階→原句升級點"],
        "word_order_restore_zh": "選填：中英倒裝語序還原提示"
      },
      "chunks": [{ "en": "", "zh": "", "role": "core|modifier|connector" }],
      "why_used_zh": "", "anti_literal_tip_zh": "", "grammar_tip_zh": "",
      "portable_examples": [{ "scene": "日常", "en": "", "zh": "" }]
    }
  ],
  "recall_drills": [
    {
      "r_id": "R1", "sentence_idx": 0,
      "prompt_zh": "取自 nat_zh 自然整句中譯",
      "scaffold_en": "Because of ___, regulars rarely ___.",
      "answer_en": "逐字等於 sentences[sentence_idx].chunks.join(' ')",
      "key_chunks": ["Because of ...", "rarely ..."],
      "grammar_id": "G11", "source": "bank | error_log", "e_ref": null
    }
  ]
}
```

### 3.2 精聽（`listenings[]` × 2）與微短劇（`dramas[]` × 1）
- 維持既有 `_scene_card`、`segments[].cloze_words`、`toeic_questions`、`ielts_notes`、`xray_highlights`、`real_life_uses`、`connected_speech`、`turning_points` 與 `dialogue` 結構，新增選填 `est_minutes` 與 `review_hits: string[]`。

### 3.3 當日連動文法改錯（頂層 `grammar_drills[]`，R3）
```json
[
  {
    "grammar_id": "G11",
    "logic_zh": "70字內底層邏輯",
    "mnemonic_zh": "25字內一句話記憶口訣",
    "linked_refs": [{ "module": "reading", "index": 0, "sentence_idx": 4 }],
    "items": [
      { "type": "fix", "wrong_en": "", "error_span": "逐字存在於 wrong_en", "correct_en": "", "why_zh": "", "source": "bank|error_log", "e_ref": null },
      { "type": "choose", "stem_en": "含 ___ 挖空句", "options": ["A","B","C","D"], "answerIndex": 0, "why_zh": "", "source": "bank", "e_ref": null },
      { "type": "rewrite", "source_en": "", "target_pattern": "", "answer_en": "", "why_zh": "", "source": "bank", "e_ref": null }
    ]
  }
]
```

### 3.4 新單字（`words[]` × 10–15，R7）
- 必填：`word`, `pos`, `level`, `track`, `register`（`"口語" | "通用" | "正式"`）, `enDef`, `zhDef`, `collocation`, `synonyms`（≤ 2 且可直接替換進 `exampleEn`）, `exampleEn`, `exampleZh`。
- 選填（全包至少 4–6 字附 `confusables`）：
  - `confusables`: `[{ "word": "", "diff_zh": "", "wrong_en": "", "right_en": "" }]`
  - `upgrade_from`: `"平庸講法"`

---

## 4. 週末深讀實戰包 Schema（`--weekend`，W2 / W5）

### 4.1 長篇閱讀（`longReadings[]`）
- `examType`: `"ielts_long"`（**650–900 字**）或 `"toeic_multi"`（**500–750 字**且 `passages.length >= 2`）。
- 必填：`title`, `level`（`B2 | C1`）, `time_limit_min`（預設 `20`）, `passages[]`（每篇 `{ label, paragraphs[] }`）, `questions[]`（**6–8 題**）。
- 題型要求：
  - `ielts_long` 必含 `>= 1` 題 `type: "match_heading"`（附 `headingPool: string[]`、`targetParagraphIdx`）與 `>= 1` 題 `type: "tfng"`。
  - `toeic_multi` 必含 `>= 1` 題 `type: "multi_passage"` 且 `evidenceRefs: [{ passageIndex, quote }]` 長度 `>= 2`。
- 證據嚴格校驗：所有 `evidenceQuote` / `evidenceRefs[].quote` 與 `keySentences[].sentence` 必須逐字存在於對應段落中。
- 選填：`weekReviewWords: string[]`、`highlights[]`、`keySentences[]`（支援選填 `sentence_evolution`）。

### 4.2 長篇聽力（`longListenings[]`）
- `examType`: `"toeic_sets"` | `"ielts_long"` | **`"ielts_monologue"`（單人 450–600 字、6–8 段演講／簡報）**。
- 合計字數：**330–650 字**。
- 填空題 `type: "blank"` 必填 `answerText` 與 `acceptedVariants: string[]`（嚴格正規化比對）。
- 支援 `xray_highlights`（`signpost` / `trap`）與 `weekReviewWords: string[]`。

---

## 5. 一鍵操作指令（`scripts/pack.mjs`）
```bash
node scripts/pack.mjs 今日學習 [--import-state '<JSON或檔案>'] [--tier 1|2|3]
node scripts/pack.mjs 週末學習 [--import-state '<JSON或檔案>'] [--tier 1|2|3]
```
- 第一次執行產出 `scripts/today_prompt.md`；將 AI 回傳 JSON 存為 `scripts/raw_pack.json` 後再執行一次即自動校驗、打包並清理暫存。
