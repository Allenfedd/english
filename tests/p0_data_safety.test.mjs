import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadAllModules, loadModules, createBrowserContext } from './helpers/load_modules.mjs';
import { checkWordDedupShrinkage } from '../scripts/validate_and_pack.mjs';

test('P0-1/P0-2 Static guard: all DT*.method and C()/V()/D().method calls exist on exports & no invalid LHS assignment', () => {
  const { ctx } = loadAllModules();
  const jsFiles = [];
  const walk = (dir, prefix) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, ent.name);
      const rel = `${prefix}/${ent.name}`;
      if (ent.isDirectory()) walk(abs, rel);
      else if (ent.name.endsWith('.js')) jsFiles.push({ rel, abs });
    }
  };
  walk(path.join(ROOT, 'js'), 'js');
  const appFiles = [{ rel: 'index.html', abs: path.join(ROOT, 'index.html') }, ...jsFiles];

  const missing = [];
  const invalidLhs = [];
  const aliasMap = { C: 'DTCore', V: 'DTVoice', D: 'DTData' };
  for (const { rel, abs } of appFiles) {
    const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
      if (/\)\s*=(?!=)/.test(line) && !/=>/.test(line.slice(Math.max(0, line.search(/\)\s*=(?!=)/) - 20), line.search(/\)\s*=(?!=)/) + 6))) {
        if (/[A-Za-z_$][\w$]*\([^)]*\)\s*=(?!=)/.test(line)) {
          invalidLhs.push(`${rel}:${idx + 1} -> ${trimmed.slice(0, 90)}`);
        }
      }
      const re = /\b(DT[A-Z][A-Za-z]+)\??\.([A-Za-z_$][\w$]*)/g;
      let m;
      while ((m = re.exec(line)) !== null) {
        const [, g, prop] = m;
        if (g === 'DTApp' || g === 'DTGrammarLessons') continue;
        if (ctx[g] && !(prop in ctx[g]) && !['prototype', 'call', 'apply', 'bind', 'toString'].includes(prop)) {
          missing.push(`${rel}:${idx + 1} -> ${g}.${prop}`);
        }
      }
      const are = /\b([CVD])\(\)\??\.([A-Za-z_$][\w$]*)/g;
      while ((m = are.exec(line)) !== null) {
        const g = aliasMap[m[1]];
        if (ctx[g] && !(m[2] in ctx[g])) {
          missing.push(`${rel}:${idx + 1} -> ${m[1]}().${m[2]} (${g}.${m[2]})`);
        }
      }
    });
  }
  assert.deepEqual(invalidLhs, [], `Invalid LHS assignments found:\n${invalidLhs.join('\n')}`);
  assert.deepEqual(missing, [], `Missing cross-module DT* references:\n${missing.join('\n')}`);
});

test('P0-3: collectCoachPicks saves word picks without ReferenceError on state', () => {
  const { ctx } = loadModules(['data', 'config', 'shared_matrix', 'core']);
  ctx.DTCore.loadState();
  const html = ctx.DTCore.renderCoachPicksBox([
    { target_vault: 'word', expr: 'recalibrate', zh: '重新校準', collocation: 'recalibrate expectations', level: 'B2', track: 'IELTS' }
  ], { boxId: 'test_pick_box', sourceLabel: '精讀' });
  assert.ok(html.includes('test_pick_box'));
  ctx.DTCore.toggleCoachPick('test_pick_box', 0);
  assert.doesNotThrow(() => ctx.DTCore.collectCoachPicks('test_pick_box'));
  const words = ctx.DTCore.getState().words;
  assert.ok(words.some(w => w.word === 'recalibrate'), 'word pick should be added to state.words');
});

test('P0-4: renderGrammarNodeBadges and openGrammarQuickDrawer handle M01-M03 micro-trap nodes without TypeError', () => {
  const { ctx } = loadModules(['data', 'config', 'shared_matrix', 'core']);
  ctx.DTCore.loadState();
  const html = ctx.DTCore.renderGrammarNodeBadges(['G01', 'M01', 'M03']);
  assert.ok(html.includes('M01') && html.includes('M03'));
  assert.doesNotThrow(() => ctx.DTCore.openGrammarQuickDrawer('M01'));
});

