import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrowserContext, loadModules } from './helpers/load_modules.mjs';

test('Wave 4a: getMultiSpeakerCacheKey includes voiceName and accent so rerollCasting busts cache', () => {
  const { ctx } = loadModules(['core', 'voice']);
  const specA = {
    speakers: [
      { alias: 'A', voiceName: 'Kore', accent: 'en-US' },
      { alias: 'B', voiceName: 'Puck', accent: 'en-GB' }
    ],
    turns: [
      { speaker: 'A', text: 'Hello there.' },
      { speaker: 'B', text: 'Good morning.' }
    ]
  };
  const specB = {
    ...specA,
    speakers: [
      { alias: 'A', voiceName: 'Fenrir', accent: 'en-AU' },
      { alias: 'B', voiceName: 'Leda', accent: 'en-CA' }
    ]
  };
  const keyA = ctx.DTVoice.getMultiSpeakerCacheKey(specA)?.key;
  const keyB = ctx.DTVoice.getMultiSpeakerCacheKey(specB)?.key;
  assert.ok(keyA && keyB, 'both specs must produce cache keys');
  assert.notEqual(keyA, keyB, 'different casting voices/accents must yield distinct cache keys');
});

test('Wave 4a: speakWebSpeech respects stopAll() even when keepQueue is false', async () => {
  const utterances = [];
  const ctx = createBrowserContext({
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text;
        this.volume = 1;
        this.rate = 1;
        this.pitch = 1;
      }
    },
    speechSynthesis: {
      speaking: false,
      pending: false,
      paused: false,
      cancel() {},
      pause() {},
      resume() {},
      getVoices: () => [],
      addEventListener() {},
      speak(u) { utterances.push(u); }
    }
  });
  loadModules(['core', 'voice'], ctx);

  let endFired = false;
  const sidBefore = ctx.DTVoice.getPlaySessionId();
  ctx.DTVoice.speak('First sentence. Second sentence.', {
    keepQueue: false,
    onEnd: () => { endFired = true; }
  });
  assert.ok(ctx.DTVoice.getPlaySessionId() > sidBefore, 'new speak increments session id');
  const spoken = utterances.filter(u => u.text);
  assert.equal(spoken.length, 1);

  ctx.DTVoice.stopAll();
  // Simulate late onend firing after stopAll()
  spoken[0].onend?.();
  assert.equal(endFired, false, 'stale onend after stopAll must NOT invoke onEnd');
});

test('Wave 4a: startGeminiMic stops audio tracks if cancelled while getUserMedia is pending', async () => {
  let trackStopped = false;
  let resolveStream;
  const pendingStream = new Promise(r => { resolveStream = r; });

  const ctx = createBrowserContext({
    navigator: {
      userAgent: 'node-test',
      mediaDevices: { getUserMedia: () => pendingStream }
    },
    MediaRecorder: class {
      static isTypeSupported() { return true; }
      constructor() { this.state = 'inactive'; }
      start() { this.state = 'recording'; }
      stop() { this.state = 'inactive'; }
    }
  });
  loadModules(['core', 'voice'], ctx);
  ctx.DTCore.saveApiKey('test-key');

  const p = ctx.DTVoice.startGeminiMic({ onStart: () => { throw new Error('must not start after cancel'); } });
  ctx.DTVoice.stopGeminiMic();
  resolveStream({ getTracks: () => [{ stop: () => { trackStopped = true; } }] });
  await p;

  assert.equal(trackStopped, true, 'resolved stream tracks must be stopped when cancelled mid-request');
});

test('Wave 4a: createTtsUpgradeController manages lifecycle and cancel cleanly', async () => {
  const { ctx } = loadModules(['core', 'voice']);
  let cancelled = false;
  const ctrl = ctx.DTVoice.createTtsUpgradeController({
    getSpec: () => ({
      speakers: [{ alias: 'A', voiceName: 'Kore' }, { alias: 'B', voiceName: 'Puck' }],
      turns: [{ speaker: 'A', text: 'Hi' }, { speaker: 'B', text: 'Hey' }]
    }),
    onCancel: () => { cancelled = true; }
  });
  assert.equal(ctrl.isUpgrading(), false);
  // Without API key, start resolves null immediately
  const res = await ctrl.start();
  assert.equal(res, null);
  assert.equal(ctrl.isUpgrading(), false);
  assert.equal(ctrl.cancel(), false);
  assert.equal(cancelled, false);
});

test('Wave 4a: DTExamLongShared.handleVocabAttribution creates populated ChunkSRS card (never blank)', () => {
  const { ctx } = loadModules(['core', 'chunk_srs', 'exam_long_shared']);
  const q = {
    id: 'Q1',
    prompt: 'What does the memo imply?',
    evidenceQuote: 'All travel claims must be submitted within two weeks.',
    paraphrase_pair: { text_quote: 'submitted within two weeks', option_phrase: 'filed promptly' },
    explanationZh: '「兩週內提交」對應選項的 promptly。',
    grammar_id: 'G05'
  };
  const res = ctx.DTExamLongShared.handleVocabAttribution(q);
  assert.equal(res.added, true);
  assert.ok(res.card.front_zh.includes('兩週內提交'), 'front_zh must be populated');
  assert.ok(res.card.cloze_en.length > 0, 'cloze_en must be populated');
  assert.equal(res.card.answer_en, 'filed promptly');
  assert.equal(res.card.grammar_id, 'G05');
});

test('Wave 4a: DTStrategy.recordDrillSession does not duplicate dt_error_log entries on attribution updates', () => {
  const { ctx } = loadModules(['core', 'strategy']);
  const base = {
    id: 'DRL-R-TEST1',
    cardId: 'T-P7-01',
    qType: 'reading_long',
    source: 'weekend_drill',
    totalQ: 2,
    correctQ: 0,
    budgetSec: 60,
    items: [
      { q_id: 'Q1', correct: false, sec: 40, trap_type: 'paraphrase', attribution: 'trap', question: 'Q1?', userAnswer: 'A', correctAnswer: 'B' },
      { q_id: 'Q2', correct: false, sec: 45, trap_type: 'scope', attribution: null, question: 'Q2?', userAnswer: 'C', correctAnswer: 'D' }
    ]
  };
  ctx.DTStrategy.recordDrillSession(base);
  const afterFirst = ctx.DTCore.getErrorLog().entries.filter(e => e.origin?.ref?.startsWith('T-P7-01:'));
  assert.equal(afterFirst.length, 1);
  assert.equal(afterFirst[0].miss_count, 1);

  // User now clicks attribution on Q2 — Q1 must NOT be re-logged!
  base.items[1].attribution = 'misread';
  ctx.DTStrategy.recordDrillSession(base);
  const afterSecond = ctx.DTCore.getErrorLog().entries.filter(e => e.origin?.ref?.startsWith('T-P7-01:'));
  const q1Entry = afterSecond.find(e => e.origin?.ref === 'T-P7-01:Q1');
  const q2Entry = afterSecond.find(e => e.origin?.ref === 'T-P7-01:Q2');
  assert.equal(q1Entry.miss_count, 1, 'Q1 miss_count must stay 1 on repeated session updates');
  assert.equal(q2Entry.miss_count, 1, 'newly attributed Q2 must be recorded once');
});
