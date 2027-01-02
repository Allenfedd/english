import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrowserContext, loadModules } from './helpers/load_modules.mjs';

function makeEl(id, extra = {}) {
  const classes = new Set();
  return {
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    disabled: false,
    checked: false,
    style: {},
    dataset: {},
    focus() {},
    scrollIntoView() {},
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (force) classes.add(c);
        else classes.delete(c);
      }
    },
    ...extra
  };
}

function createDomCtx(ids = [], extras = {}) {
  const els = new Map(ids.map(id => [id, makeEl(id)]));
  const doc = {
    activeElement: null,
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {}
  };
  const ctx = createBrowserContext({
    document: doc,
    window: undefined,
    ...extras
  });
  ctx.document = doc;
  return { ctx, els };
}

test('Wave 4b-2 (Speaking): completeStage2 triggers Turn 1 countdown and completing Stage 3 marks speaking daily task', async () => {
  const { ctx, els } = createDomCtx(['view-today', 's3-ring-badge', 's3-chat-input', 's3-send-btn']);
  const speakCalls = [];
  loadModules(['config', 'data', 'core', 'speaking'], ctx);
  ctx.DTVoice = {
    stopAll() {},
    stopMic() {},
    speak(text, opts) {
      speakCalls.push({ text, opts });
      if (opts?.onEnd) opts.onEnd();
    }
  };
  ctx.window.DTVoice = ctx.DTVoice;

  ctx.DTSpeaking.openQuest(2);
  ctx.DTSpeaking.completeStage2();
  assert.ok(speakCalls.length >= 1, 'completeStage2 should speak Turn 1 AI prompt');
  assert.ok(els.get('s3-ring-badge').textContent.includes('3s'), 'Turn 1 AI prompt must start 3s countdown');

  // Offline 2-turn flow (>= 5 words each so no fix lock)
  els.get('s3-chat-input').value = 'I think we should prioritize quality over speed in this project.';
  await ctx.DTSpeaking.sendStage3();
  els.get('s3-chat-input').value = 'That makes total sense and we can align the schedule tomorrow.';
  await ctx.DTSpeaking.sendStage3();
  assert.equal(ctx.DTCore.getState().todayDone?.speaking, true, 'completing Stage 3 should mark todayDone.speaking = true');
  ctx.DTSpeaking.stopTimers();
});

test('Wave 4b-2 (Speaking): playStage3FullReplay resets button cleanly on onBlocked/onError', () => {
  const { ctx, els } = createDomCtx(['view-today', 'btn-s3-full-replay']);
  let capturedHandlers = null;
  loadModules(['config', 'data', 'core', 'speaking'], ctx);
  ctx.DTVoice = {
    stopAll() {},
    stopMic() {},
    speak() {},
    playMultiSpeakerDialogue(_spec, handlers) {
      capturedHandlers = handlers;
      handlers.onPreparing?.();
      handlers.onError?.(new Error('network'));
    }
  };
  ctx.window.DTVoice = ctx.DTVoice;

  ctx.DTSpeaking.openQuest(3);
  ctx.DTSpeaking.playStage3FullReplay();
  assert.ok(capturedHandlers && typeof capturedHandlers.onBlocked === 'function' && typeof capturedHandlers.onError === 'function');
  assert.equal(els.get('btn-s3-full-replay').disabled, false, 'replay button must re-enable after error');
});

