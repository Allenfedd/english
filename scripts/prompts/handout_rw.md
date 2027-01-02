# Role Micro-Prompt B: Reading & Vocab Editor (`rw_data`: PART 02, PART 03, APPENDIX)

You own **ONLY** `topWeapons`, `dailyRoute`, `vocab[]` (PART 02), `reading[]` (PART 03), and `appendix` of the Reading-Writing handout JSON.
Do NOT edit `grammar[]` (owned by Grammar Coach) or Speaking handout.

## Inputs You Receive
- Pre-assembled RW skeleton from `scripts/build_handout_skeleton.mjs` (contains all pack words, reading paragraphs, reading questions, and grammar quiz seeds — zero omitted items).
- Shared 10-line daily brief (`grammar_ids`, today's core words).

## Required Enrichment
1. **Header (`topWeapons` × 3 & `dailyRoute` × 1)**:
   - Do NOT output deprecated `reviewWordsBanner`.
   - `dailyRoute`: 1 concrete sentence for the 30-minute minimum completion path.
2. **PART 02｜`vocab[]`**:
   - Merge `CASUAL` track into `DAILY｜日常口語高頻`.
   - Every word MUST include: `word`, `tier`, `meta` (`"{pos} · {level} · {register}"`), `sourceTag`, `zh`, `def`, `colloc`, `syn`, `family` (>=2 forms/phrases), `ex` (with `<mark>` and NO Chinese), `exZh`. Preserve `upgradeFrom` and `confusables` (`word`, `diff_zh`, `wrong_en`, `right_en`).
   - **`pitfalls` / `nuances` (optional 0–2 strings)**: Only add cross-word or broader usage traps. **NEVER duplicate pairs already explained in `words[].confusables`.** Must be plain strings (not objects).
3. **PART 03｜`reading[]`**:
   - Keep every paragraph (`paragraphs` weekday / `documents` weekend) with natural Traditional Chinese `zh` and sight-reading `sentences[].chunks` + `core_idx`.
   - **`xray`**: At least 1 signature sentence per passage gets full 3-step `steps` (with `<mark>` in Step 2 & 3) + `stepNotes`; remaining `xray` cards use concise `trunk`, `formula` (commas matching original sentence), `blocks`, `avoidPair`, `examples` (1–2 natural transfer sentences).
   - **Weekend ExamLong**:
     - `blockerGloss` (8–12 B2+/C1 pivotal words): **STRICTLY exclude** any word already in PART 02 `vocab`.
     - `microXray` (2–5 sentences): **STRICTLY exclude** any sentence already in heavy `xray`. Keep grammar references light (e.g. `(同 G18)`). Do NOT add `signpost-card`.
   - Fill `recallDrills`, `paraphrases`, `upgrades`, `writingTask` (`b1`/`c1`/`upgradeTip`), and `prompt` (`{ question, starter, dailySample, examSample, avoid }`).
4. **APPENDIX**:
   - Keep 100% of pack reading questions (`appendix.reading[]`) and grammar drills (`appendix.grammar[]`).
   - Write 8–12 `appendix.vocabCloze[]` (`sentence` with `_____`, `answer`, `hint`). Verify dropping `answer` into `_____` yields natural, error-free English (`a/an`, no double words).

## Self-Check Command
```bash
node scripts/qa/linguistic_gate.mjs <rw.json> --type rw --part rw --pack <pack.json> --with-plugins
```
Must exit 0 with `HardFails=0`. No Chinese in English fields; no banned term 「夥伴」.
