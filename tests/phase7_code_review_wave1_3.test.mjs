import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import {
  validateListening,
  validateLongListening,
  validateReviewHitsAndErrors,
  r4ContentOverlapRatio,
  checkWordDedupShrinkage
} from '../scripts/validate_and_pack.mjs';
import {
  getAudioDramaLevelsForUnit,
  assignReviewWordsByRegister,
  buildPromptMarkdown,
  buildWeekendPromptMarkdown
} from '../scripts/generator_lottery.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

function createBrowserEnvWithDom() {
  const store = new Map();
  const elements = new Map();
  const getEl = (id) => {
    if (!elements.has(id)) {
      elements.set(id, {
        id,
        innerHTML: '',
        textContent: '',
        value: '',
        style: {},
        dataset: {},
        classList: {
          _set: new Set(),
          add(c) { this._set.add(c); },
          remove(c) { this._set.delete(c); },
          contains(c) { return this._set.has(c); }
        },
        focus() {},
        scrollIntoView() {}
      });
    }
    return elements.get(id);
  };

  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
    clear: () => { store.clear(); },
    key: (i) => Array.from(store.keys())[i] ?? null,
    get length() { return store.size; }
  };

  let fetchHandler = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ candidates: [{ content: { parts: [{ text: '{}' }] } }] })
  });

  const documentObj = {
    getElementById: (id) => getEl(id),
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => ({ tagName: tag, style: {}, classList: { add() {}, remove() {} }, appendChild() {} }),
    body: { appendChild() {}, removeChild() {} },
    addEventListener: () => {},
    removeEventListener: () => {}
  };

  const windowObj = {
    localStorage,
    document: documentObj,
    navigator: { clipboard: { writeText: async () => {} } },
    addEventListener: () => {},
    removeEventListener: () => {},
    scrollTo: () => {},
    fetch: (...args) => fetchHandler(...args),
    location: { reload: () => {} }
  };
  windowObj.window = windowObj;
  windowObj.self = windowObj;

  const ctx = vm.createContext({
    window: windowObj,
    localStorage,
    document: documentObj,
    navigator: windowObj.navigator,
    fetch: (...args) => fetchHandler(...args),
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
    URL,
    Blob,
    AbortController,
    setTimeout: (...args) => { const t = setTimeout(...args); return typeof t?.unref === 'function' ? t.unref() : t; },
    clearTimeout,
    setInterval: (...args) => { const t = setInterval(...args); return typeof t?.unref === 'function' ? t.unref() : t; },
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
    'js/drama.js',
    'js/grammar.js',
    'js/speaking.js',
    'js/extensive_input.js',
    'js/writing_coach.js'
  ];
  for (const rel of scripts) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  windowObj.DTCore.loadState();

  return {
    window: windowObj,
    localStorage,
    getEl,
    setFetchHandler: (fn) => { fetchHandler = fn; }
  };
}

