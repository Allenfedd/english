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
   - `sentence_evolution` 必須包含 `basic_version`（基礎直白）→ `mid_version`（**結構／子句層級升級**，不可僅換同義字，且異於前後）→ 原文高分句，`upgrade_steps_zh` 固定 2 筆，並附選填 `word_order_restore_zh`（中文語序還原）。
9. **主動回想與當日文法改錯（R2 / R3 / R4）**：
   - 每篇精讀必含 3 題 `recall_drills`：`prompt_zh` 為自然整句繁中（**嚴禁出現 `/`**）、`key_chunks` 為 2–4 個多字語塊、Q1/Q2 `scaffold_en` 必含 `___`、Q3 `scaffold_en` 設為 `null`；至少 2 題與 `xray_sentences` 重疊。
   - 頂層必含 `grammar_drills` 100% 覆蓋當日 `readings` + `listenings` + `dramas` 的 `grammar_ids` 聯集（`logic_zh <= 70`、`mnemonic_zh` 建議 8–16 字金句、硬上限 25 字、`why_zh <= 45`）。
   - 若 `today_seed.targetErrors` 非空，`grammar_drills` + `recall_drills` 合計至少須覆蓋 `min(targetErrors.length, 3)` 個**不重複 `e_ref`**（標記 `"source": "error_log"`），並**針對台灣學習者中翻英底層根因，在全新主題／主詞／動詞情境重出（不可照抄 `wrong_en`）**。
10. **螺旋舊字重現（R6）與主題呼應（B5）**：
    - `today_seed.reviewWords`（6–8 個）必須自然穿插：每篇精讀 `>= 2` 個、每篇精聽 `>= 1` 個、微短劇 `>= 1` 個，各模組以 `review_hits: string[]` 回報；**`reviewWords` 絕不可出現在當日新字 `words` 中**。
    - 若有 `inputThemes`，讓 1 篇精讀呼應其中 1 個主題，並附選填 `input_suggestion: { source_id, search_keywords, why_zh }`。
11. **單字品質三分法與辨析（R7）＋ 讀轉說雙示範（R5）＋ 時間預算（R9）**：
    - `words[].register` 僅允許 `"口語" | "通用" | "正式"`；`synonyms` 為 0–2 個且須能**語法無縫替換進 `exampleEn`**（無真正可替換者留空 `""`）；全包至少 4 個單字附 `confusables`（`diff_zh <= 60`）與選填 `upgrade_from`。
    - `read_to_speak_models.exam.en` 須為 2–3 句（28–50 字）結構化高分示範，且 `used_collocations[]` 每項都必須實際出現在 `models.exam.en` 內。
    - 選填 `est_minutes`：平日總計建議 35–55 分鐘（週末上限 60 分鐘），超出僅發 WARN。
12. **教學句安全契約（`TEACHING-SENTENCE SAFETY`）**：
    - 教學示範句（`xray_sentences`、`recall_drills`、`grammar_drills`、`read_to_speak_models.exam`）與 `formula` 須使用標準無爭議句型且時間片語與時態相配（如 `By + 過去時間點` 多配過去完成式或狀態）；口語／地區用法須於解析註明；禁用「考試最愛考／高分必備／出現頻率最高／必考」等無法查證話術（詳見 `scripts/prompts/daily_pack.md`）。

---

## 2. 交錯波浪難度矩陣（4 單元滾動佇列）

| 難度階梯 (`difficultyTier`) | Unit 1 | Unit 2 | Unit 3 | Unit 4 | 週末深讀包（`--weekend`） |
|---|---|---|---|---|---|
| **Tier 1｜穩健打底** | R1 `B1` + R2 `B2` | R1 `B1` + R2 `B2` | R1 `B1` + R2 `B2+` | R1 `B2` + R2 `B2` | 閱讀 `B2` ＋ 聽力 `B2` |
| **Tier 2｜進階交錯** | R1 `B1` + R2 `B2` | R1 `B2` + R2 `C1` | R1 `B1` + R2 `B2+` | R1 `B2` + R2 `C1` | 閱讀 `C1` ＋ 聽力 `B2–C1` |
| **Tier 3｜高分衝刺** | R1 `B2` + R2 `B2+` | R1 `B2` + R2 `C1` | R1 `B2` + R2 `B2+` | R1 `B2+` + R2 `C1` | 閱讀 `C1` ＋ 聽力 `C1` |

