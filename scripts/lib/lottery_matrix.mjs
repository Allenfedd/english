import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');

export const SHARED_MATRIX = (() => {
  const code = fs.readFileSync(path.join(ROOT, 'js', 'shared_matrix.js'), 'utf8');
  const sandbox = { module: { exports: {} }, exports: {} };
  vm.runInNewContext(code, sandbox);
  return sandbox.DT_SHARED_MATRIX || sandbox.module.exports || {};
})();

const PLURAL_ENGLISH_KWS = new Set([
  'fee', 'rail', 'client', 'friend', 'schedule', 'tram', 'ferry', 'train', 'flight',
  'airline', 'budget', 'meeting', 'deadline', 'gym', 'neighbor', 'roommate', 'habit',
  'dilemma', 'dispute', 'commute', 'project', 'briefing', 'adapter', 'customs', 'blunder', 'outage'
]);

export function parseUtcDateMs(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const ms = Date.UTC(y, mo - 1, d);
  if (!Number.isFinite(ms)) return null;
  const dt = new Date(ms);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return ms;
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchKeyword(hay, kw) {
  const k = String(kw || '').toLowerCase().trim();
  if (!k) return false;
  if (/^[a-z0-9][a-z0-9\s-]*$/i.test(k)) {
    const pattern = PLURAL_ENGLISH_KWS.has(k) ? `\\b${escapeRe(k)}s?\\b` : `\\b${escapeRe(k)}\\b`;
    return new RegExp(pattern, 'i').test(hay);
  }
  return hay.includes(k);
}

export function inferTopicCategory(text = '', fallbackCategory = '') {
  const hay = String(text || '').toLowerCase();
  if (!hay) return fallbackCategory;
  const kwMap = SHARED_MATRIX.LEGACY_CATEGORY_KEYWORDS || {};
  const matchedZh = [];
  for (const keywords of Object.values(kwMap)) {
    for (const kw of keywords) {
      if (!/^[a-z0-9][a-z0-9\s-]*$/i.test(kw) && hay.includes(kw.toLowerCase())) {
        matchedZh.push(kw.toLowerCase());
      }
    }
  }
  const isSuppressedZh = (kw) => {
    const k = kw.toLowerCase();
    return matchedZh.some(other => other.length > k.length && other.includes(k));
  };
  let bestCat = '';
  let bestScore = 0;
  let tied = false;
  for (const [cat, keywords] of Object.entries(kwMap)) {
    let score = 0;
    for (const kw of keywords) {
      if (!/^[a-z0-9][a-z0-9\s-]*$/i.test(kw) && isSuppressedZh(kw)) continue;
      if (matchKeyword(hay, kw)) score += 1;
    }
    if (score > bestScore) { bestScore = score; bestCat = cat; tied = false; }
    else if (score === bestScore && score > 0) { tied = true; }
  }
  if (tied) return fallbackCategory;
  return bestCat || fallbackCategory;
}

export function getAllowedEndingsForTension(tensionObj, mode) {
  const allEndings = (SHARED_MATRIX.ENDING_VARIANTS || []).filter(e => (e.compatibleModes || []).includes(mode));
  if (!tensionObj) return allEndings;
  const tObj = typeof tensionObj === 'string'
    ? (SHARED_MATRIX.TENSION_ENGINES || []).find(t => t.id === tensionObj)
    : tensionObj;
  if (!tObj) return allEndings;
  const banned = new Set(tObj.incompatibleEndings || []);
  const tier = tObj.tier || '';
  const filtered = allEndings.filter(e => (!tier || (e.allowedTiers || []).includes(tier)) && !banned.has(e.id));
  return filtered.length ? filtered : allEndings.filter(e => !banned.has(e.id));
}

export function getAllowedEndingsForConflict(conflictObj, mode) {
  if (!conflictObj) return (SHARED_MATRIX.ENDING_VARIANTS || []).filter(e => (e.compatibleModes || []).includes(mode));
  if (typeof conflictObj === 'object' && (conflictObj.incompatibleEndings || (SHARED_MATRIX.TENSION_ENGINES || []).some(t => t.id === conflictObj.id))) {
    return getAllowedEndingsForTension(conflictObj, mode);
  }
  const byTensionId = typeof conflictObj === 'string' && (SHARED_MATRIX.TENSION_ENGINES || []).find(t => t.id === conflictObj);
  if (byTensionId) return getAllowedEndingsForTension(byTensionId, mode);
  const allEndings = (SHARED_MATRIX.ENDING_VARIANTS || []).filter(e => (e.compatibleModes || []).includes(mode));
  const tier = typeof conflictObj === 'string'
    ? (SHARED_MATRIX.CONFLICT_TIERS?.[conflictObj] || '')
    : (conflictObj.tier || SHARED_MATRIX.CONFLICT_TIERS?.[conflictObj.text] || '');
  if (!tier) return allEndings;
  const filtered = allEndings.filter(e => (e.allowedTiers || []).includes(tier));
  return filtered.length ? filtered : allEndings;
}

export function buildCooledCategories(ledger = {}, seedDateStr = '', opts = {}) {
  const refMs = parseUtcDateMs(seedDateStr);
  const ignoreDate = opts?.ignoreDate || '';
  const cooledCategories = new Set();
  const recentModuleEndings = new Map([['reading', new Map()], ['listening', new Map()], ['drama', new Map()]]);
  const recentTensions = new Map();
  const categoryLastSeen = new Map();
  if (refMs === null) {
    if (seedDateStr) console.warn(`[warn] buildCooledCategories: invalid seedDate "${seedDateStr}", cooldown skipped`);
    return { cooledCategories, recentModuleEndings, recentTensions, categoryLastSeen };
  }
  const rh = ledger?.recentHistory || {};
  for (const mod of ['reading', 'listening', 'drama']) {
    for (const item of (rh[mod] || [])) {
      if (!item?.savedAt || (ignoreDate && item.savedAt === ignoreDate)) continue;
      const itemMs = parseUtcDateMs(item.savedAt);
      if (itemMs === null) continue;
      const diffDays = Math.floor((refMs - itemMs) / 86400000);
      if (diffDays < 0) continue;
      if (item.topic_category === 'custom') continue;
      const cat = (item.topic_category && SHARED_MATRIX.TOPIC_CATEGORIES[item.topic_category])
        ? item.topic_category
        : inferTopicCategory(`${item.topic_hook || ''} ${item.title || ''} ${item.topic || ''} ${item.topic_angle || ''}`);
      if (cat) {
        const prev = categoryLastSeen.get(cat);
        if (prev === undefined || diffDays < prev) categoryLastSeen.set(cat, diffDays);
        const cd = SHARED_MATRIX.TOPIC_CATEGORIES[cat]?.cooldownDays ?? 2;
        if (diffDays < cd) cooledCategories.add(cat);
      }
      if (item.ending_variant) {
        const modMap = recentModuleEndings.get(mod);
        const prevE = modMap.get(item.ending_variant);
        if (prevE === undefined || diffDays < prevE) modMap.set(item.ending_variant, diffDays);
      }
      if (item.tension_engine) {
        const prevT = recentTensions.get(item.tension_engine);
        if (prevT === undefined || diffDays < prevT) recentTensions.set(item.tension_engine, diffDays);
      }
    }
  }
  return { cooledCategories, recentModuleEndings, recentTensions, categoryLastSeen };
}

export function buildRecentTabooHooks(ledger = {}, seedDateStr = '', { lookbackDays = 21, maxItems = 105, ignoreDate = '' } = {}) {
  const refMs = parseUtcDateMs(seedDateStr);
  if (refMs === null) {
    if (seedDateStr) console.warn(`[warn] buildRecentTabooHooks: invalid seedDate "${seedDateStr}", taboo hooks skipped`);
    return [];
  }
  const rh = ledger?.recentHistory || {};
  const collected = [];
  for (const mod of ['reading', 'listening', 'drama']) {
    for (const item of (rh[mod] || [])) {
      if (!item?.savedAt || (ignoreDate && item.savedAt === ignoreDate)) continue;
      const itemMs = parseUtcDateMs(item.savedAt);
      if (itemMs === null) continue;
      const diffDays = Math.floor((refMs - itemMs) / 86400000);
      if (diffDays < 0 || diffDays > lookbackDays) continue;
      const rawLabel = item.topic_hook || item.title || item.topic || item.topic_angle || '';
      const label = String(rawLabel).replace(/\s+/g, ' ').trim().slice(0, 55);
      if (!label) continue;
      const category = item.topic_category === 'custom'
        ? 'custom'
        : ((item.topic_category && SHARED_MATRIX.TOPIC_CATEGORIES[item.topic_category])
          ? item.topic_category
          : inferTopicCategory(`${item.topic_hook || ''} ${item.title || ''} ${item.topic || ''} ${item.topic_angle || ''}`));
      collected.push({ date: item.savedAt, mod, category: category || 'general', label });
    }
  }
  collected.sort((a, b) => b.date.localeCompare(a.date));
  const seen = new Set();
  const out = [];
  for (const row of collected) {
    const key = row.label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function pickWeighted(list, getWeight, rng = Math.random) {
  if (!Array.isArray(list) || !list.length) return null;
  const weights = list.map(x => Math.max(0.01, Number(getWeight(x)) || 0));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < list.length; i++) {
    r -= weights[i];
    if (r <= 0) return list[i];
  }
  return list[list.length - 1];
}

export function pickDailyTopicSlot({
  mode = 'reading',
  pool = [],
  domainAffinityHint = '',
  ledgerState = {},
  usedCategoriesToday = new Set(),
  usedEndingsToday = new Set(),
  usedTensionsToday = new Set(),
  rng = Math.random,
  manualTopic = ''
} = {}) {
  if (manualTopic) {
    return {
      topicCategory: 'custom',
      categoryLabelZh: '自訂主題',
      hookDirectionZh: '',
      bannedClichesZh: [],
      tensionEngine: '',
      tensionLabelZh: '',
      tensionRuleZh: '',
      endingVariant: '',
      endingLabelZh: '',
      endingRuleZh: ''
    };
  }

  const cats = SHARED_MATRIX.TOPIC_CATEGORIES || {};
  const allCatIds = Object.keys(cats);
  const cooled = ledgerState.cooledCategories || new Set();
  const lastSeen = ledgerState.categoryLastSeen || new Map();
  const recentEndingsMap = ledgerState.recentModuleEndings?.get?.(mode);
  const recentTensions = ledgerState.recentTensions || new Map();

  const tier1 = pool.filter(c => cats[c] && !usedCategoriesToday.has(c) && !cooled.has(c));
  const tier2 = allCatIds.filter(c => (cats[c].preferredModes || []).includes(mode) && !usedCategoriesToday.has(c) && !cooled.has(c));
  const tier3 = pool.filter(c => cats[c] && !usedCategoriesToday.has(c));
  const fallbackPool = allCatIds.filter(c => !usedCategoriesToday.has(c));

  let topicCategory = '';
  if (tier1.length || tier2.length) {
    const chosenPool = tier1.length ? tier1 : tier2;
    topicCategory = pickWeighted(chosenPool, c => {
      const base = cats[c]?.weight ?? 1.0;
      const daysAgo = lastSeen.get(c);
      const lruMult = daysAgo === undefined ? 1.8 : Math.min(1.8, 0.7 + daysAgo * 0.15);
      const affinityMult = (domainAffinityHint && (cats[c]?.domainAffinity || []).includes(domainAffinityHint)) ? 1.3 : 1.0;
      return base * lruMult * affinityMult;
    }, rng);
  } else {
    const degPool = tier3.length ? tier3 : (fallbackPool.length ? fallbackPool : allCatIds);
    const ratioOf = (c) => {
      const daysAgo = lastSeen.get(c);
      const cd = cats[c]?.cooldownDays ?? 2;
      return daysAgo === undefined ? 999 : (daysAgo / cd);
    };
    const maxRatio = Math.max(...degPool.map(ratioOf));
    const best = degPool.filter(c => Math.abs(ratioOf(c) - maxRatio) < 1e-6);
    topicCategory = best[Math.floor(rng() * best.length)] || degPool[0];
  }
  if (topicCategory) usedCategoriesToday.add(topicCategory);

  const catMeta = cats[topicCategory] || { labelZh: topicCategory, hookDirectionZh: '', bannedClichesZh: [] };
  const tAll = (SHARED_MATRIX.TENSION_ENGINES || []).filter(t => (t.compatibleModes || []).includes(mode) && !(t.incompatibleCategories || []).includes(topicCategory));
  const tNotToday = tAll.filter(t => !usedTensionsToday.has(t.id));
  const tNotYesterday = tNotToday.filter(t => {
    const d = recentTensions.get(t.id);
    return d === undefined || d >= 2;
  });
  const tPool = tNotYesterday.length ? tNotYesterday : (tNotToday.length ? tNotToday : (tAll.length ? tAll : SHARED_MATRIX.TENSION_ENGINES));
  const tension = pickWeighted(tPool, t => {
    const base = t.weight ?? 1.0;
    const d = recentTensions.get(t.id);
    const lru = d === undefined ? 1.5 : Math.min(1.5, 0.4 + d * 0.25);
    return base * lru;
  }, rng);
  if (tension) usedTensionsToday.add(tension.id);

  const eAllowed = getAllowedEndingsForTension(tension, mode);
  const eNotToday = eAllowed.filter(e => !usedEndingsToday.has(e.id));
  const ePool = eNotToday.length ? eNotToday : eAllowed;
  const ending = pickWeighted(ePool, e => {
    const base = e.weight ?? 1.0;
    const d = recentEndingsMap instanceof Map ? recentEndingsMap.get(e.id) : undefined;
    const lru = d === undefined ? 1.8 : (d <= 1 ? 0.35 : Math.min(1.8, 0.7 + d * 0.2));
    return base * lru;
  }, rng);
  if (ending) usedEndingsToday.add(ending.id);

  return {
    topicCategory,
    categoryLabelZh: catMeta.labelZh || topicCategory,
    hookDirectionZh: catMeta.hookDirectionZh || '',
    bannedClichesZh: Array.isArray(catMeta.bannedClichesZh) ? catMeta.bannedClichesZh : [],
    tensionEngine: tension?.id || '',
    tensionLabelZh: tension?.labelZh || '',
    tensionRuleZh: tension?.promptRuleZh || '',
    endingVariant: ending?.id || '',
    endingLabelZh: ending?.labelZh || '',
    endingRuleZh: (ending?.promptRuleZh && (ending.promptRuleZh[mode] || ending.promptRuleZh.reading)) || ''
  };
}

/**
 * 21-day sliding window AVOID_WORDS builder (capped at maxWords = 100) so prompt
 * size stays bounded even after hundreds of daily packs accumulate.
 */
export function collectSlidingAvoidWords(packsDir, refDateStr, fallbackNormKeys = [], normalizeFn = (s) => String(s || '').toLowerCase().trim(), opts = {}) {
  const { windowDays = 21, maxWords = 100 } = opts;
  const refMs = parseUtcDateMs(refDateStr);
  const collected = [];
  const seen = new Set();

  if (packsDir && fs.existsSync(packsDir) && refMs !== null) {
    const files = fs.readdirSync(packsDir)
      .filter(f => /^\d{4}-\d{2}-\d{2}(?:-\d+)?\.json$/.test(f))
      .sort()
      .reverse();
    for (const fname of files) {
      const dateMatch = fname.match(/^(\d{4}-\d{2}-\d{2})/);
      const fMs = dateMatch ? parseUtcDateMs(dateMatch[1]) : null;
      if (fMs === null) continue;
      const diffDays = Math.floor((refMs - fMs) / 86400000);
      if (diffDays < 0 || diffDays > windowDays) continue;
      try {
        const pack = JSON.parse(fs.readFileSync(path.join(packsDir, fname), 'utf8'));
        for (const w of (pack.words || [])) {
          const k = normalizeFn(w?.normKey || w?.word || '');
          if (k && !seen.has(k)) {
            seen.add(k);
            collected.push(k);
            if (collected.length >= maxWords) return collected;
          }
        }
      } catch {
        // Ignore unreadable historical pack
      }
    }
  }

  if (collected.length < Math.min(20, maxWords)) {
    const tail = Array.from(fallbackNormKeys || []).slice(-maxWords).reverse();
    for (const raw of tail) {
      const k = normalizeFn(raw);
      if (k && !seen.has(k)) {
        seen.add(k);
        collected.push(k);
        if (collected.length >= maxWords) break;
      }
    }
  }
  return collected;
}
