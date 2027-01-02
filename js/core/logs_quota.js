/* ============================================================================
   Core Sub-Module: ErrorLog, ChunkSRS (+IDB Overflow), Input/Output Logs & AI Quota
   Registers on window.__DTCoreModules.logsQuota
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};
window.__DTCoreModules.logsQuota = (deps) => {
  const {
    ERROR_LOG_KEY, CHUNK_SRS_KEY, INPUT_LOG_KEY, OUTPUT_LOG_KEY,
    getState, saveState, getTodayStr, normalizeKey, addDays,
    safeStorageGet, safeStorageSet, getGrammarNodeById, isValidGrammarId,
    resolveGrammarIdFromTagOrText, setGrammarNodeBlindspot, storageAdapter
  } = deps;
  function safeReadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) { return fallback; }
  }

  function safeWriteJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) { return false; }
  }

  function getErrorLog() {
    const data = safeReadJson(ERROR_LOG_KEY, { schemaVersion: 1, entries: [] });
    if (!Array.isArray(data.entries)) data.entries = [];
    return { schemaVersion: 1, entries: data.entries };
  }

  function saveErrorLog(log) {
    const clean = { schemaVersion: 1, entries: Array.isArray(log?.entries) ? log.entries : [] };
    return safeWriteJson(ERROR_LOG_KEY, clean);
  }

  function recordErrorLogEntry(input) {
    if (!input || !String(input.wrong_en || '').trim()) return null;
    const log = getErrorLog();
    const today = getTodayStr();
    const rawGid = String(input.grammar_id || input.grammar_tag || '').trim();
    const resolvedGid = rawGid
      ? (isValidGrammarId(rawGid.toUpperCase()) ? rawGid.toUpperCase() : resolveGrammarIdFromTagOrText(rawGid, input.wrong_en || ''))
      : resolveGrammarIdFromTagOrText('', input.wrong_en || '');
    const nk = normalizeKey(input.normKey || `${resolvedGid || 'GEN'} ${input.wrong_en}`);
    let existing = log.entries.find(e => (input.e_id && e.e_id === input.e_id) || e.normKey === nk);
    if (existing) {
      existing.miss_count = Number(existing.miss_count || 0) + 1;
      existing.hit_streak = 0;
      existing.last_seen = today;
      existing.status = 'active';
      existing.recheck_after = null;
      if (input.correct_en) existing.correct_en = String(input.correct_en).trim();
      if (resolvedGid) existing.grammar_id = resolvedGid;
      saveErrorLog(log);
      return existing;
    }
    const entry = {
      e_id: input.e_id || `E-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      kind: ['grammar', 'word', 'collocation', 'strategy'].includes(input.kind) ? input.kind : 'grammar',
      grammar_id: resolvedGid || null,
      trap_type: input.trap_type ? String(input.trap_type).trim() : null,
      q_type: input.q_type ? String(input.q_type).trim() : null,
      normKey: nk,
      wrong_en: String(input.wrong_en || '').trim(),
      correct_en: String(input.correct_en || '').trim(),
      origin: {
        date: input.origin?.date || today,
        module: input.origin?.module || 'grammar',
        ref: input.origin?.ref || ''
      },
      miss_count: Math.max(1, Number(input.miss_count || 1)),
      hit_streak: 0,
      last_seen: today,
      status: 'active',
      recheck_after: null
    };
    log.entries.unshift(entry);
    saveErrorLog(log);
    return entry;
  }

  function recordErrorLogHit(idOrKey, isCorrect) {
    const log = getErrorLog();
    const today = getTodayStr();
    const targetKey = normalizeKey(idOrKey);
    const entry = log.entries.find(e => e.e_id === idOrKey || e.normKey === targetKey);
    if (!entry) return null;
    entry.last_seen = today;
    if (isCorrect) {
      entry.hit_streak = Number(entry.hit_streak || 0) + 1;
      if (entry.hit_streak >= 3) {
        entry.status = 'mastered';
        entry.recheck_after = addDays(today, 30);
      }
    } else {
      entry.miss_count = Number(entry.miss_count || 0) + 1;
      entry.hit_streak = 0;
      entry.status = 'active';
      entry.recheck_after = null;
    }
    saveErrorLog(log);
    return entry;
  }

  let _chunkSrsOverflowCache = null;

  function _dedupChunkCards(head, overflow) {
    const out = [];
    const seen = new Set();
    for (const c of [...(Array.isArray(head) ? head : []), ...(Array.isArray(overflow) ? overflow : [])]) {
      if (!c || typeof c !== 'object') continue;
      const k = String(c.id || `${c.cloze_en || ''}::${c.answer_en || ''}`).trim();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(c);
    }
    return out;
  }

  function getChunkSrsStore() {
    const data = safeReadJson(CHUNK_SRS_KEY, {
      schemaVersion: 1,
      settings: { new_per_day: 8, max_reviews_per_day: 30 },
      cards: []
    });
    if (!data.settings || typeof data.settings !== 'object') {
      data.settings = { new_per_day: 8, max_reviews_per_day: 30 };
    }
    if (!Array.isArray(data.cards)) data.cards = [];
    const offloaded = Boolean(data.offloaded);
    const cards = (offloaded && Array.isArray(_chunkSrsOverflowCache) && _chunkSrsOverflowCache.length)
      ? _dedupChunkCards(data.cards, _chunkSrsOverflowCache)
      : data.cards;
    return { schemaVersion: 1, settings: data.settings, cards, offloaded };
  }

  async function loadFullChunkSrsStore() {
    const base = getChunkSrsStore();
    if (!base.offloaded) return base;
    let overflow = _chunkSrsOverflowCache;
    if (!Array.isArray(overflow)) {
      try {
        const blob = await storageAdapter.getBlob('dt_chunk_srs_overflow');
        overflow = Array.isArray(blob) ? blob : [];
        _chunkSrsOverflowCache = overflow;
      } catch (e) {
        overflow = [];
      }
    }
    return {
      schemaVersion: 1,
      settings: base.settings,
      cards: _dedupChunkCards(base.cards, overflow),
      offloaded: base.offloaded
    };
  }

  function saveChunkSrsStore(store) {
    const cards = Array.isArray(store?.cards) ? store.cards : [];
    const settings = store?.settings || { new_per_day: 8, max_reviews_per_day: 30 };
    if (cards.length > 2000) {
      const head = cards.slice(0, 2000);
      const overflow = cards.slice(2000);
      _chunkSrsOverflowCache = overflow;
      try { storageAdapter.setBlob('dt_chunk_srs_overflow', overflow); } catch (e) {}
      return safeWriteJson(CHUNK_SRS_KEY, { schemaVersion: 1, settings, cards: head, offloaded: true });
    }
    _chunkSrsOverflowCache = [];
    try { storageAdapter.deleteBlob?.('dt_chunk_srs_overflow'); } catch (e) {}
    return safeWriteJson(CHUNK_SRS_KEY, { schemaVersion: 1, settings, cards, offloaded: false });
  }

  function getInputLog() {
    const data = safeReadJson(INPUT_LOG_KEY, { schemaVersion: 1, entries: [] });
    if (!Array.isArray(data.entries)) data.entries = [];
    return { schemaVersion: 1, entries: data.entries };
  }

  function saveInputLog(log) {
    const clean = { schemaVersion: 1, entries: Array.isArray(log?.entries) ? log.entries : [] };
    return safeWriteJson(INPUT_LOG_KEY, clean);
  }

  function addInputLogEntry(entry) {
    const log = getInputLog();
    const item = {
      id: entry?.id || `in_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      date: entry?.date || getTodayStr(),
      source_id: entry?.source_id || 'custom',
      source_name: entry?.source_name || '',
      url: entry?.url || '',
      type: entry?.type || 'listening',
      accent: entry?.accent || 'mixed',
      level: entry?.level || 'B2',
      minutes: Math.max(1, Number(entry?.minutes || 10)),
      felt_difficulty: ['easy', 'just_right', 'hard'].includes(entry?.felt_difficulty) ? entry.felt_difficulty : 'just_right',
      topic_tags: Array.isArray(entry?.topic_tags) ? entry.topic_tags : [],
      summary_en: String(entry?.summary_en || '').trim(),
      summary_feedback: entry?.summary_feedback || null,
      chunks: Array.isArray(entry?.chunks) ? entry.chunks.slice(0, 2) : []
    };
    log.entries.unshift(item);
    saveInputLog(log);
    return item;
  }

  function getOutputLog() {
    const data = safeReadJson(OUTPUT_LOG_KEY, { schemaVersion: 1, entries: [] });
    if (!Array.isArray(data.entries)) data.entries = [];
    return { schemaVersion: 1, entries: data.entries };
  }

  function saveOutputLog(log) {
    const clean = { schemaVersion: 1, entries: Array.isArray(log?.entries) ? log.entries : [] };
    return safeWriteJson(OUTPUT_LOG_KEY, clean);
  }

  function addOutputLogEntry(entry) {
    const log = getOutputLog();
    const item = {
      id: entry?.id || `out_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      date: entry?.date || getTodayStr(),
      ...entry
    };
    log.entries.unshift(item);
    saveOutputLog(log);
    return item;
  }

  function mergeErrorLogData(localLog, incomingLog) {
    const base = { schemaVersion: 1, entries: Array.isArray(localLog?.entries) ? JSON.parse(JSON.stringify(localLog.entries)) : [] };
    const inc = Array.isArray(incomingLog?.entries) ? incomingLog.entries : [];
    const byKey = new Map();
    base.entries.forEach((e, i) => {
      if (e?.e_id) byKey.set(e.e_id, i);
      if (e?.normKey) byKey.set(`nk:${e.normKey}`, i);
    });
    let added = 0;
    inc.forEach(item => {
      if (!item || typeof item !== 'object') return;
      const idx = (item.e_id && byKey.has(item.e_id))
        ? byKey.get(item.e_id)
        : (item.normKey && byKey.has(`nk:${item.normKey}`) ? byKey.get(`nk:${item.normKey}`) : -1);
      if (idx === -1) {
        const copy = JSON.parse(JSON.stringify(item));
        const ni = base.entries.length;
        base.entries.push(copy);
        if (copy.e_id) byKey.set(copy.e_id, ni);
        if (copy.normKey) byKey.set(`nk:${copy.normKey}`, ni);
        added++;
      } else {
        const cur = base.entries[idx];
        cur.miss_count = Math.max(Number(cur.miss_count || 0), Number(item.miss_count || 0));
        if (String(item.last_seen || '') > String(cur.last_seen || '')) {
          cur.last_seen = item.last_seen;
          cur.hit_streak = Number(item.hit_streak || 0);
          cur.status = item.status || cur.status;
          cur.recheck_after = item.recheck_after ?? cur.recheck_after;
        }
      }
    });
    return { data: base, added };
  }

  function mergeChunkSrsData(localStore, incomingStore, schedOnly = false) {
    const base = {
      schemaVersion: 1,
      settings: localStore?.settings || incomingStore?.settings || { new_per_day: 8, max_reviews_per_day: 30 },
      cards: Array.isArray(localStore?.cards) ? JSON.parse(JSON.stringify(localStore.cards)) : []
    };
    const incCards = Array.isArray(incomingStore?.cards) ? incomingStore.cards : [];
    const byId = new Map(base.cards.map((c, i) => [c?.id, i]));
    const lastHistDate = (c) => {
      const h = Array.isArray(c?.history) ? c.history : [];
      if (h.length) return String(h[h.length - 1]?.d || '');
      return String(c?.sched?.last_review || c?.updatedAt || '');
    };
    let added = 0;
    incCards.forEach(ic => {
      if (!ic || !ic.id) return;
      if (!byId.has(ic.id)) {
        if (!schedOnly) {
          byId.set(ic.id, base.cards.length);
          base.cards.push(JSON.parse(JSON.stringify(ic)));
          added++;
        }
      } else {
        const cur = base.cards[byId.get(ic.id)];
        const incD = lastHistDate(ic);
        const curD = lastHistDate(cur);
        if (ic.sched && (!cur.sched || incD > curD)) {
          cur.sched = JSON.parse(JSON.stringify(ic.sched));
        }
        if (Array.isArray(ic.history) && ic.history.length) {
          const hist = Array.isArray(cur.history) ? cur.history : [];
          const seen = new Set(hist.map(h => `${h.d}|${h.g}|${h.ms || 0}`));
          ic.history.forEach(h => {
            const sig = `${h.d}|${h.g}|${h.ms || 0}`;
            if (!seen.has(sig)) {
              hist.push(JSON.parse(JSON.stringify(h)));
              seen.add(sig);
            }
          });
          hist.sort((a, b) => String(a.d || '').localeCompare(String(b.d || '')));
          cur.history = hist;
        }
      }
    });
    return { data: base, added };
  }

  function mergeByIdLog(localLog, incomingLog) {
    const base = { schemaVersion: 1, entries: Array.isArray(localLog?.entries) ? JSON.parse(JSON.stringify(localLog.entries)) : [] };
    const inc = Array.isArray(incomingLog?.entries) ? incomingLog.entries : [];
    const seen = new Set(base.entries.map(e => e?.id).filter(Boolean));
    let added = 0;
    inc.forEach(item => {
      if (!item || !item.id || seen.has(item.id)) return;
      base.entries.push(JSON.parse(JSON.stringify(item)));
      seen.add(item.id);
      added++;
    });
    base.entries.sort((a, b) => String(b?.date || '').localeCompare(String(a?.date || '')));
    return { data: base, added };
  }

  function getAiQuotaStats() {
    const s = getState();
    const today = getTodayStr();
    const month = today.slice(0, 7);
    if (!s.aiQuotaStats || typeof s.aiQuotaStats !== 'object') {
      s.aiQuotaStats = { month, totalCalls: 0, date: today, writingCallsToday: 0, dailyWritingLimit: 2 };
    }
    if (s.aiQuotaStats.month !== month) {
      s.aiQuotaStats.month = month;
      s.aiQuotaStats.totalCalls = 0;
    }
    if (s.aiQuotaStats.date !== today) {
      s.aiQuotaStats.date = today;
      s.aiQuotaStats.writingCallsToday = 0;
    }
    if (!Number.isFinite(Number(s.aiQuotaStats.dailyWritingLimit)) || Number(s.aiQuotaStats.dailyWritingLimit) < 1) {
      s.aiQuotaStats.dailyWritingLimit = 2;
    }
    return s.aiQuotaStats;
  }

  function recordAiCall(kind = 'general') {
    const q = getAiQuotaStats();
    q.totalCalls = Number(q.totalCalls || 0) + 1;
    if (kind === 'writing') {
      q.writingCallsToday = Number(q.writingCallsToday || 0) + 1;
    }
    saveState();
    return q;
  }

  function canRunWritingReview() {
    const q = getAiQuotaStats();
    const used = Number(q.writingCallsToday || 0);
    const limit = Number(q.dailyWritingLimit || 2);
    return { allowed: used < limit, used, limit };
  }

  function setDailyWritingLimit(n) {
    const q = getAiQuotaStats();
    q.dailyWritingLimit = Math.max(1, Math.min(20, Number(n) || 2));
    saveState();
    return q.dailyWritingLimit;
  }

  function getHideEstimatedScore() {
    return Boolean(getState().hideEstimatedScore);
  }

  function setHideEstimatedScore(flag) {
    const s = getState();
    s.hideEstimatedScore = Boolean(flag);
    saveState();
    return s.hideEstimatedScore;
  }

  return {
    safeReadJson, safeWriteJson,
    getErrorLog, saveErrorLog, recordErrorLogEntry, recordErrorLogHit,
    getChunkSrsStore, loadFullChunkSrsStore, saveChunkSrsStore,
    getInputLog, saveInputLog, addInputLogEntry,
    getOutputLog, saveOutputLog, addOutputLogEntry,
    mergeErrorLogData, mergeChunkSrsData, mergeByIdLog,
    getAiQuotaStats, recordAiCall, canRunWritingReview,
    setDailyWritingLimit, getHideEstimatedScore, setHideEstimatedScore
  };
};
