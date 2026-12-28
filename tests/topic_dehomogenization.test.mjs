import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  inferTopicCategory,
  getAllowedEndingsForTension,
  getAllowedEndingsForConflict,
  buildCooledCategories,
  buildRecentTabooHooks,
  pickDailyTopicSlot,
  pickCombinatorialPersona,
  ingestBackupIntoLedger,
  buildPromptMarkdown
} from '../scripts/generator_lottery.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

function loadSharedMatrix() {
  const code = fs.readFileSync(path.join(ROOT, 'js', 'shared_matrix.js'), 'utf8');
  const sandbox = { module: { exports: {} }, exports: {} };
  vm.runInNewContext(code, sandbox);
  return sandbox.DT_SHARED_MATRIX || sandbox.module.exports;
}

function makeRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

test('1. SSOT integrity: 17 categories, 5 pools, 11 tensions (incl. no_tension), 7 endings, 4 anchors, legacy TOPIC_DOMAINS', () => {
  const sm = loadSharedMatrix();
  assert.equal(Object.keys(sm.TOPIC_CATEGORIES).length, 17);
  assert.equal(sm.TENSION_ENGINES.length, 11);
  assert.ok(sm.TENSION_ENGINES.some(t => t.id === 'no_tension' && t.tier === 'low'));
  assert.equal(sm.ENDING_VARIANTS.length, 7);
  assert.equal(sm.SHARPNESS_ANCHORS.length, 4);
  for (const [poolKey, arr] of Object.entries(sm.MODULE_CATEGORY_POOLS)) {
    assert.ok(arr.length >= 6, `Pool ${poolKey} too small`);
    for (const cat of arr) assert.ok(sm.TOPIC_CATEGORIES[cat], `Unknown cat ${cat} in ${poolKey}`);
  }
  for (const d of ['slang', 'workplace', 'culture']) {
    assert.ok(Array.isArray(sm.TOPIC_DOMAINS[d]) && sm.TOPIC_DOMAINS[d].length >= 8);
  }
});

test('2. Comfort zone cooldownDays (5/5/4/4) & weight ceilings', () => {
  const sm = loadSharedMatrix();
  assert.equal(sm.TOPIC_CATEGORIES.commute_transit.cooldownDays, 5);
  assert.equal(sm.TOPIC_CATEGORIES.billing_subscription.cooldownDays, 5);
  assert.equal(sm.TOPIC_CATEGORIES.office_project.cooldownDays, 4);
  assert.equal(sm.TOPIC_CATEGORIES.community_etiquette.cooldownDays, 4);
  for (const cat of ['commute_transit', 'billing_subscription', 'office_project', 'community_etiquette']) {
    assert.ok(sm.TOPIC_CATEGORIES[cat].weight < 0.5, `${cat} weight should be < 0.5`);
  }
});

test('3. Legacy ledger keyword inference, word boundaries, Chinese longest-match & neutral tie-break', () => {
  assert.equal(inferTopicCategory('Airline flight delay'), 'commute_transit');
  assert.equal(inferTopicCategory('train schedule change'), 'commute_transit');
  assert.notEqual(inferTopicCategory('Wait for detail report'), 'digital_media');
  assert.equal(inferTopicCategory('Hidden cancellation fees on renewal'), 'billing_subscription');
  assert.equal(inferTopicCategory('結帳平板要求 20% 小費的尷尬'), 'culture_shock');
  assert.equal(inferTopicCategory('物理治療師勸阻客戶帶傷跑半馬'), 'body_fitness');
  assert.equal(inferTopicCategory('railroad maintenance'), '');
  assert.equal(inferTopicCategory('scoping the draft'), '');
  assert.equal(inferTopicCategory('suburban house'), '');
  assert.equal(inferTopicCategory('damaged rails near station'), 'commute_transit');
  assert.equal(inferTopicCategory('hotel overbooked at midnight'), 'travel_crisis');
  // Tie-break returns fallbackCategory instead of biasing toward comfort zones
  assert.equal(inferTopicCategory('客戶與歷史', 'fallback_cat'), 'fallback_cat');

  const legacyLedger = {
    recentHistory: {
      reading: [
        { topic: 'Between Stations and Piers', topic_angle: '不同城市通勤族在電車或渡輪上的日常小習慣', savedAt: '2026-12-28' },
        { topic: 'The Psychology of One Small Tweak', topic_angle: '客戶臨時加需求但預算不變的委婉推託', savedAt: '2026-12-28' }
      ],
      listening: [
        { topic: 'Ten Minutes Before the Stand-Up: Rail Schedules', topic_angle: '團隊例會前快速對齊下週出差班表與投影設備清單', savedAt: '2026-12-28' },
        { topic: 'Mat Space at the Yoga Hall', topic_angle: '健身房或社區瑜伽課的微妙社交規則', savedAt: '2026-12-28' }
      ],
      drama: [
        { topic: 'The Bundle Trap: Unpacking Community Subscriptions', topic_angle: '看似省錢的訂閱制與隱形成本悖論', savedAt: '2026-12-28' }
      ]
    }
  };
  const state = buildCooledCategories(legacyLedger, '2026-12-29');
  for (const cat of ['commute_transit', 'billing_subscription', 'office_project', 'community_etiquette']) {
    assert.ok(state.cooledCategories.has(cat), `Expected ${cat} to be cooled from legacy ledger`);
  }
});

