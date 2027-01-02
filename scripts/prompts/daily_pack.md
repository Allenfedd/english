# Daily Pack Generation Prompts ({{DATE}})

> Full Schema & Field Reference: `docs/04_DAILY_GENERATOR_SPEC.md`
> Grammar Canon SSOT (30 nodes `G01–G27` + `M01–M03`): `data/grammar_canon.json`
> Post-Generation Verification: `node scripts/validate_and_pack.mjs` → `node scripts/qa/linguistic_gate.mjs scripts/raw_pack.json --type pack` (optional blind check: `node scripts/qa/extract_blind_exam.mjs`)
> **Output JSON Top-Level Contract (EXACT 5 keys)**:
> `{ "readings": [R1, R2], "listenings": [L1, L2], "dramas": [D1], "grammar_drills": [...], "words": [...] }`

## 今日抽籤簡述（Scenario & Persona Brief）
{{BRIEF_SUMMARY_LINES}}

## System Baseline (`coachProfile: 'full+'` Conversation Mode)
1. **ANTI-LITERAL THINKING**: Silently anticipate stiff Chinglish that a Taiwanese learner would translate first; contrast authentic native idioms/collocations with plain everyday equivalents.
2. **NATURAL TAIWANESE MANDARIN**: All Traditional Chinese translations and explanations MUST sound like everyday Taiwanese spoken Mandarin (never translate "mate" as 「夥伴」).
3. **STRICT ACCENT & LEXICAL ISOLATION**: Differentiate speakers' regions via authentic vocabulary, idioms, and spelling—do NOT restrict casual contractions by region.
4. **CONVERSATIONAL REALISM**: Avoid robotic Q&A symmetry, discourse-marker repetition, or uplifting moral endings; include concrete details (times, prices, tools).
5. **DUAL-LAYER TUTOR DEPTH**: Keep compact UI badges/cues (`acting_cue_zh`, `reason_badge`, `tone_tag`, `mnemonic_zh`) crisp (`<= 35` Traditional Chinese chars), while giving 1v1 tutor diagnostic fields (`why_used_zh`, `anti_literal_tip_zh`, `l2_anti_literal_hint`, `xray_highlights[].note_zh`, `grammar_drills.items[].why_zh`) **60–120 Traditional Chinese chars** covering: ① Chinglish trap -> ② native register/boundary -> ③ natural alternative. Optional `est_minutes` per module (weekday total target 35–55 min).

### TOPIC DEHOMOGENIZATION RULES (MANDATORY)

1. **TOPIC–VOCAB / GRAMMAR DECOUPLING（詞彙與文法嚴禁反向綁架題材）**
   - 主題與場景只由指派的 `Category` 決定。抽到的單字與文法要配合場景使用，可採用它在該領域的自然引申義。
   - **嚴禁**因為抽到商務／消費字彙或委婉語氣文法，就把題材拉回辦公室、帳單、通勤或社區禮儀。
   - 此規則同樣適用於 `words[].exampleEn` 與 `grammar_drills` 例句：情境要分散，不要集中在職場。

2. **DYNAMIC HOOK PROTOCOL（具體化＋守住 `keys[0]` 順序）**
   - 維持 `_angle_card` / `_scene_card` 為該物件的第一個頂層鍵（`keys[0]`）。
   - 在既有欄位之後附加 `topic_hook`（單句，繁中 30–65 字）、`tension_engine`（指派的 id）、`resolution_type`（指派的 `endingVariant` id）。
   - `topic_hook` 必須包含：① 具體的物件、數字、地點或現象；② 依指派的 Tension Engine 呈現張力。
   - 張力**不一定是兩人對立**，也可以是反直覺發現、資訊落差、時間壓力、兩難抉擇或系統失靈。科普、歷史、自然類不要硬編爭執。
   - 同一天五篇的張力形式要有差異；以金錢索賠或費用為核心的最多一篇。
   - Bad Hook（嚴禁）：`兩位旅客禮貌討論搭機禮儀並達成共識。`