test('Wave 1 (core.js): incrementSpoken/recordWPM/avgWpm, SRS_INTERVALS vault review, G25-G27/M01-M03, callGeminiJSON temperature', async () => {
  const { window, setFetchHandler } = createBrowserEnvWithDom();
  const C = window.DTCore;

  // 1. incrementSpoken & recordWPM do not throw ReferenceError on undefined item, and getWeeklyReportStats computes numeric avgWpm
  assert.doesNotThrow(() => C.incrementSpoken(3));
  assert.doesNotThrow(() => C.recordWPM(150));
  assert.doesNotThrow(() => C.recordWPM(170));
  const stats = C.getWeeklyReportStats();
  assert.equal(stats.avgWpm, 160);

  // 2. Grammar Vault accepts G27 and M03 (isValidGrammarId) and reviewGrammarVaultItem / reviewIdiomVaultItem use SRS_INTERVALS
  const gRes = C.addGrammarVaultItem({
    grammar_node_id: 'G27',
    formula: 'S, parenthetical remark, V',
    original_sentence: 'The proposal, in practical terms, saves three hours.',
    source: 'reading'
  });
  assert.equal(gRes.item.grammar_node_id, 'G27');

  const mRes = C.addGrammarVaultItem({
    grammar_node_id: 'M03',
    formula: 'Dash appositive — clarifying detail — main clause',
    original_sentence: 'One factor — peak fare capping — shifted demand.',
    source: 'reading'
  });
  assert.equal(mRes.item.grammar_node_id, 'M03');

  const reviewedG = C.reviewGrammarVaultItem(gRes.item.id, true);
  assert.ok(reviewedG, 'reviewGrammarVaultItem should return updated item');
  assert.equal(reviewedG.srsBox, 1);
  assert.ok(typeof reviewedG.nextReview === 'string' && reviewedG.nextReview.length === 10);

  const iRes = C.addIdiomVaultItem({
    phrase: 'call it a day',
    meaning_zh: '今天就先到這裡收工',
    original_sentence: "Let's call it a day and review the deck tomorrow.",
    source: 'listening'
  });
  const reviewedI = C.reviewIdiomVaultItem(iRes.item.id, true);
  assert.ok(reviewedI, 'reviewIdiomVaultItem should return updated item');
  assert.equal(reviewedI.srsBox, 1);

  // 3. callGeminiJSON forwards opts.temperature into generationConfig.temperature
  let capturedBody = null;
  C.saveApiKey('test-dummy-key');
  setFetchHandler(async (_url, init) => {
    capturedBody = JSON.parse(init.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{"status":"ok"}' }] } }]
      })
    };
  });
  const apiOut = await C.callGeminiJSON('Return ok JSON', { temperature: 0.25, maxOutputTokens: 128 });
  assert.equal(apiOut.status, 'ok');
  assert.equal(capturedBody.generationConfig.temperature, 0.25);
});

