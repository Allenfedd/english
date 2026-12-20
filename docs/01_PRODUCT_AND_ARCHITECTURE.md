# Dual-Track English OS v6 — 產品宗旨與系統架構規格書

> **定位**：本文件為 Dual-Track English OS v6 的唯一真實來源（Single Source of Truth），整合產品教學哲學、UI/資料規範、技術架構、備份合併機制與 AI/語音管線。任何 AI Coding Agent 在修改程式碼或調整功能前，應先完整閱讀本文件。

---

## 1. 核心產品宗旨與教學哲學

* **母語者語感教練，而非傳統文法書**：
  * 拒絕孤立死背單字與機械式刷題。所有高階單字、片語或長難句解析，必須提供 **「自然台灣口語中文語意 ＋ 💬 日常口語平替（`casual_alt`）＋ ❌ 中式直譯地雷 / ✅ 母語道地寫法」**。
* **雙軌並進與 24 節點文法總地圖（`G01`–`G24`）**：
  * 目標路徑為 `A2+ Warmup → TOEIC 900 + IELTS 8.0 + Natural Daily Fluency`。
  * 以 **24 節點文法總地圖（`G01`–`G24`，完整定義見 [03_EXTERNAL_AI_CONTENT_SPEC.md §1.3](./03_EXTERNAL_AI_CONTENT_SPEC.md#13-完整-24-節點文法總地圖定義grammar_master_nodesg01g24) 與 `js/core.js` `GRAMMAR_MASTER_NODES`）** 作為全站中央大腦：
    * **Lv.1 英文總文法骨架（`G01`–`G08`）**：底層語序、時態時間軸與三大子句。
    * **Lv.2 多益精準考點（`G09`–`G16`）**：Part 5/6 高速辨識（詞性、主謂一致、介係詞 vs. 連接詞、商務條件與虛擬語氣）。
    * **Lv.3 雅思高分結構（`G17`–`G24`）**：GRA 7.0+ 句型多樣性（動名詞主詞、名詞化、分詞構句、Hedging、倒裝、口語話語標記）。
  * 每個節點追蹤 **4 階熟練度**（`unseen` → `concept` → `input` → `output`）與 **實戰盲區（`blindspot`）**。
* **多國沉浸宇宙與高多樣性防撞梗**：
  * 實戰模組（精讀、精聽、微短劇）融合多國口音（`en-US`、`en-GB`、`en-AU`、`en-CA`、`en-IE`、`en-IN` 等）與嚴格地區用字隔離。
  * 透過 `DT_SHARED_MATRIX`（[shared_matrix.js](file:///home/antigravity/Allenfedd/english/js/shared_matrix.js) 單一來源）抽籤（含 `sameRegion` 同區鎖定、`settingCity` 場景城市與 30% 中性日常話題）與 `dt_gen_history` 歷史去重，避免題材與角色重複。
* **沉浸階段零干擾原則（Zero-Spoiler Rule）**：
  * 在 **精讀第 1 階段限時閱讀**、**精聽盲聽答題**、**微短劇廣播模式** 期間，畫面維持純淨沉浸，嚴禁提前顯示文法標籤或反白。
  * 僅在 **復盤階段（精讀第 3 階段 / 精聽 STAGE 3）** 與 **輸出驗收階段** 才點亮結構解析與推薦收藏；若從文法總地圖「帶著文法去實戰」，僅於頂部顯示精簡 **`🎯 Mission Bar`**。

---

## 2. 三軌資產庫與 UI/UX 規範

* **全站三軌資產分類與儲存**：
  1. **高階單字（`state.words`）**：嚴格過濾純機能詞與 A1–A2 基礎字，鎖定 B1+～C1 高價值詞彙（含錯句本 `type: 'sentence_fix'`）。
  2. **口語慣用與語塊（`dt_idiom_vault`）**：固定 5 大標籤（`#高頻動詞片語`、`#立場與接話反應`、`#習慣用語與比喻`、`#程度與狀態形容語塊`、`#介係詞固定搭配`）。
  3. **文法與邏輯骨架（`dt_grammar_vault`）**：固定 6 大標籤（`#轉折與對比`、`#因果與條件假設`、`#分詞與名詞化精簡`、`#語氣與情態分寸`、`#時態與完成式時間軸`、`#強調與平行結構`），並關聯 `G01`–`G24`。
  4. **文法地圖狀態（`dt_grammar_map_state`）**：儲存 24 節點的 `status`、`inputCount`、`outputCount`、`blindspot`。
* **共用元件集中管理（Single Source of Truth in `js/core.js`）**：
  * 禁止在各模組重複硬編碼共用卡片：`renderVocabCard()`、`renderGrammarPatternCard()`、`renderCoachPicksBox()`（含 `⚡ 一鍵全收` 原子分流與自動隱藏已收藏）、`openGrammarQuickDrawer(nodeId)`（側邊輕量抽屜，不中斷學習上下文）、`inferGrammarVaultTag()` / `inferIdiomVaultTag()`。
* **極簡深色模式（Dark Lavender）**：
  * 雙軸漸進式精讀：分離「內容難度（`A2+`/`B1`/`B2`/`C1`）」與「鷹架模式（`全解`/`結構`/`亮點`）」，並依 SRS 與文法地圖熟練度支援 0-Token 自動褪色（Auto-Fading）。

---

## 3. 系統架構與檔案地圖

* **Runtime**：Zero-build 純前端 HTML5 + Tailwind CSS（CDN）+ Vanilla JS（IIFE 掛載於 `window.*`），部署於 GitHub Pages，支援 iOS Safari PWA（`manifest.json`）。
* **腳本載入順序（`index.html`，順序不可錯亂）**：
  `js/data.js` → `js/config.js` → `js/shared_matrix.js` → `js/core.js` → `js/voice.js` → `js/speaking.js` → `js/reading.js` → `js/listening.js` → `js/drama.js` → `js/vocab.js` → `js/grammar.js` → `js/weekend.js` → `index.html` 內嵌 `window.DTApp`。

| 檔案 | 全域物件 | 核心職責 |
| :--- | :--- | :--- |
| `index.html` | `DTApp` | App Shell、Dark Lavender CSS 變數、導覽列、設定抽屜（API Key、模型、口音、麥克風測試、教練微調面板、儲存診斷、**匯出 / 覆蓋還原 / 合併匯入**）、共用 Modals。 |
| `js/data.js` | `DTData` | 靜態種子資料（`INITIAL_TODAY_WORDS`、`RESERVE_POOL`、`A1_A2_BLOCKLIST`、`SPEAKING_MISSIONS`、`GRAMMAR_TAGS`、`TOEIC_PART5_BANK`）。 |
| `js/config.js` | `DTConfig` | `LEVEL_PROFILES`（含對齊真實語料之 `sentenceWordsTarget`：A2+ 8–13 至 C1+ 18–28 字、B1 起 `thinkingLevel: 'medium'`）、`SCAFFOLD_PROFILES`、`MODULE_REGISTRY`、`API_TUNING`、`UI_PREFS` 及 `dt_coach_config_overrides_v1` 覆寫。 |
| `js/shared_matrix.js` | `DT_SHARED_MATRIX` | 瀏覽器與 Node.js 共用之**單一多樣性矩陣來源**（口音配對、`SETTING_CITIES`、51 職人設、23 情境框架、`sameRegion` 鎖定、30% 中性話題、地區慣用語庫、節奏藍圖）。 |
| `js/core.js` | `DTCore` | 狀態持久化（`dual_track_english_os_v6`）、`storageAdapter`（IndexedDB offload）、備份/覆蓋/合併（`buildBackupPayload` / `restoreBackupPayload` / `mergeBackupPayload`）、雲端同步（`syncStaticPacks` + `syncWithGist`）、15–75 歲全齡多樣性引擎、24 文法節點、Coach `full+`（7 條規則）、`callGeminiJSON()`、共用 UI 元件。 |
| `js/voice.js` | `DTVoice` | 統一語音引擎：Gemini Native TTS（4 模型備援 + 雙人多角色合成 + 15–75 歲年齡提示鎖定）、`HTMLAudioElement`（`preservesPitch = true`）、IndexedDB 音訊快取、Web Speech API fallback、`transcribeWithGemini`（`gemini-transcribe-1`）。 |
| `js/speaking.js` | `DTSpeaking` | 首頁「今日任務」儀表板、6 模組檢核、3 關口說任務（S1 拆解 / S2 重組 / S3 角色扮演）、自訂情境生成。 |
| `js/reading.js` | `DTReading` | 3 階段精讀（`A2+`–`C1` + 自訂貼上文章 + 唯讀長篇閱讀渲染）、3 模式鷹架切換、0-Token 循序朗讀器、X-ray 長難句與仿寫、微寫作批改、4 層點字查詢。 |
| `js/listening.js` | `DTListening` | 多國口音精聽（TOEIC / IELTS / Casual + 唯讀長篇聽力渲染）、Stage 1 預讀、Stage 2 播放卡、Stage 3 逐字稿與連音 X-ray。 |
| `js/drama.js` | `DTDrama` | 微短劇（單集 / Sitcom 連續劇）、廣播模式（單次 TTS + 多倍速播放）、演戲模式（L1 / L2 / L3 即興）。 |
| `js/vocab.js` | `DTVocab` | 三軌詞庫中心（3 態手動狀態機 `unreviewed` / `review` / `mastered` + `sentence_fix` + 慣用語庫 + 文法庫）、5 題快閃衝刺、AI 單字補貨。 |
| `js/grammar.js` | `DTGrammar` | 24 節點文法總地圖、8 大微講義、專項刷題、句子手術台（`spot` / `combine`）、雷達圖。 |
| `js/weekend.js` | `DTWeekend` | 週末深讀唯讀播放器與 4 步檢核清單（直接讀取已匯入之 `_examLong: true` 長篇教材包，0 API 消耗）。 |

---

## 4. 資料儲存、雲端同步與合併匯入規格

### `localStorage` 與 `IndexedDB` 鍵值總表（16 項 + 2 個 IndexedDB）

#### 1. 學習資料（`resetAllLearningData()` 會清空）
| Key | 用途 | 所在模組 |
| --- | --- | --- |
| `dual_track_english_os_v6` | 主學習狀態 JSON（含單字庫、歷史清單、統計與 **`weekendState`**） | `js/core.js` |
| `dt_loaded_packs` | 已自動匯入之靜態教材包 ID 清單 | `js/core.js` |
| `dt_grammar_vault` | 文法句型收藏庫 | `js/core.js` |
| `dt_idiom_vault` | 口語語塊收藏庫 | `js/core.js` |
| `dt_grammar_map_state` | 24 節點文法總地圖進度與 `blindspot` | `js/core.js` |
| `dt_gen_history` | 精讀／精聽／微短劇生成冷卻歷史（含 `topic_angle` / `setting_city`） | `js/core.js` |
| `dt_word_cache` | 點字查字典快取（上限 500 筆） | `js/core.js` |
| `dt_gist_last_sync` | 上次 Gist 同步時間戳（24h 自動同步節流用） | `js/core.js` |
| `dt_recent_speaking_missions` | 口說近期 3 個任務冷卻 | `js/speaking.js` |
| `dt_s3_recent_starters` | 口說 Stage 3 近期 3 組開場句型冷卻 | `js/speaking.js` |
| `dt_blob_fb_*` | IndexedDB 不可用時之 `localStorage` fallback | `js/core.js` |

#### 2. 憑證與同步設定（重置時**保留**、不納入備份匯出）
| Key | 用途 | 所在模組 |
| --- | --- | --- |
| `dual_track_gemini_api_key` | Gemini API Key | `js/core.js` |
| `dt_gist_sync_id` | Secret Gist ID | `js/core.js` |
| `dt_gist_sync_token` | GitHub Classic PAT（`gist` 權限） | `js/core.js` |

#### 3. 偏好設定（重置時**保留**）
| Key | 用途 | 所在模組 |
| --- | --- | --- |
| `dual_track_font_scale_v6` | 字體大小縮放 | `js/core.js` |
| `dt_reading_scaffold_mode_v1` | 精讀鷹架顯示偏好 | `js/reading.js` |

#### 4. IndexedDB（大容量儲存）
| DB 名稱 / Store | 用途 | 重置行為 |
| --- | --- | --- |
| `dt_english_data_v1` (`kv_blobs`) | 大篇精讀全文／`vocab_glossary` blobs | `resetAllLearningData()` **會清空** |
| `dt_english_audio_cache_v1` (`clips`) | 離線 AI TTS 語音 WAV 快取 | **保留**（獨立按鈕管理） |

### 雙軌雲端同步（純 GitHub 方案 C + B）
* **方案 C（靜態教材自動分發）**：`data/manifest.json` 與 `data/packs/*.json`。App 啟動時自動背景 `fetch` 未載入之教材包並呼叫 `mergeBackupPayload()` 增量匯入，並記錄於 `dt_loaded_packs`。
* **方案 B（Secret Gist 進度同步）**：透過本機設定之 `dt_gist_sync_id` 與僅限 `gist` 權限之 Classic PAT，將精簡快照（`dt_sync_state_v1`：單字 `status`、`customWords`、`dt_grammar_map_state`、`grammarStats` 與修正後之完整 `dt_gen_history` 物件）同步至 `dt_sync_state.json`；**自動同步預設每 24 小時最多 1 次**（手動點擊「儲存並立即同步」會以 `force: true` 立即執行）。
* **輕量產包狀態碼（`copyGeneratorStateCode`）**：免 Token／免下載檔案，一鍵複製 1–2 KB 之 `dt_gen_state_v1`（含 `grammarMapState`、`grammarStats` 與手動／查字新增之 `extraNormKeys`），可直接交給 `scripts/pack.mjs --import-state`。

### 手動匯出與雙模式匯入（`DTApp` + `DTCore`）
* **匯出（`exportBackupJson`）**：透過 `buildBackupPayload()` 打包主狀態（含 `weekendState`）、`_idbBlobs` 與 `_vaults`（格式標記 `dt_english_os_v6`）。
* **模式 1：覆蓋還原（`restoreBackupPayload`）**：完整驗證並覆蓋本機資料後重新載入頁面（並相容舊備份內的 `dt_weekend_state_v1` 自動併入 `weekendState`）。
* **模式 2：合併匯入（`mergeBackupPayload`）**：**完全不覆蓋**既有進度、統計與設定（如 `dayNumber`、`todayDone`、`grammarStats`、`ttsQuotaStats` 等），僅對學習內容做增量去重合併，亦相容只帶部分欄位的輕量增量 JSON：
  1. `words`：以 `normKey`（小寫、去連字號與多餘空白）去重，僅 `push` 新字，完全保留舊字的 `status`（`unreviewed` / `review` / `mastered`）與練習紀錄。
  2. `recentHistory`（`reading`、`listening`、`drama`、`speaking`）：以 `item.id` 去重，僅將新項目 `unshift` 至最前，保留舊紀錄狀態，並自動反推寫入 `dt_gen_history`。
  3. `_idbBlobs`：僅在本地 IndexedDB 該 `key` 不存在或為空時寫入，不清空既有資料。
  4. `customMission`：僅在本地為空時帶入；若已有進行中任務則保留原任務。

---

## 5. AI 生成與語音管線（`js/core.js` & `js/voice.js`）

* **模型鏈與容錯**：
  * 主力文字/JSON 模型鏈：`gemini-4-hydrogen` → `gemini-3.8-flash` → `gemini-3.5-flash-lite`（僅在 HTTP `429` / `503` 自動切換，回傳物件掛載 `_usedModel` 與 `_isFallbackModel`）。
  * TTS 模型鏈：`gemini-3.8-flash-tts` → `gemini-3.8-flash-lite-tts` → `gemini-3.1-flash-tts-preview` → `gemini-2.5-flash-preview-tts`。
  * STT 模型：`gemini-transcribe-1`（`core.js` 與 `voice.js` 統一採逐字轉錄指令）。
  * 品管模型：`gemini-decision-2`（預設關閉 `enableDecision2: false`，含 404 熔斷器）。
* **三層 Coach System Prompt**：
  * `GLOBAL_COACH_SYSTEM_PROMPT`（`coachProfile: 'full'` / `full+`，7 條規則）：用於文章/對話/劇本生成（含真實語流與大人感鐵律、不限制口語縮寫地區）。
  * `COACH_FEEDBACK_SYSTEM_PROMPT`（`coachProfile: 'feedback'`，4 條規則）：專用於批改回饋、文法刷題與單字補貨。
  * `COACH_MIN_SYSTEM_PROMPT`（`coachProfile: 'min'`，3 條規則）：極簡底線（自然台灣繁中、地區隔離、40 字內）。
* **兩階段 Google Search（`useGoogleSearch: true`）**：第 1 階段開 `google_search` 純文字摘要近 7–14 天新聞（含日期與媒體來源）；第 2 階段以 `[VERIFIED RECENT NEWS FACTS - ...]` 注入後關閉搜尋並開啟 `responseMimeType: 'application/json'`。
* **Pre-Parse `MAX_TOKENS` 保護**：先檢查 `finishReason === 'MAX_TOKENS'` 再 `JSON.parse()`，避免截斷 JSON 靜默失敗。
* **個人化注入（`buildPersonalizationBlock`）**：從未學會單字庫（`status !== 'mastered'`）優先挑選最多 3 個 `review`／`unreviewed` 單字與最多 1 個錯誤率 $\ge 30\%$ 文法標籤，以軟性措辭融入內容。

---

## 6. 工程禁忌（Critical Invariants）

1. **禁止在頂層 `root.innerHTML` 容器加上 `.fade-in`**：會導致重繪時全螢幕閃黑。
2. **禁止覆寫 `.hidden { display: none !important; }`**：桌面版頂部導覽列依賴 Tailwind `lg:flex` 覆蓋 `.hidden`。
3. **所有 `localStorage` 與 `IndexedDB` 讀寫必須包在 `try/catch` 中**：因應 iOS Safari 私密瀏覽與配額限制。
4. **資料安全底線**：新增功能絕不可破壞或清空既有的 `state.words` 與歷史紀錄結構。
