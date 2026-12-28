import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  inferTopicCategory,
  getAllowedEndingsForConflict,
  buildCooledCategories,
  buildRecentTabooHooks,
  pickDailyTopicSlot,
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

test('1. SSOT integrity: 17 categories, 5 pools, 10 tensions, 7 endings, 4 anchors, legacy TOPIC_DOMAINS', () => {
  const sm = loadSharedMatrix();
  assert.equal(Object.keys(sm.TOPIC_CATEGORIES).length, 17);
  assert.equal(sm.TENSION_ENGINES.length, 10);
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

test('2. Comfort zone cooldown & weight ceilings', () => {
  const sm = loadSharedMatrix();
  assert.ok(sm.TOPIC_CATEGORIES.commute_transit.cooldownDays >= 4);
  assert.ok(sm.TOPIC_CATEGORIES.billing_subscription.cooldownDays >= 4);
  assert.ok(sm.TOPIC_CATEGORIES.office_project.cooldownDays >= 3);
  assert.ok(sm.TOPIC_CATEGORIES.community_etiquette.cooldownDays >= 3);
  for (const cat of ['commute_transit', 'billing_subscription', 'office_project', 'community_etiquette']) {
    assert.ok(sm.TOPIC_CATEGORIES[cat].weight < 0.5, `${cat} weight should be < 0.5`);
  }
});

test('3. Legacy ledger keyword inference, short-word boundary & plural fee handling', () => {
  // 'ai' must NOT falsely match 'airline', 'train', 'detail', 'wait'
  assert.equal(inferTopicCategory('Airline flight delay'), 'commute_transit');
  assert.equal(inferTopicCategory('train schedule change'), 'commute_transit');
  assert.notEqual(inferTopicCategory('Wait for detail report'), 'digital_media');
  // plural 'fees' matches billing_subscription
  assert.equal(inferTopicCategory('Hidden cancellation fees on renewal'), 'billing_subscription');
  // '小費' belongs ONLY to culture_shock, NOT billing_subscription
  assert.equal(inferTopicCategory('結帳平板要求 20% 小費的尷尬'), 'culture_shock');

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

test('4. Cross-day UTC cooldown boundaries & future date isolation', () => {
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
  assert.ok(buildCooledCategories(ledger, '2026-12-30').cooledCategories.has('commute_transit'));
  assert.ok(buildCooledCategories(ledger, '2026-12-31').cooledCategories.has('commute_transit'));
  assert.equal(buildCooledCategories(ledger, '2027-01-01').cooledCategories.has('commute_transit'), false);
  // Future item must not pollute 2026-12-29 cooldown
  assert.equal(buildCooledCategories(ledger, '2026-12-29').cooledCategories.has('science_curiosity'), false);
});

test('5. 10-day sequential simulation enforces 3-axis same-day mutex & cooldown', () => {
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
      { mod: 'reading', mode: 'reading', pool: sm.MODULE_CATEGORY_POOLS.R1_DAILY, cf: '反直覺悖論（看似省錢或有效率，實則代價高昂）' },
      { mod: 'reading', mode: 'reading', pool: sm.MODULE_CATEGORY_POOLS.R2_IELTS, cf: '系統性翻車解剖（一個小誤判如何層層放大成災難）' },
      { mod: 'listening', mode: 'listening', pool: sm.MODULE_CATEGORY_POOLS.L1_TOEIC, cf: '現場突發危機與追責（硬體/行程/庫存當場出包，雙方在止血方式上意見相反）' },
      { mod: 'listening', mode: 'listening', pool: sm.MODULE_CATEGORY_POOLS.L2_CASUAL, cf: '認知盲區被當場拆穿（一方以為佔了便宜或找了藉口，被內行細節一秒識破）' },
      { mod: 'drama', mode: 'drama', pool: sm.MODULE_CATEGORY_POOLS.D1_DRAMA, cf: '價值觀與權益正面交鋒（雙方都合規且有理，但利益直接互斥）' }
    ];
    const picks = specs.map(sp => {
      const s = pickDailyTopicSlot({
        mode: sp.mode, pool: sp.pool, conflictObj: sp.cf, ledgerState,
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

test('6. Conflict-ending tier compatibility & empty-conflict safeguard', () => {
  const lowAllowed = getAllowedEndingsForConflict('中性日常對接（輕鬆交換情報，節奏明快）', 'drama').map(e => e.id);
  assert.equal(lowAllowed.includes('botched_lesson'), false);
  // Empty / null conflictObj must return ALL compatible endings for that mode (no low restriction)
  const emptyReading = getAllowedEndingsForConflict(null, 'reading').map(e => e.id);
  assert.ok(emptyReading.includes('botched_lesson'));
  assert.ok(emptyReading.includes('unresolved_dilemma'));
});

test('7. Manual --topic / customTopic bypasses cooldown & still yields tension/ending', () => {
  const cooled = new Set(['commute_transit', 'billing_subscription', 'office_project', 'community_etiquette']);
  const slot = pickDailyTopicSlot({
    mode: 'reading', pool: ['science_curiosity'],
    ledgerState: { cooledCategories: cooled, categoryLastSeen: new Map(), recentModuleEndings: new Map() },
    manualTopic: '火車通勤與票務制度爭議'
  });
  assert.equal(slot.topicCategory, 'commute_transit');
  assert.ok(slot.tensionEngine);
  assert.ok(slot.endingVariant);
});

test('8. buildRecentTabooHooks filters >21d, deduplicates, sorts newest-first, caps 35 & 80 chars', () => {
  const items = [];
  for (let i = 0; i < 60; i++) {
    const savedAt = addDays('2026-12-29', -(i % 30));
    items.push({ savedAt, topic: `Item ${i % 40} ` + 'x'.repeat(100), topic_category: 'science_curiosity' });
  }
  const hooks = buildRecentTabooHooks({ recentHistory: { reading: items, listening: [], drama: [] } }, '2026-12-29');
  assert.ok(hooks.length <= 35);
  assert.ok(hooks.every(h => h.label.length <= 80));
  assert.ok(hooks.every(h => h.date >= addDays('2026-12-29', -21)));
  for (let i = 1; i < hooks.length; i++) {
    assert.ok(hooks[i - 1].date >= hooks[i].date, 'Hooks must be sorted newest first');
  }
  const lowers = hooks.map(h => h.label.toLowerCase());
  assert.equal(new Set(lowers).size, lowers.length, 'Hooks must be deduplicated');
});

test('9. Prompt output & daily_pack.md contain all required sections', () => {
  const md = buildPromptMarkdown({
    date: '2026-12-29', reviewWords: ['tweak'], wordRegisters: {}, targetErrors: [], inputThemes: [],
    blockedNormKeysSample: [], strategyFlashDay: false,
    recentTabooHooks: [{ date: '2026-12-28', mod: 'drama', category: 'billing_subscription', label: 'The Bundle Trap' }],
    reading: [
      { slot: 'R1', track: 'DAILY', level: 'B1', topicCategory: 'science_curiosity', tensionEngine: 'counterintuitive_mechanism', endingVariant: 'dry_humor_open', brief: 'R1', avoidTitles: [], targetGrammar: { id: 'G20', title: 'Hedging' } },
      { slot: 'R2', track: 'IELTS', level: 'B2', topicCategory: 'real_blunder', tensionEngine: 'unintended_backfire', endingVariant: 'botched_lesson', brief: 'R2', avoidTitles: [], targetGrammar: { id: 'G04', title: 'Passive' } }
    ],
    listening: [
      { slot: 'L1', track: 'TOEIC', level: 'B1', topicCategory: 'backstage_craft', tensionEngine: 'countdown_pressure', endingVariant: 'partial_damage_control', brief: 'L1', vibe: 'Urgent', accentPair: { locales: ['en-US', 'en-GB'] }, speakers: ['A', 'B'], settingCity: 'London', persona: 'Curator', positiveIdiomCandidates: [], rhythmPlan: ['open'], avoidTitles: [], targetGrammar: { id: 'G10', title: 'SVA' } },
      { slot: 'L2', track: 'CASUAL', level: 'B2', topicCategory: 'body_fitness', tensionEngine: 'info_asymmetry', endingVariant: 'absurd_twist', brief: 'L2', vibe: 'Dry', accentPair: { locales: ['en-AU', 'en-US'] }, speakers: ['C', 'D'], settingCity: 'Sydney', persona: 'Friends', positiveIdiomCandidates: [], rhythmPlan: ['open'], avoidTitles: [], targetGrammar: { id: 'G12', title: 'Contrast' } }
    ],
    drama: { slot: 'D1', track: 'Drama', level: 'B2', topicCategory: 'travel_crisis', tensionEngine: 'rule_loophole', endingVariant: 'firm_boundary', brief: 'D1', vibe: 'Tense', accentPair: { locales: ['en-GB', 'en-AU'] }, speakers: ['E', 'F'], settingCity: 'Bristol', persona: 'Agent', positiveIdiomCandidates: [], rhythmPlan: ['open'], avoidTitles: [], targetGrammar: { id: 'G20', title: 'Hedging' } }
  });
  for (const token of ['Category:', 'Tension Engine:', 'Ending / Resolution Variant:', 'DO NOT REUSE', 'SHARPNESS_ANCHORS']) {
    assert.ok(md.includes(token), `Missing token in prompt: ${token}`);
  }
  const tpl = fs.readFileSync(path.join(ROOT, 'scripts', 'prompts', 'daily_pack.md'), 'utf8');
  for (const token of ['TOPIC–VOCAB', 'DYNAMIC HOOK PROTOCOL', 'ENDING DIVERSITY', 'keys[0]']) {
    assert.ok(tpl.includes(token), `Missing token in daily_pack.md: ${token}`);
  }
});

test('10. Line ceiling guard: scripts/generator_lottery.mjs < 1100 lines', () => {
  const lines = fs.readFileSync(path.join(ROOT, 'scripts', 'generator_lottery.mjs'), 'utf8').split('\n').length;
  assert.ok(lines < 1100, `generator_lottery.mjs has ${lines} lines (>= 1100)`);
});

test('11. LRU weighting favors unseen/stale categories over freshly unlocked ones', () => {
  const rng = makeRng(12345);
  const ledgerState = {
    cooledCategories: new Set(),
    recentModuleEndings: new Map(),
    categoryLastSeen: new Map([['backstage_craft', 2]]) // just unlocked after 2-day cooldown
  };
  let unseenCount = 0;
  for (let i = 0; i < 200; i++) {
    const s = pickDailyTopicSlot({
      mode: 'reading',
      pool: ['backstage_craft', 'history_story'], // history_story unseen -> 1.8x boost
      ledgerState,
      usedCategoriesToday: new Set(),
      usedEndingsToday: new Set(),
      usedTensionsToday: new Set(),
      rng
    });
    if (s.topicCategory === 'history_story') unseenCount++;
  }
  assert.ok(unseenCount >= 115, `Expected unseen history_story to dominate >= 115/200, got ${unseenCount}`);
});

test('12. Precision polish: word boundaries, tie-break, date validation, accent dedup, metadata & manualTopic mutex', () => {
  const sm = loadSharedMatrix();

  // 1. All English keywords use word boundaries (+ plural support where listed)
  assert.equal(inferTopicCategory('railroad maintenance'), '');
  assert.equal(inferTopicCategory('scoping the draft'), '');
  assert.equal(inferTopicCategory('suburban house'), '');
  assert.equal(inferTopicCategory('damaged rails near station'), 'commute_transit');
  // Tie-break prefers shorter cooldownDays (non-comfort-zone over comfort zone)
  assert.equal(inferTopicCategory('客戶與歷史'), 'history_story');

  // 2. Removed anchor-specific/obscure keywords
  assert.equal(sm.LEGACY_CATEGORY_KEYWORDS.science_curiosity.includes('壓電'), false);
  assert.equal(sm.LEGACY_CATEGORY_KEYWORDS.science_curiosity.includes('靜電'), true);
  assert.equal(sm.LEGACY_CATEGORY_KEYWORDS.history_story.includes('1999'), false);

  // 3. No mirrored gb_us / us_gb duplicate
  assert.ok(sm.ACCENT_CULTURE_PAIRS.some(p => p.id === 'gb_us'));
  assert.equal(sm.ACCENT_CULTURE_PAIRS.some(p => p.id === 'us_gb'), false);

  // 4. recentModuleEndings only cools diffDays <= 1
  const endState = buildCooledCategories({
    recentHistory: {
      reading: [
        { savedAt: '2026-12-28', topic_category: 'science_curiosity', ending_variant: 'absurd_twist' },
        { savedAt: '2026-12-27', topic_category: 'history_story', ending_variant: 'botched_lesson' }
      ],
      listening: [],
      drama: []
    }
  }, '2026-12-29');
  assert.ok(endState.recentModuleEndings.get('reading').includes('absurd_twist'));
  assert.equal(endState.recentModuleEndings.get('reading').includes('botched_lesson'), false);

  // 5. Metadata alignment
  assert.ok(sm.TOPIC_CATEGORIES.body_fitness.preferredModes.includes('drama'));
  const firm = sm.ENDING_VARIANTS.find(e => e.id === 'firm_boundary');
  assert.equal('reading' in firm.promptRuleZh, false);

  // 6 & 7. Invalid calendar date rejected & early return on null refMs
  assert.equal(sm.parseUtcDateMs('2026-02-31'), null);
  assert.equal(sm.parseUtcDateMs('2026-02-28') !== null, true);
  assert.equal(buildCooledCategories({ recentHistory: { reading: [{ savedAt: '2026-12-28', topic_category: 'office_project' }] } }, '2026-02-31').cooledCategories.size, 0);
  assert.equal(buildRecentTabooHooks({ recentHistory: { reading: [{ savedAt: '2026-12-28', topic: 'Test' }] } }, '2026-02-31').length, 0);

  // manualTopic adds category to usedCategoriesToday
  const used = new Set();
  pickDailyTopicSlot({ mode: 'reading', pool: ['science_curiosity'], usedCategoriesToday: used, manualTopic: '火車通勤與票務爭議' });
  assert.ok(used.has('commute_transit'));
});