test('Wave 1 & 3 (writing_coach.js): 40m_essay render fix, paragraph_notes, boundGrammar check, band clamp, calibration taskType', async () => {
  const { window, getEl, setFetchHandler } = createBrowserEnvWithDom();
  const C = window.DTCore;
  const W = window.DTWriting;
  C.saveApiKey('test-dummy-key');

  const promptsJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/writing_prompts.json'), 'utf8'));
  setFetchHandler(async () => ({ ok: true, status: 200, json: async () => promptsJson }));
  await W.loadPrompts();

  // 1. Selecting 40m_essay and rendering must not throw ReferenceError: currentTierId is not defined
  assert.doesNotThrow(() => W.selectTier('40m_essay'));
  assert.ok(getEl('modal-writing-body').innerHTML.includes('40m_essay'));

  // 2. Submitting an essay with boundGrammarId = 'G27' saves & renders paragraph_notes, clamps band range <= 0.5, and records G27 output
  W.selectTier('10m_peel');
  W.setBoundGrammar('G27');
  const draft = 'Public transit subsidies, in practical terms, reduce peak congestion across growing cities. Commuters often hesitate to switch modes because daily ticket costs add up quickly. When municipal authorities cap weekly fares, suburban drivers leave their cars at park-and-ride stations and board regional trains instead.';
  W.setDraft(draft);

  setFetchHandler(async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              overall_band_range: [6.0, 7.5],
              bands: {
                tr_ta: { band: 6.5, evidence: 'Public transit subsidies, in practical terms, reduce peak congestion', fix_zh: '立場明確且緊扣通勤補貼主題，母語考官會期待再補一個具體減碳或時間數據支撐，可補入 quantifiable ridership gains。' },
                cc: { band: 6.5, evidence: 'When municipal authorities cap weekly fares, suburban drivers leave', fix_zh: '因果推進自然順暢，但句間轉折稍偏單線，母語寫作會用 This price certainty in turn... 串起前句痛點與後句行為改變。' },
                lr: { band: 7.0, evidence: 'municipal authorities cap weekly fares', fix_zh: '搭配詞 cap weekly fares 相當道地，避開了 control ticket money 的中式直譯，若把 add up quickly 換成 erode household budgets 更精準。' },
                gra: { band: 6.5, evidence: 'Public transit subsidies, in practical terms, reduce peak congestion', fix_zh: '成功運用雙逗號插入語控制語氣節奏，句型穩定無碎句，下一句可再搭配分詞構句壓縮附屬資訊。' }
              },
              paragraph_notes: [
                { p_idx: 0, notes_zh: ['首句直接立論並嵌入插入語，結尾可補一句長期財政可行性的讓步句讓論證更立體。'] }
              ],
              bound_grammar_check: {
                node_id: 'G27',
                applied: true,
                comment_zh: '首句以 in practical terms 雙逗號插入主詞與動詞之間，語氣停頓自然道地！'
              },
              top_fixes: [
                {
                  wrong_en: 'daily ticket costs add up quickly',
                  correct_en: 'cumulative daily fares strain household budgets',
                  why_zh: '口語片語 add up quickly 放在政策論說段略顯隨興，正式議論文宜改用名詞化財政負擔表達。',
                  grammar_id: 'G21',
                  kind: 'grammar'
                }
              ],
              upgraded_paragraph: {
                p_idx: 0,
                target_band_note: '升級至 Band 7.5 學術政策語域',
                upgraded_en: 'Public transit subsidies, in practical terms, curb peak-hour gridlock across expanding metropolitan corridors.',
                diff_summary_zh: '將口語動詞升級為精準政策動詞 curb 與 gridlock。'
              },
              upgraded_chunks: [
                { chunk: 'curb peak-hour gridlock', zh: '抑制尖峰時段交通癱瘓' }
              ]
            })
          }]
        }
      }]
    })
  }));

  await W.submitEssay();
  const html = getEl('modal-writing-body').innerHTML;
  assert.ok(html.includes('Band 6.5 – 7'), `Expected clamped <=0.5 band range in HTML, got: ${html.slice(0, 300)}`);
  assert.ok(html.includes('1v1 家教逐段眉批'), 'Expected paragraph_notes section to render');
  assert.ok(html.includes('指定文法節點已成功輸出內化') && html.includes('[G27]'), 'Expected bound_grammar_check card to render');
  assert.ok(html.includes('第 1 段') && html.includes('升級至 Band 7.5 學術政策語域'), 'Expected paragraph index and target_band_note');

  const g27State = C.getGrammarNodeState('G27');
  assert.ok(g27State && g27State.outputCount >= 1, 'Expected G27 outputCount to increment when bound_grammar_check.applied is true');

  // 3. runCalibration passes resolved taskType into prompt
  const seenPrompts = [];
  setFetchHandler(async (url, init) => {
    if (String(url).includes('calibration/essays.json')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          maxAllowedDeviation: 0.5,
          essays: [
            { id: 'cal_t1', tier: '20m_practical', prompt_id: 'prac_ielts_t1_01', prompt: 'Describe the recycling process diagram.', expected_band: 6.5, essay: 'The diagram illustrates how recycled glass bottles are sorted, crushed, melted, and molded into new containers.' }
          ]
        })
      };
    }
    const body = JSON.parse(init.body);
    seenPrompts.push(body.contents?.[0]?.parts?.[0]?.text || '');
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                overall_band_range: [6.0, 6.5],
                bands: {
                  tr_ta: { band: 6.5, evidence: 'recycled glass bottles are sorted', fix_zh: 'ok' },
                  cc: { band: 6.5, evidence: 'recycled glass bottles are sorted', fix_zh: 'ok' },
                  lr: { band: 6.5, evidence: 'recycled glass bottles are sorted', fix_zh: 'ok' },
                  gra: { band: 6.5, evidence: 'recycled glass bottles are sorted', fix_zh: 'ok' }
                },
                top_fixes: []
              })
            }]
          }
        }]
      })
    };
  });
  await W.runCalibration();
  assert.equal(seenPrompts.length, 1);
  assert.ok(seenPrompts[0].includes('Task 1') || seenPrompts[0].includes('Task Achievement'), 'Expected runCalibration to forward task1_process taskType rubric');
});

