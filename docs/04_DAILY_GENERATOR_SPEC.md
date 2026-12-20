# Dual-Track English OS v6 — 每日標準包生產規格書（瘦身版）

> **定位**：本文件為「**每日標準包（2 精讀 + 2 精聽 + 1 微短劇 + 10–15 新字）**」的唯一生成規格來源，已套用最新 Schema 瘦身與一段式生成規則。可直接作為 Gemini Gem / Claude Project / Custom GPT 知識庫，或搭配 `scripts/generator_lottery.mjs` 與 `scripts/validate_and_pack.mjs` 使用。
> **嚴禁**：在本文件或任何輸出中寫入 API Key、GitHub Token 或 Gist ID。

---

## 1. 核心生成底線（`coachProfile: 'full+'` 對話開放版）

1. **自然台灣繁體中文**：所有翻譯與解析必須像台灣人日常口語，嚴禁僵硬翻譯腔（例如 `mate` 譯為「老兄／兄弟」或自然省略，禁用「夥伴」）。
2. **防直譯思考與雙軌解析**：預判台灣學習者第一秒會直譯出的 Chinglish 地雷，並以「道地母語說法 vs. 普通平替」＋「可遷移實戰句型」雙軌呈現。
3. **地區用字與拼字隔離（不限縮寫）**：靠各地區真實詞彙、慣用語與拼寫區分說話者（如 `en-GB` `flat / colour` vs. `en-US` `apartment / color`）；**不限制口語縮寫的口音歸屬**，依語速自然使用、不可刻意洗版堆砌。
4. **真實語流與大人感（無範例錨點）**：拒絕教科書式對稱問答、拒絕雞湯說教結尾，允許自然停頓、自我修正、簡短回應與潛台詞，每篇需含具體時間／金額／物件細節；**優先依 `rhythmPlan` 的對話動作（開場／中段接話／收尾）推進對話**，Prompt 不點名負面詞彙清單，改由校驗腳本靜默把關（單篇最多 1 輪話語標記開場，並對近期重複出現的開場標記輸出 `INFO` 提醒、不退件）。
5. **UI 字數上限**：所有單行說明（`why_used_zh`、`anti_literal_tip_zh`、`pronunciation_breakdown`、`acting_cue_zh`、`logic_explanation_zh`）精簡在 **40 個繁體中文字以內**（保護手機卡片不破版）。
6. **反教科書與動態 Seed 注入**：角色人名、關係人設、口音配對（含 `sameRegion` 同區鎖定）、場景城市（`settingCity`）、正向口語候選詞（3–4 個可選用）與目標文法節點，**一律由共用矩陣 `js/shared_matrix.js` 抽籤並依 `seed` 注入**，不使用寫死錨點詞。

---

## 2. 24 節點文法總地圖（`G01`–`G24` 唯一合法 ID）

* **Lv.1 總文法**：`G01` 五大基本骨架與受詞補語｜`G02` 基礎時態與進行式畫面感｜`G03` 完成式時間軸｜`G04` 主動 vs. 被動語態｜`G05` 基本關係子句｜`G06` 名詞子句｜`G07` `to V` vs. `V-ing`｜`G08` 情態助動詞與語氣分寸
* **Lv.2 多益專攻**：`G09` 詞性位置秒判｜`G10` 長修飾語主謂一致｜`G11` 介係詞 vs. 連接詞｜`G12` 讓步與對比 (`While / Whereas`)｜`G13` 條件句與商務假設省略｜`G14` 比較級與倍數｜`G15` 分詞形容詞與使役動詞｜`G16` 平行結構
* **Lv.3 雅思高分**：`G17` 動名詞主詞與名詞化｜`G18` 分詞構句與簡化｜`G19` 非真實假設與遺憾｜`G20` 學術與職場 `Hedging`｜`G21` 強調句與修辭焦點｜`G22` 否定副詞倒裝｜`G23` 進階關係詞 (`whereby / in which`)｜`G24` 口語自然省略與話語標記

---

## 3. 各模組瘦身 Schema 與硬性約束（對話開放豐富度版）

### 3.1 精讀（`reading` × 2 篇）
* **字數與軌道文風（對話版放寬篇幅，讓觀點與轉折更完整）**：
  - `B1`：**260–350 字**｜`B2`：**350–480 字**（3–4 段）。
  - **`DAILY`**：寫得像 *The Atlantic*、*The Economist* 或機智的 *Substack* 專欄（道地用字、生動慣用語、零教科書感）；附 2–3 題理解與語氣推論選擇題。
  - **`IELTS`**：Academic/General 明確論證結構；附 3 題（**至少含 1 題 `TFNG` 與同義替換陷阱**）。
  - **`TOEIC`**：真實跨國商務備忘錄／公告／報告；附 3 題 Part 7 推論與同義替換選擇題。
