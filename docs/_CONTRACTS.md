# 系統契約與 AI Prompt 總覽（自動產生，勿手改）

> 由 `node scripts/gen_contract_audit.mjs` 自動生成（純本機腳本、0 AI 額度）。
> **怎麼用這份文件**：拿它即可跟任何 AI/Agent 討論架構、欄位連動與衝擊分析。
> - 查設計理念／評分規則（Why）：`docs/01_PRODUCT_AND_ARCHITECTURE.md` ～ `docs/05_QA_AND_REVIEW_GUIDE.md`
> - 查單一函式精確行號（Where）：`docs/_CODEMAP.md`

## 1. 檔案規模與行數對照（共 88 檔，全專案上限 700L）

| 檔案 | 行數 | 大小 | 職責說明 |
|---|---:|---:|---|
| `js/app.js` | 413 | 19.2 KB | 應用程式殼層、導覽列、Modal 生命週期、設定抽屜與模組切換控制器 (DTApp) |
| `js/chunk_srs.js` | 648 | 27.3 KB | 語塊 SRS 間隔重複引擎（SM-2、Leech 暫停與覆寫回滾） |
| `js/config.js` | 163 | 4.6 KB | 集中設定檔（CEFR 難度檔、鷹架檔、模組開關、API 調校與配額） |
| `js/core/ai_helpers.js` | 359 | 24.9 KB | API Key/快取安全儲存、word cache 與 AI 錯誤分類橫幅 |
| `js/core/ai.js` | 278 | 13.6 KB | Gemini JSON/Text API 呼叫、重試、ActiveGen 與配額記帳 |
| `js/core/coach_picks.js` | 295 | 13.5 KB | 每日家教推薦（Coach Picks）挑選邏輯 |
| `js/core/diversity.js` | 417 | 21.6 KB | AI 生成多樣性歷史紀錄與主題防重複 |
| `js/core/grammar_map.js` | 645 | 46.6 KB | 30 節點文法地圖、弱點排序、grammar_drills 聚合與進度更新 |
| `js/core/history_weekend.js` | 410 | 17.2 KB | recentHistory IDB 讀寫、lastOpenedAt 紀錄與週末狀態查詢 |
| `js/core/logs_quota.js` | 398 | 14.8 KB | error/input/output/chunk_srs 日誌、IDB 溢出與 AI 配額統計 |
| `js/core/metrics_utils.js` | 478 | 20.0 KB | HTML 轉義、ID 產生、日期鍵、四面向統計與暫存清理 |
| `js/core/state_vocab.js` | 547 | 23.8 KB | 狀態 CRUD、單字/SRS/todayDone 管理與防清空覆蓋保護 |
| `js/core/storage_registry.js` | 322 | 11.8 KB | 23 鍵 localStorage + 2 座 IDB 宣告式清冊與 V6→V7 遷移器 |
| `js/core/sync_backup.js` | 579 | 29.9 KB | 輕量/完整備份、原子還原、合併匯入與 GitHub Gist 雙向同步 |
| `js/core/sync_packs.js` | 275 | 10.9 KB | 21 天滑動靜態教材包同步與歷史舊包按需懶載入 |
| `js/core/ui_components.js` | 221 | 12.9 KB | 圖示、字體縮放、Toast、單字/句型卡與頂部指標渲染 |
| `js/core/vaults.js` | 352 | 14.1 KB | 雙 Vault（成語/句型）與 collectToVault 統一收錄與跟讀 |
| `js/core.js` | 189 | 9.6 KB | DTCore 薄門面（組裝 js/core/*.js 14 個子模組並匯出公開 API） |
| `js/data.js` | 647 | 53.8 KB | 靜態種子資料與 30 節點文法定義（G01–G27 + M01–M03） |
| `js/drama/acting.js` | 414 | 14.5 KB | 角色扮演錄音、Role B 演練計時與成語獎勵結算 |
| `js/drama/broadcast.js` | 490 | 17.6 KB | 微劇連續播演、通勤 3 輪 Pimsleur 循環與 MediaSession |
| `js/drama/gen.js` | 586 | 28.8 KB | 微劇 AI 產劇、5-Beat 延伸續拍與正規化 |
| `js/drama/render.js` | 685 | 47.8 KB | 微劇 Landing、劇本卡與播演/演練 UI HTML 樣板 |
| `js/drama.js` | 318 | 10.4 KB | DTDrama 薄門面（情境微劇狀態機與 4 個子模組組裝） |
| `js/exam_long_shared.js` | 253 | 11.6 KB | 週末長篇共用輔助（breakdown 格式化、捲動定位、計時與題型統計） |
| `js/extensive_input.js` | 442 | 20.1 KB | 泛讀/泛聽額外輸入推薦與自訂來源追蹤 |
| `js/grammar/engines.js` | 690 | 26.3 KB | 診斷/文法練題、error_log 串接與延伸跳轉引擎 |
| `js/grammar/render.js` | 591 | 42.1 KB | 30 節點地圖、教案抽屜與練題頁 HTML 樣板 |
| `js/grammar_lessons_data.js` | 297 | 19.5 KB | 30 節點靜態教案與 SURGERY_BANK 題庫 |
| `js/grammar.js` | 240 | 8.2 KB | DTGrammar 薄門面（30 節點文法地圖與練習狀態機） |
| `js/handout_reader.js` | 191 | 8.5 KB | App 內建講義閱讀器（載入 data/handout/manifest.json 與 JSON 渲染） |
| `js/listening/exam_long.js` | 699 | 37.4 KB | 週末長篇精聽（多段播放、ielts_monologue 與詳解 UI） |
| `js/listening/gen.js` | 462 | 23.7 KB | 精聽 AI 產文、語者/題組正規化與延伸互動 |
| `js/listening/render_s1_s2.js` | 335 | 26.0 KB | 精聽 Setup、Stage 1–2 與音訊控制列 HTML 樣板 |
| `js/listening/render_s3.js` | 407 | 38.0 KB | 精聽 Stage 3 逐字稿、連音與 X-Ray HTML 樣板 |
| `js/listening.js` | 565 | 26.6 KB | DTListening 薄門面（狀態機、填空判分與 4 個子模組組裝） |
| `js/reading/actions.js` | 537 | 24.2 KB | R2S、Recall、X-Ray 與點字收錄互動邏輯 |
| `js/reading/exam_long.js` | 689 | 33.4 KB | 週末長篇閱讀（倒數、多篇/match_heading/TFNG 與詳解 UI） |
| `js/reading/gen.js` | 388 | 23.4 KB | 精讀 AI 產文、延伸文章與題目正規化 |
| `js/reading/lookup.js` | 465 | 18.1 KB | 4 層點字查詞、AI 補全與系統朗讀器 |
| `js/reading/render_s1_s2.js` | 594 | 45.9 KB | 精讀 Landing、Pre-Read 與 Stage 1–2 HTML 樣板 |
| `js/reading/render_s3.js` | 477 | 41.6 KB | 精讀 Stage 3、X-Ray 與複盤 HTML 樣板 |
| `js/reading.js` | 420 | 20.7 KB | DTReading 薄門面（狀態機、正規化與 6 個子模組組裝） |
| `js/shared_linguistic_guard.js` | 152 | 8.3 KB | 前後端共用語言防學錯守衛（中英混雜、重複詞、禁用字樣偵測） |
| `js/shared_matrix.js` | 573 | 45.6 KB | 單一事實來源（口音區域鎖、主題/衝突/角色矩陣） |
| `js/shared_text.js` | 184 | 6.5 KB | 跨模組共用文字工具（詞幹化、字數統計、cleanLookupWord） |
| `js/speaking/custom_drills.js` | 386 | 15.0 KB | 自訂情境任務生成與語塊拆分訓練 |
| `js/speaking/home_render.js` | 510 | 36.0 KB | 口說首頁、診斷卡與任務列表 HTML 樣板 |
| `js/speaking/quest_render.js` | 504 | 34.4 KB | 口說 Stage 1–3 互動頁與回饋複盤 HTML 樣板 |
| `js/speaking/quest.js` | 621 | 24.3 KB | 3 階段口說任務、Stage 3 即時對話、歷史與 Four-Strand 診斷 |
| `js/speaking.js` | 293 | 9.9 KB | DTSpeaking 薄門面（口說任務狀態機與 4 個子模組組裝） |
| `js/strategy/render.js` | 302 | 18.6 KB | 考試策略卡、計時器與快閃模式 HTML 樣板 |
| `js/strategy.js` | 630 | 23.2 KB | v6.2 考試策略層邏輯（20 張策略卡、計時訓練、防重複錯題寫入） |
| `js/vocab/render.js` | 666 | 47.2 KB | 單字庫、雙 Vault 與測驗 Modal HTML 樣板 |
| `js/vocab/restock_triplet.js` | 317 | 13.6 KB | AI 補貨與詞彙三元組練習引擎 |
| `js/vocab/sprint_quiz.js` | 539 | 26.3 KB | 滑卡複習、快速測驗與 Part 5 語境填空引擎 |
| `js/vocab.js` | 449 | 16.3 KB | DTVocab 薄門面（單字/雙 Vault 狀態與 3 個子模組組裝） |
| `js/voice/multi_mic.js` | 385 | 15.8 KB | 瀏覽器 Web Speech API 與錄音輸入封裝 |
| `js/voice/persona.js` | 612 | 33.8 KB | 配音選角、口音配對與情緒指令組裝 |
| `js/voice/player.js` | 568 | 17.9 KB | 單句/連續劇本播放佇列、MediaSession 與打斷恢復 |
| `js/voice/tts_cache.js` | 580 | 19.7 KB | Gemini TTS 合成、LRU + IndexedDB (clips) 音訊快取與配額記帳 |
| `js/voice.js` | 86 | 3.6 KB | DTVoice 薄門面（系統 TTS + Gemini TTS + 多引擎麥克風） |
| `js/weekend.js` | 321 | 17.8 KB | 週末深讀/長篇精聽入口與狀態整合 |
| `js/writing_coach_render.js` | 203 | 14.9 KB | 寫作批改介面、計時器與詳解回饋 HTML 樣板 |
| `js/writing_coach.js` | 597 | 24.2 KB | 寫作批改教練邏輯（IELTS 5–8.5 Rubric、防幻覺校驗） |
| `scripts/build_handout_skeleton.mjs` | 378 | 13.4 KB | 講義 JSON 確定性骨架預組裝器（由當日 pack 自動生成） |
| `scripts/bundle_handout_offline.mjs` | 68 | 3.0 KB | 講義離線單檔 HTML 打包工具（依需求將殼層 CSS/JS 內聯） |
| `scripts/extract_handout_json.mjs` | 182 | 6.8 KB | 講義索引重建與自動觸發 handout_qa 檢查 |
| `scripts/gen_codemap.mjs` | 588 | 16.6 KB | 自動產生 <22 KB docs/_CODEMAP.md 函式行號與工廠依賴表 |
| `scripts/gen_contract_audit.mjs` | 646 | 31.7 KB | 自動產生 docs/_CONTRACTS.md 活規格、四方契約與測試反查表 |
| `scripts/generator_lottery.mjs` | 618 | 31.0 KB | 每日／週末產包冷卻抽籤（21 天冷卻 + 同 Category 過濾）入口 |
| `scripts/lib/lottery_matrix.mjs` | 354 | 14.7 KB | 主題、衝突張力引擎、角色原型與口音配對抽籤矩陣 |
| `scripts/lib/pack_writer.mjs` | 440 | 18.1 KB | 產包寫入 data/packs/ 與 manifest.json 更新器 |
| `scripts/lib/prompt_renderer.mjs` | 333 | 23.4 KB | 每日／週末 Prompt 模板組裝與語法規範注入器 |
| `scripts/migrations/migrate_legacy_json.mjs` | 94 | 2.8 KB | 一次性歷史資料包遷移腳本（tip_zh→note_zh、舊文法標籤升級） |
| `scripts/qa/audit_all_history.mjs` | 60 | 2.1 KB | 歷史產包全量防學錯掃描腳本 |
| `scripts/qa/extract_blind_exam.mjs` | 149 | 5.7 KB | 雙盲考題實測提取器與答案對比工具 |
| `scripts/qa/extract_review_digest.mjs` | 229 | 8.7 KB | 產包審稿摘要產生器（輸出 evals/review_latest.md） |
| `scripts/qa/gate_buckets.mjs` | 284 | 13.2 KB | 語言閘門語料分桶（按語者口音隔離美/英/澳拼法） |
| `scripts/qa/gate_checks.mjs` | 441 | 22.8 KB | 語言閘門確定性檢查集（a/an 代回、HTML 平衡、重複詞、禁忌詞） |
| `scripts/qa/handout_qa.mjs` | 54 | 1.9 KB | 講義 JSON 品質檢查（Harper 離線文法、詞性與防幻覺） |
| `scripts/qa/linguistic_gate.mjs` | 250 | 10.2 KB | 10 層防學錯語言閘門總入口（HARD_FAIL 阻斷 / WARN 提示） |
| `scripts/sync_asset_versions.mjs` | 92 | 3.4 KB | HTML 本地 CSS/JS 資源 SHA-256 `?v=` 快取版本同步與 --check 守衛 |
| `scripts/validate_and_pack.mjs` | 199 | 7.5 KB | 產包驗證與打包 CLI 總入口 |
| `scripts/validators/daily.mjs` | 585 | 32.5 KB | 平日產包校驗器（R1–R10、ielts_notes、recall/grammar drills） |
| `scripts/validators/shared.mjs` | 319 | 13.5 KB | 產包共用驗證（Schema、中英混雜、重複詞、代回實測、文法對齊） |
| `scripts/validators/weekend.mjs` | 227 | 13.0 KB | 週末產包校驗器（W2/W5、長篇閱讀/精聽題組與雙盲校驗） |
| `tools/handout/SKILL.md` | 93 | 10.2 KB | 瘦身版英文講義家教生成技能與防學錯規範 |

## 2. 功能設定、難度檔與儲存鍵

### 2.1 `js/config.js` — 模組開關（`MODULE_REGISTRY`）

| 模組 | 啟用 | 位置 | 允許 A2+ |
|---|---|---|---|

### 2.2 `js/config.js` — CEFR 難度檔（`LEVEL_PROFILES`）

| 等級 | 字數範圍 | 句長目標 | 語域 | 預設鷹架 | thinkingLevel | maxTokens |
|---|---|---|---|---|---|---:|
| `A2+` | 120–180 | 8–13 | `everyday_clear` | `full` | `low` | 8192 |
| `B1` | 260–350 | 12–18 | `general_workplace` | `structure` | `medium` | 12288 |
| `B2` | 350–480 | 15–24 | `editorial_workplace` | `highlight` | `medium` | 16384 |
| `B2+` | 350–480 | 16–25 | `editorial_workplace` | `highlight` | `medium` | 16384 |
| `C1` | 450–600 | 17–26 | `academic_nuanced` | `highlight` | `medium` | 16384 |
| `C1_PRO` | 450–600 | 18–28 | `ielts_high_band` | `highlight` | `medium` | 16384 |

### 2.3 `js/config.js` — API 調校（`API_TUNING`）

- `enableDecision2`: `undefined`（預設關閉避免 v1beta 404）
- `dailyLimits`: `newSaved=12` / `reviewed=25`
- `thinkingLevels`: `drama=medium` · `listening=medium` · `lookupLayer4Budget=0`

### 2.4 `STORAGE_REGISTRY`（23 localStorage 鍵 + 2 IDB）

| 鍵名 | 分類 | 個人資料 | 備份 | 重置清除 |
|---|---|---|---|---|
| `dual_track_english_os_v6` | `state` | ✓ | ✓ | ✓ |
| `dual_track_gemini_api_key` | `credential` | — | — | — |
| `dual_track_font_scale_v6` | `pref` | — | — | — |
| `dt_loaded_packs` | `pack_index` | ✓ | — | ✓ |
| `dt_gist_sync_id` | `credential` | — | — | — |
| `dt_gist_sync_token` | `credential` | — | — | — |
| `dt_gist_last_sync` | `sync_meta` | — | — | ✓ |
| `dt_error_log` | `vault` | ✓ | ✓ | ✓ |
| `dt_chunk_srs` | `vault` | ✓ | ✓ | ✓ |
| `dt_chunk_srs_overflow` | `vault_idb_overflow` | ✓ | ✓ | ✓ |
| `dt_input_log` | `vault` | ✓ | ✓ | ✓ |
| `dt_output_log` | `vault` | ✓ | ✓ | ✓ |
| `dt_grammar_vault` | `vault` | ✓ | ✓ | ✓ |
| `dt_idiom_vault` | `vault` | ✓ | ✓ | ✓ |
| `dt_grammar_map_state` | `vault` | ✓ | ✓ | ✓ |
| `dt_gen_history` | `vault` | ✓ | ✓ | ✓ |
| `dt_word_cache` | `cache` | — | — | ✓ |
| `dt_ai_quota_v1` | `quota` | — | — | ✓ |
| `dt_exam_strategy_v1` | `vault` | ✓ | ✓ | ✓ |
| `dt_recent_speaking_missions` | `history_meta` | ✓ | — | ✓ |
| `dt_s3_recent_starters` | `history_meta` | ✓ | — | ✓ |
| `dt_hide_estimated_score` | `pref` | — | — | — |
| `dt_reading_scaffold_mode_v1` | `pref` | — | — | — |

- **IDB** `dt_english_data_v1` (store: `kv_blobs`): prefixes `hist_reading_`, `hist_listening_`, `hist_drama_`, `hist_speaking_`, `hist_grammar_drills_`, `dt_chunk_srs_overflow`, `exam_note_`
- **IDB** `dt_english_audio_cache_v1` (store: `clips`): prefixes `tts_`

### 2.5 程式碼儲存鍵常數掃描（共 30 項）

| 常數名 | 實際鍵名 | 位置 |
|---|---|---|
| `GEN_HISTORY_KEY` | `dt_gen_history` | `js/core/diversity.js:L11` |
| `GRAMMAR_MAP_STATE_KEY` | `dt_grammar_map_state` | `js/core/grammar_map.js:L10` |
| `STORAGE_KEY` | `dual_track_english_os_v6` | `js/core/storage_registry.js:L8` |
| `API_KEY_STORAGE` | `dual_track_gemini_api_key` | `js/core/storage_registry.js:L9` |
| `FONT_SCALE_STORAGE` | `dual_track_font_scale_v6` | `js/core/storage_registry.js:L10` |
| `LOADED_PACKS_KEY` | `dt_loaded_packs` | `js/core/storage_registry.js:L11` |
| `GIST_ID_KEY` | `dt_gist_sync_id` | `js/core/storage_registry.js:L12` |
| `GIST_TOKEN_KEY` | `dt_gist_sync_token` | `js/core/storage_registry.js:L13` |
| `GIST_LAST_SYNC_KEY` | `dt_gist_last_sync` | `js/core/storage_registry.js:L14` |
| `ERROR_LOG_KEY` | `dt_error_log` | `js/core/storage_registry.js:L16` |
| `CHUNK_SRS_KEY` | `dt_chunk_srs` | `js/core/storage_registry.js:L17` |
| `CHUNK_SRS_OVERFLOW_KEY` | `dt_chunk_srs_overflow` | `js/core/storage_registry.js:L18` |
| `INPUT_LOG_KEY` | `dt_input_log` | `js/core/storage_registry.js:L19` |
| `OUTPUT_LOG_KEY` | `dt_output_log` | `js/core/storage_registry.js:L20` |
| `GRAMMAR_VAULT_KEY` | `dt_grammar_vault` | `js/core/storage_registry.js:L21` |
| `IDIOM_VAULT_KEY` | `dt_idiom_vault` | `js/core/storage_registry.js:L22` |
| `GRAMMAR_MAP_STATE_KEY` | `dt_grammar_map_state` | `js/core/storage_registry.js:L23` |
| `GEN_HISTORY_KEY` | `dt_gen_history` | `js/core/storage_registry.js:L24` |
| `WORD_CACHE_KEY` | `dt_word_cache` | `js/core/storage_registry.js:L25` |
| `AI_QUOTA_KEY` | `dt_ai_quota_v1` | `js/core/storage_registry.js:L26` |
| `STRATEGY_KEY` | `dt_exam_strategy_v1` | `js/core/storage_registry.js:L27` |
| `RECENT_SPK_MISSIONS_KEY` | `dt_recent_speaking_missions` | `js/core/storage_registry.js:L28` |
| `S3_STARTERS_KEY` | `dt_s3_recent_starters` | `js/core/storage_registry.js:L29` |
| `HIDE_EST_SCORE_KEY` | `dt_hide_estimated_score` | `js/core/storage_registry.js:L30` |
| `SCAFFOLD_PREF_KEY` | `dt_reading_scaffold_mode_v1` | `js/core/storage_registry.js:L31` |
| `DATA_LS_FALLBACK_PREFIX` | `dt_blob_fb_` | `js/core/storage_registry.js:L106` |
| `GRAMMAR_VAULT_KEY` | `dt_grammar_vault` | `js/core/vaults.js:L15` |
| `IDIOM_VAULT_KEY` | `dt_idiom_vault` | `js/core/vaults.js:L16` |
| `SCAFFOLD_PREF_KEY` | `dt_reading_scaffold_mode_v1` | `js/reading.js:L8` |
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
| `js/app.js:L160` | `callGeminiJSON` | `testGeminiConnection (L155)` | thinking:low |
| `js/chunk_srs.js:L443` | `callGeminiJSON` | `checkPatternWithAI (L432)` | profile:min, maxTok:512 |
| `js/drama/acting.js:L165` | `callGeminiJSON` | `evaluateL3Improv (L143)` | thinking:low, profile:feedback |
| `js/drama/gen.js:L374` | `callGeminiJSON` | `generateEpisode (L159)` | thinking:medium, maxTok:12288 |
| `js/exam_long_shared.js:L146` | `callGeminiJSON` | `explainSentenceWithCache (L101)` | thinking:low, profile:min, maxTok:2048 |
| `js/extensive_input.js:L133` | `callGeminiJSON` | `checkSummaryWithAI (L117)` | profile:min, maxTok:512 |
| `js/grammar/engines.js:L199` | `callGeminiJSON` | `generateAINodeRefresh (L168)` | thinking:low, profile:min |
| `js/grammar/engines.js:L314` | `callGeminiJSON` | `generateAIDrill (L280)` | thinking:low, profile:feedback |
| `js/grammar/engines.js:L518` | `callGeminiJSON` | `submitSurgery (L487)` | thinking:low, profile:feedback |
| `js/grammar/engines.js:L635` | `callGeminiJSON` | `generateAISurgery (L613)` | thinking:low, profile:feedback |
| `js/listening/gen.js:L206` | `callGeminiJSON` | `generateExamListening (L99)` | thinking:medium, maxTok:examTrack |
| `js/reading/actions.js:L27` | `callGeminiJSON` | `toggleStage1Zh (L15)` | thinking:low, timeout:35000 |
| `js/reading/actions.js:L102` | `callGeminiJSON` | `submitR2S (L83)` | default |
| `js/reading/actions.js:L202` | `callGeminiJSON` | `submitXrayImitation (L177)` | thinking:low, profile:feedback |
| `js/reading/actions.js:L309` | `callGeminiJSON` | `submitMicroWrite (L282)` | thinking:low, profile:feedback |
| `js/reading/gen.js:L259` | `callGeminiJSON` | `generateAIArticle (L131)` | thinking:resolvedThinking, maxTok:resolvedMaxTokens |
| `js/reading/gen.js:L347` | `callGeminiJSON` | `processCustomArticle (L322)` | thinking:low, maxTok:wcEst |
| `js/reading/lookup.js:L213` | `callGeminiJSON` | `enhanceLookupWithAI (L202)` | maxTok:320 |
| `js/speaking/custom_drills.js:L173` | `callGeminiJSON` | `generateCustomScenario (L82)` | thinking:medium, maxTok:12288 |
| `js/speaking/quest.js:L334` | `callGeminiJSON` | `requestStarterChunks (L327)` | thinking:low, profile:feedback |
| `js/speaking/quest.js:L413` | `callGeminiJSON` | `sendStage3 (L376)` | thinking:low, profile:feedback |
| `js/vocab/restock_triplet.js:L68` | `callGeminiJSON` | `generateTripletDialogue (L46)` | profile:feedback |
| `js/vocab/restock_triplet.js:L260` | `callGeminiJSON` | `restockFromGemini (L205)` | thinking:low, profile:feedback, maxTok:8192 |
| `js/writing_coach.js:L388` | `callGeminiJSON` | `gradeEssayWithAI (L336)` | profile:feedback, maxTok:4096 |

## 4. 四方欄位契約矩陣（Producer ⇄ Validator ⇄ Web UI ⇄ Handout v2）

| 模組 | 關鍵欄位 | Producer (Prompt) | Validator | Web UI | Handout v2 | 備註 |
|---|---|---|---|---|---|---|
| Listening（平日 CASUAL/IELTS） | `ielts_notes.topic_heading` | ✓ scripts/prompts/daily_pack.md:L123 | ✓ scripts/validators/daily.mjs:L412 | ✓ js/listening/render_s1_s2.js:L83 | — | 非 TOEIC 軌標題 |
| Listening（平日 CASUAL/IELTS） | `ielts_notes.bullets[].prefix / suffix / blank_answer` | ✓ scripts/prompts/daily_pack.md:L68 | ✓ scripts/validators/daily.mjs:L420 | ✓ js/listening/render_s1_s2.js:L88 | ✓ rw_template.html:L128 | 填空題物件陣列（禁用純字串） |
| Listening（平日） | `speakers.{A,B}` | ✓ scripts/prompts/daily_pack.md:L121 | ✓ scripts/lib/pack_writer.mjs:L379 | ✓ js/listening/gen.js:L369 | — | 物件鍵 A/B（週末才是陣列） |
| Listening（平日） | `xray_highlights[].note_zh` | ✓ scripts/prompts/daily_pack.md:L17 | ✓ scripts/validators/daily.mjs:L397 | ✓ js/listening/exam_long.js:L466 | — | 平日與週末統一使用 note_zh（舊 tip_zh 已一次性遷移淘汰） |
| Listening（平日） | `connected_speech[].tip_zh` | ✓ scripts/prompts/daily_pack.md:L51 | ✓ scripts/validators/daily.mjs:L430 | ✓ js/listening/render_s3.js:L333 | ✓ build_handout_skeleton.mjs:L174 | 連音提示（搭配 sound_hint） |
| Listening（平日 TOEIC） | `toeic_questions[].answerIndex` | ✓ scripts/prompts/daily_pack.md:L89 | ✓ scripts/validators/daily.mjs:L86 | ✓ js/listening/gen.js:L22 | ✓ build_handout_skeleton.mjs:L198 | 0-based 選擇題索引 |
| Listening（週末） | `sets[].speakers[] / questions[]` | ✓ scripts/prompts/weekend_pack.md:L39 | ✓ scripts/validators/weekend.mjs:L162 | ✓ js/listening/exam_long.js:L46 | ✓ build_handout_skeleton.mjs:L253 | 長篇精聽獨立 schema（陣列型 speakers） |
| Reading（平日） | `recall_drills[] (R2)` | ✓ scripts/prompts/daily_pack.md:L75 | ✓ scripts/validators/daily.mjs:L269 | ✓ js/reading/actions.js:L471 | — | 主動回想練習（3 題/篇） |
| Reading（平日） | `read_to_speak_starter / models (R5)` | ✓ scripts/prompts/daily_pack.md:L98 | ✓ scripts/validators/daily.mjs:L149 | ✓ js/reading/gen.js:L212 | ✓ build_handout_skeleton.mjs:L179 | 讀後轉說鷹架與雙軌範文 |
| Drama（平日） | `dialogue[].acting_cue_zh / l2_anti_literal_hint` | ✓ scripts/prompts/daily_pack.md:L17 | ✓ scripts/validators/daily.mjs:L471 | ✓ js/drama/gen.js:L301 | ✓ build_handout_skeleton.mjs:L307 | Role B 必填情緒提示與反直譯提示 |
| Grammar（跨模組） | `grammar_drills[] (R3)` | ✓ scripts/prompts/daily_pack.md:L7 | ✓ scripts/validators/daily.mjs:L315 | ✓ js/grammar/engines.js:L37 | — | 打包後寫入 grammarDrillsIndex；需 100% 覆蓋當日 grammar_ids 聯集 |
| Drama（延伸） | `dialogue[].beat_zh` | ✓ js/drama/gen.js:L261 | ✓ scripts/lib/prompt_renderer.mjs:L290 | ✓ js/drama/render.js:L168 | — | 10 輪 5-Beat 談判路標（B1:8 / A2+:6）；播演 UI 標籤並映射講義 signpost |
| Drama（延伸續拍） | `_extEp / _extHistory / _extBrief` | ✓ js/drama/gen.js:L445 | ✓ scripts/lib/pack_writer.mjs:L93 | ✓ js/drama/gen.js:L506 | — | 獨立於 state.sitcomHistory；匯出 JSON 自帶近 3 集摘要與原始事件脈絡 |
| Speaking（延伸） | `_isExtension / _splitChunks` | ✓ js/speaking/custom_drills.js:L186 | ✓ scripts/lib/pack_writer.mjs:L115 | ✓ js/speaking/quest_render.js:L425 | — | chunks[0..2] 主攻 + chunks[3..4] 加分；與頂層 customMission 隔離 |

## 5. 自動化契約偏移與資料風險報告（Drift Report）

✓ 目前無偵測到契約偏移或資料包欄位錯誤。

## 6. 自動化測試與驗證入口

### `tests/anti_mislearning_pipeline.test.mjs` (151 lines, 7 cases)
- 1. grammar_canon.json covers all 30 nodes (G01-G27 + M01-M03) with aligned formulas/bullets, valid quizzes, and zero banned terms (L16)
- 2. linguistic_gate HARD_FAIL catches drop-in a/an, double function word, unbalanced HTML, identical wrong/right, prompt leak, and banned 夥伴 (L31)
- 3. linguistic_gate WARN isolates per-speaker dialect sandbox and catches 2027-01-01 dedup & duration mismatch without blocking HARD_FAIL (L66)
- 4. build_handout_skeleton.mjs deterministically pre-assembles RW + Speaking skeletons from real pack and grammar_canon.json (L94)
- 5. extract_blind_exam strips answers/explanations and compareBlindAnswers flags mismatches (L107)
- 6. Scaling guards: 21d sliding AVOID_WORDS caps at <=100 and category-filtered taboo hooks prune unrelated categories (L126)
- 7. SKILL.md is slimmed < 22 KB and extract_review_digest handles pack JSON + synDropIn (L140)

### `tests/feature_modules_p1.test.mjs` (220 lines, 6 cases)
- Wave 4b-2 (Speaking): completeStage2 triggers Turn 1 countdown and completing Stage 3 marks speaking daily task (L53)
- Wave 4b-2 (Speaking): playStage3FullReplay resets button cleanly on onBlocked/onError (L81)
- Wave 4b-3 (Vocab): startSourceReview switches vaultTab to words & Quiz caches options across re-render (L103)
- Wave 4b-3 (Grammar): getHomePreview includes all 30 nodes, open(drill, M01) works, sendWeaknessToDrama has no ReferenceError, and blank regex replaces 7 underscores (L132)
- Wave 4b-3 (Writing Coach & Extensive Input): failed fetches do not permanently lock empty cache & custom URL honors reading type (L152)
- Wave 4b-3 (ChunkSRS): overrideLastGrade rolls back chunk_srs_leech error log when overriding fail to pass (L192)

### `tests/handout_qa.test.mjs` (81 lines, 5 cases)
- Case #5: detects Comma Splice and unnatural "sign a rule" in clean reading bucket (L5)
- Case #10: detects missing stress marker, missing avoid reason, and wrong-bucket comma splice (L22)
- Case #12: detects duplicate appendix questions with high token overlap (L38)
- Spelling consistency: detects UK/US mix inside clean bucket (L51)
- Clean high-quality handout passes with zero issues (L68)

### `tests/p0_data_safety.test.mjs` (270 lines, 13 cases)
- P0-1/P0-2 Static guard: all DT*.method and C()/V()/D().method calls exist on exports & no invalid LHS assignment (L8)
- P0-3: collectCoachPicks saves word picks without ReferenceError on state (L57)
- P0-4: renderGrammarNodeBadges and openGrammarQuickDrawer handle M01-M03 micro-trap nodes without TypeError (L70)
- P0-5: DTVocab.generateTripletDialogue calls callGeminiJSON with string prompt (not object) (L78)
- P0-6: weekendState tracks 5th step "writing" and writing_coach marks it done on submit (L96)
- P0-7: pruneArchivedWords/Fixes prune mastered items and cleanupLegacyAndCache clears dt_word_cache (L105)
- P0-8: pushRecentHistory deduplicates IDB-backed reading entries by title and never wipes on empty title (L124)
- P0-9: Reading & Listening loadRecent preserve examLongRecId after loadArticle/loadPack (L138)
- P0-10: rw_template.html esc() escapes HTML & checkWordDedupShrinkage allows 3-5 unique focal words (L172)
- P0-11: loadState preserves profile when words array is legitimately empty (L183)
- P0-12 & P0-13: mergeBackupPayload merges all 4 vaults & buildBackupPayload exports hist_grammar_drills_* blobs (L197)
- P0-14: restoreBackupPayload rolls back & wraps localStorage quota errors safely (L227)
- P0-15: dt_chunk_srs >2000 overflow cards survive save, hydrate/read-back, and backup export (L254)

### `tests/phase1_validator.test.mjs` (304 lines, 7 cases)
- R10: rejects short reading (215 words for B1) and accepts 280 words (L78)
- R1: rejects missing or duplicate mid_version in sentence_evolution (L92)
- R5: rejects ellipsis in starter and unmatched used_collocations (L106)
- R7: validates register three-way enum and confusables structure (L116)
- Legacy packs in data/packs/ remain valid JSON and 2026-12-24 has patched 6 words (L129)
- handout unified linguistic_gate (common, rw, multi-script speaking, Edge TTS CJK, weekend blockers) and offline bundle pass (L145)
- 6. handout template scripts pass syntax check and HandoutShell.highlightBlockers preserves HTML tags (L269)

### `tests/phase2_srs_and_merge.test.mjs` (190 lines, 4 cases)
- DTChunkSRS: CK-<slug> dedup and Levenshtein auto-grading (L60)
- DTChunkSRS: SM-2 Ease-Hell protection, leech auto-suspend & dt_error_log write (L80)
- DTChunkSRS: daily quota (8 new / 30 review) and >100 backlog pauses new cards (L121)
- DTCore: mergeBackupPayload idempotency + Bug 1 grammarStats Gist sync fix (L154)

### `tests/phase3_4_5_full_loop.test.mjs` (372 lines, 8 cases)
- R2: active recall loose contraction matching & recall_drills validator (L79)
- R3: grammar_drills 100% union coverage and item validation (L114)
- A2/A3: DTWriting tier rubrics, upgraded anti-hallucination (ellipsis, typo-snap, short-word block) & calibrated essays (L152)
- D3: buildCompactGeneratorState active-beats-mastered weight, max-1 mastered cap, & < 2.8 KB budget (L210)
- DTChunkSRS: real daily quota cap across sessions & clean overrideLastGrade rollback (L242)
- Wave CEFR + Bug 2 fix (reviewWords/B2+/C1 ranges) + irregular/phrasal inflection + R4 distinct e_ref (L268)
- Weekend W5 validators (match_heading, multi_passage, ielts_monologue) & blank grading bug fix (L314)
- Dual-track grammar: G01-G27 + M01-M03 unified lookup, dynamic validation & summary denominator (L351)

### `tests/phase6_strategy_layer.test.mjs` (293 lines, 6 cases)
- 1. data/exam_specs.json and data/strategy_cards.json (20 original cards) meet all structural rules (L79)
- 2. DTStrategy rotation (both alternating, weakness ranking, 60-day mastery, merge idempotency) (L109)
- 3. DTCore buildCompactGeneratorState includes strategyWeek and stays < 2800 bytes (L181)
- 4. generator_lottery ingestStatePayloadIntoLedger, decideStrategyFlashDay, and prompts (L189)
- 5. validate_and_pack.mjs validates trap_type, distractor_rationale, paraphrase_pair, NG reason, and strategy_flash (L238)
- 6. tools/handout templates preserve __JSON_DATA__ placeholder and support v6.2 strategy fields (L282)

### `tests/phase7_code_review_wave1_3.test.mjs` (614 lines, 5 cases)
- Wave 1 (core.js): incrementSpoken/recordWPM/avgWpm, SRS_INTERVALS vault review, G25-G27/M01-M03, callGeminiJSON temperature (L135)
- Wave 1 & 3 (writing_coach.js): 40m_essay render fix, paragraph_notes, boundGrammar check, band clamp, calibration taskType (L196)
- Wave 1 & 2 (listening.js, drama.js, reading.js): A2+ MC questions normalization, Stage 3 shadowCheckSentence(this), drama fixes, X-Ray imitation UI (L319)
- Wave 2 (validate_and_pack.mjs & SKILL.md): listening schema checks, R4 content overlap guard, word dedup shrinkage, SKILL.md EN_ONLY_KEYS & speaking gate (L409)
- Wave 3 (core.js & generator_lottery.mjs): resolveGrammarIdFromTagOrText, dynamic L1/L2/D1 scaling, register-aware reviewWords, 1v1 Few-shots & weekend targetErrors (L539)

### `tests/refactor_export_guard.test.mjs` (263 lines, 8 cases)
- Export guard: all 9 core/feature modules match locked snapshots (L26)
- Topology guard: sub-modules in index.html load strictly before their host facade (L43)
- Architecture guard: core.js is a thin UI-free facade with clean composition (L76)
- Size budget guard: EVERY js/**/*.js and scripts/**/*.mjs stays <= 700 lines (L87)
- CI guard: docs/_CODEMAP.md < 22 KB, HTML asset ?v= hashes fresh, and engineering invariants hold (L111)
- Prompt template guard: daily & weekend prompts render with zero unresolved placeholders (L154)
- Boot smoke guard: external js/app.js + js/handout_reader.js initialize DTApp cleanly without errors (L186)
- Runtime facade guard: syncWithGist & ExamLong reading/listening render without ReferenceError (L208)

