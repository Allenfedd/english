import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..', '..');
export const LEDGER_PATH = path.join(ROOT, 'scripts', 'cooling_ledger.json');
export const MANIFEST_PATH = path.join(ROOT, 'data', 'manifest.json');
export const PACKS_DIR = path.join(ROOT, 'data', 'packs');
export const SEED_PATH = path.join(ROOT, 'scripts', 'today_seed.json');
const STRATEGY_CARDS_PATH = path.join(ROOT, 'data', 'strategy_cards.json');

export const VALID_SYNTAX_IDS = new Set(
  Array.from({ length: 27 }, (_, i) => `G${String(i + 1).padStart(2, '0')}`)
);
export const VALID_MICRO_IDS = new Set(['M01', 'M02', 'M03']);
export const ALL_VALID_GRAMMAR_IDS = new Set([...VALID_SYNTAX_IDS, ...VALID_MICRO_IDS]);
export const VALID_REGISTERS = new Set(['口語', '通用', '正式']);

export const LEVEL_WORD_RANGES = {
  'A2+': [120, 180],
  B1: [260, 350],
  B2: [350, 480],
  'B2+': [350, 480],
  C1: [450, 600],
  C1_PRO: [450, 600]
};

export const VALID_TRAP_TYPES = new Set([
  'paraphrase', 'verbatim_lure', 'similar_sound', 'self_correction',
  'not_given_overreach', 'extreme_word', 'partial_match', 'wrong_speaker',
  'wrong_time', 'opposite', 'word_limit', 'grammar_fit', 'time_pressure'
]);

const CRUTCH_OPENER_RE = /^(?:honestly|actually|well|so|look|wait|i\s+mean|to\s+be\s+honest|fair\s+(?:enough|call|play)|spot\s+on|hold\s+on)\b(?:\s*[,?!.—–:-]|$)/i;

const IRREGULAR_VERBS = {
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
  go: ['goes', 'went', 'gone', 'going'],
  do: ['does', 'did', 'done', 'doing'],
  have: ['has', 'had', 'having'],
  make: ['makes', 'made', 'making'],
  take: ['takes', 'took', 'taken', 'taking'],
  give: ['gives', 'gave', 'given', 'giving'],
  get: ['gets', 'got', 'gotten', 'getting'],
  put: ['puts', 'putting'],
  set: ['sets', 'setting'],
  run: ['runs', 'ran', 'running'],
  cut: ['cuts', 'cutting'],
  keep: ['keeps', 'kept', 'keeping'],
  hold: ['holds', 'held', 'holding'],
  bring: ['brings', 'brought', 'bringing'],
  build: ['builds', 'built', 'building'],
  buy: ['buys', 'bought', 'buying'],
  catch: ['catches', 'caught', 'catching'],
  choose: ['chooses', 'chose', 'chosen', 'choosing'],
  come: ['comes', 'came', 'coming'],
  draw: ['draws', 'drew', 'drawn', 'drawing'],
  drive: ['drives', 'drove', 'driven', 'driving'],
  fall: ['falls', 'fell', 'fallen', 'falling'],
  feel: ['feels', 'felt', 'feeling'],
  find: ['finds', 'found', 'finding'],
  grow: ['grows', 'grew', 'grown', 'growing'],
  hear: ['hears', 'heard', 'hearing'],
  know: ['knows', 'knew', 'known', 'knowing'],
  lead: ['leads', 'led', 'leading'],
  leave: ['leaves', 'left', 'leaving'],
  lose: ['loses', 'lost', 'losing'],
  meet: ['meets', 'met', 'meeting'],
  pay: ['pays', 'paid', 'paying'],
  rise: ['rises', 'rose', 'risen', 'rising'],
  say: ['says', 'said', 'saying'],
  see: ['sees', 'saw', 'seen', 'seeing'],
  sell: ['sells', 'sold', 'selling'],
  send: ['sends', 'sent', 'sending'],
  show: ['shows', 'showed', 'shown', 'showing'],
  speak: ['speaks', 'spoke', 'spoken', 'speaking'],
  spend: ['spends', 'spent', 'spending'],
  stand: ['stands', 'stood', 'standing'],
  strike: ['strikes', 'struck', 'striking'],
  teach: ['teaches', 'taught', 'teaching'],
  tell: ['tells', 'told', 'telling'],
  think: ['thinks', 'thought', 'thinking'],
  throw: ['throws', 'threw', 'thrown', 'throwing'],
  understand: ['understands', 'understood', 'understanding'],
  wear: ['wears', 'wore', 'worn', 'wearing'],
  win: ['wins', 'won', 'winning'],
  write: ['writes', 'wrote', 'written', 'writing']
};

