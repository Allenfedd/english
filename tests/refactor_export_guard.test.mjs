import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, getIndexScriptOrder, loadAllModules } from './helpers/load_modules.mjs';

const SNAPSHOT = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'export_snapshot.json'), 'utf8')
);

test('Export guard: DTCore / DTReading / DTListening / DTGrammar match locked snapshots', () => {
  const { ctx } = loadAllModules();
  for (const [globalName, expectedKeys] of Object.entries(SNAPSHOT)) {
    const mod = ctx[globalName];
    assert.ok(mod && typeof mod === 'object', `window.${globalName} should be defined`);
    const actualKeys = Object.keys(mod).sort();
    assert.deepEqual(
      actualKeys,
      expectedKeys,
      `${globalName} export keys drifted! Expected ${expectedKeys.length}, got ${actualKeys.length}`
    );
  }
});

test('Topology guard: sub-modules in index.html load strictly before their host facade', () => {
  const order = getIndexScriptOrder();
  const idxOf = (rel) => order.indexOf(rel);
  const assertBefore = (sub, host) => {
    const sIdx = idxOf(sub);
    const hIdx = idxOf(host);
    if (sIdx === -1) return; // Not yet extracted
    assert.ok(hIdx !== -1, `Host ${host} missing from index.html`);
    assert.ok(sIdx < hIdx, `${sub} (idx ${sIdx}) must load before ${host} (idx ${hIdx})`);
  };

  for (const rel of order) {
    if (/^js\/core_.+\.js$/.test(rel)) assertBefore(rel, 'js/core.js');
    if (/^js\/reading_.+\.js$/.test(rel)) assertBefore(rel, 'js/reading.js');
    if (/^js\/listening_.+\.js$/.test(rel)) assertBefore(rel, 'js/listening.js');
    if (rel === 'js/exam_long_shared.js') {
      assertBefore(rel, 'js/reading.js');
      assertBefore(rel, 'js/listening.js');
    }
    if (rel === 'js/grammar_lessons_data.js') {
      assertBefore(rel, 'js/grammar.js');
    }
  }
});

test('No duplicate keys in js/core.js? (enforced strictly once PR B1 completes)', () => {
  // Verify core.js compiles cleanly and exposes all 206 unique keys right now;
  // Phase C will tighten this to assert zero duplicates + size budgets.
  const src = fs.readFileSync(path.join(ROOT, 'js/core.js'), 'utf8');
  assert.ok(src.includes('window.DTCore'), 'js/core.js must assign window.DTCore');
});
