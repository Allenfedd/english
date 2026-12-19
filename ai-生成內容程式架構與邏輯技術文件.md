# 英文學習 App — AI 生成內容程式架構與邏輯技術文件

## 1. API 呼叫架構總覽

### 1.1 使用的模型名稱與版本

* **主力文字／JSON 生成模型**（`core.js` `MODELS`）：
  * `gemini-4-hydrogen`（預設主力）
  * `gemini-3.8-flash`（第一備援）
  * `gemini-3.5-flash-lite`（極速回應備援）
* **語音合成模型（TTS）**（`voice.js` `TTS_MODELS`）：
  * `gemini-3.8-flash-tts`
  * `gemini-3.8-flash-lite-tts`
  * `gemini-3.1-flash-tts-preview`
  * `gemini-2.5-flash-preview-tts`
* **語音轉文字模型（STT）**（`voice.js`）：`gemini-transcribe-1`
* **品管分類輔助模型（預設關閉）**（`core.js`）：`gemini-decision-2`（由 `API_TUNING.enableDecision2` 控制，預設 `false`）

### 1.2 API 呼叫方式與進入點

* **架構**：純前端直呼（Browser `fetch` POST），無後端 API Route 或 Server Action（API Key 存放於 `localStorage`）。
* **統一文字／JSON 進入點**：`core.js` → `DTCore.callGeminiJSON(promptText, opts)`
* **Endpoint**：

  ```
  https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(key)}
  ```
* **Header**：`Content-Type: application/json`

### 1.3 共用參數、System Prompt、個人化注入與重試機制

* **`generationConfig`（`core.js`）**：

  * `responseMimeType`：預設 `'application/json'`（連網搜尋第 1 階段或 `plainTextMode: true` 時省略）。
  * `maxOutputTokens`：`plainTextMode: true` 時為 `1200`；其餘依各模組傳入 `opts.maxOutputTokens`（常見 `8192 / 12288 / 16384 / 24576`，單句拆解 `400`，查字補全 `100`）。
  * `thinkingConfig`：傳入 `opts.thinkingBudget`（如 `0`）或 `opts.thinkingLevel`（`'minimal' / 'MINIMAL'` 會正規化為 `'low'`；各模組依需求傳入 `'low'` 或 `'medium'`）。
  * `temperature` / `topP`：`callGeminiJSON` 未顯式設定（維持 Gemini 預設，避免影響 Thinking 模式推理）；僅 `voice.js` 的 `transcribeWithGemini` 固定設為 `temperature: 0`。
  * `responseSchema`：目前未啟用，依賴 `responseMimeType: 'application/json'` ＋ Prompt 內嵌 JSON 範本約束（後續若導入建議先從扁平端點局部試點）。

* **全域 `systemInstruction`（`GLOBAL_COACH_SYSTEM_PROMPT`，`core.js`）**：

  * 除非設定 `opts.skipGlobalCoach: true` 或 `opts.plainTextMode: true`，皆會透過 `buildCoachSystemInstruction(opts.systemInstruction || '')` 注入全域 6 條原則：
    1. 頂層語域定位
    2. 防直譯思考
    3. 雙軌對比解析
    4. 自然台灣繁中
    5. 地區口音用字隔離
    6. UI 字數上限
  * **口語縮寫、片語動詞與零教科書腔**僅寫在 `speaking.js` 與 `drama.js` 的局部 Prompt 中，不混入全域指令。

* **個人化注入（`buildPersonalizationBlock()`，`core.js`）**：

  * **到期字優先（Active Recycling）**：從 `state.words` 優先篩選 `nextReviewDate <= today`（`YYYY-MM-DD`）的到期字；不足 3 個時再以 `status === 'review'` 補齊，嚴格上限 **3 個**。
  * **弱點文法注入**：讀取 `state.grammarStats`，篩選符合 `total >= 3 && wrong >= 1 && errorRate >= 0.3` 的節點，挑選最多 **1 個**錯誤率最高的文法標籤注入。
  * 兩者皆採軟性措辭（*Naturally weave ... if they fit smoothly*），避免短文出現生硬拼裝句。

