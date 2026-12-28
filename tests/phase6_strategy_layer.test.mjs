import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { resolveScriptsForModules } from './helpers/load_modules.mjs';

import {
  VALID_TRAP_TYPES,
  validateLongReading,
  validateLongListening,
  validateStrategyFlash
} from '../scripts/validate_and_pack.mjs';
import {
  ingestStatePayloadIntoLedger,
  decideStrategyFlashDay,
  buildPromptMarkdown,
  buildWeekendPromptMarkdown
} from '../scripts/generator_lottery.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadBrowserEnv() {
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
    clear: () => { store.clear(); },
    get length() { return store.size; },
    key: (i) => Array.from(store.keys())[i] ?? null
  };
  const windowObj = {
    localStorage,
    addEventListener: () => {},
    location: { protocol: 'https:', hostname: 'example.com' }
  };
  const ctx = vm.createContext({
    window: windowObj,
    self: windowObj,
    localStorage,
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
    setTimeout: () => 0,
    clearTimeout: () => {},
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => []
    }
  });
  windowObj.window = windowObj;

  // Load core.js + strategy.js
  for (const rel of resolveScriptsForModules(['data', 'core', 'strategy'])) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  const cardsData = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/strategy_cards.json'), 'utf8'));
  const specsData = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/exam_specs.json'), 'utf8'));
  windowObj.DTStrategy.setAssetsForTest(cardsData, specsData);
  return { window: windowObj, localStorage, cardsData, specsData };
}

test('1. data/exam_specs.json and data/strategy_cards.json (20 original cards) meet all structural rules', () => {
  const specs = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/exam_specs.json'), 'utf8'));
  assert.equal(specs.targets.TOEIC.total, 900);
  assert.equal(specs.targets.IELTS.overall, 8.0);
  assert.ok(specs.exams.TOEIC && specs.exams.IELTS);

  const cardsFile = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/strategy_cards.json'), 'utf8'));
  assert.equal(cardsFile.cards.length, 20, 'Must have exactly 20 strategy cards');
  assert.equal(cardsFile.trap_types.length, 13, 'Must declare 13 unified trap_types');

  const ids = new Set();
  for (const card of cardsFile.cards) {
    assert.ok(!ids.has(card.id), `Duplicate card id ${card.id}`);
    ids.add(card.id);
    assert.ok(['TOEIC', 'IELTS'].includes(card.exam), `${card.id}: invalid exam`);
    assert.ok(card.core_rule_zh.length > 0 && card.core_rule_zh.length <= 55, `${card.id}: core_rule_zh length`);
    assert.ok(Array.isArray(card.steps_zh) && card.steps_zh.length >= 3 && card.steps_zh.length <= 5, `${card.id}: 3-5 steps_zh`);
    assert.ok(Array.isArray(card.traps) && card.traps.length >= 2, `${card.id}: >= 2 traps`);
    for (const t of card.traps) {
      assert.ok(VALID_TRAP_TYPES.has(t.trap_type), `${card.id}: invalid trap_type ${t.trap_type}`);
      assert.ok(t.how_to_spot_zh && t.how_to_spot_zh.length > 0, `${card.id}: trap how_to_spot_zh required`);
    }
    assert.ok(card.worked_example?.passage?.length >= 40, `${card.id}: self-authored worked_example.passage required`);
    assert.ok(Array.isArray(card.worked_example.statements) && card.worked_example.statements.length >= 2, `${card.id}: >= 2 worked_example statements`);
    for (const st of card.worked_example.statements) {
      assert.ok(st.reasoning_zh && st.reasoning_zh.length > 0, `${card.id}: worked_example reasoning_zh required`);
    }
  }
});