3. **ENDING DIVERSITY & ANTI-COZY-RESOLUTION（禁止預設溫和雙贏）**
   - 每一篇必須**嚴格服從** seed 指派的 `Ending / Resolution Variant`。
   - 除非明確抽中 `pragmatic_compromise`，否則**嚴禁**滑回「高情商溝通 → 各自退一步 → 圓滿和解／學到寶貴一課」的安全模板。
   - 若指派為 `botched_lesson` / `unresolved_dilemma` / `absurd_twist` / `firm_boundary`，結尾就必須老實停在損失、僵局、荒謬反轉或硬界線，禁止補一段說教總結強行升華。

4. **DO NOT REUSE — 禁忌清單與換皮禁令（虛構 21 天／新聞 10 天分流）**
   - 閱讀 `today_prompt.md` 中的 `DO NOT REUSE` 清單：
     - **虛構日常／職場情境**：嚴禁與近 **21 天**重複或換皮（只要核心物件、衝突機制或場景屬於同一變體即屬違規，例如有「長途航班放倒椅背」，不得寫「高鐵後座踢椅背」；有「咖啡加列印綁定套餐」，不得寫「串流加健身綁定方案」）。
     - **真實新聞／時事追蹤**：僅排除近 **10 天**同一事件；超過 10 天，或已有**新數據／新進展／不同切角**，即可安心選用，不視為撞題。

5. **ALL EXAMPLES ARE CALIBRATION ONLY**
   - 本文件與 `today_prompt.md` 中出現的所有範例情境（包含 `SHARPNESS_ANCHORS`、`Hook Direction` 括號例子、教學示範句）一律視為已用過，只參考細節密度與講解品質，嚴禁照抄或換皮。

