import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  validateReading,
  validateWords,
  deriveReadingBlob
} from '../scripts/validate_and_pack.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeFillerSentences(targetWords, p = 'p1') {
  const words = [];
  for (let i = 0; i < targetWords; i++) words.push(`word${i}`);
  // Split into 2 chunks per sentence of 20 words
  const sentences = [];
  for (let i = 0; i < words.length; i += 20) {
    const slice = words.slice(i, i + 20);
    const half = Math.max(1, Math.floor(slice.length / 2));
    sentences.push({
      p,
      chunks: [slice.slice(0, half).join(' '), slice.slice(half).join(' ') + '.'],
      core_idx: [0],
      lit_zh: '前半 / 後半',
      nat_zh: null,
      g: ['G11']
    });
  }
  return sentences;
}

function makeValidReading(level = 'B1', wordCount = 280) {
  const sentences = makeFillerSentences(wordCount);
  const origSent = sentences[0].chunks.join(' ');
  return {
    _angle_card: { tension: 'Budget vs service quality', tone: 'Analytical' },
    title: 'Transit Pricing Reform',
    track: 'DAILY',
    level,
    grammar_ids: ['G11'],
    sentences,
    summary_zh: '探討通勤票價改革的取捨。',
    highlights: [
      { expr: 'fare cap', lemma: 'fare cap', pos: 'n.', zh: '票價上限', collocation: 'set a fare cap', casual_alt: 'price limit', why_used_zh: '常見交通政策用語', roles: ['blocker', 'glossary'] }
    ],
    read_to_speak_prompt_zh: '你贊成尖峰時段加價嗎？',
    read_to_speak_starter: 'Honestly, I think [你的立場] because [具體原因].',
    read_to_speak_models: {
      casual: { en: 'I support a fare cap. It helps daily riders save money.', moves: ['立場', '原因'] },
      exam: { en: 'Although peak pricing sounds harsh, setting a fare cap protects commuters.', used_collocations: ['set a fare cap'], moves: ['讓步', '觀點'] }
    },
    questions: [
      { q_id: 'Q1', type: 'MC', question: 'What is discussed?', options: ['A', 'B', 'C', 'D'], answerIndex: 0, evidence_p_id: 'p1', evidence_sentence_idx: 0, evidence_quote: 'word0', logic_explanation_zh: '首句即點明主旨。' }
    ],
    xray_sentences: [
      {
        p_id: 'p1',
        sentence_idx: 0,
        grammar_tag: '#轉折與對比',
        formula: 'Because of + N, S + V',
        core_trunk_en: 'word0',
        core_trunk_zh: '主幹',
        sentence_evolution: {
          basic_version: 'Commuters pay more every morning.',
          mid_version: 'Because of peak demand, commuters pay more each morning.',
          upgrade_steps_zh: ['① 加入介係詞片語交代原因', '② 精煉動詞與名詞搭配'],
          word_order_restore_zh: '英文把原因置於句首，中文順譯即可。'
        },
        why_used_zh: '展現因果邏輯。',
        anti_literal_tip_zh: '別把 because of 後面放完整子句。'
      }
    ]
  };
}

test('R10: rejects short reading (215 words for B1) and accepts 280 words', () => {
  const shortR = makeValidReading('B1', 215);
  const errs1 = [];
  const warns1 = [];
  validateReading(shortR, 0, errs1, warns1);
  assert.ok(errs1.some(e => e.includes('R10')), `Expected R10 error, got: ${errs1}`);

  const okR = makeValidReading('B1', 280);
  const errs2 = [];
  const warns2 = [];
  validateReading(okR, 0, errs2, warns2);
  assert.equal(errs2.length, 0, `Expected 0 errors, got: ${errs2}`);
});