test('2. DTStrategy rotation (both alternating, weakness ranking, 60-day mastery, merge idempotency)', () => {
  const { window } = loadBrowserEnv();
  const S = window.DTStrategy;

  // Round 1: 'both' starts with TOEIC T-P7-01, then alternates to IELTS I-R-01 after practicing T-P7-01
  const first = S.pickWeeklyCard('2026-12-25');
  assert.equal(first.id, 'T-P7-01');

  const res1 = S.recordDrillSession({
    date: '2026-12-25',
    cardId: 'T-P7-01',
    qType: 'paraphrase',
    totalQ: 4,
    correctQ: 3,
    budgetSec: 60,
    items: [
      { q_id: 'Q1', correct: true, sec: 45 },
      { q_id: 'Q2', correct: true, sec: 50 },
      { q_id: 'Q3', correct: true, sec: 55 },
      { q_id: 'Q4', correct: false, sec: 75, overBudget: true, trap_type: 'verbatim_lure', attribution: 'trap', question: 'Q4 stem', userAnswer: 'Option A', correctAnswer: 'Option B' }
    ]
  });
  assert.ok(res1.summary.includes('照抄原文誘答'), 'Rule summary should diagnose top trap');

  // Next weekly pick should alternate to IELTS I-R-01
  const second = S.pickWeeklyCard('2026-12-26');
  assert.equal(second.id, 'I-R-01');

  // Error log should have received kind: 'strategy' entry
  const errLog = window.DTCore.getErrorLog();
  const stratErr = errLog.entries.find(e => e.kind === 'strategy');
  assert.ok(stratErr, 'Trap attribution must write kind: strategy to dt_error_log');
  assert.equal(stratErr.trap_type, 'verbatim_lure');

  // Mastery after 2 attempts with >= 85% accuracy and 0 timeouts -> recheckAfter +60 days
  S.recordDrillSession({
    date: '2026-12-26',
    cardId: 'I-R-01',
    qType: 'TFNG',
    totalQ: 4,
    correctQ: 4,
    timeoutCount: 0,
    items: [{ q_id: 'Q1', correct: true, sec: 40 }]
  });
  S.recordDrillSession({
    date: '2026-12-27',
    cardId: 'I-R-01',
    qType: 'TFNG',
    totalQ: 4,
    correctQ: 4,
    timeoutCount: 0,
    items: [{ q_id: 'Q1', correct: true, sec: 40 }]
  });
  const storeAfter = S.getStore();
  assert.equal(storeAfter.progress['I-R-01'].status, 'mastered');
  assert.ok(storeAfter.progress['I-R-01'].recheckAfter > '2027-02-01');

  // Dashboard stats (no mockLog)
  const stats = S.getDashboardStats('2026-12-27');
  assert.equal(stats.topTraps[0].trapType, 'verbatim_lure');
  assert.equal(S.addMockEntry, undefined, 'Official mock log should be removed');

  // Compact vocab_glossary keys (t, l, zh) must render cleanly
  const cardHtml = window.DTCore.renderVocabCard({ t: 'visual fatigue', l: 'fatigue', pos: 'n.', zh: '視覺疲勞', hl: 1 }, { compact: true });
  assert.ok(cardHtml.includes('visual fatigue') && cardHtml.includes('視覺疲勞'), 'Compact vocab_glossary item must render');

  // Merge idempotency
  const snap = S.buildSyncSnapshot('2026-12-27');
  const m1 = S.mergeStore(S.getStore(), snap);
  assert.equal(m1.added, 0, 'Merging identical snapshot should be idempotent');
});

test('3. DTCore buildCompactGeneratorState includes strategyWeek and stays < 2800 bytes', () => {
  const { window } = loadBrowserEnv();
  const payload = window.DTCore.buildCompactGeneratorState();
  assert.ok(payload.strategyWeek && payload.strategyWeek.card_id, 'strategyWeek must be present in compact generator state');
  const byteLen = JSON.stringify(payload).length;
  assert.ok(byteLen < 2800, `Compact state code must stay < 2800 bytes (got ${byteLen})`);
});

