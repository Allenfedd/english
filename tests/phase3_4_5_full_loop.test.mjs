import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { resolveScriptsForModules } from './helpers/load_modules.mjs';
import {
  validateRecallDrills,
  validateGrammarDrills,
  validateReviewHitsAndErrors,
  validateLongReading,
  validateLongListening,
  hasInflectedPhrase
} from '../scripts/validate_and_pack.mjs';
import {
  getWaveLevelsForUnit,
  getWeekendLevelsForTier,
  buildPromptMarkdown,
  buildWeekendPromptMarkdown
} from '../scripts/generator_lottery.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

function createFullBrowserEnv() {
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
    clear: () => { store.clear(); },
    key: (i) => Array.from(store.keys())[i] ?? null,
    get length() { return store.size; }
  };
  const windowObj = {
    localStorage,
    document: { getElementById: () => null, querySelectorAll: () => [], addEventListener: () => {}, removeEventListener: () => {} },
    navigator: { clipboard: { writeText: async () => {} } },
    addEventListener: () => {},
    location: { reload: () => {} }
  };
  windowObj.window = windowObj;
  windowObj.self = windowObj;
  const ctx = vm.createContext({
    window: windowObj,
    localStorage,
    document: windowObj.document,
    navigator: windowObj.navigator,
    console,
    Date,
    Math,
    JSON,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Promise,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  });

  const scripts = resolveScriptsForModules([
    'data', 'config', 'shared_matrix', 'core', 'chunk_srs',
    'voice', 'reading', 'listening', 'extensive_input', 'writing_coach'
  ]);
  for (const rel of scripts) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return { window: windowObj, localStorage };
}

test('R2: active recall loose contraction matching & recall_drills validator', () => {
  const { window } = createFullBrowserEnv();
  const res = window.DTReading.evaluateRecallAttempt(
    "They don't ride five mornings in a row!",
    ['do not ride', 'five mornings in a row']
  );
  assert.equal(res.allHit, true);

  const reading = {
    sentences: [
      { chunks: ['Because of hybrid schedules,', 'regulars rarely ride.'] },
      { chunks: ['Cities must invest,', 'otherwise congestion worsens.'] },
      { chunks: ['Peak pricing', 'changes commuter habits.'] }
    ],
    xray_sentences: [{ sentence_idx: 0 }, { sentence_idx: 1 }],
    recall_drills: [
      { r_id: 'R1', sentence_idx: 0, prompt_zh: '翻譯1', scaffold_en: 'Because of ___, regulars ___.', answer_en: 'Because of hybrid schedules, regulars rarely ride.', key_chunks: ['Because of hybrid schedules', 'rarely ride'] },
      { r_id: 'R2', sentence_idx: 1, prompt_zh: '翻譯2', scaffold_en: 'Cities must ___, otherwise ___.', answer_en: 'Cities must invest, otherwise congestion worsens.', key_chunks: ['Cities must invest', 'otherwise congestion worsens'] },
      { r_id: 'R3', sentence_idx: 2, prompt_zh: '翻譯3', scaffold_en: null, answer_en: 'Peak pricing changes commuter habits.', key_chunks: ['Peak pricing', 'commuter habits'] }
    ]
  };
  const errs = [];
  validateRecallDrills(reading, 0, errs, []);
  assert.equal(errs.length, 0, `Expected 0 errors, got: ${errs}`);

  // Reject "/" in prompt_zh and missing "___" in Q1 scaffold_en
  const badReading = JSON.parse(JSON.stringify(reading));
  badReading.recall_drills[0].prompt_zh = '因為彈性 / 常客少搭';
  badReading.recall_drills[0].scaffold_en = 'No blank here.';
  const badErrs = [];
  validateRecallDrills(badReading, 0, badErrs, []);
  assert.ok(badErrs.some(e => e.includes('without "/"')));
  assert.ok(badErrs.some(e => e.includes('containing "___"')));
});

