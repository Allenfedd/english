#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const LEDGER_PATH = path.join(ROOT, 'scripts', 'cooling_ledger.json');
const MANIFEST_PATH = path.join(ROOT, 'data', 'manifest.json');
const PACKS_DIR = path.join(ROOT, 'data', 'packs');
const SEED_OUT_PATH = path.join(ROOT, 'scripts', 'today_seed.json');
const PROMPT_OUT_PATH = path.join(ROOT, 'scripts', 'today_prompt.md');

const SHARED_MATRIX = (() => {
  const code = fs.readFileSync(path.join(ROOT, 'js', 'shared_matrix.js'), 'utf8');
  const sandbox = { module: { exports: {} }, exports: {} };
  vm.runInNewContext(code, sandbox);
  return sandbox.DT_SHARED_MATRIX || sandbox.module.exports || {};
})();

export const LEVEL_PROFILES = (() => {
  try {
    const code = fs.readFileSync(path.join(ROOT, 'js', 'config.js'), 'utf8');
    const sandbox = { window: {} };
    vm.runInNewContext(code, sandbox);
    return sandbox.window?.DTConfig?.DEFAULT_CONFIG?.LEVEL_PROFILES || {};
  } catch {
    return {};
  }
})();

export function normalizeKey(str) {
  return String(str || '').toLowerCase().trim()
    .replace(/['’`]/g, "'")
    .replace(/[^a-z0-9\s'-]/g, '')
    .replace(/\s+/g, ' ');
}

const SYNTAX_GRAMMAR_NODES = [
  { id: 'G01', title: '五大基本骨架與受詞補語', level: 'Lv.1' },
  { id: 'G02', title: '基礎時態與進行式畫面感', level: 'Lv.1' },
  { id: 'G03', title: '完成式時間軸 (have/had + p.p.)', level: 'Lv.1' },
  { id: 'G04', title: '主動 vs. 被動語態與焦點轉換', level: 'Lv.1' },
  { id: 'G05', title: '基本關係子句 (who / which / that)', level: 'Lv.1' },
  { id: 'G06', title: '名詞子句 (that / what / whether)', level: 'Lv.1' },
  { id: 'G07', title: '不定詞 (to V) vs. 動名詞 (V-ing)', level: 'Lv.1' },
  { id: 'G08', title: '情態助動詞與語氣分寸', level: 'Lv.1' },
  { id: 'G09', title: '詞性位置秒判（名／動／形／副）', level: 'Lv.2' },
  { id: 'G10', title: '長修飾語下的主詞動詞一致', level: 'Lv.2' },
  { id: 'G11', title: '介係詞 vs. 連接詞陷阱', level: 'Lv.2' },
  { id: 'G12', title: '讓步與對比結構 (While / Whereas)', level: 'Lv.2' },
  { id: 'G13', title: '條件句與要求／建議假設語氣', level: 'Lv.2' },
  { id: 'G14', title: '比較級、倍數與程度修飾', level: 'Lv.2' },
  { id: 'G15', title: '分詞形容詞與使役動詞', level: 'Lv.2' },
  { id: 'G16', title: '平行結構與對等連接詞', level: 'Lv.2' },
  { id: 'G17', title: '動名詞片語當主詞與名詞化', level: 'Lv.3' },
  { id: 'G18', title: '分詞構句、獨立結構與 with 附帶狀況', level: 'Lv.3' },
  { id: 'G19', title: '非真實假設與遺憾語氣', level: 'Lv.3' },
  { id: 'G20', title: '學術與職場委婉語氣 (Hedging)', level: 'Lv.3' },
  { id: 'G21', title: '強調句與修辭焦點', level: 'Lv.3' },
  { id: 'G22', title: '否定副詞與強調倒裝', level: 'Lv.3' },
  { id: 'G23', title: '進階關係詞與長句銜接', level: 'Lv.3' },
  { id: 'G24', title: '口語自然省略與話語標記', level: 'Lv.3' },
  { id: 'G25', title: '間接引語與時態一致', level: 'Lv.2' },
  { id: 'G26', title: '同位語與同位語子句', level: 'Lv.3' },
  { id: 'G27', title: '插入語與語氣限定', level: 'Lv.3' }
];
const MICRO_TRAP_NODES = [
  { id: 'M01', title: '冠詞與名詞可數性', level: 'Micro' },
  { id: 'M02', title: '代名詞指代與一致性', level: 'Micro' },
  { id: 'M03', title: '介係詞語意與固定搭配', level: 'Micro' }
];
const GRAMMAR_NODES = SYNTAX_GRAMMAR_NODES; // 例行句型輪抽只抽 G01–G27
const ALL_GRAMMAR_NODES = [...SYNTAX_GRAMMAR_NODES, ...MICRO_TRAP_NODES];

const ACCENT_PAIRS = SHARED_MATRIX.ACCENT_CULTURE_PAIRS || [];
const REGIONAL_IDIOM_POOLS = SHARED_MATRIX.REGIONAL_EXPR_BANK || {};
const CULTURE_HABITS = SHARED_MATRIX.CULTURE_HABITS || {};
const SETTING_CITIES = SHARED_MATRIX.SETTING_CITIES || {};
const NAME_POOL = SHARED_MATRIX.NAME_POOL || [];
const TEMPERAMENT_PAIRS = SHARED_MATRIX.TEMPERAMENT_PAIRS || [];
const PERSONA_ARCHETYPES = SHARED_MATRIX.PERSONA_ARCHETYPES || {};
const SCENARIO_FRAMES = SHARED_MATRIX.SCENARIO_FRAMES || [];
const TURN_RHYTHM_BLUEPRINTS = SHARED_MATRIX.TURN_RHYTHM_BLUEPRINTS || [];
const TOPIC_DOMAINS = SHARED_MATRIX.TOPIC_DOMAINS || {};
const NARRATIVE_CONFLICTS = SHARED_MATRIX.NARRATIVE_CONFLICTS || {};
const VIBE_FILTERS = SHARED_MATRIX.VIBE_FILTERS || [];

function getCultureCue(locale) {
  if (Math.random() > 0.35) return ''; // ~35% subtle cue, ~65% let persona lead naturally
  const pool = CULTURE_HABITS[locale] || CULTURE_HABITS['en-US'] || [];
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : '';
}

function resolveAccentAndCity(baseAccent, sameRegion = false, recentCities = new Set()) {
  const primaryLoc = baseAccent?.locales?.[0] || 'en-US';
  const effectiveLocales = sameRegion ? [primaryLoc, primaryLoc] : (baseAccent?.locales || ['en-US', 'en-GB']);
  const primaryFlag = String(baseAccent?.label || '').split(' × ')[0] || primaryLoc;
  const accentPair = sameRegion
    ? { ...baseAccent, locales: effectiveLocales, label: `${primaryFlag}（同區雙人）` }
    : baseAccent;
  const cityPool = SETTING_CITIES[effectiveLocales[0]] || ['Seattle', 'London'];
  const freshCities = cityPool.filter(c => !recentCities.has(c));
  const poolToPick = freshCities.length ? freshCities : cityPool;
  const settingCity = poolToPick[Math.floor(Math.random() * poolToPick.length)];
  recentCities.add(settingCity);
  return { accentPair, settingCity };
}

function pickCombinatorialPersona(domainHint, usedSet) {
  const matchingFrames = SCENARIO_FRAMES.filter(f => !domainHint || f.domain === domainHint);
  const framePool = matchingFrames.length ? matchingFrames : SCENARIO_FRAMES;
  for (let attempt = 0; attempt < 25; attempt++) {
    const frame = framePool[Math.floor(Math.random() * framePool.length)];
    const rAKey = frame.roleA[Math.floor(Math.random() * frame.roleA.length)];
    const rBKey = frame.roleB[Math.floor(Math.random() * frame.roleB.length)];
    if (rAKey === rBKey) continue;
    const tPair = TEMPERAMENT_PAIRS[Math.floor(Math.random() * TEMPERAMENT_PAIRS.length)];
    const flipTemp = Math.random() < 0.5;
    const tA = flipTemp ? tPair[0] : tPair[1];
    const tB = flipTemp ? tPair[1] : tPair[0];
    const roleA = PERSONA_ARCHETYPES[rAKey] || rAKey;
    const roleB = PERSONA_ARCHETYPES[rBKey] || rBKey;
    const candidate = `${roleA}（${tA}） vs. ${roleB}（${tB}）`;
    if (!usedSet.has(candidate)) {
      usedSet.add(candidate);
      return { persona: candidate, sameRegion: !!frame.sameRegion, domain: frame.domain || domainHint || 'slang' };
    }
  }
  return {
    persona: '資深工程師（35–42歲｜講話直接不繞彎） vs. 新創 PM（28–34歲｜比較禮貌委婉）',
    sameRegion: false,
    domain: domainHint || 'workplace'
  };
}

function pickRhythmPlan() {
  return TURN_RHYTHM_BLUEPRINTS[Math.floor(Math.random() * TURN_RHYTHM_BLUEPRINTS.length)];
}

function pickRandom(arr, count = 1) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export const WAVE_MATRIX = {
  1: [
    { r1: 'B1', r2: 'B2' },
    { r1: 'B1', r2: 'B2' },
    { r1: 'B1', r2: 'B2+' },
    { r1: 'B2', r2: 'B2' }
  ],
  2: [
    { r1: 'B1', r2: 'B2' },
    { r1: 'B2', r2: 'C1' },
    { r1: 'B1', r2: 'B2+' },
    { r1: 'B2', r2: 'C1' }
  ],
  3: [
    { r1: 'B2', r2: 'B2+' },
    { r1: 'B2', r2: 'C1' },
    { r1: 'B2', r2: 'B2+' },
    { r1: 'B2+', r2: 'C1' }
  ]
};

export function getWaveLevelsForUnit(tier = 1, unitIdx = 0) {
  const t = [1, 2, 3].includes(Number(tier)) ? Number(tier) : 1;
  const row = WAVE_MATRIX[t];
  return row[((unitIdx % row.length) + row.length) % row.length];
}

export function getWeekendLevelsForTier(tier = 1) {
  const t = [1, 2, 3].includes(Number(tier)) ? Number(tier) : 1;
  if (t === 1) return { reading: 'B2', listening: 'B2' };
  if (t === 2) return { reading: 'C1', listening: 'B2' };
  return { reading: 'C1', listening: 'C1' };
}

export function getAudioDramaLevelsForUnit(tier = 1, unitIdx = 0) {
  const t = [1, 2, 3].includes(Number(tier)) ? Number(tier) : 1;
  const odd = ((unitIdx % 2) + 2) % 2 === 1;
  if (t === 1) return { l1: 'B1', l2: 'B2', d1: odd ? 'B2' : 'B1' };
  if (t === 2) return { l1: odd ? 'B2' : 'B1', l2: odd ? 'B2+' : 'B2', d1: 'B2' };
  return { l1: 'B2', l2: odd ? 'C1' : 'B2+', d1: odd ? 'B2+' : 'B2' };
}

export function assignReviewWordsByRegister(reviewWords = [], wordRegisters = {}) {
  const rw = Array.isArray(reviewWords) ? reviewWords.filter(Boolean) : [];
  const slotRw = { R1: [], R2: [], L1: [], L2: [], D1: [] };
  if (!rw.length) return slotRw;

  const regMap = (wordRegisters && typeof wordRegisters === 'object') ? wordRegisters : {};
  const hasKnownReg = rw.some(w => Boolean(regMap[normalizeKey(w)]));
  if (!hasKnownReg) {
    const pickSeq = (start, count) => {
      const out = [];
      for (let i = 0; i < count; i++) {
        if (start + i < rw.length) out.push(rw[start + i]);
        else if (out.length < Math.min(count, rw.length)) out.push(rw[(start + i) % rw.length]);
      }
      return Array.from(new Set(out));
    };
    return {
      R1: pickSeq(0, 2),
      R2: pickSeq(2, 2),
      L1: pickSeq(4, 1),
      L2: pickSeq(5, 1),
      D1: pickSeq(6, 1)
    };
  }

  const caps = { R1: 2, R2: 2, L1: 1, L2: 1, D1: 1 };
  const routeOrder = {
    '正式': ['R2', 'L1', 'R1', 'L2', 'D1'],
    '口語': ['D1', 'L2', 'R1', 'L1', 'R2'],
    '通用': ['R1', 'R2', 'L1', 'L2', 'D1']
  };
  for (const w of rw) {
    const reg = regMap[normalizeKey(w)] || '通用';
    const order = routeOrder[reg] || routeOrder['通用'];
    const targetSlot = order.find(sl => slotRw[sl].length < caps[sl]);
    if (targetSlot && !slotRw[targetSlot].includes(w)) {
      slotRw[targetSlot].push(w);
    }
  }
  return slotRw;
}

export function ingestStatePayloadIntoLedger(ledger, payload) {
  if (!payload || typeof payload !== 'object') return false;
  const keySet = new Set((ledger.normKeys || []).map(normalizeKey).filter(Boolean));
  if (!ledger.wordRegisters || typeof ledger.wordRegisters !== 'object') ledger.wordRegisters = {};
  const extraKeys = Array.isArray(payload.extraNormKeys) ? payload.extraNormKeys : [];
  extraKeys.forEach(raw => {
    const k = normalizeKey(raw);
    if (k) keySet.add(k);
  });
  if (Array.isArray(payload.words)) {
    payload.words.forEach(w => {
      const k = normalizeKey(w?.normKey || w?.word || '');
      if (k) {
        keySet.add(k);
        if (w?.register && ['口語', '通用', '正式'].includes(w.register)) {
          ledger.wordRegisters[k] = w.register;
        }
      }
    });
  }
  ledger.normKeys = Array.from(keySet);
  if (payload.grammarMapState && typeof payload.grammarMapState === 'object') {
    ledger.grammarMapState = payload.grammarMapState;
  }
  if (payload.grammarStats && typeof payload.grammarStats === 'object') {
    ledger.grammarStats = payload.grammarStats;
  }
  if (Array.isArray(payload.targetErrors)) {
    ledger.targetErrors = payload.targetErrors.slice(0, 6);
  }
  if (Array.isArray(payload.dueChunks)) {
    ledger.dueChunks = payload.dueChunks.slice(0, 8);
  }
  if (Array.isArray(payload.inputThemes)) {
    ledger.inputThemes = payload.inputThemes.slice(0, 3);
  }
  if ([1, 2, 3].includes(Number(payload.difficultyTier))) {
    ledger.difficultyTier = Number(payload.difficultyTier);
  }
  if (payload.strategyWeek && typeof payload.strategyWeek === 'object' && payload.strategyWeek.card_id) {
    ledger.strategyWeek = {
      card_id: String(payload.strategyWeek.card_id).trim(),
      q_type: String(payload.strategyWeek.q_type || '').trim(),
      target_exam: String(payload.strategyWeek.target_exam || 'both').trim(),
      weak_traps: Array.isArray(payload.strategyWeek.weak_traps) ? payload.strategyWeek.weak_traps.slice(0, 3) : []
    };
  }
  return true;
}

export function decideStrategyFlashDay(ledger, todayStr) {
  const log = Array.isArray(ledger?.strategyFlashLog) ? ledger.strategyFlashLog : [];
  const todayMs = Date.parse(`${String(todayStr).slice(0, 10)}T12:00:00Z`);
  if (!Number.isFinite(todayMs)) return false;
  const recent7 = log.filter(d => {
    const ms = Date.parse(`${String(d).slice(0, 10)}T12:00:00Z`);
    if (!Number.isFinite(ms)) return false;
    const diff = Math.floor((todayMs - ms) / 86400000);
    return diff >= 0 && diff < 7;
  });
  if (recent7.includes(todayStr)) return true;
  if (recent7.length >= 2) return false;
  const tooClose = recent7.some(d => {
    const ms = Date.parse(`${String(d).slice(0, 10)}T12:00:00Z`);
    return Math.abs(Math.floor((todayMs - ms) / 86400000)) < 2;
  });
  return !tooClose;
}

function ingestBackupIntoLedger(ledger, backupPath) {
  const backup = readJsonSafe(backupPath, null);
  if (!backup) return;
  ingestStatePayloadIntoLedger(ledger, {
    words: backup.words,
    grammarMapState: backup._vaults?.dt_grammar_map_state || backup.grammarMapState,
    grammarStats: backup.grammarStats
  });
  const gh = backup._vaults?.dt_gen_history || backup.genHistory;
  if (gh && typeof gh === 'object') {
    ['reading', 'listening', 'drama'].forEach(mod => {
      if (Array.isArray(gh[mod]) && gh[mod].length) {
        ledger.recentHistory[mod] = gh[mod].slice(0, 20);
      }
    });
  }
}

function main() {
  const args = process.argv.slice(2);
  const importIdx = args.indexOf('--import-backup');
  const importStateIdx = args.indexOf('--import-state');
  const ledger = readJsonSafe(LEDGER_PATH, {
    version: 1,
    lastUpdated: null,
    normKeys: [],
    recentHistory: { reading: [], listening: [], drama: [] },
    grammarMapState: {},
    grammarStats: {}
  });

  if (importIdx !== -1 && args[importIdx + 1]) {
    ingestBackupIntoLedger(ledger, path.resolve(args[importIdx + 1]));
    ledger.lastUpdated = new Date().toISOString();
    fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2));
  }
  if (importStateIdx !== -1 && args[importStateIdx + 1]) {
    const rawArg = args[importStateIdx + 1];
    let parsed = null;
    if (rawArg.trim().startsWith('{')) {
      try { parsed = JSON.parse(rawArg); } catch {}
    } else {
      parsed = readJsonSafe(path.resolve(rawArg), null);
    }
    if (ingestStatePayloadIntoLedger(ledger, parsed)) {
      ledger.lastUpdated = new Date().toISOString();
      fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2));
    }
  }

  // Also scan existing data/packs/*.json for absolute normKey dedup & register map
  const normKeySet = new Set((ledger.normKeys || []).map(normalizeKey).filter(Boolean));
  const wordRegisterMap = { ...(ledger.wordRegisters || {}) };
  if (fs.existsSync(PACKS_DIR)) {
    for (const fname of fs.readdirSync(PACKS_DIR)) {
      if (!fname.endsWith('.json')) continue;
      const pack = readJsonSafe(path.join(PACKS_DIR, fname), null);
      if (!pack) continue;
      (pack.words || []).forEach(w => {
        const k = normalizeKey(w?.normKey || w?.word || '');
        if (k) {
          normKeySet.add(k);
          if (w?.register && ['口語', '通用', '正式'].includes(w.register)) {
            wordRegisterMap[k] = w.register;
          }
        }
      });
    }
  }
  ledger.wordRegisters = wordRegisterMap;

  // Grammar priority & rolling 4-unit plannedQueue
  const mapState = ledger.grammarMapState || {};
  const blindNodes = GRAMMAR_NODES.filter(n => mapState[n.id]?.blindspot);
  const unseenNodes = GRAMMAR_NODES.filter(n => !mapState[n.id] || mapState[n.id].status === 'unseen');
  const grammarPool = blindNodes.length >= 3 ? blindNodes : (unseenNodes.length >= 3 ? unseenNodes : GRAMMAR_NODES);
  const examAccents = ACCENT_PAIRS.filter(a => a.examSafe);
  const casualAccents = ACCENT_PAIRS;

  const isWeekend = args.includes('--weekend');
  const tierIdx = args.indexOf('--tier');
  const difficultyTier = (tierIdx !== -1 && [1, 2, 3].includes(Number(args[tierIdx + 1])))
    ? Number(args[tierIdx + 1])
    : ([1, 2, 3].includes(Number(ledger.difficultyTier)) ? Number(ledger.difficultyTier) : 1);
  const topicIdx = args.indexOf('--topic');
  const customTopic = (topicIdx !== -1 && args[topicIdx + 1]) ? String(args[topicIdx + 1]).trim() : '';
  const today = new Date().toISOString().slice(0, 10);

  const buildReviewWords = (pool, dueChunks, count = 7) => {
    const out = [];
    const seen = new Set();
    for (const c of (dueChunks || [])) {
      const k = normalizeKey(c);
      if (k && !seen.has(k)) { seen.add(k); out.push(c); }
      if (out.length >= Math.min(4, count)) break;
    }
    const candidates = pool.filter(w => !seen.has(w));
    for (const w of pickRandom(candidates, Math.max(0, count - out.length))) {
      out.push(w);
    }
    return out.slice(0, count);
  };

  if (!Array.isArray(ledger.plannedQueue)) ledger.plannedQueue = [];
  if (!isWeekend) {
    const recentWords = Array.from(normKeySet);
    if (ledger.plannedQueue.length === 0) {
      const domainsCycle = pickRandom(['slang', 'workplace', 'culture'], 3);
      for (let q = 0; q < 4; q++) {
        const qGrammar = pickRandom(grammarPool, 4).map(g => g.id);
        const l1a = pickRandom(examAccents, 1)[0];
        const l2Pool = casualAccents.filter(a => a.id !== l1a.id);
        const l2a = pickRandom(l2Pool.length ? l2Pool : casualAccents, 1)[0];
        const da = pickRandom(casualAccents, 1)[0];
        const wave = getWaveLevelsForUnit(difficultyTier, q);
        const adLv = getAudioDramaLevelsForUnit(difficultyTier, q);
        ledger.plannedQueue.push({
          unitId: `u_${today.replace(/-/g, '')}_${q + 1}`,
          unitIdx: q,
          r1Level: wave.r1,
          r2Level: wave.r2,
          l1Level: adLv.l1,
          l2Level: adLv.l2,
          d1Level: adLv.d1,
          grammarIds: qGrammar,
          dramaDomain: domainsCycle[q % domainsCycle.length],
          l1AccentId: l1a.id,
          l2AccentId: l2a.id,
          dramaAccentId: da.id,
          recycleWords: buildReviewWords(recentWords, ledger.dueChunks || [], 7)
        });
      }
    }
    // Blindspot & targetErrors priority jump-the-line + dynamic dueChunks refresh on front unit
    const currentUnit = ledger.plannedQueue[0];
    if (currentUnit) {
      const errGids = (ledger.targetErrors || []).map(e => e.grammar_id).filter(Boolean);
      const blindIds = blindNodes.map(n => n.id);
      if (errGids.length || blindIds.length) {
        const merged = Array.from(new Set([...errGids, ...blindIds, ...(currentUnit.grammarIds || [])]));
        currentUnit.grammarIds = merged.slice(0, 4);
      }
      currentUnit.recycleWords = buildReviewWords(recentWords, ledger.dueChunks || [], 7);
    }
    ledger.lastUpdated = new Date().toISOString();
    fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2));
  }

  const activeUnit = !isWeekend ? ledger.plannedQueue[0] : null;
  const resolveGrammarById = (id, fallback) => ALL_GRAMMAR_NODES.find(n => n.id === id) || fallback;
  const pickedGrammar = activeUnit && Array.isArray(activeUnit.grammarIds) && activeUnit.grammarIds.length >= 4
    ? activeUnit.grammarIds.slice(0, 4).map((id, i) => resolveGrammarById(id, grammarPool[i % grammarPool.length]))
    : pickRandom(grammarPool, 4);

  const recentAllChars = new Set();
  const recentPersonas = new Set();
  const recentCities = new Set();
  const recentVibes = new Set();
  const recentAngles = new Set();
  const recentIdioms = new Set();
  const recentTitles = { reading: [], listening: [], drama: [] };
  ['reading', 'listening', 'drama'].forEach(mod => {
    const list = (ledger.recentHistory?.[mod] || []).slice(0, 8);
    list.forEach(item => {
      if (item?.topic) recentTitles[mod].push(item.topic);
      if (item?.topic_angle) recentAngles.add(item.topic_angle);
      if (item?.persona_dynamic) recentPersonas.add(item.persona_dynamic);
      if (item?.setting_city) recentCities.add(item.setting_city);
      if (item?.vibe) recentVibes.add(item.vibe);
      (item?.characters || []).forEach(c => recentAllChars.add(c));
      (item?.regional_idioms || []).forEach(idExpr => recentIdioms.add(String(idExpr).replace(/\s*\([^)]*\)\s*$/, '').trim()));
    });
  });

  const freshNames = NAME_POOL.filter(n => !recentAllChars.has(n));
  const namePoolToUse = freshNames.length >= 8 ? freshNames : NAME_POOL;
  const names = pickRandom(namePoolToUse, 8);

  const dramaDomain = (activeUnit && activeUnit.dramaDomain) || pickRandom(['slang', 'workplace', 'culture'], 1)[0];
  const usedPersonas = new Set(recentPersonas);
  const personas = [
    pickCombinatorialPersona('workplace', usedPersonas),
    pickCombinatorialPersona('slang', usedPersonas),
    pickCombinatorialPersona(dramaDomain, usedPersonas)
  ];

  const listen1BaseAccent = (activeUnit && examAccents.find(a => a.id === activeUnit.l1AccentId)) || pickRandom(examAccents, 1)[0];
  const listen2BaseAccent = (activeUnit && casualAccents.find(a => a.id === activeUnit.l2AccentId && a.id !== listen1BaseAccent.id))
    || pickRandom(casualAccents.filter(a => a.id !== listen1BaseAccent.id), 1)[0];
  const dramaBaseAccent = (activeUnit && casualAccents.find(a => a.id === activeUnit.dramaAccentId)) || pickRandom(casualAccents, 1)[0];

  const l1Resolved = resolveAccentAndCity(listen1BaseAccent, personas[0].sameRegion, recentCities);
  const l2Resolved = resolveAccentAndCity(listen2BaseAccent, personas[1].sameRegion, recentCities);
  const d1Resolved = resolveAccentAndCity(dramaBaseAccent, personas[2].sameRegion, recentCities);

  const pickFreshTopic = (domainPool) => {
    const fresh = domainPool.filter(t => !recentAngles.has(t));
    const chosen = pickRandom(fresh.length ? fresh : domainPool, 1)[0];
    recentAngles.add(chosen);
    return chosen;
  };

  const pickVibeLabel = () => {
    const fresh = VIBE_FILTERS.filter(v => !recentVibes.has(v.label) && !recentVibes.has(v.id));
    const v = pickRandom(fresh.length ? fresh : VIBE_FILTERS, 1)[0];
    const lbl = v?.label || String(v || '');
    recentVibes.add(lbl);
    return lbl;
  };

  const getIdiomsForLocales = (locales) => {
    const pool = Array.from(new Set(locales)).flatMap(loc => (REGIONAL_IDIOM_POOLS[loc] || []).map(expr => ({ raw: expr, label: `${expr} (${loc})` })));
    const fresh = pool.filter(item => !recentIdioms.has(item.raw));
    const usePool = fresh.length >= 4 ? fresh : pool;
    return pickRandom(usePool, 4).map(x => {
      recentIdioms.add(x.raw);
      return x.label;
    });
  };

  const usedConflicts = new Set();
  const pickNarrativeConflict = (kind) => {
    const pool = Array.isArray(NARRATIVE_CONFLICTS[kind]) ? NARRATIVE_CONFLICTS[kind] : [];
    if (!pool.length) return '';
    const fresh = pool.filter(c => !usedConflicts.has(c));
    const chosen = pickRandom(fresh.length ? fresh : pool, 1)[0] || '';
    if (chosen) usedConflicts.add(chosen);
    return chosen;
  };

  if (isWeekend) {
    const wkLevels = getWeekendLevelsForTier(difficultyTier);
    const readType = Math.random() < 0.5 ? 'ielts_long' : 'toeic_multi';
    const listenRoll = Math.random();
    const listenType = listenRoll < 0.34 ? 'ielts_monologue' : (listenRoll < 0.67 ? 'ielts_long' : 'toeic_sets');
    const weekendNews = Math.random() < 0.35;
    const weekReviewWords = buildReviewWords(Array.from(normKeySet), ledger.dueChunks || [], 7);
    const weekendSeed = {
      mode: 'weekend',
      date: today,
      difficultyTier,
      ...(customTopic ? { customTopic } : {}),
      weekReviewWords,
      targetErrors: (ledger.targetErrors || []).slice(0, 4),
      strategyWeek: ledger.strategyWeek || {
        card_id: readType === 'ielts_long' ? 'I-R-01' : 'T-P7-01',
        q_type: readType === 'ielts_long' ? 'TFNG' : 'paraphrase',
        weak_traps: []
      },
      longReading: {
        slot: 'W_READ',
        examType: readType,
        level: wkLevels.reading,
        time_limit_min: 20,
        useNews: customTopic ? false : weekendNews,
        ...(customTopic ? { customTopic } : {}),
        topicAngle: customTopic || pickFreshTopic([...TOPIC_DOMAINS.culture, ...TOPIC_DOMAINS.workplace]),
        narrativeConflict: customTopic ? '' : pickNarrativeConflict('reading'),
        targetGrammar: pickedGrammar[0],
        avoidTitles: recentTitles.reading.slice(0, 6)
      },
      longListening: {
        slot: 'W_LISTEN',
        examType: listenType,
        level: wkLevels.listening,
        accentPair: l1Resolved.accentPair,
        settingCity: customTopic ? '' : l1Resolved.settingCity,
        speakers: listenType === 'ielts_monologue' ? [names[0]] : [names[0], names[1], names[2]],
        persona: customTopic ? '' : personas[0].persona,
        cultureCues: customTopic ? [] : [getCultureCue(l1Resolved.accentPair.locales[0]), getCultureCue(l1Resolved.accentPair.locales[1])],
        vibe: customTopic ? '' : pickVibeLabel(),
        positiveIdiomCandidates: customTopic ? [] : getIdiomsForLocales(l1Resolved.accentPair.locales),
        ...(customTopic ? { customTopic } : {}),
        topicAngle: customTopic || pickFreshTopic([...TOPIC_DOMAINS.workplace, ...TOPIC_DOMAINS.culture]),
        narrativeConflict: customTopic ? '' : pickNarrativeConflict('listening'),
        targetGrammar: pickedGrammar[1],
        avoidTitles: recentTitles.listening.slice(0, 6)
      }
    };
    fs.writeFileSync(SEED_OUT_PATH, JSON.stringify(weekendSeed, null, 2));
    fs.writeFileSync(PROMPT_OUT_PATH, buildWeekendPromptMarkdown(weekendSeed));
    console.log(`Generated WEEKEND seed for ${today} (Tier ${difficultyTier}) -> ${SEED_OUT_PATH}`);
    console.log(`Generated WEEKEND prompt -> ${PROMPT_OUT_PATH}`);
    console.log(`Weekend Reading: ${readType} (${wkLevels.reading}) | Weekend Listening: ${listenType} (${wkLevels.listening})`);
    return;
  }

  // Random news lottery: ~30% chance one reading slot uses recent 7-14 day real-world news
  const newsRoll = Math.random();
  const r1UseNews = customTopic ? false : newsRoll < 0.15;
  const r2UseNews = newsRoll >= 0.15 && newsRoll < 0.30;

  const domainZh = { workplace: '職場', slang: '日常', culture: '文化' };
  const r1Topic = customTopic || pickFreshTopic(TOPIC_DOMAINS.culture);
  const r2Topic = pickFreshTopic(TOPIC_DOMAINS.workplace);
  const l1Topic = pickFreshTopic(TOPIC_DOMAINS.workplace);
  const l2Topic = pickFreshTopic(TOPIC_DOMAINS.slang);
  const d1Topic = pickFreshTopic(TOPIC_DOMAINS[dramaDomain] || TOPIC_DOMAINS.slang);

  const waveLvl = activeUnit?.r1Level && activeUnit?.r2Level
    ? { r1: activeUnit.r1Level, r2: activeUnit.r2Level }
    : getWaveLevelsForUnit(difficultyTier, 0);
  const adLvl = activeUnit?.l1Level && activeUnit?.l2Level && activeUnit?.d1Level
    ? { l1: activeUnit.l1Level, l2: activeUnit.l2Level, d1: activeUnit.d1Level }
    : getAudioDramaLevelsForUnit(difficultyTier, activeUnit?.unitIdx ?? 0);
  const reviewWords = (activeUnit?.recycleWords && activeUnit.recycleWords.length)
    ? activeUnit.recycleWords
    : buildReviewWords(Array.from(normKeySet), ledger.dueChunks || [], 7);

  const seed = {
    mode: 'daily',
    date: today,
    difficultyTier,
    ...(customTopic ? { customTopic } : {}),
    reviewWords,
    wordRegisters: reviewWords.reduce((acc, w) => {
      const k = normalizeKey(w);
      if (k && wordRegisterMap[k]) acc[k] = wordRegisterMap[k];
      return acc;
    }, {}),
    targetErrors: (ledger.targetErrors || []).slice(0, 4),
    inputThemes: (ledger.inputThemes || []).slice(0, 3),
    plannedUnit: activeUnit ? { unitId: activeUnit.unitId, queueRemaining: ledger.plannedQueue.length, recycleWords: reviewWords } : null,
    reading: [
      {
        slot: 'R1',
        track: 'DAILY',
        level: waveLvl.r1,
        domain: 'culture',
        useNews: r1UseNews,
        ...(customTopic ? { customTopic } : {}),
        newsOutletPref: r1UseNews ? 'NPR, The New York Times (Lifestyle / Culture), The Atlantic, or The New Yorker' : '',
        topicAngle: r1Topic,
        narrativeConflict: customTopic ? '' : pickNarrativeConflict('reading'),
        targetGrammar: pickedGrammar[0],
        avoidTitles: recentTitles.reading.slice(0, 5),
        brief: `[${customTopic ? '自訂' : '文化'}] ${r1UseNews ? '近 7–14 天國際新聞' : r1Topic}（${pickedGrammar[0].id} · ${waveLvl.r1}）`
      },
      {
        slot: 'R2',
        track: 'IELTS',
        level: waveLvl.r2,
        domain: 'workplace',
        useNews: r2UseNews,
        newsOutletPref: r2UseNews ? 'The Economist, The Guardian, The Conversation, or BBC News (Science / Technology / Environment)' : '',
        topicAngle: r2Topic,
        narrativeConflict: pickNarrativeConflict('reading'),
        targetGrammar: pickedGrammar[1],
        avoidTitles: recentTitles.reading.slice(0, 5),
        brief: `[職場] ${r2UseNews ? '近 7–14 天科技經濟新聞' : r2Topic}（${pickedGrammar[1].id} · ${waveLvl.r2}）`
      }
    ],
    listening: [
      {
        slot: 'L1',
        track: 'TOEIC',
        level: adLvl.l1,
        domain: 'workplace',
        topicAngle: l1Topic,
        narrativeConflict: pickNarrativeConflict('listening'),
        accentPair: l1Resolved.accentPair,
        settingCity: l1Resolved.settingCity,
        speakers: [names[0], names[1]],
        persona: personas[0].persona,
        cultureCues: [getCultureCue(l1Resolved.accentPair.locales[0]), getCultureCue(l1Resolved.accentPair.locales[1])],
        vibe: pickVibeLabel(),
        positiveIdiomCandidates: getIdiomsForLocales(l1Resolved.accentPair.locales),
        targetGrammar: pickedGrammar[2],
        avoidTitles: recentTitles.listening.slice(0, 5),
        rhythmPlan: pickRhythmPlan(),
        brief: `[職場] ${l1Resolved.accentPair.label}（${l1Resolved.settingCity}） ｜ ${personas[0].persona} ｜ 主題：${l1Topic}（${adLvl.l1}）`
      },
      {
        slot: 'L2',
        track: 'CASUAL',
        level: adLvl.l2,
        domain: 'slang',
        topicAngle: l2Topic,
        narrativeConflict: pickNarrativeConflict('listening'),
        accentPair: l2Resolved.accentPair,
        settingCity: l2Resolved.settingCity,
        speakers: [names[2], names[3]],
        persona: personas[1].persona,
        cultureCues: [getCultureCue(l2Resolved.accentPair.locales[0]), getCultureCue(l2Resolved.accentPair.locales[1])],
        vibe: pickVibeLabel(),
        positiveIdiomCandidates: getIdiomsForLocales(l2Resolved.accentPair.locales),
        targetGrammar: pickedGrammar[3],
        avoidTitles: recentTitles.listening.slice(0, 5),
        rhythmPlan: pickRhythmPlan(),
        brief: `[日常] ${l2Resolved.accentPair.label}（${l2Resolved.settingCity}） ｜ ${personas[1].persona} ｜ 主題：${l2Topic}（${adLvl.l2}）`
      }
    ],
    drama: {
      slot: 'D1',
      track: '職場／生活微短劇',
      level: adLvl.d1,
      domain: dramaDomain,
      topicAngle: d1Topic,
      narrativeConflict: pickNarrativeConflict('drama'),
      accentPair: d1Resolved.accentPair,
      settingCity: d1Resolved.settingCity,
      speakers: [names[4], names[5]],
      persona: personas[2].persona,
      cultureCues: [getCultureCue(d1Resolved.accentPair.locales[0]), getCultureCue(d1Resolved.accentPair.locales[1])],
      vibe: pickVibeLabel(),
      positiveIdiomCandidates: getIdiomsForLocales(d1Resolved.accentPair.locales),
      targetGrammar: pickedGrammar[0],
      avoidTitles: recentTitles.drama.slice(0, 5),
      rhythmPlan: pickRhythmPlan(),
      brief: `[${domainZh[dramaDomain] || '綜合'}] ${d1Resolved.accentPair.label}（${d1Resolved.settingCity}） ｜ ${personas[2].persona} ｜ 主題：${d1Topic}（${adLvl.d1}）`
    },
    strategyWeek: ledger.strategyWeek || { card_id: 'I-R-01', q_type: 'TFNG', weak_traps: [] },
    strategyFlashDay: decideStrategyFlashDay(ledger, today),
    blockedNormKeysCount: normKeySet.size,
    blockedNormKeysSample: Array.from(normKeySet).slice(-120)
  };

  if (seed.strategyFlashDay) {
    ledger.strategyFlashLog = Array.from(new Set([...(ledger.strategyFlashLog || []), today])).slice(-14);
    fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2));
  }
  fs.writeFileSync(SEED_OUT_PATH, JSON.stringify(seed, null, 2));
  const promptMd = buildPromptMarkdown(seed);
  fs.writeFileSync(PROMPT_OUT_PATH, promptMd);
  console.log(`Generated seed for ${today} -> ${SEED_OUT_PATH}`);
  console.log(`Generated prompt -> ${PROMPT_OUT_PATH}`);
  console.log(`Blocked normKeys in ledger: ${normKeySet.size}`);
  console.log(`Grammar targets: ${pickedGrammar.map(g => `${g.id}(${g.title})`).join(', ')}`);
  console.log(`Drama brief: ${seed.drama.brief}`);
}