export function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function readSeedSafe() {
  try {
    return fs.existsSync(SEED_PATH) ? readJson(SEED_PATH) : null;
  } catch {
    return null;
  }
}

export function assert(cond, msg, errors) {
  if (!cond) errors.push(msg);
}

export function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normTextLoose(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ').trim();
}

export function countWords(text) {
  return String(text || '').trim().split(/\s+/).filter(Boolean).length;
}

export function hasWholePhrase(text, phrase) {
  const clean = String(phrase || '').trim();
  if (!clean) return false;
  const pat = new RegExp(`(?:^|[^a-z0-9'])${escapeRegExp(clean)}(?:$|[^a-z0-9'])`, 'i');
  return pat.test(String(text || ''));
}

export function expandWordInflections(word) {
  const low = String(word || '').toLowerCase();
  const forms = new Set([
    low, `${low}s`, `${low}es`, `${low}ed`, `${low}d`, `${low}ing`,
    low.endsWith('e') ? `${low.slice(0, -1)}ing` : '',
    low.endsWith('y') ? `${low.slice(0, -1)}ies` : '',
    low.endsWith('y') ? `${low.slice(0, -1)}ied` : ''
  ].filter(Boolean));
  if (IRREGULAR_VERBS[low]) {
    IRREGULAR_VERBS[low].forEach(f => forms.add(f));
  }
  return Array.from(forms);
}

export function hasInflectedPhrase(text, phrase) {
  const clean = String(phrase || '').trim();
  if (!clean) return false;
  if (hasWholePhrase(text, clean)) return true;
  const parts = clean.split(/\s+/);
  const last = parts[parts.length - 1];
  const prefix = parts.slice(0, -1).join(' ');
  for (const f of expandWordInflections(last)) {
    const cand = prefix ? `${prefix} ${f}` : f;
    if (hasWholePhrase(text, cand)) return true;
  }
  if (parts.length >= 2) {
    const first = parts[0];
    const suffix = parts.slice(1).join(' ');
    for (const f of expandWordInflections(first)) {
      if (hasWholePhrase(text, `${f} ${suffix}`)) return true;
    }
  }
  return false;
}

export function checkUiLengthWarn(label, val, warnings, maxLen = 140) {
  const s = String(val || '').trim();
  if (s.length > maxLen) {
    warnings.push(`⚠️ ${label} 超過 ${maxLen} 字（目前 ${s.length} 字），手機卡片可能換行過長`);
  }
}

export function r4ContentOverlapRatio(a, b) {
  const stop = new Set([
    'the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'for', 'and', 'or', 'but', 'so',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'by', 'as', 'it', 'that', 'this',
    'with', 'from', 'he', 'she', 'they', 'we', 'you', 'his', 'her', 'their', 'our', 'your',
    'not', 'despite', 'although', 'though', 'while', 'whereas', 'because', 'since', 'if', 'unless'
  ]);
  const toksA = normTextLoose(a).split(' ').filter(t => t.length > 2 && !stop.has(t));
  const toksB = normTextLoose(b).split(' ').filter(t => t.length > 2 && !stop.has(t));
  if (toksA.length < 2 || toksB.length < 2) return 0;
  const setB = new Set(toksB);
  const hits = toksA.filter(t => setB.has(t)).length;
  return hits / Math.min(toksA.length, toksB.length);
}