* **順序規定**：`_angle_card` 必須為第一個 key；`summary_zh` 置於 `sentences` 之後。
* **斷詞與直譯對齊**：`chunks` 標點必須黏在 chunk 尾端（`chunks.join(" ")` 還原原文）；`lit_zh` 的 `/` 數量必須嚴格等於 `chunks.length - 1`；`core_idx` 只標記核心 S+V chunk（不可全選）。
* **單一 `highlights` 與 `xray_sentences`**：`highlights` 給滿 **6–10 筆**（含 **2–3 筆 `"blocker"`** 與 **4–6 筆 `"curated"`**）；`xray_sentences` 給滿 **3–4 句**高含金量長難句。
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

### 3.2 精聽（`listening` × 2 篇，對齊 `js/listening.js`）
* **軌道規格與題型**：
  - **`TOEIC`**：Part 3 對話（3–4 段、每段 ~55–75 字），3 題具挑戰性的同義替換與反轉陷阱選擇題。
  - **`IELTS`**：Section 3 學術討論（4–5 段、每段 ~65–85 字），筆記挖空（4 格、1 字答案、含經典干擾與自我修正陷阱）。
  - **`CASUAL`**：Podcast／咖啡廳聊天（4 段、每段 ~45–55 字、4 格聽寫挖空）；把口語片語／連音語塊放入 `ielts_notes.bullets` 挖空，並於 `xray_highlights` 標註連音弱讀（`"trap"`）、口語轉折（`"signpost"`）與道地慣用語（`"paraphrase"`），另附 2–3 題理解選擇題（統一填入 `toeic_questions[]`）。
* **順序與約束**：`_scene_card` 必須為第一個 key；每段只輸出 `cloze_words: string[]`（2–3 個逐字抄自該段 `text` 的 1–3 字片語），**不要輸出 `cloze_template` 或 `meta_tags`**；`toeic_questions[]` 與 `part5_quiz` 統一用 `answerIndex`；`xray_highlights[].exact_quote` 必須逐字出現在對應 `seg_id` 的 `text` 中；`real_life_uses` 必填 2–3 組日常 2-line 小對話，並附 `connected_speech` 與 `turning_points`。

```json
{
  "_scene_card": { "relationship": "", "friction_or_goal": "", "vibe": "" },
  "title": "",
  "track": "TOEIC | IELTS | CASUAL",
  "level": "B1 | B2",
  "register_tone": "",
  "grammar_ids": ["G16"],
  "speakers": {
    "A": { "name": "", "accent": "en-GB", "accent_label": "🇬🇧 英國" },
    "B": { "name": "", "accent": "en-AU", "accent_label": "🇦🇺 澳洲" }
  },
  "segments": [
    {
      "seg_id": "s1",
      "speaker": "A",
      "text": "",
      "zh": "自然台灣口語繁中翻譯（預設收合）",
      "cloze_words": ["exact 1-3 word phrase"],
      "pronunciation_breakdown": "🎧 40字內連音弱讀提示",
      "portable_pattern": {
        "grammar_tag": "#句型標籤", "grammar_node_id": "G16", "formula": "",
        "why_used_zh": "", "anti_literal_tip_zh": "",
        "portable_examples": [
          { "scene": "職場", "en": "", "zh": "" },
          { "scene": "日常", "en": "", "zh": "" }
        ]
      },
      "part5_quiz": {
        "question": "", "options": ["A", "B", "C", "D"], "answerIndex": 0, "tip": "25字內"
      }
    }
  ],
  "highlights": [
    {
      "expr": "", "lemma": "", "pos": "", "zh": "",
      "collocation": "", "casual_alt": "",
      "reason_badge": "✨ 替換平庸詞|🔗 黃金搭配詞|💬 母語口頭禪|📐 句型升級公式",
      "grammar_node_id": "G16", "why_used_zh": "", "roles": ["glossary", "curated"]
    }
  ],
  "toeic_questions": [{ "q_id": "Q1", "question": "", "options": ["A", "B", "C", "D"], "answerIndex": 0, "answer_seg_id": "s2" }],
  "ielts_notes": { "topic_heading": "", "bullets": [{ "b_id": "B1", "prefix": "", "blank_answer": "", "accepted_variants": [""], "suffix": "", "answer_seg_id": "s2" }] },
  "xray_highlights": [{ "seg_id": "s2", "type": "signpost|trap|paraphrase", "exact_quote": "", "note_zh": "" }],
  "real_life_uses": [{ "phrase": "", "meaning_zh": "", "tone_tag": "", "plain_alt": "", "prompt_en": "", "prompt_zh": "", "reply_en": "", "reply_zh": "" }],
  "connected_speech": [{ "phrase": "", "sound_hint": "", "tip_zh": "" }],
  "turning_points": [{ "signal": "", "explanation_zh": "" }]
}
```