* **連網搜尋兩階段（`opts.useGoogleSearch: true`）**：

  1. **第 1 階段**：帶入 `tools: [{ google_search: {} }]` 與 `plainTextMode: true`，取得近 7–14 天真實新聞摘要。
  2. **第 2 階段**：將結果以 `[VERIFIED RECENT NEWS FACTS - USE THESE]` 注入原 Prompt，再生成結構化 JSON。

* **逾時、備援鏈與降級標記**：

  * 預設 Timeout：`60000ms`（可由 `opts.timeoutMs` 覆寫，支援外部 `AbortController.signal`）。
  * `modelChain`：依序為 `[primaryModel, ...MODELS.map(m => m.id).filter(id => id !== primaryModel)]`（除非 `opts.noFallback`）；遇 HTTP `429`、`503` 或配額／忙碌錯誤自動切換下一個模型重試。
  * **降級標記**：成功解析 JSON 後，於回傳結果附加：
    * `_usedModel`：實際命中的模型 ID
    * `_isFallbackModel`：`usedModel !== primaryModel`（若回傳值為陣列，改用 `Object.defineProperty(..., { enumerable: false })` 掛載，避免影響 `.map()` 與序列化）
  * **UI 顯示**：各模組透過共用 `DTCore.renderFallbackBadge(data)`，僅在 `data?._isFallbackModel === true` 時顯示 `⚡ 備援模型 (${modelLabel})` 標籤（舊歷史紀錄無此欄位時不顯示）。
  * **截斷檢查**：若 `finishReason === 'MAX_TOKENS'`，立即拋錯並提示「AI 回應超出長度上限，請重試」。

---

## 2. 各學習模組的 AI 生成邏輯

### 2.1 精讀模組（`js/reading.js`）

#### (A) AI 精讀文章生成（`generateAIArticle`）

* **用途**：依軌道、難度、語域與可選新聞搜尋，生成含斷句與文法拆解的精讀文章（搭配 P0.5-B 非阻塞背景生成）。
* **輸入資料**：`track`（`TOEIC` / `IELTS` / `DAILY`）、`level`（`A2+` / `B1` / `B2` / `C1`）、`customTopic`、`useNews`、`div`（防重複種子與語域提示）、`personalizationBlock`、`grammarNodesRef`（G01–G24）。
* **參數**：`thinkingLevel`: A2+/B1 為 `'low'`、B2/C1 為 `'medium'`；`maxOutputTokens`: A2+/B1 為 `8192`、B2/C1 為 `12288`（IELTS B2/C1 可達 `16384`）；`useGoogleSearch: useNews`。
* **核心 Prompt 規則**：所有英文句須完整放入 `sentences`；每個 chunk 保留句尾標點使 `chunks.join(" ")` 可還原原文；`core_idx` 僅標記核心 S+V chunk；`lit_zh` 用 `/` 對齊 `chunks` 數量；`nat_zh` 與直譯相同時設為 `null`；`glosses` 僅給 5–6 個高價值詞設 `hl: 1`；`xray_sentences[].original_sentence` 須逐字抄自原文。
* **主要欄位**：`title`, `track`, `level`, `register_tone?`, `grammar_ids?`, `summary_zh`, `key_blockers?`, `sentences[]`（`p`, `chunks`, `core_idx`, `lit_zh`, `nat_zh`, `glosses`, `g?`）, `collocations?`, `read_to_speak_prompt_zh`, `read_to_speak_starter?`, `read_to_speak_anti_literal_zh?`, `questions[]`, `xray_sentences[]`, `curated_picks?`, `meta_tags?`。

#### (B) 長篇閱讀實戰（`generateExamLong`）

* **用途**：先考後查輕量 JSON（TOEIC 跨篇 2–3 篇 / IELTS 長文 + T/F/NG）。
* **參數**：`thinkingLevel`: A2+/B1 為 `'low'`、B2/C1 為 `'medium'`；`maxOutputTokens: 16384`。
* **主要欄位**：`examType`（`toeic_multi` | `ielts_long`）, `level`, `title`, `passages[]`, `keySentences?`, `questions[]`（含 `evidenceQuote`, `evidencePassageIndex`, `evidenceBreakdown`）。

#### (C) 精讀輕量 AI 呼叫清單

