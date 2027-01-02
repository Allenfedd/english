import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrowserContext, loadModules, loadAllModules } from './helpers/load_modules.mjs';

test('1. STORAGE_REGISTRY covers all 22 localStorage keys + 2 IDB DBs and drives resetAllLearningData without wiping credentials', async () => {
  const { ctx } = loadModules(['data', 'config', 'shared_matrix', 'core']);
  const C = ctx.DTCore;
  const reg = C.STORAGE_REGISTRY;
  assert.ok(reg && Array.isArray(reg.localStorage) && reg.localStorage.length >= 21);
  assert.equal(reg.idbDatabases.length, 2);

  // Seed credentials + learning keys
  ctx.localStorage.setItem('dual_track_gemini_api_key', 'keep-api-key');
  ctx.localStorage.setItem('dt_gist_sync_id', 'keep-gist-id');
  ctx.localStorage.setItem('dt_gist_sync_token', 'keep-gist-token');
  ctx.localStorage.setItem('dt_grammar_vault', '[{"id":"gv1"}]');
  ctx.localStorage.setItem('dt_ai_quota_v1', '{"date":"2027-01-02","generalCalls":5}');
  ctx.localStorage.setItem('dt_chunk_srs_overflow', '[]');

  await C.resetAllLearningData();
  assert.equal(ctx.localStorage.getItem('dual_track_gemini_api_key'), 'keep-api-key');
  assert.equal(ctx.localStorage.getItem('dt_gist_sync_id'), 'keep-gist-id');
  assert.equal(ctx.localStorage.getItem('dt_gist_sync_token'), 'keep-gist-token');
  assert.equal(ctx.localStorage.getItem('dt_grammar_vault'), null);
  assert.equal(ctx.localStorage.getItem('dt_ai_quota_v1'), null);
  assert.equal(ctx.localStorage.getItem('dt_chunk_srs_overflow'), null);
});

test('2. V6->V7 boot migration offloads inline listening/drama/speaking payloads to IDB without losing progress', async () => {
  const ctx = createBrowserContext();
  ctx.localStorage.setItem('dual_track_english_os_v6', JSON.stringify({
    dayNumber: 12,
    words: [{ id: 'w1', word: 'pragmatic', status: 'review' }],
    recentHistory: {
      reading: [],
      listening: [{ id: 'l1', title: 'Old Inline Listen', savedAt: '2027-01-01', data: { title: 'Old Inline Listen', segments: [{ text: 'Hello' }] } }],
      drama: [{ id: 'd1', title: 'Old Inline Drama', savedAt: '2027-01-01', data: { episode_title: 'Old Inline Drama', dialogue: [{ en: 'Hi' }] } }],
      speaking: [{ id: 's1', title: 'Old Inline Spk', savedAt: '2027-01-01', data: { title: 'Old Inline Spk', brief: 'Practice' } }]
    }
  }));
  loadModules(['data', 'config', 'shared_matrix', 'core'], ctx);
  const s = ctx.DTCore.loadState();
  assert.equal(s._storageSchemaVer, 7);
  assert.equal(s.recentHistory.listening[0].data, undefined, 'listening inline data should be offloaded');
  assert.ok(s.recentHistory.listening[0].idbKey, 'listening entry should have idbKey');
  assert.equal(s.recentHistory.drama[0].data, undefined);
  assert.equal(s.recentHistory.speaking[0].data, undefined);

  const lData = await ctx.DTCore.loadRecentHistoryData('listening', 'l1');
  assert.equal(lData.title, 'Old Inline Listen');
  const dData = await ctx.DTCore.loadRecentHistoryData('drama', 'd1');
  assert.equal(dData.episode_title, 'Old Inline Drama');
});

test('3. Lightweight personal backup omits heavy _idbBlobs while full archive includes them', async () => {
  const { ctx } = loadModules(['data', 'config', 'shared_matrix', 'core']);
  const C = ctx.DTCore;
  C.loadState();
  C.pushRecentHistory('reading', { title: 'Heavy Reading', sentences: [{ chunks: ['Long passage here.'] }] });

  const light = await C.buildBackupPayload({ lightweight: true });
  assert.equal(light._backupMode, 'lightweight');
  assert.equal(Object.keys(light._idbBlobs).length, 0);
  assert.ok(light._vaults && Array.isArray(light.words));

  const full = await C.buildBackupPayload();
  assert.equal(full._backupMode, 'full');
  assert.ok(Object.keys(full._idbBlobs).length >= 1);
});