test('4. Cross-day UTC cooldown boundaries (5d for commute_transit), future isolation & ignoreDate overwrite', () => {
  const ledger = {
    recentHistory: {
      reading: [
        { topic_category: 'commute_transit', savedAt: '2026-12-28', topic_hook: 'Transit test' },
        { topic_category: 'science_curiosity', savedAt: '2027-02-01', topic_hook: 'Future item' }
      ],
      listening: [],
      drama: []
    }
  };
  assert.ok(buildCooledCategories(ledger, '2026-12-29').cooledCategories.has('commute_transit'));
  assert.ok(buildCooledCategories(ledger, '2027-01-01').cooledCategories.has('commute_transit')); // diff = 4 < 5
  assert.equal(buildCooledCategories(ledger, '2027-01-02').cooledCategories.has('commute_transit'), false); // diff = 5 unlocked
  assert.equal(buildCooledCategories(ledger, '2026-12-29').cooledCategories.has('science_curiosity'), false);
  // Overwrite ignoreDate skips same-day entries in both cooldown and taboo hooks
  assert.equal(buildCooledCategories(ledger, '2026-12-28', { ignoreDate: '2026-12-28' }).cooledCategories.has('commute_transit'), false);
  assert.equal(buildRecentTabooHooks(ledger, '2026-12-28', { ignoreDate: '2026-12-28' }).length, 0);
});

test('5. 10-day sequential simulation enforces 3-axis same-day mutex, cooldown & recentTensions avoidance', () => {
  const sm = loadSharedMatrix();
  const rng = makeRng(20261229);
  const ledger = { recentHistory: { reading: [], listening: [], drama: [] } };
  let date = '2026-12-29';

  for (let day = 0; day < 10; day++) {
    const ledgerState = buildCooledCategories(ledger, date);
    const usedCats = new Set();
    const usedEnds = new Set();
    const usedTens = new Set();
    const specs = [
      { mod: 'reading', mode: 'reading', pool: sm.MODULE_CATEGORY_POOLS.R1_DAILY },
      { mod: 'reading', mode: 'reading', pool: sm.MODULE_CATEGORY_POOLS.R2_IELTS },
      { mod: 'listening', mode: 'listening', pool: sm.MODULE_CATEGORY_POOLS.L1_TOEIC },
      { mod: 'listening', mode: 'listening', pool: sm.MODULE_CATEGORY_POOLS.L2_CASUAL },
      { mod: 'drama', mode: 'drama', pool: sm.MODULE_CATEGORY_POOLS.D1_DRAMA }
    ];
    const picks = specs.map(sp => {
      const s = pickDailyTopicSlot({
        mode: sp.mode, pool: sp.pool, ledgerState,
        usedCategoriesToday: usedCats, usedEndingsToday: usedEnds, usedTensionsToday: usedTens, rng
      });
      return { ...sp, s };
    });
    assert.equal(new Set(picks.map(p => p.s.topicCategory)).size, 5, `Day ${date} duplicate category`);
    assert.equal(new Set(picks.map(p => p.s.endingVariant)).size, 5, `Day ${date} duplicate ending`);
    assert.equal(new Set(picks.map(p => p.s.tensionEngine)).size, 5, `Day ${date} duplicate tension`);
    for (const p of picks) {
      assert.equal(ledgerState.cooledCategories.has(p.s.topicCategory), false, `Day ${date} picked cooled ${p.s.topicCategory}`);
      ledger.recentHistory[p.mod].unshift({
        savedAt: date,
        topic_category: p.s.topicCategory,
        ending_variant: p.s.endingVariant,
        tension_engine: p.s.tensionEngine,
        topic_hook: `Hook ${date} ${p.s.topicCategory}`
      });
    }
    date = addDays(date, 1);
  }
});

test('6. Tension-ending compatibility: forced_choice blocks pragmatic_compromise, no_tension blocks botched_lesson, empty returns all', () => {
  const fcAllowed = getAllowedEndingsForTension('forced_choice', 'drama').map(e => e.id);
  assert.equal(fcAllowed.includes('pragmatic_compromise'), false);
  const lowAllowed = getAllowedEndingsForTension('no_tension', 'drama').map(e => e.id);
  assert.equal(lowAllowed.includes('botched_lesson'), false);
  const emptyReading = getAllowedEndingsForConflict(null, 'reading').map(e => e.id);
  assert.ok(emptyReading.includes('botched_lesson'));
  assert.ok(emptyReading.includes('firm_boundary'));
});