test('R3: grammar_drills 100% union coverage and item validation', () => {
  const parts = {
    readings: [{ grammar_ids: ['G11'] }],
    listenings: [{ grammar_ids: ['G04'] }],
    dramas: [{ grammar_ids: ['G11'] }]
  };
  const drills = [
    {
      grammar_id: 'G11',
      logic_zh: 'Because 後面接完整子句，Because of 後面接名詞片語。',
      mnemonic_zh: '介名連句，絕不混用',
      linked_refs: [{ module: 'reading', index: 0, sentence_idx: 0 }],
      items: [
        { type: 'fix', wrong_en: 'Because of it rained, we stayed home.', error_span: 'Because of it rained', correct_en: 'Because it rained, we stayed home.', why_zh: '子句用 because' },
        { type: 'choose', stem_en: '___ the rain, the train ran on time.', options: ['Despite', 'Although', 'Because', 'While'], answerIndex: 0, why_zh: '名詞片語用 Despite' }
      ]
    },
    {
      grammar_id: 'G04',
      logic_zh: '受影響者置於主詞位時使用被動語態 be + p.p.。',
      mnemonic_zh: '焦點在結果就用被動',
      linked_refs: [{ module: 'listening', index: 0, sentence_idx: 1 }],
      items: [
        { type: 'rewrite', source_en: 'The city updated the fare.', target_pattern: 'passive', answer_en: 'The fare was updated by the city.', why_zh: '主詞焦點轉為票價' },
        { type: 'choose', stem_en: 'The schedule ___ last Friday.', options: ['revised', 'was revised', 'is revising', 'revising'], answerIndex: 1, why_zh: '過去被動' }
      ]
    }
  ];
  const errs = [];
  validateGrammarDrills(drills, parts, errs, []);
  assert.equal(errs.length, 0, `Expected 0 errors, got: ${errs}`);

  // Missing G04 should error
  const errs2 = [];
  validateGrammarDrills([drills[0]], parts, errs2, []);
  assert.ok(errs2.some(e => e.includes('missing union grammar_id G04')));
});

test('A2/A3: DTWriting tier rubrics, upgraded anti-hallucination (ellipsis, typo-snap, short-word block) & calibrated essays', () => {
  const { window } = createFullBrowserEnv();
  const W = window.DTWriting;

  assert.equal(W.resolveTaskType('10m_peel', 'peel_1'), '10m_peel');
  assert.equal(W.resolveTaskType('20m_practical', 'prac_ielts_t1_1'), '20m_ielts_t1');
  assert.equal(W.resolveTaskType('20m_practical', 'prac_toeic_1'), '20m_toeic_email');
  assert.equal(W.resolveTaskType('40m_essay', 'essay_1'), '40m_essay');

  const essay = "Although public transit is convinent, many commuters don't ride buses because schedules are infrequent.";
  // Short word "the" or "is" must be blocked
  assert.equal(W.matchQuoteInEssay(essay, 'is', false).grounded, false);
  // Contraction expansion ("do not ride" matches "don't ride")
  assert.equal(W.matchQuoteInEssay(essay, 'many commuters do not ride buses', false).grounded, true);
  // Ellipsis ordered matching
  assert.equal(W.matchQuoteInEssay(essay, 'Although public transit ... schedules are infrequent', false).grounded, true);
  // Typo snap for wrong_en when AI accidentally fixes "convinent" -> "convenient"
  const snap = W.matchQuoteInEssay(essay, 'public transit is convenient', true);
  assert.equal(snap.grounded, true);
  assert.equal(snap.snapped, true);
  assert.ok(snap.matchedText.includes('convinent'));

  const feedback = {
    overall_band_range: [8.0, 8.5], // Intentionally drifted -> should be reconciled to sub-band avg
    bands: {
      tr_ta: { band: 6.5, evidence: 'many commuters do not ride buses', fix_zh: '補充具體例子' },
      cc: { band: 6.0, evidence: 'this fabricated quote never existed', fix_zh: '增加轉折' },
      lr: { band: 6.5, evidence: 'schedules are infrequent', fix_zh: '換用高階詞' },
      gra: { band: 6.0, evidence: 'Although public transit is convinent', fix_zh: '不錯' }
    },
    top_fixes: [
      { grammar_id: 'G11', wrong_en: 'public transit is convenient', correct_en: 'public transit is convenient', why_zh: '拼字修正' },
      { grammar_id: 'G04', wrong_en: 'hallucinated error sentence', correct_en: 'fixed', why_zh: '幻覺測試' }
    ]
  };
  const verified = W.verifyAntiHallucination(essay, feedback);
  assert.equal(verified.bands.tr_ta._grounded, true);
  assert.equal(verified.bands.cc._grounded, false);
  assert.equal(verified.top_fixes[0]._grounded, true);
  assert.ok(verified.top_fixes[0]._snapped_wrong_en.includes('convinent'));
  assert.equal(verified.top_fixes[1]._grounded, false);
  assert.equal(verified._ungroundedCount, 2);
  // Reconciled overall band range must be close to 6.25 -> [6.0, 6.5]
  assert.ok(verified.overall_band_range[1] <= 6.5);

  // Verify JSON assets & calibration essay word counts (265-295 words)
  const sources = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'input_sources.json'), 'utf8'));
  assert.ok(sources.sources.length >= 16 && sources.sources.length <= 20);
  const prompts = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'writing_prompts.json'), 'utf8'));
  assert.equal(prompts.tiers.length, 3);
  const cal = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'calibration', 'essays.json'), 'utf8'));
  assert.equal(cal.essays.length, 3);
  cal.essays.forEach(item => {
    const wc = item.essay.trim().split(/\s+/).filter(Boolean).length;
    assert.ok(wc >= 260 && wc <= 300, `${item.id} word count ${wc} should be in [260, 300]`);
  });
});