test('R1: rejects missing or duplicate mid_version in sentence_evolution', () => {
  const r1 = makeValidReading('B1', 280);
  delete r1.xray_sentences[0].sentence_evolution.mid_version;
  const errs1 = [];
  validateReading(r1, 0, errs1, []);
  assert.ok(errs1.some(e => e.includes('mid_version is required')));

  const r2 = makeValidReading('B1', 280);
  r2.xray_sentences[0].sentence_evolution.mid_version = r2.xray_sentences[0].sentence_evolution.basic_version;
  const errs2 = [];
  validateReading(r2, 0, errs2, []);
  assert.ok(errs2.some(e => e.includes('must differ from basic_version')));
});

test('R5: rejects ellipsis in starter and unmatched used_collocations', () => {
  const r = makeValidReading('B1', 280);
  r.read_to_speak_starter = 'I think ... because ...';
  r.read_to_speak_models.exam.used_collocations = ['nonexistent phrase'];
  const errs = [];
  validateReading(r, 0, errs, []);
  assert.ok(errs.some(e => e.includes("must not contain '...'")));
  assert.ok(errs.some(e => e.includes('does not match any highlight')));
});

test('R7: validates register three-way enum and confusables structure', () => {
  const words = [
    { word: 'fare', register: '中性', synonyms: 'a, b, c', confusables: [{ word: 'toll', diff_zh: '', wrong_en: 'x', right_en: 'y' }] },
    { word: 'flaw', register: '通用', synonyms: 'defect', confusables: [{ word: 'fault', diff_zh: '差異', wrong_en: 'bad', right_en: 'good' }] }
  ];
  const errs = [];
  const warns = [];
  validateWords(words, errs, warns);
  assert.ok(errs.some(e => e.includes('R7 register')));
  assert.ok(errs.some(e => e.includes('missing diff_zh')));
  assert.ok(warns.some(w => w.includes('synonyms 超過 2 個')));
});

test('Legacy packs in data/packs/ remain valid JSON and 2026-12-24 has patched 6 words', () => {
  const packDir = path.join(ROOT, 'data', 'packs');
  const files = fs.readdirSync(packDir).filter(f => f.endsWith('.json'));
  assert.ok(files.length >= 1);
  for (const f of files) {
    const obj = JSON.parse(fs.readFileSync(path.join(packDir, f), 'utf8'));
    assert.equal(obj._backupFormat, 'dt_english_os_v6', `${f} format mismatch`);
  }
  const p24 = JSON.parse(fs.readFileSync(path.join(packDir, '2026-12-24.json'), 'utf8'));
  const byKey = new Map(p24.words.map(w => [w.word.toLowerCase(), w]));
  for (const k of ['commuter', 'timetable', 'fare', 'flaw', 'workload', 'scope creep']) {
    assert.equal(byKey.get(k)?.register, '通用', `${k} should have register=通用`);
  }
  assert.ok(Array.isArray(byKey.get('fare')?.confusables) && byKey.get('fare').confusables.length >= 1);
});

