# 系統契約與 AI Prompt 總覽（自動產生，勿手改）

> 由 `node scripts/gen_contract_audit.mjs` 自動生成（純本機腳本、0 AI 額度）。
> **怎麼用這份文件**：拿它即可跟任何 AI/Agent 討論架構、欄位連動與衝擊分析。
> - 查設計理念／評分規則（Why）：`docs/01_PRODUCT_AND_ARCHITECTURE.md` ～ `docs/04_DAILY_GENERATOR_SPEC.md`
> - 查單一函式精確行號（Where）：`docs/_CODEMAP.md`

## 1. 檔案規模與行數對照

| 檔案 | 行數 | 大小 | 職責說明 |
|---|---:|---:|---|
| `js/chunk_srs.js` | 628 | 26.7 KB | 語塊 SRS 間隔重複引擎（SM-2、Leech 暫停、每日配額） |
| `js/config.js` | 179 | 5.5 KB | 集中設定檔（CEFR 難度檔、鷹架檔、模組開關、API 調校與配額） |
| `js/core.js` | 5574 | 254.9 KB | 核心狀態、localStorage/IDB、Gist 同步、callGeminiJSON 封裝、備份合併 |
| `js/data.js` | 647 | 53.8 KB | 靜態種子資料與文法節點定義（G01–G24） |
| `js/drama.js` | 2339 | 112.3 KB | 情境微劇模組（角色扮演、L2 反直譯提示、成語獎勵） |
| `js/extensive_input.js` | 434 | 19.6 KB | 泛讀/泛聽額外輸入推薦 |
| `js/grammar.js` | 2150 | 111.8 KB | 文法地圖與練習引擎（G01–G24、錯誤日誌、grammar_drills） |
| `js/listening.js` | 3383 | 167.4 KB | 精聽模組（3 階段、TOEIC/IELTS/CASUAL、X-Ray、TTS 播放） |
| `js/reading.js` | 4190 | 221.2 KB | 精讀模組（3 階段、Recall Drills、Read-to-Speak、長篇分流） |
| `js/shared_matrix.js` | 246 | 16.5 KB | 單一事實來源（口音區域鎖、主題/衝突/角色矩陣） |
| `js/speaking.js` | 2325 | 118.5 KB | 口說模組（自由對練、customMission、語音輸入整合） |
| `js/strategy.js` | 988 | 41.6 KB | v6.2 考試策略層（20 張策略卡、計時訓練、快閃） |
| `js/vocab.js` | 1809 | 93.7 KB | 單字庫與複習 UI（state.words、詞彙統計） |
| `js/voice.js` | 2095 | 85.7 KB | 語音合成與配音選角（系統 TTS + Gemini TTS 快取） |
| `js/weekend.js` | 321 | 17.8 KB | 週末深讀/長篇精聽入口與狀態整合 |
| `js/writing_coach.js` | 754 | 37.4 KB | 寫作批改教練（IELTS 5–8.5 Rubric、防幻覺校驗） |
| `scripts/gen_codemap.mjs` | 542 | 15.0 KB | 自動產生 docs/_CODEMAP.md 函式行號索引 |
| `scripts/gen_contract_audit.mjs` | 509 | 22.0 KB | 自動產生 docs/_CONTRACTS.md 活規格與契約偏移報告 |
| `scripts/generator_lottery.mjs` | 1098 | 65.3 KB | 每日／週末產包 Prompt 生成與冷卻抽籤引擎 |
| `scripts/pack.mjs` | 110 | 4.5 KB | 打包輔助入口 |
| `scripts/validate_and_pack.mjs` | 1565 | 72.2 KB | 產包校驗器（R1–R10、W2/W5、ielts_notes）與打包寫入 |
| `tools/handout_v2/SKILL.md` | 520 | 43.4 KB | 英文講義 v2 家教生成技能與防幻覺規範 |

## 2. 功能設定、難度檔與儲存鍵

### 2.1 `js/config.js` — 模組開關（`MODULE_REGISTRY` L117–L126）

| 模組 | 啟用 | 位置 | 允許 A2+ |
|---|---|---|---|
| `reading` | ✓ | `primary` | ✓ |
| `listening` | ✓ | `primary` | ✓ |
| `drama` | ✓ | `primary` | ✓ |
| `vocab` | ✓ | `primary` | ✗ |
| `grammar` | ✓ | `primary` | ✗ |
| `writing` | ✓ | `primary` | ✓ |
| `speaking_pro` | ✗ | `advanced_drawer` | ✓ |
| `exam` | ✗ | `advanced_drawer` | ✓ |

