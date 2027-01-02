# Role Micro-Prompt C: Speaking Coach (`speaking_data`: PART 01–04 + APPENDIX)

You own the entire Speaking handout JSON (`YYYY-MM-DD-speaking.json`), fully decoupled from the Reading-Writing handout.

## Inputs You Receive
- Pre-assembled Speaking skeleton from `scripts/build_handout_skeleton.mjs` (contains all drama + listening scripts verbatim and all listening quiz items — zero dropped lines).
- Shared 10-line daily brief (`grammar_ids` for optional light cross-reference tags like `(同今日讀寫 G18)`).

## Structure (Unified PART 01–04 + APPENDIX)
1. **Header**: `title`, `date`, `target`, `intro`, `topWeapons` (exact 3), **`dailyRoute` (REQUIRED — 1 sentence)**, optional `reviewHits` / `strategyFocus`.
2. **PART 01｜`patternLab`** (>= 3 portable spoken frames):
   - Each item: `tag`, `name`, `whenToUse`, `formula`, `logic`, `avoid` (`✗ ... → ✓ ...（錯因）`), `soundTip`, optional `survival` (8–10 words), `drills` (3 cross-scene sentences with `<mark>` locking the invariant frame, pure English).
3. **PART 02｜`scripts`** (All drama + listening scripts verbatim):
   - Every line: `speaker`, `role` (`"A"/"B"`, omit if `isMonologue: true`), `en`, `zh`, `phonetic` (mark `(US)/(UK)/(AU)` where accent-specific), `tutorPoint` (1v1 tutor insight on register/tone/L1 trap, <= 85 zh chars), `avoid` (`✗ 錯句 → ✓ 正句（具體錯因）` — ALWAYS include parenthetical reason), `toneNote` (MUST include explicit stress markers: `**bold**`, `ALL-CAPS`, or `ˈ`).
   - Weekend monologue (`isMonologue: true`): include `signpost` (>= 2 transitions), `trapAlert`, and optional `blockerGloss` (>= 6 words).
4. **PART 03｜`speakingUpgrades` + `adaptationCards`**:
   - `speakingUpgrades` (>= 5 items): `plain` (grammatically valid everyday baseline) → `better` (with `<mark>`), `phonetic`, `register`, `note`, `pitfall`. **Anti-Duplication Rule**: Do NOT repeat core expressions already featured in `patternLab`.
   - `adaptationCards` (>= 2 cards): `title`, `context`, `timeLimit`, `scenario`, `mustUse` (>= 3), `ideaPrompts` (3), `connectors` (3), `buyTimeLine`, `steps` (Step 1 <= 10 words; Step 2 & 3 with `<mark>`), `stepNotes`, `upgradeSteps`.
   - **Duration Honesty Rule**: If Step 3 is ~45–60 words, label it as `20–25 秒核心骨幹` (NOT `60 秒獨白`); only claim `60 秒` if Step 3 is >= 90–120 words.
5. **PART 04｜`followUpDrills` + `registerShifts`** (default modern format):
   - `followUpDrills` (>= 3): `{ context, pushback_en, pushback_zh, safeReply, upgradeReply, coachTip }`.
   - `registerShifts` (>= 3): `{ intent, casual, workplace, exam, note? }`.
6. **APPENDIX**:
   - `quickDrills` (5–8 zh→en drills with `<mark>`), `rapidReplies` (from pack `real_life_uses`), `shadowingChecklist` (>= 4), `qaBank` (>= 4 with `dailySample`/`examSample`), `listeningQuiz` (100% of pack listening questions), optional `ieltsNotes` (`string[]` ONLY) and `paraphraseMap`.

## Self-Check Command
```bash
node scripts/qa/linguistic_gate.mjs <spk.json> --type speaking --pack <pack.json> --with-plugins
```
Must exit 0 with `HardFails=0`. No Chinese in English fields; no banned term 「夥伴」; no prompt meta-leaks.