test('D3: buildCompactGeneratorState active-beats-mastered weight, max-1 mastered cap, & < 2.8 KB budget', () => {
  const { window } = createFullBrowserEnv();
  const Core = window.DTCore;
  // Two errors with same G11 -> only 1 highest-weight representative should appear
  Core.recordErrorLogEntry({ kind: 'grammar', grammar_id: 'G11', wrong_en: 'Despite it rained A', correct_en: 'Although it rained A', miss_count: 1 });
  Core.recordErrorLogEntry({ kind: 'grammar', grammar_id: 'G11', wrong_en: 'Despite it rained B', correct_en: 'Although it rained B', miss_count: 5 });
  Core.recordErrorLogEntry({ kind: 'grammar', grammar_id: 'G04', wrong_en: 'The report sent yesterday', correct_en: 'The report was sent yesterday', miss_count: 1 });
  // Inject 2 overdue mastered entries -> at most 1 should be picked, and active G04 should rank above mastered
  const log = Core.getErrorLog();
  log.entries.push(
    { e_id: 'E-M1', kind: 'grammar', grammar_id: 'G01', wrong_en: 'Old mastered 1', correct_en: 'Fixed 1', miss_count: 1, hit_streak: 2, status: 'mastered', last_seen: '2026-01-01', recheck_after: '2026-02-01' },
    { e_id: 'E-M2', kind: 'grammar', grammar_id: 'G02', wrong_en: 'Old mastered 2', correct_en: 'Fixed 2', miss_count: 1, hit_streak: 2, status: 'mastered', last_seen: '2026-01-01', recheck_after: '2026-02-01' }
  );
  Core.saveErrorLog(log);

  window.DTChunkSRS.addCard({ type: 'chunk_cloze', front_zh: '承擔成本', cloze_en: '___', answer_en: 'absorb the cost' });
  Core.addInputLogEntry({ source_id: 'npr_planet_money', minutes: 20, felt_difficulty: 'just_right', topic_tags: ['economy', 'transit'] });
  assert.equal(Core.setDifficultyTier(3), 3);

  const stateObj = Core.buildCompactGeneratorState();
  const bytes = JSON.stringify(stateObj).length;
  assert.ok(bytes < 2800, `Expected < 2800 bytes, got ${bytes}`);
  assert.equal(stateObj.difficultyTier, 3);
  const g11Errors = stateObj.targetErrors.filter(e => e.grammar_id === 'G11');
  assert.equal(g11Errors.length, 1);
  assert.equal(g11Errors[0].wrong_en, 'Despite it rained B');
  const masteredCount = stateObj.targetErrors.filter(e => e.e_id === 'E-M1' || e.e_id === 'E-M2').length;
  assert.equal(masteredCount, 1, 'At most 1 mastered recheck item should be included');
  assert.ok(stateObj.dueChunks.length >= 1);
  assert.ok(stateObj.inputThemes.includes('economy'));
});

