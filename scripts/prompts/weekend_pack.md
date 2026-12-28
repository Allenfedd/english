# Weekend Deep Pack Generation Prompts ({{DATE}} · Tier {{DIFFICULTY_TIER}})

> Mode: `--weekend` (Standalone Long Reading + Long Listening; `_examLong: true`; W2/W4/W5 v6.2 Strategy Layer)
> Full Schema & JSON Skeleton Reference: `docs/04_DAILY_GENERATOR_SPEC.md` (§4)
> **Output JSON Top-Level Contract**: `{ "longReadings": [ ... ], "longListenings": [ ... ] }`

## System Baseline (`coachProfile: 'full+'`)
1. **ANTI-LITERAL THINKING & NATURAL TAIWANESE MANDARIN**: Explanations and translations must sound like natural everyday Taiwanese spoken Mandarin; give 1v1 tutor notes (`xray_highlights[].note_zh`, `keySentences[].tip`, `explanationZh`) **60–120 chars** diagnosing L1 traps and exam boundaries.
2. **STRICT ACCENT & LEXICAL ISOLATION**: Match each speaker's vocabulary and spelling to their assigned region; do NOT restrict casual contractions by region.
3. **W2 WEEKLY SPIRAL REVIEW**: Naturally weave at least 3 of these `weekReviewWords` across the long reading & listening and list the used ones in `weekReviewWords[]`: {{WEEK_REVIEW_WORDS}}.
4. **EXAM STRATEGY LAYER (v6.2)**:
   - Weekly Focus Strategy Card: `{{STRATEGY_CARD_ID}}` (`q_type: {{STRATEGY_Q_TYPE}}`) · User Weak Traps to Emphasize: {{WEAK_TRAPS}}.
   - Valid `trap_type` enum (13 values): `paraphrase | verbatim_lure | similar_sound | self_correction | not_given_overreach | extreme_word | partial_match | wrong_speaker | wrong_time | opposite | word_limit | grammar_fit | time_pressure`.
   - At least **70%** of questions in the matching module should tag `strategy_card_id: "{{STRATEGY_CARD_ID}}"` (others may tag another valid card ID from `data/strategy_cards.json`).
   - Every question MUST include: `strategy_card_id`, `trap_type`, `time_budget_sec` (sum ≈ `time_limit_min * 60`), and for MCQ/TFNG include `distractor_rationale: [{ "option_idx": 0, "why_tempting_zh": "..." }]` (exact count = `options.length - 1`, one per wrong option).
   - If the correct answer uses synonym paraphrase, include `paraphrase_pair: { "text_quote": "<verbatim from passage>", "option_phrase": "<from correct option>" }`.
   - For TFNG where answer is `NOT GIVEN`, `ng_reason_zh` is REQUIRED (and `evidenceQuote` may be empty); for all non-NG reading answers, `evidenceQuote` (or `evidenceRefs`) is REQUIRED.{{WK_ERR_BLOCK}}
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

## 1. Weekend Long Reading (`{{LR_SLOT}}` · {{LR_EXAM_TYPE}} · {{LR_LEVEL}})
- Topic / Angle: {{LR_TOPIC_ANGLE}}{{LR_CONFLICT_LINE}}{{LR_FOCUS_LINE}}
- Target Grammar Node: {{LR_GRAMMAR_ID}} ({{LR_GRAMMAR_TITLE}})
- Time Limit: {{LR_TIME_LIMIT}} minutes
- Avoid Overlapping Recent Titles: {{LR_AVOID_TITLES}}{{LR_NEWS_LINE}}
- Prompt Instruction:
  Generate a rich {{LR_MODE_LABEL}} reading pack ({{LR_LEVEL}} level).
  SPEC: {{READ_SPEC}}
  EXACT FIELD NAMES (STRICT — Validator & Frontend will reject mismatched keys):
  - Top-level item: `title`, `examType`, `level`, `time_limit_min`, `est_minutes`, `weekReviewWords`, `passages: [{ "label": "...", "paragraphs": ["..."] }]`, `paragraphGistsZh: ["..."]`, `questions: [...]`, `keySentences: [{ "sentence": "...", "zh": "...", "grammar": "...", "tip": "..." }]`.
  - Every question in `questions[]`: `id` (e.g. `"Q1"`), `type` (`"mcq" | "tfng" | "match_heading" | "multi_passage"`), `prompt` (the question text—NOT `question`), `options` (array of >= 3 strings), `answerIndex` (0-based integer), `strategy_card_id`, `trap_type`, `time_budget_sec`, `distractor_rationale`, optional `paraphrase_pair`, `ng_reason_zh` (required if NG), `evidenceQuote` (verbatim substring), `explanationZh`, `evidenceBreakdown`.
  - `evidenceQuote`, `evidenceRefs[].quote`, `paraphrase_pair.text_quote`, and `keySentences[].sentence` MUST be exact verbatim substrings from `passages[].paragraphs[]`.

---

## 2. Weekend Long Listening (`{{LL_SLOT}}` · {{LL_EXAM_TYPE}} · {{LL_LEVEL}})
- Speakers & Accents: {{LL_SPEAKERS}} (Accents: {{LL_ACCENTS}}){{LL_CITY_LINE}}{{LL_PERSONA_LINE}}{{LL_VIBE_LINE}}
- Topic / Angle: {{LL_TOPIC_ANGLE}}{{LL_CONFLICT_LINE}}{{LL_FOCUS_LINE}}{{LL_IDIOMS_LINE}}
- Target Grammar Node: {{LL_GRAMMAR_ID}} ({{LL_GRAMMAR_TITLE}})
- Avoid Overlapping Recent Titles: {{LL_AVOID_TITLES}}
- Prompt Instruction:
  Generate a rich {{LL_EXAM_TYPE}} listening pack ({{LL_LEVEL}} level).
  SPEC: {{LISTEN_SPEC}}
  EXACT FIELD NAMES (STRICT — Validator & Frontend will reject mismatched keys):
  - Top-level item: `title`, `examType`, `level`, `est_minutes`, `weekReviewWords`, `sets: [{ "setIndex": 1, "contextLabel": "...", "speakers": [{ "name": "...", "role": "...", "accent": "en-US|en-GB|en-AU" }], "segments": [{ "seg_id": "s1", "speaker": "...", "text": "...", "zh": "..." }], "questions": [...] }]`, `xray_highlights: [{ "seg_id": "s1", "type": "signpost|trap|paraphrase", "exact_quote": "...", "note_zh": "..." }]` (**use `note_zh`, NOT `tip_zh`!**), `connected_speech: [{ "phrase": "...", "sound_hint": "/.../", "tip_zh": "..." }]`, `keySentences: [{ "sentence": "...", "zh": "...", "grammar": "...", "tip": "..." }]`.
  - Every `type: "blank"` question: `id`, `type: "blank"`, `prompt` (containing `___`), `answerText` (primary answer), `acceptedVariants` (array of acceptable string variants), `strategy_card_id`, `trap_type`, `time_budget_sec`, `explanationZh`.
  - Every `type: "mcq"` question: `id`, `type: "mcq"`, `prompt`, `options` (>= 3 strings), `answerIndex` (0-based integer), `strategy_card_id`, `trap_type`, `time_budget_sec`, `distractor_rationale`, `explanationZh`.
{{CUSTOM_EXT_BLOCK}}