### 2.2 `js/config.js` — CEFR 難度檔（`LEVEL_PROFILES` L6–L79）

| 等級 | 字數範圍 | 句長目標 | 語域 | 預設鷹架 | thinkingLevel | maxTokens |
|---|---|---|---|---|---|---:|
| `A2+` | 120–180 | 8–13 | `everyday_clear` | `full` | `low` | 8192 |
| `B1` | 260–350 | 12–18 | `general_workplace` | `structure` | `medium` | 12288 |
| `B2` | 350–480 | 15–24 | `editorial_workplace` | `highlight` | `medium` | 16384 |
| `B2+` | 350–480 | 16–25 | `editorial_workplace` | `highlight` | `medium` | 16384 |
| `C1` | 450–600 | 17–26 | `academic_nuanced` | `highlight` | `medium` | 16384 |
| `C1_PRO` | 450–600 | 18–28 | `ielts_high_band` | `highlight` | `medium` | 16384 |

### 2.3 `js/config.js` — API 調校（`API_TUNING` L128–L143）

- `enableDecision2`: `false`（預設關閉避免 v1beta 404）
- `dailyLimits`: `newSaved=12` / `reviewed=25`
- `thinkingLevels`: `drama=medium` · `listening=medium` · `lookupLayer4Budget=0`

### 2.4 `localStorage` / 儲存鍵常數（自動掃描）

| 常數名 | 實際鍵名 | 位置 |
|---|---|---|
| `STORAGE_KEY` | `dual_track_english_os_v6` | `js/core.js:L5` |
| `API_KEY_STORAGE` | `dual_track_gemini_api_key` | `js/core.js:L6` |
| `LOADED_PACKS_KEY` | `dt_loaded_packs` | `js/core.js:L8` |
| `GIST_ID_KEY` | `dt_gist_sync_id` | `js/core.js:L9` |
| `GIST_TOKEN_KEY` | `dt_gist_sync_token` | `js/core.js:L10` |
| `GIST_LAST_SYNC_KEY` | `dt_gist_last_sync` | `js/core.js:L11` |
| `ERROR_LOG_KEY` | `dt_error_log` | `js/core.js:L13` |
| `CHUNK_SRS_KEY` | `dt_chunk_srs` | `js/core.js:L14` |
| `INPUT_LOG_KEY` | `dt_input_log` | `js/core.js:L15` |
| `OUTPUT_LOG_KEY` | `dt_output_log` | `js/core.js:L16` |
| `DATA_LS_FALLBACK_PREFIX` | `dt_blob_fb_` | `js/core.js:L340` |
| `WORD_CACHE_KEY` | `dt_word_cache` | `js/core.js:L1027` |
| `GRAMMAR_VAULT_KEY` | `dt_grammar_vault` | `js/core.js:L1232` |
| `IDIOM_VAULT_KEY` | `dt_idiom_vault` | `js/core.js:L1233` |
| `GRAMMAR_MAP_STATE_KEY` | `dt_grammar_map_state` | `js/core.js:L2706` |
| `GEN_HISTORY_KEY` | `dt_gen_history` | `js/core.js:L3566` |
| `SCAFFOLD_PREF_KEY` | `dt_reading_scaffold_mode_v1` | `js/reading.js:L14` |
| `STORE_KEY` | `dt_exam_strategy_v1` | `js/strategy.js:L7` |

## 3. AI Prompt 與模型呼叫總表

### 3.1 產包 Prompt（離線／CLI 產生）

| 區塊 | 位置 |
|---|---|
| Reading 規格 / R2 / R5 | `scripts/generator_lottery.mjs:L915` |
| Listening 共用規則與 EXACT FIELD NAMES | `scripts/generator_lottery.mjs:L942` |
| Micro-Drama 規格 | `scripts/generator_lottery.mjs:L965` |
| Grammar Drills 規格 (R3) | `scripts/generator_lottery.mjs:L970` |
| 週末產包 Prompt (W2/W5) | `scripts/generator_lottery.mjs:L1006` |
| 英文講義 v2（RW / Speaking 雙模板） | `tools/handout_v2/SKILL.md:L1` |

### 3.2 前端即時 AI 呼叫（共 24 處）