test('4. generator_lottery ingestStatePayloadIntoLedger, decideStrategyFlashDay, and prompts', () => {
  const ledger = { normKeys: [], strategyFlashLog: [] };
  ingestStatePayloadIntoLedger(ledger, {
    strategyWeek: { card_id: 'I-R-01', q_type: 'TFNG', target_exam: 'both', weak_traps: ['not_given_overreach'] }
  });
  assert.equal(ledger.strategyWeek.card_id, 'I-R-01');

  // Flash day spacing: allow day 1, block day 2 (too close), allow day 3, block day 5 (already 2 this week)
  assert.equal(decideStrategyFlashDay(ledger, '2026-12-21'), true);
  ledger.strategyFlashLog.push('2026-12-21');
  assert.equal(decideStrategyFlashDay(ledger, '2026-12-22'), false);
  assert.equal(decideStrategyFlashDay(ledger, '2026-12-23'), true);
  ledger.strategyFlashLog.push('2026-12-23');
  assert.equal(decideStrategyFlashDay(ledger, '2026-12-25'), false);

  const wkPrompt = buildWeekendPromptMarkdown({
    date: '2026-12-27',
    difficultyTier: 2,
    weekReviewWords: ['commuter'],
    strategyWeek: ledger.strategyWeek,
    longReading: { slot: 'W_READ', examType: 'ielts_long', level: 'B2', time_limit_min: 20, topicAngle: 'Urban transit', targetGrammar: { id: 'G01', title: 'Tenses' }, avoidTitles: [] },
    longListening: { slot: 'W_LISTEN', examType: 'ielts_monologue', level: 'B2', speakers: ['Dr. Lee'], accentPair: { locales: ['en-GB'] }, settingCity: 'London', persona: 'Lecturer', positiveIdiomCandidates: [], topicAngle: 'Transit', targetGrammar: { id: 'G02', title: 'Passive' }, avoidTitles: [] }
  });
  assert.ok(wkPrompt.includes('I-R-01') && wkPrompt.includes('not_given_overreach') && wkPrompt.includes('distractor_rationale'));

  const wdPrompt = buildPromptMarkdown({
    date: '2026-12-25',
    difficultyTier: 1,
    strategyFlashDay: true,
    strategyWeek: ledger.strategyWeek,
    reviewWords: ['commuter'],
    pickedGrammar: [
      { id: 'G01', title: 'Tenses', level: 'B1' },
      { id: 'G02', title: 'Passive', level: 'B2' }
    ],
    reading: [
      { slot: 'R1', track: 'TOEIC', level: 'B1', topicAngle: 'Logistics', targetGrammar: { id: 'G01', title: 'T' }, avoidTitles: [], brief: 'b1' },
      { slot: 'R2', track: 'IELTS', level: 'B2', topicAngle: 'Climate', targetGrammar: { id: 'G02', title: 'T2' }, avoidTitles: [], brief: 'b2' }
    ],
    listening: [
      { slot: 'L1', track: 'TOEIC', level: 'B1', topicAngle: 'Office', accentPair: { label: 'US', locales: ['en-US', 'en-GB'] }, settingCity: 'NY', speakers: ['A', 'B'], persona: 'p', cultureCues: ['c1', 'c2'], vibe: 'v', positiveIdiomCandidates: [], targetGrammar: { id: 'G03', title: 'T3' }, avoidTitles: [], rhythmPlan: ['short'], brief: 'lb1' },
      { slot: 'L2', track: 'CASUAL', level: 'B2', topicAngle: 'Cafe', accentPair: { label: 'UK', locales: ['en-GB', 'en-AU'] }, settingCity: 'London', speakers: ['C', 'D'], persona: 'p2', cultureCues: ['c3', 'c4'], vibe: 'v2', positiveIdiomCandidates: [], targetGrammar: { id: 'G04', title: 'T4' }, avoidTitles: [], rhythmPlan: ['short'], brief: 'lb2' }
    ],
    drama: { slot: 'D1', track: 'Drama', level: 'B1', topicAngle: 'Pitch', accentPair: { label: 'US', locales: ['en-US', 'en-US'] }, settingCity: 'SF', speakers: ['E', 'F'], persona: 'p3', cultureCues: ['c5', 'c6'], vibe: 'v3', positiveIdiomCandidates: [], targetGrammar: { id: 'G01', title: 'T' }, avoidTitles: [], rhythmPlan: ['short'], brief: 'db1' },
    blockedNormKeysSample: []
  });
  assert.ok(wdPrompt.includes('Weekday Strategy Flash') && wdPrompt.includes('readings[0].strategy_flash'));
});

