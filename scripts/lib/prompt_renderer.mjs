import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHARED_MATRIX } from './lottery_matrix.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROMPTS_DIR = path.resolve(__dirname, '..', 'prompts');
const TOPIC_CATEGORIES = SHARED_MATRIX.TOPIC_CATEGORIES || {};
const SHARPNESS_ANCHORS = SHARED_MATRIX.SHARPNESS_ANCHORS || [];

export function renderTemplate(templateName, vars) {
  const tplPath = path.join(PROMPTS_DIR, templateName);
  let out = fs.readFileSync(tplPath, 'utf8');
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{{${k}}}`, () => String(v ?? ''));
  }
  const leftover = out.match(/\{\{[A-Z0-9_]+\}\}/g);
  if (leftover) {
    throw new Error(`Unresolved template placeholder(s) in ${templateName}: ${leftover.join(', ')}`);
  }
  return out;
}

/**
 * Filter 21-day taboo hooks to keep prompt token load bounded:
 * always include hooks whose category matches today's drawn categories, plus
 * the most recent 8 cross-category hooks (up to 36 total).
 */
export function filterTabooHooksByCategories(allHooks, activeCategories, { maxRecentCross = 8, maxTotal = 36 } = {}) {
  const list = Array.isArray(allHooks) ? allHooks : [];
  if (!list.length) return [];
  const activeSet = new Set((activeCategories || []).filter(c => c && c !== 'custom'));
  if (!activeSet.size) return list.slice(0, maxTotal);

  const out = [];
  const seen = new Set();
  let crossCount = 0;
  for (const h of list) {
    const key = `${h.date}|${h.mod}|${h.label}`;
    if (seen.has(key)) continue;
    const isMatch = activeSet.has(h.category);
    if (isMatch) {
      seen.add(key);
      out.push(h);
    } else if (crossCount < maxRecentCross) {
      seen.add(key);
      out.push(h);
      crossCount++;
    }
    if (out.length >= maxTotal) break;
  }
  return out;
}

export function buildPromptMarkdown(seed, { LEVEL_PROFILES = {}, assignReviewWordsByRegister } = {}) {
  const avoidWords = Array.isArray(seed.blockedNormKeysSample) && seed.blockedNormKeysSample.length
    ? seed.blockedNormKeysSample.slice(0, 100).join(', ')
    : '(none yet)';

  const FALLBACK_LEVEL_PROFILES = {
    'A2+': { wordRange: [120, 180], sentenceWordsTarget: [8, 13], register: 'everyday_clear', maxHighValuePhrasalVerbs: 1, allowRegionalSlang: false },
    B1: { wordRange: [260, 350], sentenceWordsTarget: [12, 18], register: 'general_workplace', maxHighValuePhrasalVerbs: 3, allowRegionalSlang: true },
    B2: { wordRange: [350, 480], sentenceWordsTarget: [15, 24], register: 'editorial_workplace', maxHighValuePhrasalVerbs: 4, allowRegionalSlang: true },
    'B2+': { wordRange: [350, 480], sentenceWordsTarget: [16, 25], register: 'editorial_workplace', maxHighValuePhrasalVerbs: 5, allowRegionalSlang: true },
    C1: { wordRange: [450, 600], sentenceWordsTarget: [17, 26], register: 'academic_nuanced', maxHighValuePhrasalVerbs: 5, allowRegionalSlang: true },
    C1_PRO: { wordRange: [450, 600], sentenceWordsTarget: [18, 28], register: 'ielts_high_band', maxHighValuePhrasalVerbs: 6, allowRegionalSlang: true }
  };
  const resolveLevelSpec = (lvl) => LEVEL_PROFILES[lvl] || FALLBACK_LEVEL_PROFILES[lvl] || FALLBACK_LEVEL_PROFILES.B2;

  const rw = Array.isArray(seed.reviewWords) ? seed.reviewWords.filter(Boolean) : [];
  const slotRw = assignReviewWordsByRegister
    ? assignReviewWordsByRegister(rw, seed.wordRegisters || {})
    : { R1: [], R2: [], L1: [], L2: [], D1: [] };

  const readingStyleMap = {
    DAILY: 'Style: crisp magazine-style feature essay spanning science, history, ecology, urban design, physiology, or cultural paradoxes. Questions: 2-3 engaging comprehension MC questions testing main idea and nuance.',
    IELTS: 'Style: IELTS Academic/General reading passage with clear argumentative structure. Questions: 3 questions including at least 1 TFNG (TRUE/FALSE/NOT GIVEN) and paraphrase traps.',
    TOEIC: 'Style: realistic international business memo/announcement/report. Questions: 3 TOEIC Part 7 MC questions testing inference and paraphrase.'
  };

  const resolveConflictLine = (item) => {
    if (item?.customTopic || item?.topicCategory === 'custom') return '';
    const cm = (item?.topicCategory && TOPIC_CATEGORIES[item.topicCategory]) ? TOPIC_CATEGORIES[item.topicCategory] : null;
    const cat = item?.topicCategory ? `\n- Category: [${item.topicCategory}] ${item.categoryLabelZh || cm?.labelZh || item.topicCategory}` : '';
    const hDir = (item?.hookDirectionZh || cm?.hookDirectionZh)
      ? `\n- Hook Direction (括號內例子均視為已用過，僅校準具體度，嚴禁模仿或換皮): ${item.hookDirectionZh || cm.hookDirectionZh}${(item?.bannedClichesZh || cm?.bannedClichesZh || []).length ? ` (Avoid clichés: ${(item.bannedClichesZh || cm.bannedClichesZh).join('、')})` : ''}`
      : '';
    const tEng = item?.tensionEngine ? `\n- Tension Engine: [${item.tensionEngine}] ${item.tensionLabelZh || ''} — ${item.tensionRuleZh || ''}` : '';
    const ev = item?.endingVariant ? `\n- Ending / Resolution Variant: [${item.endingVariant}] ${item.endingLabelZh || ''} — ${item.endingRuleZh || ''}` : '';
    return `${cat}${hDir}${tEng}${ev}`;
  };

  const neutralizeRegister = (reg) => {
    if (reg === 'general_workplace') return 'general_natural';
    if (reg === 'editorial_workplace') return 'editorial_nonfiction';
    return reg || 'editorial_nonfiction';
  };

  const readingPrompts = seed.reading.map((r, idx) => {
    const lSpec = resolveLevelSpec(r.level);
    const wordRange = Array.isArray(lSpec.wordRange) ? `${lSpec.wordRange[0]}-${lSpec.wordRange[1]}` : '350-480';
    const sentRange = Array.isArray(lSpec.sentenceWordsTarget) ? `${lSpec.sentenceWordsTarget[0]}-${lSpec.sentenceWordsTarget[1]}` : '15-24';
    const styleRule = readingStyleMap[r.track] || readingStyleMap.DAILY;
    const conflictLine = resolveConflictLine(r);
    const profileLine = `\n- CEFR Profile (from config.js): avg sentence length ~${sentRange} words · register \`${neutralizeRegister(lSpec.register)}\` · max phrasal verbs ${lSpec.maxHighValuePhrasalVerbs ?? 4}`;
    const focusBlock = r.customTopic
      ? `\n- **STRICT TOPIC FOCUS**: Ground this slot strictly in real-world facts and trade-offs of "${r.customTopic}". Do NOT invent unrelated cities or café dramas.`
      : '';
    const newsBlock = r.useNews
      ? `\n- **NEWS MODE: ON** (Search recent real-world English news from the last 7-14 days; prefer ${r.newsOutletPref}; ground the passage in 5-7 verified facts with date, outlet, and concrete numbers—never invent dates/events).`
      : '';
    const assignedRw = slotRw[idx === 0 ? 'R1' : 'R2'] || [];
    const rwLine = assignedRw.length
      ? `\n- **Required Spiral Review Words (weave naturally & list in \`review_hits[]\`)**: ${assignedRw.join(', ')}`
      : '';
    return `### ${r.slot} (${r.track} · ${r.level} · **${wordRange} words**)
- Topic / Angle: ${r.topicAngle}${conflictLine}${focusBlock}${profileLine}
- Target Grammar Node: ${r.targetGrammar.id} (${r.targetGrammar.title})
- Avoid Overlapping Recent Titles: ${r.avoidTitles.length ? r.avoidTitles.join(' | ') : '(none)'}${newsBlock}${rwLine}
- Instruction:
  Generate a ${r.track} reading passage (${r.level} level, STRICTLY **${wordRange} words**, 3-4 paragraphs).
  ${styleRule}
  ${r.useNews ? 'Base the passage on verified recent news facts (last 7-14 days) retrieved via web search.' : `Ground the angle in "${r.topicAngle}"`} and naturally illustrate [${r.targetGrammar.id}] ${r.targetGrammar.title}.`;
  }).join('\n\n');

  const listeningFormatMap = {
    TOEIC: 'Format: TOEIC Part 3 dialogue (4 segments, ~60-80 words each) with 3 challenging MC questions testing paraphrase & trap reversal (wrong options must reference details mentioned in the audio that were corrected or rejected).',
    IELTS: 'Format: IELTS Section 3 academic discussion (5 segments, ~65-90 words each) with bullet-note completion (4 blanks, 1-word answers, with classic IELTS distractor/self-correction traps).',
    CASUAL: 'Format: Authentic native speaker spoken dialogue (4 natural segments, ~45-55 words each, with 4-5 dictation blanks; let topic_hook, city, and personas decide the physical setting). Put key spoken phrasal verbs / linked chunks into ielts_notes.bullets blanks, linking/idiom/nuance tips in xray_highlights ("trap" for reductions, "signpost" for transitions, "paraphrase" for idioms), and 2-3 MC questions in "toeic_questions" (0-based "answerIndex").'
  };

  const listeningPrompts = seed.listening.map((l, idx) => {
    const formatRule = listeningFormatMap[l.track] || listeningFormatMap.CASUAL;
    const conflictLine = resolveConflictLine(l);
    const cueParts = [
      l.cultureCues?.[0] ? `${l.speakers[0]} (${l.cultureCues[0]})` : '',
      l.cultureCues?.[1] ? `${l.speakers[1]} (${l.cultureCues[1]})` : ''
    ].filter(Boolean);
    const cueLine = cueParts.length ? `\n- Subtle Communication Style (optional, avoid national stereotypes): ${cueParts.join(' | ')}` : '';
    const vibeLine = l.vibe ? `\n- Vibe: ${l.vibe}` : '';
    const rhythmLine = (Array.isArray(l.rhythmPlan) && l.rhythmPlan.length) ? `\n- Conversational Move Blueprint: ${l.rhythmPlan.join(' | ')}` : '';
    const assignedRw = slotRw[idx === 0 ? 'L1' : 'L2'] || [];
    const rwLine = assignedRw.length
      ? `\n- **Required Spiral Review Word (weave naturally & list in \`review_hits[]\`)**: ${assignedRw.join(', ')}`
      : '';
    const focusBlock = l.customTopic
      ? `\n- **STRICT TOPIC FOCUS (主線延伸)**: Adapt the real-world event "${l.customTopic}" into an on-the-ground spoken scene (e.g., travel counter, customer service, workplace response, or reaction to the event). Keep the assigned speakers, accents, tension engine, and ending variant.`
      : '';
    return `### ${l.slot} (${l.track} · ${l.level})
- Speakers & Accents: ${l.speakers[0]} (${l.accentPair.locales[0]}) & ${l.speakers[1]} (${l.accentPair.locales[1]})
- Setting / City: ${l.settingCity} (ground everyday details in this city naturally)
- Persona Dynamic: ${l.persona}${cueLine}${vibeLine}
- Topic / Angle: ${l.topicAngle}${conflictLine}${focusBlock}
- Positive Regional Idiom Candidates (pick 1-2 if natural, optional): ${l.positiveIdiomCandidates.join(' | ')}
- Target Grammar Node: ${l.targetGrammar.id} (${l.targetGrammar.title})${rhythmLine}
- Avoid Overlapping Recent Titles: ${l.avoidTitles.length ? l.avoidTitles.join(' | ') : '(none)'}${rwLine}
- Instruction:
  Generate a realistic ${l.track} listening dialogue (${l.level} level) between ${l.speakers[0]} and ${l.speakers[1]}.
  ${formatRule}
  Ground in "${l.topicAngle}" (${l.persona}) and naturally weave in [${l.targetGrammar.id}] ${l.targetGrammar.title}.`;
  }).join('\n\n');

  const d = seed.drama;
  const dramaSpec = (d.level === 'B2' || d.level === 'B2+' || d.level === 'C1')
    ? { turns: '8', wordsRange: '130-170' }
    : { turns: '6', wordsRange: '80-110' };
  const dramaConflictLine = resolveConflictLine(d);
  const dramaCueParts = [
    d.cultureCues?.[0] ? `${d.speakers[0]} (${d.cultureCues[0]})` : '',
    d.cultureCues?.[1] ? `${d.speakers[1]} (${d.cultureCues[1]})` : ''
  ].filter(Boolean);
  const dramaCueLine = dramaCueParts.length ? `\n- Subtle Communication Style (optional, avoid national stereotypes): ${dramaCueParts.join(' | ')}` : '';
  const dramaVibeLine = d.vibe ? `\n- Vibe: ${d.vibe}` : '';
  const dramaRhythmLine = (Array.isArray(d.rhythmPlan) && d.rhythmPlan.length) ? `\n- Conversational Move Blueprint: ${d.rhythmPlan.join(' | ')}` : '';
  const dramaRwLine = slotRw.D1.length
    ? `\n- **Required Spiral Review Word (weave naturally & list in \`review_hits[]\`)**: ${slotRw.D1.join(', ')}`
    : '';
  const dramaFocusBlock = d.customTopic
    ? `\n- **STRICT TOPIC FOCUS (主線口說延伸)**: Stage a practical real-life / travel conversation directly inspired by "${d.customTopic}" so the learner can speak about or handle it aloud. Keep the assigned speakers, accents, tension engine, and ending variant. Set \`"_isExtension": true\`, \`"_extEp": 1\`, \`"_sourceTitle": "<R1.title>"\` (auto-attached by validator if omitted), and optionally include top-level \`speakingExtensions: [S_ext]\` (3-stage speaking mission linked to R1).`
    : '';
  const dramaPrompt = `### ${d.slot} (${d.track} · ${d.level})
- Speakers & Accents: Role A = ${d.speakers[0]} (${d.accentPair.locales[0]}), Role B = ${d.speakers[1]} (${d.accentPair.locales[1]})
- Setting / City: ${d.settingCity} (ground everyday details in this city naturally)
- Persona Dynamic: ${d.persona}${dramaCueLine}${dramaVibeLine}
- Topic / Angle: ${d.topicAngle}${dramaConflictLine}${dramaFocusBlock}
- Positive Regional Idiom Candidates (pick 1-2 if natural, optional): ${d.positiveIdiomCandidates.join(' | ')}
- Target Grammar Node: ${d.targetGrammar.id} (${d.targetGrammar.title})${dramaRhythmLine}
- Avoid Overlapping Recent Titles: ${d.avoidTitles.length ? d.avoidTitles.join(' | ') : '(none)'}${dramaRwLine}
- Instruction:
  Write a lively, ultra-natural English micro-drama dialogue (${d.level} level, exactly ${dramaSpec.turns} dialogue turns alternating A, B, A, B..., total ~${dramaSpec.wordsRange} English words).
  Ground the scene in "${d.topicAngle}" (${d.persona}). Pick 3 practical B1–B2 target_words (outside the excluded normKeys below) and concentrate them in Speaker B (${d.speakers[1]}), who MUST also naturally use [${d.targetGrammar.id}] ${d.targetGrammar.title} at least twice.
  DRAMA RULES:
  1. Fill "_scene_card" FIRST; place "episode_summary" (under 90 Chinese chars) AFTER "dialogue".
  2. Open straight into concrete action/detail, escalate via the Tension Engine, and close strictly per the Ending / Resolution Variant; avoid repeating the same discourse-marker opener across turns (max 1 turn).
  3. Pick 1 core spoken reaction from Role B as "core_idiom" AND 1-2 verbatim colloquialisms in "bonus_idioms" (exact casing from "dialogue[].en").
  4. Role A lines: fill "emotion_zh" only, set "acting_cue_zh": "" and "l2_anti_literal_hint": "". Role B lines: fill concrete "acting_cue_zh" (emotion, pace, stressed words) and "l2_anti_literal_hint".
  5. Include "bonus_improv_line" spoken by Speaker A at the end.
  6. Omit "used_target_words", "used_target_idioms", "has_target_grammar", and "meta_tags".`;

  const activeCategories = [
    ...(seed.reading || []).map(r => r.topicCategory),
    ...(seed.listening || []).map(l => l.topicCategory),
    d?.topicCategory
  ].filter(Boolean);
  const filteredHooks = filterTabooHooksByCategories(seed.recentTabooHooks, activeCategories);
  const tabooLines = filteredHooks.length
    ? filteredHooks.map(t => `- ${t.date} | ${t.mod} | ${t.category} | ${String(t.label || '').replace(/\s+/g, ' ').trim().slice(0, 28)}`).join('\n')
    : '- (none yet)';
  const anchorLines = SHARPNESS_ANCHORS.map(a => `- **${a.mode}**: ${a.text}`).join('\n');
  const briefSummaryLines = [
    ...seed.reading.map(r => `- **${r.slot} (${r.track})**：${r.brief}`),
    ...seed.listening.map(l => `- **${l.slot} (${l.track})**：${l.brief}`),
    `- **${d.slot} (微短劇)**：${d.brief}`,
    `\n### DO NOT REUSE (Fiction: 21d | Real News Follow-up: 10d unless new angle/data — category-filtered)\n${tabooLines}`,
    `\n### SHARPNESS_ANCHORS (ALL EXAMPLES & HOOK PARENTHETICALS ARE TREATED AS ALREADY USED — CALIBRATION ONLY, DO NOT COPY OR RESKIN)\n${anchorLines}`
  ].join('\n');

  const targetErrs = Array.isArray(seed.targetErrors) ? seed.targetErrors : [];
  const minErrCoverage = Math.min(targetErrs.length, 3);
  const targetErrBlock = targetErrs.length
    ? `- **R4/D3 Target Errors (MANDATORY: cover at least ${minErrCoverage} distinct \`e_id\`s across \`grammar_drills\` + \`recall_drills\` using \`"source": "error_log"\` + \`"e_ref": "<e_id>"\`)**:
  - **Root-Cause Transfer Rule**: Diagnose the Taiwanese L1 Mandarin interference behind each error (e.g. missing passive, tense mismatch, preposition calque, word-order transfer) and test the SAME underlying rule in a **100% NEW topic, subject, and verb context** (keep content-word overlap with original \`wrong_en\` <= 50%). NEVER copy \`wrong_en\` verbatim or only swap the subject pronoun!
${targetErrs.map(e => `  - \`${e.e_id}\` (${e.grammar_id || e.kind}): learner wrote "${e.wrong_en}" -> should be "${e.correct_en}"`).join('\n')}`
    : '';

  const inputThemeBlock = Array.isArray(seed.inputThemes) && seed.inputThemes.length
    ? `- **B5 Extensive Input Themes**: Echo at least 1 theme (${seed.inputThemes.join(', ')}) in one reading and include optional \`input_suggestion: { source_id, search_keywords, why_zh }\`.`
    : '';

  const strategyFlashBlock = seed.strategyFlashDay ? `
---

## 6. Weekday Strategy Flash (\`readings[0].strategy_flash\` · 3 Mini Questions)
- Today is a **Strategy Flash Day** (2x/week). Attach \`strategy_flash\` directly inside \`readings[0]\` (derive all 3 questions from \`readings[0]\`'s existing passage — do NOT write a separate passage):
  \`\`\`json
  "strategy_flash": {
    "strategy_card_id": "${seed.strategyWeek?.card_id || 'I-R-01'}",
    "items": [
      { "q_id": "F1", "stem": "...", "options": ["...", "...", "..."], "answerIndex": 0, "trap_type": "paraphrase", "explain_zh": "台灣口語破題解析（50–90字）" }
    ]
  }
  \`\`\`
- Exactly **3 items** (\`F1\`–\`F3\`), each \`trap_type\` from the 13 valid enums (\`paraphrase | verbatim_lure | not_given_overreach | extreme_word | partial_match | wrong_time | opposite | grammar_fit ...\`), and \`explain_zh\` **40–90 chars**.
` : '';

  return renderTemplate('daily_pack.md', {
    DATE: seed.date,
    BRIEF_SUMMARY_LINES: briefSummaryLines,
    INPUT_THEME_LINE: inputThemeBlock ? `7. ${inputThemeBlock}` : '',
    READING_PROMPTS: readingPrompts,
    LISTENING_PROMPTS: listeningPrompts,
    DRAMA_PROMPT: dramaPrompt,
    TARGET_ERRORS_BLOCK: targetErrBlock,
    REVIEW_WORDS: rw.length ? rw.join(', ') : 'none',
    AVOID_WORDS: avoidWords,
    STRATEGY_FLASH_BLOCK: strategyFlashBlock
  });
}

