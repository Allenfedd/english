import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runLinguisticGate } from '../scripts/qa/linguistic_gate.mjs';
import { buildRwSkeleton, buildSpeakingSkeleton } from '../scripts/build_handout_skeleton.mjs';
import { extractBlindExam, compareBlindAnswers } from '../scripts/qa/extract_blind_exam.mjs';
import { collectSlidingAvoidWords } from '../scripts/lib/lottery_matrix.mjs';
import { filterTabooHooksByCategories } from '../scripts/lib/prompt_renderer.mjs';
import { extractReviewDigest } from '../scripts/qa/extract_review_digest.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('1. grammar_canon.json covers all 30 nodes (G01-G27 + M01-M03) with aligned formulas/bullets, valid quizzes, and zero banned terms', () => {
  const canon = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'grammar_canon.json'), 'utf8'));
  assert.equal(canon.nodes.length, 30);
  const ids = new Set(canon.nodes.map(n => n.id));
  for (let i = 1; i <= 27; i++) assert.ok(ids.has(`G${String(i).padStart(2, '0')}`));
  for (let i = 1; i <= 3; i++) assert.ok(ids.has(`M${String(i).padStart(2, '0')}`));

  for (const n of canon.nodes) {
    assert.ok(n.linguistics_term_en && n.linguistics_term_en.length >= 5, `${n.id} missing linguistics_term_en`);
    assert.equal(n.formulas.length, n.coreBullets.length, `${n.id} formulas vs coreBullets mismatch`);
    assert.ok(n.quiz && n.quiz.opts.includes(n.quiz.ans), `${n.id} quiz.ans not in opts`);
    assert.ok(!JSON.stringify(n).includes('夥伴'), `${n.id} contains banned term 夥伴`);
  }
});

test('2. linguistic_gate HARD_FAIL catches drop-in a/an, double function word, unbalanced HTML, identical wrong/right, prompt leak, and banned 夥伴', () => {
  const bad = {
    title: 'Test',
    date: '2027-01-02',
    grammar: [{
      code: 'G01',
      core: '避免把過去敘事的規則外洩給夥伴看。',
      wrongRightPairs: [
        { wrong: 'She went home.', right: 'She went home.', blindspot: 'same' }
      ],
      extraExamples: [
        { scene: '日常', en: 'We went <mark>to to the park.', zh: '未閉合標籤且重複 to' }
      ]
    }],
    appendix: {
      grammar: [
        { q: 'She booked a _____ hotel near the station.', options: ['urban', 'nice'], answer: 'urban', explain: 'a urban -> an urban' }
      ],
      vocabCloze: [
        { sentence: 'He had _____ _____ left.', answer: 'nothing', hint: '殘留底線' }
      ]
    }
  };
  const rep = runLinguisticGate(bad, { type: 'rw' });
  const rules = new Set(rep.hardFails.map(x => x.rule));
  assert.equal(rep.ok, false);
  assert.ok(rules.has('PROMPT_META_LEAK'), `Expected PROMPT_META_LEAK in ${[...rules]}`);
  assert.ok(rules.has('BANNED_TERM_HUOBAN'), `Expected BANNED_TERM_HUOBAN in ${[...rules]}`);
  assert.ok(rules.has('IDENTICAL_WRONG_RIGHT'), `Expected IDENTICAL_WRONG_RIGHT in ${[...rules]}`);
  assert.ok(rules.has('UNBALANCED_HTML'), `Expected UNBALANCED_HTML in ${[...rules]}`);
  assert.ok(rules.has('DOUBLE_FUNC_WORD'), `Expected DOUBLE_FUNC_WORD in ${[...rules]}`);
  assert.ok(rules.has('DROPIN_ARTICLE_A_AN'), `Expected DROPIN_ARTICLE_A_AN in ${[...rules]}`);
  assert.ok(rules.has('DROPIN_LEFTOVER_BLANK_IN_ANSWER'), `Expected DROPIN_LEFTOVER_BLANK_IN_ANSWER in ${[...rules]}`);
});