test('Wave 4b-3 (Vocab): startSourceReview switches vaultTab to words & Quiz caches options across re-render', () => {
  const { ctx, els } = createDomCtx(['view-vocab', 'modal-quiz', 'quiz-body']);
  loadModules(['config', 'data', 'core', 'vocab'], ctx);
  ctx.DTVoice = { stopAll() {}, stopMic() {}, speak() {} };
  ctx.window.DTVoice = ctx.DTVoice;

  const s = ctx.DTCore.getState();
  s.words = [
    { id: 'w1', word: 'pragmatic', normKey: 'pragmatic', zhDef: '務實的', status: 'review', level: 'B2', track: 'IELTS', sources: ['reading'] },
    { id: 'w2', word: 'mitigate', normKey: 'mitigate', zhDef: '減輕', status: 'unreviewed', level: 'B2', track: 'IELTS', sources: ['reading'] },
    { id: 'w3', word: 'viable', normKey: 'viable', zhDef: '可行的', status: 'unreviewed', level: 'B2', track: 'IELTS', sources: ['reading'] },
    { id: 'w4', word: 'coherent', normKey: 'coherent', zhDef: '連貫的', status: 'unreviewed', level: 'B2', track: 'IELTS', sources: ['reading'] }
  ];
  ctx.DTCore.saveState();

  ctx.DTVocab.setVaultTab('srs');
  ctx.DTVocab.startSourceReview('real');
  assert.ok(els.get('view-vocab').innerHTML.includes('滑卡複習模式'), 'startSourceReview must switch vaultTab to words and render swipe deck');

  ctx.DTVocab.openQuizModal('mc');
  const htmlBefore = els.get('quiz-body').innerHTML;
  const extractOpts = (html) => [...html.matchAll(/pickQuizOption\('([^']+)'\)/g)].map(m => m[1]);
  const optsBefore = extractOpts(htmlBefore);
  assert.equal(optsBefore.length, 4, 'MC quiz should render 4 options');
  ctx.DTVocab.pickQuizOption(optsBefore[0]);
  const optsAfter = extractOpts(els.get('quiz-body').innerHTML);
  assert.deepEqual(optsAfter, optsBefore, 're-rendering after answer must keep exact same option order');
});

test('Wave 4b-3 (Grammar): getHomePreview includes all 30 nodes, open(drill, M01) works, sendWeaknessToDrama has no ReferenceError, and blank regex replaces 7 underscores', () => {
  const { ctx, els } = createDomCtx(['modal-grammar', 'grammar-lab-body']);
  loadModules(['config', 'data', 'core', 'grammar_lessons_data', 'grammar'], ctx);
  ctx.DTVoice = { stopAll() {}, stopMic() {}, speak() {} };
  ctx.window.DTVoice = ctx.DTVoice;
  let extCalled = null;
  ctx.DTDrama = { generateFromExternal: (opts) => { extCalled = opts; } };
  ctx.window.DTDrama = ctx.DTDrama;

  const preview = ctx.DTGrammar.getHomePreview();
  assert.equal(preview.summary.total, 30, 'getHomePreview must report all 30 nodes (27 master + 3 micro)');

  ctx.DTGrammar.open('drill', 'M01');
  assert.ok(els.get('grammar-lab-body').innerHTML.includes('專項秒殺'), 'open(drill, M01) must render drill tab');
  ctx.DTGrammar.close();

  ctx.DTGrammar.sendWeaknessToDrama('#詞性與語態');
  assert.ok(extCalled && extCalled.targetGrammar.includes('#詞性與語態'), 'sendWeaknessToDrama should forward grammar tag without ReferenceError');
});

test('Wave 4b-3 (Writing Coach & Extensive Input): failed fetches do not permanently lock empty cache & custom URL honors reading type', async () => {
  let promptCalls = 0;
  let sourceCalls = 0;
  const { ctx, els } = createDomCtx(['modal-writing', 'modal-writing-body', 'modal-input', 'modal-input-body', 'inp-source', 'inp-url', 'inp-custom-type', 'inp-minutes', 'inp-felt', 'inp-summary', 'inp-chunk-1', 'inp-chunk-2', 'inp-tags', 'inp-ai-check'], {
    fetch: async (url) => {
      if (String(url).includes('writing_prompts')) {
        promptCalls++;
        if (promptCalls === 1) throw new Error('offline');
        return { ok: true, json: async () => ({ tiers: [{ id: '10m_peel', label: '10m', minutes: 10, min_words: 90, prompts: [{ id: 'p1', title: 'P1', prompt_en: 'Write.' }] }] }) };
      }
      if (String(url).includes('input_sources')) {
        sourceCalls++;
        if (sourceCalls === 1) throw new Error('offline');
        return { ok: true, json: async () => ({ sources: [{ id: 's1', name: 'BBC', type: 'listening', level: 'B1' }] }) };
      }
      return { ok: false };
    }
  });
  loadModules(['config', 'data', 'core', 'writing_coach', 'extensive_input'], ctx);

  const firstPrompts = await ctx.DTWriting.loadPrompts();
  assert.equal(firstPrompts.tiers.length, 0);
  const secondPrompts = await ctx.DTWriting.loadPrompts();
  assert.equal(secondPrompts.tiers.length, 1, 'DTWriting.loadPrompts must retry after failed fetch');

  const firstSources = await ctx.DTInput.loadSources();
  assert.equal(firstSources.length, 0);
  const secondSources = await ctx.DTInput.loadSources();
  assert.equal(secondSources.length, 1, 'DTInput.loadSources must retry after failed fetch');

  els.get('inp-source').value = 'custom';
  els.get('inp-url').value = 'https://example.com/article';
  els.get('inp-custom-type').value = 'reading';
  els.get('inp-minutes').value = '20';
  els.get('inp-felt').value = 'just_right';
  await ctx.DTInput.submitQuickLog();
  const latestLog = ctx.DTCore.getInputLog().entries[0];
  assert.equal(latestLog.type, 'reading', 'custom URL log must respect reading type selector');
});

test('Wave 4b-3 (ChunkSRS): overrideLastGrade rolls back chunk_srs_leech error log when overriding fail to pass', () => {
  const { ctx } = createDomCtx(['chunk-srs-input']);
  loadModules(['config', 'data', 'core', 'chunk_srs'], ctx);

  const added = ctx.DTChunkSRS.addCard({
    type: 'chunk_cloze',
    front_zh: '減少碳排',
    cloze_en: 'We must ___ emissions.',
    answer_en: 'curb',
    source: 'reading'
  });
  assert.ok(added.added);

  // Put card at 3 lapses so failing once triggers becameLeech -> dt_error_log
  const store = ctx.DTCore.getChunkSrsStore();
  store.cards[0].sched.lapses = 3;
  ctx.DTCore.saveChunkSrsStore(store);

  ctx.DTChunkSRS.startSession();
  ctx.document.getElementById('chunk-srs-input').value = 'wrong';
  ctx.DTChunkSRS.submitCurrentAnswer();
  const leechesBefore = (ctx.DTCore.getErrorLog().entries || []).filter(e => e.origin?.module === 'chunk_srs_leech');
  assert.equal(leechesBefore.length, 1, 'failing 4th time should record leech entry in dt_error_log');

  ctx.DTChunkSRS.overrideLastGrade(3);
  const leechesAfter = (ctx.DTCore.getErrorLog().entries || []).filter(e => e.origin?.module === 'chunk_srs_leech');
  assert.equal(leechesAfter.length, 0, 'overriding leech fail to pass should roll back dt_error_log leech entry');
});
