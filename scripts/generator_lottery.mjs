#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  SHARED_MATRIX,
  parseUtcDateMs,
  inferTopicCategory,
  getAllowedEndingsForTension,
  getAllowedEndingsForConflict,
  buildCooledCategories,
  buildRecentTabooHooks,
  pickWeighted,
  pickDailyTopicSlot,
  collectSlidingAvoidWords
} from './lib/lottery_matrix.mjs';
import {
  buildPromptMarkdown as _buildPromptMarkdown,
  buildWeekendPromptMarkdown
} from './lib/prompt_renderer.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const LEDGER_PATH = path.join(ROOT, 'scripts', 'cooling_ledger.json');
const PACKS_DIR = path.join(ROOT, 'data', 'packs');
const GRAMMAR_CANON_PATH = path.join(ROOT, 'data', 'grammar_canon.json');
const SEED_OUT_PATH = path.join(ROOT, 'scripts', 'today_seed.json');
const PROMPT_OUT_PATH = path.join(ROOT, 'scripts', 'today_prompt.md');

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

const ALL_GRAMMAR_NODES = (() => {
  const canon = JSON.parse(fs.readFileSync(GRAMMAR_CANON_PATH, 'utf8'));
  return (canon.nodes || []).map(n => ({
    id: n.id,
    title: n.title,
    level: n.track === 'micro' ? 'Micro' : `Lv.${n.level}`
  }));
})();
const GRAMMAR_NODES = ALL_GRAMMAR_NODES.filter(n => n.id.startsWith('G'));

const ACCENT_PAIRS = SHARED_MATRIX.ACCENT_CULTURE_PAIRS || [];
const REGIONAL_IDIOM_POOLS = SHARED_MATRIX.REGIONAL_EXPR_BANK || {};
const CULTURE_HABITS = SHARED_MATRIX.CULTURE_HABITS || {};
const SETTING_CITIES = SHARED_MATRIX.SETTING_CITIES || {};
const NAME_POOL = SHARED_MATRIX.NAME_POOL || [];
const TEMPERAMENT_PAIRS = SHARED_MATRIX.TEMPERAMENT_PAIRS || [];
const PERSONA_ARCHETYPES = SHARED_MATRIX.PERSONA_ARCHETYPES || {};
const SCENARIO_FRAMES = SHARED_MATRIX.SCENARIO_FRAMES || [];
const MODULE_CATEGORY_POOLS = SHARED_MATRIX.MODULE_CATEGORY_POOLS || {};

export {
  parseUtcDateMs, inferTopicCategory, getAllowedEndingsForTension, getAllowedEndingsForConflict,
  buildCooledCategories, buildRecentTabooHooks, pickWeighted, pickDailyTopicSlot,
  collectSlidingAvoidWords, buildWeekendPromptMarkdown
};

function getCultureCue(locale) {
  if (Math.random() > 0.35) return '';
  const pool = CULTURE_HABITS[locale] || CULTURE_HABITS['en-US'] || [];
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : '';
}

function resolveAccentAndCity(baseAccent, sameRegion = false, recentCities = new Set()) {
  const primaryLoc = baseAccent?.locales?.[0] || 'en-US';
  const flip = !sameRegion && Math.random() < 0.5;
  const rawLocs = baseAccent?.locales || ['en-US', 'en-GB'];
  const effectiveLocales = sameRegion ? [primaryLoc, primaryLoc] : (flip ? [rawLocs[1], rawLocs[0]] : rawLocs);
  const labelParts = String(baseAccent?.label || '').split(' × ');
  const primaryFlag = labelParts[0] || primaryLoc;
  const accentPair = sameRegion
    ? { ...baseAccent, locales: effectiveLocales, label: `${primaryFlag}（同區雙人）` }
    : (flip && labelParts.length === 2 ? { ...baseAccent, locales: effectiveLocales, label: `${labelParts[1]} × ${labelParts[0]}` } : baseAccent);
  const cityPool = SETTING_CITIES[effectiveLocales[0]] || ['Seattle', 'London'];
  const freshCities = cityPool.filter(c => !recentCities.has(c));
  const poolToPick = freshCities.length ? freshCities : cityPool;
  const settingCity = poolToPick[Math.floor(Math.random() * poolToPick.length)];
  recentCities.add(settingCity);
  return { accentPair, settingCity };
}