| 位置 | API | 所屬函式 | 參數設定 |
|---|---|---|---|
| `js/chunk_srs.js:L444` | `callGeminiJSON` | `checkPatternWithAI (L434)` | profile:min, maxTok:512 |
| `js/drama.js:L605` | `callGeminiJSON` | `generateEpisode (L389)` | thinking:medium, maxTok:12288 |
| `js/drama.js:L1306` | `callGeminiJSON` | `evaluateL3Improv (L1285)` | thinking:low, profile:feedback |
| `js/extensive_input.js:L132` | `callGeminiJSON` | `checkSummaryWithAI (L116)` | profile:min, maxTok:512 |
| `js/grammar.js:L751` | `callGeminiJSON` | `generateAINodeRefresh (L722)` | thinking:low, profile:min |
| `js/grammar.js:L822` | `callGeminiJSON` | `generateAILessonRefresh (L772)` | thinking:low |
| `js/grammar.js:L996` | `callGeminiJSON` | `generateAIDrill (L962)` | thinking:low, profile:feedback |
| `js/grammar.js:L1216` | `callGeminiJSON` | `submitSurgery (L1185)` | thinking:low, profile:feedback |
| `js/grammar.js:L1335` | `callGeminiJSON` | `generateAISurgery (L1313)` | thinking:low, profile:feedback |
| `js/listening.js:L653` | `callGeminiJSON` | `generateExamListening (L489)` | thinking:medium, maxTok:examTrack |
| `js/listening.js:L1191` | `callGeminiJSON` | `explainExamLongSentence (L1096)` | thinking:low, profile:min, maxTok:2048 |
| `js/reading.js:L638` | `callGeminiJSON` | `generateAIArticle (L440)` | thinking:resolvedThinking, maxTok:resolvedMaxTokens |
| `js/reading.js:L1034` | `callGeminiJSON` | `explainExamLongSentence (L992)` | thinking:low, profile:min, maxTok:2048 |
| `js/reading.js:L1498` | `callGeminiJSON` | `processCustomArticle (L1418)` | thinking:low, maxTok:wcEst |
| `js/reading.js:L1797` | `callGeminiJSON` | `toggleStage1Zh (L1787)` | thinking:low, timeout:35000 |
| `js/reading.js:L2971` | `callGeminiJSON` | `submitR2S (L2953)` | default |
| `js/reading.js:L3196` | `callGeminiJSON` | `enhanceLookupWithAI (L3186)` | maxTok:320 |
| `js/reading.js:L3373` | `callGeminiJSON` | `submitXrayImitation (L3343)` | thinking:low, profile:feedback |
| `js/reading.js:L3807` | `callGeminiJSON` | `submitMicroWrite (L3780)` | thinking:low, profile:feedback |
| `js/speaking.js:L1481` | `callGeminiJSON` | `requestStarterChunks (L1474)` | thinking:low, profile:feedback |
| `js/speaking.js:L1560` | `callGeminiJSON` | `sendStage3 (L1523)` | thinking:low, profile:feedback |
| `js/speaking.js:L1896` | `callGeminiJSON` | `generateCustomScenario (L1809)` | thinking:medium, maxTok:12288 |
| `js/vocab.js:L438` | `callGeminiJSON` | `restockFromGemini (L384)` | thinking:low, profile:feedback, maxTok:8192 |
| `js/writing_coach.js:L382` | `callGeminiJSON` | `gradeEssayWithAI (L330)` | profile:feedback, maxTok:4096 |

## 4. 四方欄位契約矩陣（Producer ⇄ Validator ⇄ Web UI ⇄ Handout v2）