test('P0-5: DTVocab.generateTripletDialogue calls callGeminiJSON with string prompt (not object)', async () => {
  const { ctx } = loadAllModules();
  ctx.DTCore.loadState();
  ctx.DTCore.saveApiKey('test-key');
  ctx.DTCore.addWordsWithDedup([{ word: 'mitigate', zhDef: '減輕', source: 'reading' }], 1, { source: 'reading' });
  let capturedFirstArg = null;
  ctx.DTCore.callGeminiJSON = async (promptText) => {
    capturedFirstArg = promptText;
    return {
      scene_zh: '咖啡店測試',
      lines: [{ speaker: 'A', en: 'Hi', zh: '嗨' }, { speaker: 'B', en: 'Hello', zh: '哈囉' }],
      tip_zh: '測試'
    };
  };
  await ctx.DTVocab.generateTripletDialogue();
  assert.equal(typeof capturedFirstArg, 'string', 'callGeminiJSON must receive string promptText as 1st arg');
});

test('P0-6: weekendState tracks 5th step "writing" and writing_coach marks it done on submit', async () => {
  const { ctx } = loadModules(['data', 'config', 'shared_matrix', 'core', 'chunk_srs', 'writing_coach']);
  ctx.DTCore.loadState();
  const wk0 = ctx.DTCore.getWeekendState();
  assert.equal('writing' in wk0.steps, true, 'weekendState.steps must include writing');
  ctx.DTCore.markWeekendStep('writing', true);
  assert.equal(ctx.DTCore.getWeekendState().steps.writing, true, 'markWeekendStep(writing, true) must persist');
});

test('P0-7: pruneArchivedWords/Fixes prune mastered items and cleanupLegacyAndCache clears dt_word_cache', () => {
  const { ctx } = loadModules(['data', 'config', 'shared_matrix', 'core']);
  ctx.DTCore.loadState();
  const s = ctx.DTCore.getState();
  s.words.push({ id: 'w_m1', type: 'word', word: 'obsolete_demo', normKey: 'obsolete_demo', status: 'mastered' });
  s.words.push({ id: 'f_m1', type: 'sentence_fix', original: 'bad', natural: 'good', status: 'mastered' });
  ctx.DTCore.setWordCacheItem({ word: 'ephemeral', zh: '短暫的' });
  assert.ok(ctx.DTCore.getWordCacheItem('ephemeral'));

  const res = ctx.DTCore.cleanupLegacyAndCache();
  assert.ok(res.clearedLookup >= 1, 'cleanupLegacyAndCache must clear dt_word_cache');
  assert.equal(ctx.DTCore.getWordCacheItem('ephemeral'), null);

  const prunedW = ctx.DTCore.pruneArchivedWords();
  const prunedF = ctx.DTCore.pruneArchivedFixes();
  assert.ok(prunedW >= 1, 'pruneArchivedWords must prune mastered words');
  assert.ok(prunedF >= 1, 'pruneArchivedFixes must prune mastered fixes');
});

test('P0-8: pushRecentHistory deduplicates IDB-backed reading entries by title and never wipes on empty title', () => {
  const { ctx } = loadModules(['data', 'config', 'shared_matrix', 'core']);
  ctx.DTCore.loadState();
  const id1 = ctx.DTCore.pushRecentHistory('reading', { title: 'Article One', level: 'B2' });
  const id2 = ctx.DTCore.pushRecentHistory('reading', { title: 'Article Two', level: 'B2' });
  const id1Dup = ctx.DTCore.pushRecentHistory('reading', { title: 'Article One', level: 'B2' });
  assert.equal(id1Dup, id1, 'duplicate reading title should reuse existing recId instead of duplicating');
  assert.equal(ctx.DTCore.getRecentHistory('reading').length, 2);

  ctx.DTCore.pushRecentHistory('reading', { title: '', level: 'B2' });
  assert.equal(ctx.DTCore.getRecentHistory('reading').length, 3, 'empty title must NOT wipe existing IDB-backed entries');
  assert.ok(ctx.DTCore.getRecentHistory('reading').some(x => x.id === id2));
});