test('handout unified linguistic_gate (common, rw, multi-script speaking, Edge TTS CJK, weekend blockers) and offline bundle pass', async () => {
  const { runLinguisticGate } = await import('../scripts/qa/linguistic_gate.mjs');
  const { bundleHandoutHtml } = await import('../scripts/bundle_handout_offline.mjs');

  const rwTpl = fs.readFileSync(path.join(ROOT, 'tools', 'handout', 'rw_template.html'), 'utf8');
  const spkTpl = fs.readFileSync(path.join(ROOT, 'tools', 'handout', 'speaking_template.html'), 'utf8');

  const rwPayload = {
    title: '英語實戰｜讀寫教練講義',
    date: '2026-12-25',
    grammar: [{
      code: 'G11', name: '介係詞 vs 連接詞', tier: '★必學', level: 'Lv.2',
      formula: 'Despite + NP / Although + S + V',
      extraExamples: [
        { scene: '日常', en: '<mark>Despite the rain</mark>, we walked home.', zh: '儘管下雨我們還是走回家。' },
        { scene: '職場', en: '<mark>Although costs rose</mark>, margins stayed steady.', zh: '儘管成本上升利潤仍穩。' },
        { scene: '學術', en: '<mark>Despite limited data</mark>, the trend is clear.', zh: '儘管資料有限趨勢仍清楚。' }
      ],
      wrongRightPairs: [
        { wrong: 'Despite it rained, we went out.', right: 'Although it rained, we went out.', blindspot: '後接子句用 although' },
        { wrong: 'Because of it was late, we left.', right: 'Because it was late, we left.', blindspot: 'because of 只能接名詞' }
      ]
    }],
    vocab: [{
      track: 'TOEIC｜職場商務核心',
      words: [{
        word: 'fare', tier: '★必學', meta: 'n. · B1 · 通用', sourceTag: '📖 精讀 1',
        zh: '車資', family: 'bus fare / airfare', upgradeFrom: 'ticket money',
        confusables: [{ word: 'fee', diff_zh: 'fare 指交通車資', wrong_en: 'bus fee', right_en: 'bus fare' }],
        ex: 'The <mark>fare</mark> rose last month.', exZh: '車資上個月漲了。'
      }]
    }],
    reading: [{
      id: 'R1', title: 'Transit Reform', meta: ['B2'],
      paragraphs: [{ p_id: 'p1', zh: '段落中譯', sentences: [{ chunks: ['The fare rose.'], core_idx: [0] }] }],
      xray: [{
        sentence: 'Despite rising fares, ridership stayed steady.',
        steps: ['Step 1｜基礎句：Fares rose, but ridership stayed steady.', 'Step 2｜進階句：<mark>Although fares rose</mark>, ridership stayed steady.', 'Step 3｜高階完整版：<mark>Despite rising fares</mark>, ridership stayed steady.'],
        stepNotes: ['基礎對比', '改用讓步子句', '濃縮為介係詞片語'],
        examples: [
          { tag: '原文仿寫', en: '<mark>Despite higher rent</mark>, the shop stayed open.', zh: '儘管租金變高店仍開著。' }
        ]
      }],
      recallDrills: [{ prompt_zh: '儘管車資上漲，載客量仍穩定。', scaffold_en: '___ rising fares, ridership ___.', answer_en: 'Despite rising fares, ridership stayed steady.', key_chunks: ['Despite rising fares', 'stayed steady'] }],
      writingTask: { mission: '1-2句', b1: 'Fares rose, but people still ride.', c1: 'Despite rising fares, commuters still rely on transit.', upgradeTip: '用 Despite 濃縮' },
      prompt: { question: 'Should transit be free?', starter: 'Honestly, I think [立場].', dailySample: 'Free buses sound nice, but taxes would go up.', examSample: 'While zero-fare transit <mark>eases household costs</mark>, reliability matters more.' }
    }],
    appendix: {
      grammar: [{ q: '___ the rain, we left.', options: ['Despite', 'Although'], answer: 'Despite', explain: '後接名詞' }],
      vocabCloze: [{ sentence: 'The bus _____ rose.', answer: 'fare', hint: '車資' }],
      reading: [{ title: 'Transit Reform', items: [{ q: 'What stayed steady?', options: ['A', 'B'], answer: 'A', evidence: 'ridership stayed steady', explain: '原文直述' }] }]
    }
  };

  const rwRes = runLinguisticGate(rwPayload, { type: 'rw' });
  assert.equal(rwRes.hardFails.length, 0, `RW gate failed: ${JSON.stringify(rwRes.hardFails)}`);

  // Edge TTS CJK guard catches Chinese inside English-only field
  const badRw = JSON.parse(JSON.stringify(rwPayload));
  badRw.vocab[0].words[0].ex = 'The <mark>fare</mark> (車資) rose.';
  const badRwRes = runLinguisticGate(badRw, { type: 'rw' });
  assert.ok(badRwRes.hardFails.some(e => e.rule === 'EDGE_TTS_CJK_IN_EN'), `Expected EDGE_TTS_CJK_IN_EN, got ${JSON.stringify(badRwRes.hardFails)}`);

  const spkPayload = {
    title: '英語實戰｜口說教練講義',
    date: '2026-12-25',
    dailyRoute: 'PART 01 跟讀微短劇 3 遍 → PART 02 熟練骨架 1 組 → 附錄 3 秒中翻英暖身。',
    topWeapons: [
      { label: '萬用骨架', content: '<mark>To be fair</mark>, it takes time.', tip: '緩衝語氣' },
      { label: '避坑替換', content: '<mark>pay the fare</mark>', tip: '別說 fee' },
      { label: '手感連音', content: '<mark>got a sec</mark>', tip: '快速切入' }
    ],
    patternLab: [1, 2, 3].map(i => ({
      name: `Pattern ${i}`, formula: 'To be fair, S + V',
      drills: [
        { scene: '日常', en: '<mark>To be fair</mark>, the train was packed.', zh: '說真的車很擠。' },
        { scene: '職場', en: '<mark>To be fair</mark>, the deadline was tight.', zh: '說真的期限很緊。' },
        { scene: '考試', en: '<mark>To be fair</mark>, costs have risen.', zh: '說真的成本上升了。' }
      ]
    })),
    scripts: [
      { title: 'Drama', lines: [{ role: 'A', speaker: 'Mia', en: 'Got a sec?', zh: '有空嗎？', phonetic: '/gɑt ə sɛk/', tutorPoint: '連音' }] },
      { title: 'IELTS Sec4 Monologue', isMonologue: true, lines: [{ en: 'First, let us examine transit.', zh: '首先檢視交通。', tutorPoint: '轉折訊號', signpost: 'First' }] }
    ],
    speakingUpgrades: [1, 2, 3, 4, 5].map(i => ({ plain: `plain ${i}`, better: `<mark>better ${i}</mark>` })),
    adaptationCards: [1, 2].map(i => ({
      title: `Card ${i}`, mustUse: ['a', 'b', 'c'],
      steps: ['Step 1：I agree.', 'Step 2：<mark>To be fair</mark>, it helps.', 'Step 3：<mark>Ultimately</mark>, it scales.'],
      stepNotes: ['立場', '補理由', '高分收尾'], upgradeSteps: ['① 先給立場', '② 補例子']
    })),
    pronunciationLab: { rules: [1, 2, 3].map(i => ({ name: `Rule ${i}`, explanation: '弱讀連音說明', example: 'Got <mark>a</mark> sec?' })) },
    accentRadar: [1, 2, 3].map(i => ({ expression: `item ${i}`, accents: [{ code: 'US', label: '美式', note: '捲舌' }, { code: 'UK', label: '英式', note: '非捲舌' }] })),
    appendix: {
      quickDrills: [1, 2, 3, 4, 5].map(i => ({ zh: `題${i}`, en: `<mark>Answer ${i}</mark>` })),
      shadowingChecklist: ['1', '2', '3', '4'],
      qaBank: [1, 2, 3, 4].map(i => ({ question: `Q${i}?`, dailySample: 'I think so.', examSample: 'While <mark>costs vary</mark>, reliability wins.' }))
    }
  };

  const spkRes = runLinguisticGate(spkPayload, { type: 'speaking' });
  assert.equal(spkRes.hardFails.length, 0, `Speaking gate failed: ${JSON.stringify(spkRes.hardFails)}`);

  assert.ok(rwTpl.includes('id="edgeBtn"') && rwTpl.includes('lang="en"') && rwTpl.includes('recall-box'));
  assert.ok(spkTpl.includes('id="btn-edge"') && spkTpl.includes('toggleEdgeMode') && spkTpl.includes('signpost-pill'));
  assert.ok(rwTpl.includes('hasSightChunks') && rwTpl.includes('micro-xray-wrap') && rwTpl.includes('blocker-panel') && !rwTpl.includes('signpost-card'));
  assert.ok(spkTpl.includes('highlightBlockers') && spkTpl.includes('toggleSpkBlockers') && spkTpl.includes('trap-alert-box'));

  // Weekend negative tests: blockerGloss duplicates PART 02 vocab & microXray duplicates heavy xray
  const wkRw = JSON.parse(JSON.stringify(rwPayload));
  wkRw.isWeekend = true;
  wkRw.reading[0].blockerGloss = [{ p: 'p1', word: 'fare', pos: 'n.', cefr: 'B1', zh: '車資', why: 'dup' }];
  wkRw.reading[0].microXray = [{ p_id: 'p1', tag: 'dup', sentence: wkRw.reading[0].xray[0].sentence, trunk: '<b>x</b>', tutorNote: 'y', zh: 'z' }];
  const wkBad = runLinguisticGate(wkRw, { type: 'rw', isWeekend: true });
  assert.ok(wkBad.hardFails.some(e => e.rule === 'BLOCKER_DUP_VOCAB'), 'Expected BLOCKER_DUP_VOCAB');
  assert.ok(wkBad.hardFails.some(e => e.rule === 'MICRO_XRAY_DUP_HEAVY'), 'Expected MICRO_XRAY_DUP_HEAVY');

  // Offline HTML bundler smoke test
  const tmpJson = path.join('/tmp', 'test_bundle_rw.json');
  fs.writeFileSync(tmpJson, JSON.stringify(rwPayload), 'utf8');
  const bundled = bundleHandoutHtml(tmpJson);
  fs.unlinkSync(tmpJson);
  assert.ok(bundled.includes('window.HandoutShell') && !bundled.includes('__JSON_DATA__') && bundled.includes('Transit Reform'));
});