test('Wave 1 & 2 (listening.js, drama.js, reading.js): A2+ MC questions normalization, Stage 3 shadowCheckSentence(this), drama fixes, X-Ray imitation UI', async () => {
  const { window, getEl } = createBrowserEnvWithDom();
  const C = window.DTCore;

  // 1. Listening A2+ pack with raw `questions` and legacy `tip_zh` normalizes to MC questions & `note_zh`, and Stage 3 passes `this`
  const a2Pack = {
    title: ' Cafe Shift Swap ',
    track: 'IELTS',
    level: 'A2+',
    accent: 'en-GB',
    scenario_desc_zh: '咖啡店排班調換',
    speakers: { A: { name: 'Liam', gender: 'male' }, B: { name: ' Chloe ', gender: 'female' } },
    segments: [
      { seg_id: 's1', speaker: 'A', en: 'Could you cover my Friday morning shift?', zh: '妳可以幫我代週五早班嗎？', key_chunk: 'cover my shift' },
      { seg_id: 's2', speaker: 'B', en: 'Sure, as long as you take my Sunday closing.', zh: '可以啊，只要你接我週日打烊班。', key_chunk: 'take my closing' }
    ],
    questions: [
      { q_id: 'Q1', question: 'What does Liam ask Chloe to do?', options: ['Cover Friday morning', 'Close on Sunday', 'Order coffee beans', 'Call the manager'], answerIndex: 0, evidence_seg_id: 's1', explain_zh: 'Liam 直接詢問能否代週五早班。' }
    ],
    xray_highlights: [
      { seg_id: 's1', type: 'signpost', exact_quote: 'Could you cover', tip_zh: '禮貌請求同事代班的道地起手式。' }
    ]
  };
  const listenRecId = C.pushRecentHistory('listening', a2Pack);
  await window.DTListening.loadRecent(listenRecId);
  window.DTListening.startStage2Playback();
  const stage2Html = getEl('view-listening').innerHTML;
  assert.ok(stage2Html.includes('Cover Friday morning'), 'Expected A2+ normalized questions[] to render MC options in Stage 2');

  window.DTListening.setAns(0, 0);
  window.DTListening.submitStage2();
  window.DTListening.toggleAllSegs();
  window.DTListening.toggleSegInsight('s1');
  const stage3Html = getEl('view-listening').innerHTML;
  assert.ok(stage3Html.includes('DTCore.shadowCheckSentence(this,'), 'Expected Stage 3 shadowing button to pass `this` as first argument');
  assert.ok(stage3Html.includes('禮貌請求同事代班的道地起手式'), 'Expected legacy tip_zh to normalize into note_zh and render');

  // 2. Drama static contract checks: togglePausePlayback() in mediaSession & no .slice(0, 2) target-word truncation
  const dramaSrc = fs.readFileSync(path.join(ROOT, 'js/drama.js'), 'utf8');
  assert.ok(!dramaSrc.includes('togglePause();'), 'js/drama.js must not call undefined togglePause()');
  assert.ok(dramaSrc.includes('togglePausePlayback();'), 'js/drama.js mediaSession handlers should call togglePausePlayback()');
  assert.ok(!dramaSrc.includes('pickTargetWords(selectedLevel).slice(0, 2)'), 'js/drama.js must not hard-truncate target words with .slice(0, 2)');

  // 3. Reading Stage 3 X-Ray card reconnects interactive sentence imitation UI (xray-imit-input-0 & submitXrayImitation)
  const sampleArticle = {
    title: ' Fare Cap Experiment ',
    track: 'DAILY',
    level: 'B1',
    sentences: [
      { p: 'p1', chunks: ['Because of peak fare caps,', 'daily commuters save money.'], core_idx: [1], lit_zh: '因為票價上限 / 通勤族省錢', nat_zh: '受惠於尖峰票價上限，通勤族省下了開銷。', g: ['G11'] }
    ],
    questions: [
      { q_id: 'Q1', type: 'MC', question: 'Who saves money?', options: ['Commuters', 'Tourists', 'Pilots', 'Farmers'], answerIndex: 0, evidence_p_id: 'p1', evidence_sentence_idx: 0, evidence_quote: 'daily commuters save money', logic_explanation_zh: '首句直接指出通勤族省錢。' }
    ],
    xray_sentences: [
      {
        p_id: 'p1',
        sentence_idx: 0,
        grammar_tag: '#轉折與對比',
        formula: 'Because of + N, S + V',
        core_trunk_en: 'daily commuters save money',
        core_trunk_zh: '通勤族省錢',
        sentence_evolution: {
          basic_version: 'Commuters save money.',
          mid_version: 'With fare caps, daily commuters save money.',
          upgrade_steps_zh: ['① 先補上政策條件', '② 換成精準介係詞片語 Because of']
        },
        portable_examples: [
          { scene: '職場', en: 'Because of tighter deadlines, our team automated testing.', zh: '因為時程變緊，團隊導入自動化測試。' }
        ],
        why_used_zh: '把原因前置凸顯政策效果。',
        anti_literal_tip_zh: '直譯常誤寫成 Because of fare caps happen，切記 because of 後只能接名詞片語。'
      }
    ]
  };
  const readRecId = C.pushRecentHistory('reading', sampleArticle);
  await window.DTReading.loadRecent(readRecId);
  window.DTReading.setStage(3);
  window.DTReading.selectXray(0);
  const readStage3Html = getEl('view-reading').innerHTML;
  assert.ok(readStage3Html.includes('xray-imit-input-0'), 'Expected X-Ray dissection card to render #xray-imit-input-0 textarea');
  assert.ok(readStage3Html.includes('DTReading.submitXrayImitation(0)'), 'Expected X-Ray dissection card to wire DTReading.submitXrayImitation(0)');
});

