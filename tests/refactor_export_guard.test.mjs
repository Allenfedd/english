import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, getIndexScriptOrder, loadAllModules } from './helpers/load_modules.mjs';
import { buildPromptMarkdown, buildWeekendPromptMarkdown } from '../scripts/generator_lottery.mjs';

import { syncHtmlAssets } from '../scripts/sync_asset_versions.mjs';

const SNAPSHOT = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'export_snapshot.json'), 'utf8')
);

function walkFiles(dirRel, extSet, out = []) {
  const absDir = path.join(ROOT, dirRel);
  if (!fs.existsSync(absDir)) return out;
  for (const ent of fs.readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (ent.name.startsWith('.') || ent.name === 'node_modules') continue;
    const rel = `${dirRel}/${ent.name}`;
    if (ent.isDirectory()) walkFiles(rel, extSet, out);
    else if (extSet.has(path.extname(ent.name))) out.push(rel);
  }
  return out;
}

test('Export guard: all 9 core/feature modules match locked snapshots', () => {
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
  assert.ok(ctx.DTExamLongShared, 'window.DTExamLongShared should be defined');
  assert.equal(typeof ctx.DTExamLongShared.formatBreakdownToNote, 'function');
  assert.equal(typeof ctx.DTExamLongShared.scrollToNoteElement, 'function');
});

test('Topology guard: sub-modules in index.html load strictly before their host facade', () => {
  const order = getIndexScriptOrder();
  const idxOf = (rel) => order.indexOf(rel);
  const assertBefore = (sub, host) => {
    const sIdx = idxOf(sub);
    const hIdx = idxOf(host);
    assert.ok(sIdx !== -1, `Expected sub-module ${sub} in index.html`);
    assert.ok(hIdx !== -1, `Host ${host} missing from index.html`);
    assert.ok(sIdx < hIdx, `${sub} (idx ${sIdx}) must load before ${host} (idx ${hIdx})`);
  };

  for (const rel of order) {
    if (/^js\/core[/_].+\.js$/.test(rel)) assertBefore(rel, 'js/core.js');
    if (/^js\/voice[/_].+\.js$/.test(rel)) assertBefore(rel, 'js/voice.js');
    if (/^js\/reading[/_].+\.js$/.test(rel)) assertBefore(rel, 'js/reading.js');
    if (/^js\/listening[/_].+\.js$/.test(rel)) assertBefore(rel, 'js/listening.js');
    if (/^js\/drama[/_].+\.js$/.test(rel)) assertBefore(rel, 'js/drama.js');
    if (/^js\/speaking[/_].+\.js$/.test(rel)) assertBefore(rel, 'js/speaking.js');
    if (/^js\/vocab[/_].+\.js$/.test(rel)) assertBefore(rel, 'js/vocab.js');
    if (/^js\/grammar[/_].+\.js$/.test(rel)) assertBefore(rel, 'js/grammar.js');
    if (/^js\/strategy[/_].+\.js$/.test(rel)) assertBefore(rel, 'js/strategy.js');
    if (rel === 'js/writing_coach_render.js') assertBefore(rel, 'js/writing_coach.js');
    if (rel === 'js/handout_reader.js') assertBefore(rel, 'js/app.js');
    if (rel === 'js/exam_long_shared.js') {
      assertBefore(rel, 'js/reading.js');
      assertBefore(rel, 'js/listening.js');
    }
    if (rel === 'js/grammar_lessons_data.js') {
      assertBefore(rel, 'js/grammar.js');
    }
  }
});

test('Architecture guard: core.js is a thin UI-free facade with clean composition', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/core.js'), 'utf8');
  const lineCount = src.split(/\r?\n/).length;
  assert.ok(lineCount <= 250, `js/core.js facade should stay <= 250 lines (got ${lineCount})`);
  const divMatches = src.match(/<div class="/g) || [];
  assert.ok(
    divMatches.length === 0,
    `js/core.js should stay UI-free (found ${divMatches.length} "<div class=" occurrences)`
  );
});