test('4. syncStaticPacks enforces 21-day sliding auto-sync window and fetchPackOnDemand lazy-loads older packs', async () => {
  const manifest = {
    packs: [
      { id: '2026-10-01', date: '2026-10-01', file: '2026-10-01.json' },
      { id: '2027-01-01', date: '2027-01-01', file: '2027-01-01.json' }
    ]
  };
  const packData = (id) => ({
    _backupFormat: 'dt_english_os_v6',
    words: [{ word: `word_${id}`, normKey: `word_${id}`, zhDef: '測試', track: 'IELTS' }],
    recentHistory: { reading: [], listening: [], drama: [], speaking: [] }
  });

  const fetched = [];
  const ctx = createBrowserContext({
    fetch: async (url) => {
      fetched.push(String(url));
      if (String(url).includes('manifest.json')) return { ok: true, status: 200, json: async () => manifest };
      if (String(url).includes('2027-01-01.json')) return { ok: true, status: 200, json: async () => packData('20270101') };
      if (String(url).includes('2026-10-01.json')) return { ok: true, status: 200, json: async () => packData('20261001') };
      return { ok: false, status: 404, json: async () => ({}) };
    }
  });
  loadModules(['data', 'config', 'shared_matrix', 'core'], ctx);
  const C = ctx.DTCore;
  C.loadState();

  const res = await C.syncStaticPacks({ silent: true });
  assert.equal(res.addedPacks, 1, 'Only recent 21d pack should auto-sync');
  assert.equal(res.deferredOlderPacks, 1, 'Older 90d pack should be deferred');
  assert.ok(!fetched.some(u => u.includes('2026-10-01.json')));

  const lazyRes = await C.fetchPackOnDemand('2026-10-01');
  assert.equal(lazyRes.ok, true);
  assert.ok(C.getLoadedPackIds().includes('2026-10-01'));
});

test('5. syncWithGist aborts instead of clobbering remote data when Gist is truncated or JSON is corrupted', async () => {
  let patched = false;
  const ctx = createBrowserContext({
    fetch: async (url, init) => {
      if (init?.method === 'PATCH') { patched = true; return { ok: true, status: 200, json: async () => ({}) }; }
      if (String(url).includes('raw.githubusercontent')) return { ok: false, status: 500, text: async () => '' };
      return {
        ok: true,
        status: 200,
        json: async () => ({
          files: {
            'dt_sync_state.json': { truncated: true, raw_url: 'https://raw.githubusercontent.com/broken', content: '{"partial' }
          }
        })
      };
    }
  });
  loadModules(['data', 'config', 'shared_matrix', 'core'], ctx);
  const C = ctx.DTCore;
  C.loadState();
  C.saveGistConfig({ gistId: 'g1', token: 'tok1' });

  const r1 = await C.syncWithGist({ silent: true, force: true });
  assert.equal(r1.ok, false);
  assert.equal(patched, false, 'MUST NOT PATCH remote Gist when truncated raw fetch fails');
});

test('6. callGeminiJSON centrally records AI quota and parses top-level JSON array responses', async () => {
  const ctx = createBrowserContext({
    fetch: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'Here you go:\n[{"word":"resilient"}]' }] } }]
      })
    })
  });
  loadModules(['data', 'config', 'shared_matrix', 'core'], ctx);
  const C = ctx.DTCore;
  C.loadState();
  C.saveApiKey('test-key');

  const before = C.getAiQuotaStats().totalCalls;
  const arr = await C.callGeminiJSON('Return JSON array');
  assert.ok(Array.isArray(arr) && arr[0].word === 'resilient');
  assert.equal(C.getAiQuotaStats().totalCalls, before + 1);
});

test('7. DTApp syncDrawerUI populates compact AI quota summary row', () => {
  const elMap = new Map();
  const makeEl = (id) => {
    if (!elMap.has(id)) {
      elMap.set(id, {
        id, innerHTML: '', textContent: '', value: '', checked: false, style: {}, dataset: {},
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        setAttribute() {}, getAttribute: () => null, addEventListener() {}, removeEventListener() {},
        appendChild() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [],
        focus() {}, scrollIntoView() {}
      });
    }
    return elMap.get(id);
  };
  const ctx = createBrowserContext();
  ctx.document.getElementById = makeEl;
  ctx.document.querySelector = () => makeEl('_q');
  ctx.document.readyState = 'complete';
  loadAllModules(ctx);
  ctx.DTCore.recordAiCall('general');
  ctx.DTCore.recordAiCall('writing');
  ctx.DTApp.openDrawer();
  const quotaText = elMap.get('drawer-ai-quota-summary').textContent;
  assert.match(quotaText, /本月 AI 呼叫 2 次/);
  assert.match(quotaText, /今日寫作 1\//);
});