export function tokenOverlapRatio(a, b) {
  const stop = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'for', 'and', 'or', 'is', 'are', 'was', 'were', 'be', 'by', 'as', 'it', 'that', 'this', 'with', 'from']);
  const toksA = normTextLoose(a).split(' ').filter(t => t.length > 2 && !stop.has(t));
  if (toksA.length < 4) return 0;
  const setB = new Set(normTextLoose(b).split(' ').filter(Boolean));
  const hits = toksA.filter(t => setB.has(t)).length;
  return hits / toksA.length;
}

function normalizeOpener(raw) {
  return String(raw || '').toLowerCase().replace(/[,?!.—–:-]+$/g, '').replace(/\s+/g, ' ').trim();
}

export function loadRecentOpeners(currentDateStr, maxPacks = 5) {
  const recent = new Map();
  if (!fs.existsSync(PACKS_DIR)) return recent;
  const files = fs.readdirSync(PACKS_DIR)
    .filter(f => /^\d{4}-\d{2}-\d{2}(?:-\d+)?\.json$/.test(f))
    .sort()
    .slice(-maxPacks);

  for (const file of files) {
    const packDate = file.replace(/\.json$/, '');
    try {
      const pack = readJson(path.join(PACKS_DIR, file));
      const rh = pack?.recentHistory || {};
      const scanTurns = (items, getTurns, getText) => {
        for (const it of (items || [])) {
          for (const t of (getTurns(it) || [])) {
            const m = String(getText(t) || '').trim().match(CRUTCH_OPENER_RE);
            if (!m) continue;
            const key = normalizeOpener(m[0]);
            if (!key) continue;
            if (!recent.has(key)) recent.set(key, new Set());
            recent.get(key).add(packDate);
          }
        }
      };
      scanTurns(rh.listening, it => it?.data?.segments, s => s?.text);
      scanTurns(rh.drama, it => it?.data?.dialogue, t => t?.en);
    } catch {
      // Ignore unreadable historical pack files
    }
  }
  return recent;
}

export function checkDialogueOpeners(label, turns, getText, getId, errors, warnings, skipOpenerCheck, recentOpeners = new Map()) {
  const hits = [];
  (turns || []).forEach((t, idx) => {
    const txt = String(getText(t) || '').trim();
    const m = txt.match(CRUTCH_OPENER_RE);
    if (m) hits.push({ id: getId(t, idx), opener: m[0].trim(), key: normalizeOpener(m[0]) });
  });
  if (hits.length >= 2) {
    const hitList = hits.map(h => `${h.id}("${h.opener}")`).join('、');
    const fixIds = hits.slice(1).map(h => h.id).join('、');
    const aiPrompt = `請只修改 ${label} 的 ${fixIds} 開頭，拿掉開頭語氣詞改為直接從動作／問句／具體細節切入，其餘欄位保持不變並輸出完整 JSON。`;
    if (hits.length >= 3 && !skipOpenerCheck) {
      errors.push(`${label}: 過多回合以制式語氣詞開頭（${hitList}），上限最多 1 輪。\n   📋 可直接貼給 AI 修改的指令：${aiPrompt}`);
    } else {
      warnings.push(`⚠️ ${label}: 有 ${hits.length} 輪以語氣詞開頭（${hitList}），建議精簡為最多 1 輪。\n   📋 若要微調可直接貼給 AI：${aiPrompt}`);
    }
  }
  hits.forEach(h => {
    const prevDates = recentOpeners.get(h.key);
    if (prevDates && prevDates.size > 0) {
      warnings.push(`ℹ️ ${label} ${h.id} 開頭 "${h.opener}" 在近期教材（${Array.from(prevDates).sort().join(', ')}）已出現過，可視語境保留或換種接話動作（不退件）。`);
    }
  });
}

export function checkEstMinutesWarn(items, isWeekend, warnings) {
  const mins = items.map(x => Number(x?.est_minutes || 0)).filter(n => n > 0);
  if (!mins.length) return;
  const total = mins.reduce((a, b) => a + b, 0);
  if (isWeekend) {
    if (total > 60) warnings.push(`⚠️ R9 週末包預估總時間 ${total} 分鐘超過上限 60 分鐘`);
  } else if (total < 35 || total > 55) {
    warnings.push(`⚠️ R9 平日包預估總時間 ${total} 分鐘超出建議區間 35–55 分鐘`);
  }
}