export function buildWeekendPromptMarkdown(seed) {
  const lr = seed.longReading;
  const ll = seed.longListening;
  const readSpec = lr.examType === 'toeic_multi'
    ? '3 linked workplace documents totaling 500-750 words, with 6-8 MCQs including >= 1 cross-document `type: "multi_passage"` question with BOTH `evidenceQuote` AND `evidenceRefs: [{ "passageIndex": 0, "quote": "..." }, { "passageIndex": 1, "quote": "..." }]` (length >= 2).'
    : '1 full academic/editorial passage (650-900 words across 5 paragraphs), with 6-8 questions including >= 1 `type: "match_heading"` (put the heading list in BOTH `options` and `headingPool`, plus `targetParagraphIdx` and 0-based `answerIndex`) and >= 1 `type: "tfng"` (with `options: ["TRUE", "FALSE", "NOT GIVEN"]`).';
  const listenSpec = ll.examType === 'toeic_sets'
    ? '3 full TOEIC Part 3/4 sets in `sets[]` (total 330-650 words, 3 MCQs per set with distractor/reversal traps).'
    : (ll.examType === 'ielts_monologue'
      ? '1 single-speaker IELTS Section 4 academic monologue/briefing (450-600 words across 6-8 segments) wrapped inside `sets: [{ "setIndex": 1, "contextLabel": "...", "speakers": [...], "segments": [...], "questions": [...] }]`, with 6-8 questions mixing `type: "blank"` (`answerText` + `acceptedVariants[]`) and `type: "mcq"`.'
      : '1 full IELTS Section 3 multi-speaker academic discussion (6-10 segments, 400-600 words total) wrapped inside `sets: [{ "setIndex": 1, "contextLabel": "...", "speakers": [...], "segments": [...], "questions": [...] }]`, with 6-8 questions mixing `type: "blank"` (`answerText` + `acceptedVariants[]`) and `type: "mcq"`.');

  const sw = seed.strategyWeek || { card_id: lr.examType === 'ielts_long' ? 'I-R-01' : 'T-P7-01', q_type: lr.examType === 'ielts_long' ? 'TFNG' : 'paraphrase', weak_traps: [] };
  const weakTrapsStr = Array.isArray(sw.weak_traps) && sw.weak_traps.length ? sw.weak_traps.join(', ') : '(balanced mix)';
  const wkErrs = Array.isArray(seed.targetErrors) ? seed.targetErrors : [];
  const wkErrBlock = wkErrs.length
    ? `\n   - **W4 WEEKLY ERROR TRANSFER (Root-Cause Migration)**: Weave the underlying grammatical structures of these recent learner errors naturally into \`keySentences\` (in a **100% NEW topic and vocabulary context**—never copy \`wrong_en\`) and explain the L1 pitfall inside \`keySentences[].tip\`:\n${wkErrs.map(e => `     - \`${e.e_id}\` (${e.grammar_id || e.kind}): "${e.wrong_en}" -> "${e.correct_en}"`).join('\n')}`
    : '';
  const lrFocusLine = lr.customTopic
    ? `\n- **STRICT TOPIC FOCUS**: Ground this slot strictly in real-world facts and trade-offs of "${lr.customTopic}". Do NOT invent unrelated cities or café dramas.`
    : '';
  const llFocusLine = ll.customTopic
    ? `\n- **STRICT TOPIC FOCUS**: Ground this slot strictly in real-world facts and trade-offs of "${ll.customTopic}". Do NOT invent unrelated cities or café dramas.`
    : '';

  const customExtBlock = seed.customTopic ? `