test('DTChunkSRS: real daily quota cap across sessions & clean overrideLastGrade rollback', () => {
  const { window } = createFullBrowserEnv();
  const SRS = window.DTChunkSRS;
  const Core = window.DTCore;
  const today = Core.getTodayStr();

  // Add 10 new cards -> daily new cap is 8
  for (let i = 1; i <= 10; i++) {
    SRS.addCard({ type: 'chunk_cloze', front_zh: `語塊${i}`, cloze_en: '___', answer_en: `phrase item ${i}` });
  }
  const q1 = SRS.getDueQueue(today);
  assert.equal(q1.newCount, 8);

  // Review 8 new cards today -> remaining new quota should drop to 0
  for (const c of q1.queue) {
    SRS.reviewCard(c.id, 3, { today, noJitter: true });
  }
  const q2 = SRS.getDueQueue(today);
  assert.equal(q2.doneNewToday, 8);
  assert.equal(q2.newCount, 0);

  // Pattern anchor grading
  assert.equal(SRS.gradePatternAnswer('Not only did she finish early, but she also helped us.', 'Not only + aux + S + V, but also'), 3);
  assert.equal(SRS.gradePatternAnswer('short', 'Not only + aux + S + V'), 1);
});

test('Wave CEFR + Bug 2 fix (reviewWords/B2+/C1 ranges) + irregular/phrasal inflection + R4 distinct e_ref', () => {
  assert.deepEqual(getWaveLevelsForUnit(2, 1), { r1: 'B2', r2: 'C1' });
  assert.deepEqual(getWeekendLevelsForTier(3), { reading: 'C1', listening: 'C1' });

  const md = buildPromptMarkdown({
    date: '2026-12-25',
    reviewWords: ['commuter', 'amend'],
    targetErrors: [{ e_id: 'E-1', grammar_id: 'G11', wrong_en: 'Despite it rained', correct_en: 'Although it rained' }],
    inputThemes: ['economy'],
    blockedNormKeysSample: ['fare'],
    reading: [
      { slot: 'R1', track: 'DAILY', level: 'B2+', topicAngle: 'Transit', targetGrammar: { id: 'G11', title: '介係詞 vs 連接詞' }, avoidTitles: [] },
      { slot: 'R2', track: 'IELTS', level: 'C1', topicAngle: 'Energy', targetGrammar: { id: 'G04', title: '被動' }, avoidTitles: [] }
    ],
    listening: [{ slot: 'L1', track: 'TOEIC', level: 'B1', speakers: ['A', 'B'], accentPair: { locales: ['en-US', 'en-GB'] }, settingCity: 'London', persona: 'Colleagues', vibe: 'Calm', topicAngle: 'Budget', positiveIdiomCandidates: [], targetGrammar: { id: 'G04', title: '被動' }, avoidTitles: [], rhythmPlan: [] }],
    drama: { slot: 'D1', track: '微短劇', level: 'B1', speakers: ['A', 'B'], accentPair: { locales: ['en-US', 'en-GB'] }, settingCity: 'NYC', persona: 'Friends', vibe: 'Warm', topicAngle: 'Rent', positiveIdiomCandidates: [], targetGrammar: { id: 'G11', title: '介係詞' }, avoidTitles: [], rhythmPlan: [] }
  });
  assert.ok(md.includes('commuter, amend'), 'reviewWords must be injected into prompt');
  assert.ok(md.includes('`E-1`'), 'targetErrors must be injected into prompt');
  assert.ok(md.includes('economy'), 'inputThemes must be injected into prompt');
  assert.ok(md.includes('350-480 words'), 'B2+ must use 350-480 words');
  assert.ok(md.includes('450-600 words'), 'C1 must use 450-600 words');

  // Irregular & phrasal verb inflection check
  assert.equal(hasInflectedPhrase('The board amended the policy yesterday.', 'amend'), true);
  assert.equal(hasInflectedPhrase('Local residents pushed back on the zoning plan.', 'push back on'), true);
  assert.equal(hasInflectedPhrase('She took over the division last quarter.', 'take over'), true);

  // R6 duplicate check + R4 distinct e_ref check
  const errs = [];
  validateReviewHitsAndErrors(
    {
      words: [{ word: 'commuter' }],
      readings: [{ sentences: [{ chunks: ['Commuters amended the timetable.'] }], review_hits: ['amend'], recall_drills: [{ source: 'error_log', e_ref: 'E-1' }] }],
      listenings: [],
      dramas: [],
      grammar_drills: []
    },
    { reviewWords: ['commuter', 'amend'], targetErrors: [{ e_id: 'E-1', wrong_en: 'Despite it rained' }, { e_id: 'E-2', wrong_en: 'The report sent' }] },
    errs,
    []
  );
  assert.ok(errs.some(e => e.includes('reviewWord cannot be duplicated')));
  assert.ok(errs.some(e => e.includes('distinct targetError e_refs')));
});