test('5. validate_and_pack.mjs validates trap_type, distractor_rationale, paraphrase_pair, NG reason, and strategy_flash', () => {
  const filler = 'urban commuters increasingly rely on integrated transit cards across regional rail networks '.repeat(55);
  const badLr = {
    examType: 'ielts_long',
    title: 'Urban Rail',
    time_limit_min: 10,
    passages: [{ label: 'P1', paragraphs: [filler + ' The ferry carries around 70,000 passengers daily.'] }],
    questions: [
      { id: 'Q1', type: 'match_heading', prompt: 'Match P1', options: ['A', 'B', 'C'], answerIndex: 0, strategy_card_id: 'BAD-ID', trap_type: 'invalid_trap', evidenceQuote: 'The ferry carries around 70,000 passengers daily.' },
      { id: 'Q2', type: 'tfng', prompt: 'The ferry is the busiest in the country.', options: ['TRUE', 'FALSE', 'NOT GIVEN'], answerIndex: 2, strategy_card_id: 'I-R-01', trap_type: 'not_given_overreach', distractor_rationale: [{ option_idx: 0, why_tempting_zh: '只給一條，應要兩條' }] },
      { id: 'Q3', type: 'mcq', prompt: 'Q3', options: ['A', 'B', 'C'], answerIndex: 0, strategy_card_id: 'I-R-01', trap_type: 'paraphrase', paraphrase_pair: { text_quote: 'NON EXISTENT QUOTE', option_phrase: 'A' }, evidenceQuote: 'The ferry carries around 70,000 passengers daily.' },
      { id: 'Q4', type: 'mcq', prompt: 'Q4', options: ['A', 'B', 'C'], answerIndex: 0, evidenceQuote: 'The ferry carries around 70,000 passengers daily.' },
      { id: 'Q5', type: 'mcq', prompt: 'Q5', options: ['A', 'B', 'C'], answerIndex: 0, evidenceQuote: 'The ferry carries around 70,000 passengers daily.' },
      { id: 'Q6', type: 'mcq', prompt: 'Q6', options: ['A', 'B', 'C'], answerIndex: 0, evidenceQuote: 'The ferry carries around 70,000 passengers daily.' }
    ]
  };
  const errs = [];
  const warns = [];
  validateLongReading(badLr, 0, errs, warns, { strategyWeek: { card_id: 'I-R-01' } });
  assert.ok(errs.some(e => e.includes('invalid trap_type')), 'Should catch invalid trap_type');
  assert.ok(errs.some(e => e.includes('unknown strategy_card_id')), 'Should catch unknown strategy_card_id');
  assert.ok(errs.some(e => e.includes('distractor_rationale length')), 'Should catch distractor_rationale length mismatch');
  assert.ok(errs.some(e => e.includes('NOT GIVEN answer requires ng_reason_zh')), 'Should catch missing ng_reason_zh');
  assert.ok(errs.some(e => e.includes('paraphrase_pair.text_quote')), 'Should catch non-verbatim paraphrase_pair.text_quote');

  // Strategy flash validation
  const sfErrs = [];
  validateStrategyFlash({}, 0, { strategyFlashDay: true }, sfErrs);
  assert.ok(sfErrs.some(e => e.includes('strategyFlashDay=true')), 'Should require strategy_flash when strategyFlashDay=true');

  const sfGoodErrs = [];
  validateStrategyFlash({
    strategy_flash: {
      strategy_card_id: 'I-R-01',
      items: [
        { q_id: 'F1', stem: 'S1', options: ['TRUE', 'FALSE', 'NOT GIVEN'], answerIndex: 2, trap_type: 'not_given_overreach', explain_zh: '原文未比較，判 NG。' },
        { q_id: 'F2', stem: 'S2', options: ['TRUE', 'FALSE', 'NOT GIVEN'], answerIndex: 1, trap_type: 'extreme_word', explain_zh: '原文為 most 非 all。' },
        { q_id: 'F3', stem: 'S3', options: ['TRUE', 'FALSE', 'NOT GIVEN'], answerIndex: 0, trap_type: 'paraphrase', explain_zh: '同義替換符合原文。' }
      ]
    }
  }, 0, { strategyFlashDay: true }, sfGoodErrs);
  assert.equal(sfGoodErrs.length, 0, `Valid strategy_flash should pass: ${sfGoodErrs.join('; ')}`);
});

test('6. tools/handout_v2 templates preserve __JSON_DATA__ placeholder and support v6.2 strategy fields', () => {
  const rw = fs.readFileSync(path.join(ROOT, 'tools/handout_v2/rw_template_v2.html'), 'utf8');
  const sp = fs.readFileSync(path.join(ROOT, 'tools/handout_v2/speaking_template_v2.html'), 'utf8');
  const sk = fs.readFileSync(path.join(ROOT, 'tools/handout_v2/SKILL.md'), 'utf8');

  assert.equal((rw.match(/__JSON_DATA__/g) || []).length, 1);
  assert.equal((sp.match(/__JSON_DATA__/g) || []).length, 1);
  assert.ok(rw.includes('strategyFocus') && rw.includes('strategyFlash') && rw.includes('distractorRationale'));
  assert.ok(sp.includes('strategyFocus') && sp.includes('trapTag') && sp.includes('prepKeywords'));
  assert.ok(sk.includes('"text_quote"') && sk.includes('"prepKeywords"'));
});