---

## 3. Custom-Topic Extensions (OPTIONAL · Recommended for \`--topic\` packs)
Because this weekend pack uses a custom real-world topic ("${seed.customTopic}"), you may ALSO include:
- \`dramas: [D_ext]\` — 1 grounded **10-turn 5-beat A/B extension micro-drama (B1: 8 turns, A2+: 6 turns)** linked to \`longReadings[0].title\` (\`_isExtension: true\`, \`_extEp: 1\`, \`_sourceTitle\`, \`_sourceLabel: "延伸微短劇 · <readingTitle>"\`, with \`_scene_card\`, \`dialogue\` featuring \`beat_zh\` ≤ 6 chars following 亮出底線 → 條件拉鋸 → 條款確認 → 鎖定條件 → 務實收尾, \`episode_summary\`, \`core_idiom\`, \`bonus_idioms\`, \`bonus_improv_line\`). Max 1 core negotiation phrase per Role B turn.
- \`speakingExtensions: [S_ext]\` — 1 grounded **3-stage extension speaking mission** (\`_isExtension: true\`, \`_splitChunks: true\`, \`_sourceTitle\`, \`_sourceLabel: "延伸口說 · <readingTitle>"\`, \`brief\`, \`chunks\` ordered as **3 core + 2 bonus**, \`speaker\`, \`s1\`, \`s2\`, \`s3\`).` : '';

  return renderTemplate('weekend_pack.md', {
    DATE: seed.date,
    DIFFICULTY_TIER: seed.difficultyTier || 1,
    WEEK_REVIEW_WORDS: Array.isArray(seed.weekReviewWords) && seed.weekReviewWords.length ? seed.weekReviewWords.join(', ') : '(none)',
    STRATEGY_CARD_ID: sw.card_id,
    STRATEGY_Q_TYPE: sw.q_type,
    WEAK_TRAPS: weakTrapsStr,
    WK_ERR_BLOCK: wkErrBlock,
    LR_SLOT: lr.slot,
    LR_EXAM_TYPE: lr.examType,
    LR_LEVEL: lr.level,
    LR_TOPIC_ANGLE: lr.topicAngle,
    LR_CONFLICT_LINE: '',
    LR_FOCUS_LINE: lrFocusLine,
    LR_GRAMMAR_ID: lr.targetGrammar.id,
    LR_GRAMMAR_TITLE: lr.targetGrammar.title,
    LR_TIME_LIMIT: lr.time_limit_min || 20,
    LR_AVOID_TITLES: lr.avoidTitles.length ? lr.avoidTitles.join(' | ') : '(none)',
    LR_NEWS_LINE: lr.useNews ? '\n- **NEWS MODE: ON** (Ground in verified recent news facts from the last 7-14 days via web search).' : '',
    LR_MODE_LABEL: lr.examType === 'toeic_multi' ? 'TOEIC multi-passage' : 'IELTS long',
    READ_SPEC: readSpec,
    LL_SLOT: ll.slot,
    LL_EXAM_TYPE: ll.examType,
    LL_LEVEL: ll.level,
    LL_SPEAKERS: ll.speakers.join(', '),
    LL_ACCENTS: ll.accentPair.locales.join(', '),
    LL_CITY_LINE: ll.settingCity ? `\n- Setting / City: ${ll.settingCity}` : '',
    LL_PERSONA_LINE: ll.persona ? `\n- Persona Dynamic: ${ll.persona}` : '',
    LL_VIBE_LINE: ll.vibe ? `\n- Vibe: ${ll.vibe}` : '',
    LL_TOPIC_ANGLE: ll.topicAngle,
    LL_CONFLICT_LINE: '',
    LL_FOCUS_LINE: llFocusLine,
    LL_IDIOMS_LINE: ll.positiveIdiomCandidates?.length ? `\n- Positive Regional Idiom Candidates: ${ll.positiveIdiomCandidates.join(' | ')}` : '',
    LL_GRAMMAR_ID: ll.targetGrammar.id,
    LL_GRAMMAR_TITLE: ll.targetGrammar.title,
    LL_AVOID_TITLES: ll.avoidTitles.length ? ll.avoidTitles.join(' | ') : '(none)',
    LISTEN_SPEC: listenSpec,
    CUSTOM_EXT_BLOCK: customExtBlock
  });
}