| 模組 | 關鍵欄位 | Producer (Prompt) | Validator | Web UI | Handout v2 | 備註 |
|---|---|---|---|---|---|---|
| Listening（平日 CASUAL/IELTS） | `ielts_notes.topic_heading` | ✓ generator_lottery.mjs:L954 | ✓ validate_and_pack.mjs:L551 | ✓ listening.js:L2026 | — | 非 TOEIC 軌標題 |
| Listening（平日 CASUAL/IELTS） | `ielts_notes.bullets[].prefix / suffix / blank_answer` | ✓ generator_lottery.mjs:L954 | ✓ validate_and_pack.mjs:L559 | ✓ listening.js:L2031 | ✓ rw_template_v2.html:L350 | 填空題物件陣列（禁用純字串） |
| Listening（平日） | `speakers.{A,B}` | ✓ generator_lottery.mjs:L952 | ✓ validate_and_pack.mjs:L1499 | ✓ listening.js:L1549 | — | 物件鍵 A/B（週末才是陣列） |
| Listening（平日） | `xray_highlights[].note_zh` | ✓ generator_lottery.mjs:L901 | ✓ validate_and_pack.mjs:L536 | ✓ listening.js:L367 | ✓ SKILL.md:L150 | 平日讀 note_zh；週末 Prompt 寫 tip_zh |
| Listening（平日） | `connected_speech[].tip_zh` | ✓ generator_lottery.mjs:L906 | ✓ validate_and_pack.mjs:L571 | ✓ listening.js:L2714 | ✓ SKILL.md:L150 | 連音提示（搭配 sound_hint） |
| Listening（平日 TOEIC） | `toeic_questions[].answerIndex` | ✓ generator_lottery.mjs:L804 | ✓ validate_and_pack.mjs:L214 | ✓ listening.js:L318 | — | 0-based 選擇題索引 |
| Listening（週末） | `sets[].speakers[] / questions[]` | ✓ generator_lottery.mjs:L1063 | ✓ validate_and_pack.mjs:L1116 | ✓ listening.js:L192 | — | 長篇精聽獨立 schema（陣列型 speakers） |
| Reading（平日） | `recall_drills[] (R2)` | ✓ generator_lottery.mjs:L878 | ✓ validate_and_pack.mjs:L377 | ✓ reading.js:L522 | ✓ SKILL.md:L108 | 主動回想練習（3 題/篇） |
| Reading（平日） | `read_to_speak_starter / models (R5)` | ✓ generator_lottery.mjs:L929 | ✓ validate_and_pack.mjs:L272 | ✓ reading.js:L523 | — | 讀後轉說鷹架與雙軌範文 |
| Drama（平日） | `dialogue[].acting_cue_zh / l2_anti_literal_hint` | ✓ generator_lottery.mjs:L865 | ✓ validate_and_pack.mjs:L612 | ✓ drama.js:L532 | ✓ SKILL.md:L150 | Role B 必填情緒提示與反直譯提示 |
| Grammar（跨模組） | `grammar_drills[] (R3)` | ✓ generator_lottery.mjs:L878 | ✓ validate_and_pack.mjs:L428 | ✓ grammar.js:L427 | ✓ SKILL.md:L70 | 打包後寫入 grammarDrillsIndex；需 100% 覆蓋當日 grammar_ids 聯集 |
| Drama（延伸） | `dialogue[].beat_zh` | ✓ drama.js:L490 | ✓ generator_lottery.mjs:L1087 | ✓ SKILL.md:L160 | ✓ SKILL.md:L160 | 10 輪 5-Beat 談判路標（B1:8 / A2+:6）；播演 UI 標籤並映射講義 signpost |
| Drama（延伸續拍） | `_extEp / _extHistory / _extBrief` | ✓ drama.js:L675 | ✓ validate_and_pack.mjs:L1213 | ✓ drama.js:L2191 | — | 獨立於 state.sitcomHistory；匯出 JSON 自帶近 3 集摘要與原始事件脈絡 |
| Speaking（延伸） | `_isExtension / _splitChunks` | ✓ speaking.js:L796 | ✓ validate_and_pack.mjs:L1235 | ✓ SKILL.md:L161 | ✓ SKILL.md:L160 | chunks[0..2] 主攻 + chunks[3..4] 加分；與頂層 customMission 隔離 |

## 5. 自動化契約偏移與資料風險報告（Drift Report）

✓ 目前無偵測到契約偏移或資料包欄位錯誤。

## 6. 自動化測試與驗證入口

### `tests/phase1_validator.test.mjs` (362 lines)
- R10: rejects short reading (215 words for B1) and accepts 280 words (L78)
- R1: rejects missing or duplicate mid_version in sentence_evolution (L92)
- R5: rejects ellipsis in starter and unmatched used_collocations (L106)
- R7: validates register three-way enum and confusables structure (L116)
- Legacy packs in data/packs/ remain valid JSON and 2026-12-24 has patched 6 words (L129)
- handout_v2 Python gates (common, rw, multi-script speaking, Edge scan_en) and template injection pass (L145)
- 6. handout_v2 template scripts pass syntax check and highlightBlockers preserves HTML tags (L330)

### `tests/phase2_srs_and_merge.test.mjs` (189 lines)
- DTChunkSRS: CK-<slug> dedup and Levenshtein auto-grading (L59)
- DTChunkSRS: SM-2 Ease-Hell protection, leech auto-suspend & dt_error_log write (L79)
- DTChunkSRS: daily quota (8 new / 30 review) and >100 backlog pauses new cards (L120)
- DTCore: mergeBackupPayload idempotency + Bug 1 grammarStats Gist sync fix (L153)