| 函式 | 關鍵參數 | 輸出結構 |
| --- | --- | --- |
| `explainExamLongSentence` | `thinkingLevel: 'low'`, `maxOutputTokens: 400`, `skipGlobalCoach: true` | `{ zh, key_vocab, grammar_tip }` |
| `processCustomArticle` | `thinkingLevel: 'low'`, `maxOutputTokens: wcEst > 400 ? 24576 : 16384` | 同精讀精簡格式（`sentences`, `xray_sentences` 等） |
| `toggleStage1Zh` | `thinkingLevel: 'low'`, `timeoutMs: 35000` | `{ translations: [{ p_id, zh }] }` |
| `submitR2S` | `thinkingLevel: 'low'` | `{ anti_literal_diagnosis, natural, tip }` |
| `enhanceLookupWithAI` | `skipGlobalCoach: true`, `thinkingBudget: 0`, `maxOutputTokens: 100` | `{ zh_def, casual_alt }` |
| `submitXrayImitation` | `thinkingLevel: 'low'`, `skipGlobalCoach: true` | `{ grammar_fix_zh, contrast_tension_zh, anti_literal_fix_zh, natural, tip }` |
| `submitMicroWrite` | `thinkingLevel: 'low'`, `skipGlobalCoach: true` | A2+: `{ comment_zh, upgraded_sentence }`；B1+: `{ band, tr, cc, lr, gra, comment_zh, upgraded_sentence }` |

* **備援標籤渲染點**：`renderExamLong()`、`renderStage1()`、`renderStage2()` 皆呼叫 `C().renderFallbackBadge?.(article)`。
* **收藏正規化**：`saveLookupToSRS()` 經由 `C().normalizeVocabPayload(..., 'reading')` 寫入。

---

### 2.2 精聽模組（`js/listening.js`）

#### (A) 一般精聽對話／考題生成（`generateExamListening`）

* **輸入**：`examTrack`（`TOEIC` / `IELTS` / `CASUAL`）、`examLevel`、`div.pickedSeed`（口音配對）、`useNews`。
* **參數**：`thinkingLevel: 'medium'`, `maxOutputTokens: examTrack === 'IELTS' ? 16384 : 12288`, `useGoogleSearch: useNews`。
* **核心規則**：角色設定前後一致；`xray_highlights[].exact_quote` 逐字出自對應 `seg_id`；`cloze_template` 的 `{{...}}` 為 1–3 字且移除大括號後與 `text` 逐字相符（另有 `parseSmartCloze` 容錯 fallback）。
* **主要欄位**：`title`, `track`, `level`, `register_tone`, `grammar_ids`, `speakers`, `segments[]`（含 `cloze_template`, `pronunciation_breakdown`, `segment_vocab`, `portable_pattern`, `part5_quiz?`）, `toeic_questions`, `ielts_notes`, `xray_highlights`, `real_life_uses`, `connected_speech`, `turning_points`, `curated_picks`, `meta_tags`。

#### (B) 長篇聽力連播實戰（`generateExamLong`）

* **參數**：`thinkingLevel: 'medium'`, `maxOutputTokens: 16384`, `skipGlobalCoach: true`。
* **主要欄位**：`examType`（`toeic_sets` | `ielts_long`）, `level`, `title`, `accent`, `baseRate`, `sets[]`。

#### (C) 按需單句解析（`explainExamLongSentence`）

* **參數**：`thinkingLevel: 'low'`, `maxOutputTokens: 400`, `skipGlobalCoach: true`。
* **輸出**：`{ zh, key_vocab, grammar_tip }`。
* **備援標籤渲染點**：`renderExamLong()` 與 `renderStage1()` 標題列呼叫 `C().renderFallbackBadge?.(pack)`。
* **收藏正規化**：`saveRealLifeToSRS()` 經由 `C().normalizeVocabPayload(..., 'listening')` 寫入。

---

### 2.3 微短劇模組（`js/drama.js`）