test('Weekend W5 validators (match_heading, multi_passage, ielts_monologue) & blank grading bug fix', () => {
  const { window } = createFullBrowserEnv();
  // Bug fix: "pro" must NOT be graded correct for "promotion"
  assert.equal(window.DTListening.gradeLongBlankAnswer('pro', { answerText: 'promotion', acceptedVariants: ['promotions'] }), false);
  assert.equal(window.DTListening.gradeLongBlankAnswer('promotions', { answerText: 'promotion', acceptedVariants: ['promotions'] }), true);

  // W5 ielts_long & ielts_monologue validation
  const para700 = Array.from({ length: 700 }, (_, i) => `term${i}`).join(' ') + ' Exact quote here.';
  const lr = {
    examType: 'ielts_long',
    title: 'Urban Policy',
    passages: [{ label: 'Article', paragraphs: [para700] }],
    questions: [
      { id: 'Q1', type: 'match_heading', prompt: 'Choose heading for Paragraph 1.', options: ['H1', 'H2', 'H3'], answerIndex: 0, evidenceQuote: 'Exact quote here.' },
      { id: 'Q2', type: 'tfng', prompt: 'Transit is free.', options: ['TRUE', 'FALSE', 'NOT GIVEN'], answerIndex: 1 },
      { id: 'Q3', type: 'mcq', prompt: 'Main idea?', options: ['A', 'B', 'C'], answerIndex: 0 },
      { id: 'Q4', type: 'mcq', prompt: 'Detail 1?', options: ['A', 'B', 'C'], answerIndex: 0 },
      { id: 'Q5', type: 'mcq', prompt: 'Detail 2?', options: ['A', 'B', 'C'], answerIndex: 0 },
      { id: 'Q6', type: 'mcq', prompt: 'Detail 3?', options: ['A', 'B', 'C'], answerIndex: 0 }
    ],
    keySentences: [{ sentence: 'Exact quote here.' }]
  };
  const lrErrs = [];
  validateLongReading(lr, 0, lrErrs);
  assert.equal(lrErrs.length, 0, `Expected 0 W5 reading errors, got: ${lrErrs}`);

  const mono450 = Array.from({ length: 450 }, (_, i) => `talk${i}`).join(' ');
  const ll = {
    examType: 'ielts_monologue',
    title: 'Section 4 Lecture',
    sets: [{ segments: [{ text: mono450 }], questions: [{ id: 'Q1', type: 'blank', prompt: 'Got a ___.', answerText: 'promotion', acceptedVariants: ['promotions'] }] }]
  };
  const llErrs = [];
  validateLongListening(ll, 0, llErrs);
  assert.equal(llErrs.length, 0, `Expected 0 W5 listening errors, got: ${llErrs}`);
});

test('Dual-track grammar: G01-G27 + M01-M03 unified lookup, dynamic validation & summary denominator', () => {
  const { window } = createFullBrowserEnv();
  const Core = window.DTCore;

  assert.equal(Core.GRAMMAR_MASTER_NODES.length, 27);
  assert.equal(Core.MICRO_TRAP_NODES.length, 3);
  assert.equal(Core.ALL_GRAMMAR_NODES.length, 30);
  assert.equal(Core.getGrammarMapSummary().total, 27, 'M01-M03 must not inflate G-track progress denominator');

  assert.equal(Core.isValidGrammarId('G27'), true);
  assert.equal(Core.isValidGrammarId('M01'), true);
  assert.equal(Core.isValidGrammarId('m03'), true);
  assert.equal(Core.isValidGrammarId('G28'), false);
  assert.equal(Core.isValidGrammarId('M04'), false);

  const m03 = Core.getGrammarNodeById('M03');
  assert.ok(m03 && m03.track === 'micro' && m03.title.includes('介係詞'));
  assert.equal(Core.getGrammarNode('M01')?.id, 'M01');
  assert.deepEqual(Array.from(Core.normalizeGrammarIds(['g13', 'M02', 'g27', 'G99', 'm02'])), ['G13', 'M02', 'G27']);
});

