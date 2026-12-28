# 英語實戰 v6.1+ — AI 教練規則、批改 Rubric 與契約索引

> **定位**：本文件專責記錄 App 內即時互動 AI 的三層 Coach 規則、模型鏈與額度保護、寫作官方 Rubric 與防幻覺硬規則、校準集規範，以及各模組互動 AI JSON 契約索引（不再複製易過期的程式碼行號）。

---

## 1. 模型鏈與額度保護（`js/core.js`）

* **主力文字 / JSON 模型鏈**：`gemini-4-hydrogen` → `gemini-3.8-flash` → `gemini-3.5-flash-lite`（僅在 HTTP `429` / `503` 自動降級切換，回傳物件標記 `_usedModel` 與 `_isFallbackModel`）。
* **輕量低成本模型**：泛聽泛讀選用摘要檢查、間隔複習造句檢查優先使用較省額度模型（預設關閉，使用者主動點擊才呼叫）。
* **TTS 模型鏈**：`gemini-3.8-flash-tts` → `gemini-3.8-flash-lite-tts` → `gemini-3.1-flash-tts-preview` → `gemini-2.5-flash-preview-tts`。
* **STT 模型**：`gemini-transcribe-1`。
* **Pre-Parse `MAX_TOKENS` 保護**：所有 `callGeminiJSON()` 必須先檢查 `finishReason === 'MAX_TOKENS'` 再執行 `JSON.parse()`。
* **額度控管（D4）**：
  * 主狀態 `state.aiQuotaStats` 追蹤 `{ month, totalCalls, date, writingCallsToday, dailyWritingLimit }`（`dailyWritingLimit` 預設 `2`，可於設定抽屜檢視與調整）。
  * 達到當日寫作批改上限時，UI 提示並阻擋誤觸（仍可保留草稿本機存檔）。

---

## 2. 三層 Coach System Prompt 規則

1. **`GLOBAL_COACH_SYSTEM_PROMPT`（`coachProfile: 'full'` / `'full+'`）**：用於文章、對話、劇本生成。包含頂層語境定調、防直譯思考、語感與句型雙層解析、自然台灣繁體中文（禁用「夥伴」）、地區用字與拼字隔離（不限制縮寫口音歸屬）、真實語流與大人感、單行說明 ≤ 40 字。
2. **`COACH_FEEDBACK_SYSTEM_PROMPT`（`coachProfile: 'feedback'`）**：專用於寫作批改、讀後口說、仿寫、改錯實戰與單字補貨。
3. **`COACH_MIN_SYSTEM_PROMPT`（`coachProfile: 'min'`）**：用於點字補全與輕量摘要檢查（自然台灣繁中、地區隔離、≤ 40 字）。

---

## 3. 寫作批改中心 — 官方 IELTS Rubric 與防幻覺硬規則（`js/writing_coach.js`）

### 3.1 三階寫作階梯（`data/writing_prompts.json`）
1. **10 分鐘單段精寫（PEEL 論證段，目標 ≥ 90 字）**：低啟動阻力，可選綁定當日文法節點 `G01`–`G24`。
2. **20 分鐘實務／圖表寫作（目標 ≥ 150 字）**：TOEIC 商務 Email 或 IELTS Task 1（結構化數據表）。
3. **40 分鐘完整論說文（目標 ≥ 250 字）**：IELTS Task 2（雙邊討論／同意與否／問題解決）。

### 3.2 寫死官方評分錨點（`temperature: 0.25`, `responseMimeType: 'application/json'`）
* **TR / TA（Task Response / Achievement）**：`5.0` 部分回應／論點重複 → `6.0` 回應所有面向但推論偶爾跳躍 → `7.0` 立場清晰且各段有具體論據 → `8.0` 全面深入且無離題。
* **CC（Coherence & Cohesion）**：`5.0` 段落銜接生硬 → `6.0` 段落有主題句但轉折詞略機械 → `7.0` 邏輯流暢、指代自然 → `8.0` 銜接無痕、段落推演緊密。
* **LR（Lexical Resource）**：`5.0` 基礎詞彙重複 → `6.0` 嘗試進階詞但搭配偶誤 → `7.0` 自然搭配詞與精準語域 → `8.0` 罕見詞彙準確且具細微語氣控制。
* **GRA（Grammatical Range & Accuracy）**：`5.0` 簡單句為主且多基礎錯 → `6.0` 複合句與簡單句混用、錯不礙理解 → `7.0` 多數長難句正確、結構多樣 → `8.0` 幾乎零錯且靈活駕馭倒裝／分詞／從句。