* **`generateEpisode`**：`thinkingLevel: 'medium'`, `maxOutputTokens: 12288`。輸出 `title`, `track`, `level`, `register_tone`, `episode_summary_zh`, `target_words[]`, `dialogue[]`, `bonus_improv_line`, `curated_picks`, `meta_tags`。
* **`evaluateL3Improv`**：`thinkingLevel: 'low'`, `skipGlobalCoach: true`。輸出 `{ target_word_check, register_check, native_rewrite }`。
* **備援標籤渲染點**：劇集標題區呼叫 `C().renderFallbackBadge?.(episode)`。

---

### 2.4 口說模組（`js/speaking.js`）

* **`generateCustomScenario`**：`thinkingLevel: 'medium'`, `maxOutputTokens: 12288`。輸出含 `s1`（拆解跟讀）、`s2`（語塊重組）、`s3`（2-turn 真人角色扮演與備案句）。
* **`requestStarterChunks`**：`thinkingLevel: 'low'`。輸出 `{ ideas: [{ zh, en }, ...] }`。
* **`sendStage3`**：`thinkingLevel: 'low'`，透過 `opts.systemInstruction` 注入角色身分、禁止教科書英文、容許中英夾雜（Code-Switching）。輸出 `{ reply, reply_zh, has_fix, natural_version, tip_zh, grammar_tag }`。
* **備援標籤渲染點**：口說任務標題區呼叫 `C().renderFallbackBadge?.(m)`。

---

### 2.5 詞庫與複習模組（`js/vocab.js`）

* **`restockFromGemini`**：`thinkingLevel: 'low'`, `maxOutputTokens: 8192`。一次生成 25 個不重複單字／片語（70% B1 / 20% B2 / 10% C1），輸出 `{ words: [...] }`。
* **`importManualJson`**：接收 `[...]` 或 `{ words: [...] }`。
* **收藏正規化**：兩者寫入前皆先經 `C().normalizeVocabPayload(..., 'vocab_daily')` 轉換，再呼叫 `addWordsWithDedup()`。

---

### 2.6 文法實驗室模組（`js/grammar.js`）

所有呼叫皆使用 `thinkingLevel: 'low'`：

* **`generateAINodeRefresh`**（`skipGlobalCoach: true`）：`{ toeicEye, ieltsUpgrade, contrastPair }`
* **`generateAILessonRefresh`**：`{ register_tone, ieltsUpgrade, chinglishTrap, chinglishBlindspot, contrastPair, checks[] }`
* **`generateAIDrill`**：`{ questions: [{ grammarTag, question, options, answer, tip_zh, casual_spoken_alt }] }`
* **`submitSurgery`**：`{ passed, rule_diagnosis_zh, anti_literal_register_zh, better_version }`
* **`generateAISurgery`**：`spot` 改錯或 `combine` 合併題型。

---

### 2.7 語音合成與辨識（`js/voice.js`）

* **單人 TTS（`synthesizeGeminiTTS`）**：`responseModalities: ['AUDIO']` + `speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName`。
* **雙人 TTS（`synthesizeMultiSpeakerTTS`）**：`speechConfig.multiSpeakerVoiceConfig.speakerVoiceConfigs`（3.8 模型帶 `speechMetadata`，3.1 / 2.5 以文字 script 傳入）。
* **STT（`transcribeWithGemini`）**：模型 `gemini-transcribe-1`，`temperature: 0, maxOutputTokens: 160`；強制逐字轉寫、保留口誤不自動修正文法。

---

## 3. 後處理、驗證、容錯與儲存架構

### 3.1 JSON 解析與容錯修復管線（`core.js` `callGeminiJSON`）

1. 檢查 `finishReason === 'MAX_TOKENS'`，截斷立即拋錯。
2. 移除 Markdown Code Fence（```` ```json ```` / ```` ``` ````）並 `trim()`。
3. 嘗試 `JSON.parse(cleaned)`；失敗則依序：
   * 以 `/\{[\s\S]*\}/` 擷取最外層物件。
   * 清除尾隨逗號與控制字元後重試。
   * 逐字元掃描字串字面量內部，將未跳脫的 `\n / \r` 轉為 `\\n` 後重試。
4. 附加 `_usedModel` 與 `_isFallbackModel`（陣列採不可列舉屬性）。

### 3.2 模組層正規化與跨欄位容錯