test('6. handout template scripts pass syntax check and HandoutShell.highlightBlockers preserves HTML tags', async () => {
  const { createRequire } = await import('node:module');
  const require = createRequire(import.meta.url);
  const shell = require(path.join(ROOT, 'tools', 'handout', 'handout_shell.js'));

  execFileSync('node', ['--check', path.join(ROOT, 'tools', 'handout', 'handout_shell.js')], { encoding: 'utf8' });

  const extractJs = html => {
    const blocks = [];
    const re = /<script(?![^>]*type=["']application\/json["'])(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi;
    let m;
    while ((m = re.exec(html)) !== null) blocks.push(m[1]);
    return blocks;
  };
  const rwHtml = fs.readFileSync(path.join(ROOT, 'tools/handout/rw_template.html'), 'utf8');
  const spHtml = fs.readFileSync(path.join(ROOT, 'tools/handout/speaking_template.html'), 'utf8');
  for (const [name, html] of [['rw', rwHtml], ['sp', spHtml]]) {
    const blocks = extractJs(html);
    assert.ok(blocks.length >= 1, `${name} template should contain executable script`);
    const tmp = path.join('/tmp', `handout_check_${name}.js`);
    fs.writeFileSync(tmp, blocks.join('\n;\n'), 'utf8');
    execFileSync('node', ['--check', tmp], { encoding: 'utf8' });
    fs.unlinkSync(tmp);
  }

  const input = 'The <mark data-word="derailed">plan</mark> was derailed by a blunt note.';
  const output = shell.highlightBlockers(input, [
    { word: 'derailed', zh: '使脫軌', cefr: 'C1' },
    { word: 'blunt', zh: '直率的', cefr: 'B2' }
  ]);
  assert.ok(output.includes('<mark data-word="derailed">plan</mark>'), `Existing tag/attr corrupted: ${output}`);
  assert.ok(output.includes('<mark class="bg-hl" title="使脫軌（C1）">derailed</mark>'), `Missing blocker mark for derailed: ${output}`);
  assert.ok(output.includes('<mark class="bg-hl" title="直率的（B2）">blunt</mark>'), `Missing blocker mark for blunt: ${output}`);
});