test('P0-9: Reading & Listening loadRecent preserve examLongRecId after loadArticle/loadPack', async () => {
  const { ctx } = loadAllModules();
  ctx.DTCore.loadState();
  ctx.DTCore.saveApiKey('test-key');
  try {
    const rdId = ctx.DTCore.pushRecentHistory('reading', {
      _examLong: true, title: 'Long Read Cache', level: 'B2', examType: 'ielts_long',
      passages: [{ label: 'P1', paragraphs: ['Hello world sentence.'] }],
      questions: [{ id: 'Q1', type: 'mcq', prompt: 'Q?', options: ['A', 'B', 'C'], answerIndex: 0 }]
    });
    await ctx.DTReading.loadRecent(rdId);
    let savedPatchKey = null;
    const origPatch = ctx.DTCore.saveIdbHistoryPatch;
    ctx.DTCore.saveIdbHistoryPatch = async (kind, id, updater) => {
      savedPatchKey = `${kind}:${id}`;
      return origPatch(kind, id, updater);
    };
    ctx.DTCore.callGeminiJSON = async () => ({ zh: '翻譯', grammar: 'G01', tip: '重點' });
    await ctx.DTReading.explainExamLongSentence('Hello world sentence.');
    assert.equal(savedPatchKey, `reading:${rdId}`, 'Reading ExamLong sentence explanation must persist to IDB with recId');

    const lsId = ctx.DTCore.pushRecentHistory('listening', {
      _examLong: true, title: 'Long Listen Cache', level: 'B2', examType: 'ielts_long',
      sets: [{ setIndex: 1, contextLabel: 'S1', speakers: [{ name: 'A', role: 'Host', accent: 'en-US' }], segments: [{ seg_id: 's1', speaker: 'A', text: 'Listen line here.', zh: '聽力句' }], questions: [{ id: 'Q1', type: 'mcq', prompt: 'Q?', options: ['A', 'B', 'C'], answerIndex: 0 }] }]
    });
    await ctx.DTListening.loadRecent(lsId);
    await ctx.DTListening.explainExamLongSentence('Listen line here.', '聽力句');
    assert.equal(savedPatchKey, `listening:${lsId}`, 'Listening ExamLong sentence explanation must persist to IDB with recId');
  } finally {
    ctx.DTReading.backToLanding();
    ctx.DTListening.backToSetup();
  }
});

test('P0-10: rw_template.html esc() escapes HTML & checkWordDedupShrinkage allows 3-5 unique focal words', () => {
  const rwHtml = fs.readFileSync(path.join(ROOT, 'tools/handout/rw_template.html'), 'utf8');
  assert.ok(!/const\s+esc\s*=\s*s\s*=>\s*String\(s\s*\?\?\s*''\)\s*;/.test(rwHtml), 'rw_template.html esc() must perform real HTML escaping');

  const errs = [];
  const warns = [];
  const fourFocalWords = [1, 2, 3, 4].map(i => ({ word: `focal_${i}` }));
  checkWordDedupShrinkage(fourFocalWords, [], errs, warns, { legacyPack: false });
  assert.deepEqual(errs, [], '3-5 unique focal words with 0 dropped duplicates must NOT hard-error');
});

test('P0-11: loadState preserves profile when words array is legitimately empty', () => {
  const { ctx } = loadModules(['data', 'config', 'shared_matrix', 'core']);
  ctx.DTCore.loadState();
  const s = ctx.DTCore.getState();
  s.dayNumber = 42;
  s.streak = 15;
  s.words = [];
  ctx.DTCore.saveState();

  const reloaded = ctx.DTCore.loadState();
  assert.equal(reloaded.dayNumber, 42, 'empty words[] must NOT reset dayNumber/profile to initial state');
  assert.equal(reloaded.words.length, 0);
});