### `tests/phase3_4_5_full_loop.test.mjs` (379 lines)
- R2: active recall loose contraction matching & recall_drills validator (L86)
- R3: grammar_drills 100% union coverage and item validation (L121)
- A2/A3: DTWriting tier rubrics, upgraded anti-hallucination (ellipsis, typo-snap, short-word block) & calibrated essays (L159)
- D3: buildCompactGeneratorState active-beats-mastered weight, max-1 mastered cap, & < 2.8 KB budget (L217)
- DTChunkSRS: real daily quota cap across sessions & clean overrideLastGrade rollback (L249)
- Wave CEFR + Bug 2 fix (reviewWords/B2+/C1 ranges) + irregular/phrasal inflection + R4 distinct e_ref (L275)
- Weekend W5 validators (match_heading, multi_passage, ielts_monologue) & blank grading bug fix (L321)
- Dual-track grammar: G01-G27 + M01-M03 unified lookup, dynamic validation & summary denominator (L358)

### `tests/phase6_strategy_layer.test.mjs` (292 lines)
- 1. data/exam_specs.json and data/strategy_cards.json (20 original cards) meet all structural rules (L78)
- 2. DTStrategy rotation (both alternating, weakness ranking, 60-day mastery, merge idempotency) (L108)
- 3. DTCore buildCompactGeneratorState includes strategyWeek and stays < 2800 bytes (L180)
- 4. generator_lottery ingestStatePayloadIntoLedger, decideStrategyFlashDay, and prompts (L188)
- 5. validate_and_pack.mjs validates trap_type, distractor_rationale, paraphrase_pair, NG reason, and strategy_flash (L237)
- 6. tools/handout_v2 templates preserve __JSON_DATA__ placeholder and support v6.2 strategy fields (L281)

### `tests/phase7_code_review_wave1_3.test.mjs` (627 lines)
- Wave 1 (core.js): incrementSpoken/recordWPM/avgWpm, SRS_INTERVALS vault review, G25-G27/M01-M03, callGeminiJSON temperature (L144)
- Wave 1 & 3 (writing_coach.js): 40m_essay render fix, paragraph_notes, boundGrammar check, band clamp, calibration taskType (L205)
- Wave 1 & 2 (listening.js, drama.js, reading.js): A2+ MC questions normalization, Stage 3 shadowCheckSentence(this), drama fixes, X-Ray imitation UI (L328)
- Wave 2 (validate_and_pack.mjs & SKILL.md): listening schema checks, R4 content overlap guard, word dedup shrinkage, SKILL.md EN_ONLY_KEYS & speaking gate (L412)
- Wave 3 (core.js & generator_lottery.mjs): resolveGrammarIdFromTagOrText, dynamic L1/L2/D1 scaling, register-aware reviewWords, 1v1 Few-shots & weekend targetErrors (L553)

### `tests/refactor_export_guard.test.mjs` (56 lines)
- Export guard: DTCore / DTReading / DTListening / DTGrammar match locked snapshots (L11)
- Topology guard: sub-modules in index.html load strictly before their host facade (L25)
- No duplicate keys in js/core.js? (enforced strictly once PR B1 completes) (L50)

## 7. 模組與測試反查索引（Source → Tests）

| 原始碼檔案 | 對應測試檔 | 關鍵測試案例數 |
|---|---|---:|
| `js/chunk_srs.js` | `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 17 |
| `js/config.js` | `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 17 |
| `js/core.js` | `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs` | 26 |
| `js/data.js` | `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 23 |
| `js/drama.js` | `phase7_code_review_wave1_3.test.mjs` | 5 |
| `js/exam_long_shared.js` | `refactor_export_guard.test.mjs` | 3 |
| `js/extensive_input.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `js/grammar_lessons_data.js` | `refactor_export_guard.test.mjs` | 3 |
| `js/grammar.js` | `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs` | 8 |
| `js/listening.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs` | 16 |
| `js/reading.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs` | 16 |
| `js/shared_matrix.js` | `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 17 |
| `js/speaking.js` | `phase7_code_review_wave1_3.test.mjs` | 5 |
| `js/strategy.js` | `phase6_strategy_layer.test.mjs` | 6 |
| `js/voice.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `js/writing_coach.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `scripts/generator_lottery.mjs` | `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 19 |
| `scripts/validate_and_pack.mjs` | `phase1_validator.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 26 |