### `tests/storage_registry_sync.test.mjs` (182 lines, 7 cases)
- 1. STORAGE_REGISTRY covers all 22 localStorage keys + 2 IDB DBs and drives resetAllLearningData without wiping credentials (L5)
- 2. V6->V7 boot migration offloads inline listening/drama/speaking payloads to IDB without losing progress (L29)
- 3. Lightweight personal backup omits heavy _idbBlobs while full archive includes them (L55)
- 4. syncStaticPacks enforces 21-day sliding auto-sync window and fetchPackOnDemand lazy-loads older packs (L71)
- 5. syncWithGist aborts instead of clobbering remote data when Gist is truncated or JSON is corrupted (L108)
- 6. callGeminiJSON centrally records AI quota and parses top-level JSON array responses (L135)
- 7. DTApp syncDrawerUI populates compact AI quota summary row (L156)

### `tests/topic_dehomogenization.test.mjs` (300 lines, 11 cases)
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

### `tests/voice_and_exam_long.test.mjs` (165 lines, 6 cases)
- Wave 4a: getMultiSpeakerCacheKey includes voiceName and accent so rerollCasting busts cache (L5)
- Wave 4a: speakWebSpeech respects stopAll() even when keepQueue is false (L30)
- Wave 4a: startGeminiMic stops audio tracks if cancelled while getUserMedia is pending (L71)
- Wave 4a: createTtsUpgradeController manages lifecycle and cancel cleanly (L99)
- Wave 4a: DTExamLongShared.handleVocabAttribution creates populated ChunkSRS card (never blank) (L118)
- Wave 4a: DTStrategy.recordDrillSession does not duplicate dt_error_log entries on attribution updates (L136)