test('Wave 2 (validate_and_pack.mjs & SKILL.md): listening schema checks, R4 content overlap guard, word dedup shrinkage, SKILL.md EN_ONLY_KEYS & speaking gate', () => {
  // 1. validateListening catches array speakers & missing note_zh (tip_zh misuse)
  const badListen = {
    title: 'Office Printer Issue',
    track: 'TOEIC',
    level: 'B1',
    accent: 'en-US',
    grammar_ids: ['G04'],
    speakers: ['Mark', ' Nina'],
    segments: Array.from({ length: 6 }, (_, i) => ({
      seg_id: `s${i + 1}`,
      speaker: i % 2 === 0 ? 'A' : 'B',
      en: `Segment number ${i + 1} discusses fixing the office printer tray before noon today.`,
      zh: `第 ${i + 1} 段討論中午前修好印表機紙匣。`
    })),
    toeic_questions: [
      { q_id: 'Q1', question: 'What is broken?', options: ['Printer', 'Desk', 'Lamp', 'Phone'], answerIndex: 0, evidence_seg_id: 's1', explain_zh: '提到印表機紙匣。' },
      { q_id: 'Q2', question: 'When fix it?', options: ['Before noon', 'Tonight', 'Friday', 'Next week'], answerIndex: 0, evidence_seg_id: 's2', explain_zh: '提到中午前。' },
      { q_id: 'Q3', question: 'Who speaks?', options: ['Colleagues', 'Pilots', 'Chefs', 'Doctors'], answerIndex: 0, evidence_seg_id: 's3', explain_zh: '辦公室同事對話。' }
    ],
    xray_highlights: [
      { seg_id: 's1', type: 'signpost', exact_quote: 'fixing the office printer', tip_zh: '誤用舊版 tip_zh' }
    ],
    real_life_uses: [{ phrase: 'fixing the office printer', zh: '修印表機' }]
  };
  const lErrs = [];
  const lWarns = [];
  validateListening(badListen, 0, lErrs, lWarns);
  assert.ok(lErrs.some(e => e.includes('must be an object keyed by A/B')), `Expected speakers object error, got: ${lErrs}`);
  assert.ok(lErrs.some(e => e.includes('note_zh required') && e.includes('tip_zh')), `Expected note_zh error hinting tip_zh, got: ${lErrs}`);
  assert.ok(lErrs.some(e => e.includes('real_life_uses[0]')), `Expected real_life_uses schema error, got: ${lErrs}`);

  // 2. validateLongListening accepts tip_zh when legacyPack=true (warning) and rejects when legacyPack=false
  const fillerText = Array.from({ length: 60 }, (_, i) => `token${i}`).join(' ');
  const baseLongListen = {
    title: 'Urban Freight Consolidation Briefing',
    examType: 'ielts_monologue',
    level: 'B2',
    est_minutes: 15,
    weekReviewWords: ['consolidate'],
    sets: [{
      setIndex: 1,
      contextLabel: 'Municipal briefing',
      speakers: [{ name: 'Dr. Patel', role: 'Planner', accent: 'en-GB' }],
      segments: Array.from({ length: 8 }, (_, i) => ({
        seg_id: `s${i + 1}`,
        speaker: 'Dr. Patel',
        text: `Segment ${i + 1} consolidates urban freight deliveries across micro hubs ${fillerText}.`,
        zh: '整合城市貨運微據點配送。'
      })),
      questions: Array.from({ length: 10 }, (_, qi) => ({
        id: `Q${qi + 1}`,
        type: 'blank',
        prompt: `Hub metric ${qi + 1}: ___`,
        answerText: 'micro hubs',
        acceptedVariants: ['micro-hubs'],
        strategy_card_id: 'S07',
        trap_type: 'paraphrase_switch',
        time_budget_sec: 30,
        explanationZh: '同義轉述微據點。'
      }))
    }],
    xray_highlights: [
      { seg_id: 's1', type: 'signpost', exact_quote: 'consolidates urban freight', tip_zh: '舊版週末欄位' }
    ]
  };
  const wkLegacyErrs = [];
  const wkLegacyWarns = [];
  validateLongListening(baseLongListen, 0, wkLegacyErrs, wkLegacyWarns, null, { legacyPack: true });
  assert.equal(wkLegacyErrs.filter(e => e.includes('xray_highlights')).length, 0);
  assert.ok(wkLegacyWarns.some(w => w.includes('legacy tip_zh accepted')));

  const wkNewErrs = [];
  validateLongListening(baseLongListen, 0, wkNewErrs, [], null, { legacyPack: false });
  assert.ok(wkNewErrs.some(e => e.includes('xray_highlights[0]: note_zh required')));

  // 3. R4 content-word overlap catches shallow pronoun swaps (> 0.55) while passing genuine new context
  const origErrSent = 'Although the software update fixed security bugs, it slowed down older laptops.';
  const shallowSwap = 'Although our software update fixed security bugs, they slowed down older laptops.';
  const genuineTransfer = 'Although the transit strike disrupted morning trains, commuters switched to shared bikes.';
  assert.ok(r4ContentOverlapRatio(origErrSent, shallowSwap) > 0.55);
  assert.ok(r4ContentOverlapRatio(origErrSent, genuineTransfer) <= 0.35);

  const r4Errs = [];
  validateReviewHitsAndErrors(
    {
      readings: [],
      listenings: [],
      dramas: [],
      grammar_drills: [
        { grammar_id: 'G11', items: [{ source: 'error_log', e_ref: 'E-1', wrong_en: shallowSwap }] }
      ]
    },
    { reviewWords: [], targetErrors: [{ e_id: 'E-1', grammar_id: 'G11', wrong_en: origErrSent }] },
    r4Errs,
    []
  );
  assert.ok(r4Errs.some(e => e.includes('content-word overlap')), `Expected shallow rewrite rejection, got: ${r4Errs}`);

  // 4. checkWordDedupShrinkage warns at < 8 and errors at < 5 (non-legacy)
  const tenWords = Array.from({ length: 10 }, (_, i) => ({ word: `vocab_${i}`, normKey: `vocab_${i}` }));
  const shrinkWarns = [];
  const shrinkErrs = [];
  checkWordDedupShrinkage(tenWords, ['vocab_0', 'vocab_1', 'vocab_2', 'vocab_3'], shrinkErrs, shrinkWarns, false);
  assert.equal(shrinkErrs.length, 0);
  assert.equal(shrinkWarns.length, 1);
  checkWordDedupShrinkage(tenWords, ['vocab_0', 'vocab_1', 'vocab_2', 'vocab_3', 'vocab_4', 'vocab_5'], shrinkErrs, shrinkWarns, false);
  assert.equal(shrinkErrs.length, 1);

  // 5. SKILL.md Python gate catches Chinese inside `trunk` and validates multi-line monologue signpost >= 2 & shadowingChecklist >= 4
  const skillMd = fs.readFileSync(path.join(ROOT, 'tools', 'handout_v2', 'SKILL.md'), 'utf8');
  const pyMatch = skillMd.match(/```\s*python\n([\s\S]*?)```/);
  assert.ok(pyMatch, 'Python gate code block not found in SKILL.md');
  const pyCheck = `
${pyMatch[1]}

purity_errs = run_common_gate("<!doctype html>__JSON_DATA__</html>", {"xray": [{"sentence": "Clean English sentence.", "trunk": "<b>主詞 saves money</b>"}]}, "<!doctype html>{}</html>")
assert any("trunk" in e for e in purity_errs), f"Expected Chinese leak in trunk to be caught, got: {purity_errs}"

spk_bad_checklist = {
  "scripts": [{
    "isMonologue": True,
    "lines": [
      {"speaker": "Host", "en": "First, let us unpack the new transit budget.", "zh": "首先來看預算。", "tutorPoint": "家教點評1", "signpost": "First, let us"},
      {"speaker": "Host", "en": "Ridership climbed twelve percent in suburban zones.", "zh": "郊區運量上升。", "tutorPoint": "家教點評2"},
      {"speaker": "Host", "en": "However, maintenance costs outpaced ticket revenue.", "zh": "然而維修成本超支。", "tutorPoint": "家教點評3", "signpost": "However,"}
    ]
  }],
  "appendix": {
    "shadowingChecklist": ["一", "二", "三"]
  }
}
spk_errs = run_speaking_gate(spk_bad_checklist, 1)
assert not any("signpost" in e for e in spk_errs), f"Expected 2 signposts across 3-line monologue to pass, got: {spk_errs}"
assert any("shadowingChecklist" in e for e in spk_errs), f"Expected <4 shadowingChecklist items to fail, got: {spk_errs}"
print("SKILL_GATE_WAVE2_OK")
`;
  const pyOut = execFileSync('python3', ['-c', pyCheck], { encoding: 'utf8' });
  assert.match(pyOut, /SKILL_GATE_WAVE2_OK/);
});