test('7. Manual --topic returns neutral custom category, empty tension/ending, and never cools anything', () => {
  const used = new Set();
  const slot = pickDailyTopicSlot({
    mode: 'reading', pool: ['science_curiosity'], usedCategoriesToday: used, manualTopic: '火車通勤與票務制度爭議'
  });
  assert.equal(slot.topicCategory, 'custom');
  assert.equal(slot.tensionEngine, '');
  assert.equal(slot.endingVariant, '');
  assert.equal(used.size, 0);

  const customLedger = {
    recentHistory: {
      reading: [{ savedAt: '2026-12-28', topic_category: 'custom', topic_hook: '火車通勤票務自訂主題', tension_engine: '', ending_variant: '' }],
      listening: [],
      drama: []
    }
  };
  const st = buildCooledCategories(customLedger, '2026-12-29');
  assert.equal(st.cooledCategories.size, 0);
  const taboo = buildRecentTabooHooks(customLedger, '2026-12-29');
  assert.equal(taboo.length, 1);
  assert.equal(taboo[0].category, 'custom');
});

test('8. 21-day retention (105 hooks, <=55 chars) & ingestBackupIntoLedger merges without wiping metadata', () => {
  const reading = [], listening = [], drama = [];
  for (let d = 0; d < 21; d++) {
    const savedAt = addDays('2026-12-29', -d);
    reading.push({ savedAt, topic_hook: `R1 day ${d} ` + 'x'.repeat(70), topic_category: 'science_curiosity' });
    reading.push({ savedAt, topic_hook: `R2 day ${d} ` + 'y'.repeat(70), topic_category: 'history_story' });
    listening.push({ savedAt, topic_hook: `L1 day ${d}`, topic_category: 'backstage_craft' });
    listening.push({ savedAt, topic_hook: `L2 day ${d}`, topic_category: 'body_fitness' });
    drama.push({ savedAt, topic_hook: `D1 day ${d}`, topic_category: 'travel_crisis' });
  }
  const hooks = buildRecentTabooHooks({ recentHistory: { reading, listening, drama } }, '2026-12-29');
  assert.equal(hooks.length, 105);
  assert.ok(hooks.every(h => h.label.length <= 55));
  assert.ok(hooks.some(h => h.date === addDays('2026-12-29', -20)));

  const ledger = {
    normKeys: [],
    recentHistory: {
      reading: [{ savedAt: '2026-12-28', topic: 'Old Title', topic_category: 'history_story', topic_hook: 'Preserved hook' }],
      listening: [],
      drama: []
    }
  };
  ingestBackupIntoLedger(ledger, {
    genHistory: {
      reading: [
        { savedAt: '2026-12-28', topic: 'Old Title' }, // duplicate -> must NOT overwrite preserved metadata
        { savedAt: '2026-12-26', topic: 'Browser Reading' }
      ]
    }
  });
  assert.equal(ledger.recentHistory.reading.length, 2);
  assert.equal(ledger.recentHistory.reading[0].topic_category, 'history_story');
  assert.equal(ledger.recentHistory.reading[0].topic_hook, 'Preserved hook');
});

test('9. Category-aligned personas: all 17 categories have >=1 frame & pickCombinatorialPersona matches category', () => {
  const sm = loadSharedMatrix();
  const rng = makeRng(777);
  for (const cat of Object.keys(sm.TOPIC_CATEGORIES)) {
    const frames = sm.SCENARIO_FRAMES.filter(f => Array.isArray(f.categories) && f.categories.includes(cat));
    assert.ok(frames.length >= 1, `Category ${cat} has no compatible SCENARIO_FRAMES`);
    const picked = pickCombinatorialPersona('', new Set(), cat, rng);
    assert.ok(picked.frameCategories.includes(cat), `Picked persona for ${cat} did not match category`);
  }
});