## 7. 模組與測試反查索引（Source → Tests）

| 原始碼檔案 | 對應測試檔 | 關鍵測試案例數 |
|---|---|---:|
| `js/app.js` | `p0_data_safety.test.mjs`, `refactor_export_guard.test.mjs`, `storage_registry_sync.test.mjs` | 28 |
| `js/chunk_srs.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `voice_and_exam_long.test.mjs` | 42 |
| `js/core.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 63 |
| `js/core/ai_helpers.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/ai.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/coach_picks.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/diversity.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/grammar_map.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/history_weekend.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/logs_quota.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/metrics_utils.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/state_vocab.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/storage_registry.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/sync_backup.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/sync_packs.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/ui_components.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/core/vaults.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase2_srs_and_merge.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 55 |
| `js/drama.js` | `p0_data_safety.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs`, `storage_registry_sync.test.mjs` | 33 |
| `js/drama/acting.js` | `phase7_code_review_wave1_3.test.mjs` | 5 |
| `js/drama/broadcast.js` | `phase7_code_review_wave1_3.test.mjs` | 5 |
| `js/drama/gen.js` | `phase7_code_review_wave1_3.test.mjs` | 5 |
| `js/drama/render.js` | `phase7_code_review_wave1_3.test.mjs` | 5 |
| `js/exam_long_shared.js` | `refactor_export_guard.test.mjs` | 8 |
| `js/extensive_input.js` | `feature_modules_p1.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 19 |
| `js/grammar_lessons_data.js` | `refactor_export_guard.test.mjs` | 8 |
| `js/grammar.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs`, `storage_registry_sync.test.mjs` | 39 |
| `js/grammar/engines.js` | `feature_modules_p1.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 11 |
| `js/grammar/render.js` | `feature_modules_p1.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 11 |
| `js/handout_reader.js` | `refactor_export_guard.test.mjs` | 8 |
| `js/listening.js` | `p0_data_safety.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs`, `storage_registry_sync.test.mjs` | 41 |
| `js/listening/exam_long.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `js/listening/gen.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `js/listening/render_s1_s2.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `js/listening/render_s3.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `js/reading.js` | `p0_data_safety.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs`, `storage_registry_sync.test.mjs` | 41 |
| `js/reading/actions.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `js/reading/exam_long.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `js/reading/gen.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `js/reading/lookup.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `js/reading/render_s1_s2.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `js/reading/render_s3.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 13 |
| `js/speaking.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs`, `storage_registry_sync.test.mjs` | 39 |
| `js/speaking/custom_drills.js` | `feature_modules_p1.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 11 |
| `js/speaking/home_render.js` | `feature_modules_p1.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 11 |
| `js/speaking/quest_render.js` | `feature_modules_p1.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 11 |
| `js/speaking/quest.js` | `feature_modules_p1.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 11 |
| `js/strategy.js` | `p0_data_safety.test.mjs`, `phase6_strategy_layer.test.mjs`, `refactor_export_guard.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 40 |
| `js/strategy/render.js` | `phase6_strategy_layer.test.mjs`, `voice_and_exam_long.test.mjs` | 12 |
| `js/vocab.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `refactor_export_guard.test.mjs`, `storage_registry_sync.test.mjs` | 34 |
| `js/vocab/render.js` | `feature_modules_p1.test.mjs` | 6 |
| `js/vocab/restock_triplet.js` | `feature_modules_p1.test.mjs` | 6 |
| `js/vocab/sprint_quiz.js` | `feature_modules_p1.test.mjs` | 6 |
| `js/voice.js` | `p0_data_safety.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs`, `storage_registry_sync.test.mjs`, `voice_and_exam_long.test.mjs` | 47 |
| `js/voice/multi_mic.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `voice_and_exam_long.test.mjs` | 19 |
| `js/voice/persona.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `voice_and_exam_long.test.mjs` | 19 |
| `js/voice/player.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `voice_and_exam_long.test.mjs` | 19 |
| `js/voice/tts_cache.js` | `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `voice_and_exam_long.test.mjs` | 19 |
| `js/writing_coach_render.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs` | 40 |
| `js/writing_coach.js` | `feature_modules_p1.test.mjs`, `p0_data_safety.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs`, `storage_registry_sync.test.mjs` | 47 |
| `scripts/build_handout_skeleton.mjs` | `anti_mislearning_pipeline.test.mjs` | 7 |
| `scripts/bundle_handout_offline.mjs` | `phase1_validator.test.mjs`, `refactor_export_guard.test.mjs` | 15 |
| `scripts/generator_lottery.mjs` | `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs`, `refactor_export_guard.test.mjs`, `topic_dehomogenization.test.mjs` | 38 |
| `scripts/lib/lottery_matrix.mjs` | `anti_mislearning_pipeline.test.mjs` | 7 |
| `scripts/lib/prompt_renderer.mjs` | `anti_mislearning_pipeline.test.mjs` | 7 |
| `scripts/qa/extract_blind_exam.mjs` | `anti_mislearning_pipeline.test.mjs` | 7 |
| `scripts/qa/extract_review_digest.mjs` | `anti_mislearning_pipeline.test.mjs` | 7 |
| `scripts/qa/handout_qa.mjs` | `handout_qa.test.mjs` | 5 |
| `scripts/qa/linguistic_gate.mjs` | `anti_mislearning_pipeline.test.mjs`, `phase1_validator.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 19 |
| `scripts/sync_asset_versions.mjs` | `refactor_export_guard.test.mjs` | 8 |
| `scripts/validate_and_pack.mjs` | `p0_data_safety.test.mjs`, `phase1_validator.test.mjs`, `phase3_4_5_full_loop.test.mjs`, `phase6_strategy_layer.test.mjs`, `phase7_code_review_wave1_3.test.mjs` | 39 |