### 2.1 產前聯網搜題菜單（離線包專用：真實時事 × 抽籤骨架）
- 每次啟動 `平日學習` 或 `假日／週末學習` 時，先執行一次聯網搜尋（近 7–14 天），整理 **16–20 則** 去重、適合延伸口說與出國實戰的精選時事菜單（支援「再搜一批／指定分類補搜」，並保留 `0｜全走隨機抽籤` 逃生口）。
- **無付費牆主力白名單**（取代易受付費牆阻擋的 `NYT` / `The Economist`）：
  - 國際／財經／制度：`AP News`、`Reuters`、`BBC News`、`The Conversation`、`NHK World`
  - 生活／旅遊／奇聞／科普：`NPR`、`The Guardian`、`BBC Future`、`Smithsonian Magazine`、`ABC News Australia`、`CBC News Canada`、`Ars Technica`、`Vox`
- **平日包「4+1 雙時事」分配**（只挑 1 則時自動退回 3+2）：
  - `R1 (DAILY)` ＋ **自動配對的 1 篇聽力** ＋ `D1 (微短劇)` ＝ **主線時事 #1**（旅遊／生活／文化／消費 → 配 **`L2 CASUAL`**；職場／商業／制度／政策 → 配 **`L1 TOEIC`**），同時保留抽籤引擎指派的口音、人設、張力引擎、結尾變體、文法節點與螺旋舊字。
  - `R2 (IELTS)` ＝ **副線時事 #2**（科技／研究／國際議題）。
  - 另一篇未被佔用的聽力 ＝ **保留隨機抽籤**，確保口音與非白領職場場景不偏食。
