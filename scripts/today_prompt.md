# Weekend Deep Pack Generation Prompts (2027-01-01 · Tier 1)

> Mode: `--weekend` (Standalone Long Reading + Long Listening; `_examLong: true`; W2/W4/W5 v6.2 Strategy Layer)
> Full Schema & JSON Skeleton Reference: `docs/04_DAILY_GENERATOR_SPEC.md` (§4)
> **Output JSON Top-Level Contract**: `{ "longReadings": [ ... ], "longListenings": [ ... ] }`

## System Baseline (`coachProfile: 'full+'`)
1. **ANTI-LITERAL THINKING & NATURAL TAIWANESE MANDARIN**: Explanations and translations must sound like natural everyday Taiwanese spoken Mandarin; give 1v1 tutor notes (`xray_highlights[].note_zh`, `keySentences[].tip`, `explanationZh`) **60–120 chars** diagnosing L1 traps and exam boundaries.
2. **STRICT ACCENT & LEXICAL ISOLATION**: Match each speaker's vocabulary and spelling to their assigned region; do NOT restrict casual contractions by region.
3. **OPTIONAL REVIEW WORDS**: If `weekReviewWords` lists words below (otherwise `(none)` — skip completely), weave them ONLY if naturally fitting: (none).
4. **EXAM STRATEGY LAYER (v6.2)**:
   - Weekly Focus Strategy Card: `T-P7-01` (`q_type: paraphrase`) · User Weak Traps to Emphasize: (balanced mix).
   - Valid `trap_type` enum (13 values): `paraphrase | verbatim_lure | similar_sound | self_correction | not_given_overreach | extreme_word | partial_match | wrong_speaker | wrong_time | opposite | word_limit | grammar_fit | time_pressure`.
   - At least **70%** of questions in the matching module should tag `strategy_card_id: "T-P7-01"` (others may tag another valid card ID from `data/strategy_cards.json`).
   - Every question MUST include: `strategy_card_id`, `trap_type`, `time_budget_sec` (sum ≈ `time_limit_min * 60`), and for MCQ/TFNG include `distractor_rationale: [{ "option_idx": 0, "why_tempting_zh": "..." }]` (exact count = `options.length - 1`, one per wrong option).
   - If the correct answer uses synonym paraphrase, include `paraphrase_pair: { "text_quote": "<verbatim from passage>", "option_phrase": "<from correct option>" }`.
   - For TFNG where answer is `NOT GIVEN`, `ng_reason_zh` is REQUIRED (and `evidenceQuote` may be empty); for all non-NG reading answers, `evidenceQuote` (or `evidenceRefs`) is REQUIRED.
5. **TEACHING-SENTENCE SAFETY**: `keySentences` (`sentence`/`grammar`/`tip`), `explanationZh`, and `distractor_rationale` must use standard, undisputed syntax (match time adverbials with tense, e.g. `By + past time` pairs with past perfect `had + p.p.` or a state, while background+event uses `In / One [time]`). When unsure, pick another sentence; if rewriting a source sentence, sync `passages[].paragraphs` / `sets[].segments[].text`, `paragraphGistsZh`, and `evidenceQuote` / `evidenceRefs`. Label slang/regional expressions as colloquial/regional inside `xray_highlights[].note_zh` (never `tip_zh`). Keep `IELTS` Section 4 monologues in natural lecture/popular-science register without piling on regional slang. NEVER use unverifiable hype claims like 「考試最愛考」「高分必備」「出現頻率最高」「必考」; use 「常見考點」「易混淆陷阱」 instead. This does NOT limit topic tension, twists, or natural voice.
6. **WEEKEND COHERENCE & TRACK RULES**:
   - **Cross-passage consistency**: `title`, `paragraphGistsZh`, and body details (dates, amounts, conditions, timeline) MUST agree across all `passages[]` (especially Doc 1 vs Doc 2).
   - **Track boundaries**: Keep `TOEIC` long reading/listening in workplace & service operations (ops, procurement, logistics, complaints, contracts); keep `IELTS` passages and Section 4 monologues in academic, public-policy, or science topics.
   - **Honest level & distractors**: Match `level` (`B2`/`B2+`/`C1`) to actual vocabulary density. Wrong MCQ options MUST test real comprehension/pragmatics (hedging, paraphrase, TFNG boundary, self-correction)—never trivially eliminable by basic grammar. Vary `answerIndex` evenly across options.
7. **TOPIC–VOCAB DECOUPLING & QUALITY CHECK BEFORE OUTPUT**:
   - **Decoupling**: Do NOT pull non-workplace `IELTS`/science/history topics back into office clichés just because of `weekReviewWords` or target grammar.
   - **Naturalness first**: Never write awkward sentences just to force in `weekReviewWords` or grammar targets.
   - **Logic & fact split**: Keep technical mechanisms, eras, and tool uses plausible. Default to fiction (no creative limit, internal logic only); for real history/science/architecture, verify or omit uncertain details and never mix two cities/eras in one claim.
   - **Attribution & title variety**: Verify subject/fact attribution across `title`, questions, blanks, and explanations matches the passage/transcript verbatim. Vary title phrasing across items (do NOT start all titles with numbers or years).

---