export function pickCombinatorialPersona(domainHint, usedSet = new Set(), categoryHint = '', rng = Math.random) {
  const catFrames = (categoryHint && categoryHint !== 'custom')
    ? SCENARIO_FRAMES.filter(f => Array.isArray(f.categories) && f.categories.includes(categoryHint))
    : [];
  const domFrames = domainHint ? SCENARIO_FRAMES.filter(f => f.domain === domainHint) : [];
  const catDomFrames = domainHint ? catFrames.filter(f => f.domain === domainHint) : [];
  const framePool = catFrames.length
    ? (catDomFrames.length && rng() < 0.6 ? catDomFrames : catFrames)
    : (domFrames.length ? domFrames : SCENARIO_FRAMES);
  for (let attempt = 0; attempt < 25; attempt++) {
    const frame = framePool[Math.floor(rng() * framePool.length)];
    const rAKey = frame.roleA[Math.floor(rng() * frame.roleA.length)];
    const rBKey = frame.roleB[Math.floor(rng() * frame.roleB.length)];
    if (rAKey === rBKey) continue;
    const tPair = TEMPERAMENT_PAIRS[Math.floor(rng() * TEMPERAMENT_PAIRS.length)];
    const flipTemp = rng() < 0.5;
    const tA = flipTemp ? tPair[0] : tPair[1];
    const tB = flipTemp ? tPair[1] : tPair[0];
    const roleA = PERSONA_ARCHETYPES[rAKey] || rAKey;
    const roleB = PERSONA_ARCHETYPES[rBKey] || rBKey;
    const candidate = `${roleA}（${tA}） vs. ${roleB}（${tB}）`;
    if (!usedSet.has(candidate)) {
      usedSet.add(candidate);
      return { persona: candidate, sameRegion: !!frame.sameRegion, domain: frame.domain || domainHint || 'slang', frameCategories: frame.categories || [] };
    }
  }
  return {
    persona: '資深工程師（35–42歲｜講話直接不繞彎） vs. 新創 PM（28–34歲｜比較禮貌委婉）',
    sameRegion: false,
    domain: domainHint || 'workplace',
    frameCategories: []
  };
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
  1: [{ r1: 'B1', r2: 'B2' }, { r1: 'B1', r2: 'B2' }, { r1: 'B1', r2: 'B2+' }, { r1: 'B2', r2: 'B2' }],
  2: [{ r1: 'B1', r2: 'B2' }, { r1: 'B2', r2: 'C1' }, { r1: 'B1', r2: 'B2+' }, { r1: 'B2', r2: 'C1' }],
  3: [{ r1: 'B2', r2: 'B2+' }, { r1: 'B2', r2: 'C1' }, { r1: 'B2', r2: 'B2+' }, { r1: 'B2+', r2: 'C1' }]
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
    return { R1: pickSeq(0, 2), R2: pickSeq(2, 2), L1: pickSeq(4, 1), L2: pickSeq(5, 1), D1: pickSeq(6, 1) };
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
    if (targetSlot && !slotRw[targetSlot].includes(w)) slotRw[targetSlot].push(w);
  }
  return slotRw;
}

export function ingestStatePayloadIntoLedger(ledger, payload) {
  if (!payload || typeof payload !== 'object') return false;
  const keySet = new Set((ledger.normKeys || []).map(normalizeKey).filter(Boolean));
  if (!ledger.wordRegisters || typeof ledger.wordRegisters !== 'object') ledger.wordRegisters = {};
  (Array.isArray(payload.extraNormKeys) ? payload.extraNormKeys : []).forEach(raw => {
    const k = normalizeKey(raw);
    if (k) keySet.add(k);
  });
  if (Array.isArray(payload.words)) {
    payload.words.forEach(w => {
      const k = normalizeKey(w?.normKey || w?.word || '');
      if (k) {
        keySet.add(k);
        if (w?.register && ['口語', '通用', '正式'].includes(w.register)) ledger.wordRegisters[k] = w.register;
      }
    });
  }
  ledger.normKeys = Array.from(keySet);
  if (payload.grammarMapState && typeof payload.grammarMapState === 'object') ledger.grammarMapState = payload.grammarMapState;
  if (payload.grammarStats && typeof payload.grammarStats === 'object') ledger.grammarStats = payload.grammarStats;
  if (Array.isArray(payload.targetErrors)) ledger.targetErrors = payload.targetErrors.slice(0, 6);
  if (Array.isArray(payload.dueChunks)) ledger.dueChunks = payload.dueChunks.slice(0, 8);
  if (Array.isArray(payload.inputThemes)) ledger.inputThemes = payload.inputThemes.slice(0, 3);
  if ([1, 2, 3].includes(Number(payload.difficultyTier))) ledger.difficultyTier = Number(payload.difficultyTier);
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
  return !recent7.some(d => Math.abs(Math.floor((todayMs - Date.parse(`${String(d).slice(0, 10)}T12:00:00Z`)) / 86400000)) < 2);
}