* **精讀 `lit_zh` 切塊對齊容錯（`reading.js`）**：
  * `normalizeCompactArticle()` 與 `getSafeSentenceZh()` 會將 `lit_zh` 中的全形 `／` 轉為半形 `/`，切分、`.trim()` 並過濾空字串產生 `_litParts`。
  * 比對 `_litParts.length === chunks.length` 標記 `_chunkAligned`。
  * `renderScaffoldSentenceStage1()` 與 `renderScaffoldSentenceStage3()` 在 `_chunkAligned === false` 時，隱藏 `/` 切塊分隔與逐塊直譯，安全降級為整句英文＋整句中文（優先顯示 `nat_zh`，若為 `null` 則移除 `/` 重組 `lit_zh`）。
* **精聽挖空容錯（`listening.js`）**：既有的 `parseSmartCloze` 在 `cloze_template` 異常時自動以正規表達式補挖空。
* **詞彙欄位統一 Adapter（`core.js` `normalizeVocabPayload(raw, defaultSource)`）**：
  * 統一收斂跨模組欄位分歧：`word / expr / t / phrase`、`zhDef / zh_def / zh`、`exampleEn / example_en`、`collocation / collocation_chunk`。
  * 統一清理多餘空白並產生小寫 `normKey`，避免跨模組重複收藏。
  * 已整合進 `makeWordRecord()`、`addWordsWithDedup()`、`addIdiomVaultItem()`，以及 `reading.js`、`listening.js`、`vocab.js` 的寫入／匯入入口。

### 3.3 儲存架構（`localStorage` 與 `IndexedDB`）

* **`localStorage` Keys**（`core.js`）：
  * `dual_track_english_os_v6`：主狀態（含 `words`、`grammarStats`、`recentHistory` 摘要、學習統計與設定）。
  * `dual_track_gemini_api_key`、`dual_track_gemini_model`、`dual_track_font_scale_v6`。
  * `dt_coach_config_overrides_v1`、`dt_weekend_state_v1`。
* **`IndexedDB`（`dt_english_data_v1`）**：
  * 所有 `reading` 精讀、`examLongReading` 與 `examLongListening` 完整內容存入 IndexedDB（鍵名 `hist_${kind}_${recId}`），`localStorage` 僅保存輕量摘要與 `_idbKey` 指標，避開 iOS Safari 5MB 上限。

### 3.4 手動匯入 JSON 入口

1. **詞庫手動匯入**：`DTVocab.importManualJson()`（`#manual-json-input`），接受 `[...]` 或 `{ "words": [...] }`，經 `normalizeVocabPayload` 與 `addWordsWithDedup` 寫入。
2. **全機備份還原**：`DTApp.importBackupJson()` → `DTCore.restoreBackupPayload()`，接受 `_backupFormat: "dt_english_os_v6"` 完整備份 JSON（含 `state`、`_vaults`、`_idbBlobs`、`_coachConfig`）。

---

## 4. 純 JSON 範本速查表

> 註：`_usedModel`、`_isFallbackModel`、`_litParts`、`_chunkAligned` 皆為前端後處理動態掛載的內部欄位，**不需要**出現在 AI 輸出或手動匯入範本中。

### 4.1 詞庫手動匯入 / `restockFromGemini`

```json
{
  "words": [
    {
      "word": "streamline",
      "pos": "v.",
      "level": "B1",
      "track": "TOEIC",
      "register": "正式",
      "enDef": "make a process simpler and more efficient",
      "zhDef": "精簡、使流程更順暢",
      "collocation": "streamline the approval process",
      "synonyms": "simplify ➔ streamline ➔ optimize",
      "exampleEn": "We need to streamline our onboarding steps before Q3.",
      "exampleZh": "我們需要在第三季前精簡新人報到流程。"
    }
  ]
}
```

### 4.2 精讀文章（`DTReading` 標準版）