function buildPromptMarkdown(seed) {
  const avoidWords = seed.blockedNormKeysSample.length
    ? seed.blockedNormKeysSample.join(', ')
    : '(none yet)';

  const FALLBACK_LEVEL_PROFILES = {
    'A2+': { wordRange: [120, 180], sentenceWordsTarget: [8, 13], register: 'everyday_clear', maxHighValuePhrasalVerbs: 1, allowRegionalSlang: false },
    B1: { wordRange: [260, 350], sentenceWordsTarget: [12, 18], register: 'general_workplace', maxHighValuePhrasalVerbs: 3, allowRegionalSlang: true },
    B2: { wordRange: [350, 480], sentenceWordsTarget: [15, 24], register: 'editorial_workplace', maxHighValuePhrasalVerbs: 4, allowRegionalSlang: true },
    'B2+': { wordRange: [350, 480], sentenceWordsTarget: [16, 25], register: 'editorial_workplace', maxHighValuePhrasalVerbs: 5, allowRegionalSlang: true },
    C1: { wordRange: [450, 600], sentenceWordsTarget: [17, 26], register: 'academic_nuanced', maxHighValuePhrasalVerbs: 5, allowRegionalSlang: true },
    C1_PRO: { wordRange: [450, 600], sentenceWordsTarget: [18, 28], register: 'ielts_high_band', maxHighValuePhrasalVerbs: 6, allowRegionalSlang: true }
  };
  const resolveLevelSpec = (lvl) => LEVEL_PROFILES[lvl] || FALLBACK_LEVEL_PROFILES[lvl] || FALLBACK_LEVEL_PROFILES.B2;

  // Register-aware pre-assignment of reviewWords across slots: R1(2), R2(2), L1(1), L2(1), D1(1)
  const rw = Array.isArray(seed.reviewWords) ? seed.reviewWords.filter(Boolean) : [];
  const slotRw = assignReviewWordsByRegister(rw, seed.wordRegisters || {});

  const readingStyleMap = {
    DAILY: 'Style: engaging modern lifestyle/tech/culture newsletter essay written like The Atlantic, The Economist, or a witty Substack column (natural phrasing, vivid idioms, zero textbook stiffness). Questions: 2-3 engaging comprehension MC questions testing main idea and nuance.',
    IELTS: 'Style: IELTS Academic/General reading passage with clear argumentative structure. Questions: 3 questions including at least 1 TFNG (TRUE/FALSE/NOT GIVEN) and paraphrase traps.',
    TOEIC: 'Style: realistic international business memo/announcement/report. Questions: 3 TOEIC Part 7 MC questions testing inference and paraphrase.'
  };

  const resolveConflictLine = (item, kind, idx = 0) => {
    if (item?.customTopic) return '';
    const pool = Array.isArray(NARRATIVE_CONFLICTS[kind]) ? NARRATIVE_CONFLICTS[kind] : [];
    const cf = item?.narrativeConflict || (pool.length ? pool[idx % pool.length] : '');
    return cf ? `\n- Narrative Tension / Conflict Frame: ${cf}` : '';
  };

  const readingPrompts = seed.reading.map((r, idx) => {
    const lSpec = resolveLevelSpec(r.level);
    const wordRange = Array.isArray(lSpec.wordRange) ? `${lSpec.wordRange[0]}-${lSpec.wordRange[1]}` : '350-480';
    const sentRange = Array.isArray(lSpec.sentenceWordsTarget) ? `${lSpec.sentenceWordsTarget[0]}-${lSpec.sentenceWordsTarget[1]}` : '15-24';
    const styleRule = readingStyleMap[r.track] || readingStyleMap.DAILY;
    const conflictLine = resolveConflictLine(r, 'reading', idx);
    const profileLine = `\n- CEFR Profile (from config.js): avg sentence length ~${sentRange} words · register \`${lSpec.register || 'editorial_workplace'}\` · max phrasal verbs ${lSpec.maxHighValuePhrasalVerbs ?? 4}`;
    const focusBlock = r.customTopic
      ? `\n- **STRICT TOPIC FOCUS**: Ground this slot strictly in real-world facts and trade-offs of "${r.customTopic}". Do NOT invent unrelated cities or café dramas.`
      : '';
    const newsBlock = r.useNews
      ? `\n- **NEWS MODE: ON** (Search recent real-world English news from the last 7-14 days; prefer ${r.newsOutletPref}; ground the passage in 5-7 verified facts with date, outlet, and concrete numbers—never invent dates/events).`
      : '';
    const assignedRw = slotRw[idx === 0 ? 'R1' : 'R2'] || [];
    const rwLine = assignedRw.length
      ? `\n- **Required Spiral Review Words (weave naturally & list in \`review_hits[]\`)**: ${assignedRw.join(', ')}`
      : '';
    return `### ${r.slot} (${r.track} · ${r.level} · **${wordRange} words**)
- Topic / Angle: ${r.topicAngle}${conflictLine}${focusBlock}${profileLine}
- Target Grammar Node: ${r.targetGrammar.id} (${r.targetGrammar.title})
- Avoid Overlapping Recent Titles: ${r.avoidTitles.length ? r.avoidTitles.join(' | ') : '(none)'}${newsBlock}${rwLine}
- Instruction:
  Generate a ${r.track} reading passage (${r.level} level, STRICTLY **${wordRange} words**, 3-4 paragraphs).
  ${styleRule}
  ${r.useNews ? 'Base the passage on verified recent news facts (last 7-14 days) retrieved via web search.' : `Ground the angle in "${r.topicAngle}"`} and naturally illustrate [${r.targetGrammar.id}] ${r.targetGrammar.title}.`;
  }).join('\n\n');

  const listeningFormatMap = {
    TOEIC: 'Format: TOEIC Part 3 dialogue (4 segments, ~60-80 words each) with 3 challenging MC questions testing paraphrase & trap reversal (wrong options must reference details mentioned in the audio that were corrected or rejected).',
    IELTS: 'Format: IELTS Section 3 academic discussion (5 segments, ~65-90 words each) with bullet-note completion (4 blanks, 1-word answers, with classic IELTS distractor/self-correction traps).',
    CASUAL: 'Format: Authentic native speaker Casual Podcast / Daily Cafe Chat (4 natural podcast/cafe segments, ~45-55 words each, with 4-5 dictation blanks). Put key spoken phrasal verbs / linked chunks into ielts_notes.bullets blanks, linking/idiom/nuance tips in xray_highlights ("trap" for reductions, "signpost" for transitions, "paraphrase" for idioms), and 2-3 MC questions in "toeic_questions" (0-based "answerIndex").'
  };

  const listeningPrompts = seed.listening.map((l, idx) => {
    const formatRule = listeningFormatMap[l.track] || listeningFormatMap.CASUAL;
    const conflictLine = resolveConflictLine(l, 'listening', idx);
    const cueParts = [
      l.cultureCues?.[0] ? `${l.speakers[0]} (${l.cultureCues[0]})` : '',
      l.cultureCues?.[1] ? `${l.speakers[1]} (${l.cultureCues[1]})` : ''
    ].filter(Boolean);
    const cueLine = cueParts.length ? `\n- Subtle Communication Style (optional, avoid national stereotypes): ${cueParts.join(' | ')}` : '';
    const assignedRw = slotRw[idx === 0 ? 'L1' : 'L2'] || [];
    const rwLine = assignedRw.length
      ? `\n- **Required Spiral Review Word (weave naturally & list in \`review_hits[]\`)**: ${assignedRw.join(', ')}`
      : '';
    return `### ${l.slot} (${l.track} · ${l.level})
- Speakers & Accents: ${l.speakers[0]} (${l.accentPair.locales[0]}) & ${l.speakers[1]} (${l.accentPair.locales[1]})
- Setting / City: ${l.settingCity} (ground everyday details in this city naturally)
- Persona Dynamic: ${l.persona}${cueLine}
- Vibe: ${l.vibe}
- Topic / Angle: ${l.topicAngle}${conflictLine}
- Positive Regional Idiom Candidates (pick 1-2 if natural, optional): ${l.positiveIdiomCandidates.join(' | ')}
- Target Grammar Node: ${l.targetGrammar.id} (${l.targetGrammar.title})
- Conversational Move Blueprint: ${(l.rhythmPlan || []).join(' | ')}
- Avoid Overlapping Recent Titles: ${l.avoidTitles.length ? l.avoidTitles.join(' | ') : '(none)'}${rwLine}
- Instruction:
  Generate a realistic ${l.track} listening dialogue (${l.level} level) between ${l.speakers[0]} and ${l.speakers[1]}.
  ${formatRule}
  Ground in "${l.topicAngle}" (${l.persona}, ${l.vibe}) and naturally weave in [${l.targetGrammar.id}] ${l.targetGrammar.title}.`;
  }).join('\n\n');

  const d = seed.drama;
  const dramaSpec = (d.level === 'B2' || d.level === 'B2+' || d.level === 'C1')
    ? { turns: '8', wordsRange: '130-170' }
    : { turns: '6', wordsRange: '80-110' };
  const dramaConflictLine = resolveConflictLine(d, 'drama', 0);
  const dramaCueParts = [
    d.cultureCues?.[0] ? `${d.speakers[0]} (${d.cultureCues[0]})` : '',
    d.cultureCues?.[1] ? `${d.speakers[1]} (${d.cultureCues[1]})` : ''
  ].filter(Boolean);
  const dramaCueLine = dramaCueParts.length ? `\n- Subtle Communication Style (optional, avoid national stereotypes): ${dramaCueParts.join(' | ')}` : '';
  const dramaRwLine = slotRw.D1.length
    ? `\n- **Required Spiral Review Word (weave naturally & list in \`review_hits[]\`)**: ${slotRw.D1.join(', ')}`
    : '';
  const dramaPrompt = `### ${d.slot} (${d.track} · ${d.level})
- Speakers & Accents: Role A = ${d.speakers[0]} (${d.accentPair.locales[0]}), Role B = ${d.speakers[1]} (${d.accentPair.locales[1]})
- Setting / City: ${d.settingCity} (ground everyday details in this city naturally)
- Persona Dynamic: ${d.persona}${dramaCueLine}
- Vibe: ${d.vibe}
- Topic / Angle: ${d.topicAngle}${dramaConflictLine}
- Positive Regional Idiom Candidates (pick 1-2 if natural, optional): ${d.positiveIdiomCandidates.join(' | ')}
- Target Grammar Node: ${d.targetGrammar.id} (${d.targetGrammar.title})
- Conversational Move Blueprint: ${(d.rhythmPlan || []).join(' | ')}
- Avoid Overlapping Recent Titles: ${d.avoidTitles.length ? d.avoidTitles.join(' | ') : '(none)'}${dramaRwLine}
- Instruction:
  Write a lively, ultra-natural English micro-drama dialogue (${d.level} level, exactly ${dramaSpec.turns} dialogue turns alternating A, B, A, B..., total ~${dramaSpec.wordsRange} English words).
  Ground the scene in "${d.topicAngle}" (${d.persona}, ${d.vibe}). Pick 3 practical B1–B2 target_words (outside the excluded normKeys below) and concentrate them in Speaker B (${d.speakers[1]}), who MUST also naturally use [${d.targetGrammar.id}] ${d.targetGrammar.title} at least twice.
  DRAMA RULES:
  1. Fill "_scene_card" FIRST; place "episode_summary" (under 90 Chinese chars) AFTER "dialogue".
  2. Follow the Conversational Move Blueprint; avoid repeating the same discourse-marker opener across turns (max 1 turn).
  3. Pick 1 core spoken reaction from Role B as "core_idiom" AND 1-2 verbatim colloquialisms in "bonus_idioms" (exact casing from "dialogue[].en").
  4. Role A lines: fill "emotion_zh" only, set "acting_cue_zh": "" and "l2_anti_literal_hint": "". Role B lines: fill concrete "acting_cue_zh" (emotion, pace, stressed words) and "l2_anti_literal_hint".
  5. Include "bonus_improv_line" spoken by Speaker A at the end.
  6. Omit "used_target_words", "used_target_idioms", "has_target_grammar", and "meta_tags".`;

  const briefSummaryLines = [
    ...seed.reading.map(r => `- **${r.slot} (${r.track})**：${r.brief}`),
    ...seed.listening.map(l => `- **${l.slot} (${l.track})**：${l.brief}`),
    `- **${d.slot} (微短劇)**：${d.brief}`
  ].join('\n');

  const targetErrs = Array.isArray(seed.targetErrors) ? seed.targetErrors : [];
  const minErrCoverage = Math.min(targetErrs.length, 3);
  const targetErrBlock = targetErrs.length
    ? `- **R4/D3 Target Errors (MANDATORY: cover at least ${minErrCoverage} distinct \`e_id\`s across \`grammar_drills\` + \`recall_drills\` using \`"source": "error_log"\` + \`"e_ref": "<e_id>"\`)**:
  - **Root-Cause Transfer Rule**: Diagnose the Taiwanese L1 Mandarin interference behind each error (e.g. missing passive, tense mismatch, preposition calque, word-order transfer) and test the SAME underlying rule in a **100% NEW topic, subject, and verb context** (keep content-word overlap with original \`wrong_en\` <= 50%). NEVER copy \`wrong_en\` verbatim or only swap the subject pronoun!
${targetErrs.map(e => `  - \`${e.e_id}\` (${e.grammar_id || e.kind}): learner wrote "${e.wrong_en}" -> should be "${e.correct_en}"`).join('\n')}`
    : '';

  const inputThemeBlock = Array.isArray(seed.inputThemes) && seed.inputThemes.length
    ? `- **B5 Extensive Input Themes**: Echo at least 1 theme (${seed.inputThemes.join(', ')}) in one reading and include optional \`input_suggestion: { source_id, search_keywords, why_zh }\`.`
    : '';

  return `# Daily Pack Generation Prompts (${seed.date})

> Full Schema & Field Reference: \`docs/04_DAILY_GENERATOR_SPEC.md\`
> **Output JSON Top-Level Contract (EXACT 5 keys)**:
> \`{ "readings": [R1, R2], "listenings": [L1, L2], "dramas": [D1], "grammar_drills": [...], "words": [...] }\`

## 今日抽籤簡述（Scenario & Persona Brief）
${briefSummaryLines}

## System Baseline (\`coachProfile: 'full+'\` Conversation Mode)
1. **ANTI-LITERAL THINKING**: Silently anticipate stiff Chinglish that a Taiwanese learner would translate first; contrast authentic native idioms/collocations with plain everyday equivalents.
2. **NATURAL TAIWANESE MANDARIN**: All Traditional Chinese translations and explanations MUST sound like everyday Taiwanese spoken Mandarin (never translate "mate" as 「夥伴」).
3. **STRICT ACCENT & LEXICAL ISOLATION**: Differentiate speakers' regions via authentic vocabulary, idioms, and spelling—do NOT restrict casual contractions by region.
4. **CONVERSATIONAL REALISM**: Avoid robotic Q&A symmetry, discourse-marker repetition, or uplifting moral endings; include concrete details (times, prices, tools).
5. **DUAL-LAYER TUTOR DEPTH**: Keep compact UI badges/cues (\`acting_cue_zh\`, \`reason_badge\`, \`tone_tag\`, \`mnemonic_zh\`) crisp (\`<= 35\` Traditional Chinese chars), while giving 1v1 tutor diagnostic fields (\`why_used_zh\`, \`anti_literal_tip_zh\`, \`l2_anti_literal_hint\`, \`xray_highlights[].note_zh\`, \`grammar_drills.items[].why_zh\`) **60–120 Traditional Chinese chars** covering: ① Chinglish trap -> ② native register/boundary -> ③ natural alternative. Optional \`est_minutes\` per module (weekday total target 35–55 min).
6. **1v1 TUTOR FEW-SHOT QUALITY BAR (Apply across Reading / Listening / Drama)**:
   - **Reading \`anti_literal_tip_zh\`**:
     - ❌ Textbook: \`"leave 後面受詞補語要用過去分詞 exposed 表被動。"\`
     - ✅ 1v1 Tutor: \`"台灣人常直譯成 make commuters feel no protection，又長又像翻譯腔；英文用 leave + 人 + exposed，一個過去分詞就把『被丟在沒有遮蔽的處境』畫面精準立起來，新聞評論極高頻。"\`
   - **Listening \`connected_speech\` (bind acoustic rule to speaker's accent)**:
     - ❌ Generic: \`"sort it out 連音唸很快要注意聽。"\`
     - ✅ 1v1 Tutor: \`"phrase": "sort it out", "sound_hint": "/ˈsɔːtɪtaʊt/ vs /ˈsɔːrɾɪɾaʊt/", "tip_zh": "英式 en-GB 把 sort 的 r 吃掉拉長母音 /ɔː/，尾音 t 緊黏 it out；若用美式耳等捲舌 r 與閃音 /ɾ/ 極易整組漏聽。"\`
   - **Drama \`l2_anti_literal_hint\`**:
     - ❌ Generic: \`"這裡不要直譯中文，要用 play it by ear。"\`
     - ✅ 1v1 Tutor: \`"別把『到時候看情況再說』直譯成 look at the situation then decide！母語者遇到行程還沒定案一律丟 Let's play it by ear，語氣輕鬆又不把話說死。"\`

---

## 1. Readings (\`readings[]\` × 2)

### Shared Reading Rules (Apply to BOTH R1 & R2)
1. **ANGLE CARD FIRST**: Fill \`_angle_card\` first, then write \`sentences\`, and place \`summary_zh\` AFTER \`sentences\`. Do NOT output \`paragraphs\` or \`meta_tags\`.
2. **CHUNKS & ALIGNMENT**: Attach punctuation to the END of each chunk so \`chunks.join(" ")\` reconstructs the exact sentence. Mark ONLY core S+V chunk(s) in \`core_idx\` (never all chunks). \`lit_zh\` must have exactly \`chunks.length - 1\` slashes (\`/\`). Set \`nat_zh: null\` if virtually identical to \`lit_zh\`.
3. **HIGHLIGHTS & QUESTIONS**: Output 6–10 high-value \`highlights\` (no A1 function words) with \`roles\` from \`["blocker", "glossary", "collocation", "curated"]\` (2–3 \`blocker\`, 4–6 \`curated\` with \`casual_alt\`, \`reason_badge\`, \`why_used_zh\`; include \`lemma\` if inflected). For \`questions\`, output 0-based \`answerIndex\`, \`evidence_sentence_idx\`, and verbatim \`evidence_quote\`.
4. **R1 X-RAY 3-STEP EVOLUTION (Anti-Laziness)**: Output 3–4 \`xray_sentences\` (0-based \`sentence_idx\`). \`sentence_evolution.mid_version\` MUST be a **structural/clause upgrade** from \`basic_version\` (e.g. combining clauses, adding participial/relative/concessive structure—NEVER just swapping synonyms while keeping the same syntax) AND must differ from both \`basic_version\` and the original sentence. Provide exactly 2 \`upgrade_steps_zh\` and optional \`word_order_restore_zh\`.
5. **R2 RECALL DRILLS (MANDATORY, 3 items per reading)**:
   - \`prompt_zh\`: Natural Taiwanese Mandarin full sentence (taken from \`nat_zh\`, **STRICTLY NO \`/\` slashes**).
   - \`answer_en\`: Verbatim equal to \`sentences[sentence_idx].chunks.join(' ')\`.
   - \`key_chunks\`: **2–4** multi-word key phrases/collocations from \`answer_en\`.
   - \`scaffold_en\`: For Q1 & Q2, blank out ONLY those \`key_chunks\` with \`___\` (must contain \`___\`, keep function words/anchor frame visible); for Q3, set \`"scaffold_en": null\`.
   - At least **2** of the 3 \`recall_drills\` MUST overlap with \`xray_sentences[].sentence_idx\`.
6. **R5 READ-TO-SPEAK (Anti-Laziness)**:
   - \`read_to_speak_starter\`: Use \`[中文槽]\` placeholders ONLY (NEVER \`...\`).
   - \`read_to_speak_models\`:
     - \`casual\`: 2 short spoken sentences (\`<= 14\` words each) using everyday conversational moves (e.g. \`["直覺反應", "生活例子"]\`).
     - \`exam\`: 2–3 structured formal sentences (**28–50 words total**) using real analytical moves (e.g. \`["讓步", "核心觀點", "機制/後果"]\`)—NOT a word-for-word synonym swap of \`casual\`. Every phrase listed in \`used_collocations\` MUST actually appear inside \`models.exam.en\`.
${inputThemeBlock ? `7. ${inputThemeBlock}` : ''}
8. **GRAMMAR TAGGING DISCIPLINE (\`G01–G27\` vs \`M01–M03\`)**:
   - \`sentences[].g\` defaults to **syntax structures \`G01–G27\`** ONLY (0–2 most salient per sentence).
   - Add **\`M01\`** (articles/countability), **\`M02\`** (pronoun reference/\`one\` vs \`that\`), or **\`M03\`** (preposition meaning/transitivity/\`to + V-ing\`) **only** when a high-value, counter-intuitive trap appears (e.g. *This widening gap*, *contribute to V-ing*, *a number of*). Do NOT spam \`M01–M03\` on routine articles/prepositions.

${readingPrompts}

---

## 2. Listenings (\`listenings[]\` × 2)

### Shared Listening Rules (Apply to BOTH L1 & L2)
1. Fill \`_scene_card\` FIRST; keep speakers' ages, roles, and relationship 100% consistent.
2. Follow the Conversational Move Blueprint; avoid repeating the same discourse-marker opener across turns (max 1 turn).
3. Each segment includes \`zh\` (everyday Taiwanese Mandarin) and \`cloze_words\` (2–3 exact 1-to-3-word verbatim substrings from \`text\`). Do NOT output \`cloze_template\` or \`meta_tags\`.
4. Every \`exact_quote\` in \`xray_highlights\` MUST appear VERBATIM inside its \`seg_id\` text.
5. Output 0-based \`answerIndex\` on \`toeic_questions\` and \`part5_quiz\`.
6. Include \`real_life_uses\` (2–3 high-utility expressions with 2-line mini-dialogue), \`connected_speech\` (bind specific linking/assimilation/weak-form phenomenon to speaker's accent), and \`turning_points\`.
7. **EXACT DAILY LISTENING FIELD NAMES (DO NOT mix with Weekend \`sets[]\` schema!)**:
   - \`speakers\`: OBJECT keyed by \`A\`/\`B\` (NOT an array!): \`{ "A": { "name": "...", "accent": "en-US", "accent_label": "🇺🇸 美國" }, "B": { "name": "...", "accent": "en-GB", "accent_label": "🇬🇧 英國" } }\` (and \`segments[].speaker\` uses \`"A"\` or \`"B"\` or matches speaker key).
   - \`ielts_notes\` (**MANDATORY for non-TOEIC tracks like \`CASUAL\` / \`IELTS\`**; bullets MUST be objects, NOT strings!):
     \`{ "topic_heading": "...", "bullets": [{ "b_id": "B1", "prefix": "... ", "blank_answer": "word", "accepted_variants": ["variant"], "suffix": " ...", "answer_seg_id": "s2" }] }\`
   - \`xray_highlights\`: \`[{ "seg_id": "s1", "type": "signpost|trap|paraphrase", "exact_quote": "...", "note_zh": "..." }]\` (**use \`note_zh\`, NOT \`tip_zh\`!**)
   - \`connected_speech\`: \`[{ "phrase": "...", "sound_hint": "/.../", "tip_zh": "..." }]\` (**use \`tip_zh\` + \`sound_hint\`, NOT \`tip\`!**)
   - \`real_life_uses\`: \`[{ "phrase": "<verbatim idiom/collocation>", "meaning_zh": "<3-8字繁中>", "tone_tag": "<語氣定位 ≤15字>", "plain_alt": "<everyday plain alternative>", "prompt_en": "<short A line>", "prompt_zh": "<自然繁中>", "reply_en": "<natural B reply using phrase>", "reply_zh": "<自然繁中>" }]\`
   - \`turning_points\`: \`[{ "signal": "<exact turning/self-correction cue>", "explanation_zh": "<考點或語氣轉折解析>" }]\`
   - \`toeic_questions\`: \`[{ "q_id": "Q1", "question": "...", "options": ["...","...","...","..."], "answerIndex": 0, "answer_seg_id": "s1" }]\`

${listeningPrompts}

---

## 3. Micro-Drama (\`dramas[]\` × 1)
${dramaPrompt}

---

## 4. Grammar Drills (\`grammar_drills[]\` · R3 & R4/D3)
- **MANDATORY TOP-LEVEL ARRAY**: Must cover **100% union** of today's \`grammar_ids\` across \`readings\`, \`listenings\`, and \`dramas\`.
- Per node:
  - \`logic_zh\` (\`60–110\` chars): Core grammatical mechanism explaining WHY native speakers structure it this way vs. Taiwanese L1 habits.
  - \`mnemonic_zh\`: Punchy **8–16 char** memory slogan (hard cap \`<= 25\` chars; avoid bland prose).
  - \`linked_refs\` (\`>= 1\`): Point to today's actual sentence/segment (\`{ "module": "reading|listening|drama", "index": 0, "sentence_idx": 0 }\`).
  - \`items\` (2–3 items mixing \`fix\`, \`choose\`, \`rewrite\`): Give each \`why_zh\` **50–100 chars** diagnosing the L1 blindspot and the grammar boundary. For \`fix\`, \`error_span\` MUST be a verbatim substring of \`wrong_en\`. For \`choose\`, \`stem_en\` MUST contain \`___\`.
${targetErrBlock}

---

## 5. New Vocabulary (\`words[]\` · 10–15 B1–C1 Words · R7)
- Curate **10–15** practical high-value words (~70% B1, ~20% B2, ~10% C1; NEVER A1–A2; omit \`srsBox\`/\`nextReviewDate\`/\`modeLevel\`).
- \`register\` MUST be one of \`"口語" | "通用" | "正式"\`.
- \`synonyms\`: **0–2** words strictly syntactically substitutable into \`exampleEn\` without breaking grammar or nuance; leave \`""\` if no true drop-in synonym exists (never force a rough match).
- \`confusables\`: Provide on **at least 4 words** in the pack (\`word\`, \`diff_zh\` \`50–100\` chars contrasting collocation/register boundary, \`wrong_en\`, \`right_en\`), plus optional \`upgrade_from\`.
- **R6 Spiral Review Exclusion**: NEVER place any of today's \`reviewWords\` (${rw.length ? rw.join(', ') : 'none'}) into \`words[]\`.
- **STRICT DEDUP — Do NOT include any of these existing normKeys**:
  ${avoidWords}
${seed.strategyFlashDay ? `
---