let _cachedStrategyCardIds = null;
export function getValidStrategyCardIds() {
  if (_cachedStrategyCardIds) return _cachedStrategyCardIds;
  try {
    const parsed = JSON.parse(fs.readFileSync(STRATEGY_CARDS_PATH, 'utf8'));
    _cachedStrategyCardIds = new Set((parsed.cards || []).map(c => c?.id).filter(Boolean));
  } catch {
    _cachedStrategyCardIds = new Set();
  }
  return _cachedStrategyCardIds;
}

export function validateStrategyQuestionMeta(q, ql, normFullText, errors, warnings, isReading) {
  const validCardIds = getValidStrategyCardIds();
  if (q.trap_type !== undefined) {
    assert(VALID_TRAP_TYPES.has(String(q.trap_type)), `${ql}: invalid trap_type "${q.trap_type}"`, errors);
  }
  if (q.strategy_card_id !== undefined && validCardIds.size > 0) {
    assert(validCardIds.has(String(q.strategy_card_id)), `${ql}: unknown strategy_card_id "${q.strategy_card_id}"`, errors);
  }
  if (Array.isArray(q.distractor_rationale)) {
    const opts = Array.isArray(q.options) && q.options.length ? q.options : (String(q.type || '').toLowerCase() === 'tfng' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : []);
    if (opts.length >= 2) {
      assert(q.distractor_rationale.length === opts.length - 1, `${ql}: distractor_rationale length ${q.distractor_rationale.length} must equal options.length - 1 (${opts.length - 1})`, errors);
    }
    q.distractor_rationale.forEach((dr, di) => {
      assert(typeof dr?.why_tempting_zh === 'string' && dr.why_tempting_zh.trim().length > 0, `${ql}.distractor_rationale[${di}]: why_tempting_zh required`, errors);
    });
  }
  if (q.paraphrase_pair && typeof q.paraphrase_pair === 'object') {
    const tq = String(q.paraphrase_pair.text_quote || '').trim();
    assert(tq.length > 0 && normFullText.includes(normTextLoose(tq)), `${ql}: paraphrase_pair.text_quote not found verbatim in source text`, errors);
  }
  if (isReading) {
    const isTfng = String(q.type || '').toLowerCase() === 'tfng';
    const opts = Array.isArray(q.options) && q.options.length ? q.options : (isTfng ? ['TRUE', 'FALSE', 'NOT GIVEN'] : []);
    const ansLabel = String(opts[q.answerIndex] || '').trim().toUpperCase();
    const isNG = isTfng && (ansLabel === 'NOT GIVEN' || q.answerIndex === 2);
    const hasStrategyMeta = q.trap_type !== undefined || q.strategy_card_id !== undefined || Array.isArray(q.distractor_rationale);
    if (isNG && hasStrategyMeta) {
      assert(typeof q.ng_reason_zh === 'string' && q.ng_reason_zh.trim().length > 0, `${ql}: NOT GIVEN answer requires ng_reason_zh`, errors);
    } else if (!isNG && hasStrategyMeta) {
      const hasEv = (typeof q.evidenceQuote === 'string' && q.evidenceQuote.trim().length > 0) || (Array.isArray(q.evidenceRefs) && q.evidenceRefs.length > 0);
      assert(hasEv, `${ql}: non-NG answer requires evidenceQuote or evidenceRefs`, errors);
    }
    if (!isTfng && Array.isArray(q.options) && typeof q.options[q.answerIndex] === 'string') {
      const ov = tokenOverlapRatio(q.options[q.answerIndex], normFullText);
      if (ov > 0.75) {
        warnings.push(`⚠️ ${ql}: 正確選項與原文詞彙重疊率 ${(ov * 100).toFixed(0)}% (>75%)，建議強化同義替換`);
      }
    }
  }
}
