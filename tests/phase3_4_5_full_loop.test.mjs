import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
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

  const scripts = [
    'js/data.js',
    'js/config.js',
    'js/shared_matrix.js',
    'js/core.js',
    'js/chunk_srs.js',
    'js/voice.js',
    'js/reading.js',
    'js/listening.js',
    'js/extensive_input.js',
    'js/writing_coach.js'
  ];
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
      { r_id: 'R2', sentence_idx: 1, prompt_zh: '翻譯2', scaffold_en: 'Cities must ___, otherwise ___.', answer_en: 'Cities must invest, otherwise congestion worsens.', key_chunks: ['otherwise congestion worsens'] },
      { r_id: 'R3', sentence_idx: 2, prompt_zh: '翻譯3', scaffold_en: null, answer_en: 'Peak pricing changes commuter habits.', key_chunks: ['Peak pricing'] }
    ]
  };
  const errs = [];
  validateRecallDrills(reading, 0, errs, []);
  assert.equal(errs.length, 0, `Expected 0 errors, got: ${errs}`);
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

test('A2/A3: DTWriting frontend anti-hallucination verifier & JSON assets valid', () => {
  const { window } = createFullBrowserEnv();
  const essay = 'Although public transit is convenient, many commuters still drive cars because buses are infrequent.';
  const feedback = {
    overall_band_range: [6.0, 6.5],
    bands: {
      tr_ta: { band: 6.5, evidence: 'many commuters still drive cars', fix_zh: '補充具體例子' },
      cc: { band: 6.0, evidence: 'this fabricated quote never existed', fix_zh: '增加轉折' },
      lr: { band: 6.5, evidence: 'buses are infrequent', fix_zh: '換用高階詞' },
      gra: { band: 6.0, evidence: 'Although public transit is convenient', fix_zh: '不錯' }
    },
    top_fixes: [
      { grammar_id: 'G11', wrong_en: 'many commuters still drive cars', correct_en: 'many commuters still rely on private cars', why_zh: '精準搭配' },
      { grammar_id: 'G04', wrong_en: 'hallucinated error sentence', correct_en: 'fixed', why_zh: '幻覺測試' }
    ]
  };
  const verified = window.DTWriting.verifyAntiHallucination(essay, feedback);
  assert.equal(verified.bands.tr_ta._grounded, true);
  assert.equal(verified.bands.cc._grounded, false);
  assert.equal(verified.top_fixes[0]._grounded, true);
  assert.equal(verified.top_fixes[1]._grounded, false);
  assert.equal(verified._ungroundedCount, 2);

  // Verify JSON assets
  const sources = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'input_sources.json'), 'utf8'));
  assert.ok(sources.sources.length >= 16 && sources.sources.length <= 20);
  const prompts = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'writing_prompts.json'), 'utf8'));
  assert.equal(prompts.tiers.length, 3);
  const cal = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'calibration', 'essays.json'), 'utf8'));
  assert.equal(cal.essays.length, 3);
});

test('D3: buildCompactGeneratorState root-cause clustering & < 2.8 KB budget', () => {
  const { window } = createFullBrowserEnv();
  const Core = window.DTCore;
  // Two errors with same G11 -> only 1 highest-weight representative should appear
  Core.recordErrorLogEntry({ kind: 'grammar', grammar_id: 'G11', wrong_en: 'Despite it rained A', correct_en: 'Although it rained A', miss_count: 1 });
  Core.recordErrorLogEntry({ kind: 'grammar', grammar_id: 'G11', wrong_en: 'Despite it rained B', correct_en: 'Although it rained B', miss_count: 5 });
  Core.recordErrorLogEntry({ kind: 'grammar', grammar_id: 'G04', wrong_en: 'The report sent yesterday', correct_en: 'The report was sent yesterday', miss_count: 2 });
  window.DTChunkSRS.addCard({ type: 'chunk_cloze', front_zh: '承擔成本', cloze_en: '___', answer_en: 'absorb the cost' });
  Core.addInputLogEntry({ source_id: 'npr_planet_money', minutes: 20, felt_difficulty: 'just_right', topic_tags: ['economy', 'transit'] });

  const stateObj = Core.buildCompactGeneratorState();
  const bytes = JSON.stringify(stateObj).length;
  assert.ok(bytes < 2800, `Expected < 2800 bytes, got ${bytes}`);
  const g11Errors = stateObj.targetErrors.filter(e => e.grammar_id === 'G11');
  assert.equal(g11Errors.length, 1);
  assert.equal(g11Errors[0].wrong_en, 'Despite it rained B');
  assert.ok(stateObj.dueChunks.length >= 1);
  assert.ok(stateObj.inputThemes.includes('economy'));
});

