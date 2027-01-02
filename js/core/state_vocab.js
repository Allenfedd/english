/* ============================================================================
   Core Sub-Module: State, Vocabulary, Learning Metrics & Text Helpers
   Registers on window.__DTCoreModules.stateVocab
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};

window.__DTCoreModules.stateVocab = function createCoreStateVocab(deps) {
  const {
    STORAGE_KEY,
    GIST_ID_KEY,
    GIST_TOKEN_KEY,
    GIST_LAST_SYNC_KEY,
    WORD_CACHE_KEY,
    isQuotaExceeded,
    offloadHeavyHistoryToIDB,
    migrateLocalStateV6ToV7,
    lemmatizeWord,
    showToast,
    renderGlobalMetrics,
    syncWithGist
  } = deps;

  const DAILY_LIMITS = (window.DTConfig && window.DTConfig.get('API_TUNING.dailyLimits')) || { newSaved: 12, reviewed: 25 };
  const GIST_AUTO_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;

  let state = null;
  let _isRestoringFromSync = false;
  let _isSyncingGist = false;
  let _quotaToastShown = false;
  let _gistPushTimer = null;
  const _lastWordStatusMap = new Map();

  function getTodayStr() {
    if (window.DTSharedText?.formatDateYmd) return window.DTSharedText.formatDateYmd(new Date());
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getPacificDateKey() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date()); }
    catch (e) { return getTodayStr(); }
  }

  function getDefaultDayMode() {
    const dow = new Date().getDay();
    return dow === 0 ? 'sunday' : (dow >= 1 && dow <= 3 ? 'toeic' : 'ielts');
  }

  function normalizeKey(str) {
    if (window.DTSharedText?.normalizeKey) return window.DTSharedText.normalizeKey(str);
    return String(str || '').toLowerCase().trim()
      .replace(/['’`]/g, "'")
      .replace(/-/g, ' ')
      .replace(/[^a-z0-9\s']/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function addDays(dateStr, days) {
    if (window.DTSharedText?.addDaysYmd) return window.DTSharedText.addDaysYmd(dateStr, days);
    const d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function cleanVocabStr(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }

  function normalizeWordStatus(st) {
    if (st === 'mastered' || st === 'learned' || st === 'archived') return 'mastered';
    if (st === 'review') return 'review';
    return 'unreviewed';
  }

  function stripLegacySrsFields(w) {
    if (!w || typeof w !== 'object') return w;
    const copy = { ...w };
    delete copy.srsBox;
    delete copy.nextReviewDate;
    delete copy.modeLevel;
    copy.status = normalizeWordStatus(copy.status);
    return copy;
  }

  function inferGrammarTag(tip = '', original = '', natural = '') {
    const text = `${tip} ${original} ${natural}`.toLowerCase();
    if (/which|who|that|關係子句|限定/.test(text)) return '#關係子句';
    if (/分詞|encouraged|having|participle/.test(text)) return '#分詞構句';
    if (/since|already|have |has |had |tense|時態|完成式/.test(text)) return '#時態完成式';
    if (/would|could|should|might|wish|were|假設|委婉|語氣/.test(text)) return '#假設與語氣';
    if (/although|despite|however|whereas|while|though|轉折|讓步/.test(text)) return '#轉折連接';
    if (/preposition|介係詞|subject to|by friday|on|in|at|for|with|搭配/.test(text)) return '#介係詞與搭配';
    if (/discuss|feedback|boring|bored|chinglish|可數|不可數|及物/.test(text)) return '#Chinglish矯正';
    if (/詞性|副詞|形容詞|被動|主動|promptly|reliable/.test(text)) return '#詞性與語態';
    return null;
  }

  function normalizeVocabPayload(raw, defaultSource = 'vocab_daily') {
    if (!raw || typeof raw !== 'object') return null;
    const word = cleanVocabStr(raw.word || raw.expr || raw.t || raw.phrase || raw.lemma || '');
    const normKey = normalizeKey(word);
    if (!word || !normKey) return null;
    const rawSources = Array.isArray(raw.sources) && raw.sources.length ? raw.sources : [raw.source || defaultSource];
    const sources = Array.from(new Set(rawSources.map(s => cleanVocabStr(s)).filter(Boolean)));
    const ctxSent = cleanVocabStr(raw.context_sentence || raw.contextSentence || raw.exampleEn || raw.example_en || '');
    const zhDef = cleanVocabStr(raw.zhDef || raw.zh_def || raw.zh || raw.meaning_zh || raw.nuance_zh || '');
    const collocation = cleanVocabStr(raw.collocation || raw.collocation_chunk || word);
    return {
      ...raw,
      word,
      normKey,
      lemma: cleanVocabStr(raw.lemma || lemmatizeWord(word) || word.toLowerCase()),
      pos: cleanVocabStr(raw.pos || 'n./v.'),
      level: ['A2+', 'B1', 'B2', 'C1'].includes(raw.level) ? raw.level : 'B2',
      track: raw.track === 'TOEIC' ? 'TOEIC' : 'IELTS',
      register: cleanVocabStr(raw.register || '通用'),
      enDef: cleanVocabStr(raw.enDef || raw.en_def || ''),
      zhDef,
      zh_def: zhDef,
      collocation,
      collocation_chunk: collocation,
      register_contrast: cleanVocabStr(raw.register_contrast || raw.registerContrast || raw.casual_alt || raw.plain_alt || ''),
      synonyms: cleanVocabStr(raw.synonyms || ''),
      exampleEn: cleanVocabStr(raw.exampleEn || raw.example_en || ctxSent || ''),
      exampleZh: cleanVocabStr(raw.exampleZh || raw.example_zh || ''),
      context_sentence: ctxSent,
      sources: sources.length ? sources : [defaultSource]
    };
  }

  function makeWordRecord(w, idx, batchDay = 1, defaultSource = 'vocab_daily') {
    const today = getTodayStr();
    const norm = normalizeVocabPayload(w, defaultSource) || {};
    const rawSources = Array.isArray(norm.sources) && norm.sources.length ? norm.sources : [w?.source || defaultSource];
    const sources = Array.from(new Set(rawSources.map(s => String(s || '').trim()).filter(Boolean)));
    const ctxSent = String(norm.context_sentence || '').trim();
    const wordText = String(norm.word || w?.word || '').trim();
    return {
      id: 'w_' + Date.now() + '_' + idx + '_' + normalizeKey(wordText).replace(/\s+/g, '_'),
      type: 'word',
      word: wordText,
      normKey: norm.normKey || normalizeKey(wordText),
      pos: norm.pos || 'n./v.',
      level: ['A2+', 'B1', 'B2', 'C1'].includes(norm.level) ? norm.level : 'B2',
      track: norm.track === 'TOEIC' ? 'TOEIC' : 'IELTS',
      register: norm.register || '通用',
      enDef: norm.enDef || '',
      zhDef: norm.zhDef || '',
      collocation: norm.collocation || wordText,
      synonyms: norm.synonyms || '',
      exampleEn: norm.exampleEn || ctxSent || '',
      exampleZh: norm.exampleZh || '',
      context_sentence: ctxSent,
      sources: sources.length ? sources : [defaultSource],
      batchDay,
      addedDate: today,
      status: normalizeWordStatus(w?.status)
    };
  }

  function makeSentenceFixRecord(item) {
    return {
      id: 'sf_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      type: 'sentence_fix',
      subtype: item.subtype || 'speaking',
      grammarTag: item.grammarTag || inferGrammarTag(item.tip, item.original, item.natural) || null,
      word: item.natural,
      normKey: normalizeKey(item.natural),
      original: item.original || '',
      natural: item.natural || '',
      formal: item.formal || '',
      tip: item.tip || '',
      zhDef: item.zh || item.tip || '口說修正句',
      level: item.level || 'B2',
      track: item.track || 'IELTS',
      register: item.register || '口說',
      voiceMeta: item.voiceMeta || null,
      addedDate: getTodayStr(),
      batchDay: state ? state.dayNumber : 1,
      status: 'review'
    };
  }

  function getDefaultExamDate() {
    const now = new Date();
    const y = now.getFullYear();
    const targetYear = now <= new Date(y, 0, 31, 23, 59, 59) ? y : y + 1;
    return `${targetYear}-01-31`;
  }

  function buildInitialState() {
    const today = getTodayStr();
    return {
      _storageSchemaVer: 7,
      dayNumber: 1,
      baseVocab: 1000,
      targetExamDate: getDefaultExamDate(),
      dayMode: getDefaultDayMode(),
      activeTab: 'today',
      activeDates: [],
      spokenDate: today,
      todaySpokenCount: 0,
      wpmHistory: [],
      speechOverrideCount: 0,
      todayDone: { date: today, speaking: false, listening: false, reading: false, vocab: false, quiz: false, drama: false },
      dailyCounts: { date: today, newSaved: 0, reviewed: 0 },
      stageDone: { 1: false, 2: false, 3: false },
      customMission: null,
      listeningPace: 'normal',
      ttsEngine: 'auto',
      ttsTierLimit: 15,
      ttsAllowModules: { listening: true, speaking: true, drama: true, vocab: true },
      ttsQuotaStats: { datePT: '', models: {} },
      grammarStats: {},
      grammarLessonRead: {},
      activeGrammarMission: null,
      examDrillCount: 0,
      weekendMockDone: false,
      sprintPlan: '2h',
      sprintChecked: {},
      recentHistory: { listening: [], reading: [], speaking: [], drama: [] },
      vocabView: 'list',
      globalMask: 'browse',
      sitcomHistory: [],
      lookupCache: {},
      learningMetrics: {
        latenciesMs: [],
        errorStats: { weak_form: 0, paraphrase: 0, trap: 0, vocab: 0 },
        dictationStats: { missedFunc: 0, totalFunc: 0 },
        part5Matrix: { fastOk: 0, slowOk: 0, fastWrong: 0, slowWrong: 0 },
        effectiveWpmHistory: []
      },
      words: (window.DTData?.INITIAL_TODAY_WORDS || []).map((w, i) => makeWordRecord(w, i, 1, 'vocab_daily'))
    };
  }

  function stampChangedWordStatuses() {
    try {
      if (!state || !Array.isArray(state.words)) return;
      const nowIso = new Date().toISOString();
      state.words.forEach(w => {
        if (!w || typeof w !== 'object') return;
        const k = normalizeKey(w.normKey || w.word || '');
        if (!k) return;
        const st = w.status || 'unreviewed';
        if (_lastWordStatusMap.has(k) && _lastWordStatusMap.get(k) !== st) w.statusUpdatedAt = nowIso;
        _lastWordStatusMap.set(k, st);
      });
    } catch (e) {}
  }

  function isGistAutoSyncDue() {
    try {
      const lastRaw = localStorage.getItem(GIST_LAST_SYNC_KEY) || '';
      if (!lastRaw) return true;
      const lastMs = Date.parse(lastRaw);
      return !Number.isFinite(lastMs) || (Date.now() - lastMs) >= GIST_AUTO_SYNC_INTERVAL_MS;
    } catch (e) { return true; }
  }

  function scheduleGistPush() {
    if (_isSyncingGist || _isRestoringFromSync) return;
    try {
      if (!localStorage.getItem(GIST_ID_KEY) || !localStorage.getItem(GIST_TOKEN_KEY)) return;
      if (!isGistAutoSyncDue()) return;
      clearTimeout(_gistPushTimer);
      _gistPushTimer = setTimeout(() => { syncWithGist({ silent: true }).catch(() => {}); }, 4500);
    } catch (e) {}
  }

  function saveState() {
    stampChangedWordStatuses();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      scheduleGistPush();
    } catch (e) {
      if (isQuotaExceeded(e) && offloadHeavyHistoryToIDB(state)) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          scheduleGistPush();
          return;
        } catch (e2) {}
      }
      if (!_quotaToastShown && typeof showToast === 'function') {
        _quotaToastShown = true;
        showToast('本機儲存空間接近上限，建議至設定清理舊快取');
      }
    }
  }

  function loadState() {
    const today = getTodayStr();
    let parsed = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch (e) {}

    const base = buildInitialState();
    // Accept parsed.words even when length === 0 so emptying all words never wipes progress
    if (parsed && Array.isArray(parsed.words)) {
      state = Object.assign(base, parsed);
      const dailySeedKeys = new Set([
        ...((window.DTData?.INITIAL_TODAY_WORDS || []).map(x => normalizeKey(x.word))),
        ...((window.DTData?.RESERVE_POOL || []).map(x => normalizeKey(x.word)))
      ]);
      state.words = state.words.map(w => {
        const nk = w.normKey || normalizeKey(w.word);
        const hasExplicit = Array.isArray(w.sources) && w.sources.length > 0 && !(w.sources.length === 1 && w.sources[0] === 'legacy');
        const defaultSrcs = (w.type !== 'sentence_fix' && !w.context_sentence && dailySeedKeys.has(nk)) ? ['vocab_daily'] : ['legacy'];
        const cleaned = stripLegacySrsFields(w);
        return {
          type: cleaned.type || 'word',
          batchDay: cleaned.batchDay || 1,
          ...(cleaned.type === 'sentence_fix' && !cleaned.grammarTag ? (() => { const gt = inferGrammarTag(cleaned.tip, cleaned.original, cleaned.natural); return gt ? { grammarTag: gt } : {}; })() : {}),
          ...cleaned,
          sources: hasExplicit ? cleaned.sources : defaultSrcs
        };
      });
      if (state.spokenDate !== today) { state.spokenDate = today; state.todaySpokenCount = 0; }
      if (!state.todayDone || state.todayDone.date !== today) {
        state.todayDone = { date: today, speaking: false, listening: false, reading: false, vocab: false, quiz: false, drama: false };
      } else {
        if (typeof state.todayDone.speaking !== 'boolean') state.todayDone.speaking = false;
        if (typeof state.todayDone.quiz !== 'boolean') state.todayDone.quiz = false;
        if (typeof state.todayDone.drama !== 'boolean') state.todayDone.drama = false;
      }
      if (!state.dailyCounts || state.dailyCounts.date !== today) state.dailyCounts = { date: today, newSaved: 0, reviewed: 0 };
      if (!state.targetExamDate) state.targetExamDate = getDefaultExamDate();
      if (typeof state.speechOverrideCount !== 'number') state.speechOverrideCount = 0;
      if (!Array.isArray(state.wpmHistory)) state.wpmHistory = [];
      if (!Array.isArray(state.sitcomHistory)) state.sitcomHistory = [];
      if (!Array.isArray(state.activeDates)) state.activeDates = [];
      if (!state.lookupCache || typeof state.lookupCache !== 'object') state.lookupCache = {};
      if (!state.recentHistory || typeof state.recentHistory !== 'object') state.recentHistory = { listening: [], reading: [], speaking: [], drama: [] };
      ['listening', 'reading', 'speaking', 'drama'].forEach(k => { if (!Array.isArray(state.recentHistory[k])) state.recentHistory[k] = []; });
      if (!['slow', 'normal', 'fast'].includes(state.listeningPace)) state.listeningPace = 'normal';
      if (!['auto', 'browser'].includes(state.ttsEngine)) state.ttsEngine = 'auto';
      if (typeof state.ttsTierLimit !== 'number' || state.ttsTierLimit <= 0) state.ttsTierLimit = 15;
      if (!state.ttsAllowModules || typeof state.ttsAllowModules !== 'object') state.ttsAllowModules = { listening: true, speaking: true, drama: true, vocab: true };
      if (!state.ttsQuotaStats || typeof state.ttsQuotaStats !== 'object') state.ttsQuotaStats = { datePT: '', models: {} };
      if (!['today', 'listening', 'reading', 'vocab'].includes(state.activeTab)) state.activeTab = 'today';
      if (!state.activeGrammarMission || typeof state.activeGrammarMission !== 'object' || !state.activeGrammarMission.nodeId) state.activeGrammarMission = null;
      migrateLocalStateV6ToV7(state);
    } else {
      state = base;
    }
    const prevRestore = _isRestoringFromSync;
    _isRestoringFromSync = true;
    try { saveState(); } finally { _isRestoringFromSync = prevRestore; }
    return state;
  }

  function reloadStateFromStorage() {
    const prevRestore = _isRestoringFromSync;
    _isRestoringFromSync = true;
    try {
      loadState();
      renderGlobalMetrics();
      if (window.DTApp?.refreshActiveView) window.DTApp.refreshActiveView();
    } finally { _isRestoringFromSync = prevRestore; }
    return state;
  }

  function getState() { return state || loadState(); }
  function setState(next) { state = next; return state; }

  function touchStreakToday() {
    const today = getTodayStr();
    if (!state.activeDates.includes(today)) { state.activeDates.push(today); saveState(); }
  }

  function calcStreak() {
    const set = new Set(state.activeDates || []);
    if (!set.size) return 0;
    const today = getTodayStr();
    let streak = 0, restUsedInWindow = 0, windowSteps = 0;
    const cur = new Date(today + 'T12:00:00');
    if (!set.has(today)) cur.setDate(cur.getDate() - 1);
    for (let i = 0; i < 365; i++) {
      const ds = cur.toISOString().slice(0, 10);
      if (set.has(ds)) {
        streak++; windowSteps++;
        if (windowSteps >= 7) { windowSteps = 0; restUsedInWindow = 0; }
      } else if (streak > 0 && restUsedInWindow < 1) {
        const prev = new Date(cur);
        prev.setDate(prev.getDate() - 1);
        if (set.has(prev.toISOString().slice(0, 10))) { restUsedInWindow++; windowSteps++; }
        else break;
      } else break;
      cur.setDate(cur.getDate() - 1);
    }
    return streak;
  }

  function incrementDailyCount(kind, delta = 1) {
    const today = getTodayStr();
    if (!state.dailyCounts || state.dailyCounts.date !== today) state.dailyCounts = { date: today, newSaved: 0, reviewed: 0 };
    if (kind === 'newSaved' || kind === 'reviewed') state.dailyCounts[kind] = (state.dailyCounts[kind] || 0) + delta;
  }

  function getDailyCounts() {
    const today = getTodayStr();
    return (!state.dailyCounts || state.dailyCounts.date !== today) ? { date: today, newSaved: 0, reviewed: 0 } : state.dailyCounts;
  }

  function getGrammarWeaknessStats() {
    const counts = {};
    (state.words || []).forEach(w => {
      if (w.type === 'sentence_fix') {
        const tag = w.grammarTag || inferGrammarTag(w.tip, w.original, w.natural);
        if (tag) counts[tag] = (counts[tag] || 0) + 1;
      }
    });
    return Object.entries(counts).map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count);
  }

  function markDailyTaskDone(task) {
    const today = getTodayStr();
    if (!state.todayDone || state.todayDone.date !== today) state.todayDone = { date: today, speaking: false, listening: false, reading: false, vocab: false, quiz: false, drama: false };
    if (task in state.todayDone) { state.todayDone[task] = true; touchStreakToday(); saveState(); renderGlobalMetrics(); }
  }

  function recordSpeechOverride() { state.speechOverrideCount = (state.speechOverrideCount || 0) + 1; saveState(); return state.speechOverrideCount; }

  function incrementSpoken(count = 1) {
    const today = getTodayStr();
    if (state.spokenDate !== today) { state.spokenDate = today; state.todaySpokenCount = 0; }
    state.todaySpokenCount += count;
    touchStreakToday(); saveState(); renderGlobalMetrics();
  }

  function recordWPM(wpm) {
    if (!wpm || wpm < 30 || wpm > 700) return;
    state.wpmHistory.push(Math.round(wpm));
    if (state.wpmHistory.length > 30) state.wpmHistory = state.wpmHistory.slice(-30);
    touchStreakToday(); saveState(); renderGlobalMetrics();
  }

  function getAverageWPM() {
    if (!state.wpmHistory || !state.wpmHistory.length) return 0;
    return Math.round(state.wpmHistory.reduce((a, b) => a + b, 0) / state.wpmHistory.length);
  }

  function addSentenceFix(item) {
    const norm = normalizeKey(item.natural);
    const exists = state.words.find(w => w.type === 'sentence_fix' && w.normKey === norm);
    if (exists) {
      exists.status = 'review';
      if (item.grammarTag) exists.grammarTag = item.grammarTag;
      saveState(); renderGlobalMetrics();
      return { added: false, record: exists };
    }
    const rec = makeSentenceFixRecord(item);
    state.words.unshift(rec);
    incrementDailyCount('newSaved', 1);
    touchStreakToday(); saveState(); renderGlobalMetrics();
    return { added: true, record: rec };
  }

  function addWordsWithDedup(candidates, batchDay = state.dayNumber, opts = {}) {
    const defaultSource = String(opts.source || 'vocab_daily').trim() || 'vocab_daily';
    const REAL_SOURCES = new Set(['reading', 'listening', 'drama']);
    const byKey = new Map();
    state.words.filter(w => w.type !== 'sentence_fix').forEach(w => {
      const nk = normalizeKey(w.word);
      if (nk && !byKey.has(nk)) byKey.set(nk, w);
    });
    const added = [], merged = [], duplicates = [];
    candidates.forEach((rawItem, idx) => {
      const item = normalizeVocabPayload(rawItem, defaultSource);
      if (!item || !item.word) return;
      const k = item.normKey;
      if (!k || window.DTData?.A1_A2_BLOCKLIST?.has(k)) { duplicates.push(item.word); return; }
      const incSources = Array.isArray(item.sources) && item.sources.length ? item.sources : [item.source || defaultSource];
      const existing = byKey.get(k);
      if (existing) {
        const curSources = Array.isArray(existing.sources) && existing.sources.length ? existing.sources : ['legacy'];
        const nextSources = Array.from(new Set([...curSources, ...incSources]));
        let changed = nextSources.length !== curSources.length;
        existing.sources = nextSources;
        const incCtx = String(item.context_sentence || item.exampleEn || '').trim();
        if (!existing.context_sentence && incSources.some(src => REAL_SOURCES.has(src)) && incCtx) {
          existing.context_sentence = incCtx;
          if (!existing.exampleEn) existing.exampleEn = incCtx;
          changed = true;
        }
        if (changed) { existing.updatedAt = Date.now(); merged.push(item.word); }
        else duplicates.push(item.word);
        return;
      }
      const rec = makeWordRecord(item, idx, batchDay, defaultSource);
      rec.updatedAt = Date.now();
      byKey.set(k, rec);
      state.words.unshift(rec);
      added.push(item.word);
    });
    if (added.length) incrementDailyCount('newSaved', added.length);
    if (added.length || merged.length) { saveState(); renderGlobalMetrics(); }
    return { added, merged, duplicates };
  }

  function markItemStatus(id, status, opts = {}) {
    const item = state.words.find(w => w.id === id);
    if (!item) return;
    const today = getTodayStr();
    delete item.srsBox; delete item.nextReviewDate; delete item.modeLevel;
    if (status === 'unreviewed' || status === 'unarchived') {
      item.status = 'unreviewed';
    } else if (status === 'mastered' || status === 'learned' || status === 'archived') {
      item.status = 'mastered';
      if (!Array.isArray(item.reviews)) item.reviews = [];
      item.reviews.push({ date: today, mode: opts.mode || 'recognition', ok: true, latencyMs: opts.latencyMs || null });
      if (item.reviews.length > 10) item.reviews = item.reviews.slice(-10);
      incrementDailyCount('reviewed', 1);
    } else {
      item.status = 'review';
      item.lapses = (item.lapses || 0) + 1;
      if (item.lapses >= 3) item.isLeech = true;
      if (!Array.isArray(item.reviews)) item.reviews = [];
      item.reviews.push({ date: today, mode: opts.mode || 'recognition', ok: false, latencyMs: opts.latencyMs || null });
      if (item.reviews.length > 10) item.reviews = item.reviews.slice(-10);
      incrementDailyCount('reviewed', 1);
    }
    item.updatedAt = Date.now();
    touchStreakToday(); saveState(); renderGlobalMetrics();
  }

  function markWordSpontaneousHit(wordOrKey, latencyMs = null) {
    const k = normalizeKey(wordOrKey);
    const item = k ? state.words.find(w => w.type !== 'sentence_fix' && w.normKey === k) : null;
    if (item) markItemStatus(item.id, 'learned', { mode: 'spontaneous', latencyMs });
  }

  return {
    DAILY_LIMITS,
    getTodayStr, getPacificDateKey, getDefaultDayMode, normalizeKey, addDays,
    normalizeVocabPayload, makeWordRecord, normalizeWordStatus, stripLegacySrsFields,
    inferGrammarTag, makeSentenceFixRecord, buildInitialState, loadState, reloadStateFromStorage,
    saveState, getState, setState, stampChangedWordStatuses, isGistAutoSyncDue, scheduleGistPush,
    getIsSyncingGist: () => _isSyncingGist, setIsSyncingGist: (v) => { _isSyncingGist = Boolean(v); },
    getIsRestoringFromSync: () => _isRestoringFromSync, setIsRestoringFromSync: (v) => { _isRestoringFromSync = Boolean(v); },
    touchStreakToday, calcStreak, incrementDailyCount, getDailyCounts, getGrammarWeaknessStats,
    markDailyTaskDone, recordSpeechOverride, incrementSpoken, recordWPM, getAverageWPM,
    addSentenceFix, addWordsWithDedup, markItemStatus, markWordSpontaneousHit
  };
};
