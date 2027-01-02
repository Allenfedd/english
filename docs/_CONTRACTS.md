# 系統契約與 AI Prompt 總覽（自動產生，勿手改）

> 由 `node scripts/gen_contract_audit.mjs` 自動生成（純本機腳本、0 AI 額度）。
> **怎麼用這份文件**：拿它即可跟任何 AI/Agent 討論架構、欄位連動與衝擊分析。
> - 查設計理念／評分規則（Why）：`docs/01_PRODUCT_AND_ARCHITECTURE.md` ～ `docs/04_DAILY_GENERATOR_SPEC.md`
> - 查單一函式精確行號（Where）：`docs/_CODEMAP.md`

## 1. 檔案規模與行數對照

| 檔案 | 行數 | 大小 | 職責說明 |
|---|---:|---:|---|
| `js/chunk_srs.js` | 624 | 26.5 KB | 語塊 SRS 間隔重複引擎（SM-2、Leech 暫停、每日配額） |
| `js/config.js` | 163 | 4.6 KB | 集中設定檔（CEFR 難度檔、鷹架檔、模組開關、API 調校與配額） |
| `js/core.js` | 2020 | 75.3 KB | 核心門面（狀態 CRUD、IDB offload、歷史/週末/指標、工廠組裝與 206 匯出鍵） |
| `js/core_ai.js` | 801 | 37.7 KB | DTCore 子模組：Gemini API、word cache、錯誤橫幅、ActiveGen 與 Decision2 |
| `js/core_grammar_diversity.js` | 1388 | 81.6 KB | DTCore 子模組：G01–G27/M01–M03 文法地圖、Coach Picks 與多樣性控制 |
| `js/core_sync.js` | 1021 | 41.1 KB | DTCore 子模組：備份/還原/合併、靜態教材同步、Gist 同步與 compact state |
| `js/core_ui.js` | 221 | 12.9 KB | DTCore 子模組：圖示、字體縮放、Toast、單字/句型卡與頂部指標渲染 |
| `js/core_vaults_logs.js` | 756 | 27.3 KB | DTCore 子模組：雙 Vault、零成本跟讀、error/input/output log 與 AI 配額 |
| `js/data.js` | 647 | 53.8 KB | 靜態種子資料與文法節點定義（G01–G24） |
| `js/drama.js` | 2340 | 112.8 KB | 情境微劇模組（角色扮演、L2 反直譯提示、成語獎勵） |
| `js/exam_long_shared.js` | 39 | 1.2 KB | 週末長篇共用輔助（reading/listening 共用 breakdown 與捲動定位） |
| `js/extensive_input.js` | 434 | 19.6 KB | 泛讀/泛聽額外輸入推薦 |
| `js/grammar.js` | 1475 | 73.1 KB | 文法地圖與練習引擎（G01–G24、錯誤日誌、grammar_drills） |
| `js/grammar_lessons_data.js` | 297 | 19.5 KB | DTGrammar 靜態教案資料（LESSONS 規則、TOEIC/IELTS 升級範例） |
| `js/listening.js` | 1410 | 54.2 KB | 精聽門面（狀態機、正規化、AI 產文、判分 isNoteAnswerCorrect 與 72 匯出鍵） |
| `js/listening_exam_long.js` | 1011 | 46.7 KB | DTListening 子模組：週末長篇精聽（多段播放、ielts_monologue 與詳解 UI） |
| `js/listening_render.js` | 1079 | 77.2 KB | DTListening 子模組：Stage 1–3、題組、TTS 橫幅與重播按鈕 HTML 樣板 |
| `js/reading.js` | 1709 | 72.8 KB | 精讀門面（狀態機、正規化、AI 產文、R2S/Recall/X-Ray 互動與 90 匯出鍵） |
| `js/reading_exam_long.js` | 776 | 39.9 KB | DTReading 子模組：週末長篇閱讀（倒數、多篇/match_heading/TFNG 與詳解 UI） |
| `js/reading_lookup.js` | 457 | 17.9 KB | DTReading 子模組：4 層點字查詞、AI 補全與 0-Token 系統朗讀器 |
| `js/reading_render.js` | 1360 | 98.9 KB | DTReading 子模組：Landing、Pre-Read、Stage 1–3 與 X-Ray HTML 樣板 |
| `js/shared_linguistic_guard.js` | 152 | 8.3 KB | — |
| `js/shared_matrix.js` | 573 | 45.6 KB | 單一事實來源（口音區域鎖、主題/衝突/角色矩陣） |
| `js/shared_text.js` | 184 | 6.5 KB | — |
| `js/speaking.js` | 2212 | 115.4 KB | 口說模組（自由對練、customMission、語音輸入整合） |
| `js/strategy.js` | 984 | 41.4 KB | v6.2 考試策略層（20 張策略卡、計時訓練、快閃） |
| `js/vocab.js` | 1936 | 100.3 KB | 單字庫與複習 UI（state.words、詞彙統計） |
| `js/voice.js` | 2083 | 85.3 KB | 語音合成與配音選角（系統 TTS + Gemini TTS 快取） |
| `js/weekend.js` | 321 | 17.8 KB | 週末深讀/長篇精聽入口與狀態整合 |
| `js/writing_coach.js` | 755 | 37.4 KB | 寫作批改教練（IELTS 5–8.5 Rubric、防幻覺校驗） |
| `scripts/build_handout_skeleton.mjs` | 378 | 13.4 KB | — |
| `scripts/bundle_handout_offline.mjs` | 68 | 3.0 KB | — |
| `scripts/extract_handout_json.mjs` | 182 | 6.8 KB | — |
| `scripts/gen_codemap.mjs` | 574 | 16.1 KB | 自動產生 docs/_CODEMAP.md 函式起訖行號與工廠依賴表 |
| `scripts/gen_contract_audit.mjs` | 526 | 23.7 KB | 自動產生 docs/_CONTRACTS.md 活規格、四方契約與測試反查表 |
| `scripts/generator_lottery.mjs` | 618 | 31.0 KB | 每日／週末產包冷卻抽籤與模板渲染引擎（Prompt 外置於 scripts/prompts/*.md） |
| `scripts/validate_and_pack.mjs` | 199 | 7.5 KB | 產包校驗器（R1–R10、W2/W5、ielts_notes）與打包寫入 |
| `tools/handout/SKILL.md` | 93 | 10.2 KB | 英文講義家教生成技能與防幻覺規範 |

## 2. 功能設定、難度檔與儲存鍵

### 2.1 `js/config.js` — 模組開關（`MODULE_REGISTRY` L117–L126）

| 模組 | 啟用 | 位置 | 允許 A2+ |
|---|---|---|---|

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

- `enableDecision2`: `undefined`（預設關閉避免 v1beta 404）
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
| `WORD_CACHE_KEY` | `dt_word_cache` | `js/core_ai.js:L97` |
| `GRAMMAR_MAP_STATE_KEY` | `dt_grammar_map_state` | `js/core_grammar_diversity.js:L40` |
| `GEN_HISTORY_KEY` | `dt_gen_history` | `js/core_grammar_diversity.js:L946` |
| `GRAMMAR_VAULT_KEY` | `dt_grammar_vault` | `js/core_vaults_logs.js:L33` |
| `IDIOM_VAULT_KEY` | `dt_idiom_vault` | `js/core_vaults_logs.js:L34` |
| `SCAFFOLD_PREF_KEY` | `dt_reading_scaffold_mode_v1` | `js/reading.js:L14` |
| `STORE_KEY` | `dt_exam_strategy_v1` | `js/strategy.js:L7` |

## 3. AI Prompt 與模型呼叫總表

### 3.1 產包 Prompt（離線／CLI 產生）

| 區塊 | 位置 |
|---|---|
| Reading 規格 / R2 / R5 | `scripts/prompts/daily_pack.md:L84` |
| Listening 共用規則與 EXACT FIELD NAMES | `scripts/prompts/daily_pack.md:L111` |
| Micro-Drama 規格 | `scripts/prompts/daily_pack.md:L134` |
| Grammar Drills 規格 (R3) | `scripts/prompts/daily_pack.md:L139` |
| 週末產包 Prompt (W2/W5) | `scripts/prompts/weekend_pack.md:L1` |
| 英文講義（RW / Speaking 雙模板） | `tools/handout/SKILL.md:L1` |

### 3.2 前端即時 AI 呼叫（共 24 處）

| 位置 | API | 所屬函式 | 參數設定 |
|---|---|---|---|
| `js/chunk_srs.js:L440` | `callGeminiJSON` | `checkPatternWithAI (L430)` | profile:min, maxTok:512 |
| `js/drama.js:L605` | `callGeminiJSON` | `generateEpisode (L389)` | thinking:medium, maxTok:12288 |
| `js/drama.js:L1287` | `callGeminiJSON` | `evaluateL3Improv (L1266)` | thinking:low, profile:feedback |
| `js/extensive_input.js:L132` | `callGeminiJSON` | `checkSummaryWithAI (L116)` | profile:min, maxTok:512 |
| `js/grammar.js:L367` | `callGeminiJSON` | `generateAINodeRefresh (L337)` | thinking:low, profile:min |
| `js/grammar.js:L479` | `callGeminiJSON` | `generateAIDrill (L445)` | thinking:low, profile:feedback |
| `js/grammar.js:L699` | `callGeminiJSON` | `submitSurgery (L668)` | thinking:low, profile:feedback |
| `js/grammar.js:L818` | `callGeminiJSON` | `generateAISurgery (L796)` | thinking:low, profile:feedback |
| `js/listening.js:L494` | `callGeminiJSON` | `generateExamListening (L330)` | thinking:medium, maxTok:examTrack |
| `js/listening_exam_long.js:L645` | `callGeminiJSON` | `explainExamLongSentence (L550)` | thinking:low, profile:min, maxTok:2048 |
| `js/reading.js:L528` | `callGeminiJSON` | `generateAIArticle (L330)` | thinking:resolvedThinking, maxTok:resolvedMaxTokens |
| `js/reading.js:L678` | `callGeminiJSON` | `processCustomArticle (L598)` | thinking:low, maxTok:wcEst |
| `js/reading.js:L755` | `callGeminiJSON` | `toggleStage1Zh (L745)` | thinking:low, timeout:35000 |
| `js/reading.js:L818` | `callGeminiJSON` | `submitR2S (L800)` | default |
| `js/reading.js:L931` | `callGeminiJSON` | `submitXrayImitation (L901)` | thinking:low, profile:feedback |
| `js/reading.js:L1252` | `callGeminiJSON` | `submitMicroWrite (L1225)` | thinking:low, profile:feedback |
| `js/reading_exam_long.js:L377` | `callGeminiJSON` | `explainExamLongSentence (L335)` | thinking:low, profile:min, maxTok:2048 |
| `js/reading_lookup.js:L208` | `callGeminiJSON` | `enhanceLookupWithAI (L198)` | maxTok:320 |
| `js/speaking.js:L1369` | `callGeminiJSON` | `requestStarterChunks (L1362)` | thinking:low, profile:feedback |
| `js/speaking.js:L1448` | `callGeminiJSON` | `sendStage3 (L1411)` | thinking:low, profile:feedback |
| `js/speaking.js:L1788` | `callGeminiJSON` | `generateCustomScenario (L1697)` | thinking:medium, maxTok:12288 |
| `js/vocab.js:L104` | `callGeminiJSON` | `generateTripletDialogue (L82)` | profile:feedback |
| `js/vocab.js:L560` | `callGeminiJSON` | `restockFromGemini (L506)` | thinking:low, profile:feedback, maxTok:8192 |
| `js/writing_coach.js:L382` | `callGeminiJSON` | `gradeEssayWithAI (L330)` | profile:feedback, maxTok:4096 |

## 4. 四方欄位契約矩陣（Producer ⇄ Validator ⇄ Web UI ⇄ Handout v2）

| 模組 | 關鍵欄位 | Producer (Prompt) | Validator | Web UI | Handout v2 | 備註 |
|---|---|---|---|---|---|---|
| Listening（平日 CASUAL/IELTS） | `ielts_notes.topic_heading` | ✓ daily_pack.md:L123 | ✗ 未驗證 | ✓ listening_render.js:L287 | — | 非 TOEIC 軌標題 |
| Listening（平日 CASUAL/IELTS） | `ielts_notes.bullets[].prefix / suffix / blank_answer` | ✓ daily_pack.md:L68 | ✗ 未驗證 | ✓ listening_render.js:L292 | ✓ rw_template.html:L128 | 填空題物件陣列（禁用純字串） |
| Listening（平日） | `speakers.{A,B}` | ✓ daily_pack.md:L121 | ✗ 未驗證 | ✓ listening.js:L568 | — | 物件鍵 A/B（週末才是陣列） |
| Listening（平日） | `xray_highlights[].note_zh` | ✓ daily_pack.md:L17 | ✗ 未驗證 | ✓ listening.js:L220 | — | 平日讀 note_zh；週末 Prompt 寫 tip_zh |
| Listening（平日） | `connected_speech[].tip_zh` | ✓ daily_pack.md:L51 | ✗ 未驗證 | ✓ listening_render.js:L969 | — | 連音提示（搭配 sound_hint） |
| Listening（平日 TOEIC） | `toeic_questions[].answerIndex` | ✓ daily_pack.md:L89 | ✓ validate_and_pack.mjs:L155 | ✓ listening.js:L171 | — | 0-based 選擇題索引 |
| Listening（週末） | `sets[].speakers[] / questions[]` | ✓ weekend_pack.md:L39 | ✓ validate_and_pack.mjs:L93 | ✓ listening_exam_long.js:L69 | — | 長篇精聽獨立 schema（陣列型 speakers） |
| Reading（平日） | `recall_drills[] (R2)` | ✓ daily_pack.md:L75 | ✗ 未驗證 | ✓ reading.js:L412 | — | 主動回想練習（3 題/篇） |
| Reading（平日） | `read_to_speak_starter / models (R5)` | ✓ daily_pack.md:L98 | ✗ 未驗證 | ✓ reading.js:L413 | — | 讀後轉說鷹架與雙軌範文 |
| Drama（平日） | `dialogue[].acting_cue_zh / l2_anti_literal_hint` | ✓ daily_pack.md:L17 | ✗ 未驗證 | ✓ drama.js:L532 | — | Role B 必填情緒提示與反直譯提示 |
| Grammar（跨模組） | `grammar_drills[] (R3)` | ✓ daily_pack.md:L7 | ✓ validate_and_pack.mjs:L26 | ✓ grammar.js:L52 | — | 打包後寫入 grammarDrillsIndex；需 100% 覆蓋當日 grammar_ids 聯集 |
| Drama（延伸） | `dialogue[].beat_zh` | ✓ drama.js:L490 | ✗ 未驗證 | ✗ 未找到 | — | 10 輪 5-Beat 談判路標（B1:8 / A2+:6）；播演 UI 標籤並映射講義 signpost |
| Drama（延伸續拍） | `_extEp / _extHistory / _extBrief` | ✓ drama.js:L675 | ✗ 未驗證 | ✓ drama.js:L2193 | — | 獨立於 state.sitcomHistory；匯出 JSON 自帶近 3 集摘要與原始事件脈絡 |
| Speaking（延伸） | `_isExtension / _splitChunks` | ✓ speaking.js:L684 | ✗ 未驗證 | ✗ 未找到 | — | chunks[0..2] 主攻 + chunks[3..4] 加分；與頂層 customMission 隔離 |

## 5. 自動化契約偏移與資料風險報告（Drift Report）

共偵測到 **11** 項偏移／缺口：

- [Contract Gap] Listening（平日 CASUAL/IELTS） `ielts_notes.topic_heading`: Producer=✓ daily_pack.md:L123, Validator=✗ 未驗證, WebUI=✓ listening_render.js:L287
- [Contract Gap] Listening（平日 CASUAL/IELTS） `ielts_notes.bullets[].prefix / suffix / blank_answer`: Producer=✓ daily_pack.md:L68, Validator=✗ 未驗證, WebUI=✓ listening_render.js:L292
- [Contract Gap] Listening（平日） `speakers.{A,B}`: Producer=✓ daily_pack.md:L121, Validator=✗ 未驗證, WebUI=✓ listening.js:L568
- [Contract Gap] Listening（平日） `xray_highlights[].note_zh`: Producer=✓ daily_pack.md:L17, Validator=✗ 未驗證, WebUI=✓ listening.js:L220
- [Contract Gap] Listening（平日） `connected_speech[].tip_zh`: Producer=✓ daily_pack.md:L51, Validator=✗ 未驗證, WebUI=✓ listening_render.js:L969
- [Contract Gap] Reading（平日） `recall_drills[] (R2)`: Producer=✓ daily_pack.md:L75, Validator=✗ 未驗證, WebUI=✓ reading.js:L412
- [Contract Gap] Reading（平日） `read_to_speak_starter / models (R5)`: Producer=✓ daily_pack.md:L98, Validator=✗ 未驗證, WebUI=✓ reading.js:L413
- [Contract Gap] Drama（平日） `dialogue[].acting_cue_zh / l2_anti_literal_hint`: Producer=✓ daily_pack.md:L17, Validator=✗ 未驗證, WebUI=✓ drama.js:L532
- [Contract Gap] Drama（延伸） `dialogue[].beat_zh`: Producer=✓ drama.js:L490, Validator=✗ 未驗證, WebUI=✗ 未找到
- [Contract Gap] Drama（延伸續拍） `_extEp / _extHistory / _extBrief`: Producer=✓ drama.js:L675, Validator=✗ 未驗證, WebUI=✓ drama.js:L2193
- [Contract Gap] Speaking（延伸） `_isExtension / _splitChunks`: Producer=✓ speaking.js:L684, Validator=✗ 未驗證, WebUI=✗ 未找到

## 6. 自動化測試與驗證入口

### `tests/anti_mislearning_pipeline.test.mjs` (151 lines)
- 1. grammar_canon.json covers all 30 nodes (G01-G27 + M01-M03) with aligned formulas/bullets, valid quizzes, and zero banned terms (L16)
- 2. linguistic_gate HARD_FAIL catches drop-in a/an, double function word, unbalanced HTML, identical wrong/right, prompt leak, and banned 夥伴 (L31)
- 3. linguistic_gate WARN isolates per-speaker dialect sandbox and catches 2027-01-01 dedup & duration mismatch without blocking HARD_FAIL (L66)
- 4. build_handout_skeleton.mjs deterministically pre-assembles RW + Speaking skeletons from real pack and grammar_canon.json (L94)
- 5. extract_blind_exam strips answers/explanations and compareBlindAnswers flags mismatches (L107)
- 6. Scaling guards: 21d sliding AVOID_WORDS caps at <=100 and category-filtered taboo hooks prune unrelated categories (L126)
- 7. SKILL.md is slimmed < 22 KB and extract_review_digest handles pack JSON + synDropIn (L140)

### `tests/handout_qa.test.mjs` (81 lines)
- Case #5: detects Comma Splice and unnatural  (L5)
- Case #10: detects missing stress marker, missing avoid reason, and wrong-bucket comma splice (L22)
- Case #12: detects duplicate appendix questions with high token overlap (L38)
- Spelling consistency: detects UK/US mix inside clean bucket (L51)
- Clean high-quality handout passes with zero issues (L68)

### `tests/p0_data_safety.test.mjs` (270 lines)
- P0-1/P0-2 Static guard: all DT*.method and C()/V()/D().method calls exist on exports & no invalid LHS assignment (L8)
- P0-3: collectCoachPicks saves word picks without ReferenceError on state (L57)
- P0-4: renderGrammarNodeBadges and openGrammarQuickDrawer handle M01-M03 micro-trap nodes without TypeError (L70)
- P0-5: DTVocab.generateTripletDialogue calls callGeminiJSON with string prompt (not object) (L78)
- P0-6: weekendState tracks 5th step  (L96)
- P0-7: pruneArchivedWords/Fixes prune mastered items and cleanupLegacyAndCache clears dt_word_cache (L105)
- P0-8: pushRecentHistory deduplicates IDB-backed reading entries by title and never wipes on empty title (L124)
- P0-9: Reading & Listening loadRecent preserve examLongRecId after loadArticle/loadPack (L138)
- P0-10: rw_template.html esc() escapes HTML & checkWordDedupShrinkage allows 3-5 unique focal words (L172)
- P0-11: loadState preserves profile when words array is legitimately empty (L183)
- P0-12 & P0-13: mergeBackupPayload merges all 4 vaults & buildBackupPayload exports hist_grammar_drills_* blobs (L197)
- P0-14: restoreBackupPayload rolls back & wraps localStorage quota errors safely (L227)
- P0-15: dt_chunk_srs >2000 overflow cards survive save, hydrate/read-back, and backup export (L254)

### `tests/phase1_validator.test.mjs` (304 lines)
- R10: rejects short reading (215 words for B1) and accepts 280 words (L78)
- R1: rejects missing or duplicate mid_version in sentence_evolution (L92)
- R5: rejects ellipsis in starter and unmatched used_collocations (L106)
- R7: validates register three-way enum and confusables structure (L116)
- Legacy packs in data/packs/ remain valid JSON and 2026-12-24 has patched 6 words (L129)
- handout unified linguistic_gate (common, rw, multi-script speaking, Edge TTS CJK, weekend blockers) and offline bundle pass (L145)
- 6. handout template scripts pass syntax check and HandoutShell.highlightBlockers preserves HTML tags (L269)

### `tests/phase2_srs_and_merge.test.mjs` (190 lines)
- DTChunkSRS: CK-<slug> dedup and Levenshtein auto-grading (L60)
- DTChunkSRS: SM-2 Ease-Hell protection, leech auto-suspend & dt_error_log write (L80)
- DTChunkSRS: daily quota (8 new / 30 review) and >100 backlog pauses new cards (L121)
- DTCore: mergeBackupPayload idempotency + Bug 1 grammarStats Gist sync fix (L154)

### `tests/phase3_4_5_full_loop.test.mjs` (372 lines)
- R2: active recall loose contraction matching & recall_drills validator (L79)
- R3: grammar_drills 100% union coverage and item validation (L114)
- A2/A3: DTWriting tier rubrics, upgraded anti-hallucination (ellipsis, typo-snap, short-word block) & calibrated essays (L152)
- D3: buildCompactGeneratorState active-beats-mastered weight, max-1 mastered cap, & < 2.8 KB budget (L210)
- DTChunkSRS: real daily quota cap across sessions & clean overrideLastGrade rollback (L242)
- Wave CEFR + Bug 2 fix (reviewWords/B2+/C1 ranges) + irregular/phrasal inflection + R4 distinct e_ref (L268)
- Weekend W5 validators (match_heading, multi_passage, ielts_monologue) & blank grading bug fix (L314)
- Dual-track grammar: G01-G27 + M01-M03 unified lookup, dynamic validation & summary denominator (L351)

### `tests/phase6_strategy_layer.test.mjs` (293 lines)
- 1. data/exam_specs.json and data/strategy_cards.json (20 original cards) meet all structural rules (L79)
- 2. DTStrategy rotation (both alternating, weakness ranking, 60-day mastery, merge idempotency) (L109)
- 3. DTCore buildCompactGeneratorState includes strategyWeek and stays < 2800 bytes (L181)
- 4. generator_lottery ingestStatePayloadIntoLedger, decideStrategyFlashDay, and prompts (L189)
- 5. validate_and_pack.mjs validates trap_type, distractor_rationale, paraphrase_pair, NG reason, and strategy_flash (L238)
- 6. tools/handout templates preserve __JSON_DATA__ placeholder and support v6.2 strategy fields (L282)

### `tests/phase7_code_review_wave1_3.test.mjs` (608 lines)
- Wave 1 (core.js): incrementSpoken/recordWPM/avgWpm, SRS_INTERVALS vault review, G25-G27/M01-M03, callGeminiJSON temperature (L135)
- Wave 1 & 3 (writing_coach.js): 40m_essay render fix, paragraph_notes, boundGrammar check, band clamp, calibration taskType (L196)
- Wave 1 & 2 (listening.js, drama.js, reading.js): A2+ MC questions normalization, Stage 3 shadowCheckSentence(this), drama fixes, X-Ray imitation UI (L319)
- Wave 2 (validate_and_pack.mjs & SKILL.md): listening schema checks, R4 content overlap guard, word dedup shrinkage, SKILL.md EN_ONLY_KEYS & speaking gate (L403)
- Wave 3 (core.js & generator_lottery.mjs): resolveGrammarIdFromTagOrText, dynamic L1/L2/D1 scaling, register-aware reviewWords, 1v1 Few-shots & weekend targetErrors (L533)

### `tests/refactor_export_guard.test.mjs` (204 lines)
- Export guard: DTCore / DTReading / DTListening / DTGrammar match locked snapshots (L12)
- Topology guard: sub-modules in index.html load strictly before their host facade (L29)
- Architecture guard: core.js has zero duplicate export keys and no large HTML templates (L54)
- Size budget guard: refactored host modules remain within line ceilings (L79)
- Prompt template guard: daily & weekend prompts render with zero unresolved placeholders (L93)
- Boot smoke guard: index.html inline script initializes DTApp cleanly without errors (L125)
- Runtime facade guard: syncWithGist & ExamLong reading/listening render without ReferenceError (L149)

### `tests/topic_dehomogenization.test.mjs` (300 lines)
- 1. SSOT integrity: 17 categories, 5 pools, 11 tensions (incl. no_tension), 7 endings, 4 anchors, legacy TOPIC_DOMAINS (L41)
- 2. Comfort zone cooldownDays (5/5/4/4) & weight ceilings (L57)
- 3. Legacy ledger keyword inference, word boundaries, Chinese longest-match & neutral tie-break (L68)
- 4. Cross-day UTC cooldown boundaries (5d for commute_transit), future isolation & ignoreDate overwrite (L104)
- 5. 10-day sequential simulation enforces 3-axis same-day mutex, cooldown & recentTensions avoidance (L124)
- 6. Tension-ending compatibility: forced_choice blocks pragmatic_compromise, no_tension blocks botched_lesson, empty returns all (L166)
- 7. Manual --topic returns neutral custom category, empty tension/ending, and never cools anything (L176)
- 8. 21-day retention (105 hooks, <=55 chars) & ingestBackupIntoLedger merges without wiping metadata (L200)
- 9. Category-aligned personas: all 17 categories have >=1 frame & pickCombinatorialPersona matches category (L236)
- 10. Prompt output, CASUAL setting freedom, daily_pack.md & line ceiling (<1100) (L247)
- 11. LRU weighting, recentTensions avoidance, date validation & metadata checks (L275)

## 7. 模組與測試反查索引（Source → Tests）

| 原始碼檔案 | 對應測試檔 | 關鍵測試案例數 |
|---|---|---:|
| `js/core.js` | `refactor_export_guard.test.mjs` | 7 |
| `js/drama.js` | `phase7_code_review_wave1_3.test.mjs` | 5 |
| `js/exam_long_shared.js` | `refactor_export_guard.test.mjs` | 7 |
| `js/grammar_lessons_data.js` | `refactor_export_guard.test.mjs` | 7 |
| `js/grammar.js` | `refactor_export_guard.test.mjs` | 7 |
| `js/listening.js` | `refactor_export_guard.test.mjs` | 7 |
| `js/reading.js` | `refactor_export_guard.test.mjs` | 7 |
| `scripts/build_handout_skeleton.mjs` | `anti_mislearning_pipeline.test.mjs` | 7 |
| `scripts/bundle_handout_offline.mjs` | `phase1_validator.test.mjs` | 7 |
| `scripts/generator_lottery.mjs` | `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs`, `topic_dehomogenization.test.mjs` | 37 |
| `scripts/validate_and_pack.mjs` | `p0_data_safety.test.mjs`, `phase1_validator.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 39 |