```json
{
  "title": "Why Shorter Meetings Boost Team Output",
  "track": "TOEIC",
  "level": "A2+",
  "register_tone": "💼 職場管理觀察 ｜ 清晰實用語氣",
  "grammar_ids": ["G01"],
  "summary_zh": "研究顯示縮短會議時間反而能讓團隊更專注並更快做出決策。",
  "key_blockers": [{ "t": "wrap up", "pos": "phr. v.", "zh": "結束、收尾" }],
  "sentences": [
    {
      "p": "p1",
      "chunks": ["Many teams waste hours", "in long meetings", "every week."],
      "core_idx": [0],
      "lit_zh": "許多團隊浪費數小時 / 在冗長會議中 / 每週。",
      "nat_zh": "許多團隊每週都在冗長會議中浪費好幾個小時。",
      "glosses": [{ "t": "waste hours", "zh": "浪費數小時", "hl": 1 }],
      "g": ["G01"]
    }
  ],
  "collocations": ["wrap up on time", "stay focused"],
  "read_to_speak_prompt_zh": "用 1–2 句說說你們團隊通常如何控制開會時間。",
  "read_to_speak_starter": "In my experience, ...",
  "read_to_speak_anti_literal_zh": "先講結論，再補上一個具體做法。",
  "questions": [
    {
      "q_id": "Q1",
      "question": "What problem do many teams face every week?",
      "options": ["Too few emails", "Long meetings", "Late deliveries", "High costs"],
      "answer": "Long meetings",
      "explanation_zh": "原文第一句指出團隊每週在冗長會議中浪費數小時。"
    }
  ],
  "xray_sentences": [
    {
      "p_id": "p1",
      "original_sentence": "Many teams waste hours in long meetings every week.",
      "grammar_tag": "#五大基本骨架",
      "formula": "S + V + O + Place/Time",
      "core_trunk_en": "Many teams waste hours",
      "core_trunk_zh": "許多團隊浪費數小時",
      "chunks": [
        { "en": "Many teams waste hours", "zh": "許多團隊浪費數小時", "role": "core" },
        { "en": "in long meetings every week.", "zh": "每週在冗長會議中", "role": "modifier" }
      ],
      "why_used_zh": "先交代主詞與動作，再把地點與時間放句尾。",
      "grammar_tip_zh": "時間副詞通常放在地點片語之後。",
      "real_life_examples": [
        { "scene": "職場", "en": "Our team reviews metrics in a quick sync every Monday.", "zh": "我們團隊每週一在簡短同步會議檢視數據。" }
      ]
    }
  ]
}
```

### 4.3 長篇閱讀實戰（`DTReading.generateExamLong`）

```json
{
  "examType": "ielts_long",
  "level": "A2+",
  "title": "Community Bike-Share Expansion",
  "passages": [
    {
      "label": "Passage A",
      "docType": "article",
      "paragraphs": ["The city council plans to add 200 electric bikes near subway stations next month."],
      "paragraphGistsZh": ["市議會計畫下個月在捷運站旁增設兩百台電動單車。"]
    }
  ],
  "keySentences": [
    {
      "passageIndex": 0,
      "sentence": "The city council plans to add 200 electric bikes near subway stations next month.",
      "zh": "市議會計畫下個月在捷運站旁增設兩百台電動單車。",
      "grammar_tag": "#不定詞與動詞搭配",
      "formula": "plan + to V",
      "tip_zh": "plan 後面接不定詞 to V 表示未來規劃。"
    }
  ],
  "questions": [
    {
      "id": 1,
      "type": "tfng",
      "prompt": "The new bikes will be placed near subway stations.",
      "options": ["True", "False", "Not Given"],
      "answerIndex": 0,
      "explanationZh": "原文明確提到會增設於捷運站旁（near subway stations）。",
      "evidenceQuote": "The city council plans to add 200 electric bikes near subway stations next month.",
      "evidencePassageIndex": 0,
      "evidenceBreakdown": {
        "zh": "市議會計畫下個月在捷運站旁增設兩百台電動單車。",
        "keyPoints": ["near subway stations = 捷運站旁"],
        "structure": "S + plan to V + 地點 + 時間"
      }
    }
  ]
}
```

### 4.4 一般精聽（`DTListening` 標準版）