export function ingestBackupIntoLedger(ledger, backupPath) {
  const backup = typeof backupPath === 'string' ? readJsonSafe(backupPath, null) : backupPath;
  if (!backup) return;
  ingestStatePayloadIntoLedger(ledger, {
    words: backup.words,
    grammarMapState: backup._vaults?.dt_grammar_map_state || backup.grammarMapState,
    grammarStats: backup.grammarStats
  });
  const gh = backup._vaults?.dt_gen_history || backup.genHistory;
  if (gh && typeof gh === 'object') {
    if (!ledger.recentHistory || typeof ledger.recentHistory !== 'object') {
      ledger.recentHistory = { reading: [], listening: [], drama: [] };
    }
    ['reading', 'listening', 'drama'].forEach(mod => {
      if (!Array.isArray(gh[mod]) || !gh[mod].length) return;
      const existing = Array.isArray(ledger.recentHistory[mod]) ? ledger.recentHistory[mod] : [];
      const keyOf = (x) => `${x?.savedAt || ''}|${String(x?.topic || x?.title || x?.topic_hook || x?.topic_angle || '').toLowerCase().trim()}`;
      const seen = new Set(existing.map(keyOf));
      const merged = [...existing];
      for (const item of gh[mod]) {
        const k = keyOf(item);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        merged.push(item);
      }
      ledger.recentHistory[mod] = merged.slice(0, 60);
    });
  }
}