test('Wave 3 (core.js & generator_lottery.mjs): resolveGrammarIdFromTagOrText, dynamic L1/L2/D1 scaling, register-aware reviewWords, 1v1 Few-shots & weekend targetErrors', () => {
  const { window } = createBrowserEnvWithDom();
  const C = window.DTCore;

  // 1. Legacy tag & sample sentence normalization into G01-G27 / M01-M03 via recordErrorLogEntry
  assert.equal(C.resolveGrammarIdFromTagOrText('#假設與虛擬', 'If I knew earlier, I would have called.'), 'G19');
  assert.equal(C.resolveGrammarIdFromTagOrText('invalid_tag', 'We need to discuss about the new transit contract.'), 'M03');

  const logged = C.recordErrorLogEntry({
    grammar_id: '#分詞與精簡句',
    kind: 'grammar',
    wrong_en: 'Walking into the station, the train already left.',
    correct_en: 'Walking into the station, I saw the train had already left.',
    origin: { module: 'speaking', ref: 'stage3' }
  });
  assert.equal(logged.grammar_id, 'G18');

  // 2. Dynamic L1/L2/D1 level scaling activates B2/B2+/C1 across tiers and units
  assert.deepEqual(getAudioDramaLevelsForUnit(1, 0), { l1: 'B1', l2: 'B2', d1: 'B1' });
  assert.deepEqual(getAudioDramaLevelsForUnit(2, 1), { l1: 'B2', l2: 'B2+', d1: 'B2' });
  assert.deepEqual(getAudioDramaLevelsForUnit(3, 1), { l1: 'B2', l2: 'C1', d1: 'B2+' });

  // 3. Register-aware reviewWords routing sends '正式' to R2/L1 and '口語' to D1/L2
  const routed = assignReviewWordsByRegister(
    ['notwithstanding', 'flake out', 'benchmark', 'bail on', 'mitigate'],
    {
      notwithstanding: '正式',
      'flake out': '口語',
      benchmark: '通用',
      'bail on': '口語',
      mitigate: '正式'
    }
  );
  assert.ok(routed.R2.includes('notwithstanding') && routed.R2.includes('mitigate'), `Expected formal words in R2, got: ${JSON.stringify(routed)}`);
  assert.deepEqual(routed.D1, ['flake out']);
  assert.deepEqual(routed.L2, ['bail on']);

  // 4. Daily & Weekend prompts contain Narrative Tension, 1v1 Tutor Few-shot, real_life_uses, note_zh, and weekend W4 targetErrors
  const dailyMd = buildPromptMarkdown({
    date: '2026-12-27',
    blockedNormKeysSample: [],
    grammarTargetUnion: ['G10', 'G21', 'G18'],
    reviewWords: ['notwithstanding', 'flake out'],
    wordRegisters: { notwithstanding: '正式', 'flake out': '口語' },
    dueChunks: ['draw the line at'],
    targetErrors: [{ e_id: 'E-1', grammar_id: 'G19', kind: 'grammar', wrong_en: 'If we had more staff now, we finished on time.', correct_en: 'If we had more staff now, we would finish on time.' }],
    reading: [
      { slot: 'R1', track: 'DAILY', level: 'B2', topicAngle: 'Scope creep', narrativeConflict: 'Speed vs quality', brief: 'R1 brief', avoidTitles: [], targetGrammar: { id: 'G10', title: '主詞動詞一致' } },
      { slot: 'R2', track: 'IELTS', level: 'C1', topicAngle: 'Remote tax rules', narrativeConflict: 'Local vs global tax base', brief: 'R2 brief', avoidTitles: [], targetGrammar: { id: 'G21', title: '名詞化與資訊壓縮' } }
    ],
    listening: [
      { slot: 'L1', track: 'TOEIC', level: 'B2', topicAngle: 'Late delivery penalty', narrativeConflict: 'Waiving fee vs keeping vendor', brief: 'L1 brief', vibe: 'Crisp negotiation', accentPair: { label: 'US + GB', locales: ['en-US', 'en-GB'] }, speakers: ['Evan', 'Priya'], settingCity: 'London', persona: 'Buyer + Vendor', positiveIdiomCandidates: ['meet halfway'], rhythmPlan: ['open', 'push'], avoidTitles: [], targetGrammar: { id: 'G10', title: '主詞動詞一致' } },
      { slot: 'L2', track: 'CASUAL', level: 'B2+', topicAngle: 'Cutting feature scope', narrativeConflict: 'Launch date vs polish', brief: 'L2 brief', vibe: 'Candid sprint chat', accentPair: { label: 'AU + US', locales: ['en-AU', 'en-US'] }, speakers: ['Liam', 'Zoe'], settingCity: 'Sydney', persona: 'PM + Tech Lead', positiveIdiomCandidates: ['push back on'], rhythmPlan: ['open', 'pivot'], avoidTitles: [], targetGrammar: { id: 'G18', title: '分詞構句與精簡子句' } }
    ],
    drama: { slot: 'D1', track: 'DRAMA', level: 'B2', topicAngle: 'Pitch deck rewrite at midnight', narrativeConflict: 'Perfectionism vs sleep', brief: 'D1 brief', vibe: 'Late-night banter', settingCity: 'Toronto', accentPair: { label: 'CA + US', locales: ['en-US', 'en-US'] }, speakers: ['Noah', 'Maya'], persona: 'Startup cofounders', positiveIdiomCandidates: ['call it a night'], rhythmPlan: ['hook', 'snap'], avoidTitles: [], targetGrammar: { id: 'G10', title: '主詞動詞一致' } }
  });
  assert.ok(dailyMd.includes('Narrative Tension / Conflict Frame: Speed vs quality'));
  assert.ok(dailyMd.includes('1v1 TUTOR FEW-SHOT'));
  assert.ok(dailyMd.includes('real_life_uses'));
  assert.ok(dailyMd.includes('8 dialogue turns'));

  const wkMd = buildWeekendPromptMarkdown({
    date: '2026-12-27-weekend',
    weekReviewWords: ['consolidate', 'mitigate'],
    dueChunks: ['in practical terms'],
    targetErrors: [{ e_id: 'E-2', grammar_id: 'G21', kind: 'grammar', wrong_en: 'People spend more money so city builds trains.', correct_en: 'Rising commuter expenditure justifies rail expansion.' }],
    longReading: { slot: 'WR1', examType: 'ielts_long', level: 'C1', topicAngle: 'Micro-consolidation hubs', narrativeConflict: 'Curb space vs delivery speed', avoidTitles: [], targetGrammar: { id: 'G21', title: '名詞化與資訊壓縮' } },
    longListening: { slot: 'WL1', examType: 'ielts_monologue', level: 'B2', speakers: ['Dr. Rao'], accentPair: { label: 'GB', locales: ['en-GB'] }, settingCity: 'Manchester', persona: 'Transport lecturer', vibe: 'Measured academic', topicAngle: 'Nighttime freight trials', narrativeConflict: 'Noise limits vs daytime congestion', positiveIdiomCandidates: ['teething problems'], avoidTitles: [], targetGrammar: { id: 'G11', title: '讓步與對比連接詞' } }
  });
  assert.ok(wkMd.includes('W4 WEEKLY ERROR TRANSFER'));
  assert.ok(wkMd.includes('G21'));
  assert.ok(wkMd.includes('use `note_zh`, NOT `tip_zh`'));
  assert.ok(wkMd.includes('connected_speech'));
});