### 3.3 寫作批改回傳 JSON 契約
```json
{
  "overall_band_range": [6.0, 6.5],
  "bands": {
    "tr_ta": { "band": 6.5, "evidence": "逐字引用學習者原文片段", "fix_zh": "具體修正方向" },
    "cc":    { "band": 6.0, "evidence": "逐字引用學習者原文片段", "fix_zh": "具體修正方向" },
    "lr":    { "band": 6.5, "evidence": "逐字引用學習者原文片段", "fix_zh": "具體修正方向" },
    "gra":   { "band": 6.0, "evidence": "逐字引用學習者原文片段", "fix_zh": "具體修正方向" }
  },
  "paragraph_notes": [{ "p_idx": 0, "notes_zh": ["每段最多 2 條簡評"] }],
  "top_fixes": [
    {
      "grammar_id": "G11",
      "kind": "grammar | word | collocation",
      "wrong_en": "逐字引用原文錯句或片段",
      "correct_en": "最小幅度改寫後的正確寫法",
      "why_zh": "40字內原因說明"
    }
  ],
  "upgraded_paragraph": {
    "p_idx": 1,
    "target_band_note": "僅挑最關鍵 1 段升級 +1 band，保留原論點不整篇代寫",
    "upgraded_en": "",
    "diff_summary_zh": ""
  },
  "upgraded_chunks": [
    { "chunk": "搭配詞或句型", "zh": "自然繁中語意", "example_en": "例句" }
  ]
}
```

### 3.4 前端防幻覺驗證器（強制）
* 對每筆 `bands.*.evidence` 與 `top_fixes[].wrong_en` 進行空白與標點正規化後，比對學習者原文是否為逐字子字串。
* 若未命中原文，前端自動標灰該條並顯示「⚠️ 未對應原文逐字片段，不列入計分參考」，且不自動寫入 `dt_error_log`。

### 3.5 3 篇公開範文校準集（`data/calibration/essays.json`）
* 內建 Band `5.5` / `6.5` / `7.5` 三篇已知基準範文。
* 設定抽屜開發者區提供「🎯 跑寫作評分校準」按鈕，實測三篇估計中位數與基準分偏差是否皆 `<= 0.5` 分。

---

## 4. 各模組互動 AI JSON 契約索引

* **精讀 (`js/reading.js`)**：`submitR2S`（讀後口說批改）、`submitXrayImitation`（長難句仿寫）、`submitMicroWrite`（微寫作）、`enhanceLookupWithAI`（第 4 層點字補全）、`processCustomArticle`（自訂貼上文章）。
* **微短劇 (`js/drama.js`)**：`evaluateL3Improv`（即興演戲批改）、`generateFromExternal`（跨模組 6 輪連動，支援選填 `customTopic`＋`brief`＋`level`＋`isExtension`＋`sourceTitle`；自定義來源閱讀生成後標記 `_isExtension: true` 與 `_sourceTitle`）。
* **口說 (`js/speaking.js`)**：`sendStage3`（角色扮演）、`generateCustomScenario`（`customMission`：`s1` 拆解跟讀、`s2` 語塊重組、`s3` 雙輪角色扮演＋`fallbackSpoken`/`fallbackFormal`，支援閱讀預填 `brief`、`3 主攻 / 2 加分` 語塊分層 `_splitChunks` 與 `_isExtension`／`_sourceTitle`；離線週末包預產置於 `recentHistory.speaking[]` 避免覆蓋進行中任務）。
* **文法 (`js/grammar.js`)**：`generateAIDrill`、`submitSurgery`、`generateAISurgery`。
* **泛聽泛讀 (`js/extensive_input.js`)**：選用 1 句摘要輕量回饋（≤ 40 字，存入 `summary_feedback`）。
* **間隔複習 (`js/chunk_srs.js`)**：`pattern_make` 造句選用輕量回饋（≤ 40 字）。