export function buildPromptMarkdown(seed) {
  return _buildPromptMarkdown(seed, { LEVEL_PROFILES, assignReviewWordsByRegister });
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
          if (w?.register && ['口語', '通用', '正式'].includes(w.register)) wordRegisterMap[k] = w.register;
        }
      });
    }
  }
  ledger.wordRegisters = wordRegisterMap;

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
  const topic2Idx = args.indexOf('--topic2');
  const customTopic2 = (topic2Idx !== -1 && args[topic2Idx + 1]) ? String(args[topic2Idx + 1]).trim() : '';
  const pairIdx = args.indexOf('--pair');
  const pairRaw = (pairIdx !== -1 && args[pairIdx + 1]) ? String(args[pairIdx + 1]).trim().toUpperCase() : '';
  const pairSlot = (customTopic && (pairRaw === 'L1' || pairRaw === 'L2')) ? pairRaw : '';
  const today = new Date().toISOString().slice(0, 10);

  if (!Array.isArray(ledger.plannedQueue)) ledger.plannedQueue = [];
  if (!isWeekend) {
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
          r1Level: wave.r1, r2Level: wave.r2,
          l1Level: adLv.l1, l2Level: adLv.l2, d1Level: adLv.d1,
          grammarIds: qGrammar,
          dramaDomain: domainsCycle[q % domainsCycle.length],
          l1AccentId: l1a.id, l2AccentId: l2a.id, dramaAccentId: da.id
        });
      }
    }
    const currentUnit = ledger.plannedQueue[0];
    if (currentUnit) {
      const errGids = (ledger.targetErrors || []).map(e => e.grammar_id).filter(Boolean);
      const blindIds = blindNodes.map(n => n.id);
      if (errGids.length || blindIds.length) {
        currentUnit.grammarIds = Array.from(new Set([...errGids, ...blindIds, ...(currentUnit.grammarIds || [])])).slice(0, 4);
      }
    }
    ledger.lastUpdated = new Date().toISOString();
    fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2));
  }

  const activeUnit = !isWeekend ? ledger.plannedQueue[0] : null;
  const resolveGrammarById = (id, fallback) => ALL_GRAMMAR_NODES.find(n => n.id === id) || fallback;
  const pickedGrammar = activeUnit && Array.isArray(activeUnit.grammarIds) && activeUnit.grammarIds.length >= 4
    ? activeUnit.grammarIds.slice(0, 4).map((id, i) => resolveGrammarById(id, grammarPool[i % grammarPool.length]))
    : pickRandom(grammarPool, 4);

  const isOverwrite = args.includes('--overwrite');
  const ignoreDate = isOverwrite ? today : '';
  const recentAllChars = new Set();
  const recentPersonas = new Set();
  const recentCities = new Set();
  const recentIdioms = new Set();
  const recentTitles = { reading: [], listening: [], drama: [] };
  ['reading', 'listening', 'drama'].forEach(mod => {
    (ledger.recentHistory?.[mod] || []).slice(0, 8).forEach(item => {
      if (item?.topic) recentTitles[mod].push(item.topic);
      if (item?.persona_dynamic) recentPersonas.add(item.persona_dynamic);
      if (item?.setting_city) recentCities.add(item.setting_city);
      (item?.characters || []).forEach(c => recentAllChars.add(c));
      (item?.regional_idioms || []).forEach(idExpr => recentIdioms.add(String(idExpr).replace(/\s*\([^)]*\)\s*$/, '').trim()));
    });
  });

  const freshNames = NAME_POOL.filter(n => !recentAllChars.has(n));
  const names = pickRandom(freshNames.length >= 8 ? freshNames : NAME_POOL, 8);
  const dramaDomain = (activeUnit && activeUnit.dramaDomain) || pickRandom(['slang', 'workplace', 'culture'], 1)[0];
  const usedPersonas = new Set(recentPersonas);

  const listen1BaseAccent = (activeUnit && examAccents.find(a => a.id === activeUnit.l1AccentId)) || pickRandom(examAccents, 1)[0];
  const listen2BaseAccent = (activeUnit && casualAccents.find(a => a.id === activeUnit.l2AccentId && a.id !== listen1BaseAccent.id))
    || pickRandom(casualAccents.filter(a => a.id !== listen1BaseAccent.id), 1)[0];
  const dramaBaseAccent = (activeUnit && casualAccents.find(a => a.id === activeUnit.dramaAccentId)) || pickRandom(casualAccents, 1)[0];

  const getIdiomsForLocales = (locales) => {
    const pool = Array.from(new Set(locales)).flatMap(loc => (REGIONAL_IDIOM_POOLS[loc] || []).map(expr => ({ raw: expr, label: `${expr} (${loc})` })));
    const fresh = pool.filter(item => !recentIdioms.has(item.raw));
    return pickRandom(fresh.length >= 4 ? fresh : pool, 4).map(x => { recentIdioms.add(x.raw); return x.label; });
  };

  const usedCategoriesToday = new Set();
  const usedEndingsToday = new Set();
  const usedTensionsToday = new Set();
  const ledgerState = buildCooledCategories(ledger, today, { ignoreDate });
  const recentTabooHooks = buildRecentTabooHooks(ledger, today, { ignoreDate });
  const drawSlot = (mode, poolKey, extra = {}) => pickDailyTopicSlot({
    mode, pool: MODULE_CATEGORY_POOLS[poolKey] || [], ledgerState,
    usedCategoriesToday, usedEndingsToday, usedTensionsToday, ...extra
  });
  const toAngle = (sl, manual) => manual || `${sl.categoryLabelZh}（由 AI 動態生成具體鉤子）`;
  const joinMeta = (...parts) => parts.filter(Boolean).join(' · ');

  if (isWeekend) {
    const wkLevels = getWeekendLevelsForTier(difficultyTier);
    const readType = Math.random() < 0.5 ? 'ielts_long' : 'toeic_multi';
    const listenRoll = Math.random();
    const listenType = listenRoll < 0.34 ? 'ielts_monologue' : (listenRoll < 0.67 ? 'ielts_long' : 'toeic_sets');
    const weekendNews = Math.random() < 0.35;
    const wrSlot = drawSlot('reading', 'R2_IELTS', { manualTopic: customTopic });
    const wlSlot = drawSlot('listening', 'L1_TOEIC', { manualTopic: customTopic });
    const wlPersona = pickCombinatorialPersona('workplace', usedPersonas, customTopic ? '' : wlSlot.topicCategory);
    const wlResolved = resolveAccentAndCity(listen1BaseAccent, wlPersona.sameRegion, recentCities);
    const weekendSeed = {
      mode: 'weekend', date: today, difficultyTier,
      ...(customTopic ? { customTopic } : {}),
      weekReviewWords: [],
      targetErrors: (ledger.targetErrors || []).slice(0, 4),
      strategyWeek: ledger.strategyWeek || {
        card_id: readType === 'ielts_long' ? 'I-R-01' : 'T-P7-01',
        q_type: readType === 'ielts_long' ? 'TFNG' : 'paraphrase',
        weak_traps: []
      },
      longReading: {
        slot: 'W_READ', examType: readType, level: wkLevels.reading, time_limit_min: 20,
        useNews: customTopic ? false : weekendNews, ...(customTopic ? { customTopic } : {}),
        topicAngle: toAngle(wrSlot, customTopic), topicCategory: wrSlot.topicCategory,
        tensionEngine: wrSlot.tensionEngine, endingVariant: wrSlot.endingVariant,
        targetGrammar: pickedGrammar[0], avoidTitles: recentTitles.reading.slice(0, 6)
      },
      longListening: {
        slot: 'W_LISTEN', examType: listenType, level: wkLevels.listening,
        accentPair: wlResolved.accentPair, settingCity: customTopic ? '' : wlResolved.settingCity,
        speakers: listenType === 'ielts_monologue' ? [names[0]] : [names[0], names[1], names[2]],
        persona: customTopic ? '' : wlPersona.persona,
        cultureCues: customTopic ? [] : [getCultureCue(wlResolved.accentPair.locales[0]), getCultureCue(wlResolved.accentPair.locales[1])],
        positiveIdiomCandidates: customTopic ? [] : getIdiomsForLocales(wlResolved.accentPair.locales),
        ...(customTopic ? { customTopic } : {}),
        topicAngle: toAngle(wlSlot, customTopic), topicCategory: wlSlot.topicCategory,
        tensionEngine: wlSlot.tensionEngine, endingVariant: wlSlot.endingVariant,
        targetGrammar: pickedGrammar[1], avoidTitles: recentTitles.listening.slice(0, 6)
      }
    };
    fs.writeFileSync(SEED_OUT_PATH, JSON.stringify(weekendSeed, null, 2));
    fs.writeFileSync(PROMPT_OUT_PATH, buildWeekendPromptMarkdown(weekendSeed));
    console.log(`Generated WEEKEND seed for ${today} (Tier ${difficultyTier}) -> ${SEED_OUT_PATH}`);
    console.log(`Generated WEEKEND prompt -> ${PROMPT_OUT_PATH}`);
    return;
  }

  const newsRoll = Math.random();
  const r1UseNews = customTopic ? false : newsRoll < 0.15;
  const r2UseNews = customTopic2 ? false : (newsRoll >= 0.15 && newsRoll < 0.30);

  const r1S = drawSlot('reading', 'R1_DAILY', { manualTopic: customTopic });
  const r2S = drawSlot('reading', 'R2_IELTS', { manualTopic: customTopic2 });
  const l1S = drawSlot('listening', 'L1_TOEIC', { manualTopic: pairSlot === 'L1' ? customTopic : '' });
  const l2S = drawSlot('listening', 'L2_CASUAL', { manualTopic: pairSlot === 'L2' ? customTopic : '' });
  const d1S = drawSlot('drama', 'D1_DRAMA', { domainAffinityHint: dramaDomain, manualTopic: pairSlot ? customTopic : '' });
  const personas = [
    pickCombinatorialPersona('workplace', usedPersonas, l1S.topicCategory),
    pickCombinatorialPersona('slang', usedPersonas, l2S.topicCategory),
    pickCombinatorialPersona(dramaDomain, usedPersonas, d1S.topicCategory)
  ];
  const l1Resolved = resolveAccentAndCity(listen1BaseAccent, personas[0].sameRegion, recentCities);
  const l2Resolved = resolveAccentAndCity(listen2BaseAccent, personas[1].sameRegion, recentCities);
  const d1Resolved = resolveAccentAndCity(dramaBaseAccent, personas[2].sameRegion, recentCities);
  const slotFields = (s, manual) => ({
    topicCategory: s.topicCategory, categoryLabelZh: s.categoryLabelZh,
    hookDirectionZh: s.hookDirectionZh, bannedClichesZh: s.bannedClichesZh,
    tensionEngine: s.tensionEngine, tensionLabelZh: s.tensionLabelZh, tensionRuleZh: s.tensionRuleZh,
    endingVariant: s.endingVariant, endingLabelZh: s.endingLabelZh, endingRuleZh: s.endingRuleZh,
    topicAngle: toAngle(s, manual)
  });

  const waveLvl = activeUnit?.r1Level && activeUnit?.r2Level
    ? { r1: activeUnit.r1Level, r2: activeUnit.r2Level }
    : getWaveLevelsForUnit(difficultyTier, 0);
  const adLvl = activeUnit?.l1Level && activeUnit?.l2Level && activeUnit?.d1Level
    ? { l1: activeUnit.l1Level, l2: activeUnit.l2Level, d1: activeUnit.d1Level }
    : getAudioDramaLevelsForUnit(difficultyTier, activeUnit?.unitIdx ?? 0);

  const slidingAvoidWords = collectSlidingAvoidWords(PACKS_DIR, today, Array.from(normKeySet), normalizeKey, { windowDays: 21, maxWords: 100 });

  const seed = {
    mode: 'daily', date: today, difficultyTier,
    ...(customTopic ? { customTopic } : {}),
    ...(customTopic2 ? { customTopic2 } : {}),
    ...(pairSlot ? { pairSlot } : {}),
    reviewWords: [],
    wordRegisters: {},
    targetErrors: (ledger.targetErrors || []).slice(0, 4),
    inputThemes: (ledger.inputThemes || []).slice(0, 3),
    recentTabooHooks,
    plannedUnit: activeUnit ? { unitId: activeUnit.unitId, queueRemaining: ledger.plannedQueue.length } : null,
    reading: [
      {
        slot: 'R1', track: 'DAILY', level: waveLvl.r1, domain: 'culture',
        useNews: r1UseNews, ...(customTopic ? { customTopic } : {}),
        newsOutletPref: r1UseNews ? 'NPR, The Guardian (Life & Style), BBC Future, Smithsonian Magazine, ABC News Australia, CBC News Canada, Ars Technica, or Vox' : '',
        ...slotFields(r1S, customTopic),
        targetGrammar: pickedGrammar[0], avoidTitles: recentTitles.reading.slice(0, 5),
        brief: `[${customTopic ? '時事主線' : r1S.categoryLabelZh}] ${r1UseNews ? '近 7–14 天國際新聞' : (customTopic || r1S.categoryLabelZh)}（${joinMeta(r1S.tensionLabelZh, r1S.endingLabelZh, pickedGrammar[0].id, waveLvl.r1)}）`
      },
      {
        slot: 'R2', track: 'IELTS', level: waveLvl.r2, domain: 'culture',
        useNews: r2UseNews, ...(customTopic2 ? { customTopic: customTopic2 } : {}),
        newsOutletPref: r2UseNews ? 'AP News, Reuters, BBC News, The Conversation, NHK World, or The Guardian' : '',
        ...slotFields(r2S, customTopic2),
        targetGrammar: pickedGrammar[1], avoidTitles: recentTitles.reading.slice(0, 5),
        brief: `[${customTopic2 ? '時事副線' : r2S.categoryLabelZh}] ${r2UseNews ? '近 7–14 天科技經濟新聞' : (customTopic2 || r2S.categoryLabelZh)}（${joinMeta(r2S.tensionLabelZh, r2S.endingLabelZh, pickedGrammar[1].id, waveLvl.r2)}）`
      }
    ],
    listening: [
      {
        slot: 'L1', track: 'TOEIC', level: adLvl.l1, domain: personas[0].domain,
        ...(pairSlot === 'L1' ? { customTopic } : {}),
        ...slotFields(l1S, pairSlot === 'L1' ? customTopic : ''),
        accentPair: l1Resolved.accentPair, settingCity: l1Resolved.settingCity,
        speakers: [names[0], names[1]], persona: personas[0].persona,
        cultureCues: [getCultureCue(l1Resolved.accentPair.locales[0]), getCultureCue(l1Resolved.accentPair.locales[1])],
        positiveIdiomCandidates: getIdiomsForLocales(l1Resolved.accentPair.locales),
        targetGrammar: pickedGrammar[2], avoidTitles: recentTitles.listening.slice(0, 5),
        brief: `[${pairSlot === 'L1' ? '主線延伸' : l1S.categoryLabelZh}] ${l1Resolved.accentPair.label}（${l1Resolved.settingCity}） ｜ ${personas[0].persona}${l1S.tensionLabelZh || l1S.endingLabelZh ? ` ｜ ${[l1S.tensionLabelZh, l1S.endingLabelZh].filter(Boolean).join(' → ')}` : ''}（${adLvl.l1}）`
      },
      {
        slot: 'L2', track: 'CASUAL', level: adLvl.l2, domain: personas[1].domain,
        ...(pairSlot === 'L2' ? { customTopic } : {}),
        ...slotFields(l2S, pairSlot === 'L2' ? customTopic : ''),
        accentPair: l2Resolved.accentPair, settingCity: l2Resolved.settingCity,
        speakers: [names[2], names[3]], persona: personas[1].persona,
        cultureCues: [getCultureCue(l2Resolved.accentPair.locales[0]), getCultureCue(l2Resolved.accentPair.locales[1])],
        positiveIdiomCandidates: getIdiomsForLocales(l2Resolved.accentPair.locales),
        targetGrammar: pickedGrammar[3], avoidTitles: recentTitles.listening.slice(0, 5),
        brief: `[${pairSlot === 'L2' ? '主線延伸' : l2S.categoryLabelZh}] ${l2Resolved.accentPair.label}（${l2Resolved.settingCity}） ｜ ${personas[1].persona}${l2S.tensionLabelZh || l2S.endingLabelZh ? ` ｜ ${[l2S.tensionLabelZh, l2S.endingLabelZh].filter(Boolean).join(' → ')}` : ''}（${adLvl.l2}）`
      }
    ],
    drama: {
      slot: 'D1', track: '實境／高張力微短劇', level: adLvl.d1, domain: personas[2].domain,
      ...(pairSlot ? { customTopic } : {}),
      ...slotFields(d1S, pairSlot ? customTopic : ''),
      accentPair: d1Resolved.accentPair, settingCity: d1Resolved.settingCity,
      speakers: [names[4], names[5]], persona: personas[2].persona,
      cultureCues: [getCultureCue(d1Resolved.accentPair.locales[0]), getCultureCue(d1Resolved.accentPair.locales[1])],
      positiveIdiomCandidates: getIdiomsForLocales(d1Resolved.accentPair.locales),
      targetGrammar: pickedGrammar[0], avoidTitles: recentTitles.drama.slice(0, 5),
      brief: `[${d1S.categoryLabelZh}] ${d1Resolved.accentPair.label}（${d1Resolved.settingCity}） ｜ ${personas[2].persona}${d1S.tensionLabelZh || d1S.endingLabelZh ? ` ｜ ${[d1S.tensionLabelZh, d1S.endingLabelZh].filter(Boolean).join(' → ')}` : ''}（${adLvl.d1}）`
    },
    strategyWeek: ledger.strategyWeek || { card_id: 'I-R-01', q_type: 'TFNG', weak_traps: [] },
    strategyFlashDay: decideStrategyFlashDay(ledger, today),
    blockedNormKeysCount: normKeySet.size,
    blockedNormKeysSample: slidingAvoidWords
  };

  if (seed.strategyFlashDay) {
    ledger.strategyFlashLog = Array.from(new Set([...(ledger.strategyFlashLog || []), today])).slice(-14);
    fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2));
  }
  fs.writeFileSync(SEED_OUT_PATH, JSON.stringify(seed, null, 2));
  fs.writeFileSync(PROMPT_OUT_PATH, buildPromptMarkdown(seed));
  console.log(`Generated seed for ${today} -> ${SEED_OUT_PATH}`);
  console.log(`Generated prompt -> ${PROMPT_OUT_PATH}`);
  console.log(`Blocked normKeys in ledger: ${normKeySet.size} (21d sliding AVOID_WORDS: ${slidingAvoidWords.length})`);
  console.log(`Grammar targets: ${pickedGrammar.map(g => `${g.id}(${g.title})`).join(', ')}`);
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isDirectRun) {
  main();
}