### 3.3 微短劇（`drama` × 1 集，對齊 `js/drama.js`）
* **篇幅規格**：`B1` 為 **6 回合、80–110 字**；`B2` 為 **8 回合、130–170 字**（交替 `A, B, A, B...`）。
* **順序規定**：`_scene_card` 必須為第一個 key；`episode_summary`（90 字內）置於 `dialogue` 之後。
* **演戲與目標字詞**：目標字詞與目標文法（至少 2 次）集中在 Speaker B；Role A 的 `acting_cue_zh` 與 `l2_anti_literal_hint` **留空 `""`**，Role B 必填（情緒＋語速＋重音詞；防直譯提示）；結尾必填 `bonus_improv_line`。
* **省略欄位**：不要輸出 `used_target_words`、`used_target_idioms`、`has_target_grammar` 或 `meta_tags`。

```json
{
  "_scene_card": { "relationship": "", "friction_or_goal": "", "vibe": "" },
  "episode_title": "",
  "mode": "single",
  "register_tone": "",
  "speakers": {
    "A": { "name": "", "gender": "M|F", "accent": "en-US", "accent_label": "🇺🇸 美國" },
    "B": { "name": "", "gender": "M|F", "accent": "en-GB", "accent_label": "🇬🇧 英國" }
  },
  "target_words": [],
  "target_idioms": [],
  "grammar_ids": ["G20"],
  "core_idiom": { "phrase": "", "zh_def": "", "register_contrast": "普通平替：...", "collocation_chunk": "" },
  "bonus_idioms": [{ "phrase": "逐字相符dialogue[].en", "nuance_zh": "", "plain_alt": "", "collocation_chunk": "" }],
  "dialogue": [
    { "turn": 1, "speaker": "A", "emotion_zh": "2-6字", "acting_cue_zh": "", "l2_anti_literal_hint": "", "en": "", "zh": "" },
    { "turn": 2, "speaker": "B", "emotion_zh": "2-6字", "acting_cue_zh": "情緒＋語速＋重音", "l2_anti_literal_hint": "防直譯提示", "en": "", "zh": "" }
  ],
  "episode_summary": "90字內劇情總結",
  "bonus_improv_line": { "speaker": "A", "en": "", "zh": "" },
  "curated_picks": []
}
```

### 3.4 新單字（`words` × 10–15 個，對齊 `js/vocab.js`）
* 難度比例鎖定 **70% B1 / 20% B2 / 10% C1**（嚴禁 A1–A2 基礎字），不可與去重帳本 `normKey` 重複。
* `"register": "口語"` 時，`exampleEn` 必須像 30 歲母語者在 Slack / Podcast 上的真實口語（自然縮寫、零教科書腔）；`"register": "正式"` 時保持精準 TOEIC/IELTS C1 正式度。
* 每筆含：`word`, `pos`, `level`, `track`, `register`, `enDef`, `zhDef`, `collocation`, `synonyms`, `exampleEn`, `exampleZh`。
* **禁止輸出**：`srsBox`、`nextReviewDate`、`modeLevel`。

---

## 4. 每日產包器操作指南（一鍵腳本與底層指令）

本流程為純本機 Node.js 腳本，**不限任何 AI 模型**（Claude / ChatGPT / Gemini 皆可使用）。

### 4.1 一鍵簡化腳本（推薦：`scripts/pack.mjs`）
只要輸入 **`今日學習`** 或 **`週末學習`**（也支援英文別名 `daily` / `weekend`），腳本會自動判斷目前處於「抽籤」還是「校驗打包」階段：

1. **第一次執行（抽籤並組裝 Prompt）**：
   ```bash
   # 今日學習（2 精讀 + 2 精聽 + 1 微短劇 + 10–15 新字）
   node scripts/pack.mjs 今日學習

   # 週末學習（1 長篇閱讀 + 1 長篇聽力）
   node scripts/pack.mjs 週末學習

   # （選配）同步 App 輕量狀態碼（免備份檔）或完整備份檔
   node scripts/pack.mjs 今日學習 --import-state '<貼上複製的狀態碼JSON或檔案路徑>'
   node scripts/pack.mjs 今日學習 --import-backup ~/Downloads/backup.json
   ```
   > 🧭 **滾動單元佇列（`plannedQueue`）**：`scripts/cooling_ledger.json` 會維護 4 個輕量單元骨架（文法節點、口音配對、微短劇主題域、可選螺旋複習詞），不綁定星期幾。有新文法盲點時會自動插隊到佇列最前；每次打包成功後自動消耗 1 個單元，隊伍空了會再補下一輪。
   > 🔄 **全維度冷卻閉環**：`validate_and_pack.mjs` 打包時（含 `週末學習`）會直接回讀 `scripts/today_seed.json`，將 `topic_angle`、`setting_city`、`accent_pair`、`persona_dynamic`、`vibe`、`regional_idioms`、`characters` 與 `grammar_ids` 寫回 `scripts/cooling_ledger.json`，並由 `generator_lottery.mjs` 統一套用短期冷卻。