test('10. Prompt output, CASUAL setting freedom, daily_pack.md & line ceiling (<1100)', () => {
  const md = buildPromptMarkdown({
    date: '2026-12-29', reviewWords: ['tweak'], wordRegisters: {}, targetErrors: [], inputThemes: [],
    blockedNormKeysSample: [], strategyFlashDay: false,
    recentTabooHooks: [{ date: '2026-12-28', mod: 'drama', category: 'billing_subscription', label: 'The Bundle Trap' }],
    reading: [
      { slot: 'R1', track: 'DAILY', level: 'B1', topicCategory: 'science_curiosity', tensionEngine: 'counterintuitive_mechanism', endingVariant: 'dry_humor_open', brief: 'R1', avoidTitles: [], targetGrammar: { id: 'G20', title: 'Hedging' } },
      { slot: 'R2', track: 'IELTS', level: 'B2', topicCategory: 'real_blunder', tensionEngine: 'unintended_backfire', endingVariant: 'botched_lesson', brief: 'R2', avoidTitles: [], targetGrammar: { id: 'G04', title: 'Passive' } }
    ],
    listening: [
      { slot: 'L1', track: 'TOEIC', level: 'B1', topicCategory: 'backstage_craft', tensionEngine: 'countdown_pressure', endingVariant: 'partial_damage_control', brief: 'L1', accentPair: { locales: ['en-US', 'en-GB'] }, speakers: ['A', 'B'], settingCity: 'London', persona: 'Curator', positiveIdiomCandidates: [], avoidTitles: [], targetGrammar: { id: 'G10', title: 'SVA' } },
      { slot: 'L2', track: 'CASUAL', level: 'B2', topicCategory: 'body_fitness', tensionEngine: 'info_asymmetry', endingVariant: 'absurd_twist', brief: 'L2', accentPair: { locales: ['en-AU', 'en-US'] }, speakers: ['C', 'D'], settingCity: 'Sydney', persona: 'Friends', positiveIdiomCandidates: [], avoidTitles: [], targetGrammar: { id: 'G12', title: 'Contrast' } }
    ],
    drama: { slot: 'D1', track: 'Drama', level: 'B2', topicCategory: 'travel_crisis', tensionEngine: 'rule_loophole', endingVariant: 'firm_boundary', brief: 'D1', accentPair: { locales: ['en-GB', 'en-AU'] }, speakers: ['E', 'F'], settingCity: 'Bristol', persona: 'Agent', positiveIdiomCandidates: [], avoidTitles: [], targetGrammar: { id: 'G20', title: 'Hedging' } }
  });
  for (const token of ['Category:', 'Tension Engine:', 'Ending / Resolution Variant:', 'DO NOT REUSE', 'SHARPNESS_ANCHORS']) {
    assert.ok(md.includes(token), `Missing token in prompt: ${token}`);
  }
  assert.equal(md.includes('Daily Cafe Chat'), false, 'CASUAL format must not lock setting to cafe');
  assert.equal(md.includes('editorial_workplace'), false, 'Reading profile should neutralize workplace register');
  const dailyPromptMd = fs.readFileSync(path.join(ROOT, 'scripts', 'prompts', 'daily_pack.md'), 'utf8');
  assert.ok(dailyPromptMd.includes('QUALITY CHECK BEFORE OUTPUT'), 'daily_pack.md must include Rule 8 QUALITY CHECK BEFORE OUTPUT');
  const validatorSrc = fs.readFileSync(path.join(ROOT, 'scripts', 'validate_and_pack.mjs'), 'utf8');
  assert.equal(validatorSrc.includes('職場茶水間'), false, 'validate_and_pack.mjs must not hardcode 職場茶水間 as drama fallback track');
  const lines = fs.readFileSync(path.join(ROOT, 'scripts', 'generator_lottery.mjs'), 'utf8').split('\n').length;
  assert.ok(lines < 1100, `generator_lottery.mjs has ${lines} lines (>= 1100)`);
});

test('11. LRU weighting, recentTensions avoidance, date validation & metadata checks', () => {
  const sm = loadSharedMatrix();
  assert.equal(sm.parseUtcDateMs('2026-02-31'), null);
  assert.ok(sm.LEGACY_CATEGORY_KEYWORDS.science_curiosity.includes('壓電'));
  assert.equal(sm.LEGACY_CATEGORY_KEYWORDS.history_story.includes('1999'), false);
  assert.ok(sm.TOPIC_CATEGORIES.body_fitness.preferredModes.includes('drama'));
  assert.equal(sm.ACCENT_CULTURE_PAIRS.some(p => p.id === 'us_gb'), false);
  assert.ok(sm.ENDING_VARIANTS.find(e => e.id === 'firm_boundary').compatibleModes.includes('reading'));

  // recentTensions avoids yesterday's tension when alternatives exist
  const rng = makeRng(12345);
  const ledgerState = {
    cooledCategories: new Set(),
    recentModuleEndings: new Map([['reading', new Map()], ['listening', new Map()], ['drama', new Map()]]),
    recentTensions: new Map([['info_asymmetry', 1]]),
    categoryLastSeen: new Map([['backstage_craft', 2]])
  };
  for (let i = 0; i < 30; i++) {
    const s = pickDailyTopicSlot({
      mode: 'reading', pool: ['science_curiosity'], ledgerState,
      usedCategoriesToday: new Set(), usedEndingsToday: new Set(), usedTensionsToday: new Set(), rng
    });
    assert.notEqual(s.tensionEngine, 'info_asymmetry', 'Should avoid yesterday tension when alternatives exist');
  }
});