## 6. Weekday Strategy Flash (\`readings[0].strategy_flash\` · 3 Mini Questions)
- Today is a **Strategy Flash Day** (2x/week). Attach \`strategy_flash\` directly inside \`readings[0]\` (derive all 3 questions from \`readings[0]\`'s existing passage — do NOT write a separate passage):
  \`\`\`json
  "strategy_flash": {
    "strategy_card_id": "${seed.strategyWeek?.card_id || 'I-R-01'}",
    "items": [
      { "q_id": "F1", "stem": "...", "options": ["...", "...", "..."], "answerIndex": 0, "trap_type": "paraphrase", "explain_zh": "台灣口語破題解析（50–90字）" }
    ]
  }
  \`\`\`
- Exactly **3 items** (\`F1\`–\`F3\`), each \`trap_type\` from the 13 valid enums (\`paraphrase | verbatim_lure | not_given_overreach | extreme_word | partial_match | wrong_time | opposite | grammar_fit ...\`), and \`explain_zh\` **40–90 chars**.
` : ''}`;
}

export function buildWeekendPromptMarkdown(seed) {
  const lr = seed.longReading;
  const ll = seed.longListening;
  const readSpec = lr.examType === 'toeic_multi'
    ? '3 linked workplace documents totaling 500-750 words, with 6-8 MCQs including >= 1 cross-document `type: "multi_passage"` question with BOTH `evidenceQuote` AND `evidenceRefs: [{ "passageIndex": 0, "quote": "..." }, { "passageIndex": 1, "quote": "..." }]` (length >= 2).'
    : '1 full academic/editorial passage (650-900 words across 5 paragraphs), with 6-8 questions including >= 1 `type: "match_heading"` (put the heading list in BOTH `options` and `headingPool`, plus `targetParagraphIdx` and 0-based `answerIndex`) and >= 1 `type: "tfng"` (with `options: ["TRUE", "FALSE", "NOT GIVEN"]`).';
  const listenSpec = ll.examType === 'toeic_sets'
    ? '3 full TOEIC Part 3/4 sets in `sets[]` (total 330-650 words, 3 MCQs per set with distractor/reversal traps).'
    : (ll.examType === 'ielts_monologue'
      ? '1 single-speaker IELTS Section 4 academic monologue/briefing (450-600 words across 6-8 segments) wrapped inside `sets: [{ "setIndex": 1, "contextLabel": "...", "speakers": [...], "segments": [...], "questions": [...] }]`, with 6-8 questions mixing `type: "blank"` (`answerText` + `acceptedVariants[]`) and `type: "mcq"`.'
      : '1 full IELTS Section 3 multi-speaker academic discussion (6-10 segments, 400-600 words total) wrapped inside `sets: [{ "setIndex": 1, "contextLabel": "...", "speakers": [...], "segments": [...], "questions": [...] }]`, with 6-8 questions mixing `type: "blank"` (`answerText` + `acceptedVariants[]`) and `type: "mcq"`.');

  const sw = seed.strategyWeek || { card_id: lr.examType === 'ielts_long' ? 'I-R-01' : 'T-P7-01', q_type: lr.examType === 'ielts_long' ? 'TFNG' : 'paraphrase', weak_traps: [] };
  const weakTrapsStr = Array.isArray(sw.weak_traps) && sw.weak_traps.length ? sw.weak_traps.join(', ') : '(balanced mix)';
  const wkErrs = Array.isArray(seed.targetErrors) ? seed.targetErrors : [];
  const wkErrBlock = wkErrs.length
    ? `\n5. **W4 WEEKLY ERROR TRANSFER (Root-Cause Migration)**:
   - Weave the underlying grammatical structures of these recent learner errors naturally into \`keySentences\` (in a **100% NEW topic and vocabulary context**—never copy \`wrong_en\`) and explain the L1 pitfall inside \`keySentences[].tip\`:
${wkErrs.map(e => `   - \`${e.e_id}\` (${e.grammar_id || e.kind}): "${e.wrong_en}" -> "${e.correct_en}"`).join('\n')}`
    : '';
  const lrConflictLine = (!lr.customTopic && lr.narrativeConflict) ? `\n- Narrative Tension / Conflict Frame: ${lr.narrativeConflict}` : '';
  const llConflictLine = (!ll.customTopic && ll.narrativeConflict) ? `\n- Narrative Tension / Conflict Frame: ${ll.narrativeConflict}` : '';
  const lrFocusLine = lr.customTopic
    ? `\n- **STRICT TOPIC FOCUS**: Ground this slot strictly in real-world facts and trade-offs of "${lr.customTopic}". Do NOT invent unrelated cities or café dramas.`
    : '';
  const llFocusLine = ll.customTopic
    ? `\n- **STRICT TOPIC FOCUS**: Ground this slot strictly in real-world facts and trade-offs of "${ll.customTopic}". Do NOT invent unrelated cities or café dramas.`
    : '';

  return `# Weekend Deep Pack Generation Prompts (${seed.date} · Tier ${seed.difficultyTier || 1})