test('Wave CEFR + Bug 2 fix (reviewWords injected into prompt) + R6/R4 validator', () => {
  assert.deepEqual(getWaveLevelsForUnit(2, 1), { r1: 'B2', r2: 'C1' });
  assert.deepEqual(getWeekendLevelsForTier(3), { reading: 'C1', listening: 'C1' });

  const md = buildPromptMarkdown({
    date: '2026-12-25',
    reviewWords: ['commuter', 'amend'],
    targetErrors: [{ e_id: 'E-1', grammar_id: 'G11', wrong_en: 'Despite it rained', correct_en: 'Although it rained' }],
    inputThemes: ['economy'],
    blockedNormKeysSample: ['fare'],
    reading: [{ slot: 'R1', track: 'DAILY', level: 'B1', topicAngle: 'Transit', targetGrammar: { id: 'G11', title: '介係詞 vs 連接詞' }, avoidTitles: [] }],
    listening: [{ slot: 'L1', track: 'TOEIC', level: 'B1', speakers: ['A', 'B'], accentPair: { locales: ['en-US', 'en-GB'] }, settingCity: 'London', persona: 'Colleagues', vibe: 'Calm', topicAngle: 'Budget', positiveIdiomCandidates: [], targetGrammar: { id: 'G04', title: '被動' }, avoidTitles: [], rhythmPlan: [] }],
    drama: { slot: 'D1', track: '微短劇', level: 'B1', speakers: ['A', 'B'], accentPair: { locales: ['en-US', 'en-GB'] }, settingCity: 'NYC', persona: 'Friends', vibe: 'Warm', topicAngle: 'Rent', positiveIdiomCandidates: [], targetGrammar: { id: 'G11', title: '介係詞' }, avoidTitles: [], rhythmPlan: [] }
  });
  assert.ok(md.includes('commuter, amend'), 'reviewWords must be injected into prompt');
  assert.ok(md.includes('[E-1]'), 'targetErrors must be injected into prompt');
  assert.ok(md.includes('economy'), 'inputThemes must be injected into prompt');

  // Inflection check + R6/R4 validation
  assert.equal(hasInflectedPhrase('The board amended the policy yesterday.', 'amend'), true);
  const errs = [];
  validateReviewHitsAndErrors(
    {
      words: [{ word: 'commuter' }],
      readings: [{ sentences: [{ chunks: ['Commuters amended the timetable.'] }], review_hits: ['amend'], recall_drills: [{ source: 'error_log', e_ref: 'E-1' }] }],
      listenings: [],
      dramas: [],
      grammar_drills: []
    },
    { reviewWords: ['commuter', 'amend'], targetErrors: [{ e_id: 'E-1', wrong_en: 'Despite it rained' }] },
    errs,
    []
  );
  assert.ok(errs.some(e => e.includes('reviewWord cannot be duplicated')));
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
      { id: 'Q1', type: 'match_heading', answerIndex: 0, evidenceQuote: 'Exact quote here.' },
      { id: 'Q2', type: 'tfng', answerIndex: 1 },
      { id: 'Q3', type: 'mc', answerIndex: 0 },
      { id: 'Q4', type: 'mc', answerIndex: 0 },
      { id: 'Q5', type: 'mc', answerIndex: 0 },
      { id: 'Q6', type: 'mc', answerIndex: 0 }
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
    sets: [{ segments: [{ text: mono450 }], questions: [{ id: 'Q1', type: 'blank', answerText: 'promotion', acceptedVariants: ['promotions'] }] }]
  };
  const llErrs = [];
  validateLongListening(ll, 0, llErrs);
  assert.equal(llErrs.length, 0, `Expected 0 W5 listening errors, got: ${llErrs}`);
});