- **週末深讀包**：由使用者挑 **1 則重量級事件**，以 `--topic` 100% 貫穿長篇閱讀、長篇聽力與可選延伸微短劇／口說。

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
    "casual": { "en": "兩句以內、每句 ≤ 14 字的自然口語示範。", "moves": ["直覺反應", "生活例子"] },
    "exam": { "en": "28-50字結構化高分示範（實際用上 used_collocations）。", "used_collocations": ["搭配詞1"], "moves": ["讓步", "觀點", "機制"] }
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
        "mid_version": "結構升級過渡句（必填且異於前後）",
        "upgrade_steps_zh": ["① 基礎→進階結構升級點", "② 進階→原句修辭升級點"],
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
      "prompt_zh": "取自 nat_zh 自然整句中譯（禁止 /）",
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
    "mnemonic_zh": "8-16字金句口訣（硬上限25字）",
    "linked_refs": [{ "module": "reading", "index": 0, "sentence_idx": 4 }],
    "items": [
      { "type": "fix", "wrong_en": "", "error_span": "逐字存在於 wrong_en", "correct_en": "", "why_zh": "45字內", "source": "bank|error_log", "e_ref": null },
      { "type": "choose", "stem_en": "含 ___ 挖空句", "options": ["A","B","C","D"], "answerIndex": 0, "why_zh": "45字內", "source": "bank", "e_ref": null },
      { "type": "rewrite", "source_en": "", "target_pattern": "", "answer_en": "", "why_zh": "45字內", "source": "bank", "e_ref": null }
    ]
  }
]
```

### 3.4 新單字（`words[]` × 10–15，R7）
- 必填：`word`, `pos`, `level`, `track`, `register`（`"口語" | "通用" | "正式"`）, `enDef`, `zhDef`, `collocation`, `synonyms`（0–2 個可直接替換進 `exampleEn`，無則留空 `""`）, `exampleEn`, `exampleZh`。
- 選填（全包至少 4 字附 `confusables`）：
  - `confusables`: `[{ "word": "", "diff_zh": "60字內", "wrong_en": "", "right_en": "" }]`
  - `upgrade_from`: `"平庸講法"`

---

## 4. 週末深讀實戰包 Schema（`--weekend`，W2 / W5）

### 4.1 長篇閱讀（`longReadings[]`）
- `examType`: `"ielts_long"`（**650–900 字**）或 `"toeic_multi"`（**500–750 字**且 `passages.length >= 2`）。
- 題型與證據：`ielts_long` 必含 `>= 1` 題 `match_heading`（`options` 與 `headingPool` 均放標題池、`targetParagraphIdx`）與 `>= 1` 題 `tfng`；`toeic_multi` 必含 `>= 1` 題 `multi_passage` 且 `evidenceRefs.length >= 2`。所有 `evidenceQuote` / `evidenceRefs[].quote` / `keySentences[].sentence` 必須逐字存在於 `passages[].paragraphs[]`。

```json
{
  "title": "",
  "examType": "ielts_long | toeic_multi",
  "level": "B2 | C1",
  "time_limit_min": 20,
  "est_minutes": 25,
  "weekReviewWords": ["commuter", "amend"],
  "passages": [{ "label": "Document 1 / Passage A", "paragraphs": ["Paragraph 1...", "Paragraph 2..."] }],
  "paragraphGistsZh": ["第一段主旨", "第二段主旨"],
  "questions": [
    {
      "id": "Q1", "type": "mcq | tfng | match_heading | multi_passage",
      "prompt": "題幹英文（欄位名必為 prompt）",
      "options": ["A", "B", "C", "D"],
      "headingPool": ["(僅 match_heading 必填)"],
      "targetParagraphIdx": 0,
      "answerIndex": 0,
      "evidenceQuote": "逐字原文摘錄",
      "evidenceRefs": [{ "passageIndex": 0, "quote": "跨篇定位1" }, { "passageIndex": 1, "quote": "跨篇定位2" }],
      "explanationZh": "解析", "evidenceBreakdown": "誘答拆解"
    }
  ],
  "keySentences": [{ "sentence": "逐字原句", "zh": "自然翻譯", "grammar": "核心文法", "tip": "拆解重點" }]
}
```

### 4.2 長篇聽力（`longListenings[]`）
- `examType`: `"toeic_sets"` | `"ielts_long"` | **`"ielts_monologue"`（單人 450–600 字、6–8 段演講／簡報）**；合計字數 **330–650 字**；所有題型一律包裝於 `sets[]` 內。
- 填空題 `type: "blank"` 必填 `answerText` 與 `acceptedVariants: string[]`（嚴格正規化比對）。

```json
{
  "title": "",
  "examType": "toeic_sets | ielts_long | ielts_monologue",
  "level": "B2 | C1",
  "est_minutes": 20,
  "weekReviewWords": ["commuter"],
  "sets": [
    {
      "setIndex": 1, "contextLabel": "Section 4 Briefing",
      "speakers": [{ "name": "Dr. Patel", "role": "Urban Planner", "accent": "en-GB" }],
      "segments": [{ "seg_id": "s1", "speaker": "Dr. Patel", "text": "Verbatim transcript...", "zh": "自然繁中翻譯" }],
      "questions": [
        { "id": "Q1", "type": "blank", "prompt": "The city plans to cut ___ by 20%.", "answerText": "emissions", "acceptedVariants": ["carbon emissions"], "explanationZh": "" },
        { "id": "Q2", "type": "mcq", "prompt": "What is the main concern?", "options": ["A", "B", "C"], "answerIndex": 1, "explanationZh": "" }
      ]
    }
  ],
  "xray_highlights": [{ "seg_id": "s1", "type": "signpost | trap", "exact_quote": "逐字摘錄", "note_zh": "" }],
  "keySentences": [{ "sentence": "逐字原句", "zh": "", "tip": "" }]
}
```

### 4.3 Exam Strategy Layer 增修欄位（v6.2）
- **統一 `trap_type` 列舉（13 值）**：`paraphrase | verbatim_lure | similar_sound | self_correction | not_given_overreach | extreme_word | partial_match | wrong_speaker | wrong_time | opposite | word_limit | grammar_fit | time_pressure`。
- **週末長篇題目新增欄位**（`longReadings[].questions[]`、`longListenings[].sets[].questions[]`）：
  - `strategy_card_id`：對應 `data/strategy_cards.json` 卡片 ID（本週焦點卡占比建議 `>= 70%`）。
  - `trap_type`：13 列舉之一。
  - `time_budget_sec`：單題配速秒數（全卷加總與 `time_limit_min * 60` 偏差 `<= 20%`）。
  - `distractor_rationale`：`[{ "option_idx": 0, "why_tempting_zh": "..." }]`（數量須等於 `options.length - 1`）。
  - `paraphrase_pair`（選填）：`{ "text_quote": "逐字原文", "option_phrase": "正確選項改寫" }`（`text_quote` 須逐字出現於原文）。
  - `ng_reason_zh`：當 TFNG 答案為 `NOT GIVEN` 時必填；非 NG 題則須有 `evidenceQuote` 或 `evidenceRefs`。
- **週間策略快練**（當 `seed.strategyFlashDay === true`，附於 `readings[0].strategy_flash`）：
  ```json
  "strategy_flash": {
    "strategy_card_id": "I-R-01",
    "items": [
      { "q_id": "F1", "stem": "...", "options": ["...", "...", "..."], "answerIndex": 0, "trap_type": "paraphrase", "explain_zh": "≤45字台灣口語解析" }
    ]
  }
  ```

- **自訂主題延伸（v6.2+）**：
  - 平日 R1 或週末 `longReadings[]` 使用 `--topic`（或前端填入自訂主題／貼上外媒文章）時，自動標記 `_isCustom: true` 與 `_customTopic`。
  - 週末 `--topic` 可選填一併輸出 `dramas[]`（**10 輪 5-Beat 延伸微短劇**，B1 為 8 輪 / A2+ 為 6 輪，含 `beat_zh`、`_extEp`、`_extHistory`、`_extBrief` → 寫入 `recentHistory.drama[]`）與 `speakingExtensions[]`（3 關延伸口說、`3 主攻 + 2 加分` → 寫入 `recentHistory.speaking[]`，不覆蓋頂層 `customMission`），兩者皆以 `_isExtension: true` 與 `_sourceTitle` 連結來源文章。
  - 延伸微短劇支援「分集續拍（EP 1 → EP 2 → EP 3）」：每集自帶 `_extEp` 與 `_extHistory`（近 3 集摘要），不污染 `state.sitcomHistory`；前端續拍時會鎖定原角色與口音、跳過隨機多樣性指令並防範同標題覆蓋。

---

## 5. 標準產包與講義管線指令（v7.0，已淘汰 `scripts/pack.mjs`）

1. **抽籤與產生 Prompt**（內建 21 天滑動 `AVOID_WORDS` 上限 100 詞、同 Category 禁忌清單過濾與 `data/grammar_canon.json` 規則注入）：
   ```bash
   node scripts/generator_lottery.mjs [--weekend] [--topic "主題"] [--tier 1|2|3] [--import-state '<JSON或檔案>']
   ```
   產出 `scripts/today_prompt.md`（若需聯網選題，此時暫停提供 15–20+ 候選主題與推薦搭配）。
2. **校驗與打包**（含 R1–R10 / W2–W5、代回實測、`scripts/qa/linguistic_gate.mjs` `HARD_FAIL` 阻斷／`WARN` 提醒）：
   ```bash
   node scripts/validate_and_pack.mjs [--weekend]
   ```
   將 `scripts/raw_pack.json` 驗證無誤後寫入 `data/packs/` 並更新 `data/manifest.json`。
3. **講義骨架預組裝與自動 QA**：
   ```bash
   node scripts/build_handout_skeleton.mjs --date YYYY-MM-DD
   # AI 家教依 tools/handout/SKILL.md 填寫語感與解說槽位後寫入 data/handout/*.json
   node scripts/extract_handout_json.mjs
   ```
   （若使用者明確要求離線單檔 HTML，再執行 `node scripts/bundle_handout_offline.mjs`。）