> Mode: \`--weekend\` (Standalone Long Reading + Long Listening; \`_examLong: true\`; W2/W4/W5 v6.2 Strategy Layer)
> Full Schema & JSON Skeleton Reference: \`docs/04_DAILY_GENERATOR_SPEC.md\` (§4)
> **Output JSON Top-Level Contract**: \`{ "longReadings": [ ... ], "longListenings": [ ... ] }\`

## System Baseline (\`coachProfile: 'full+'\`)
1. **ANTI-LITERAL THINKING & NATURAL TAIWANESE MANDARIN**: Explanations and translations must sound like natural everyday Taiwanese spoken Mandarin; give 1v1 tutor notes (\`xray_highlights[].note_zh\`, \`keySentences[].tip\`, \`explanationZh\`) **60–120 chars** diagnosing L1 traps and exam boundaries.
2. **STRICT ACCENT & LEXICAL ISOLATION**: Match each speaker's vocabulary and spelling to their assigned region; do NOT restrict casual contractions by region.
3. **W2 WEEKLY SPIRAL REVIEW**: Naturally weave at least 3 of these \`weekReviewWords\` across the long reading & listening and list the used ones in \`weekReviewWords[]\`: ${Array.isArray(seed.weekReviewWords) && seed.weekReviewWords.length ? seed.weekReviewWords.join(', ') : '(none)'}.
4. **EXAM STRATEGY LAYER (v6.2)**:
   - Weekly Focus Strategy Card: \`${sw.card_id}\` (\`q_type: ${sw.q_type}\`) · User Weak Traps to Emphasize: ${weakTrapsStr}.
   - Valid \`trap_type\` enum (13 values): \`paraphrase | verbatim_lure | similar_sound | self_correction | not_given_overreach | extreme_word | partial_match | wrong_speaker | wrong_time | opposite | word_limit | grammar_fit | time_pressure\`.
   - At least **70%** of questions in the matching module should tag \`strategy_card_id: "${sw.card_id}"\` (others may tag another valid card ID from \`data/strategy_cards.json\`).
   - Every question MUST include: \`strategy_card_id\`, \`trap_type\`, \`time_budget_sec\` (sum ≈ \`time_limit_min * 60\`), and for MCQ/TFNG include \`distractor_rationale: [{ "option_idx": 0, "why_tempting_zh": "..." }]\` (exact count = \`options.length - 1\`, one per wrong option).
   - If the correct answer uses synonym paraphrase, include \`paraphrase_pair: { "text_quote": "<verbatim from passage>", "option_phrase": "<from correct option>" }\`.
   - For TFNG where answer is \`NOT GIVEN\`, \`ng_reason_zh\` is REQUIRED (and \`evidenceQuote\` may be empty); for all non-NG reading answers, \`evidenceQuote\` (or \`evidenceRefs\`) is REQUIRED.${wkErrBlock}

---

## 1. Weekend Long Reading (\`${lr.slot}\` · ${lr.examType} · ${lr.level})
- Topic / Angle: ${lr.topicAngle}${lrConflictLine}${lrFocusLine}
- Target Grammar Node: ${lr.targetGrammar.id} (${lr.targetGrammar.title})
- Time Limit: ${lr.time_limit_min || 20} minutes
- Avoid Overlapping Recent Titles: ${lr.avoidTitles.length ? lr.avoidTitles.join(' | ') : '(none)'}${lr.useNews ? '\n- **NEWS MODE: ON** (Ground in verified recent news facts from the last 7-14 days via web search).' : ''}
- Prompt Instruction:
  Generate a rich ${lr.examType === 'toeic_multi' ? 'TOEIC multi-passage' : 'IELTS long'} reading pack (${lr.level} level).
  SPEC: ${readSpec}
  EXACT FIELD NAMES (STRICT — Validator & Frontend will reject mismatched keys):
  - Top-level item: \`title\`, \`examType\`, \`level\`, \`time_limit_min\`, \`est_minutes\`, \`weekReviewWords\`, \`passages: [{ "label": "...", "paragraphs": ["..."] }]\`, \`paragraphGistsZh: ["..."]\`, \`questions: [...]\`, \`keySentences: [{ "sentence": "...", "zh": "...", "grammar": "...", "tip": "..." }]\`.
  - Every question in \`questions[]\`: \`id\` (e.g. \`"Q1"\`), \`type\` (\`"mcq" | "tfng" | "match_heading" | "multi_passage"\`), \`prompt\` (the question text—NOT \`question\`), \`options\` (array of >= 3 strings), \`answerIndex\` (0-based integer), \`strategy_card_id\`, \`trap_type\`, \`time_budget_sec\`, \`distractor_rationale\`, optional \`paraphrase_pair\`, \`ng_reason_zh\` (required if NG), \`evidenceQuote\` (verbatim substring), \`explanationZh\`, \`evidenceBreakdown\`.
  - \`evidenceQuote\`, \`evidenceRefs[].quote\`, \`paraphrase_pair.text_quote\`, and \`keySentences[].sentence\` MUST be exact verbatim substrings from \`passages[].paragraphs[]\`.

---

## 2. Weekend Long Listening (\`${ll.slot}\` · ${ll.examType} · ${ll.level})
- Speakers & Accents: ${ll.speakers.join(', ')} (Accents: ${ll.accentPair.locales.join(', ')})${ll.settingCity ? `\n- Setting / City: ${ll.settingCity}` : ''}${ll.persona ? `\n- Persona Dynamic: ${ll.persona}` : ''}${ll.vibe ? `\n- Vibe: ${ll.vibe}` : ''}
- Topic / Angle: ${ll.topicAngle}${llConflictLine}${llFocusLine}${ll.positiveIdiomCandidates?.length ? `\n- Positive Regional Idiom Candidates: ${ll.positiveIdiomCandidates.join(' | ')}` : ''}
- Target Grammar Node: ${ll.targetGrammar.id} (${ll.targetGrammar.title})
- Avoid Overlapping Recent Titles: ${ll.avoidTitles.length ? ll.avoidTitles.join(' | ') : '(none)'}
- Prompt Instruction:
  Generate a rich ${ll.examType} listening pack (${ll.level} level).
  SPEC: ${listenSpec}
  EXACT FIELD NAMES (STRICT — Validator & Frontend will reject mismatched keys):
  - Top-level item: \`title\`, \`examType\`, \`level\`, \`est_minutes\`, \`weekReviewWords\`, \`sets: [{ "setIndex": 1, "contextLabel": "...", "speakers": [{ "name": "...", "role": "...", "accent": "en-US|en-GB|en-AU" }], "segments": [{ "seg_id": "s1", "speaker": "...", "text": "...", "zh": "..." }], "questions": [...] }]\`, \`xray_highlights: [{ "seg_id": "s1", "type": "signpost|trap|paraphrase", "exact_quote": "...", "note_zh": "..." }]\` (**use \`note_zh\`, NOT \`tip_zh\`!**), \`connected_speech: [{ "phrase": "...", "sound_hint": "/.../", "tip_zh": "..." }]\`, \`keySentences: [{ "sentence": "...", "zh": "...", "grammar": "...", "tip": "..." }]\`.
  - Every \`type: "blank"\` question: \`id\`, \`type: "blank"\`, \`prompt\` (containing \`___\`), \`answerText\` (primary answer), \`acceptedVariants\` (array of acceptable string variants), \`strategy_card_id\`, \`trap_type\`, \`time_budget_sec\`, \`explanationZh\`.
  - Every \`type: "mcq"\` question: \`id\`, \`type: "mcq"\`, \`prompt\`, \`options\` (>= 3 strings), \`answerIndex\` (0-based integer), \`strategy_card_id\`, \`trap_type\`, \`time_budget_sec\`, \`distractor_rationale\`, \`explanationZh\`.
${seed.customTopic ? `
---

