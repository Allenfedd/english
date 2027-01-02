/* ============================================================================
   英語實戰 v6.1+ (dt_english_os_v6) — Global Core Engine, Storage & Gemini API
   ============================================================================ */
window.DTCore = (() => {
  const STORAGE_KEY = 'dual_track_english_os_v6';
  const API_KEY_STORAGE = 'dual_track_gemini_api_key';
  const FONT_SCALE_STORAGE = 'dual_track_font_scale_v6';
  const LOADED_PACKS_KEY = 'dt_loaded_packs';
  const GIST_ID_KEY = 'dt_gist_sync_id';
  const GIST_TOKEN_KEY = 'dt_gist_sync_token';
  const GIST_LAST_SYNC_KEY = 'dt_gist_last_sync';
  const GIST_SYNC_FILENAME = 'dt_sync_state.json';
  const ERROR_LOG_KEY = 'dt_error_log';
  const CHUNK_SRS_KEY = 'dt_chunk_srs';
  const INPUT_LOG_KEY = 'dt_input_log';
  const OUTPUT_LOG_KEY = 'dt_output_log';

  const MODELS = [
    { id: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen（預設：主力）' },
    { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash（備援｜2027 同價建議用 Hydrogen）' },
    { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite（極速回應）' }
  ];

  function getTodayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getDefaultDayMode() {
    const dow = new Date().getDay();
    return dow === 0 ? 'sunday' : (dow >= 1 && dow <= 3 ? 'toeic' : 'ielts');
  }

  function normalizeKey(str) {
    return String(str || '').toLowerCase().trim()
      .replace(/['’`]/g, "'")
      .replace(/-/g, ' ')
      .replace(/[^a-z0-9\s']/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function addDays(dateStr, days) {
    const d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function cleanVocabStr(v) {
    return String(v || '').replace(/\s+/g, ' ').trim();
  }

  function normalizeVocabPayload(raw, defaultSource = 'vocab_daily') {
    if (!raw || typeof raw !== 'object') return null;
    const word = cleanVocabStr(raw.word || raw.expr || raw.t || raw.phrase || raw.lemma || '');
    const normKey = normalizeKey(word);
    if (!word || !normKey) return null;
    const rawSources = Array.isArray(raw.sources) && raw.sources.length
      ? raw.sources
      : [raw.source || defaultSource];
    const sources = Array.from(new Set(rawSources.map(s => cleanVocabStr(s)).filter(Boolean)));
    const ctxSent = cleanVocabStr(raw.context_sentence || raw.contextSentence || raw.exampleEn || raw.example_en || '');
    const zhDef = cleanVocabStr(raw.zhDef || raw.zh_def || raw.zh || raw.meaning_zh || raw.nuance_zh || '');
    const enDef = cleanVocabStr(raw.enDef || raw.en_def || '');
    const collocation = cleanVocabStr(raw.collocation || raw.collocation_chunk || word);
    const exampleEn = cleanVocabStr(raw.exampleEn || raw.example_en || ctxSent || '');
    const exampleZh = cleanVocabStr(raw.exampleZh || raw.example_zh || '');
    const registerContrast = cleanVocabStr(raw.register_contrast || raw.registerContrast || raw.casual_alt || raw.plain_alt || '');
    return {
      ...raw,
      word,
      normKey,
      lemma: cleanVocabStr(raw.lemma || lemmatizeWord(word) || word.toLowerCase()),
      pos: cleanVocabStr(raw.pos || 'n./v.'),
      level: ['A2+', 'B1', 'B2', 'C1'].includes(raw.level) ? raw.level : 'B2',
      track: raw.track === 'TOEIC' ? 'TOEIC' : 'IELTS',
      register: cleanVocabStr(raw.register || '通用'),
      enDef,
      zhDef,
      zh_def: zhDef,
      collocation,
      collocation_chunk: collocation,
      register_contrast: registerContrast,
      synonyms: cleanVocabStr(raw.synonyms || ''),
      exampleEn,
      exampleZh,
      context_sentence: ctxSent,
      sources: sources.length ? sources : [defaultSource]
    };
  }

  function makeWordRecord(w, idx, batchDay = 1, defaultSource = 'vocab_daily') {
    const today = getTodayStr();
    const norm = normalizeVocabPayload(w, defaultSource) || {};
    const rawSources = Array.isArray(norm.sources) && norm.sources.length
      ? norm.sources
      : [w?.source || defaultSource];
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

  const DAILY_LIMITS = (window.DTConfig && window.DTConfig.get('API_TUNING.dailyLimits')) || { newSaved: 12, reviewed: 25 };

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

  function makeSentenceFixRecord(item) {
    const today = getTodayStr();
    return {
      id: 'sf_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      type: 'sentence_fix',
      subtype: item.subtype || 'speaking', // 'speaking' | 'listening' | 'reading' | 'teacher' | 'part5'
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
      addedDate: today,
      batchDay: state.dayNumber,
      status: 'review'
    };
  }

  function getDefaultExamDate() {
    const now = new Date();
    const y = now.getFullYear();
    const candidate = new Date(y, 0, 31, 23, 59, 59);
    const targetYear = now <= candidate ? y : y + 1;
    return `${targetYear}-01-31`;
  }

  function buildInitialState() {
    const today = getTodayStr();
    return {
      dayNumber: 1,
      baseVocab: 1000,
      targetExamDate: getDefaultExamDate(),
      dayMode: getDefaultDayMode(),
      activeTab: 'today',
      // Core positive metrics
      activeDates: [],
      spokenDate: today,
      todaySpokenCount: 0,
      wpmHistory: [], // array of numbers
      speechOverrideCount: 0,
      todayDone: { date: today, listening: false, reading: false, vocab: false, quiz: false, drama: false },
      dailyCounts: { date: today, newSaved: 0, reviewed: 0 },
      // Speaking quest state
      stageDone: { 1: false, 2: false, 3: false },
      customMission: null,
      // Listening & Sprint extras
      listeningPace: 'normal', // 'slow' | 'normal' | 'fast'
      ttsEngine: 'auto', // 'auto' (Gemini TTS when key present) | 'browser'
      ttsTierLimit: 15, // 15 (Free Tier est.) | 100 (Tier 1 Paid)
      ttsAllowModules: { listening: true, speaking: true, drama: true, vocab: true },
      ttsQuotaStats: { datePT: '', models: {} },
      grammarStats: {}, // tag -> { correct, wrong, lastPracticed }
      grammarLessonRead: {}, // tag -> true
      activeGrammarMission: null, // { nodeId, title, formula, targetModule }
      examDrillCount: 0,
      weekendMockDone: false,
      sprintPlan: '2h',
      sprintChecked: {},
      // Unlimited manual-delete history + pinned items for Listening, Reading, Speaking & Drama
      recentHistory: { listening: [], reading: [], speaking: [], drama: [] },
      // Vocab review state
      vocabView: 'list',
      globalMask: 'browse',
      // Drama sitcom history (last 3 episode summaries)
      sitcomHistory: [],
      // Local word lookup cache
      lookupCache: {},
      // Pedagogical KPI metrics (v6 review)
      learningMetrics: {
        latenciesMs: [],
        errorStats: { weak_form: 0, paraphrase: 0, trap: 0, vocab: 0 },
        dictationStats: { missedFunc: 0, totalFunc: 0 },
        part5Matrix: { fastOk: 0, slowOk: 0, fastWrong: 0, slowWrong: 0 },
        effectiveWpmHistory: []
      },
      // Vocabulary + sentence_fix items
      words: window.DTData.INITIAL_TODAY_WORDS.map((w, i) => makeWordRecord(w, i, 1, 'vocab_daily'))
    };
  }

  let state = null;
  let _isRestoringFromSync = false;

  function loadState() {
    const today = getTodayStr();
    let parsed = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch (e) {}

    const base = buildInitialState();
    if (parsed && Array.isArray(parsed.words)) {
      state = Object.assign(base, parsed);
      const dailySeedKeys = new Set([
        ...((window.DTData?.INITIAL_TODAY_WORDS || []).map(x => normalizeKey(x.word))),
        ...((window.DTData?.RESERVE_POOL || []).map(x => normalizeKey(x.word)))
      ]);
      // Ensure backward compatibility on word items
      state.words = state.words.map(w => {
        const nk = w.normKey || normalizeKey(w.word);
        const hasExplicit = Array.isArray(w.sources) && w.sources.length > 0 && !(w.sources.length === 1 && w.sources[0] === 'legacy');
        const defaultSrcs = (w.type !== 'sentence_fix' && !w.context_sentence && dailySeedKeys.has(nk))
          ? ['vocab_daily']
          : ['legacy'];
        const cleaned = stripLegacySrsFields(w);
        return {
          type: cleaned.type || 'word',
          batchDay: cleaned.batchDay || 1,
          ...(cleaned.type === 'sentence_fix' && !cleaned.grammarTag ? (() => { const gt = inferGrammarTag(cleaned.tip, cleaned.original, cleaned.natural); return gt ? { grammarTag: gt } : {}; })() : {}),
          ...cleaned,
          sources: hasExplicit ? cleaned.sources : defaultSrcs
        };
      });
      // Reset daily spoken count & daily checklist across dates
      if (state.spokenDate !== today) {
        state.spokenDate = today;
        state.todaySpokenCount = 0;
      }
      if (!state.todayDone || state.todayDone.date !== today) {
        state.todayDone = { date: today, listening: false, reading: false, vocab: false, quiz: false, drama: false };
      } else {
        if (typeof state.todayDone.quiz !== 'boolean') state.todayDone.quiz = false;
        if (typeof state.todayDone.drama !== 'boolean') state.todayDone.drama = false;
      }
      if (!state.dailyCounts || state.dailyCounts.date !== today) {
        state.dailyCounts = { date: today, newSaved: 0, reviewed: 0 };
      }
      if (!state.targetExamDate) state.targetExamDate = getDefaultExamDate();
      if (typeof state.speechOverrideCount !== 'number') state.speechOverrideCount = 0;
      if (!Array.isArray(state.wpmHistory)) state.wpmHistory = [];
      if (!Array.isArray(state.sitcomHistory)) state.sitcomHistory = [];
      if (!Array.isArray(state.activeDates)) state.activeDates = [];
      if (!state.lookupCache || typeof state.lookupCache !== 'object') state.lookupCache = {};
      if (!state.recentHistory || typeof state.recentHistory !== 'object') state.recentHistory = { listening: [], reading: [], speaking: [], drama: [] };
      if (!Array.isArray(state.recentHistory.listening)) state.recentHistory.listening = [];
      if (!Array.isArray(state.recentHistory.reading)) state.recentHistory.reading = [];
      if (!Array.isArray(state.recentHistory.speaking)) state.recentHistory.speaking = [];
      if (!Array.isArray(state.recentHistory.drama)) state.recentHistory.drama = [];
      if (!['slow', 'normal', 'fast'].includes(state.listeningPace)) state.listeningPace = 'normal';
      if (!['auto', 'browser'].includes(state.ttsEngine)) state.ttsEngine = 'auto';
      if (typeof state.ttsTierLimit !== 'number' || state.ttsTierLimit <= 0) state.ttsTierLimit = 15;
      if (!state.ttsAllowModules || typeof state.ttsAllowModules !== 'object') {
        state.ttsAllowModules = { listening: true, speaking: true, drama: true, vocab: true };
      }
      if (!state.ttsQuotaStats || typeof state.ttsQuotaStats !== 'object') {
        state.ttsQuotaStats = { datePT: '', models: {} };
      }
      if (!['today', 'listening', 'reading', 'vocab'].includes(state.activeTab)) state.activeTab = 'today';
      if (!state.activeGrammarMission || typeof state.activeGrammarMission !== 'object' || !state.activeGrammarMission.nodeId) {
        state.activeGrammarMission = null;
      }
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
      if (window.DTApp && typeof window.DTApp.refreshActiveView === 'function') {
        window.DTApp.refreshActiveView();
      }
    } finally {
      _isRestoringFromSync = prevRestore;
    }
    return state;
  }

  /* ---- Storage Adapter (IndexedDB dt_english_data_v1 + localStorage Quota Guard) ---- */
  const DATA_IDB_NAME = 'dt_english_data_v1';
  const DATA_IDB_STORE = 'kv_blobs';
  const DATA_LS_FALLBACK_PREFIX = 'dt_blob_fb_';
  let dataIdbPromise = null;
  const _blobMemCache = new Map();
  let _quotaToastShown = false;

  function openDataDB() {
    if (dataIdbPromise) return dataIdbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    dataIdbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DATA_IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(DATA_IDB_STORE)) {
            db.createObjectStore(DATA_IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
    return dataIdbPromise;
  }

  const storageAdapter = {
    async getBlob(key) {
      if (!key) return null;
      if (_blobMemCache.has(key)) return _blobMemCache.get(key);
      const db = await openDataDB();
      if (db) {
        const hit = await new Promise((resolve) => {
          try {
            const tx = db.transaction(DATA_IDB_STORE, 'readonly');
            const req = tx.objectStore(DATA_IDB_STORE).get(key);
            req.onsuccess = () => resolve(req.result ?? null);
            req.onerror = () => resolve(null);
          } catch (e) {
            resolve(null);
          }
        });
        if (hit !== null) {
          _blobMemCache.set(key, hit);
          return hit;
        }
      }
      try {
        const raw = localStorage.getItem(DATA_LS_FALLBACK_PREFIX + key);
        if (raw) {
          const parsed = JSON.parse(raw);
          _blobMemCache.set(key, parsed);
          return parsed;
        }
      } catch (e) {}
      return null;
    },
    async setBlob(key, val) {
      if (!key) return false;
      _blobMemCache.set(key, val);
      const db = await openDataDB();
      if (db) {
        const ok = await new Promise((resolve) => {
          try {
            const tx = db.transaction(DATA_IDB_STORE, 'readwrite');
            tx.objectStore(DATA_IDB_STORE).put(val, key);
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
          } catch (e) {
            resolve(false);
          }
        });
        if (ok) return true;
      }
      try {
        localStorage.setItem(DATA_LS_FALLBACK_PREFIX + key, JSON.stringify(val));
        return true;
      } catch (e) {
        return false;
      }
    },
    async deleteBlob(key) {
      if (!key) return;
      _blobMemCache.delete(key);
      const db = await openDataDB();
      if (db) {
        try {
          const tx = db.transaction(DATA_IDB_STORE, 'readwrite');
          tx.objectStore(DATA_IDB_STORE).delete(key);
        } catch (e) {}
      }
      try { localStorage.removeItem(DATA_LS_FALLBACK_PREFIX + key); } catch (e) {}
    },
    async clearAllBlobs() {
      _blobMemCache.clear();
      const db = await openDataDB();
      if (db) {
        await new Promise((resolve) => {
          try {
            const tx = db.transaction(DATA_IDB_STORE, 'readwrite');
            tx.objectStore(DATA_IDB_STORE).clear();
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
          } catch (e) {
            resolve(false);
          }
        });
      }
      try {
        const toRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(DATA_LS_FALLBACK_PREFIX)) toRemove.push(k);
        }
        toRemove.forEach(k => localStorage.removeItem(k));
      } catch (e) {}
    }
  };

  function isQuotaExceeded(err) {
    return Boolean(
      err && (
        err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014
      )
    );
  }

  function offloadHeavyHistoryToIDB() {
    if (!state || !state.recentHistory) return false;
    let moved = false;
    ['reading', 'listening', 'drama', 'speaking'].forEach((kind) => {
      const list = state.recentHistory[kind];
      if (!Array.isArray(list)) return;
      list.forEach((rec) => {
        if (rec && rec.data && !rec.idbKey) {
          const idbKey = `hist_${kind}_${rec.id}`;
          storageAdapter.setBlob(idbKey, rec.data);
          rec.idbKey = idbKey;
          delete rec.data;
          moved = true;
        }
      });
    });
    return moved;
  }

  const _lastWordStatusMap = new Map();
  let _gistPushTimer = null;
  let _isSyncingGist = false;

  function stampChangedWordStatuses() {
    try {
      if (!state || !Array.isArray(state.words)) return;
      const nowIso = new Date().toISOString();
      state.words.forEach(w => {
        if (!w || typeof w !== 'object') return;
        const k = normalizeKey(w.normKey || w.word || '');
        if (!k) return;
        const st = w.status || 'unreviewed';
        if (_lastWordStatusMap.has(k) && _lastWordStatusMap.get(k) !== st) {
          w.statusUpdatedAt = nowIso;
        }
        _lastWordStatusMap.set(k, st);
      });
    } catch (e) {}
  }

  const GIST_AUTO_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;

  function isGistAutoSyncDue() {
    try {
      const lastRaw = localStorage.getItem(GIST_LAST_SYNC_KEY) || '';
      if (!lastRaw) return true;
      const lastMs = Date.parse(lastRaw);
      if (!Number.isFinite(lastMs)) return true;
      return (Date.now() - lastMs) >= GIST_AUTO_SYNC_INTERVAL_MS;
    } catch (e) {
      return true;
    }
  }

  function scheduleGistPush() {
    if (_isSyncingGist || _isRestoringFromSync) return;
    try {
      const gid = localStorage.getItem(GIST_ID_KEY);
      const tok = localStorage.getItem(GIST_TOKEN_KEY);
      if (!gid || !tok) return;
      if (!isGistAutoSyncDue()) return;
      clearTimeout(_gistPushTimer);
      _gistPushTimer = setTimeout(() => {
        syncWithGist({ silent: true }).catch(() => {});
      }, 4500);
    } catch (e) {}
  }

  function saveState() {
    stampChangedWordStatuses();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      scheduleGistPush();
    } catch (e) {
      if (isQuotaExceeded(e) && offloadHeavyHistoryToIDB()) {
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

  function getState() { return state || loadState(); }

  function touchStreakToday() {
    const today = getTodayStr();
    if (!state.activeDates.includes(today)) {
      state.activeDates.push(today);
      saveState();
    }
  }

  // Streak with 1 rest-day grace per 7-day window so a single break doesn't zero out progress
  function calcStreak() {
    const set = new Set(state.activeDates || []);
    if (!set.size) return 0;
    const today = getTodayStr();
    let streak = 0;
    let restUsedInWindow = 0;
    let windowSteps = 0;
    const cur = new Date(today + 'T12:00:00');
    if (!set.has(today)) cur.setDate(cur.getDate() - 1);
    for (let i = 0; i < 365; i++) {
      const ds = cur.toISOString().slice(0, 10);
      if (set.has(ds)) {
        streak++;
        windowSteps++;
        if (windowSteps >= 7) { windowSteps = 0; restUsedInWindow = 0; }
      } else if (streak > 0 && restUsedInWindow < 1) {
        // Peek one day earlier: only grant rest day if user was active before it
        const prev = new Date(cur);
        prev.setDate(prev.getDate() - 1);
        if (set.has(prev.toISOString().slice(0, 10))) {
          restUsedInWindow++;
          windowSteps++;
        } else {
          break;
        }
      } else {
        break;
      }
      cur.setDate(cur.getDate() - 1);
    }
    return streak;
  }

  function getDaysUntilExam() {
    const targetStr = state?.targetExamDate || getDefaultExamDate();
    const today = new Date(getTodayStr() + 'T00:00:00');
    const target = new Date(targetStr + 'T00:00:00');
    const diff = Math.ceil((target - today) / 86400000);
    const parts = targetStr.split('-');
    const shortLabel = parts.length === 3 ? `${parseInt(parts[1], 10)}/${parseInt(parts[2], 10)}` : '1/31';
    return { days: Math.max(0, diff), label: shortLabel, dateStr: targetStr };
  }

  function incrementDailyCount(kind, delta = 1) {
    const today = getTodayStr();
    if (!state.dailyCounts || state.dailyCounts.date !== today) {
      state.dailyCounts = { date: today, newSaved: 0, reviewed: 0 };
    }
    if (kind === 'newSaved' || kind === 'reviewed') {
      state.dailyCounts[kind] = (state.dailyCounts[kind] || 0) + delta;
    }
  }

  function getDailyCounts() {
    const today = getTodayStr();
    if (!state.dailyCounts || state.dailyCounts.date !== today) {
      return { date: today, newSaved: 0, reviewed: 0 };
    }
    return state.dailyCounts;
  }

  function getGrammarWeaknessStats() {
    const counts = {};
    (state.words || []).forEach(w => {
      if (w.type === 'sentence_fix') {
        const tag = w.grammarTag || inferGrammarTag(w.tip, w.original, w.natural);
        if (tag) counts[tag] = (counts[tag] || 0) + 1;
      }
    });
    return Object.entries(counts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  }

  function markDailyTaskDone(task) {
    const today = getTodayStr();
    if (!state.todayDone || state.todayDone.date !== today) {
      state.todayDone = { date: today, listening: false, reading: false, vocab: false, quiz: false, drama: false };
    }
    if (task in state.todayDone) {
      state.todayDone[task] = true;
      touchStreakToday();
      saveState();
      renderGlobalMetrics();
    }
  }

  function recordSpeechOverride() {
    state.speechOverrideCount = (state.speechOverrideCount || 0) + 1;
    saveState();
    return state.speechOverrideCount;
  }

  function incrementSpoken(count = 1) {
    const today = getTodayStr();
    if (state.spokenDate !== today) {
      state.spokenDate = today;
      state.todaySpokenCount = 0;
    }
    state.todaySpokenCount += count;
    touchStreakToday();
    saveState();
    renderGlobalMetrics();
  }

  function recordWPM(wpm) {
    if (!wpm || wpm < 30 || wpm > 700) return;
    state.wpmHistory.push(Math.round(wpm));
    if (state.wpmHistory.length > 30) state.wpmHistory = state.wpmHistory.slice(-30);
    touchStreakToday();
    saveState();
    renderGlobalMetrics();
  }

  function getAverageWPM() {
    if (!state.wpmHistory || !state.wpmHistory.length) return 0;
    const sum = state.wpmHistory.reduce((a, b) => a + b, 0);
    return Math.round(sum / state.wpmHistory.length);
  }

  function addSentenceFix(item) {
    const norm = normalizeKey(item.natural);
    const exists = state.words.find(w => w.type === 'sentence_fix' && w.normKey === norm);
    if (exists) {
      exists.status = 'review';
      if (item.grammarTag) exists.grammarTag = item.grammarTag;
      saveState();
      renderGlobalMetrics();
      return { added: false, record: exists };
    }
    const rec = makeSentenceFixRecord(item);
    state.words.unshift(rec);
    incrementDailyCount('newSaved', 1);
    touchStreakToday();
    saveState();
    renderGlobalMetrics();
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
      if (!k || window.DTData.A1_A2_BLOCKLIST.has(k)) {
        duplicates.push(item.word);
        return;
      }
      const incSources = Array.isArray(item.sources) && item.sources.length
        ? item.sources
        : [item.source || defaultSource];
      const existing = byKey.get(k);
      if (existing) {
        const curSources = Array.isArray(existing.sources) && existing.sources.length ? existing.sources : ['legacy'];
        const nextSources = Array.from(new Set([...curSources, ...incSources]));
        let changed = nextSources.length !== curSources.length;
        existing.sources = nextSources;
        const incCtx = String(item.context_sentence || item.exampleEn || '').trim();
        const isRealIncoming = incSources.some(src => REAL_SOURCES.has(src));
        if (!existing.context_sentence && isRealIncoming && incCtx) {
          existing.context_sentence = incCtx;
          if (!existing.exampleEn) existing.exampleEn = incCtx;
          changed = true;
        }
        if (changed) {
          existing.updatedAt = Date.now();
          merged.push(item.word);
        } else {
          duplicates.push(item.word);
        }
        return;
      }
      const rec = makeWordRecord(item, idx, batchDay, defaultSource);
      rec.updatedAt = Date.now();
      byKey.set(k, rec);
      state.words.unshift(rec);
      added.push(item.word);
    });
    if (added.length) incrementDailyCount('newSaved', added.length);
    if (added.length || merged.length) {
      saveState();
      renderGlobalMetrics();
    }
    return { added, merged, duplicates };
  }

  function markItemStatus(id, status, opts = {}) {
    const item = state.words.find(w => w.id === id);
    if (!item) return;
    const today = getTodayStr();
    delete item.srsBox;
    delete item.nextReviewDate;
    delete item.modeLevel;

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
    touchStreakToday();
    saveState();
    renderGlobalMetrics();
  }

  function markWordSpontaneousHit(wordOrKey, latencyMs = null) {
    const k = normalizeKey(wordOrKey);
    if (!k) return;
    const item = state.words.find(w => w.type !== 'sentence_fix' && w.normKey === k);
    if (!item) return;
    markItemStatus(item.id, 'learned', { mode: 'spontaneous', latencyMs });
  }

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

  const TOPIC_POOLS = {
    tech_biz: [
      'SaaS software rollout delay & team triage',
      'cross-timezone remote collaboration friction',
      'supply chain vendor rerouting under deadline',
      'client renewal pushback & scope negotiation',
      'corporate AI tool adoption vs hidden QA costs',
      'canceling unlimited PTO and unexpected effects'
    ],
    psych_life: [
      'decision fatigue & minimalist routines',
      'attention economy & short-form video detox',
      'sleep science & late-night caffeine myths',
      'habit loops & why willpower fails',
      'social battery & setting polite boundaries',
      'impulse spending & subscription fatigue'
    ],
    society_trend: [
      'urban housing crunch & micro-apartments',
      'aging cities & community care design',
      'public transit vs congestion pricing',
      'mid-career reskilling in an automated market',
      'cafe third-place economics & laptop bans',
      'food waste & ugly produce startups'
    ],
    travel_culture: [
      'airline rebooking chaos & travel insurance',
      'solo travel culture shock & local etiquette',
      'overtourism taxes in European & Asian cities',
      'remote workation expectations vs reality',
      'street food culture & tipping confusion abroad',
      'language barriers during medical or hotel stays'
    ]
  };

  function getRecentHistory(kind) {
    const s = getState();
    const list = s.recentHistory?.[kind] || [];
    const pinned = list.filter(x => x.pinned);
    const unpinned = list.filter(x => !x.pinned);
    return [...pinned, ...unpinned];
  }

  function pushRecentHistory(kind, data) {
    if (!data || !['listening', 'reading', 'speaking', 'drama'].includes(kind)) return;
    const s = getState();
    if (!s.recentHistory) s.recentHistory = { listening: [], reading: [], speaking: [], drama: [] };
    const list = s.recentHistory[kind] || [];
    const titleKey = String(data.title || data.episode_title || '').trim();
    const getEntryTitle = (x) => String(x?.title || x?.data?.title || x?.data?.episode_title || '').trim();
    const existing = titleKey ? list.find(x => getEntryTitle(x) === titleKey) : null;
    const rest = titleKey ? list.filter(x => getEntryTitle(x) !== titleKey) : list.slice();
    const defaultTitle = kind === 'listening' ? '精聽練習' : (kind === 'reading' ? '精讀文章' : (kind === 'drama' ? '單字微短劇' : '口說情境'));
    const clonedData = JSON.parse(JSON.stringify(data));
    const recId = existing?.id || (kind + '_' + Date.now());
    const useIdb = kind === 'reading' || Boolean(data?._examLong);
    const idbKey = useIdb ? `hist_${kind}_${recId}` : '';
    const entry = {
      id: recId,
      savedAt: getTodayStr(),
      title: titleKey || defaultTitle,
      _examLong: Boolean(data?._examLong),
      track: data?._examLong
        ? (kind === 'reading' ? '長篇精讀' : '長篇精聽')
        : (kind === 'drama'
          ? (data.mode === 'sitcom' ? `EP ${data._epNum || 1}` : (data._scene || '單集快刷'))
          : (data.track || 'IELTS')),
      level: data._level || data.level || 'B2',
      pinned: Boolean(existing?.pinned),
      hasAudio: Boolean(existing?.hasAudio || data._hasGeminiAudio),
      ...(useIdb ? { idbKey } : { data: clonedData })
    };

    const allWithNew = [entry, ...rest];
    const pinned = allWithNew.filter(x => x.pinned);
    const unpinned = allWithNew.filter(x => !x.pinned);
    s.recentHistory[kind] = [...pinned, ...unpinned];
    saveState();
    if (useIdb) {
      storageAdapter.setBlob(idbKey, clonedData);
    }
    return recId;
  }

  function togglePinRecentHistory(kind, id) {
    const s = getState();
    const list = s.recentHistory?.[kind] || [];
    const target = list.find(x => x.id === id);
    if (!target) return false;
    target.pinned = !target.pinned;
    const pinned = list.filter(x => x.pinned);
    const unpinned = list.filter(x => !x.pinned);
    s.recentHistory[kind] = [...pinned, ...unpinned];
    saveState();
    return target.pinned;
  }

  function deleteRecentHistory(kind, id) {
    const s = getState();
    const list = s.recentHistory?.[kind] || [];
    const target = list.find(x => x.id === id);
    const next = list.filter(x => x.id !== id);
    if (next.length === list.length) return false;
    if (target?.idbKey) storageAdapter.deleteBlob(target.idbKey);
    s.recentHistory[kind] = next;
    saveState();
    return true;
  }

  async function loadRecentHistoryData(kind, id) {
    const list = getRecentHistory(kind);
    const rec = list.find(x => x.id === id);
    if (!rec) return null;
    if (rec.data) return rec.data;
    if (rec.idbKey) return await storageAdapter.getBlob(rec.idbKey);
    return null;
  }

  function markRecentAudioCached(kind, title) {
    if (!title || !['listening', 'drama'].includes(kind)) return;
    const s = getState();
    const list = s.recentHistory?.[kind] || [];
    const key = String(title).trim();
    const target = list.find(x => String(x.title || x.data?.title || x.data?.episode_title || '').trim() === key);
    if (target && !target.hasAudio) {
      target.hasAudio = true;
      saveState();
    }
  }

  /* ---- Weekend / Deep Mode State (stored in state.weekendState) ---- */
  function getIsoWeekId(d = new Date()) {
    const dt = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
    return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }

  function getWeekendState() {
    const curWeek = getIsoWeekId();
    const def = {
      weekId: curWeek,
      startedAt: null,
      steps: { review: false, longListening: false, longReading: false, writing: false, backup: false },
      completedMinutes: null
    };
    const s = getState();
    const raw = (s && s.weekendState && typeof s.weekendState === 'object') ? s.weekendState : null;
    if (!raw || raw.weekId !== curWeek) {
      if (s) {
        s.weekendState = def;
        saveState();
      }
      return def;
    }
    return {
      ...def,
      ...raw,
      steps: { ...def.steps, ...(raw.steps || {}) }
    };
  }

  function saveWeekendState(wk) {
    const s = getState();
    if (!s) return;
    s.weekendState = wk;
    saveState();
  }

  function touchWeekendStart() {
    const wk = getWeekendState();
    if (!wk.startedAt) {
      wk.startedAt = Date.now();
      saveWeekendState(wk);
    }
    return wk;
  }

  function markWeekendStep(stepKey, done = true) {
    const wk = getWeekendState();
    if (!wk.startedAt && done) wk.startedAt = Date.now();
    if (stepKey in wk.steps) {
      wk.steps[stepKey] = Boolean(done);
    }
    const allDone = Object.values(wk.steps).every(Boolean);
    if (allDone && wk.startedAt && !wk.completedMinutes) {
      wk.completedMinutes = Math.max(1, Math.round((Date.now() - wk.startedAt) / 60000));
    }
    saveWeekendState(wk);
    if (typeof window !== 'undefined' && window.DTWeekend?.renderIfOpen) {
      window.DTWeekend.renderIfOpen();
    }
    if (typeof window !== 'undefined' && window.DTSpeaking?.render && getState().activeTab === 'today') {
      window.DTSpeaking.render();
    }
    return wk;
  }

  function resetWeekendState() {
    const wk = {
      weekId: getIsoWeekId(),
      startedAt: null,
      steps: { review: false, longListening: false, longReading: false, writing: false, backup: false },
      completedMinutes: null
    };
    saveWeekendState(wk);
    if (typeof window !== 'undefined' && window.DTWeekend?.renderIfOpen) {
      window.DTWeekend.renderIfOpen();
    }
    if (typeof window !== 'undefined' && window.DTSpeaking?.render && getState().activeTab === 'today') {
      window.DTSpeaking.render();
    }
    return wk;
  }

  function getWeeklyReportStats() {
    const s = getState();
    const cutoff = addDays(getTodayStr(), -6);
    const inWeek = (dateStr) => Boolean(dateStr && dateStr >= cutoff);
    const readings = (s.recentHistory?.reading || []).filter(r => inWeek(r.savedAt));
    const listenings = (s.recentHistory?.listening || []).filter(r => inWeek(r.savedAt));
    const dramas = (s.recentHistory?.drama || []).filter(r => inWeek(r.savedAt));
    const longCount = readings.filter(r => r._examLong).length + listenings.filter(r => r._examLong).length;
    const newWords = (s.words || []).filter(w => inWeek(w.addedDate)).length;
    const rawWpm = (s.wpmHistory || [])
      .map(x => {
        if (typeof x === 'number' && Number.isFinite(x) && x > 0) return x;
        if (x && typeof x === 'object' && (!x.date || inWeek(x.date)) && Number(x.wpm) > 0) return Number(x.wpm);
        return 0;
      })
      .filter(v => v > 0);
    const wpmSample = rawWpm.slice(-10);
    const avgWpm = wpmSample.length ? Math.round(wpmSample.reduce((a, b) => a + b, 0) / wpmSample.length) : null;
    const wk = getWeekendState();
    const focusMins = wk.completedMinutes || (wk.startedAt ? Math.max(1, Math.round((Date.now() - wk.startedAt) / 60000)) : null);
    return {
      readingCount: readings.filter(r => !r._examLong).length,
      listenDramaCount: listenings.filter(r => !r._examLong).length + dramas.length,
      longCount,
      newWords,
      avgWpm,
      focusMins
    };
  }

  async function saveIdbHistoryPatch(kind, id, updatedData) {
    const list = getRecentHistory(kind);
    const rec = list.find(x => x.id === id);
    if (rec?.idbKey) {
      await storageAdapter.setBlob(rec.idbKey, updatedData);
      return true;
    }
    if (rec) {
      rec.data = updatedData;
      saveState();
      return true;
    }
    return false;
  }

  function shouldRemindBackup() {
    const s = getState();
    const today = getTodayStr();
    if (s.backupReminderDismissedAt === today) return false;
    const histCount = ['listening', 'reading', 'drama', 'speaking']
      .reduce((sum, k) => sum + (s.recentHistory?.[k]?.length || 0), 0);
    if (histCount < 3 && (s.words || []).length < 15) return false;
    if (!s.lastBackupAt) return true;
    const lastTs = new Date(s.lastBackupAt + 'T12:00:00').getTime();
    const nowTs = new Date(today + 'T12:00:00').getTime();
    return (nowTs - lastTs) >= 7 * 86400000;
  }

  function dismissBackupReminder() {
    const s = getState();
    s.backupReminderDismissedAt = getTodayStr();
    saveState();
  }

  function hasTodayHistory(kind) {
    const today = getTodayStr();
    return getRecentHistory(kind).some(rec => rec.savedAt === today);
  }

  function pickBalancedTrack(kind, candidates = []) {
    if (!candidates.length) return null;
    const recent = getRecentHistory(kind).slice(0, 9);
    const counts = new Map(candidates.map(c => [c, 0]));
    recent.forEach(rec => {
      const val = kind === 'drama'
        ? (rec.data?.mode === 'sitcom' ? 'sitcom' : (rec.data?._scene || rec.track || 'single'))
        : (rec.data?.track || rec.track);
      if (counts.has(val)) counts.set(val, counts.get(val) + 1);
    });
    let minCount = Infinity;
    for (const c of candidates) {
      const n = counts.get(c) || 0;
      if (n < minCount) minCount = n;
    }
    const leastUsed = candidates.filter(c => (counts.get(c) || 0) === minCount);
    return leastUsed[Math.floor(Math.random() * leastUsed.length)];
  }

  function buildPersonalizationBlock(kind, topicPref = 'auto', customKeyword = '', useNews = false) {
    const s = getState();
    const today = getTodayStr();
    const recentTitles = getRecentHistory(kind).slice(0, 5).map(x => x.title).filter(Boolean);
    const vocabPool = (s.words || []).filter(w => w.type !== 'sentence_fix' && normalizeWordStatus(w.status) !== 'mastered');
    const reviewWords = vocabPool.filter(w => w.status === 'review');
    const unreviewedWords = vocabPool.filter(w => w.status !== 'review');
    const pickedReview = pickRandom(reviewWords, Math.min(3, reviewWords.length));
    const needMore = Math.max(0, 3 - pickedReview.length);
    const pickedUnreviewed = needMore > 0 ? pickRandom(unreviewedWords, Math.min(needMore, unreviewedWords.length)) : [];
    const pickedWords = [...pickedReview, ...pickedUnreviewed].map(w => w.word).filter(Boolean);

    let weakGrammarTag = '';
    if (s.grammarStats && typeof s.grammarStats === 'object') {
      const candidates = Object.entries(s.grammarStats)
        .map(([tag, rec]) => {
          const correct = Number(rec?.correct || 0);
          const wrong = Number(rec?.wrong || 0);
          const total = correct + wrong;
          return { tag, wrong, total, errorRate: total > 0 ? wrong / total : 0 };
        })
        .filter(x => x.total >= 3 && x.wrong >= 1 && x.errorRate >= 0.3)
        .sort((a, b) => (b.errorRate - a.errorRate) || (b.wrong - a.wrong));
      if (candidates.length) weakGrammarTag = candidates[0].tag;
    }

    let topicAngle = '';
    const kw = String(customKeyword || '').trim();
    if (useNews) {
      topicAngle = kw
        ? `Search recent real-world news (last 7-14 days) about "${kw}" and base the content on a real, concrete recent event or trend.`
        : `Search recent real-world international news (last 7-14 days, tech, economy, lifestyle, or culture) and base the content on a real, concrete recent event or trend.`;
    } else if (kw) {
      topicAngle = `Focus specifically on this topic/keyword: "${kw}".`;
    } else if (topicPref && TOPIC_POOLS[topicPref]) {
      topicAngle = `Angle/scenario inspiration: ${pickRandom(TOPIC_POOLS[topicPref], 1)[0]}.`;
    } else {
      const allTopics = Object.values(TOPIC_POOLS).flat();
      topicAngle = `Fresh angle inspiration (avoid clichés): ${pickRandom(allTopics, 1)[0]}.`;
    }

    const lines = [
      topicAngle,
      'ANTI-CLICHÉ & REALISM RULE: Include concrete details, realistic numbers, places, or verifiable details, or a genuine dilemma/viewpoint tension. Avoid generic textbook summaries like "in conclusion, balance is important".'
    ];
    if (recentTitles.length) {
      lines.push(`DO NOT repeat or overlap with these recently practiced titles: ${recentTitles.map(t => `"${t}"`).join(', ')}.`);
    }
    try {
      const hist = getGenHistory(kind).slice(0, 5);
      const idiomSet = new Set();
      for (const h of hist) {
        const arr = Array.isArray(h?.meta_tags?.regional_idioms)
          ? h.meta_tags.regional_idioms
          : (Array.isArray(h?.regional_idioms) ? h.regional_idioms : []);
        for (const expr of arr) {
          const clean = String(expr || '').trim();
          if (clean) idiomSet.add(clean);
        }
      }
      const recentIdioms = [...idiomSet];
      if (recentIdioms.length > 0) {
        lines.push(`Avoid repeating these recently used regional expressions (let them cool down for a few sessions): ${recentIdioms.join(', ')}.`);
      }
    } catch (e) {}
    if (pickedWords.length) {
      lines.push(`Naturally weave 2-3 of these learner review words/phrases into the text if they fit smoothly and naturally: ${pickedWords.join(', ')}.`);
    }
    if (weakGrammarTag) {
      lines.push(`If it fits smoothly and naturally, gently include 1 natural sentence illustrating "${weakGrammarTag}" for reinforcement.`);
    }
    return lines.join('\n');
  }

  function getPacificDateKey() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
    } catch (e) {
      return getTodayStr();
    }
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



  /* ---- Strangler Facade Sub-Module Wiring (window.__DTCoreModules.*) ---- */
  const _M = window.__DTCoreModules || {};

  // Forward-declared lazy proxies so every sub-module sees live bindings without stale refs
  let _ui = null;
  let _vaults = null;
  let _ai = null;
  let _gramDiv = null;
  let _sync = null;

  const _coreDeps = {
    STORAGE_KEY,
    API_KEY_STORAGE,
    FONT_SCALE_STORAGE,
    LOADED_PACKS_KEY,
    GIST_ID_KEY,
    GIST_TOKEN_KEY,
    GIST_LAST_SYNC_KEY,
    GIST_SYNC_FILENAME,
    ERROR_LOG_KEY,
    CHUNK_SRS_KEY,
    INPUT_LOG_KEY,
    OUTPUT_LOG_KEY,
    GRAMMAR_VAULT_KEY: 'dt_grammar_vault',
    IDIOM_VAULT_KEY: 'dt_idiom_vault',
    GRAMMAR_MAP_STATE_KEY: 'dt_grammar_map_state',
    GEN_HISTORY_KEY: 'dt_gen_history',
    WORD_CACHE_KEY: 'dt_word_cache',
    MODELS,
    getState,
    setState: (next) => { state = next; return state; },
    saveState,
    buildInitialState,
    loadState,
    reloadStateFromStorage,
    getTodayStr,
    normalizeKey,
    normalizeVocabPayload,
    normalizeWordStatus,
    stripLegacySrsFields,
    makeWordRecord,
    makeSentenceFixRecord,
    addDays,
    pickRandom,
    escapeHtml,
    escapeAttr,
    calcStreak,
    getDaysUntilExam,
    getDailyCounts,
    getDueCounts,
    getAverageWPM,
    getLearningDashboardStats,
    getGrammarWeaknessStats,
    getGrammarMasteryStats,
    getRecentHistory,
    incrementSpoken,
    addWordsWithDedup,
    loadRecentHistoryData,
    saveIdbHistoryPatch,
    offloadHeavyHistoryToIDB,
    openDataDB,
    getWeekendState,
    storageAdapter,
    calcKeywordOverlap,
    getIsSyncingGist: () => _isSyncingGist,
    setIsSyncingGist: (v) => { _isSyncingGist = Boolean(v); },
    getIsRestoringFromSync: () => _isRestoringFromSync,
    setIsRestoringFromSync: (v) => { _isRestoringFromSync = Boolean(v); },
    isGistAutoSyncDue,
    stampChangedWordStatuses,
    getApiKey: (...a) => _ai.getApiKey(...a),
    pickFamiliarGrammarItem: (...a) => _vaults.pickFamiliarGrammarItem(...a),
    pickFamiliarIdiomItem: (...a) => _vaults.pickFamiliarIdiomItem(...a),
    setGrammarNodeBlindspot: (...a) => _gramDiv.setGrammarNodeBlindspot(...a),
    recordGenHistory: (...a) => _gramDiv.recordGenHistory(...a),
    getGrammarMasterNodes: () => _gramDiv.GRAMMAR_MASTER_NODES,
    getCoachPicksRegistry: () => _gramDiv._coachPicksRegistry,
    _buildCoachPicksInnerHtml: (...a) => _gramDiv._buildCoachPicksInnerHtml(...a),
    safeStorageGet: (...a) => _ai.safeStorageGet(...a),
    safeStorageSet: (...a) => _ai.safeStorageSet(...a),
    safeStorageRemove: (...a) => _ai.safeStorageRemove(...a),
    icon: (...a) => _ui.icon(...a),
    showToast: (...a) => _ui.showToast(...a),
    hideToast: (...a) => _ui.hideToast(...a),
    renderGlobalMetrics: (...a) => _ui.renderGlobalMetrics(...a),
    normalizeVocabItem: (...a) => _ai.normalizeVocabItem(...a),
    getWordCacheItem: (...a) => _ai.getWordCacheItem(...a),
    recordAiCall: (...a) => _vaults.recordAiCall(...a),
    safeReadJson: (...a) => _vaults.safeReadJson(...a),
    safeWriteJson: (...a) => _vaults.safeWriteJson(...a),
    getErrorLog: (...a) => _vaults.getErrorLog(...a),
    saveErrorLog: (...a) => _vaults.saveErrorLog(...a),
    getChunkSrsStore: (...a) => _vaults.getChunkSrsStore(...a),
    loadFullChunkSrsStore: (...a) => _vaults.loadFullChunkSrsStore(...a),
    saveChunkSrsStore: (...a) => _vaults.saveChunkSrsStore(...a),
    getInputLog: (...a) => _vaults.getInputLog(...a),
    saveInputLog: (...a) => _vaults.saveInputLog(...a),
    getOutputLog: (...a) => _vaults.getOutputLog(...a),
    saveOutputLog: (...a) => _vaults.saveOutputLog(...a),
    mergeErrorLogData: (...a) => _vaults.mergeErrorLogData(...a),
    mergeChunkSrsData: (...a) => _vaults.mergeChunkSrsData(...a),
    mergeByIdLog: (...a) => _vaults.mergeByIdLog(...a),
    getGrammarVault: (...a) => _vaults.getGrammarVault(...a),
    getIdiomVault: (...a) => _vaults.getIdiomVault(...a),
    hasGrammarVaultItem: (...a) => _vaults.hasGrammarVaultItem(...a),
    hasIdiomVaultItem: (...a) => _vaults.hasIdiomVaultItem(...a),
    addGrammarVaultItem: (...a) => _vaults.addGrammarVaultItem(...a),
    addIdiomVaultItem: (...a) => _vaults.addIdiomVaultItem(...a),
    scrubCoachPicksInBackground: (...a) => _ai.scrubCoachPicksInBackground(...a),
    getGrammarNodeById: (...a) => _gramDiv.getGrammarNodeById(...a),
    isValidGrammarId: (...a) => _gramDiv.isValidGrammarId(...a),
    normalizeGrammarIds: (...a) => _gramDiv.normalizeGrammarIds(...a),
    resolveGrammarIdFromTagOrText: (...a) => _gramDiv.resolveGrammarIdFromTagOrText(...a),
    getGrammarMapState: (...a) => _gramDiv.getGrammarMapState(...a),
    getGrammarMapSummary: (...a) => _gramDiv.getGrammarMapSummary(...a),
    getActiveGrammarMission: (...a) => _gramDiv.getActiveGrammarMission(...a),
    getGenHistory: (...a) => _gramDiv.getGenHistory(...a)
  };

  _ui = _M.ui(_coreDeps);
  _ai = _M.ai(_coreDeps);
  _vaults = _M.vaultsLogs(_coreDeps);
  _gramDiv = _M.grammarDiversity(_coreDeps);
  _sync = _M.sync(_coreDeps);

  const {
    safeStorageGet, safeStorageSet, safeStorageRemove,
    getApiKey, saveApiKey, getSelectedModel, saveSelectedModel,
    getAccentPromptInstruction,
    COACH_MIN_SYSTEM_PROMPT, COACH_FEEDBACK_SYSTEM_PROMPT, GLOBAL_COACH_SYSTEM_PROMPT,
    buildCoachSystemInstruction, lemmatizeWord,
    getWordCacheItem, setWordCacheItem, cacheVocabGlossary,
    callGeminiJSON, mapApiError, renderApiErrorBanner, getWaitingStageText,
    activeGen, canStartGen, startActiveGen, completeActiveGen, failActiveGen,
    dismissActiveGen, openActiveGenResult, retryActiveGen, renderGlobalGenBar,
    callDecision2, scrubCoachPicksInBackground, scrubHighlightsWithDecision2,
    transcribeAudioWithGemini, classifyGrammarNodesWithDecision2, renderFallbackBadge
  } = _ai;

  const {
    renderVocabCard, renderGrammarPatternCard, icon,
    getFontScale, setFontScale, hideToast, showToast, renderGlobalMetrics
  } = _ui;

  const {
    GRAMMAR_VAULT_TAGS, IDIOM_VAULT_TAGS,
    inferGrammarVaultTag, inferIdiomVaultTag,
    getGrammarVault, hasGrammarVaultItem, addGrammarVaultItem,
    reviewGrammarVaultItem, removeGrammarVaultItem, pickFamiliarGrammarItem,
    getIdiomVault, hasIdiomVaultItem, addIdiomVaultItem,
    reviewIdiomVaultItem, removeIdiomVaultItem, pickDueIdiomItems, pickFamiliarIdiomItem,
    shadowCheckSentence,
    safeReadJson, safeWriteJson,
    getErrorLog, saveErrorLog, recordErrorLogEntry, recordErrorLogHit,
    getChunkSrsStore, loadFullChunkSrsStore, saveChunkSrsStore,
    getInputLog, saveInputLog, addInputLogEntry,
    getOutputLog, saveOutputLog, addOutputLogEntry,
    mergeErrorLogData, mergeChunkSrsData, mergeByIdLog,
    getAiQuotaStats, recordAiCall, canRunWritingReview,
    setDailyWritingLimit, getHideEstimatedScore, setHideEstimatedScore
  } = _vaults;

  const {
    GRAMMAR_MASTER_NODES, MICRO_TRAP_NODES, ALL_GRAMMAR_NODES,
    getGrammarNodeById, isValidGrammarId, getGrammarNode,
    normalizeGrammarIds, resolveGrammarIdFromTagOrText,
    getGrammarMapState, getGrammarNodeState, markGrammarNodeConcept,
    recordGrammarNodeInput, recordGrammarNodeOutput, setGrammarNodeBlindspot,
    getGrammarMapSummary, getActiveGrammarMission, setActiveGrammarMission,
    clearActiveGrammarMission, renderGrammarMissionBar, renderGrammarNodeBadges,
    openGrammarQuickDrawer, closeGrammarQuickDrawer,
    renderCoachPicksBox, toggleCoachPick, collectCoachPicks,
    DIVERSITY_MATRIX, getGenHistory, recordGenHistory, getDiversityOptions,
    toggleDiversityPanel, setDiversityMood, setDiversityTopic, rerollDiversityChips,
    pickDiversityChip, renderDiversityControls, buildDiversityDirective,
    getHomeDiversityPreview, swapHomeDiversityPreview
  } = _gramDiv;

  const {
    buildBackupPayload, restoreBackupPayload, mergeBackupPayload,
    getLoadedPackIds, syncStaticPacks, resetAllLearningData,
    getGistConfig, saveGistConfig, buildSyncStateSnapshot,
    buildCompactGeneratorState, setDifficultyTier, copyGeneratorStateCode,
    mergeSyncStateSnapshot, syncWithGist
  } = _sync;


  return {
    COACH_MIN_SYSTEM_PROMPT,
    COACH_FEEDBACK_SYSTEM_PROMPT,
    GLOBAL_COACH_SYSTEM_PROMPT,
    normalizeHighlights,
    getHighlightsByRole,
    resolveQuestionAnswerIndex,
    fuzzyFindSentenceIndex,
    buildClozeFromWords,
    MODELS,
    DAILY_LIMITS,
    getTodayStr,
    getPacificDateKey,
    getTtsQuotaStats,
    recordTtsUsage,
    resetTtsQuotaStats,
    isTtsModuleAllowed,
    recordGrammarAttempt,
    markGrammarLessonRead,
    getGrammarMasteryStats,
    getDefaultDayMode,
    normalizeKey,
    addDays,
    loadState,
    saveState,
    getState,
    touchStreakToday,
    calcStreak,
    getDaysUntilExam,
    getDailyCounts,
    inferGrammarTag,
    getGrammarWeaknessStats,
    markDailyTaskDone,
    recordSpeechOverride,
    incrementSpoken,
    recordWPM,
    getAverageWPM,
    addSentenceFix,
    normalizeVocabPayload,
    addWordsWithDedup,
    markItemStatus,
    markWordSpontaneousHit,
    recordLatency,
    recordErrorStat,
    recordDictationDiff,
    recordPart5Matrix,
    recordEffectiveWpm,
    getLearningDashboardStats,
    extractChineseGaps,
    getDueItemsForModule,
    getDailyPrimaryModule,
    getDueCounts,
    getDueBreakdown,
    isRealSourceItem,
    isPureDailyItem,
    getRecentHistory,
    pushRecentHistory,
    togglePinRecentHistory,
    deleteRecentHistory,
    markRecentAudioCached,
    shouldRemindBackup,
    dismissBackupReminder,
    hasTodayHistory,
    pickBalancedTrack,
    buildPersonalizationBlock,
    getApiKey,
    saveApiKey,
    getSelectedModel,
    saveSelectedModel,
    getAccentPromptInstruction,
    buildCoachSystemInstruction,
    lemmatizeWord,
    getWordCacheItem,
    setWordCacheItem,
    cacheVocabGlossary,
    renderVocabCard,
    renderGrammarPatternCard,
    GRAMMAR_MASTER_NODES,
    MICRO_TRAP_NODES,
    ALL_GRAMMAR_NODES,
    getGrammarNodeById,
    isValidGrammarId,
    getGrammarNode,
    normalizeGrammarIds,
    resolveGrammarIdFromTagOrText,
    getGrammarMapState,
    getGrammarNodeState,
    markGrammarNodeConcept,
    recordGrammarNodeInput,
    recordGrammarNodeOutput,
    setGrammarNodeBlindspot,
    getGrammarMapSummary,
    getActiveGrammarMission,
    setActiveGrammarMission,
    clearActiveGrammarMission,
    renderGrammarMissionBar,
    renderGrammarNodeBadges,
    openGrammarQuickDrawer,
    closeGrammarQuickDrawer,
    renderCoachPicksBox,
    toggleCoachPick,
    collectCoachPicks,
    callDecision2,
    scrubHighlightsWithDecision2,
    transcribeAudioWithGemini,
    classifyGrammarNodesWithDecision2,
    DIVERSITY_MATRIX,
    getGenHistory,
    recordGenHistory,
    getDiversityOptions,
    toggleDiversityPanel,
    setDiversityMood,
    setDiversityTopic,
    rerollDiversityChips,
    pickDiversityChip,
    renderDiversityControls,
    buildDiversityDirective,
    getHomeDiversityPreview,
    swapHomeDiversityPreview,
    buildBackupPayload,
    restoreBackupPayload,
    mergeBackupPayload,
    buildSyncStateSnapshot,
    mergeSyncStateSnapshot,
    getErrorLog,
    saveErrorLog,
    recordErrorLogEntry,
    recordErrorLogHit,
    getChunkSrsStore,
    loadFullChunkSrsStore,
    saveChunkSrsStore,
    getInputLog,
    saveInputLog,
    addInputLogEntry,
    getOutputLog,
    saveOutputLog,
    addOutputLogEntry,
    getAiQuotaStats,
    recordAiCall,
    canRunWritingReview,
    setDailyWritingLimit,
    getHideEstimatedScore,
    setHideEstimatedScore,
    getLoadedPackIds,
    syncStaticPacks,
    resetAllLearningData,
    getGistConfig,
    saveGistConfig,
    syncWithGist,
    buildCompactGeneratorState,
    setDifficultyTier,
    copyGeneratorStateCode,
    reloadStateFromStorage,
    GRAMMAR_VAULT_TAGS,
    IDIOM_VAULT_TAGS,
    inferGrammarVaultTag,
    inferIdiomVaultTag,
    getGrammarVault,
    hasGrammarVaultItem,
    addGrammarVaultItem,
    reviewGrammarVaultItem,
    removeGrammarVaultItem,
    pickFamiliarGrammarItem,
    getIdiomVault,
    hasIdiomVaultItem,
    addIdiomVaultItem,
    reviewIdiomVaultItem,
    removeIdiomVaultItem,
    pickDueIdiomItems,
    pickFamiliarIdiomItem,
    shadowCheckSentence,
    callGeminiJSON,
    renderFallbackBadge,
    icon,
    mapApiError,
    renderApiErrorBanner,
    getWaitingStageText,
    getFontScale,
    setFontScale,
    showToast,
    hideToast,
    activeGen,
    canStartGen,
    startActiveGen,
    completeActiveGen,
    failActiveGen,
    dismissActiveGen,
    openActiveGenResult,
    retryActiveGen,
    renderGlobalGenBar,
    renderGlobalMetrics,
    pickRandom,
    escapeHtml,
    escapeAttr,
    escapeRegex,
    calcKeywordOverlap,
    getStorageStats,
    storageAdapter,
    loadRecentHistoryData,
    saveIdbHistoryPatch,
    getWeekendState,
    touchWeekendStart,
    markWeekendStep,
    resetWeekendState,
    getWeeklyReportStats,
    cleanupLegacyAndCache,
    pruneArchivedWords,
    pruneArchivedFixes
  };
})();
