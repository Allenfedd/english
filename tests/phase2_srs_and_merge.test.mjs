import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { resolveScriptsForModules } from './helpers/load_modules.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

function createBrowserEnv() {
  const store = new Map();
  const blobs = new Map();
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
    document: { getElementById: () => null, querySelectorAll: () => [] },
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
    clearTimeout
  });

  for (const rel of resolveScriptsForModules(['data', 'config', 'shared_matrix', 'core', 'chunk_srs'])) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return { window: windowObj, localStorage, blobs };
}

test('DTChunkSRS: CK-<slug> dedup and Levenshtein auto-grading', () => {
  const { window } = createBrowserEnv();
  const SRS = window.DTChunkSRS;

  const r1 = SRS.addCard({ type: 'chunk_cloze', front_zh: '承擔成本', cloze_en: 'They had to ___ the extra cost.', answer_en: 'absorb the cost' });
  assert.equal(r1.added, true);
  assert.match(r1.card.id, /^CK-/);

  const r2 = SRS.addCard({ type: 'chunk_cloze', front_zh: '吸收成本', cloze_en: '...', answer_en: 'Absorb the costs!' });
  assert.equal(r2.added, false);
  assert.equal(r2.duplicate, true);
  assert.equal(r2.card.id, r1.card.id);

  // Auto-grade: fast exact -> 4, normal exact -> 3, distance 1 -> 2, wrong -> 1
  assert.equal(SRS.gradeTypingAnswer('absorb the cost', 'absorb the cost', [], 2500), 4);
  assert.equal(SRS.gradeTypingAnswer('absorb the cost', 'absorb the cost', [], 5500), 3);
  assert.equal(SRS.gradeTypingAnswer('absorb the cos', 'absorb the cost', [], 5500), 2);
  assert.equal(SRS.gradeTypingAnswer('completely wrong', 'absorb the cost', [], 5500), 1);
});

test('DTChunkSRS: SM-2 Ease-Hell protection, leech auto-suspend & dt_error_log write', () => {
  const { window } = createBrowserEnv();
  const SRS = window.DTChunkSRS;
  const Core = window.DTCore;

  const { card } = SRS.addCard({
    type: 'error_fix',
    front_zh: '介係詞陷阱',
    wrong_en: 'Because of it rained, we stayed.',
    answer_en: 'Because it rained, we stayed.',
    grammar_id: 'G11'
  });

  // Graduate to review state (2 learning steps)
  SRS.reviewCard(card.id, 3, { today: '2026-12-01', noJitter: true });
  SRS.reviewCard(card.id, 3, { today: '2026-12-02', noJitter: true });

  // Drop ease via 3 failures (lapses=3), ensure ease floor >= 1.4
  for (let i = 0; i < 3; i++) {
    SRS.reviewCard(card.id, 1, { today: `2026-12-0${3 + i}`, noJitter: true });
  }
  let stored = Core.getChunkSrsStore().cards.find(c => c.id === card.id);
  assert.ok(stored.sched.ease >= 1.4);
  assert.equal(stored.sched.lapses, 3);
  assert.notEqual(stored.sched.state, 'suspended');

  // 2 consecutive good answers rebound ease (+0.08)
  const easeBefore = stored.sched.ease;
  SRS.reviewCard(card.id, 3, { today: '2026-12-06', noJitter: true });
  SRS.reviewCard(card.id, 3, { today: '2026-12-08', noJitter: true });
  stored = Core.getChunkSrsStore().cards.find(c => c.id === card.id);
  assert.ok(stored.sched.ease > easeBefore, `Expected ease rebound above ${easeBefore}, got ${stored.sched.ease}`);

  // 4th lapse -> auto-suspend (leech) + record into dt_error_log
  const leechRes = SRS.reviewCard(card.id, 1, { today: '2026-12-10', noJitter: true });
  assert.equal(leechRes.becameLeech, true);
  assert.equal(leechRes.card.sched.state, 'suspended');
  const errLog = Core.getErrorLog();
  assert.ok(errLog.entries.some(e => e.origin?.module === 'chunk_srs_leech' && e.grammar_id === 'G11'));
});

test('DTChunkSRS: daily quota (8 new / 30 review) and >100 backlog pauses new cards', () => {
  const { window } = createBrowserEnv();
  const Core = window.DTCore;
  const SRS = window.DTChunkSRS;

  const cards = [];
  for (let i = 0; i < 105; i++) {
    cards.push({
      id: `CK-rev-${i}`,
      norm_key: `rev ${i}`,
      type: 'chunk_cloze',
      answer_en: `rev ${i}`,
      sched: { state: 'review', reps: 2, interval: 5, ease: 2.5, lapses: 0, due: '2026-12-01' },
      history: []
    });
  }
  for (let i = 0; i < 12; i++) {
    cards.push({
      id: `CK-new-${i}`,
      norm_key: `new ${i}`,
      type: 'chunk_cloze',
      answer_en: `new ${i}`,
      sched: { state: 'new', reps: 0, interval: 0, ease: 2.5, lapses: 0, due: '2026-12-25' },
      history: []
    });
  }
  Core.saveChunkSrsStore({ schemaVersion: 1, settings: { new_per_day: 8, max_reviews_per_day: 30 }, cards });
  const q = SRS.getDueQueue('2026-12-25');
  assert.equal(q.backlogPausedNew, true);
  assert.equal(q.newCount, 0);
  assert.equal(q.queue.length, 30);
});

test('DTCore: mergeBackupPayload idempotency + Bug 1 grammarStats Gist sync fix', async () => {
  const { window } = createBrowserEnv();
  const Core = window.DTCore;

  // Record local error & chunk & input & output
  Core.recordErrorLogEntry({ kind: 'grammar', grammar_id: 'G11', wrong_en: 'Despite it rained', correct_en: 'Although it rained' });
  window.DTChunkSRS.addCard({ type: 'chunk_cloze', front_zh: '應對', cloze_en: '___ the issue', answer_en: 'address the issue' });
  Core.addInputLogEntry({ id: 'in_1', date: '2026-12-24', source_id: 'npr', minutes: 15, felt_difficulty: 'just_right' });
  Core.addOutputLogEntry({ id: 'out_1', date: '2026-12-24', mode: 'writing_10m', words: 110 });

  const backup = await Core.buildBackupPayload();
  // Merging same backup twice must be idempotent
  const m1 = await Core.mergeBackupPayload(backup);
  assert.equal(m1.errorLog, 0);
  assert.equal(m1.chunkSrs, 0);
  assert.equal(m1.inputLog, 0);
  assert.equal(m1.outputLog, 0);

  // Bug 1 fix: grammarStats with { correct, wrong, lastPracticed }
  const s = Core.getState();
  s.grammarStats = { G11: { correct: 2, wrong: 1, lastPracticed: '2026-12-20' } };
  Core.saveState();

  const changed = Core.mergeSyncStateSnapshot({
    grammarStats: {
      G11: { correct: 5, wrong: 2, lastPracticed: '2026-12-24' },
      G04: { correct: 3, wrong: 0, lastPracticed: '2026-12-24' }
    }
  });
  assert.equal(changed, true);
  const updated = Core.getState().grammarStats;
  assert.equal(updated.G11.correct, 5);
  assert.equal(updated.G11.wrong, 2);
  assert.equal(updated.G11.lastPracticed, '2026-12-24');
  assert.equal(updated.G04.correct, 3);
});