## 3. Custom-Topic Extensions (OPTIONAL · Recommended for \`--topic\` packs)
Because this weekend pack uses a custom real-world topic ("${seed.customTopic}"), you may ALSO include:
- \`dramas: [D_ext]\` — 1 grounded **10-turn 5-beat A/B extension micro-drama (B1: 8 turns, A2+: 6 turns)** linked to \`longReadings[0].title\` (\`_isExtension: true\`, \`_extEp: 1\`, \`_sourceTitle\`, \`_sourceLabel: "延伸微短劇 · <readingTitle>"\`, with \`_scene_card\`, \`dialogue\` featuring \`beat_zh\` ≤ 6 chars following 亮出底線 → 條件拉鋸 → 條款確認 → 鎖定條件 → 務實收尾, \`episode_summary\`, \`core_idiom\`, \`bonus_idioms\`, \`bonus_improv_line\`). Max 1 core negotiation phrase per Role B turn.
- \`speakingExtensions: [S_ext]\` — 1 grounded **3-stage extension speaking mission** (\`_isExtension: true\`, \`_splitChunks: true\`, \`_sourceTitle\`, \`_sourceLabel: "延伸口說 · <readingTitle>"\`, \`brief\`, \`chunks\` ordered as **3 core + 2 bonus**, \`speaker\`, \`s1\`, \`s2\`, \`s3\`).` : ''}
`;
}

export { buildPromptMarkdown };

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isDirectRun) {
  main();
}