test('P0-12 & P0-13: mergeBackupPayload merges all 4 vaults & buildBackupPayload exports hist_grammar_drills_* blobs', async () => {
  const { ctx } = loadModules(['data', 'config', 'shared_matrix', 'core']);
  ctx.DTCore.loadState();
  const s = ctx.DTCore.getState();
  const drillKey = 'hist_grammar_drills_2027-01-01';
  await ctx.DTCore.storageAdapter.setBlob(drillKey, [{ grammar_id: 'G01', items: [] }]);
  s.grammarDrillsIndex = [{ packId: '2027-01-01', idbKey: drillKey, date: '2027-01-01', grammarIds: ['G01'] }];
  ctx.DTCore.saveState();

  const backup = await ctx.DTCore.buildBackupPayload();
  assert.ok(backup._idbBlobs[drillKey], 'buildBackupPayload must include hist_grammar_drills_* blobs');

  const { ctx: ctx2 } = loadModules(['data', 'config', 'shared_matrix', 'core']);
  ctx2.DTCore.loadState();
  await ctx2.DTCore.mergeBackupPayload({
    _backupFormat: 'dt_english_os_v6',
    words: [],
    _vaults: {
      dt_grammar_vault: [{ id: 'gv_1', pattern: 'Not only ... but also', example_en: 'Not only did she win, but she also broke the record.' }],
      dt_idiom_vault: [{ id: 'iv_1', phrase: 'ring a bell', zh: '聽起來耳熟' }],
      dt_grammar_map_state: { G03: { status: 'output', inputCount: 4, outputCount: 2, blindspot: false, lastPracticed: '2027-01-01' } },
      dt_gen_history: { reading: [{ topic: 'Cashless Tipping', ts: 1735700000000 }] }
    }
  });
  assert.equal(ctx2.DTCore.getGrammarVault().length, 1, 'dt_grammar_vault must be merged');
  assert.equal(ctx2.DTCore.getIdiomVault().length, 1, 'dt_idiom_vault must be merged');
  assert.equal(ctx2.DTCore.getGrammarMapState().G03?.status, 'output', 'dt_grammar_map_state must be merged');
  assert.equal(ctx2.DTCore.getGenHistory('reading').length, 1, 'dt_gen_history must be merged');
});

test('P0-14: restoreBackupPayload rolls back & wraps localStorage quota errors safely', async () => {
  const baseCtx = createBrowserContext();
  const origSetItem = baseCtx.localStorage.setItem;
  let throwOnKey = null;
  baseCtx.localStorage.setItem = (k, v) => {
    if (k === throwOnKey) {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    }
    return origSetItem(k, v);
  };
  const { ctx } = loadModules(['data', 'config', 'shared_matrix', 'core'], baseCtx);
  ctx.DTCore.loadState();
  const prevStateRaw = baseCtx.localStorage.getItem('dual_track_english_os_v6');
  throwOnKey = 'dt_idiom_vault';
  await assert.rejects(
    () => ctx.DTCore.restoreBackupPayload({
      words: [{ id: 'new_w', word: 'brandnew', normKey: 'brandnew' }],
      _vaults: { dt_idiom_vault: [{ id: 'iv_1', phrase: 'test' }] }
    }),
    /儲存空間不足/,
    'restoreBackupPayload must catch quota errors cleanly'
  );
  assert.equal(baseCtx.localStorage.getItem('dual_track_english_os_v6'), prevStateRaw, 'main state must roll back on partial restore failure');
});

test('P0-15: dt_chunk_srs >2000 overflow cards survive save, hydrate/read-back, and backup export', async () => {
  const { ctx } = loadModules(['data', 'config', 'shared_matrix', 'core']);
  ctx.DTCore.loadState();
  const cards = Array.from({ length: 2005 }, (_, i) => ({
    id: `CK-card-${i}`,
    type: 'chunk_cloze',
    front_zh: `卡 ${i}`,
    answer_en: `answer ${i}`,
    cloze_en: `test ___ ${i}`
  }));
  ctx.DTCore.saveChunkSrsStore({ schemaVersion: 1, settings: { new_per_day: 8, max_reviews_per_day: 30 }, cards });
  const hydrated = await ctx.DTCore.loadFullChunkSrsStore?.();
  assert.equal(hydrated?.cards?.length, 2005, 'all 2005 cards including overflow must be readable');
  const backup = await ctx.DTCore.buildBackupPayload();
  assert.equal(backup._vaults.dt_chunk_srs.cards.length, 2005, 'buildBackupPayload must include overflow SRS cards');
});