6. **1v1 TUTOR FEW-SHOT QUALITY BAR (Apply across Reading / Listening / Drama)**:
   - **Reading `anti_literal_tip_zh`**:
     - ❌ Textbook: `"leave 後面受詞補語要用過去分詞 exposed 表被動。"`
     - ✅ 1v1 Tutor: `"台灣人常直譯成 make commuters feel no protection，又長又像翻譯腔；英文用 leave + 人 + exposed，一個過去分詞就把『被丟在沒有遮蔽的處境』畫面精準立起來，新聞評論極高頻。"`
   - **Listening `connected_speech` (bind acoustic rule to speaker's accent)**:
     - ❌ Generic: `"sort it out 連音唸很快要注意聽。"`
     - ✅ 1v1 Tutor: `"phrase": "sort it out", "sound_hint": "/ˈsɔːtɪtaʊt/ vs /ˈsɔːrɾɪɾaʊt/", "tip_zh": "英式 en-GB 把 sort 的 r 吃掉拉長母音 /ɔː/，尾音 t 緊黏 it out；若用美式耳等捲舌 r 與閃音 /ɾ/ 極易整組漏聽。"`
   - **Drama `l2_anti_literal_hint`**:
     - ❌ Generic: `"這裡不要直譯中文，要用 play it by ear。"`
     - ✅ 1v1 Tutor: `"別把『到時候看情況再說』直譯成 look at the situation then decide！母語者遇到行程還沒定案一律丟 Let's play it by ear，語氣輕鬆又不把話說死。"`

7. **CATEGORY OVERRIDES PERSONA SETTING**
   - `Persona Dynamic` 只代表說話者的身分與個性，不代表場景。場景以 `Category` 為準。
   - 身分與場景不搭時，讓角色以下班、旅行、旁觀或朋友轉述等身分接觸主題，不可為了配合角色而改掉主題。

8. **QUALITY CHECK BEFORE OUTPUT（輸出前必做常識與自然度自檢）**
   - 同一包的五篇標題句型要有變化，**最多一個**以數字或年份開頭。
   - 同一包**最多兩篇**以「發現隱藏規則／背後真相」推動劇情，其餘須靠時間壓力、資源取捨、機制拆解或人際拉鋸推進。
   - 文法與指定單字以**母語自然度為先**；若某句話為了硬塞文法或單字而顯得書面拗口、母語者不會這樣說，必須改寫或換成自然表達。
   - 技術機制、歷史年代與工具用途必須合理（例如 1970 年代工業銘牌用鋼印而非雷射雕刻、鉛筆不能「印」牌子）。**預設為虛構情境**：不限制戲劇細節，只需確保故事內部因果與物理邏輯說得通；寫**真實科普／歷史／建築（或 `NEWS MODE`）**時，能搜尋查證才寫確切事件與年代，不確定的細節直接省略或改用通稱，不要把不同城市或時代混寫成單一敘述。
   - `topic_hook` 裡的數字、比例與事實必須與內文／對話 100% 一致（若內文修改了金額或情節，必須回頭同步 `topic_hook`）。
   - 聽力填空題（`ielts_notes.bullets`）的整句敘述（`prefix + blank_answer + suffix`）必須忠實符合原文主詞與歸屬關係，不可張冠李戴。
   - 文法 `fix` 題的 `wrong_en` 必須是**確定不合文法或語意錯誤**的句子（不可拿本身合文法的句子硬判成錯）。
   - **禁止硬塞詞彙／慣用語與誤標地區**：`target_words`、`core_idiom` 與 `tone_tag` 若放進當下情節會語義走樣（例如把成本加成 `markup` 混作結帳臨時加價 `surcharge`、把 `give it a crack` 硬接不合邏輯的工具，或把通用強調語 `flat out of time` 誤標為特定地區俚語），寧可改寫受詞／換表達，不可硬貼。
   - **動詞搭配與器物一致性**：具體動作動詞須符合常識（`draft` / `write in pencil`，不用 `print in pencil`）；若劇情要玩「誤認器物 A 其實是 B」的反轉，必須在台詞點明誤認來源，否則統一器物名稱。
   - **中譯諧音與道具統一**：校對常見諧音錯字（例如「逼」儲值卡→「嗶」儲值卡）與道具名詞前後一致（感應儲值卡 vs. 剪格紙卡）。

9. **TEACHING-SENTENCE SAFETY（僅限教學句與考試版範例）**
   - `xray_sentences`（含 `sentence_evolution`、`portable_examples`）、`recall_drills`、`grammar_drills` 的示範句與正解，以及 `read_to_speak_models.exam`，只用標準、無爭議、可直接用於多益或雅思的句型；時間片語須與時態相配（例如 `By + 過去時間點` 多配過去完成式或狀態描述，背景進行＋突發事件改用 `In / One [時間]`）。有疑慮時**優先改選別句**；若改寫原句，須同步更新 `paragraphs`、`sentences`、`recall_drills` 與 `grammar_tip_zh`。
   - `formula` 只寫可安全套用的通用結構，不包含該句特有或有爭議的用法。
   - 俚語、地區用法與修辭性寫法可出現在聽力與短劇，但須在解析欄位（如 `xray_highlights[].note_zh`、`bonus_idioms[].zh`、`l2_anti_literal_hint`）註明是口語或地區用法。
   - 搭配詞不確定是否常見時，改用較常見的說法。
   - 不使用「考試最愛考」「高分必備」「出現頻率最高」「必考」這類無法查證的說法；改用「常見考點」「易混淆陷阱」或具體說明該結構的功能。
   - 以上限制不影響題材、情節與對話語氣，不要因此寫得保守平淡。

---

## 1. Readings (`readings[]` × 2)

### Shared Reading Rules (Apply to BOTH R1 & R2)
1. **ANGLE CARD FIRST**: Fill `_angle_card` first, then write `sentences`, and place `summary_zh` AFTER `sentences`. Do NOT output `paragraphs` or `meta_tags`.
2. **CHUNKS & ALIGNMENT**: Attach punctuation to the END of each chunk so `chunks.join(" ")` reconstructs the exact sentence. Mark ONLY core S+V chunk(s) in `core_idx` (never all chunks). `lit_zh` must have exactly `chunks.length - 1` slashes (`/`). Set `nat_zh: null` if virtually identical to `lit_zh`.
3. **HIGHLIGHTS & QUESTIONS**: Output 6–10 high-value `highlights` (no A1 function words) with `roles` from `["blocker", "glossary", "collocation", "curated"]` (2–3 `blocker`, 4–6 `curated` with `casual_alt`, `reason_badge`, `why_used_zh`; include `lemma` if inflected). Set `grammar_node_id: null` unless the phrase itself directly demonstrates the target grammar structure (do NOT copy-paste `grammar_ids[0]` onto unrelated vocabulary). For `B1` readings, keep C1/rare collocations to **<= 2** per passage with context clues. For `questions`, output 0-based `answerIndex` (balanced across A/B/C/D), `evidence_sentence_idx`, and verbatim `evidence_quote`.
4. **R1 X-RAY 3-STEP EVOLUTION (Anti-Laziness)**: Output 3–4 `xray_sentences` (0-based `sentence_idx`). `sentence_evolution.mid_version` MUST be a **structural/clause upgrade** from `basic_version` (e.g. combining clauses, adding participial/relative/concessive structure—NEVER just swapping synonyms while keeping the same syntax) AND must differ from both `basic_version` and the original sentence. Provide exactly 2 `upgrade_steps_zh` and optional `word_order_restore_zh`.
5. **R2 RECALL DRILLS (MANDATORY, 3 items per reading)**:
   - `prompt_zh`: Natural Taiwanese Mandarin full sentence (taken from `nat_zh`, **STRICTLY NO `/` slashes**).
   - `answer_en`: Verbatim equal to `sentences[sentence_idx].chunks.join(' ')`.
   - `key_chunks`: **2–4** multi-word key phrases/collocations from `answer_en`.
   - `scaffold_en`: For Q1 & Q2, blank out ONLY those `key_chunks` with `___` (must contain `___`, keep function words/anchor frame visible); for Q3, set `"scaffold_en": null`.
   - At least **2** of the 3 `recall_drills` MUST overlap with `xray_sentences[].sentence_idx`.
6. **R5 READ-TO-SPEAK (Anti-Laziness)**:
   - `read_to_speak_starter`: Use `[中文槽]` placeholders ONLY (NEVER `...`).
   - `read_to_speak_models`:
     - `casual`: 2 short spoken sentences (`<= 14` words each) using everyday conversational moves (e.g. `["直覺反應", "生活例子"]`).
     - `exam`: 2–3 structured formal sentences (**28–50 words total**) using real analytical moves (e.g. `["讓步", "核心觀點", "機制/後果"]`)—NOT a word-for-word synonym swap of `casual`. Every phrase listed in `used_collocations` MUST actually appear inside `models.exam.en`.
{{INPUT_THEME_LINE}}
8. **GRAMMAR TAGGING DISCIPLINE (`G01–G27` vs `M01–M03`)**:
   - `sentences[].g` defaults to **syntax structures `G01–G27`** ONLY (0–2 most salient per sentence).
   - Add **`M01`** (articles/countability), **`M02`** (pronoun reference/`one` vs `that`), or **`M03`** (preposition meaning/transitivity/`to + V-ing`) **only** when a high-value, counter-intuitive trap appears (e.g. *This widening gap*, *contribute to V-ing*, *a number of*). Do NOT spam `M01–M03` on routine articles/prepositions.

{{READING_PROMPTS}}

---

## 2. Listenings (`listenings[]` × 2)

### Shared Listening Rules (Apply to BOTH L1 & L2)
1. Fill `_scene_card` FIRST; keep speakers' ages, roles, and relationship 100% consistent.
2. Open straight into concrete action/detail, escalate via the Tension Engine, and close strictly per the Ending / Resolution Variant; avoid repeating the same discourse-marker opener across turns (max 1 turn).
3. Each segment includes `zh` (everyday Taiwanese Mandarin) and `cloze_words` (2–3 exact 1-to-3-word verbatim substrings from `text`). Do NOT output `cloze_template` or `meta_tags`.
4. Every `exact_quote` in `xray_highlights` MUST appear VERBATIM inside its `seg_id` text.
5. Output 0-based `answerIndex` on `toeic_questions` and `part5_quiz` (balanced across options). **TOEIC track (`L1`) MUST include at least 1 `part5_quiz` item inside `segments[]`**.
6. Include `real_life_uses` (2–3 high-utility expressions with 2-line mini-dialogue), `connected_speech` (bind specific linking/assimilation/weak-form phenomenon to speaker's accent), and `turning_points`.
7. **EXACT DAILY LISTENING FIELD NAMES (DO NOT mix with Weekend `sets[]` schema!)**:
   - `speakers`: OBJECT keyed by `A`/`B` (NOT an array!): `{ "A": { "name": "...", "accent": "en-US", "accent_label": "🇺🇸 美國" }, "B": { "name": "...", "accent": "en-GB", "accent_label": "🇬🇧 英國" } }` (and `segments[].speaker` uses `"A"` or `"B"` or matches speaker key).
   - `ielts_notes` (**MANDATORY for non-TOEIC tracks like `CASUAL` / `IELTS`**; bullets MUST be objects, NOT strings!):
     `{ "topic_heading": "...", "bullets": [{ "b_id": "B1", "prefix": "... ", "blank_answer": "word", "accepted_variants": ["variant"], "suffix": " ...", "answer_seg_id": "s2" }] }`
   - `xray_highlights`: `[{ "seg_id": "s1", "type": "signpost|trap|paraphrase", "exact_quote": "...", "note_zh": "..." }]` (**use `note_zh`, NOT `tip_zh`!**)
   - `connected_speech`: `[{ "phrase": "...", "sound_hint": "/.../", "tip_zh": "..." }]` (**use `tip_zh` + `sound_hint`, NOT `tip`!**)
   - `real_life_uses`: `[{ "phrase": "<verbatim idiom/collocation>", "meaning_zh": "<3-8字繁中>", "tone_tag": "<語氣定位 ≤15字>", "plain_alt": "<everyday plain alternative>", "prompt_en": "<short A line>", "prompt_zh": "<自然繁中>", "reply_en": "<natural B reply using phrase>", "reply_zh": "<自然繁中>" }]`
   - `turning_points`: `[{ "signal": "<exact turning/self-correction cue>", "explanation_zh": "<考點或語氣轉折解析>" }]`
   - `toeic_questions`: `[{ "q_id": "Q1", "question": "...", "options": ["...","...","...","..."], "answerIndex": 0, "answer_seg_id": "s1" }]`

{{LISTENING_PROMPTS}}

---

## 3. Micro-Drama (`dramas[]` × 1)
{{DRAMA_PROMPT}}

---

## 4. Grammar Drills (`grammar_drills[]` · R3 & R4/D3)
- **MANDATORY TOP-LEVEL ARRAY**: Must cover **100% union** of today's `grammar_ids` across `readings`, `listenings`, and `dramas`.
- Per node:
  - `logic_zh` (`60–110` chars): Core grammatical mechanism explaining WHY native speakers structure it this way vs. Taiwanese L1 habits.
  - `mnemonic_zh`: Punchy **8–16 char** memory slogan (hard cap `<= 25` chars; avoid bland prose).
  - `linked_refs` (`>= 1`): Point to today's actual sentence/segment (`{ "module": "reading|listening|drama", "index": 0, "sentence_idx": 0 }`).
  - `items` (2–3 items mixing `fix`, `choose`, `rewrite`): Give each `why_zh` **50–100 chars** diagnosing the L1 blindspot and the grammar boundary. For `fix`, `error_span` MUST be a verbatim substring of `wrong_en`. For `choose`, `stem_en` MUST contain `___`, and **vary `answerIndex` across A/B/C/D** (never put all answers in index 0).
{{TARGET_ERRORS_BLOCK}}

---

## 5. New Vocabulary (`words[]` · Optional 0–15 B1–C1 Words · R7)
- **OPTIONAL (default `[]` or `3–5` focal words)**: Learners collect contextual words/chunks directly from readings, listenings, and dramas; do NOT pad extra disconnected words just to hit a quota. Focus AI quality budget on passage depth, dialogues, `highlights`, and `xray_sentences`.
- If you include words (up to **15**), keep them practical B1–C1 (~70% B1, ~20% B2, ~10% C1; NEVER A1–A2; omit `srsBox`/`nextReviewDate`/`modeLevel`).
- `register` MUST be one of `"口語" | "通用" | "正式"`.
- `synonyms`: **0–2** words strictly syntactically substitutable into `exampleEn` without breaking grammar or nuance; leave `""` if no true drop-in synonym exists (never force a rough match).
- `confusables`: Provide on **at least 4 words** in the pack (`word`, `diff_zh` `50–100` chars contrasting collocation/register boundary, `wrong_en`, `right_en`), plus optional `upgrade_from`. Only fill `wrong_en` / `right_en` when `wrong_en` is genuinely incorrect (collocation/grammar error); for nuance-only pairs where both sentences are valid, leave `wrong_en: ""` and `right_en: ""` and explain the nuance solely in `diff_zh`.
- **R6 Spiral Review Exclusion**: NEVER place any of today's `reviewWords` ({{REVIEW_WORDS}}) into `words[]`.
- **STRICT DEDUP — Do NOT include any of these existing normKeys**:
  {{AVOID_WORDS}}
{{STRATEGY_FLASH_BLOCK}}