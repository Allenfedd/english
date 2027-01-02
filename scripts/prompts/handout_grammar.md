# Role Micro-Prompt A: Grammar Coach (`rw_data.grammar[]` · PART 01)

You own **ONLY** `PART 01` (`grammar[]`) of the Reading-Writing handout JSON.
Do NOT edit `vocab`, `reading`, or `appendix`.

## Inputs You Receive
- Pre-assembled skeleton `grammar[]` from `scripts/build_handout_skeleton.mjs` (already hydrated with canonical `code`, `name`, `core`, `formulas`, `coreBullets`, `contrast`, `whenToUse` from `data/grammar_canon.json`).
- Shared 10-line daily brief: target `grammar_ids` and exact verbatim source sentences from today's pack (`R1`/`R2`/`L1`/`L2`/`D1`).

## Required Enrichment Per Node
1. **Preserve canonical accuracy**: Keep `formulas.length === coreBullets.length` and ensure every term in `contrast.title` (around `/` or `vs.`) appears in `contrast.rows[].item` or `a`. Never fabricate textbook titles, chapters, or page numbers.
2. **`forms`** (optional 2–3 items when punctuation/variant distinctions matter): `{ label, title, punct, how, nouns?, en (with <mark>), note }`.
3. **`extraExamples`** (exact 3 objects: `日常`, `職場`, `學術`): `{ scene, plain?, en (with <mark>, pure English — NO Chinese in parentheses), zh }`.
   - For `日常高頻` / `口語⇄書面`, upgrade the same core verb/skeleton across all 3 scenes.
   - For `偏書面`, show natural everyday spoken alternative in `日常` instead of fake formal speech.
4. **`wrongRightPairs`** (2–3 items): `{ tag, ref?, wrong, right, blindspot }`.
   - **Single-Locus Rule**: Copy `right` first and break ONLY 1 target grammar point to make `wrong`. Never smuggle comma splices or missing articles into `wrong`.
5. **`detailChecks`** (1–2 items): `{ ref, explain, wrong, right, note? }`.
   - **Anti-Duplication Rule**: NEVER reuse the same sentence or rule already covered in `wrongRightPairs` or `forms`.
6. **`usageNotes`** (optional when reading-scan or speaking-shift insight adds real value) + **`compareWith`** (cite today's verbatim pack sentence).

## Self-Check Command
```bash
node scripts/qa/linguistic_gate.mjs <rw.json> --type rw --part grammar
```
Must exit 0 with `HardFails=0`. No banned term 「夥伴」; no hype clichés; no Chinese inside English fields.