## 1. Weekend Long Reading (`W_READ` · toeic_multi · B2)
- Topic / Angle: 城市建築、基礎設施與隱藏空間設計（由 AI 動態生成具體鉤子）
- Target Grammar Node: G24 (口語自然省略與話語標記)
- Time Limit: 20 minutes
- Avoid Overlapping Recent Titles: Out of the Labyrinth: How New Rules Are Ending Subscription Traps | Empty Pockets, Awkward Goodbyes: The Cashless Tipping Paradox | Hands Off the Card: The Automation Trust Gap | Unblocking the Pipe, Missing the Cause: The CREST-H Rethink | Winners and Questions: The Growing Split Inside AI Infrastructure | Mudbrick Rooms Beneath Dendera: A Forgotten Everyday Quarter
- **NEWS MODE: ON** (Ground in verified recent news facts from the last 7-14 days via web search).
- Prompt Instruction:
  Generate a rich TOEIC multi-passage reading pack (B2 level).
  SPEC: 3 linked workplace documents totaling 500-750 words, with 6-8 MCQs including >= 1 cross-document `type: "multi_passage"` question with BOTH `evidenceQuote` AND `evidenceRefs: [{ "passageIndex": 0, "quote": "..." }, { "passageIndex": 1, "quote": "..." }]` (length >= 2).
  EXACT FIELD NAMES (STRICT — Validator & Frontend will reject mismatched keys):
  - Top-level item: `title`, `examType`, `level`, `time_limit_min`, `est_minutes`, `weekReviewWords`, `passages: [{ "label": "...", "paragraphs": ["..."] }]`, `paragraphGistsZh: ["..."]`, `questions: [...]`, `keySentences: [{ "sentence": "...", "zh": "...", "grammar": "...", "tip": "..." }]`.
  - Every question in `questions[]`: `id` (e.g. `"Q1"`), `type` (`"mcq" | "tfng" | "match_heading" | "multi_passage"`), `prompt` (the question text—NOT `question`), `options` (array of >= 3 strings), `answerIndex` (0-based integer), `strategy_card_id`, `trap_type`, `time_budget_sec`, `distractor_rationale`, optional `paraphrase_pair`, `ng_reason_zh` (required if NG), `evidenceQuote` (verbatim substring), `explanationZh`, `evidenceBreakdown`.
  - `evidenceQuote`, `evidenceRefs[].quote`, `paraphrase_pair.text_quote`, and `keySentences[].sentence` MUST be exact verbatim substrings from `passages[].paragraphs[]`.

---

## 2. Weekend Long Listening (`W_LISTEN` · ielts_monologue · B2)
- Speakers & Accents: Lachlan (Accents: en-CA, en-AU)
- Setting / City: Toronto
- Persona Dynamic: 資深工程師（35–42歲）（不疾不徐照步驟來） vs. 新創 PM（28–34歲）（趕時間但保持禮貌）
- Topic / Angle: 辦公室專案、簡報與跨部門協作（由 AI 動態生成具體鉤子）
- Positive Regional Idiom Candidates: duck out (en-AU) | head out (en-CA) | keep an eye out (en-CA) | for sure (en-CA)
- Target Grammar Node: G06 (名詞子句 (that / what / whether))
- Avoid Overlapping Recent Titles: Titanium on Parchment: An Edinburgh Exhibition Pulled Before Opening | Sixty Degrees at the Pass: Compostable Boxes and Platform Rules | Hidden Switches in Bengaluru: Living Inside a Quiet-Tech Home | Hidden Fees in Boston: When an AI Itinerary Hits Reality | Shelf Discovery at 5:52 PM: Grabbing the Wrong Sourdough in Austin | The Wellness Rail Park in Brisbane: Blocked by a Rule Loophole
- Prompt Instruction:
  Generate a rich ielts_monologue listening pack (B2 level).
  SPEC: 1 single-speaker IELTS Section 4 academic monologue/briefing (450-600 words across 6-8 segments) wrapped inside `sets: [{ "setIndex": 1, "contextLabel": "...", "speakers": [...], "segments": [...], "questions": [...] }]`, with 6-8 questions mixing `type: "blank"` (`answerText` + `acceptedVariants[]`) and `type: "mcq"`.
  EXACT FIELD NAMES (STRICT — Validator & Frontend will reject mismatched keys):
  - Top-level item: `title`, `examType`, `level`, `est_minutes`, `weekReviewWords`, `sets: [{ "setIndex": 1, "contextLabel": "...", "speakers": [{ "name": "...", "role": "...", "accent": "en-US|en-GB|en-AU" }], "segments": [{ "seg_id": "s1", "speaker": "...", "text": "...", "zh": "..." }], "questions": [...] }]`, `xray_highlights: [{ "seg_id": "s1", "type": "signpost|trap|paraphrase", "exact_quote": "...", "note_zh": "..." }]` (**use `note_zh`, NOT `tip_zh`!**), `connected_speech: [{ "phrase": "...", "sound_hint": "/.../", "tip_zh": "..." }]`, `keySentences: [{ "sentence": "...", "zh": "...", "grammar": "...", "tip": "..." }]`.
  - Every `type: "blank"` question: `id`, `type: "blank"`, `prompt` (containing `___`), `answerText` (primary answer), `acceptedVariants` (array of acceptable string variants), `strategy_card_id`, `trap_type`, `time_budget_sec`, `explanationZh`.
  - Every `type: "mcq"` question: `id`, `type: "mcq"`, `prompt`, `options` (>= 3 strings), `answerIndex` (0-based integer), `strategy_card_id`, `trap_type`, `time_budget_sec`, `distractor_rationale`, `explanationZh`.