test('3. linguistic_gate WARN isolates per-speaker dialect sandbox and catches 2027-01-01 dedup & duration mismatch without blocking HARD_FAIL', () => {
  // Different speakers using UK vs US should NOT trigger SPELLING_MIX
  const crossDialectSpk = {
    title: 'Speaking',
    scripts: [
      { title: 'US Dialogue', accent: 'en-US', lines: [{ speaker: 'Amy', en: 'We finalized the color scheme in the center.', zh: '確定配色。', toneNote: '重音在 **FINALIZED**' }] },
      { title: 'UK Dialogue', accent: 'en-GB', lines: [{ speaker: 'Ben', en: 'We organised the colour palette in the centre.', zh: '整理配色。', toneNote: '重音在 **ORGANISED**' }] }
    ],
    patternLab: [{ name: 'Buffer', formula: 'To be fair, S + V', drills: [{ en: '<mark>To be fair</mark>, it helps.', zh: '公平來說有幫助。' }] }],
    speakingUpgrades: [{ plain: 'Actually', better: '<mark>To be fair</mark>, it helps.' }],
    adaptationCards: [{ title: '60 秒獨白實戰', steps: ['Step 1: I agree.', 'Step 2: It helps.', 'Step 3: Here is a short 25-word answer that cannot possibly take sixty full seconds to deliver aloud.'] }]
  };
  const rep = runLinguisticGate(crossDialectSpk, { type: 'speaking' });
  assert.equal(rep.hardFails.length, 0, `Should not hard fail: ${JSON.stringify(rep.hardFails)}`);
  const warnRules = new Set(rep.warnings.map(w => w.rule));
  assert.ok(!warnRules.has('SPELLING_MIX'), 'Separate US/UK speaker buckets must not falsely trigger SPELLING_MIX');
  assert.ok(warnRules.has('DUP_UPGRADE_PATTERN'), 'Should warn when speakingUpgrades duplicates patternLab');
  assert.ok(warnRules.has('DURATION_WORD_MISMATCH'), 'Should warn when 60s card has < 80 words');

  // Same bucket mixing UK + US SHOULD trigger SPELLING_MIX
  const mixedSame = {
    title: 'RW',
    reading: [{ id: 'R1', paragraphs: [{ zh: '譯', sentences: [{ chunks: ['The centre changed its color yesterday.'] }] }] }]
  };
  const repMix = runLinguisticGate(mixedSame, { type: 'rw' });
  assert.ok(repMix.warnings.some(w => w.rule === 'SPELLING_MIX'));
});

test('4. build_handout_skeleton.mjs deterministically pre-assembles RW + Speaking skeletons from real pack and grammar_canon.json', () => {
  const samplePackPath = path.join(ROOT, 'data', 'packs', '2026-12-24.json');
  const packData = JSON.parse(fs.readFileSync(samplePackPath, 'utf8'));
  const rw = buildRwSkeleton(packData, { date: '2026-12-24' });
  const speaking = buildSpeakingSkeleton(packData, { date: '2026-12-24' });
  assert.ok(rw.grammar.length >= 1, 'RW skeleton must hydrate grammar nodes from grammar_canon.json');
  assert.equal(rw.grammar[0].formulas.length, rw.grammar[0].coreBullets.length);
  assert.equal('reviewWordsBanner' in rw, false, 'Deprecated reviewWordsBanner must not be emitted');
  const vocabCnt = rw.vocab.reduce((a, g) => a + g.words.length, 0);
  assert.ok(vocabCnt >= 1 && rw.reading.length >= 1 && speaking.scripts.length >= 1);
  assert.ok(typeof speaking.dailyRoute === 'string' && speaking.dailyRoute.length > 0);
});

test('5. extract_blind_exam strips answers/explanations and compareBlindAnswers flags mismatches', () => {
  const rw = {
    date: '2027-01-02',
    appendix: {
      grammar: [{ q: 'We avoided _____ late.', options: ['arrive', 'arriving'], answer: 'arriving', explain: 'avoid + V-ing' }],
      vocabCloze: [{ sentence: 'The bus _____ rose.', answer: 'fare', hint: '車資' }]
    }
  };
  const { blind, answerKey } = extractBlindExam(rw);
  assert.equal(blind.questions.length, 2);
  assert.equal('answer' in blind.questions[0], false);
  assert.equal('explain' in blind.questions[0], false);

  const cmp = compareBlindAnswers(answerKey, { 'APP.G1': 'arriving', 'APP.VC1': 'fee' });
  assert.equal(cmp.matched, 1);
  assert.equal(cmp.discrepancyCount, 1);
  assert.equal(cmp.diffs[0].qid, 'APP.VC1');
});

test('6. Scaling guards: 21d sliding AVOID_WORDS caps at <=100 and category-filtered taboo hooks prune unrelated categories', () => {
  const hooks = [
    { date: '2027-01-01', mod: 'R1', category: 'travel_transport', label: 'Recent Flight' },
    { date: '2027-01-01', mod: 'R2', category: 'culinary_food', label: 'Ramen Shop' },
    { date: '2027-01-01', mod: 'L1', category: 'culinary_food', label: 'Coffee Bar' }
  ];
  const filtered = filterTabooHooksByCategories(hooks, ['travel_transport'], { maxRecentCross: 0 });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].label, 'Recent Flight');

  const avoid = collectSlidingAvoidWords('2027-01-02', 21, 100);
  assert.ok(Array.isArray(avoid) && avoid.length <= 100);
});

test('7. SKILL.md is slimmed < 22 KB and extract_review_digest handles pack JSON + synDropIn', () => {
  const skillBytes = fs.statSync(path.join(ROOT, 'tools', 'handout', 'SKILL.md')).size;
  assert.ok(skillBytes < 22 * 1024, `SKILL.md too large: ${skillBytes} bytes`);

  const digest = extractReviewDigest({
    _backupFormat: 'dt_english_os_v6',
    words: [{ word: 'fare', pos: 'n.', zh: '車資', syn: 'ticket price, charge', example: 'The <mark>fare</mark> went up.' }]
  });
  assert.equal(digest.meta.kind, 'pack');
  assert.equal(digest.vocab[0].synDropIn, 'The [ticket price] went up.');
});
