/* ============================================================================
   Core Sub-Module: Learning Metrics, Due Breakdown, Storage Stats & Text/Highlight Helpers
   Registers on window.__DTCoreModules.metricsUtils
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};
window.__DTCoreModules.metricsUtils = (deps) => {
  const {
    getState, saveState, getTodayStr, getPacificDateKey,
    normalizeKey, normalizeWordStatus, inferGrammarTag, addSentenceFix, renderGlobalMetrics
  } = deps;
  const state = new Proxy({}, {
    get: (_, k) => getState()[k],
    set: (_, k, v) => { getState()[k] = v; return true; }
  });
  function ensureLearningMetrics() {
    if (!state.learningMetrics || typeof state.learningMetrics !== 'object') {
      state.learningMetrics = {
        latenciesMs: [],
        errorStats: { weak_form: 0, paraphrase: 0, trap: 0, vocab: 0 },
        dictationStats: { missedFunc: 0, totalFunc: 0 },
        part5Matrix: { fastOk: 0, slowOk: 0, fastWrong: 0, slowWrong: 0 },
        effectiveWpmHistory: []
      };
    }
    return state.learningMetrics;
  }

  function recordLatency(ms) {
    if (typeof ms !== 'number' || ms <= 0 || ms > 60000) return;
    const lm = ensureLearningMetrics();
    lm.latenciesMs.push(Math.round(ms));
    if (lm.latenciesMs.length > 50) lm.latenciesMs = lm.latenciesMs.slice(-50);
    saveState();
  }

  function recordErrorStat(errType) {
    const lm = ensureLearningMetrics();
    if (!lm.errorStats) lm.errorStats = { weak_form: 0, paraphrase: 0, trap: 0, vocab: 0 };
    if (lm.errorStats[errType] !== undefined) {
      lm.errorStats[errType]++;
      saveState();
    }
  }

  function recordDictationDiff(missedFunc, totalFunc) {
    if (!totalFunc) return;
    const lm = ensureLearningMetrics();
    if (!lm.dictationStats) lm.dictationStats = { missedFunc: 0, totalFunc: 0 };
    lm.dictationStats.missedFunc += missedFunc;
    lm.dictationStats.totalFunc += totalFunc;
    saveState();
  }

  function recordPart5Matrix(sec, ok) {
    const lm = ensureLearningMetrics();
    if (!lm.part5Matrix) lm.part5Matrix = { fastOk: 0, slowOk: 0, fastWrong: 0, slowWrong: 0 };
    const fast = sec <= 10;
    if (ok && fast) lm.part5Matrix.fastOk++;
    else if (ok && !fast) lm.part5Matrix.slowOk++;
    else if (!ok && fast) lm.part5Matrix.fastWrong++;
    else lm.part5Matrix.slowWrong++;
    saveState();
  }

  function recordEffectiveWpm(wpm, accPct) {
    if (!wpm || wpm < 20) return;
    const lm = ensureLearningMetrics();
    if (!Array.isArray(lm.effectiveWpmHistory)) lm.effectiveWpmHistory = [];
    const eff = Math.round(wpm * (Math.max(0, Math.min(100, accPct)) / 100));
    lm.effectiveWpmHistory.push({ date: getTodayStr(), wpm: Math.round(wpm), acc: Math.round(accPct), effectiveWpm: eff });
    if (lm.effectiveWpmHistory.length > 20) lm.effectiveWpmHistory = lm.effectiveWpmHistory.slice(-20);
    saveState();
  }

  function getLearningDashboardStats() {
    const lm = ensureLearningMetrics();
    const lats = [...(lm.latenciesMs || [])].sort((a, b) => a - b);
    const medianLatencyMs = lats.length ? lats[Math.floor(lats.length / 2)] : null;
    const funcMissPct = lm.dictationStats?.totalFunc
      ? Math.round((lm.dictationStats.missedFunc / lm.dictationStats.totalFunc) * 100)
      : null;
    const effHist = lm.effectiveWpmHistory || [];
    const latestEffWpm = effHist.length ? effHist[effHist.length - 1].effectiveWpm : null;
    const day7OutputPct = null;
    return {
      medianLatencyMs,
      funcMissPct,
      latestEffWpm,
      day7OutputPct,
      errorStats: lm.errorStats || {},
      part5Matrix: lm.part5Matrix || { fastOk: 0, slowOk: 0, fastWrong: 0, slowWrong: 0 }
    };
  }

  function extractChineseGaps(userText, naturalText, contextTitle = '') {
    const matches = String(userText || '').match(/[\u4e00-\u9fff]+/g);
    if (!matches || !matches.length || !naturalText) return null;
    const zhChunk = matches.join(' ');
    const res = addSentenceFix({
      subtype: 'speaking',
      grammarTag: '#Chinglish矯正',
      original: `你那時想說「${zhChunk}」`,
      natural: naturalText,
      tip: `中文缺口紀錄（${contextTitle || '口說實戰'}）：下次直接說這句自然英文`,
      track: 'TOEIC',
      level: 'B2',
      register: '中文缺口'
    });
    if (res?.record) {
      res.record.gapContext = `你那時想說「${zhChunk}」`;
      saveState();
    }
    return zhChunk;
  }

  function getDueItemsForModule(limit = 4) {
    const due = getDueCounts();
    return [...(due.dueWords || []), ...(due.dueFixes || [])].slice(0, limit);
  }

  function getDailyPrimaryModule() {
    const dow = new Date().getDay();
    if (dow === 0) return { id: 'mock', label: '週末 20 分鐘微模考', desc: '計時實戰檢測本週弱點' };
    if (dow === 1 || dow === 4) return { id: 'listening', label: '今日主戰場：多口音精聽', desc: '先看題 → 一鏡到底 → 診斷階梯' };
    if (dow === 2 || dow === 5) return { id: 'reading', label: '今日主戰場：精讀與意群掃讀', desc: '意群配速 → 證據先行 → 長難句先切' };
    return { id: 'drama', label: '今日主戰場：微短劇問答留白', desc: '詞庫單字情境對話＋L3 即興接招' };
  }

  function isRealSourceItem(item) {
    if (!item) return false;
    if (item.type === 'sentence_fix') return true;
    const srcs = Array.isArray(item.sources) && item.sources.length ? item.sources : ['legacy'];
    return srcs.some(x => x === 'reading' || x === 'listening' || x === 'drama' || x === 'legacy');
  }

  function isPureDailyItem(item) {
    if (!item || item.type === 'sentence_fix') return false;
    if (isRealSourceItem(item)) return false;
    const srcs = Array.isArray(item.sources) ? item.sources : [];
    return srcs.includes('vocab_daily');
  }

  function getDueBreakdown() {
    const words = state.words || [];
    const calc = (pred) => {
      const pool = words.filter(pred);
      let review = 0, unreviewed = 0, mastered = 0;
      pool.forEach(w => {
        const st = normalizeWordStatus(w.status);
        if (st === 'review') review++;
        else if (st === 'mastered') mastered++;
        else unreviewed++;
      });
      return { total: pool.length, review, unreviewed, mastered, active: review + unreviewed, due: review, fresh: unreviewed };
    };
    const real = calc(isRealSourceItem);
    const daily = calc(isPureDailyItem);
    const all = calc(() => true);
    return { totalDue: all.active, real, daily, all };
  }

  function getDueCounts() {
    const sortPriority = (a, b) => (a.status === 'review' ? 0 : 1) - (b.status === 'review' ? 0 : 1);
    const dueFixes = state.words.filter(w => w.type === 'sentence_fix' && normalizeWordStatus(w.status) !== 'mastered').sort(sortPriority);
    const dueWords = state.words.filter(w => w.type !== 'sentence_fix' && normalizeWordStatus(w.status) !== 'mastered').sort(sortPriority);
    return { fixCount: dueFixes.length, wordCount: dueWords.length, dueFixes, dueWords };
  }


  function pickRandom(arr, n) {
    const c = [...arr];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c.slice(0, n);
  }

  function escapeHtml(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function escapeAttr(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;'); }
  function escapeRegex(s) { return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function calcKeywordOverlap(spoken, target) {
    const stop = new Set(['a','an','the','to','of','in','on','at','is','are','am','be','it','i','we','you','my','our','that','this','and','or','so','for','with']);
    const tokenize = (txt) => normalizeKey(txt).split(' ').filter(w => w.length >= 2 && !stop.has(w));
    const targetToks = tokenize(target);
    if (!targetToks.length) return 1;
    const spokenNorm = normalizeKey(spoken);
    let hits = 0;
    targetToks.forEach(tok => {
      const stem = tok.slice(0, Math.max(3, tok.length - 1));
      if (spokenNorm.includes(tok) || (stem.length >= 3 && spokenNorm.includes(stem))) hits++;
    });
    return hits / targetToks.length;
  }

  /* ---- Storage Diagnostics & Safe Cleanup ---- */
  function getStorageStats() {
    const s = getState();
    let totalBytes = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        const v = localStorage.getItem(k) || '';
        totalBytes += (k.length + v.length) * 2; // UTF-16 approx
      }
    } catch (e) {}
    let wordCacheCount = 0;
    try {
      const rawWc = localStorage.getItem('dt_word_cache');
      if (rawWc) {
        const parsedWc = JSON.parse(rawWc);
        if (parsedWc && typeof parsedWc === 'object') wordCacheCount = Object.keys(parsedWc).length;
      }
    } catch (e) {}
    const lookupCount = wordCacheCount + Object.keys(s.lookupCache || {}).length;
    const archivedWords = s.words.filter(w => w.type !== 'sentence_fix' && normalizeWordStatus(w.status) === 'mastered').length;
    const archivedFixes = s.words.filter(w => w.type === 'sentence_fix' && normalizeWordStatus(w.status) === 'mastered').length;
    return {
      totalKB: Math.round((totalBytes / 1024) * 10) / 10,
      legacyKB: 0,
      pctOf5MB: Math.min(100, Math.round((totalBytes / (5 * 1024 * 1024)) * 1000) / 10),
      totalItems: s.words.length,
      lookupCount,
      archivedWords,
      archivedFixes
    };
  }

  function cleanupLegacyAndCache() {
    const s = getState();
    let clearedWordCache = 0;
    try {
      const rawWc = localStorage.getItem('dt_word_cache');
      if (rawWc) {
        const parsedWc = JSON.parse(rawWc);
        if (parsedWc && typeof parsedWc === 'object') clearedWordCache = Object.keys(parsedWc).length;
      }
      localStorage.removeItem('dt_word_cache');
    } catch (e) {}
    const clearedLookup = clearedWordCache + Object.keys(s.lookupCache || {}).length;
    s.lookupCache = {};
    saveState();
    return { clearedLookup, clearedLegacy: 0 };
  }

  function pruneArchivedWords() {
    const s = getState();
    const toPrune = s.words.filter(w => w.type !== 'sentence_fix' && normalizeWordStatus(w.status) === 'mastered');
    if (!toPrune.length) return 0;
    s.baseVocab = Math.min(8000, (s.baseVocab || 0) + toPrune.length);
    s.words = s.words.filter(w => !(w.type !== 'sentence_fix' && normalizeWordStatus(w.status) === 'mastered'));
    saveState();
    renderGlobalMetrics();
    return toPrune.length;
  }

  function pruneArchivedFixes() {
    const s = getState();
    const before = s.words.length;
    s.words = s.words.filter(w => !(w.type === 'sentence_fix' && normalizeWordStatus(w.status) === 'mastered'));
    const removed = before - s.words.length;
    if (removed > 0) saveState();
    return removed;
  }

  function getTtsQuotaStats() {
    const s = getState();
    const pt = getPacificDateKey();
    if (!s.ttsQuotaStats || s.ttsQuotaStats.datePT !== pt) {
      s.ttsQuotaStats = { datePT: pt, models: {} };
      saveState();
    }
    return s.ttsQuotaStats;
  }

  function recordTtsUsage(model, status) {
    if (!model) return;
    const stats = getTtsQuotaStats();
    if (!stats.models[model]) {
      stats.models[model] = { ok: 0, r429: 0, exhausted: false };
    }
    const rec = stats.models[model];
    if (status === 'ok') {
      rec.ok = (rec.ok || 0) + 1;
      rec.exhausted = false;
    } else if (status === '429') {
      rec.r429 = (rec.r429 || 0) + 1;
      rec.exhausted = true;
    }
    saveState();
  }

  function resetTtsQuotaStats() {
    const s = getState();
    s.ttsQuotaStats = { datePT: getPacificDateKey(), models: {} };
    saveState();
  }

  function isTtsModuleAllowed(moduleName) {
    if (!moduleName) return true;
    const s = getState();
    return s.ttsAllowModules?.[moduleName] !== false;
  }

  function recordGrammarAttempt(tag, isCorrect) {
    const s = getState();
    if (!s.grammarStats || typeof s.grammarStats !== 'object') s.grammarStats = {};
    const key = tag || '#詞性與語態';
    if (!s.grammarStats[key]) s.grammarStats[key] = { correct: 0, wrong: 0, lastPracticed: '' };
    if (isCorrect) s.grammarStats[key].correct += 1;
    else s.grammarStats[key].wrong += 1;
    s.grammarStats[key].lastPracticed = getTodayStr();
    saveState();
  }

  function markGrammarLessonRead(tag) {
    const s = getState();
    if (!s.grammarLessonRead || typeof s.grammarLessonRead !== 'object') s.grammarLessonRead = {};
    s.grammarLessonRead[tag] = true;
    saveState();
  }

  function getGrammarMasteryStats() {
    const s = getState();
    const tags = (window.DTData && window.DTData.GRAMMAR_TAGS) || [];
    const fixes = (s.words || []).filter(w => w.type === 'sentence_fix');
    return tags.map(tag => {
      const rec = s.grammarStats?.[tag] || { correct: 0, wrong: 0, lastPracticed: '' };
      const fixItems = fixes.filter(w => (w.grammarTag || inferGrammarTag(w.tip, w.original, w.natural)) === tag);
      const activeFixes = fixItems.filter(w => w.status !== 'mastered').length;
      const totalWrong = rec.wrong + activeFixes;
      const totalAttempts = rec.correct + totalWrong;
      const accuracy = totalAttempts > 0 ? Math.round((rec.correct / totalAttempts) * 100) : null;
      let status = 'unstarted'; // unstarted | weak | practicing | mastered
      if (totalAttempts > 0) {
        if (accuracy < 65 || activeFixes >= 2) status = 'weak';
        else if (accuracy >= 85 && rec.correct >= 3 && activeFixes === 0) status = 'mastered';
        else status = 'practicing';
      }
      return {
        tag,
        correct: rec.correct,
        wrong: rec.wrong,
        activeFixes,
        totalAttempts,
        accuracy,
        status,
        lessonRead: Boolean(s.grammarLessonRead?.[tag]),
        lastPracticed: rec.lastPracticed || ''
      };
    });
  }


  function resolveQuestionAnswerIndex(q) {
    if (!q || !Array.isArray(q.options) || !q.options.length) return -1;
    if (typeof q.answerIndex === 'number' && q.answerIndex >= 0 && q.answerIndex < q.options.length) {
      return q.answerIndex;
    }
    const ans = String(q.answer || '').trim();
    if (!ans) return -1;
    const exact = q.options.indexOf(ans);
    if (exact >= 0) return exact;
    const low = ans.toLowerCase();
    return q.options.findIndex(opt => String(opt || '').trim().toLowerCase() === low);
  }

  function fuzzyFindSentenceIndex(sentences, quote, hintIdx = -1) {
    if (!Array.isArray(sentences) || !sentences.length) return -1;
    const norm = (str) => String(str || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (typeof hintIdx === 'number' && hintIdx >= 0 && hintIdx < sentences.length) {
      const hTxt = norm(sentences[hintIdx]);
      const qNorm = norm(quote);
      if (!qNorm || hTxt.includes(qNorm) || qNorm.includes(hTxt)) return hintIdx;
    }
    const qNorm = norm(quote);
    if (!qNorm) return (typeof hintIdx === 'number' && hintIdx >= 0 && hintIdx < sentences.length) ? hintIdx : -1;
    const exactIdx = sentences.findIndex(s => norm(s).includes(qNorm) || qNorm.includes(norm(s)));
    if (exactIdx >= 0) return exactIdx;
    const qToks = qNorm.split(' ').filter(t => t.length >= 3);
    if (!qToks.length) return -1;
    let bestIdx = -1, bestScore = 0;
    sentences.forEach((s, idx) => {
      const sn = norm(s);
      const hits = qToks.filter(t => sn.includes(t)).length / qToks.length;
      if (hits > bestScore) { bestScore = hits; bestIdx = idx; }
    });
    return bestScore >= 0.45 ? bestIdx : -1;
  }

  function normalizeHighlights(data) {
    if (!data || typeof data !== 'object') return [];
    const map = new Map();
    const upsert = (raw, role) => {
      const expr = String(raw?.expr || raw?.t || raw?.word || (typeof raw === 'string' ? raw : '') || '').trim();
      if (!expr) return;
      const key = normalizeKey(expr);
      if (!key) return;
      const prev = map.get(key) || {
        expr,
        lemma: String(raw?.lemma || raw?.l || expr).trim(),
        pos: String(raw?.pos || '').trim(),
        zh: String(raw?.zh || raw?.zh_def || '').trim(),
        collocation: String(raw?.collocation || raw?.collocation_chunk || '').trim(),
        casual_alt: String(raw?.casual_alt || raw?.register_contrast || '').trim(),
        roles: [],
        why_used_zh: String(raw?.why_used_zh || '').trim(),
        grammar_node_id: String(raw?.grammar_node_id || '').trim(),
        reason_badge: String(raw?.reason_badge || '').trim(),
        tag: String(raw?.tag || '').trim(),
        example_en: String(raw?.example_en || '').trim(),
        is_regional_slang: Boolean(raw?.is_regional_slang),
        region_badge: String(raw?.region_badge || '').trim()
      };
      if (Array.isArray(raw?.roles)) {
        raw.roles.forEach(r => { if (r && !prev.roles.includes(r)) prev.roles.push(r); });
      }
      if (role && !prev.roles.includes(role)) prev.roles.push(role);
      if (!prev.zh && (raw?.zh || raw?.zh_def)) prev.zh = String(raw.zh || raw.zh_def).trim();
      if (!prev.pos && raw?.pos) prev.pos = String(raw.pos).trim();
      if (!prev.collocation && (raw?.collocation || raw?.collocation_chunk)) prev.collocation = String(raw.collocation || raw.collocation_chunk).trim();
      if (!prev.casual_alt && (raw?.casual_alt || raw?.register_contrast)) prev.casual_alt = String(raw.casual_alt || raw.register_contrast).trim();
      if (!prev.why_used_zh && raw?.why_used_zh) prev.why_used_zh = String(raw.why_used_zh).trim();
      if (!prev.grammar_node_id && raw?.grammar_node_id) prev.grammar_node_id = String(raw.grammar_node_id).trim();
      if (!prev.reason_badge && raw?.reason_badge) prev.reason_badge = String(raw.reason_badge).trim();
      if (!prev.example_en && raw?.example_en) prev.example_en = String(raw.example_en).trim();
      map.set(key, prev);
    };
    if (Array.isArray(data.highlights)) data.highlights.forEach(h => upsert(h, null));
    if (Array.isArray(data.key_blockers)) data.key_blockers.forEach(b => upsert(b, 'blocker'));
    if (Array.isArray(data.vocab_glossary)) data.vocab_glossary.forEach(g => upsert(g, 'glossary'));
    if (Array.isArray(data.sentences)) {
      data.sentences.forEach(s => (s.glosses || []).forEach(g => { if (g.hl === 1 || g.hl === true) upsert(g, 'glossary'); }));
    }
    if (Array.isArray(data.segments)) {
      data.segments.forEach(seg => (seg.segment_vocab || []).forEach(v => upsert(v, 'glossary')));
    }
    if (Array.isArray(data.collocations)) data.collocations.forEach(c => upsert(c, 'collocation'));
    if (Array.isArray(data.curated_picks)) data.curated_picks.forEach(p => upsert(p, 'curated'));
    const list = Array.from(map.values());
    data.highlights = list;
    return list;
  }

  function getHighlightsByRole(data, role) {
    const list = (Array.isArray(data?.highlights) && data.highlights.length) ? data.highlights : normalizeHighlights(data);
    return role ? list.filter(h => Array.isArray(h.roles) && h.roles.includes(role)) : list;
  }

  function buildClozeFromWords(text, clozeWords) {
    const raw = String(text || '');
    if (!raw || !Array.isArray(clozeWords) || !clozeWords.length) return '';
    let result = raw;
    for (const cw of clozeWords) {
      const phrase = String(cw || '').trim();
      if (!phrase) continue;
      const escaped = escapeRegex(phrase);
      const re = new RegExp(`(?<!\\{\\{)\\b(${escaped})\\b(?!\\}\\})`, 'i');
      if (re.test(result)) result = result.replace(re, '{{$1}}');
    }
    return result;
  }



  return {
    recordLatency, recordErrorStat, recordDictationDiff, recordPart5Matrix, recordEffectiveWpm,
    getLearningDashboardStats, extractChineseGaps, getDueItemsForModule, getDailyPrimaryModule,
    isRealSourceItem, isPureDailyItem, getDueBreakdown, getDueCounts,
    pickRandom, escapeHtml, escapeAttr, escapeRegex, calcKeywordOverlap,
    getStorageStats, cleanupLegacyAndCache, pruneArchivedWords, pruneArchivedFixes,
    getTtsQuotaStats, recordTtsUsage, resetTtsQuotaStats, isTtsModuleAllowed,
    recordGrammarAttempt, markGrammarLessonRead, getGrammarMasteryStats,
    resolveQuestionAnswerIndex, fuzzyFindSentenceIndex, normalizeHighlights, getHighlightsByRole, buildClozeFromWords
  };
};