test('Size budget guard: EVERY js/**/*.js and scripts/**/*.mjs stays <= 700 lines', () => {
  const allCode = [
    ...walkFiles('js', new Set(['.js'])),
    ...walkFiles('scripts', new Set(['.mjs']))
  ];
  assert.ok(allCode.length >= 60, `Expected >= 60 code files, scanned ${allCode.length}`);
  const violations = [];
  for (const rel of allCode) {
    const count = fs.readFileSync(path.join(ROOT, rel), 'utf8').split(/\r?\n/).length;
    if (count > 700) violations.push(`${rel} (${count}L > 700L)`);
  }
  assert.deepEqual(violations, [], `Files exceeding 700-line ceiling:\n${violations.join('\n')}`);

  const thinBudgets = {
    'js/core.js': 250,
    'js/app.js': 450,
    'js/handout_reader.js': 220
  };
  for (const [rel, maxLines] of Object.entries(thinBudgets)) {
    const count = fs.readFileSync(path.join(ROOT, rel), 'utf8').split(/\r?\n/).length;
    assert.ok(count <= maxLines, `${rel} exceeded thin facade budget: ${count} > ${maxLines} lines`);
  }
});

test('CI guard: docs/_CODEMAP.md < 22 KB, HTML asset ?v= hashes fresh, and engineering invariants hold', async () => {
  const codemapBytes = fs.statSync(path.join(ROOT, 'docs', '_CODEMAP.md')).size;
  assert.ok(codemapBytes < 22 * 1024, `docs/_CODEMAP.md must stay < 22 KB (got ${codemapBytes} bytes)`);

  const { stale, missing } = syncHtmlAssets({ checkOnly: true });
  assert.deepEqual(missing, [], `Missing local HTML assets: ${missing.join('; ')}`);
  assert.deepEqual(stale, [], `Stale ?v= hashes (run node scripts/sync_asset_versions.mjs): ${stale.join('; ')}`);

  // Invariant 2: Never override .hidden { display: none !important; }
  for (const rel of ['css/app.css', 'index.html']) {
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(/\.hidden\s*\{[^}]*display\s*:\s*none\s*!important/i.test(txt), false, `${rel} must not override .hidden with !important`);
  }

  // STORAGE_REGISTRY completeness: every literal localStorage key in js/ must be declared
  const { ctx } = loadAllModules();
  const regKeys = new Set((ctx.DTCore?.STORAGE_REGISTRY?.localStorage || []).map(x => x.key));
  assert.ok(regKeys.size >= 22, `STORAGE_REGISTRY should declare >= 22 keys (got ${regKeys.size})`);
  const unregistered = [];
  const literalRe = /localStorage\.(?:get|set|remove)Item\(\s*['"]([^'"]+)['"]/g;
  for (const rel of walkFiles('js', new Set(['.js']))) {
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    let m;
    while ((m = literalRe.exec(txt)) !== null) {
      if (!regKeys.has(m[1])) unregistered.push(`${rel}: ${m[1]}`);
    }
  }
  assert.deepEqual(unregistered, [], `Unregistered literal localStorage keys: ${unregistered.join(', ')}`);

  // Offline handout bundler must inline local CSS/JS even when templates carry ?v=<hash>
  const { bundleHandoutHtml } = await import('../scripts/bundle_handout_offline.mjs');
  const handoutDir = path.join(ROOT, 'data', 'handout');
  const sampleRw = fs.readdirSync(handoutDir).find(f => f.endsWith('-reading-writing.json'));
  const sampleSp = fs.readdirSync(handoutDir).find(f => f.endsWith('-speaking.json'));
  for (const sample of [sampleRw, sampleSp].filter(Boolean)) {
    const html = bundleHandoutHtml(path.join(handoutDir, sample));
    assert.equal(/<link[^>]+href=["'][^"']*handout_shell\.css/i.test(html), false, `${sample}: handout_shell.css should be inlined`);
    assert.equal(/<script[^>]+src=["'][^"']*handout_shell\.js/i.test(html), false, `${sample}: handout_shell.js should be inlined`);
    assert.ok(html.includes('<style>') && html.includes('</style>'), `${sample}: inlined CSS missing`);
  }
});


test('Prompt template guard: daily & weekend prompts render with zero unresolved placeholders', () => {
  const dailyOut = buildPromptMarkdown({
    date: '2026-12-27',
    blockedNormKeysSample: ['budget'],
    reviewWords: ['pragmatic'],
    wordRegisters: { pragmatic: '正式' },
    targetErrors: [],
    strategyFlashDay: true,
    strategyWeek: { card_id: 'I-R-01', q_type: 'TFNG', weak_traps: [] },
    reading: [
      { slot: 'R1', track: 'IELTS', level: 'B1', topicAngle: 'test', persona: 'p', vibe: 'v', accentPair: { locales: ['en-US', 'en-GB'] }, targetGrammar: { id: 'G01', title: 'T' }, avoidTitles: [], cultureCues: [], positiveIdiomCandidates: [] },
      { slot: 'R2', track: 'TOEIC', level: 'B1', topicAngle: 'test', persona: 'p', vibe: 'v', accentPair: { locales: ['en-US', 'en-AU'] }, targetGrammar: { id: 'G02', title: 'T' }, avoidTitles: [], cultureCues: [], positiveIdiomCandidates: [] }
    ],
    listening: [
      { slot: 'L1', track: 'TOEIC', level: 'B1', speakers: ['A', 'B'], accentPair: { locales: ['en-US', 'en-GB'] }, settingCity: 'Toronto', persona: 'p', vibe: 'v', topicAngle: 'test', targetGrammar: { id: 'G03', title: 'T' }, avoidTitles: [], cultureCues: [], positiveIdiomCandidates: [], blueprints: ['b'] },
      { slot: 'L2', track: 'CASUAL', level: 'B1', speakers: ['A', 'B'], accentPair: { locales: ['en-GB', 'en-AU'] }, settingCity: 'London', persona: 'p', vibe: 'v', topicAngle: 'test', targetGrammar: { id: 'G04', title: 'T' }, avoidTitles: [], cultureCues: [], positiveIdiomCandidates: [], blueprints: ['b'] }
    ],
    drama: { slot: 'D1', track: 'CASUAL', level: 'B1', speakers: ['M', 'L'], accentPair: { locales: ['en-US', 'en-GB'] }, settingCity: 'Seattle', persona: 'p', vibe: 'v', topicAngle: 'test', targetGrammar: { id: 'G05', title: 'T' }, avoidTitles: [], positiveIdiomCandidates: ['x'], cultureCues: [] }
  });
  const wkOut = buildWeekendPromptMarkdown({
    date: '2026-12-27',
    difficultyTier: 1,
    weekReviewWords: ['pragmatic'],
    targetErrors: [],
    strategyWeek: { card_id: 'I-R-01', q_type: 'TFNG', weak_traps: [] },
    longReading: { slot: 'LR1', examType: 'ielts_long', level: 'B2', topicAngle: 'test', targetGrammar: { id: 'G01', title: 'T' }, avoidTitles: [] },
    longListening: { slot: 'LL1', examType: 'ielts_long', level: 'B2', speakers: ['A', 'B'], accentPair: { locales: ['en-US', 'en-GB'] }, topicAngle: 'test', targetGrammar: { id: 'G02', title: 'T' }, avoidTitles: [] }
  });
  assert.equal(/\{\{[A-Z0-9_]+\}\}/.test(dailyOut), false, 'daily prompt contains unresolved {{...}}');
  assert.equal(/\{\{[A-Z0-9_]+\}\}/.test(wkOut), false, 'weekend prompt contains unresolved {{...}}');
});

test('Boot smoke guard: external js/app.js + js/handout_reader.js initialize DTApp cleanly without errors', async () => {
  const { createBrowserContext } = await import('./helpers/load_modules.mjs');
  const noopEl = () => ({
    innerHTML: '', textContent: '', value: '', style: {}, dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, addEventListener() {}, removeEventListener() {},
    appendChild() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [],
    focus() {}, scrollIntoView() {}
  });
  const ctx = createBrowserContext();
  ctx.document.getElementById = () => noopEl();
  ctx.document.querySelector = () => noopEl();
  ctx.document.readyState = 'complete';
  loadAllModules(ctx);
  assert.equal(typeof ctx.DTApp?.switchTab, 'function', 'DTApp.switchTab must be initialized');
  assert.equal(typeof ctx.DTHandoutReader?.openHandouts, 'function', 'DTHandoutReader must be initialized');
  assert.doesNotThrow(() => ctx.DTApp.switchTab('reading'), 'switchTab(reading) should not throw');
  assert.doesNotThrow(() => ctx.DTApp.switchTab('listening'), 'switchTab(listening) should not throw');
  assert.doesNotThrow(() => ctx.DTApp.switchTab('today'), 'switchTab(today) should not throw');
  assert.doesNotThrow(() => ctx.DTApp.openDrawer(), 'openDrawer should not throw');
});

test('Runtime facade guard: syncWithGist & ExamLong reading/listening render without ReferenceError', async () => {
  const { ctx } = loadAllModules();
  ctx.DTCore.loadState();
  // Verify syncWithGist skips cleanly without ReferenceError when no token is set
  const syncRes = await ctx.DTCore.syncWithGist({ force: true });
  assert.equal(syncRes?.skipped, true);

  // Verify reading ExamLong renders cleanly (including canExtendArticle & timer helpers)
  const fakeEl = {
    innerHTML: '', textContent: '', style: {}, dataset: {},
    classList: { contains: () => false, add() {}, remove() {}, toggle() {} },
    querySelector: () => null, querySelectorAll: () => [],
    setAttribute() {}, getAttribute: () => null
  };
  ctx.document.getElementById = (id) => (id === 'view-reading' || id === 'view-listening') ? fakeEl : null;
  ctx.scrollTo = () => {};

  const lrData = {
    _examLong: true,
    _isCustom: true,
    title: 'Smoke Long Reading',
    level: 'B2',
    examType: 'ielts_long',
    time_limit_min: 20,
    passages: [{ label: 'Passage 1', paragraphs: ['First paragraph text here.'] }],
    questions: [{ id: 'Q1', type: 'mcq', prompt: 'Q?', options: ['A', 'B', 'C'], answerIndex: 0 }]
  };
  ctx.DTCore.pushRecentHistory('reading', lrData);
  const rdId = ctx.DTCore.getRecentHistory('reading')[0].id;
  await ctx.DTReading.loadRecent(rdId);
  assert.ok(fakeEl.innerHTML.includes('Smoke Long Reading'), 'reading ExamLong should render');
  assert.ok(!fakeEl.innerHTML.includes('DTReading.ctx.'), 'reading ExamLong onclick must not use .ctx.');
  ctx.DTReading.backToLanding();

  // Verify listening ExamLong renders cleanly (including getRemainingTtsCount)
  const llData = {
    _examLong: true,
    title: 'Smoke Long Listening',
    level: 'B2',
    examType: 'ielts_long',
    sets: [{
      setIndex: 1,
      contextLabel: 'Set 1',
      speakers: [{ name: 'Alex', role: 'Host', accent: 'en-US' }],
      segments: [{ seg_id: 's1', speaker: 'Alex', text: 'Hello world.', zh: '哈囉' }],
      questions: [{ id: 'Q1', type: 'mcq', prompt: 'Q?', options: ['A', 'B', 'C'], answerIndex: 0 }]
    }]
  };
  ctx.DTCore.pushRecentHistory('listening', llData);
  const lsId = ctx.DTCore.getRecentHistory('listening')[0].id;
  await ctx.DTListening.loadRecent(lsId);
  assert.ok(fakeEl.innerHTML.includes('Smoke Long Listening'), 'listening ExamLong should render');
  assert.ok(!fakeEl.innerHTML.includes('DTListening.ctx.'), 'listening ExamLong onclick must not use .ctx.');
  ctx.DTListening.backToSetup();
});