```json
{
  "title": "Rescheduling a Client Call",
  "track": "TOEIC",
  "level": "A2+",
  "register_tone": "📞 職場電話溝通 ｜ 禮貌清楚語氣",
  "grammar_ids": ["G08"],
  "speakers": {
    "A": { "name": "Claire", "accent": "en-US", "accent_label": "🇺🇸 美國" },
    "B": { "name": "Liam", "accent": "en-GB", "accent_label": "🇬🇧 英國" }
  },
  "segments": [
    {
      "seg_id": "s1",
      "speaker": "A",
      "text": "Hi Liam, could we move our two o'clock call to Friday morning?",
      "cloze_template": "Hi Liam, {{could we move}} our two o'clock call to {{Friday morning}}?",
      "pronunciation_breakdown": "could we 常連讀為 /kʊdwi/，語調上揚表禮貌詢問。",
      "segment_vocab": [
        {
          "word": "move",
          "lemma": "move",
          "pos": "v.",
          "level": "A2+",
          "zh_def": "改期、挪動時間",
          "register_contrast": "比 reschedule 更口語自然",
          "collocation_chunk": "move our call to Friday"
        }
      ],
      "portable_pattern": {
        "grammar_tag": "#情態助動詞與語氣分寸",
        "grammar_node_id": "G08",
        "formula": "Could we + V + [event] + to [new time]?",
        "why_used_zh": "用 Could we 提出改期請求比 Can I 更委婉。",
        "anti_literal_tip_zh": "改期到某天用 move ... to ...，不說 change to。",
        "portable_examples": [
          { "scene": "職場", "en": "Could we move the review to Thursday afternoon?", "zh": "我們可以把檢討會改到週四下午嗎？" }
        ]
      }
    }
  ],
  "toeic_questions": [
    {
      "q_id": "Q1",
      "question": "What does Claire want to do?",
      "options": ["Cancel the project", "Change the call time", "Meet in person", "Send an invoice"],
      "answer": "Change the call time",
      "answer_seg_id": "s1"
    }
  ],
  "xray_highlights": [
    {
      "seg_id": "s1",
      "type": "paraphrase",
      "exact_quote": "move our two o'clock call to Friday morning",
      "note_zh": "move ... to ... 對應選項的 Change the call time。"
    }
  ],
  "real_life_uses": [],
  "connected_speech": [],
  "turning_points": [],
  "curated_picks": []
}
```

### 4.5 長篇聽力連播（`DTListening.generateExamLong`）

```json
{
  "examType": "toeic_sets",
  "level": "A2+",
  "title": "Office Supply & Delivery Updates",
  "accent": "US",
  "baseRate": 0.9,
  "sets": [
    {
      "setIndex": 1,
      "contextLabel": "Set 1 · 辦公室用品採購",
      "setGistZh": "兩人確認印表機墨水匣將於明天早上送達。",
      "speakers": [
        { "id": "A", "name": "Maya", "accent": "en-US", "gender": "female" },
        { "id": "B", "name": "Ben", "accent": "en-US", "gender": "male" }
      ],
      "segments": [
        { "seg_id": "s1_1", "speaker": "A", "text": "Did the printer ink arrive yet?" },
        { "seg_id": "s1_2", "speaker": "B", "text": "Not yet, the supplier said it will get here tomorrow morning." }
      ],
      "questions": [
        {
          "id": 1,
          "type": "mcq",
          "prompt": "When will the printer ink arrive?",
          "options": ["This afternoon", "Tomorrow morning", "Next Monday", "In two weeks"],
          "answerIndex": 1,
          "explanationZh": "Ben 提到供應商說明天早上會送達。",
          "evidenceSegmentIndex": 1,
          "evidenceBreakdown": {
            "zh": "還沒，供應商說明天早上會送到這裡。",
            "keyPoints": ["get here = 送達這裡"],
            "structure": "S + said + (that) + S + will V"
          }
        }
      ]
    }
  ]
}
```

### 4.6 微短劇（`DTDrama.generateEpisode`）