2. **餵給任意 AI 生成 JSON**：
   將產出的 `scripts/today_prompt.md` 貼給任一 AI 模型（首次使用可一併附上本文件 `docs/04_DAILY_GENERATOR_SPEC.md`），並將 AI 回傳的純 JSON 存成 `scripts/raw_pack.json`。
3. **再執行一次相同指令（自動校驗、打包、清理暫存）**：
   ```bash
   node scripts/pack.mjs 今日學習   # 或 node scripts/pack.mjs 週末學習
   ```
   通過後會自動產出 `data/packs/YYYY-MM-DD.json`（**同天再跑一次會自動順延為 `YYYY-MM-DD-2.json`、`YYYY-MM-DD-3.json` 且 ID 不重複**，方便超前進度或一次補多天；週末版為 `YYYY-MM-DD-weekend.json`，自動標記 `_examLong: true`）、更新 `data/manifest.json` 與 `scripts/cooling_ledger.json`，並清理暫存檔。
   > 若真的要覆寫當天第一份包，可加上 `--overwrite`。
   > 校驗門檻：單篇對話出現 **2 輪**話語標記開場會發出 `WARNING` 提醒，**≥ 3 輪**則直接退件並輸出修正指令；近期教材已出現過的開場標記會輸出柔和 `INFO` 提醒（不退件）；單行說明超過 40 字亦會發出 `WARNING`。
4. **推送上線**：依終端機提示執行 `git add data/ scripts/cooling_ledger.json && git commit && git push origin main`，App 開啟時就會自動背景匯入。

> 💡 若想中途重抽或手動清除暫存，可執行 `node scripts/pack.mjs --clean`。

### 4.2 底層分步指令（進階／自動化串接用）
* **今日學習**：
  1. `node scripts/generator_lottery.mjs`（首次可加 `--import-backup <backup.json>`）
  2. 將生成結果（`{ readings, listenings, dramas, words }`）存成 `scripts/raw_pack.json`
  3. `node scripts/validate_and_pack.mjs --input scripts/raw_pack.json`（選配 `--overwrite`）
* **週末學習**：
  1. `node scripts/generator_lottery.mjs --weekend`
  2. 將生成結果（`{ longReadings, longListenings }`）存成 `scripts/raw_pack.json`
  3. `node scripts/validate_and_pack.mjs --input scripts/raw_pack.json --weekend`

---

## 5. 附錄：App 內即時互動與輔助 Prompt 分工邊界（不納入每日產包）

為避免每日教材生產器混入非產包用途的指令，以下 **App 內即時互動／批改／週末長篇／語音** 專用 Prompt 刻意不放入 `scripts/`（詳細原文見 `docs/02_AI_PROMPTS_REFERENCE.md`）：

* **核心引擎 (`js/core.js`)**：`callDecision2`（背景詞彙與文法分類過濾）、`useGoogleSearch`（兩階段新聞搜尋）、`transcribeAudioWithGemini`（STT 轉錄）。
* **精讀互動 (`js/reading.js`)**：`generateExamLong`（週末長篇）、`explainExamLongSentence`、`processCustomArticle`（自訂貼文）、`toggleStage1Zh`、`submitR2S`（讀轉說批改）、`enhanceLookupWithAI`（點字補全）、`submitXrayImitation`（仿寫批改）、`submitMicroWrite`（微寫作批改）。
* **精聽互動 (`js/listening.js`)**：`generateExamLong`（週末長篇）、`explainExamLongSentence`。
* **微短劇與口說 (`js/drama.js` / `js/speaking.js`)**：`evaluateL3Improv`（即興演戲批改）、`requestStarterChunks`、`sendStage3`（口說角色扮演）、`generateCustomScenario`（平日包固定排除口說 `customMission: null`）。
* **文法刷題與語音 (`js/grammar.js` / `js/voice.js`)**：`generateAINodeRefresh`、`generateAILessonRefresh`、`generateAIDrill`、`submitSurgery`、`generateAISurgery`、`transcribeWithGemini`、`fetchGeminiAudio`、`fetchGeminiMultiSpeakerAudio`。