```json
{
  "title": "Coffee Machine Breakdown",
  "track": "CASUAL",
  "level": "A2+",
  "register_tone": "☕ 辦公室茶水間 ｜ 輕鬆日常口語",
  "episode_summary_zh": "兩位同事發現咖啡機壞掉，決定一起去樓下買咖啡。",
  "target_words": [
    {
      "word": "out of order",
      "pos": "phr.",
      "zh_def": "故障、壞掉了",
      "plain_alt": "broken",
      "collocation_chunk": "The coffee machine is out of order."
    }
  ],
  "dialogue": [
    {
      "turn": 1,
      "speaker": "A",
      "emotion_zh": "無奈指著機器",
      "en": "Looks like the coffee machine is out of order again.",
      "zh": "看來咖啡機又壞掉了。",
      "used_target_words": ["out of order"],
      "used_target_idioms": [],
      "has_target_grammar": false
    },
    {
      "turn": 2,
      "speaker": "B",
      "emotion_zh": "笑著提議",
      "acting_cue_zh": "語氣輕鬆自然，重音放在 grab",
      "l2_anti_literal_hint": "用 Let's grab 代替 Let's go to buy",
      "en": "No worries. Let's grab a coffee downstairs.",
      "zh": "沒事，我們去樓下買杯咖啡吧。",
      "used_target_words": [],
      "used_target_idioms": [],
      "has_target_grammar": false
    }
  ],
  "bonus_improv_line": {
    "speaker": "A",
    "en": "Sounds good—do you want anything sweet with it?",
    "zh": "聽起來不錯，你要順便點個甜點嗎？"
  }
}
```

### 4.7 口說 3 關自訂劇本（`DTSpeaking.generateCustomScenario`）

```json
{
  "id": "custom_1",
  "title": "回報專案延後一日",
  "track": "TOEIC",
  "level": "A2+",
  "chunks": ["push back", "by one day", "run into", "quick heads-up", "keep you posted"],
  "speaker": { "name": "Alex", "accent": "en-US", "accent_label": "🇺🇸 美國" },
  "s1": {
    "title": "情境 A · 簡短預告延後",
    "parts": [
      { "type": "plain", "text": "Just a " },
      { "type": "chunk", "text": "quick heads-up" },
      { "type": "plain", "text": ", we need to " },
      { "type": "chunk", "text": "push back" },
      { "type": "plain", "text": " the launch " },
      { "type": "pattern", "text": "by one day" },
      { "type": "plain", "text": "." }
    ],
    "fullEn": "Just a quick heads-up, we need to push back the launch by one day.",
    "zh": "先跟你說一聲，我們需要把上線時間延後一天。"
  },
  "s2": {
    "title": "全新情境 B · 說明遇到小狀況",
    "zhPrompt": "跟主管說：因為測試遇到一個小問題，我會持續向你回報進度。",
    "answer": ["We", "ran into", "a small issue,", "so I'll", "keep you posted."],
    "chips": ["We", "ran into", "a small issue,", "so I'll", "keep you posted.", "encountered", "inform you continuously"]
  },
  "s3": {
    "title": "真實應用 C · 與主管口頭對齊",
    "roleDesc": "主管 Alex 詢問你目前的專案進度",
    "turn1Ai": "Hey, how are we looking for tomorrow's launch?",
    "turn1Zh": "嗨，明天的上線進度目前怎麼樣？",
    "turn2AiFallback": "Got it, thanks for letting me know early. Keep me posted!",
    "turn2ZhFallback": "了解，謝謝你提早跟我說。有進度再跟我講！",
    "ideas1": [{ "zh": "先說遇到小問題需延一天", "en": "We ran into a small issue, so..." }],
    "ideas2": [{ "zh": "承諾下午再回報", "en": "I'll check with the team and..." }],
    "fallbackSpoken": "Just a quick heads-up—we ran into a small bug, so we need to push the launch back by one day.",
    "fallbackFormal": "I wanted to give you an early update that we need to postpone the launch by one day due to a minor testing issue."
  }
}
```

### 4.8 文法實驗室（`DTGrammar.generateAIDrill`）

```json
{
  "questions": [
    {
      "grammarTag": "#介係詞與搭配",
      "question": "All expense reports must be submitted _____ Friday afternoon.",
      "options": ["by", "until", "during", "since"],
      "answer": "by",
      "tip_zh": "表達「在某期限之前完成」搭配完成動詞 submit，需用介係詞 by。",
      "casual_spoken_alt": "Please send in your expense report before Friday afternoon."
    }
  ]
}
```