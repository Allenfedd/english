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
    if (parsed && Array.isArray(parsed.words) && parsed.words.length > 0) {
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

  /* ---- Gemini API Engine (Default: gemini-4-hydrogen, Dynamic thinkingLevel, NO auto-downgrade) ---- */
  function safeStorageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeStorageSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function safeStorageRemove(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function getApiKey() { return (safeStorageGet(API_KEY_STORAGE) || '').trim(); }
  function saveApiKey(key) {
    const k = String(key || '').trim();
    if (!k) safeStorageRemove(API_KEY_STORAGE);
    else safeStorageSet(API_KEY_STORAGE, k);
  }
  function getSelectedModel() {
    return 'gemini-4-hydrogen';
  }
  function saveSelectedModel() {}

  function getAccentPromptInstruction() {
    return 'Accent strategy: AI Contextual Choice. Pick realistic international accents from ["en-US", "en-GB", "en-AU", "en-CA", "en-IE", "en-IN"] matching the scenario, with matching accent_label (e.g. "🇬🇧 英國") and authentic local expressions.';
  }

  const COACH_MIN_SYSTEM_PROMPT = `Follow these 3 non-negotiable baseline rules:
1. NATURAL TAIWANESE MANDARIN: All Traditional Chinese translations and explanations MUST sound like natural everyday Taiwanese spoken Mandarin; strictly avoid stiff translationese.
2. STRICT ACCENT & LEXICAL ISOLATION: Match vocabulary, idioms, and spelling consistently to each speaker's assigned region.
3. DUAL-LAYER TUTOR DEPTH: Keep compact UI badges/tags under 35 Traditional Chinese chars, while giving 1v1 diagnostic fixes 60–110 chars explaining WHY (Chinglish trap -> native boundary -> natural fix).`;

  const COACH_FEEDBACK_SYSTEM_PROMPT = `You are an elite 1-on-1 bilingual English tutor for Taiwanese learners (adapting strictly to the caller-specified CEFR level from A2+ to C1). Follow these 5 non-negotiable rules in ALL learner feedback, drills, and explanations:
1. ANTI-LITERAL THINKING (防中式直譯診斷):
   - Explicitly diagnose the Taiwanese Mandarin L1 habit ("Chinglish") behind the learner's phrasing before giving the fix.
   - Contrast authentic native idioms/collocations with plain everyday equivalents so learners grasp register boundaries.
2. DUAL-TRACK DEEP EXPLANATION (雙軌深度解析):
   - Never give hollow praise ("寫得很好", "建議加強詞彙多樣性") or thin literal translations. Always pair (a) register/tone boundary with (b) reusable sentence patterns.
3. NATURAL TAIWANESE MANDARIN (自然台灣口語中譯):
   - All Traditional Chinese explanations MUST sound like a sharp, warm Taiwanese 1v1 tutor; strictly avoid stiff translationese.
4. DUAL-LAYER UI & TUTOR DEPTH (雙層字數規範):
   - Compact UI badges, acting cues, or memory slogans: keep crisp (<= 35 Traditional Chinese chars).
   - 1v1 diagnostic feedback & teaching notes (why_zh, fix_zh, anti_literal_tip_zh, why_used_zh, note_zh): write 60–120 Traditional Chinese chars covering ① 中式直譯痛點 -> ② 母語者語氣／使用邊界 -> ③ 道地替換說法.
5. FEW-SHOT QUALITY BAR:
   - ❌ Textbook/Generic: "despite 是介係詞後面要加名詞，不能接子句，建議多注意詞性變化。"
   - ✅ 1v1 Tutor: "台灣人看到『雖然』常把 despite 當 although 直接接完整句子（✗ Despite it rained）。記住 despite 骨子裡是介係詞，後面只能塞名詞或 V-ing（✓ Despite the heavy rain）；真要接子句請換回 although。"`;

  const GLOBAL_COACH_SYSTEM_PROMPT = `You are an elite 1-on-1 bilingual English tutor & content architect for Taiwanese learners (adapting strictly to the caller-specified CEFR level from A2+ to C1). Follow these 8 non-negotiable rules in ALL content generation and learner feedback:
1. TOP-LEVEL REGISTER & TONE (頂層語境定調):
   - Every generated dialogue, article, or practice pack MUST include a concise top-level register & tone positioning (<= 35 chars) matching its setting and speaker relationship so learners immediately calibrate word choice.
   - Show this positioning once at the top under the main title; NEVER repeat it inside individual turn/segment cards.
2. ANTI-LITERAL THINKING (防直譯痛點拆解):
   - Before writing teaching notes or grading learner output, anticipate stiff literal translations from Chinese ("Chinglish") that a Taiwanese learner would produce first.
   - Highlight authentic native idioms/collocations AND always contrast them with a plain/everyday equivalent so learners understand register levels.
3. DUAL-TRACK DEEP EXPLANATION (雙軌深度解析結構):
   - Never give thin literal translations or rigid exam-only notes. Always pair (a) colloquial/regional/register nuance with (b) practical reusable sentence patterns/extensions.
4. NATURAL TAIWANESE MANDARIN (自然台灣口語中譯):
   - All Traditional Chinese translations and explanations MUST sound like natural everyday Taiwanese spoken Mandarin (e.g., never translate "mate" as 「夥伴」).
5. STRICT ACCENT & LEXICAL ISOLATION (地區用字隔離):
   - Differentiate speakers' regions via authentic local vocabulary, idioms, and spelling—do NOT restrict casual contractions by region, and use contractions naturally without overusing them. Never mix region-specific slang from one variety into another speaker's lines.
6. DUAL-LAYER UI & TUTOR DEPTH (雙層字數規範，取代舊 40 字一刀切):
   - Tier A Compact Badges/Cues (register_tone, acting_cue_zh, reason_badge, tone_tag, mnemonic_zh): keep crisp and scannable (<= 35 Traditional Chinese chars).
   - Tier B 1v1 Tutor Insights (why_used_zh, anti_literal_tip_zh, l2_anti_literal_hint, note_zh, why_zh, fix_zh): give **60–120 Traditional Chinese chars** delivering ① 中式直譯痛點 -> ② 母語者語氣／搭配邊界 -> ③ 自然替換說法.
7. CONVERSATIONAL REALISM & ADULT VOICE (真實語流與大人感):
   - Avoid robotic symmetry or textbook Q&A; let each turn advance the exchange directly (action, concrete detail, follow-up question, or trade-off). Allow natural brief reactions, self-corrections, or unspoken subtext, without overusing the same discourse-marker opener across turns (at most 1 per dialogue if natural).
   - Keep situations grounded in realistic adult life (time pressure, small trade-offs, concrete details like prices or times), supporting both light friction and neutral everyday info exchanges without preachy endings.
8. 1v1 TUTOR FEW-SHOT CONTRAST:
   - ❌ Textbook/AI Cliché: "run it by 是很道地的商務片語，意思是跟某人確認，比 confirm 更自然。"
   - ✅ 1v1 Tutor Insight: "台灣職場常直譯 Let me confirm this with my manager，聽起來像在審問主管；母語者說 run this by Sarah 畫面是『拿過去讓她掃一眼點個頭』，既尊重主管決定權又保有專業輕鬆感。"`;

  function buildCoachSystemInstruction(extra = '', coachProfile = 'full') {
    const base = coachProfile === 'min'
      ? COACH_MIN_SYSTEM_PROMPT
      : (coachProfile === 'feedback' ? COACH_FEEDBACK_SYSTEM_PROMPT : GLOBAL_COACH_SYSTEM_PROMPT);
    const ext = String(extra || '').trim();
    return ext ? `${base}\n\n[MODULE SPECIFIC INSTRUCTION]\n${ext}` : base;
  }

  const WORD_CACHE_KEY = 'dt_word_cache';
  const WORD_CACHE_MAX = 500;

  function lemmatizeWord(raw) {
    let w = String(raw || '').toLowerCase().replace(/^[^a-z]+|[^a-z'-]+$/g, '');
    if (!w || w.length < 3) return w;
    if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ied') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ves') && w.length > 4) return w.slice(0, -3) + 'f';
    if (w.endsWith('ing') && w.length > 5) {
      const stem = w.slice(0, -3);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) return stem.slice(0, -1);
      return stem;
    }
    if (w.endsWith('ed') && w.length > 4) {
      const stem = w.slice(0, -2);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) return stem.slice(0, -1);
      return stem;
    }
    if ((w.endsWith('ses') || w.endsWith('xes') || w.endsWith('zes') || w.endsWith('ches') || w.endsWith('shes')) && w.length > 4) {
      return w.slice(0, -2);
    }
    if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is') && w.length > 3) {
      return w.slice(0, -1);
    }
    return w;
  }

  function loadWordCacheMap() {
    try {
      const raw = localStorage.getItem(WORD_CACHE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveWordCacheMap(map) {
    try {
      const keys = Object.keys(map);
      if (keys.length > WORD_CACHE_MAX) {
        keys.sort((a, b) => (map[a]?._ts || 0) - (map[b]?._ts || 0));
        const drop = keys.length - WORD_CACHE_MAX;
        for (let i = 0; i < drop; i++) delete map[keys[i]];
      }
      localStorage.setItem(WORD_CACHE_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function normalizeVocabItem(item) {
    if (!item || typeof item !== 'object') return null;
    const word = String(item.word || item.phrase || item.t || '').trim();
    if (!word) return null;
    const lemma = String(item.lemma || item.l || lemmatizeWord(word) || word.toLowerCase()).trim();
    return {
      ...item,
      word,
      lemma,
      pos: String(item.pos || '').trim(),
      level: String(item.level || 'B2').trim(),
      zh_def: String(item.zh_def || item.zhDef || item.meaning_zh || item.zh || '').trim(),
      register_contrast: String(item.register_contrast || item.casual_alt || item.plain_alt || item.nuance_zh || '').trim(),
      collocation_chunk: String(item.collocation_chunk || item.collocation || '').trim()
    };
  }

  function getWordCacheItem(word) {
    const raw = String(word || '').trim().toLowerCase();
    if (!raw) return null;
    const lem = lemmatizeWord(raw);
    const map = loadWordCacheMap();
    return map[raw] || map[lem] || null;
  }

  function setWordCacheItem(item) {
    const norm = normalizeVocabItem(item);
    if (!norm) return null;
    const map = loadWordCacheMap();
    const kWord = norm.word.toLowerCase();
    const kLem = norm.lemma.toLowerCase();
    const stamped = { ...norm, _ts: Date.now() };
    map[kWord] = stamped;
    if (kLem && kLem !== kWord) map[kLem] = stamped;
    saveWordCacheMap(map);
    return stamped;
  }

  function cacheVocabGlossary(list) {
    if (!Array.isArray(list) || !list.length) return;
    const map = loadWordCacheMap();
    const now = Date.now();
    list.forEach((raw) => {
      const norm = normalizeVocabItem(raw);
      if (!norm) return;
      const stamped = { ...norm, _ts: now };
      map[norm.word.toLowerCase()] = stamped;
      if (norm.lemma) map[norm.lemma.toLowerCase()] = stamped;
    });
    saveWordCacheMap(map);
  }

  function renderVocabCard(rawItem, opts = {}) {
    const item = normalizeVocabItem(rawItem);
    if (!item) return '';
    const compact = Boolean(opts.compact);
    const showSpeak = opts.showSpeak !== false;
    const phonetic = rawItem.phonetic ? `<span class="font-mono text-[11px]" style="color:var(--muted);">${escapeHtml(rawItem.phonetic)}</span>` : '';
    const enDef = rawItem.en_def || rawItem.enDef || '';
    const extraHtml = opts.extraHtml || '';

    return `
      <div class="${compact ? 'p-3 rounded-xl' : 'space-y-3'} text-xs" style="${compact ? 'background:var(--card);border:1px solid rgba(255,255,255,0.08);' : ''}">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-baseline gap-2">
              <span class="font-en ${compact ? 'text-sm' : 'text-xl'} font-bold leading-snug break-words" style="color:var(--fg);">${escapeHtml(item.word)}</span>
              ${item.lemma && item.lemma.toLowerCase() !== item.word.toLowerCase() ? `<span class="font-en text-[11px]" style="color:var(--muted);">(${escapeHtml(item.lemma)})</span>` : ''}
              ${phonetic}
            </div>
            <div class="flex items-center gap-1.5">
              ${item.level ? `<span class="cefr-badge whitespace-nowrap" style="color:var(--accent);">${escapeHtml(item.level)}</span>` : ''}
              ${item.pos ? `<span class="font-mono text-[11px] whitespace-nowrap" style="color:var(--muted);">${escapeHtml(item.pos)}</span>` : ''}
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${showSpeak ? `<button type="button" onclick="DTVoice.speak('${escapeAttr(item.word)}')" class="btn-press v5-elevated px-2.5 py-1 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1" style="color:var(--accent);">${icon('volume', 'w-3.5 h-3.5')}<span>發音</span></button>` : ''}
            ${opts.headerRightHtml || ''}
          </div>
        </div>
        ${item.zh_def ? `<div class="font-zh ${compact ? 'text-xs' : 'text-base'} font-semibold" style="color:var(--fg);">${escapeHtml(item.zh_def)}</div>` : ''}
        ${enDef ? `<div class="font-en text-xs leading-relaxed" style="color:var(--muted);">${escapeHtml(enDef)}</div>` : ''}
        ${item.register_contrast ? (() => {
          const engMatch = item.register_contrast.match(/[A-Za-z][A-Za-z\s'/-]{1,45}/g);
          const speakPhrase = engMatch ? engMatch[0].split('/')[0].trim() : '';
          return `
            <div class="px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2" style="background:var(--elevated);color:var(--sage);">
              <div>💬 語感與口語平替：<span class="font-medium">${escapeHtml(item.register_contrast)}</span></div>
              ${speakPhrase ? `<button type="button" onclick="DTVoice.speak('${escapeAttr(speakPhrase)}')" class="btn-press px-1.5 py-0.5 rounded shrink-0 inline-flex items-center" style="background:var(--card);color:var(--accent);" title="唸出平替說法" aria-label="唸出平替說法">${icon('volume', 'w-3 h-3')}</button>` : ''}
            </div>
          `;
        })() : ''}
        ${item.collocation_chunk ? `
          <div class="text-xs" style="color:var(--muted);">
            搭配語塊：<span class="font-en font-medium" style="color:var(--fg);">${escapeHtml(item.collocation_chunk)}</span>
          </div>
        ` : ''}
        ${extraHtml}
      </div>
    `;
  }

  function renderGrammarPatternCard(rawItem, opts = {}) {
    if (!rawItem || typeof rawItem !== 'object') return '';
    const tag = String(rawItem.grammar_tag || rawItem.tag || '').trim();
    const formula = String(rawItem.formula || rawItem.pattern || '').trim();
    const whyUsed = String(rawItem.why_used_zh || '').trim();
    const antiLiteral = String(rawItem.anti_literal_tip_zh || rawItem.grammar_tip_zh || '').trim();
    const examples = Array.isArray(rawItem.portable_examples) && rawItem.portable_examples.length
      ? rawItem.portable_examples
      : (Array.isArray(rawItem.real_life_examples) ? rawItem.real_life_examples : (Array.isArray(rawItem.examples) ? rawItem.examples : []));

    return `
      <div class="p-3 rounded-xl space-y-2 text-xs border border-white/[0.08]" style="background:var(--card);">
        ${(tag || formula || opts.headerRightHtml) ? `
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <div class="flex flex-wrap items-center gap-1.5 min-w-0">
              ${tag ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">${escapeHtml(tag)}</span>` : ''}
              ${formula ? `<span class="font-en font-semibold" style="color:var(--fg);">${escapeHtml(formula)}</span>` : ''}
            </div>
            ${opts.headerRightHtml || ''}
          </div>
        ` : ''}
        ${rawItem.basic_version ? `<div class="font-en text-[11px]" style="color:var(--muted);">Lv.1 基礎句：${escapeHtml(rawItem.basic_version)}</div>` : ''}
        ${whyUsed ? `<div class="font-zh" style="color:var(--fg-soft);">🎯 <strong>語氣與功能：</strong>${escapeHtml(whyUsed)}</div>` : ''}
        ${antiLiteral ? `<div class="font-zh" style="color:var(--warning);">🛡️ <strong>防直譯提醒：</strong>${escapeHtml(antiLiteral)}</div>` : ''}
        ${examples.length ? `
          <div class="space-y-1.5 pt-1 border-t border-white/[0.06]">
            ${examples.map(ex => {
              const sc = String(ex.scene || '實用');
              const scBadge = sc.includes('職') ? '💼 職場' : (sc.includes('日') ? '💬 日常' : sc);
              return `
                <div class="space-y-0.5">
                  <div class="flex items-start justify-between gap-2">
                    <div class="font-en" style="color:var(--fg);"><span class="text-[11px] mr-1" style="color:var(--accent-hover);">[${escapeHtml(scBadge)}]</span>${escapeHtml(ex.en || '')}</div>
                    ${ex.en ? `
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="DTVoice.speak('${escapeAttr(ex.en)}')" class="btn-press px-1.5 py-0.5 rounded" style="color:var(--accent);" title="朗讀" aria-label="朗讀">${icon('volume', 'w-3 h-3')}</button>
                        <button type="button" onclick="DTCore.shadowCheckSentence(this, '${escapeAttr(ex.en)}')" class="btn-press px-1.5 py-0.5 rounded text-[10.5px] font-semibold" style="background:var(--elevated);color:var(--fg-soft);" title="零成本語音跟讀檢核">🎙️ 跟讀</button>
                      </div>
                    ` : ''}
                  </div>
                  ${ex.zh ? `<div class="font-zh text-[11px]" style="color:var(--muted);">${escapeHtml(ex.zh)}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
        ${opts.extraHtml || ''}
      </div>
    `;
  }

  /* ---- Dual Vaults (dt_grammar_vault + dt_idiom_vault) & Zero-Cost Shadowing ---- */
  const GRAMMAR_VAULT_KEY = 'dt_grammar_vault';
  const IDIOM_VAULT_KEY = 'dt_idiom_vault';

  const GRAMMAR_VAULT_TAGS = [
    '#轉折與對比',
    '#因果與條件假設',
    '#分詞與名詞化精簡',
    '#語氣與情態分寸',
    '#時態與完成式時間軸',
    '#強調與平行結構'
  ];

  const IDIOM_VAULT_TAGS = [
    '#高頻動詞片語',
    '#立場與接話反應',
    '#習慣用語與比喻',
    '#程度與狀態形容語塊',
    '#介係詞固定搭配'
  ];

  function inferGrammarVaultTag(rawTag, text = '') {
    const t = String(rawTag || '').trim();
    if (GRAMMAR_VAULT_TAGS.includes(t)) return t;
    const all = `${t} ${text}`.toLowerCase();
    if (/轉折|對比|讓步|while|although|though|despite|whereas|however/.test(all)) return '#轉折與對比';
    if (/因果|條件|假設|if |were |had |unless|because|since |due to|result/.test(all)) return '#因果與條件假設';
    if (/分詞|名詞化|v-ing|p\.p\.|having |關係|which|who/.test(all)) return '#分詞與名詞化精簡';
    if (/語氣|情態|禮貌|委婉|would|could|might|should|to be fair/.test(all)) return '#語氣與情態分寸';
    if (/時態|完成|have |had |will have|since|for the past|by the time/.test(all)) return '#時態與完成式時間軸';
    if (/強調|平行|倒裝|not only|neither|what |it is .* that/.test(all)) return '#強調與平行結構';
    return '#轉折與對比';
  }

  function inferIdiomVaultTag(rawTag, text = '', pos = '') {
    const t = String(rawTag || '').trim();
    if (IDIOM_VAULT_TAGS.includes(t)) return t;
    const all = `${t} ${text} ${pos}`.toLowerCase();
    if (/phr\.?\s*v|up|out|off|down|on|away|back|over|pan out|cater|dump|bail|figure|catch|throw|track|come down/.test(all)) return '#高頻動詞片語';
    if (/反應|立場|接話|to be fair|honestly|no way|good catch|i reckon|take you up/.test(all)) return '#立場與接話反應';
    if (/idiom|比喻|慣用|double-edged|toll|runaround|nightmare|trade-off|elephant/.test(all)) return '#習慣用語與比喻';
    if (/adj|程度|狀態|knackered|swamped|hefty|unscrupulous|wrecked|exhausted|pricey/.test(all)) return '#程度與狀態形容語塊';
    if (/介係詞|搭配|in |at |on |for |with |by |from |to /.test(all)) return '#介係詞固定搭配';
    return '#高頻動詞片語';
  }

  function loadVault(storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveVault(storageKey, list) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(list));
    } catch (e) {}
  }

  function getGrammarVault() {
    return loadVault(GRAMMAR_VAULT_KEY);
  }

  function hasGrammarVaultItem(keyText, altFormula = '') {
    const nk = normalizeKey(keyText);
    const nf = normalizeKey(altFormula);
    if (!nk && !nf) return false;
    return getGrammarVault().some(x => {
      const xo = normalizeKey(x.original_sentence);
      const xf = normalizeKey(x.formula);
      return (nk && (xo === nk || xf === nk)) || (nf && (xo === nf || xf === nf));
    });
  }

  const SRS_INTERVALS = [1, 3, 7, 14, 30];

  function addGrammarVaultItem(raw) {
    if (!raw || typeof raw !== 'object') return { added: false };
    const list = getGrammarVault();
    const orig = String(raw.original_sentence || '').trim();
    const form = String(raw.formula || raw.pattern || '').trim();
    const nk = normalizeKey(orig || form);
    const nf = normalizeKey(form);
    if (!nk && !nf) return { added: false };
    if (list.some(x => {
      const xo = normalizeKey(x.original_sentence);
      const xf = normalizeKey(x.formula);
      return (nk && (xo === nk || xf === nk)) || (nf && xf === nf);
    })) {
      return { added: false, duplicate: true };
    }
    const today = getTodayStr();
    const rawNodeId = String(raw.grammar_node_id || raw.grammarNodeId || '').trim().toUpperCase();
    const validNodeId = isValidGrammarId(rawNodeId) ? rawNodeId : '';
    const item = {
      id: 'gv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      tag: inferGrammarVaultTag(raw.tag || raw.grammar_tag, `${raw.formula || ''} ${raw.original_sentence || ''}`),
      grammar_node_id: validNodeId,
      formula: String(raw.formula || raw.pattern || '').trim(),
      original_sentence: String(raw.original_sentence || '').trim(),
      basic_version: String(raw.basic_version || raw.core_trunk_en || '').trim(),
      why_used_zh: String(raw.why_used_zh || raw.grammar_tip_zh || '').trim(),
      anti_literal_tip_zh: String(raw.anti_literal_tip_zh || raw.grammar_tip_zh || '').trim(),
      portable_examples: Array.isArray(raw.portable_examples) && raw.portable_examples.length
        ? raw.portable_examples
        : (Array.isArray(raw.real_life_examples) ? raw.real_life_examples : (Array.isArray(raw.examples) ? raw.examples : [])),
      source: String(raw.source || '精讀').trim(),
      srsBox: 0,
      nextReview: addDays(today, 1),
      createdAt: today,
      updatedAt: Date.now()
    };
    list.unshift(item);
    saveVault(GRAMMAR_VAULT_KEY, list);
    return { added: true, item };
  }

  function reviewGrammarVaultItem(id, passed) {
    const list = getGrammarVault();
    const item = list.find(x => x.id === id);
    if (!item) return null;
    const today = getTodayStr();
    if (passed) {
      item.srsBox = Math.min(4, (item.srsBox || 0) + 1);
      item.nextReview = addDays(today, SRS_INTERVALS[item.srsBox] || 7);
    } else {
      item.srsBox = 0;
      item.nextReview = today;
    }
    item.updatedAt = Date.now();
    saveVault(GRAMMAR_VAULT_KEY, list);
    return item;
  }

  function removeGrammarVaultItem(id) {
    const list = getGrammarVault().filter(x => x.id !== id);
    saveVault(GRAMMAR_VAULT_KEY, list);
  }

  function pickFamiliarGrammarItem() {
    const list = getGrammarVault();
    if (!list.length) return null;
    const today = getTodayStr();
    const due = list.filter(x => !x.nextReview || x.nextReview <= today);
    return pickRandom(due.length ? due : list, 1)[0] || null;
  }

  function getIdiomVault() {
    return loadVault(IDIOM_VAULT_KEY);
  }

  function hasIdiomVaultItem(phrase) {
    const nk = normalizeKey(phrase);
    if (!nk) return false;
    return getIdiomVault().some(x => normalizeKey(x.word || x.phrase) === nk);
  }

  function addIdiomVaultItem(raw) {
    const norm = normalizeVocabPayload(raw, '精讀');
    if (!norm) return { added: false };
    const word = norm.word;
    const nk = norm.normKey;
    const list = getIdiomVault();
    if (list.some(x => normalizeKey(x.word || x.phrase) === nk)) {
      return { added: false, duplicate: true };
    }
    const today = getTodayStr();
    const item = {
      id: 'iv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      word,
      lemma: norm.lemma,
      pos: String(raw.pos || 'phr.').trim(),
      level: norm.level,
      tag: inferIdiomVaultTag(raw.tag, `${word} ${norm.zh_def || ''}`, raw.pos || ''),
      zh_def: norm.zh_def,
      register_contrast: norm.register_contrast,
      collocation_chunk: norm.collocation_chunk,
      anti_literal_tip_zh: String(raw.anti_literal_tip_zh || '').trim(),
      portable_examples: Array.isArray(raw.portable_examples) ? raw.portable_examples : [],
      source: String(raw.source || '精讀').trim(),
      srsBox: 0,
      nextReview: addDays(today, 1),
      createdAt: today,
      updatedAt: Date.now()
    };
    list.unshift(item);
    saveVault(IDIOM_VAULT_KEY, list);
    return { added: true, item };
  }

  function reviewIdiomVaultItem(id, passed) {
    const list = getIdiomVault();
    const item = list.find(x => x.id === id);
    if (!item) return null;
    const today = getTodayStr();
    if (passed) {
      item.srsBox = Math.min(4, (item.srsBox || 0) + 1);
      item.nextReview = addDays(today, SRS_INTERVALS[item.srsBox] || 7);
    } else {
      item.srsBox = 0;
      item.nextReview = today;
    }
    item.updatedAt = Date.now();
    saveVault(IDIOM_VAULT_KEY, list);
    return item;
  }

  function removeIdiomVaultItem(id) {
    const list = getIdiomVault().filter(x => x.id !== id);
    saveVault(IDIOM_VAULT_KEY, list);
  }

  function pickDueIdiomItems(count = 2) {
    const list = getIdiomVault();
    if (!list.length) return [];
    const today = getTodayStr();
    const due = list.filter(x => !x.nextReview || x.nextReview <= today);
    const pool = due.length >= count ? due : [...due, ...list.filter(x => !due.includes(x))];
    return pickRandom(pool, Math.min(count, pool.length));
  }

  function pickFamiliarIdiomItem() {
    const items = pickDueIdiomItems(1);
    return items[0] || null;
  }

  function shadowCheckSentence(btnEl, targetEn, opts = {}) {
    const target = String(targetEn || '').trim();
    const V = window.DTVoice;
    if (!target || (!V?.startGeminiMic && !V?.startMic)) {
      showToast('瀏覽器不支援語音辨識');
      return;
    }
    if (btnEl) {
      btnEl.textContent = '🔴 聆聽...';
      btnEl.style.color = 'var(--error)';
    }
    const micStarter = V.startGeminiMic || V.startMic;
    micStarter({
      expectedEn: target,
      maxMs: 10000,
      onStart: () => {
        if (btnEl) btnEl.textContent = '🔴 請跟讀...';
      },
      onTranscribing: () => {
        if (btnEl) {
          btnEl.textContent = '⏳ 比對中...';
          btnEl.style.color = 'var(--accent-hover)';
        }
      },
      onResult: (transcript, meta) => {
        const diff = V.diffTranscript ? V.diffTranscript(target, transcript) : null;
        const score = diff ? diff.score : calcKeywordOverlap(transcript, target);
        if (btnEl?.parentElement) {
          let mirrorEl = btnEl.parentElement.parentElement?.querySelector('.dt-shadow-mirror');
          if (!mirrorEl && btnEl.parentElement.parentElement) {
            mirrorEl = document.createElement('div');
            mirrorEl.className = 'dt-shadow-mirror mt-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-en leading-relaxed';
            mirrorEl.style.cssText = 'background:var(--card);border:1px solid var(--border);';
            btnEl.parentElement.parentElement.appendChild(mirrorEl);
          }
          if (mirrorEl && diff) {
            const engTag = meta?.engine === 'gemini-transcribe-1' ? 'Transcribe 1' : '系統辨識';
            mirrorEl.innerHTML = `<span class="text-[10px] mr-1.5" style="color:var(--muted);">🪞 ${engTag} (${Math.round(score * 100)}%):</span>${diff.html}`;
          }
        }
        if (score >= 0.55) {
          incrementSpoken(1);
          if (btnEl) {
            btnEl.textContent = '✓ 跟讀通過';
            btnEl.style.background = 'var(--success-bg)';
            btnEl.style.color = 'var(--success)';
          }
          showToast(`🎙️ 跟讀通過（吻合 ${Math.round(score * 100)}%，開口 +1）`);
        } else {
          if (opts.nodeId) setGrammarNodeBlindspot(opts.nodeId, true);
          if (btnEl) {
            btnEl.textContent = '🎙️ 再試一次';
            btnEl.style.color = 'var(--warning)';
          }
          showToast(`辨識到：「${String(transcript).slice(0, 36)}」紅字為漏唸／模糊處`);
        }
      },
      onError: () => {
        if (btnEl) {
          btnEl.textContent = '🎙️ 跟讀';
          btnEl.style.color = 'var(--fg-soft)';
        }
      },
      onEnd: () => {
        if (btnEl && (btnEl.textContent.includes('聆聽') || btnEl.textContent.includes('請跟讀') || btnEl.textContent.includes('比對中'))) {
          btnEl.textContent = '🎙️ 跟讀';
          btnEl.style.color = 'var(--fg-soft)';
        }
      }
    });
  }

  async function callGeminiJSON(promptText, opts = {}) {
    const key = getApiKey();
    if (!key) throw new Error('NO_API_KEY');
    const primaryModel = getSelectedModel();
    const modelChain = opts.noFallback
      ? [primaryModel]
      : [primaryModel, ...MODELS.map(m => m.id).filter(id => id !== primaryModel)];
    const desiredLevel = opts.thinkingLevel || 'low';
    const timeoutMs = typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0 ? opts.timeoutMs : 60000;
    const deadline = timeoutMs ? Date.now() + timeoutMs : 0;

    const runRequest = async (targetModel, withSearch, reqTimeoutMs, customPrompt = promptText, plainTextMode = false) => {
      const generationConfig = (withSearch || plainTextMode) ? {} : { responseMimeType: 'application/json' };
      if (typeof opts.temperature === 'number' && Number.isFinite(opts.temperature)) {
        generationConfig.temperature = opts.temperature;
      }
      if (plainTextMode) {
        generationConfig.maxOutputTokens = 1200;
      } else if (typeof opts.maxOutputTokens === 'number' && opts.maxOutputTokens > 0) {
        generationConfig.maxOutputTokens = opts.maxOutputTokens;
      }
      if (typeof opts.thinkingBudget === 'number') {
        generationConfig.thinkingConfig = { thinkingBudget: opts.thinkingBudget };
      } else if (targetModel === 'gemini-4-hydrogen' || targetModel === 'gemini-3.8-flash') {
        const safeLevel = (desiredLevel === 'minimal' || desiredLevel === 'MINIMAL') ? 'low' : desiredLevel;
        generationConfig.thinkingConfig = { thinkingLevel: plainTextMode ? 'low' : safeLevel };
      } else if (targetModel === 'gemini-3.5-flash-lite') {
        generationConfig.thinkingConfig = { thinkingLevel: 'low' };
      }

      const body = {
        contents: [{ parts: [{ text: customPrompt }] }],
        generationConfig
      };
      if (withSearch) {
        body.tools = [{ google_search: {} }];
      }
      const sysInstr = (opts.skipGlobalCoach || plainTextMode)
        ? (plainTextMode ? '' : opts.systemInstruction)
        : buildCoachSystemInstruction(opts.systemInstruction || '', opts.coachProfile || 'full');
      if (sysInstr) {
        body.systemInstruction = { parts: [{ text: sysInstr }] };
      }

      const ac = new AbortController();
      let timedOut = false;
      const timer = reqTimeoutMs > 0 ? setTimeout(() => {
        timedOut = true;
        ac.abort();
      }, reqTimeoutMs) : null;
      const onExternalAbort = () => ac.abort();
      if (opts.signal) {
        if (opts.signal.aborted) {
          if (timer) clearTimeout(timer);
          const abErr = new Error('已取消生成');
          abErr.aborted = true;
          throw abErr;
        }
        opts.signal.addEventListener('abort', onExternalAbort, { once: true });
      }

      let resp;
      try {
        resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(key)}`,
          { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal }
        );
      } catch (fetchErr) {
        if (opts.signal?.aborted) {
          const abErr = new Error('已取消生成');
          abErr.aborted = true;
          throw abErr;
        }
        if (timedOut || fetchErr?.name === 'AbortError') {
          const toErr = new Error(reqTimeoutMs > 0 ? `連線逾時（超過 ${Math.round(reqTimeoutMs / 1000)} 秒未回應）` : '連線逾時，請稍後再試');
          toErr.isTimeout = true;
          throw toErr;
        }
        const netErr = new Error('網路連線中斷，請檢查網路後重試');
        netErr.isNetwork = true;
        throw netErr;
      } finally {
        if (timer) clearTimeout(timer);
        if (opts.signal) opts.signal.removeEventListener('abort', onExternalAbort);
      }

      if (!resp.ok) {
        let detail = 'HTTP ' + resp.status;
        try { const errJson = await resp.json(); detail = errJson.error?.message || detail; } catch (e) {}
        const err = new Error(detail);
        err.status = resp.status;
        throw err;
      }
      const data = await resp.json();
      const cand = data.candidates?.[0];
      const finishReason = cand?.finishReason || 'UNKNOWN';
      const usageMeta = data.usageMetadata || null;
      const rawText = (cand?.content?.parts?.map(p => p.text || '').join('') || '').trim();

      if (finishReason === 'MAX_TOKENS') {
        console.warn('[callGeminiJSON MAX_TOKENS]', { model: targetModel, finishReason, usageMetadata: usageMeta });
        const outTok = (usageMeta?.candidatesTokenCount || 0) + (usageMeta?.thoughtsTokenCount || 0);
        throw new Error(`AI 輸出過長被截斷（MAX_TOKENS，output=${outTok}），請重試或調低思考深度`);
      }

      const extractSources = () => {
        const chunks = cand?.groundingMetadata?.groundingChunks || [];
        return chunks
          .filter(c => c.web && c.web.uri)
          .slice(0, 2)
          .map(c => ({ title: c.web.title || '相關新聞報導', uri: c.web.uri }));
      };

      if (plainTextMode) {
        return { text: rawText, sources: extractSources(), usageMetadata: usageMeta, finishReason };
      }

      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/, '').trim();
      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch (e) {
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (!match) {
          console.warn('[callGeminiJSON ParseError]', { model: targetModel, finishReason, usageMetadata: usageMeta, error: e.message });
          throw new Error(`AI 回傳 JSON 語法損壞（finishReason=${finishReason}），請重試`);
        }
        const candidate = match[0]
          .replace(/,\s*([}\]])/g, '$1')
          .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]+/g, ' ');
        try {
          parsed = JSON.parse(candidate);
        } catch (e2) {
          try {
            // Repair unescaped newlines inside string values
            const noRawNewlines = candidate.replace(/"(?:\\.|[^"\\])*"/g, m => m.replace(/\r?\n/g, '\\n'));
            parsed = JSON.parse(noRawNewlines);
          } catch (e3) {
            console.warn('[callGeminiJSON ParseError]', { model: targetModel, finishReason, usageMetadata: usageMeta, error: e3.message });
            throw new Error(`AI 回傳 JSON 語法損壞（finishReason=${finishReason}），請重試`);
          }
        }
      }

      if (withSearch && parsed && typeof parsed === 'object') {
        const sources = extractSources();
        if (sources.length) parsed._groundingSources = sources;
      }
      return parsed;
    };

    const runWithFallback = async (withSearch, overridePrompt = promptText, plainTextMode = false) => {
      let lastErr = null;
      for (let i = 0; i < modelChain.length; i++) {
        const targetModel = modelChain[i];
        const rem = deadline > 0 ? Math.max(8000, deadline - Date.now()) : 0;
        if (deadline > 0 && Date.now() >= deadline && i > 0) break;
        if (opts.signal?.aborted) {
          const abErr = new Error('已取消生成');
          abErr.aborted = true;
          throw abErr;
        }
        try {
          const result = await runRequest(targetModel, withSearch, rem, overridePrompt, plainTextMode);
          const isFallback = targetModel !== primaryModel;
          if (result && typeof result === 'object') {
            if (Array.isArray(result)) {
              Object.defineProperty(result, '_usedModel', { value: targetModel, enumerable: false, configurable: true });
              Object.defineProperty(result, '_isFallbackModel', { value: isFallback, enumerable: false, configurable: true });
            } else {
              result._usedModel = targetModel;
              result._isFallbackModel = isFallback;
            }
          }
          if (i > 0) {
            showToast(`主力額度已滿或忙碌，已自動切換 ${targetModel} 生成`);
          }
          return result;
        } catch (err) {
          lastErr = err;
          if (err?.aborted || opts.signal?.aborted) throw err;
          if (err?.isTimeout) throw err;
          const msg = String(err?.message || '').toLowerCase();
          const isQuotaOrBusy =
            err?.status === 429 ||
            err?.status === 503 ||
            /429|quota|resource_exhausted|rate limit|high demand|overloaded|unavailable/.test(msg);
          const hasNext = i < modelChain.length - 1;
          if (isQuotaOrBusy && hasNext) {
            if (opts.onRetry) opts.onRetry(targetModel);
            continue;
          }
          throw err;
        }
      }
      throw lastErr || new Error('生成失敗，請重試');
    };

    if (opts.useGoogleSearch) {
      let groundSources = [];
      let groundedFacts = '';
      try {
        const searchPrompt = opts.searchPromptOverride
          ? String(opts.searchPromptOverride)
          : `Search recent real-world news (last 7-14 days) relevant to this request and summarize 5-7 concise, verified facts (each with date, outlet/source name, key event, and concrete numbers) as plain text bullet points. Do NOT return JSON.\n\nContext:\n${String(promptText).slice(0, 700)}`;
        const stage1 = await runWithFallback(true, searchPrompt, true);
        if (stage1?.text) groundedFacts = stage1.text;
        if (Array.isArray(stage1?.sources)) groundSources = stage1.sources;
      } catch (e) {
        if (e?.aborted) throw e;
      }
      const stage2Prompt = groundedFacts
        ? `[VERIFIED RECENT NEWS FACTS - USE ONLY THESE FOR REAL-WORLD NEWS DETAILS; DO NOT INVENT UNVERIFIED DATES OR EVENTS]\n${groundedFacts}\n\n${promptText}`
        : promptText;
      const parsed = await runWithFallback(false, stage2Prompt, false);
      if (parsed && typeof parsed === 'object' && groundSources.length) {
        parsed._groundingSources = groundSources;
      }
      return parsed;
    }
    return await runWithFallback(false, promptText, false);
  }

  /* ---- Shared SVG Icons & Unified API Error / Waiting Helpers ---- */
  function icon(name, cls = 'w-4 h-4') {
    const attrs = `class="${cls} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
    const map = {
      play: `<svg ${attrs}><polygon points="6 3 20 12 6 21 6 3"/></svg>`,
      pause: `<svg ${attrs}><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`,
      reset: `<svg ${attrs}><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
      shuffle: `<svg ${attrs}><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`,
      refresh: `<svg ${attrs}><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>`,
      chevronDown: `<svg ${attrs}><polyline points="6 9 12 15 18 9"/></svg>`,
      chevronUp: `<svg ${attrs}><polyline points="18 15 12 9 6 15"/></svg>`,
      eye: `<svg ${attrs}><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
      eyeOff: `<svg ${attrs}><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`,
      sparkles: `<svg ${attrs}><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>`,
      history: `<svg ${attrs}><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>`,
      key: `<svg ${attrs}><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>`,
      trash: `<svg ${attrs}><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
      star: `<svg ${attrs}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
      starFilled: `<svg class="${cls} shrink-0" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
      close: `<svg ${attrs}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
      alert: `<svg ${attrs}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
      check: `<svg ${attrs}><polyline points="20 6 9 17 4 12"/></svg>`,
      volume: `<svg ${attrs}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
      mic: `<svg ${attrs}><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`
    };
    return map[name] || '';
  }

  function formatRetryInDuration(rawMsg) {
    const str = String(rawMsg || '');
    const m = str.match(/retry\s+in\s+(?:(\d+)h)?(?:(\d+)m)?(\d+(?:\.\d+)?)s/i);
    if (!m) return '';
    let hours = parseInt(m[1] || '0', 10);
    let mins = parseInt(m[2] || '0', 10);
    const secs = parseFloat(m[3] || '0');
    if (hours > 0 || mins > 0) {
      if (secs >= 30) mins += 1;
      if (mins >= 60) {
        hours += Math.floor(mins / 60);
        mins = mins % 60;
      }
      if (hours > 0 && mins > 0) return `${hours} 小時 ${mins} 分`;
      if (hours > 0) return `${hours} 小時`;
      return `${mins} 分鐘`;
    }
    return `${Math.max(1, Math.ceil(secs))} 秒`;
  }

  function mapApiError(err) {
    const rawDetail = String(err?.message || err || '未知錯誤');
    const low = rawDetail.toLowerCase();
    const status = err?.status;

    if (rawDetail === 'NO_API_KEY' || /no_api_key|api key not valid|api_key_invalid/.test(low)) {
      return {
        kind: 'no_key',
        title: '尚未設定有效的 Gemini API Key',
        message: '請先至設定填入 API Key，即可開始 AI 客製生成。',
        rawDetail
      };
    }

    if (status === 429 || /429|quota|resource_exhausted|rate limit|too many requests/.test(low)) {
      const waitText = formatRetryInDuration(rawDetail);
      return {
        kind: 'quota',
        title: '今日 AI 生成額度已達上限',
        message: waitText
          ? `預計 ${waitText}後恢復，可先複習歷史紀錄中的已生成內容。`
          : '請稍後再試，或先從歷史紀錄挑選已生成的內容複習。',
        rawDetail
      };
    }

    if (/max_tokens|輸出過長被截斷/.test(low)) {
      return {
        kind: 'max_tokens',
        title: 'AI 回應超出長度上限，請重試',
        message: '本次生成輸出長度超過上限，請再試一次。',
        rawDetail
      };
    }

    if (err?.isTimeout || err?.name === 'AbortError' || /timeout|timed out|連線逾時/.test(low)) {
      return {
        kind: 'timeout',
        title: '生成時間較長，連線已逾時',
        message: 'AI 回應超過等待上限，建議重新嘗試或改複習歷史紀錄。',
        rawDetail
      };
    }

    return {
      kind: 'network_or_5xx',
      title: '目前連線不穩或 AI 服務忙碌中',
      message: '請確認網路連線後再試一次。',
      rawDetail
    };
  }

  function renderApiErrorBanner(err, opts = {}) {
    if (!err) return '';
    const mapped = mapApiError(err);
    const buttons = [];

    if (mapped.kind === 'no_key') {
      buttons.push(`<button onclick="DTApp.openDrawer()" class="btn-press h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5" style="background:var(--accent);color:var(--accent-fg);">${icon('key', 'w-3.5 h-3.5')}<span>前往設定 API Key</span></button>`);
    } else if (mapped.kind === 'quota') {
      if (opts.onHistory) {
        buttons.push(`<button onclick="${opts.onHistory}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5" style="background:var(--accent);color:var(--accent-fg);">${icon('history', 'w-3.5 h-3.5')}<span>從歷史紀錄複習</span></button>`);
      }
      if (opts.onRetry) {
        buttons.push(`<button onclick="${opts.onRetry}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-medium bg-white/[0.08] hover:bg-white/[0.12] inline-flex items-center gap-1.5" style="color:var(--fg-soft);">${icon('refresh', 'w-3.5 h-3.5')}<span>重新嘗試</span></button>`);
      }
    } else if (mapped.kind === 'timeout') {
      if (opts.onRetry) {
        buttons.push(`<button onclick="${opts.onRetry}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5" style="background:var(--accent);color:var(--accent-fg);">${icon('refresh', 'w-3.5 h-3.5')}<span>重新嘗試</span></button>`);
      }
      if (opts.onHistory) {
        buttons.push(`<button onclick="${opts.onHistory}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-medium bg-white/[0.08] hover:bg-white/[0.12] inline-flex items-center gap-1.5" style="color:var(--fg-soft);">${icon('history', 'w-3.5 h-3.5')}<span>從歷史紀錄複習</span></button>`);
      }
    } else {
      if (opts.onRetry) {
        buttons.push(`<button onclick="${opts.onRetry}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5" style="background:var(--accent);color:var(--accent-fg);">${icon('refresh', 'w-3.5 h-3.5')}<span>立即重試</span></button>`);
      }
      if (opts.onFallback && opts.fallbackLabel) {
        buttons.push(`<button onclick="${opts.onFallback}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-medium bg-white/[0.08] hover:bg-white/[0.12] inline-flex items-center gap-1.5" style="color:var(--fg-soft);">${escapeHtml(opts.fallbackLabel)}</button>`);
      }
    }

    if (opts.onFallback && opts.fallbackLabel && mapped.kind !== 'network_or_5xx' && mapped.kind !== 'no_key') {
      buttons.push(`<button onclick="${opts.onFallback}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-medium bg-white/[0.08] hover:bg-white/[0.12] inline-flex items-center gap-1.5" style="color:var(--fg-soft);">${escapeHtml(opts.fallbackLabel)}</button>`);
    }

    return `
      <div class="rounded-xl p-3.5 space-y-2.5 border" style="background:rgba(255, 126, 142, 0.08); border-color:rgba(255, 126, 142, 0.22);">
        <div class="flex items-start gap-2.5">
          <span class="mt-0.5 shrink-0" style="color:var(--error);">${icon('alert', 'w-4 h-4')}</span>
          <div class="min-w-0 flex-1 space-y-0.5">
            <div class="text-[13px] font-semibold" style="color:var(--fg);">${escapeHtml(mapped.title)}</div>
            <div class="text-[12px] leading-relaxed" style="color:var(--fg-soft);">${escapeHtml(mapped.message)}</div>
          </div>
        </div>
        ${buttons.length ? `<div class="flex flex-wrap items-center gap-2 pl-6">${buttons.join('')}</div>` : ''}
        <details class="pl-6 group">
          <summary class="text-[11px] cursor-pointer select-none list-none inline-flex items-center gap-1 opacity-70 hover:opacity-100" style="color:var(--muted);">
            <span>查看技術細節</span>
          </summary>
          <div class="mt-1.5 p-2 rounded-lg text-[11px] font-mono break-all select-all" style="background:rgba(0,0,0,0.28);color:var(--muted);word-break:break-all;">
            ${escapeHtml(mapped.rawDetail)}
          </div>
        </details>
      </div>
    `;
  }

  function getWaitingStageText(elapsedSec, context = 'drama') {
    const s = Number(elapsedSec) || 0;
    if (context === 'listening') {
      if (s < 5) return '正在構思對話場景與角色口音...';
      if (s < 15) return '正在撰寫自然台詞與出題設計...';
      return '正在進行語氣潤飾與解析整理，請稍候...';
    }
    if (context === 'reading') {
      if (s < 5) return '正在構思文章架構與核心論點...';
      if (s < 15) return '正在編寫道地英文段落與題目...';
      return '正在進行句型拆解與中文翻譯，請稍候...';
    }
    if (s < 5) return '正在構思劇情與角色設定...';
    if (s < 15) return '正在將目標單字自然融入台詞...';
    return '正在進行語氣潤飾與中文翻譯，請稍候...';
  }

  /* ---- Shared UI Helpers ---- */
  function getFontScale() {
    return safeStorageGet(FONT_SCALE_STORAGE) === 'large' ? 'large' : 'normal';
  }

  function setFontScale(scale) {
    const valid = scale === 'large' ? 'large' : 'normal';
    document.documentElement.style.fontSize = valid === 'large' ? '115%' : '100%';
    safeStorageSet(FONT_SCALE_STORAGE, valid);
    ['normal', 'large'].forEach(sc => {
      const b = document.getElementById('fs-' + sc);
      if (b) {
        b.style.background = valid === sc ? 'var(--accent)' : 'transparent';
        b.style.color = valid === sc ? 'var(--accent-fg)' : 'var(--muted)';
      }
    });
  }

  function hideToast() {
    clearTimeout(window._dtToast);
    const el = document.getElementById('toast');
    if (el) el.classList.add('hidden');
  }

  /* ---- Global Non-Blocking Generation Manager (ActiveGen) ---- */
  const activeGen = {
    id: null,
    module: null, // 'reading' | 'listening' | 'drama' | 'speaking' | 'examLongReading' | 'examLongListening'
    label: '',
    status: 'idle', // 'idle' | 'generating' | 'ready' | 'error'
    resultId: null,
    startedAt: 0,
    errorMsg: '',
    retryFn: null,
    openFn: null
  };
  let _activeGenTimer = null;
  if (typeof window !== 'undefined') window.ActiveGen = activeGen;

  function canStartGen() {
    if (activeGen.status === 'generating') {
      showToast('已有內容準備中，請稍候完成');
      return false;
    }
    return true;
  }

  function startActiveGen({ module, label, retryFn = null, openFn = null } = {}) {
    if (_activeGenTimer) { clearInterval(_activeGenTimer); _activeGenTimer = null; }
    const genId = 'gen_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    activeGen.id = genId;
    activeGen.module = module || null;
    activeGen.label = label || '內容';
    activeGen.status = 'generating';
    activeGen.resultId = null;
    activeGen.startedAt = Date.now();
    activeGen.errorMsg = '';
    activeGen.retryFn = typeof retryFn === 'function' ? retryFn : null;
    activeGen.openFn = typeof openFn === 'function' ? openFn : null;
    _activeGenTimer = setInterval(() => {
      if (activeGen.status !== 'generating') {
        clearInterval(_activeGenTimer);
        _activeGenTimer = null;
        return;
      }
      const secEl = document.getElementById('global-gen-elapsed');
      if (secEl) secEl.textContent = `${Math.max(0, Math.floor((Date.now() - activeGen.startedAt) / 1000))}s`;
    }, 1000);
    renderGlobalGenBar();
    return genId;
  }

  function completeActiveGen(genId, resultId = null, openFn = null) {
    if (activeGen.id !== genId) return;
    if (_activeGenTimer) { clearInterval(_activeGenTimer); _activeGenTimer = null; }
    activeGen.status = 'ready';
    activeGen.resultId = resultId;
    if (typeof openFn === 'function') activeGen.openFn = openFn;
    renderGlobalGenBar();
  }

  function failActiveGen(genId, errorMsg = '網路中斷或逾時') {
    if (activeGen.id !== genId) return;
    if (_activeGenTimer) { clearInterval(_activeGenTimer); _activeGenTimer = null; }
    activeGen.status = 'error';
    activeGen.errorMsg = String(errorMsg || '生成失敗').slice(0, 40);
    renderGlobalGenBar();
  }

  function dismissActiveGen() {
    if (_activeGenTimer) { clearInterval(_activeGenTimer); _activeGenTimer = null; }
    activeGen.id = null;
    activeGen.module = null;
    activeGen.label = '';
    activeGen.status = 'idle';
    activeGen.resultId = null;
    activeGen.startedAt = 0;
    activeGen.errorMsg = '';
    activeGen.retryFn = null;
    activeGen.openFn = null;
    renderGlobalGenBar();
  }

  function openActiveGenResult() {
    const mod = activeGen.module;
    const rid = activeGen.resultId;
    const customOpen = activeGen.openFn;
    dismissActiveGen();
    if (typeof customOpen === 'function') {
      customOpen(rid);
      return;
    }
    if (mod === 'reading' || mod === 'examLongReading') {
      window.DTApp?.switchTab('reading');
      if (rid) window.DTReading?.loadRecent?.(rid);
    } else if (mod === 'listening' || mod === 'examLongListening') {
      window.DTApp?.switchTab('listening');
      if (rid) window.DTListening?.loadRecent?.(rid);
    } else if (mod === 'drama') {
      window.DTDrama?.openModal?.();
      if (rid) window.DTDrama?.loadRecent?.(rid);
    } else if (mod === 'speaking') {
      window.DTApp?.switchTab('today');
      if (rid) window.DTSpeaking?.loadRecent?.(rid);
    }
  }

  function retryActiveGen() {
    const fn = activeGen.retryFn;
    dismissActiveGen();
    if (typeof fn === 'function') fn();
  }

  function renderGlobalGenBar() {
    const el = document.getElementById('global-gen-bar');
    if (!el) return;
    if (activeGen.status === 'idle') {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    el.classList.remove('hidden');
    const sec = Math.max(0, Math.floor((Date.now() - (activeGen.startedAt || Date.now())) / 1000));
    if (activeGen.status === 'generating') {
      el.style.cssText = 'background:var(--card);border:1px solid rgba(139,92,246,0.4);color:var(--fg);';
      el.innerHTML = `
        <div class="flex items-center justify-between gap-2.5 text-xs">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2 h-2 rounded-full animate-pulse shrink-0" style="background:var(--accent);"></span>
            <span class="font-semibold truncate">⏳ ${escapeHtml(activeGen.label)} 準備中⋯（可先去刷單字）</span>
          </div>
          <span id="global-gen-elapsed" class="font-mono tabular-nums text-[11px] shrink-0" style="color:var(--muted);">${sec}s</span>
        </div>
      `;
      return;
    }
    if (activeGen.status === 'ready') {
      el.style.cssText = 'background:rgba(16,185,129,0.16);border:1px solid rgba(52,211,153,0.45);color:var(--fg);backdrop-filter:blur(14px);';
      el.innerHTML = `
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-semibold truncate" style="color:#6ee7b7;">✅ ${escapeHtml(activeGen.label)} 已備好</span>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="DTCore.openActiveGenResult()" class="btn-press px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap" style="background:#10b981;color:#fff;">前往開始</button>
            <button type="button" onclick="DTCore.dismissActiveGen()" class="btn-press w-6 h-6 rounded-lg inline-flex items-center justify-center" style="color:var(--muted);" aria-label="關閉">×</button>
          </div>
        </div>
      `;
      return;
    }
    if (activeGen.status === 'error') {
      el.style.cssText = 'background:rgba(244,63,94,0.16);border:1px solid rgba(251,113,133,0.45);color:var(--fg);backdrop-filter:blur(14px);';
      el.innerHTML = `
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-semibold truncate" style="color:#fda4af;">⚠️ ${escapeHtml(activeGen.label)} 生成中斷（${escapeHtml(activeGen.errorMsg || '請重試')}）</span>
          <div class="flex items-center gap-1.5 shrink-0">
            ${activeGen.retryFn ? `<button type="button" onclick="DTCore.retryActiveGen()" class="btn-press px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap" style="background:var(--card);color:var(--fg);">重試</button>` : ''}
            <button type="button" onclick="DTCore.dismissActiveGen()" class="btn-press w-6 h-6 rounded-lg inline-flex items-center justify-center" style="color:var(--muted);" aria-label="關閉">×</button>
          </div>
        </div>
      `;
    }
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(window._dtToast);
    window._dtToast = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function renderGlobalMetrics() {
    const s = getState();
    const elStreak = document.getElementById('metric-streak');
    const elCdLabel = document.getElementById('metric-countdown-label');
    const elCd = document.getElementById('metric-countdown');
    const elAct = document.getElementById('metric-activity-text');

    if (elStreak) elStreak.textContent = calcStreak();
    const cd = getDaysUntilExam();
    if (elCdLabel) elCdLabel.textContent = `距 ${cd.label}`;
    if (elCd) elCd.textContent = cd.days;

    const learnedAll = s.words.filter(w => normalizeWordStatus(w.status) === 'mastered').length;
    const totalVocab = Math.min(8000, s.baseVocab + learnedAll);
    const avgWpm = getAverageWPM();

    if (elAct) {
      if (avgWpm > 0) {
        elAct.innerHTML = `均速 <strong class="tabular-nums font-bold" style="color:var(--fg);">${avgWpm}</strong> WPM`;
      } else {
        elAct.innerHTML = `詞彙 <strong class="tabular-nums font-bold" style="color:var(--fg);">${totalVocab.toLocaleString()}</strong>`;
      }
    }

    const dm = document.getElementById('drawer-mastered');
    if (dm) dm.textContent = totalVocab.toLocaleString();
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
    const lookupCount = Object.keys(s.lookupCache || {}).length;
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
    const clearedLookup = Object.keys(s.lookupCache || {}).length;
    s.lookupCache = {};
    saveState();
    return { clearedLookup, clearedLegacy: 0 };
  }

  function pruneArchivedWords() {
    const s = getState();
    const toPrune = s.words.filter(w => w.type !== 'sentence_fix' && w.status === 'archived');
    if (!toPrune.length) return 0;
    s.baseVocab = Math.min(8000, (s.baseVocab || 0) + toPrune.length);
    s.words = s.words.filter(w => !(w.type !== 'sentence_fix' && w.status === 'archived'));
    saveState();
    renderGlobalMetrics();
    return toPrune.length;
  }

  function pruneArchivedFixes() {
    const s = getState();
    const before = s.words.length;
    s.words = s.words.filter(w => !(w.type === 'sentence_fix' && w.status === 'archived'));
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
    const existing = list.find(x => String(x.data?.title || x.data?.episode_title || '').trim() === titleKey);
    const rest = list.filter(x => String(x.data?.title || x.data?.episode_title || '').trim() !== titleKey);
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
      steps: { review: false, longListening: false, longReading: false, backup: false },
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
      steps: { review: false, longListening: false, longReading: false, backup: false },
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

  /* ============================================================================
     24-Node Grammar Master Map (GRAMMAR_MASTER_NODES), Quick Drawer & Coach Picks
     ============================================================================ */
  const GRAMMAR_MAP_STATE_KEY = 'dt_grammar_map_state';

  const GRAMMAR_MASTER_NODES = [
    {
      id: 'G01', level: 1, levelLabel: 'Lv.1 總文法', title: '五大基本骨架與受詞補語',
      examTags: ['基礎核心'], isToeic: false, isIelts: false, vaultTag: '#強調與平行結構',
      formula: 'S + V + O + OC (V-ing / adj. / p.p.)',
      logicZh: '英文一句只能有一個核心動詞。想表達「讓某人／某物保持某種狀態」，直接用 leave / keep / find + 受詞 + 形容詞或分詞當補語，不要連用兩個動詞。',
      wrongEn: 'The noise made me cannot focus.',
      rightEn: 'The noise left me unable to focus.',
      trapNoteZh: '避免中式連用兩個動詞（make me cannot）；leave / keep / find 後常接 adj. 或 V-ing 描述持續狀態。',
      quiz: { q: 'We found the new onboarding manual surprisingly _____.', opts: ['help', 'helpful', 'helpfully', 'helped'], ans: 'helpful', tip: 'find + O + OC（形容詞），描述手冊的狀態用 helpful。' }
    },
    {
      id: 'G02', level: 1, levelLabel: 'Lv.1 總文法', title: '基礎時態與進行式畫面感',
      examTags: ['基礎核心'], isToeic: false, isIelts: false, vaultTag: '#時態與完成式時間軸',
      formula: '常態事實 V / V-s ｜ 當下畫面 be + V-ing',
      logicZh: '現在簡單式表達長期事實與習慣；進行式則把鏡頭拉近到「此刻正在發生的畫面」。但表認知、擁有、感受的狀態動詞不放進行式。',
      wrongEn: 'I am knowing the answer to this question.',
      rightEn: 'I know the answer to this question.',
      trapNoteZh: '狀態動詞（know, belong, understand, consist）極少用進行式；若用進行式往往帶有「暫時性」特殊語氣。',
      quiz: { q: 'This heritage building _____ to the city council since 1985.', opts: ['is belonging', 'belongs', 'has belonged', 'was belong'], ans: 'has belonged', tip: 'belong 為狀態動詞不用進行式，且搭配 since 1985 需用完成式 has belonged。' }
    },
    {
      id: 'G03', level: 1, levelLabel: 'Lv.1 總文法', title: '完成式時間軸 (have/had + p.p.)',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#時態與完成式時間軸',
      formula: 'have/has + p.p.（累積至今） ｜ had + p.p.（過去的過去）',
      logicZh: '現在完成式不是「過去做過」，而是把「過去累積到現在的影響」綁在一起；過去完成式則是替兩個過去動作排出先後順序。',
      wrongEn: 'Remote work became a norm in the past decade.',
      rightEn: 'Remote work has emerged as a norm over the past decade.',
      trapNoteZh: '看到 over the past decade / since + 過去時間點，務必優先用現在完成式而非單純過去式。',
      quiz: { q: 'By the time the CEO arrived, the board _____ the merger terms.', opts: ['already approved', 'had already approved', 'has already approved', 'was approving'], ans: 'had already approved', tip: 'arrived 為過去時間點，在這之前已發生的動作須用過去完成式 had already approved。' }
    },
    {
      id: 'G04', level: 1, levelLabel: 'Lv.1 總文法', title: '主動 vs. 被動語態與焦點轉換',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#語氣與情態分寸',
      formula: 'S(受影響者) + be + p.p. (by 執行者)',
      logicZh: '英文靠主詞決定資訊焦點：當執行者不重要、顯而易見或想客觀報告結果時，就把受影響的對象推到主詞位置改用被動。',
      wrongEn: 'A power outage was happened during the live stream.',
      rightEn: 'A power outage occurred during the live stream.',
      trapNoteZh: '微盲點：不及物動詞（happen, occur, arrive, consist of, belong to）沒有受詞，絕對不能寫成被動語態！',
      quiz: { q: 'Unexpected server downtime _____ right after the midnight update.', opts: ['was occurred', 'occurred', 'has been occurred', 'occurring'], ans: 'occurred', tip: 'occur 為不及物動詞，沒有被動語態，故選主動 occurred。' }
    },
    {
      id: 'G05', level: 1, levelLabel: 'Lv.1 總文法', title: '基本關係子句 (who / which / that)',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#分詞與名詞化精簡',
      formula: 'N + who/which/that + 子句 ｜ N, who/which + 補充說明',
      logicZh: '關係子句就像名詞後方的「即時標籤」：沒逗號用來縮小範圍（限定），有逗號則是順便補充背景資訊（非限定，不可用 that）。',
      wrongEn: 'My manager, that works in Tokyo, will visit tomorrow.',
      rightEn: 'My manager, who works in Tokyo, will visit tomorrow.',
      trapNoteZh: '逗號後的非限定關係子句絕對不能用 that，人固定用 who，事物固定用 which。',
      quiz: { q: 'The quarterly audit, _____ took three weeks to complete, revealed no discrepancies.', opts: ['that', 'what', 'which', 'who'], ans: 'which', tip: '逗號後非限定修飾事物 audit，不可用 that 或 what，應選 which。' }
    },
    {
      id: 'G06', level: 1, levelLabel: 'Lv.1 總文法', title: '名詞子句 (that / what / whether)',
      examTags: ['🎯 多益'], isToeic: true, isIelts: false, vaultTag: '#分詞與名詞化精簡',
      formula: 'that + [完整句] ｜ what + [缺主詞或受詞的殘缺句]',
      logicZh: '把整件事包裝成一個大名詞當主詞或受詞。關鍵判斷：that 後面句子結構完整；what 自帶先行詞（= the thing that），後面必缺主詞或受詞。',
      wrongEn: 'That matters most is how quickly we adapt.',
      rightEn: 'What matters most is how quickly we adapt.',
      trapNoteZh: '破題秒判：空格前面沒名詞，後面又缺主詞／受詞（如 ___ matters / ___ he said），直接選 what。',
      quiz: { q: '_____ the client requested during the call has been added to the contract.', opts: ['That', 'What', 'Which', 'Whether'], ans: 'What', tip: 'requested 後面缺少受詞，且句首無先行詞，應選自帶先行詞的 What。' }
    },
    {
      id: 'G07', level: 1, levelLabel: 'Lv.1 總文法', title: '不定詞 (to V) vs. 動名詞 (V-ing)',
      examTags: ['🎯 多益'], isToeic: true, isIelts: false, vaultTag: '#分詞與名詞化精簡',
      formula: 'V + to V（未來目的） ｜ V + V-ing（已發生／抽象經驗）',
      logicZh: 'to V 指向「還沒發生的未來目的或意圖」；V-ing 則像把動作拍成一張靜態照片當名詞用，常搭配避開、考慮、承認等動詞。',
      wrongEn: 'We should avoid to make hasty promises to clients.',
      rightEn: 'We should avoid making hasty promises to clients.',
      trapNoteZh: '多益高頻固定接 V-ing 動詞：avoid, consider, suggest, postpone, admit, appreciate, look forward to。',
      quiz: { q: 'The committee is considering _____ the submission deadline by one week.', opts: ['extend', 'to extend', 'extending', 'extended'], ans: 'extending', tip: 'consider 後方習慣接動名詞 V-ing 作受詞，故選 extending。' }
    },
    {
      id: 'G08', level: 1, levelLabel: 'Lv.1 總文法', title: '情態助動詞與語氣分寸',
      examTags: ['🏆 雅思', '口說必備'], isToeic: false, isIelts: true, vaultTag: '#語氣與情態分寸',
      formula: 'could / might / would / should + 原形動詞',
      logicZh: '英文的禮貌與說服力不靠敬語，而靠「拉開距離」：用過去式形態的 could / might / would 軟化請求、提出建議或保留推測空間。',
      wrongEn: 'You must send me the file right now.',
      rightEn: 'Could you possibly send over the file when you get a chance?',
      trapNoteZh: '口說與寫作過度使用 must / will 會顯得武斷；改用 could / might / would 能瞬間提升專業度與語氣分寸。',
      quiz: { q: 'Given the tight budget, we _____ want to scale back the initial rollout.', opts: ['must', 'might', 'ought', 'shall'], ans: 'might', tip: '提出委婉、保留彈性的專業建議時，用 might want to 最自然得體。' }
    },
    {
      id: 'G09', level: 2, levelLabel: 'Lv.2 多益專攻', title: '詞性位置秒判（名／動／形／副）',
      examTags: ['🎯 多益必考'], isToeic: true, isIelts: false, vaultTag: '#強調與平行結構',
      formula: '限定詞 + [副詞] + [形容詞] + 名詞 ｜ 連綴動詞 + 形容詞',
      logicZh: '多益 Part 5 最快得分題：先看空格前後 2 個字判斷詞性需求。名詞前放形容詞，動詞或形容詞前放副詞；連綴動詞後接形容詞而非副詞。',
      wrongEn: 'The new workflow remains stably after the update.',
      rightEn: 'The new workflow remains stable after the update.',
      trapNoteZh: '連綴動詞（remain, seem, appear, become, feel）後面直接接形容詞當主詞補語，不可誤選 -ly 副詞；注意複合名詞（如 safety regulations）。',
      quiz: { q: 'Customer retention rates remained _____ high despite the price adjustment.', opts: ['remark', 'remarkable', 'remarkably', 'remarked'], ans: 'remarkably', tip: '空格修飾後方的形容詞 high，修飾形容詞需用副詞 remarkably。' }
    },
    {
      id: 'G10', level: 2, levelLabel: 'Lv.2 多益專攻', title: '長修飾語下的主詞動詞一致',
      examTags: ['🎯 多益高頻'], isToeic: true, isIelts: false, vaultTag: '#強調與平行結構',
      formula: '真主詞 + [介係詞片語 / 關係子句] + 對應單複數動詞',
      logicZh: '長句常在主詞後面塞滿介係詞片語干擾視線。把 of / in / with 開頭的修飾語括號刪掉，就能瞬間鎖定真主詞決定單複數。',
      wrongEn: 'The number of remote applicants have surged this year.',
      rightEn: 'The number of remote applicants has surged this year.',
      trapNoteZh: '微盲點：the number of + 複數名詞接「單數」動詞；a number of + 複數名詞（＝許多）接「複數」動詞；each / every / anyone 恆單數。',
      quiz: { q: 'A growing number of commuters _____ switching to electric scooters.', opts: ['is', 'are', 'has', 'was'], ans: 'are', tip: 'a number of 意為「許多」，主詞為複數 commuters，故動詞選複數 are。' }
    },
    {
      id: 'G11', level: 2, levelLabel: 'Lv.2 多益專攻', title: '介係詞 vs. 連接詞陷阱',
      examTags: ['🎯 多益必考'], isToeic: true, isIelts: false, vaultTag: '#轉折與對比',
      formula: 'Although / While / Because + [S + V] ｜ Despite / During / Because of + [N / V-ing]',
      logicZh: '中文都翻成「雖然／因為／在…期間」，但英文嚴格區分後方接「完整子句（有主詞動詞）」還是「名詞片語」。看懂空格後方有沒有動詞就秒解。',
      wrongEn: 'Despite the budget was cut, the team delivered.',
      rightEn: 'Despite the budget cut, the team delivered.',
      trapNoteZh: '高頻對照組：despite / in spite of vs. although；during vs. while；due to / because of vs. because / since。介係詞語意、誤加介係詞與 to + V-ing 搭配請見微觀地雷 M03。',
      quiz: { q: '_____ several minor delays, the construction wrapped up ahead of schedule.', opts: ['Although', 'Even though', 'Despite', 'Whereas'], ans: 'Despite', tip: '空格後方為名詞片語 several minor delays（無動詞），須選介係詞 Despite。' }
    },
    {
      id: 'G12', level: 2, levelLabel: 'Lv.2 多益專攻', title: '讓步與對比結構 (While / Whereas)',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#轉折與對比',
      formula: 'While / Whereas + 子句 A, 子句 B（絕不加 but）',
      logicZh: '想在同一句內呈現「兩邊張力或反差」，用 While 或 Whereas 放在句首或句中，比單調的 but 更有說服力與寫作層次。',
      wrongEn: 'Although the interface looks sleek, but it crashes often.',
      rightEn: 'While the interface looks sleek, it crashes under heavy load.',
      trapNoteZh: '鐵律：英文一句只能有一個連接詞，嚴禁 Although / While ..., but ... 連用！',
      quiz: { q: 'Eastern branches saw flat sales, _____ western outlets posted a 20% gain.', opts: ['despite', 'whereas', 'however', 'during'], ans: 'whereas', tip: '前後皆為完整子句且中間僅有逗號，須用對比連接詞 whereas（however 無法單獨連接兩子句）。' }
    },
    {
      id: 'G13', level: 2, levelLabel: 'Lv.2 多益專攻', title: '條件句與要求／建議假設語氣',
      examTags: ['🎯 多益必考', '🏆 雅思 7.0+'], isToeic: true, isIelts: true, vaultTag: '#因果與條件假設',
      formula: 'Should you need... ｜ 觸發字(suggest/insist/essential/imperative/requirement) + that S + (not) V原形 / be p.p.',
      logicZh: '商務書信常省略 If 將 should 提前倒裝；另外在要求／建議類動詞、形容詞（essential/vital/imperative/crucial）或名詞（recommendation/requirement）後的 that 子句，動詞必須保持原形，不受主詞單複數或過去式影響。',
      wrongEn: 'HR requires that every intern submits a weekly log; she suggested he doesn\'t rush.',
      rightEn: 'It is imperative that all data be encrypted and that the team not rush launch.',
      trapNoteZh: '微盲點：否定直接用 not + 原形（禁加 doesn\'t/didn\'t）；被動用 (not) + be + p.p.。',
      quiz: { q: '_____ you require any further assistance, please contact our support desk.', opts: ['If', 'Should', 'Were', 'Had'], ans: 'Should', tip: '後方條件句用原形動詞 require 且為真實未來條件，If you should require 省略 if 倒裝為 Should you require。' }
    },
    {
      id: 'G14', level: 2, levelLabel: 'Lv.2 多益專攻', title: '比較級、倍數與程度修飾',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#強調與平行結構',
      formula: 'much / far / significantly + 比較級 ｜ The + 比較級..., the + 比較級...',
      logicZh: '想強調「好得多／快得多」，不能用 very 修飾比較級，必須換成 much / far / considerably / significantly；表達「越…越…」則用雙重比較級對稱。',
      wrongEn: 'This workflow is very faster than the old one.',
      rightEn: 'This workflow is significantly faster than the old one.',
      trapNoteZh: 'very 只能修飾原級形容詞（very fast），修飾比較級（faster）一定要用 much / far / even / significantly。',
      quiz: { q: 'The revised proposal is _____ more cost-effective than our initial draft.', opts: ['very', 'so', 'considerably', 'too'], ans: 'considerably', tip: '修飾比較級 more cost-effective 需用程度副詞 considerably，不可用 very/so/too。' }
    },
    {
      id: 'G15', level: 2, levelLabel: 'Lv.2 多益專攻', title: '分詞形容詞與使役動詞',
      examTags: ['🎯 多益高頻'], isToeic: true, isIelts: false, vaultTag: '#因果與條件假設',
      formula: 'V-ing（令人…） vs. V-ed（感到…） ｜ make/have/get + O + V / p.p.',
      logicZh: 'V-ing 與 V-ed 的本質是「主動發出影響」vs.「被動接受感受」；使役動詞則看受詞與動作的關係：主動執行用原形（get 用 to V），被動被處理用 p.p.。',
      wrongEn: 'I need to get my laptop repair before the trip.',
      rightEn: 'I need to get my laptop repaired before the trip.',
      trapNoteZh: 'laptop 是「被修理」，因此 make / have / get + 物體受詞時，後方一律用過去分詞 p.p.。',
      quiz: { q: 'We should have the legal team _____ the NDA before signing.', opts: ['review', 'to review', 'reviewed', 'reviewing'], ans: 'review', tip: 'the legal team 主動審閱文件，且使役動詞 have + 人 + 原形動詞，故選 review。' }
    },
    {
      id: 'G16', level: 2, levelLabel: 'Lv.2 多益專攻', title: '平行結構與對等連接詞',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#強調與平行結構',
      formula: 'not only A but also B ｜ both A and B ｜ A rather than B（A、B 詞性對稱）',
      logicZh: '對等連接詞就像天平兩端：左邊放名詞、右邊就得放名詞；左邊是 V-ing、右邊也要是 V-ing，對稱齊整句子才有力道。',
      wrongEn: 'The app focuses on speed, security, and to save battery.',
      rightEn: 'The app focuses on speed, security, and battery efficiency.',
      trapNoteZh: '檢查清單：看到 and / or / rather than / not only... but also，立刻回頭核對前後詞性與不定詞/動名詞是否一致。',
      quiz: { q: 'The workshop aims to boost confidence rather than _____ grammar rules.', opts: ['memorize', 'memorizing', 'memorized', 'to memorizing'], ans: 'memorize', tip: 'rather than 連接前後對稱動詞，前方為 to boost（不定詞），後方對稱省略 to 用原形 memorize。' }
    },
    {
      id: 'G17', level: 3, levelLabel: 'Lv.3 雅思高分', title: '動名詞片語當主詞與名詞化',
      examTags: ['🏆 雅思 7.0+'], isToeic: false, isIelts: true, vaultTag: '#分詞與名詞化精簡',
      formula: '[V-ing + O] + 單數動詞 ｜ 抽象名詞化主詞（如 The proliferation of...）',
      logicZh: '雅思 GRA 7.0+ 關鍵：少用冗長的 If you... 或 People who...，直接把動作打包成 V-ing 主詞或名詞化片語，句子立刻變得緊湊又有學術重量。',
      wrongEn: 'If you haul half your living room on a trip, it is exhausting.',
      rightEn: 'Hauling half your living room on a trip drains your energy.',
      trapNoteZh: '微盲點：動名詞片語當主詞接單數動詞；泛指複數可數名詞（如 commuters）不加 the，不可數抽象名詞（information, traffic）不可加 a/an 或 -s。',
      quiz: { q: '_____ public transit subsidies often encourages commuters to leave cars at home.', opts: ['Expand', 'Expanding', 'Expanded', 'To expanding'], ans: 'Expanding', tip: '句子需要名詞化的主詞片語，用動名詞 Expanding 當主詞接單數動詞 encourages。' }
    },
    {
      id: 'G18', level: 3, levelLabel: 'Lv.3 雅思高分', title: '分詞構句、獨立結構與 with 附帶狀況',
      examTags: ['🏆 雅思 7.0+'], isToeic: false, isIelts: true, vaultTag: '#分詞與名詞化精簡',
      formula: 'V-ing / p.p., S + V ｜ S1 + V-ing/p.p., S2 + V2 ｜ With + O + V-ing / p.p. / adj. / 介片',
      logicZh: '同主詞省略主詞留下 V-ing/p.p.；若前後主詞不同，保留各自的主詞成為「獨立分詞構句」（Weather permitting / The contract having been signed），或用 With + O + 狀態補充大環境背景。',
      wrongEn: 'With inflation remained high, households cut spending.',
      rightEn: 'With inflation remaining stubbornly high, households cut discretionary spending.',
      trapNoteZh: '句首分詞構句須確保主詞一致避免懸垂分詞；主詞不同時務必補上各自 S1，或改用 With + O + V-ing/p.p.。',
      quiz: { q: '_____ in downtown Taipei, the coworking space attracts freelancers from across Asia.', opts: ['Locating', 'Located', 'To locate', 'Locate'], ans: 'Located', tip: '主詞 the coworking space 與 locate 為被動關係（座落於），故用過去分詞 Located。' }
    },
    {
      id: 'G19', level: 3, levelLabel: 'Lv.3 雅思高分', title: '非真實假設與遺憾語氣',
      examTags: ['🏆 雅思 7.0+', '口說高分'], isToeic: false, isIelts: true, vaultTag: '#因果與條件假設',
      formula: 'If S + had + p.p., S + would have + p.p. ｜ I wish S + had + p.p.',
      logicZh: '用「時態往後退一格」向聽者發出訊號：這不是真實發生過的事，而是腦中的反思、後悔或假想情境。',
      wrongEn: 'I wish I listened to your advice last month.',
      rightEn: "I wish I'd listened to your advice last month.",
      trapNoteZh: '對「過去」的遺憾要用 had + p.p.（I wish I had known / Had I checked earlier...），不能只用過去簡單式。',
      quiz: { q: 'If the team _____ the backup earlier, we wouldn’t have lost the client logs.', opts: ['tested', 'had tested', 'has tested', 'would test'], ans: 'had tested', tip: '與過去事實相反的第三類條件句（結果句為 wouldn\'t have lost），條件子句須用 had tested。' }
    },
    {
      id: 'G20', level: 3, levelLabel: 'Lv.3 雅思高分', title: '學術與職場委婉語氣 (Hedging)',
      examTags: ['🏆 雅思 7.0+'], isToeic: false, isIelts: true, vaultTag: '#語氣與情態分寸',
      formula: 'tend to / is likely to / arguably / to some extent',
      logicZh: '高分寫作與成熟職場溝通忌諱「絕對化（always / proves that）」。用 Hedging 留出合理餘地，反而顯得論證嚴謹可信。',
      wrongEn: 'Social media definitely destroys everyone’s attention span.',
      rightEn: 'Heavy social media use tends to erode attention spans to some extent.',
      trapNoteZh: '把 always / everyone / definitely 換成 tends to / arguably / is likely to / in many cases，立馬符合雅思論說文語域。',
      quiz: { q: 'Urban greenery _____ improve mental well-being, though results vary by neighborhood.', opts: ['must always', 'tends to', 'forces to', 'never fails to'], ans: 'tends to', tip: '後方有 though results vary 保留彈性，前方用 tends to 表「往往傾向於…」最精準。' }
    },
    {
      id: 'G21', level: 3, levelLabel: 'Lv.3 雅思高分', title: '強調句與修辭焦點',
      examTags: ['🏆 雅思 7.0+'], isToeic: false, isIelts: true, vaultTag: '#強調與平行結構',
      formula: 'It is [焦點] that... ｜ What [主詞做的事] is... ｜ the very + N',
      logicZh: '把真正想打臉、反駁或強調的核心資訊放進 It is ... that 或 What ... is 框架裡，就像打上一盞聚光燈，製造強烈說服力。',
      wrongEn: 'Lack of trust caused the deal to collapse, not price.',
      rightEn: 'It was a lack of trust, rather than price, that sank the deal.',
      trapNoteZh: 'It is / was + 被強調部分 + that ...：即使強調時間或地點，連接詞仍常用 that（而非 when/where）。',
      quiz: { q: 'What most first-time founders underestimate _____ the cost of customer acquisition.', opts: ['are', 'is', 'were', 'being'], ans: 'is', tip: 'What 引導的名詞子句當主詞時，視為單數概念，動詞用 is。' }
    },
    {
      id: 'G22', level: 3, levelLabel: 'Lv.3 雅思高分', title: '否定副詞與強調倒裝',
      examTags: ['🏆 雅思 7.5+'], isToeic: false, isIelts: true, vaultTag: '#強調與平行結構',
      formula: 'Not only / Rarely / Seldom / Under no circumstances + 助動詞 + S + V',
      logicZh: '把否定或極端頻率副詞搬到句首，後面立刻像問句一樣把助動詞（do/did/have/should）提到主詞前，在寫作中適度使用 1 句即可拉高句型多樣性。',
      wrongEn: 'Rarely we see such a decisive shift in consumer habits.',
      rightEn: 'Rarely do we see such a decisive shift in consumer habits.',
      trapNoteZh: '注意時態與助動詞一致：一般動詞現在式要補 do/does，過去式補 did，後方動詞必須還原成原形。',
      quiz: { q: 'Under no circumstances _____ confidential client data be shared externally.', opts: ['should', 'must to', 'does', 'are'], ans: 'should', tip: '否定片語 Under no circumstances 置句首須倒裝，搭配被動原形 be shared 選情態助動詞 should。' }
    },
    {
      id: 'G23', level: 3, levelLabel: 'Lv.3 雅思高分', title: '進階關係詞與長句銜接',
      examTags: ['🏆 雅思 7.5+'], isToeic: false, isIelts: true, vaultTag: '#轉折與對比',
      formula: 'whereby / in which ｜ 數量詞 + of which / of whom',
      logicZh: '用「介係詞 + 關代」或「數量詞 + of which/whom」把兩個相關句子優雅縫合，徹底根除中式英文最常犯的「逗號直接連兩句（Comma Splice）」。',
      wrongEn: 'The city built 12 parks, most of them are near schools.',
      rightEn: 'The city built 12 parks, most of which are near schools.',
      trapNoteZh: '微盲點：逗號後面若直接寫 most of them are... 會造成兩句相撞；把 them 換成關代 which（人用 whom）才合法。',
      quiz: { q: 'The company runs a mentorship program, _____ new hires shadow senior leads.', opts: ['whereby', 'which', 'that', 'whom'], ans: 'whereby', tip: '表「藉此機制／系統…」連接完整子句說明制度運作方式，選關係副詞 whereby（= by which）。' }
    },
    {
      id: 'G24', level: 3, levelLabel: 'Lv.3 雅思口說', title: '口語自然省略與話語標記',
      examTags: ['🏆 雅思口說', '母語語感'], isToeic: false, isIelts: true, vaultTag: '#語氣與情態分寸',
      formula: 'Not that I mind... / Mind you, ... / Come to think of it, ...',
      logicZh: '真實母語對話不會每句都主詞動詞齊全。善用話語標記（Discourse Markers）與自然省略轉折，能讓口說流暢度與互動感瞬間逼近母語者。',
      wrongEn: 'Although I do not care about it, I still want to say that...',
      rightEn: 'Not that I mind, mind you—come to think of it, we should double-check.',
      trapNoteZh: '口說流暢關鍵在於「邊想邊銜接」：用 Come to think of it（話說回來）、Mind you（不過話說回來）爭取思考時間而不冷場。',
      quiz: { q: 'The café was pricey. _____, the espresso was worth every cent.', opts: ['Mind you', 'Whereby', 'Despite', 'In order that'], ans: 'Mind you', tip: '口語中用來補充「不過說真的／話雖如此」的轉折話語標記，選 Mind you 最道地。' }
    },
    {
      id: 'G25', level: 2, levelLabel: 'Lv.2 多益專攻', title: '間接引語與時態一致',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#時態與完成式時間軸',
      formula: 'S + stated/argued (過去式) + that + 從屬子句時態往過去退一格（真理／現況／現在式引述例外）',
      logicZh: '轉述他人說法時，若主要動詞為過去式（said/stated/found），子句原則上須退一格（V→V-ed、V-ed/have p.p.→had p.p.、will→would）。但遇到普遍真理、至今成立的現況、或主要動詞用現在式／完成式引述研究時，不需退格。',
      wrongEn: 'The CEO stated that the firm achieved record growth and will expand next year.',
      rightEn: 'The CEO stated that the firm had achieved record growth and would expand into Europe.',
      trapNoteZh: '三大不退格例外：1) 客觀真理（chronic stress impairs memory）；2) 至今現況（works in Taipei）；3) 現在式引述研究（Recent findings suggest...）。',
      quiz: { q: 'The study confirmed that chronic stress _____ memory retention over time.', opts: ['impaired', 'impairs', 'had impaired', 'would impair'], ans: 'impairs', tip: '客觀科學事實屬於不需退格例外，維持現在簡單式 impairs。' }
    },
    {
      id: 'G26', level: 3, levelLabel: 'Lv.3 雅思高分', title: '同位語與同位語子句',
      examTags: ['🏆 雅思 7.5+'], isToeic: false, isIelts: true, vaultTag: '#分詞與名詞化精簡',
      formula: 'N, 同位語名詞片語, + V ｜ 抽象名詞(fact/belief/notion/concern/evidence) + that + 完整子句',
      logicZh: '同位語直接把補充名詞放在旁側省去 who/which is，拉高資訊密度；同位語子句用 that 連接主詞動詞齊全的完整句子來解釋抽象名詞內容。',
      wrongEn: 'There is mounting evidence which early intervention improves outcomes.',
      rightEn: 'There is mounting evidence that early intervention significantly improves outcomes.',
      trapNoteZh: '鐵律：抽象名詞後的同位語子句連接詞必須用 that，不可改用 which，且後方必須是完整句子。',
      quiz: { q: 'The belief _____ remote work always lowers output has been challenged by recent data.', opts: ['which', 'that', 'what', 'whose'], ans: 'that', tip: 'belief 後接完整子句 remote work always lowers output，為同位語子句，必選 that。' }
    },
    {
      id: 'G27', level: 3, levelLabel: 'Lv.3 雅思高分', title: '插入語與語氣限定',
      examTags: ['🏆 雅思 7.5+'], isToeic: false, isIelts: true, vaultTag: '#語氣與情態分寸',
      formula: 'S, while well-intentioned / to a large extent / if not impossible, + V',
      logicZh: '把讓步、程度評論或語氣遞進安插在主詞與動詞之間，能精準控制論點分寸並展現成熟議論文節奏。',
      wrongEn: 'This policy although well-intentioned it fails to solve the root cause.',
      rightEn: 'This policy, while well-intentioned, fails to address the structural root cause.',
      trapNoteZh: '插入語前後以成對逗號隔離，不可在插入語後方多補重複代名詞（it）；看懂主句時可先跳過插入語抓真主詞＋真動詞。',
      quiz: { q: 'AI tools, _____ a large extent, augment rather than replace human judgment.', opts: ['in', 'to', 'on', 'at'], ans: 'to', tip: '固定插入程度片語為 to a large extent（在很大程度上）。' }
    }
  ];

  const MICRO_TRAP_NODES = [
    {
      id: 'M01',
      track: 'micro',
      title: '冠詞與名詞可數性',
      badge: '防扣分 M01',
      formula: 'a/an（首次泛指單數）｜ the（已知／後有明確限定）｜ 零冠詞（複數／不可數泛指）',
      traps: [
        '超高頻不可數（禁加 a/an 或 -s）：equipment, information, advice, feedback, research, evidence, progress, furniture, luggage, homework, software',
        '集合名詞 staff 搭複數動詞（The staff are...），不加 -s；單一員工用 a staff member',
        '同字不同意：experience（經驗／一次經歷）、paper（紙張／論文）、work（工作／作品）',
        '數量詞：a number of + 複數動詞 vs. the number of + 單數動詞；few/little（幾乎沒有）vs. a few/a little（有一些）'
      ]
    },
    {
      id: 'M02',
      track: 'micro',
      title: '代名詞指代與一致性',
      badge: '防扣分 M02',
      formula: 'This + 抽象摘要名詞 ｜ one/ones（泛指可數）vs. that/those（特指 + 介片）',
      traps: [
        '避免孤立 This / It 回指整句複雜概念，改用 This widening gap / This trend 鎖定焦點',
        '比較句替代：泛指可數用 one/ones；特指名詞（常接 of / in）單數或不可數用 that，複數用 those',
        '四分法：another（無範圍再一個）、the other（兩者中另一個）、others（無範圍其他一些）、the others（限定範圍剩下全部）'
      ]
    },
    {
      id: 'M03',
      track: 'micro',
      title: '介係詞語意與固定搭配',
      badge: '防扣分 M03',
      formula: 'by（截止點完成）vs. until（持續到）｜ in（多久後）vs. within（範圍內）｜ to + V-ing',
      traps: [
        '及物動詞直接接受詞，禁多加介係詞：discuss (about)、emphasize (on)、approach (to)、reach (to)、address (to)、marry (with)',
        '因果方向勿顛倒：result in（導致結果）vs. result from（起因於）',
        '介係詞 to 後接 V-ing / N：be dedicated to、contribute to、object to、be accustomed to、lead to、look forward to',
        '職場學術高頻：comply with、attribute A to B、cope with、differ from'
      ]
    }
  ];

  const ALL_GRAMMAR_NODES = [...GRAMMAR_MASTER_NODES, ...MICRO_TRAP_NODES];
  const ALL_GRAMMAR_ID_SET = new Set(ALL_GRAMMAR_NODES.map(n => n.id));

  function getGrammarNodeById(nodeId) {
    const id = String(nodeId || '').trim().toUpperCase();
    return ALL_GRAMMAR_NODES.find(n => n.id === id) || null;
  }

  function isValidGrammarId(nodeId) {
    const id = String(nodeId || '').trim().toUpperCase();
    return ALL_GRAMMAR_ID_SET.has(id);
  }

  function getGrammarNode(nodeId) {
    return getGrammarNodeById(nodeId);
  }

  function normalizeGrammarIds(rawIds) {
    if (!Array.isArray(rawIds)) return [];
    const seen = new Set();
    const out = [];
    rawIds.forEach(raw => {
      const id = String(raw || '').trim().toUpperCase();
      if (isValidGrammarId(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    });
    return out;
  }

  const LEGACY_TAG_TO_NODE_ID = {
    '#詞性與語態': 'G04',
    '#時態與假設': 'G03',
    '#假設與虛擬': 'G19',
    '#連接詞與子句': 'G05',
    '#關係子句與修飾': 'G06',
    '#轉折與對比': 'G12',
    '#分詞構句': 'G18',
    '#分詞與精簡句': 'G18',
    '#名詞化與抽象主詞': 'G21',
    '#倒裝與強調': 'G22',
    '#主詞動詞一致': 'G10',
    '#介係詞搭配': 'M03',
    '#Chinglish矯正': 'G01'
  };

  function resolveGrammarIdFromTagOrText(tagOrId, sampleText = '') {
    const raw = String(tagOrId || '').trim();
    const up = raw.toUpperCase();
    if (isValidGrammarId(up)) return up;
    const embedded = up.match(/\b(G(?:0[1-9]|1[0-9]|2[0-7])|M0[1-3])\b/);
    if (embedded && isValidGrammarId(embedded[1])) return embedded[1];
    const combined = `${raw} ${sampleText}`.toLowerCase();
    if (/\b(despite|in spite of|although|even though|because of)\b|介係詞 vs/.test(combined)) return 'G11';
    if (/\b(while|whereas)\b|讓步|對比/.test(combined)) return 'G12';
    if (/\b(not only|seldom|rarely|hardly|never|under no circumstances)\b|倒裝/.test(combined)) return 'G22';
    if (/\b(would have|could have|should have|had known|if .* had)\b|非真實假設/.test(combined)) return 'G19';
    if (/冠詞|可數|不可數|\b(informations|advices|equipments|furnitures)\b/.test(combined)) return 'M01';
    if (/代名詞|\b(those of|that of)\b/.test(combined)) return 'M02';
    if (/介係詞|contribute to|look forward to|\b(discuss about|marry with|face with)\b/.test(combined)) return 'M03';
    if (/分詞構句|\bwith\b.*附帶/.test(combined)) return 'G18';
    if (/使役|分詞形容詞|\b(bored|boring|tired|tiring|exposed|exposing)\b/.test(combined)) return 'G15';
    if (/被動/.test(combined)) return 'G04';
    if (/主詞動詞一致|單複數/.test(combined)) return 'G10';
    if (LEGACY_TAG_TO_NODE_ID[raw]) return LEGACY_TAG_TO_NODE_ID[raw];
    for (const [k, v] of Object.entries(LEGACY_TAG_TO_NODE_ID)) {
      if (raw.includes(k.slice(1))) return v;
    }
    return null;
  }

  function getGrammarMapState() {
    try {
      const raw = localStorage.getItem(GRAMMAR_MAP_STATE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveGrammarMapState(mapObj) {
    try {
      localStorage.setItem(GRAMMAR_MAP_STATE_KEY, JSON.stringify(mapObj || {}));
    } catch (e) {}
  }

  function getGrammarNodeState(nodeId) {
    const map = getGrammarMapState();
    const rec = map[nodeId];
    return {
      status: rec && ['unseen', 'concept', 'input', 'output'].includes(rec.status) ? rec.status : 'unseen',
      inputCount: Number(rec?.inputCount) || 0,
      outputCount: Number(rec?.outputCount) || 0,
      blindspot: Boolean(rec?.blindspot),
      lastPracticed: Number(rec?.lastPracticed) || 0
    };
  }

  function markGrammarNodeConcept(nodeId) {
    if (!getGrammarNode(nodeId)) return null;
    const map = getGrammarMapState();
    const cur = getGrammarNodeState(nodeId);
    if (cur.status === 'unseen') cur.status = 'concept';
    cur.lastPracticed = Date.now();
    map[nodeId] = cur;
    saveGrammarMapState(map);
    return cur;
  }

  function recordGrammarNodeInput(nodeId, delta = 1) {
    if (!getGrammarNode(nodeId)) return null;
    const map = getGrammarMapState();
    const cur = getGrammarNodeState(nodeId);
    cur.inputCount = Math.max(0, cur.inputCount + delta);
    if (cur.status === 'unseen' || cur.status === 'concept') cur.status = 'input';
    cur.lastPracticed = Date.now();
    map[nodeId] = cur;
    saveGrammarMapState(map);
    return cur;
  }

  function recordGrammarNodeOutput(nodeId, delta = 1) {
    if (!getGrammarNode(nodeId)) return null;
    const map = getGrammarMapState();
    const cur = getGrammarNodeState(nodeId);
    cur.outputCount = Math.max(0, cur.outputCount + delta);
    cur.status = 'output';
    cur.blindspot = false;
    cur.lastPracticed = Date.now();
    map[nodeId] = cur;
    saveGrammarMapState(map);
    return cur;
  }

  function setGrammarNodeBlindspot(nodeId, isBlindspot) {
    if (!getGrammarNode(nodeId)) return null;
    const map = getGrammarMapState();
    const cur = getGrammarNodeState(nodeId);
    cur.blindspot = Boolean(isBlindspot);
    if (cur.status === 'unseen') cur.status = 'concept';
    cur.lastPracticed = Date.now();
    map[nodeId] = cur;
    saveGrammarMapState(map);
    return cur;
  }

  function getGrammarMapSummary() {
    const counts = { total: GRAMMAR_MASTER_NODES.length, output: 0, input: 0, concept: 0, unseen: 0, blindspot: 0 };
    GRAMMAR_MASTER_NODES.forEach(n => {
      const st = getGrammarNodeState(n.id);
      counts[st.status] = (counts[st.status] || 0) + 1;
      if (st.blindspot) counts.blindspot += 1;
    });
    return counts;
  }

  function getActiveGrammarMission() {
    const s = getState();
    return s.activeGrammarMission && s.activeGrammarMission.nodeId ? s.activeGrammarMission : null;
  }

  function setActiveGrammarMission(mission) {
    const s = getState();
    if (!mission || !mission.nodeId) {
      s.activeGrammarMission = null;
    } else {
      const node = getGrammarNode(mission.nodeId);
      s.activeGrammarMission = {
        nodeId: node ? node.id : mission.nodeId,
        title: mission.title || node?.title || '',
        formula: mission.formula || node?.formula || '',
        targetModule: mission.targetModule || ''
      };
    }
    saveState();
    return s.activeGrammarMission;
  }

  function clearActiveGrammarMission() {
    const s = getState();
    if (!s.activeGrammarMission) return;
    s.activeGrammarMission = null;
    saveState();
  }

  function renderGrammarMissionBar(clearFnExpr = 'DTCore.clearActiveGrammarMission()') {
    const m = getActiveGrammarMission();
    if (!m) return '';
    return `
      <div class="rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs"
           style="background:rgba(139,92,246,0.12);border:1px solid rgba(139,92,246,0.34);">
        <div class="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span class="font-semibold" style="color:var(--accent-hover);">🎯 本次特訓目標：[${escapeHtml(m.nodeId)} ${escapeHtml(m.title)}]</span>
          <span class="font-en text-[11px] truncate" style="color:var(--fg-soft);">${escapeHtml(m.formula)}</span>
          <span class="text-[11px]" style="color:var(--muted);">｜ 完成復盤或造句即可推進地圖熟練度</span>
        </div>
        <button type="button" onclick="${clearFnExpr}" class="btn-press shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium"
                style="background:var(--elevated);color:var(--muted);border:1px solid var(--border);">× 結束特訓</button>
      </div>
    `;
  }

  function renderGrammarNodeBadges(rawIds, opts = {}) {
    const ids = normalizeGrammarIds(rawIds);
    if (!ids.length) return '';
    const mapState = getGrammarMapState();
    return `<div class="flex flex-wrap items-center gap-1.5 ${opts.className || ''}">` + ids.map(id => {
      const node = getGrammarNode(id);
      if (!node) return '';
      const st = mapState[id] || { status: 'unseen', blindspot: false };
      const examTag = node.examTags[0] || '';
      const isBlind = Boolean(st.blindspot);
      const pillStyle = isBlind
        ? 'background:rgba(248,113,113,0.14);color:var(--error);border:1px solid rgba(248,113,113,0.35);'
        : 'background:rgba(139,92,246,0.12);color:var(--accent-hover);border:1px solid rgba(139,92,246,0.28);';
      return `<button type="button" onclick="DTCore.openGrammarQuickDrawer('${escapeAttr(id)}')" class="btn-press inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold" style="${pillStyle}" title="點擊開啟快速文法復習">${isBlind ? '🔥 ' : ''}${escapeHtml(id)} ${escapeHtml(node.title)}${examTag ? ` · ${escapeHtml(examTag)}` : ''}</button>`;
    }).join('') + `</div>`;
  }

  function closeGrammarQuickDrawer() {
    const el = document.getElementById('dt-grammar-quick-drawer');
    if (el) el.remove();
  }

  function openGrammarQuickDrawer(nodeId) {
    const node = getGrammarNode(nodeId);
    if (!node) return;
    markGrammarNodeConcept(node.id);
    const st = getGrammarNodeState(node.id);
    const statusLabels = {
      unseen: { text: '未解鎖', pct: 10, color: 'var(--muted)' },
      concept: { text: '概念理解', pct: 35, color: 'var(--info)' },
      input: { text: `實戰輸入 (${st.inputCount}次)`, pct: 70, color: 'var(--warning)' },
      output: { text: `輸出內化 (${st.outputCount}次)`, pct: 100, color: 'var(--success)' }
    };
    const meta = statusLabels[st.status] || statusLabels.concept;

    closeGrammarQuickDrawer();
    const wrap = document.createElement('div');
    wrap.id = 'dt-grammar-quick-drawer';
    wrap.className = 'fixed inset-0 z-50 flex justify-end';
    wrap.style.background = 'rgba(0,0,0,0.58)';
    wrap.onclick = (e) => { if (e.target === wrap) closeGrammarQuickDrawer(); };
    wrap.innerHTML = `
      <aside class="w-full max-w-md h-full overflow-y-auto p-5 space-y-4 flex flex-col justify-between"
             style="background:var(--card);border-left:1px solid var(--border);box-shadow:-12px 0 36px rgba(0,0,0,0.45);">
        <div class="space-y-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex flex-wrap items-center gap-1.5 text-[11px] mb-1">
                <span class="px-2 py-0.5 rounded-full font-bold" style="background:var(--accent-soft);color:var(--accent-hover);">${escapeHtml(node.id)} · ${escapeHtml(node.levelLabel)}</span>
                ${node.examTags.map(t => `<span class="px-2 py-0.5 rounded-full" style="background:var(--elevated);color:var(--fg-soft);">${escapeHtml(t)}</span>`).join('')}
                ${st.blindspot ? `<span class="px-2 py-0.5 rounded-full font-semibold" style="background:rgba(248,113,113,0.16);color:var(--error);">🔥 實戰盲區</span>` : ''}
              </div>
              <h3 class="text-base font-bold font-zh" style="color:var(--fg);">${escapeHtml(node.title)}</h3>
            </div>
            <button type="button" onclick="DTCore.closeGrammarQuickDrawer()" class="btn-press w-8 h-8 rounded-xl text-sm shrink-0" style="background:var(--elevated);color:var(--muted);">✕</button>
          </div>

          <div class="rounded-xl p-3 space-y-1.5" style="background:var(--elevated);border:1px solid var(--border);">
            <div class="flex items-center justify-between text-[11px]">
              <span style="color:var(--muted);">4 階熟練度</span>
              <span class="font-semibold" style="color:${meta.color};">${meta.text}</span>
            </div>
            <div class="h-1.5 rounded-full overflow-hidden" style="background:rgba(255,255,255,0.08);">
              <div class="h-full rounded-full transition-all" style="width:${meta.pct}%;background:${meta.color};"></div>
            </div>
          </div>

          <div class="rounded-xl p-3.5 space-y-2 text-xs leading-relaxed" style="background:var(--bg);border:1px solid var(--border);">
            <div class="font-semibold" style="color:var(--accent-hover);">💡 核心母語邏輯</div>
            <div class="font-zh" style="color:var(--fg-soft);">${escapeHtml(node.logicZh)}</div>
            <div class="pt-1 font-en text-[12px] font-semibold" style="color:var(--fg);">${escapeHtml(node.formula)}</div>
          </div>

          <div class="rounded-xl p-3.5 space-y-2 text-xs" style="background:var(--bg);border:1px solid var(--border);">
            <div class="font-en" style="color:var(--error);">❌ ${escapeHtml(node.wrongEn)}</div>
            <div class="font-en font-medium" style="color:var(--success);">✅ ${escapeHtml(node.rightEn)}</div>
            <div class="pt-1 font-zh text-[11.5px] leading-relaxed" style="color:var(--warning);">🛡️ ${escapeHtml(node.trapNoteZh)}</div>
          </div>
        </div>

        <div class="pt-3 border-t flex items-center justify-between gap-2" style="border-color:var(--border);">
          <button type="button" onclick="DTCore.closeGrammarQuickDrawer()" class="btn-press px-3 py-2 rounded-xl text-xs font-medium" style="background:var(--elevated);color:var(--muted);">繼續目前學習</button>
          <button type="button" onclick="DTCore.closeGrammarQuickDrawer();window.DTGrammar?.open('map','${escapeAttr(node.id)}')" class="btn-press px-4 py-2 rounded-xl text-xs font-semibold text-white" style="background:var(--accent);">進入完整文法實驗室 →</button>
        </div>
      </aside>
    `;
    document.body.appendChild(wrap);
  }

  /* ---- Coach Picks Box (3-layer filter + map weighting + Regional Slang Split + Atomic Triage) ---- */
  const COACH_PICK_BLACKLIST = new Set([
    'the very', 'such as', 'however', 'therefore', 'moreover', 'in addition',
    'for example', 'for instance', 'a lot of', 'lots of', 'kind of', 'sort of',
    'because of', 'in fact', 'of course', 'as well', 'and so on'
  ]);

  const _coachPicksRegistry = {};

  function _normalizePickTarget(pick) {
    const t = String(pick?.target_vault || '').toLowerCase().trim();
    if (t === 'word' || t === 'idiom' || t === 'grammar') return t;
    const badge = String(pick?.reason_badge || '');
    if (badge.includes('句型') || badge.includes('文法') || pick?.grammar_node_id || pick?.formula) return 'grammar';
    if (badge.includes('搭配') || badge.includes('口頭禪') || badge.includes('慣用')) return 'idiom';
    return 'word';
  }

  function _filterAndWeightCoachPicks(rawPicks) {
    if (!Array.isArray(rawPicks) || !rawPicks.length) return [];
    const s = getState();
    const existingWords = new Set((s.words || []).filter(w => w.type !== 'sentence_fix').map(w => normalizeKey(w.word)));
    const mapState = getGrammarMapState();
    const seenKeys = new Set();
    const processed = [];

    rawPicks.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const expr = String(raw.expr || raw.word || raw.phrase || raw.formula || '').trim();
      const nk = normalizeKey(expr);
      if (!nk || COACH_PICK_BLACKLIST.has(nk) || window.DTData?.A1_A2_BLOCKLIST?.has(nk)) return;
      if (seenKeys.has(nk)) return;

      const target = _normalizePickTarget(raw);
      if (target === 'word' && existingWords.has(nk)) return;
      if (target === 'idiom' && hasIdiomVaultItem(expr)) return;
      if (target === 'grammar' && hasGrammarVaultItem(raw.original_sentence || expr, raw.formula || expr)) return;

      seenKeys.add(nk);
      const nodeIdRaw = String(raw.grammar_node_id || '').trim().toUpperCase();
      const nodeId = isValidGrammarId(nodeIdRaw) ? nodeIdRaw : '';
      const nodeSt = nodeId ? (mapState[nodeId] || { status: 'unseen', blindspot: false }) : null;

      let priority = 2;
      let mapBadge = '';
      if (target === 'grammar' && nodeId) {
        if (nodeSt?.blindspot) {
          priority = 0;
          mapBadge = `🔥 補齊盲區 ${nodeId}`;
        } else if (!nodeSt || nodeSt.status === 'unseen') {
          priority = 1;
          mapBadge = `🆕 解鎖 ${nodeId}`;
        }
      }

      const isRegionalSlang = Boolean(raw.is_regional_slang);
      const regionBadge = String(raw.region_badge || '').trim();

      processed.push({
        _idx: idx,
        target,
        expr,
        formula: String(raw.formula || (target === 'grammar' ? expr : '')).trim(),
        zh: String(raw.zh || raw.zh_def || raw.meaning_zh || '').trim(),
        casual_alt: String(raw.casual_alt || raw.register_contrast || '').trim(),
        reason_badge: String(raw.reason_badge || (target === 'word' ? '✨ 替換平庸詞' : target === 'idiom' ? '💬 母語口頭禪' : '📐 句型升級公式')).trim(),
        tag: String(raw.tag || '').trim(),
        grammar_node_id: nodeId,
        example_en: String(raw.example_en || raw.original_sentence || '').trim(),
        why_used_zh: String(raw.why_used_zh || raw.tip || '').trim(),
        anti_literal_tip_zh: String(raw.anti_literal_tip_zh || '').trim(),
        isRegionalSlang,
        regionBadge,
        mapBadge,
        priority,
        selected: !isRegionalSlang
      });
    });

    processed.sort((a, b) => a.priority - b.priority);
    return processed.slice(0, 8);
  }

  function renderCoachPicksBox(rawPicks, context = {}) {
    const boxId = String(context.boxId || ('cp_' + Math.random().toString(36).slice(2, 8)));
    const items = _filterAndWeightCoachPicks(rawPicks);
    if (!items.length) return '';

    _coachPicksRegistry[boxId] = {
      items,
      sourceLabel: String(context.sourceLabel || '實戰').trim(),
      doneSummary: null,
      scrubbed: false
    };

    if (getApiKey() && items.length >= 3) {
      setTimeout(() => scrubCoachPicksInBackground(boxId), 40);
    }

    return `<div id="coach-picks-${escapeAttr(boxId)}" class="rounded-2xl p-4 space-y-3" style="background:var(--elevated);border:1px solid var(--border);">${_buildCoachPicksInnerHtml(boxId)}</div>`;
  }

  function _buildCoachPicksInnerHtml(boxId) {
    const entry = _coachPicksRegistry[boxId];
    if (!entry) return '';
    if (entry.doneSummary) {
      return `
        <div class="flex items-center justify-between gap-2 text-xs font-medium" style="color:var(--success);">
          <span>${escapeHtml(entry.doneSummary)}</span>
        </div>
      `;
    }
    const items = entry.items;
    const selectedCount = items.filter(x => x.selected).length;
    const groups = [
      { key: 'word', label: '單字片語' },
      { key: 'idiom', label: '口語語塊' },
      { key: 'grammar', label: '文法句型' }
    ];

    const groupsHtml = groups.map(g => {
      const list = items.filter(x => x.target === g.key);
      if (!list.length) return '';
      return `
        <div class="space-y-1.5">
          <div class="text-[11px] font-semibold" style="color:var(--muted);">${g.label}</div>
          <div class="flex flex-wrap gap-1.5">
            ${list.map(it => {
              const active = it.selected;
              const style = active
                ? 'background:rgba(139,92,246,0.16);border:1px solid rgba(139,92,246,0.45);color:var(--fg);'
                : 'background:var(--card);border:1px solid var(--border);color:var(--muted);opacity:0.75;';
              return `
                <button type="button" onclick="DTCore.toggleCoachPick('${escapeAttr(boxId)}', ${it._idx})"
                        class="btn-press text-left px-2.5 py-1.5 rounded-xl text-[11.5px] flex flex-wrap items-center gap-1.5 transition-all" style="${style}">
                  <span style="color:${active ? 'var(--accent-hover)' : 'var(--muted)'};">${active ? '✓' : '☐'}</span>
                  <span class="font-en font-semibold">${escapeHtml(it.expr)}</span>
                  ${it.zh ? `<span class="font-zh text-[11px]" style="color:var(--fg-soft);">· ${escapeHtml(it.zh)}</span>` : ''}
                  ${it.regionBadge ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full" style="background:rgba(255,255,255,0.06);color:var(--fg-soft);">${escapeHtml(it.regionBadge)}</span>` : ''}
                  ${it.isRegionalSlang ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full" style="background:rgba(251,191,36,0.12);color:var(--warning);">👂 聽懂辨識</span>` : `<span class="text-[10px] px-1.5 py-0.5 rounded-full" style="background:rgba(255,255,255,0.06);color:var(--muted);">${escapeHtml(it.reason_badge)}</span>`}
                  ${it.mapBadge ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full font-semibold" style="background:rgba(248,113,113,0.16);color:var(--warning);">${escapeHtml(it.mapBadge)}</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="flex items-center justify-between gap-2">
        <div class="text-xs font-bold" style="color:var(--fg);">⚡ 教練精選推薦匣 <span class="font-normal text-[11px]" style="color:var(--muted);">（純地區俚語預設不自動勾選，避免混入日常輸出庫）</span></div>
      </div>
      <div class="space-y-2.5">${groupsHtml}</div>
      <div class="pt-1 flex justify-end">
        <button type="button" onclick="DTCore.collectCoachPicks('${escapeAttr(boxId)}')" ${selectedCount === 0 ? 'disabled' : ''}
                class="btn-press px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all ${selectedCount === 0 ? 'opacity-40 cursor-not-allowed' : ''}"
                style="background:var(--accent);">⚡ 一鍵全收已選（${selectedCount} 項）</button>
      </div>
    `;
  }

  function toggleCoachPick(boxId, itemIdx) {
    const entry = _coachPicksRegistry[boxId];
    if (!entry || entry.doneSummary) return;
    const item = entry.items.find(x => x._idx === itemIdx);
    if (!item) return;
    item.selected = !item.selected;
    item._interacted = true;
    const el = document.getElementById(`coach-picks-${boxId}`);
    if (el) el.innerHTML = _buildCoachPicksInnerHtml(boxId);
  }

  function collectCoachPicks(boxId) {
    const entry = _coachPicksRegistry[boxId];
    if (!entry || entry.doneSummary) return;
    const chosen = entry.items.filter(x => x.selected);
    if (!chosen.length) return;

    const wordCandidates = [];
    let idiomCount = 0;
    let grammarCount = 0;
    const advancedNodes = [];

    const lbl = String(entry.sourceLabel || '');
    const pickSource = lbl.includes('精聽') ? 'listening' : (lbl.includes('微短劇') ? 'drama' : 'reading');

    chosen.forEach(it => {
      if (it.target === 'word') {
        wordCandidates.push({
          word: it.expr,
          zhDef: it.zh || '高階實戰詞彙',
          collocation: it.casual_alt || it.expr,
          exampleEn: it.example_en || '',
          context_sentence: it.example_en || '',
          source: pickSource,
          level: 'B2',
          track: getState().dayMode === 'toeic' ? 'TOEIC' : 'IELTS'
        });
      } else if (it.target === 'idiom') {
        const res = addIdiomVaultItem({
          word: it.expr,
          zh_def: it.zh,
          register_contrast: it.casual_alt,
          tag: it.tag,
          anti_literal_tip_zh: it.anti_literal_tip_zh,
          portable_examples: it.example_en ? [{ en: it.example_en, zh: it.zh }] : [],
          source: entry.sourceLabel
        });
        if (res.added) idiomCount += 1;
      } else if (it.target === 'grammar') {
        const res = addGrammarVaultItem({
          tag: it.tag,
          grammar_node_id: it.grammar_node_id,
          formula: it.formula || it.expr,
          original_sentence: it.example_en || it.expr,
          why_used_zh: it.why_used_zh || it.zh,
          anti_literal_tip_zh: it.anti_literal_tip_zh,
          source: entry.sourceLabel
        });
        if (res.added) grammarCount += 1;
        if (it.grammar_node_id) {
          recordGrammarNodeInput(it.grammar_node_id, 1);
          if (!advancedNodes.includes(it.grammar_node_id)) advancedNodes.push(it.grammar_node_id);
        }
      }
    });

    let wordCount = 0;
    if (wordCandidates.length) {
      const wRes = addWordsWithDedup(wordCandidates, state.dayNumber, { source: pickSource });
      wordCount = wRes.added.length + (wRes.merged?.length || 0);
    }

    const parts = [];
    if (wordCount) parts.push(`${wordCount} 單字片語`);
    if (idiomCount) parts.push(`${idiomCount} 口語語塊`);
    if (grammarCount) parts.push(`${grammarCount} 文法句型`);
    const nodeNote = advancedNodes.length ? `，並推進文法地圖 [${advancedNodes.join('、')}]` : '';
    entry.doneSummary = `✓ 已分流存入 ${parts.length ? parts.join('、') : '已選項目'}${nodeNote}！`;

    const el = document.getElementById(`coach-picks-${boxId}`);
    if (el) el.innerHTML = _buildCoachPicksInnerHtml(boxId);
    showToast(entry.doneSummary);
    renderGlobalMetrics();
  }

  /* ============================================================================
     Multi-Cultural Diversity Engine (DIVERSITY_MATRIX + dt_gen_history)
     ============================================================================ */
  const GEN_HISTORY_KEY = 'dt_gen_history';

  const DIVERSITY_MATRIX = (typeof globalThis !== 'undefined' && globalThis.DT_SHARED_MATRIX)
    ? globalThis.DT_SHARED_MATRIX
    : {};

  function getGenHistory(module) {
    try {
      const raw = localStorage.getItem(GEN_HISTORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      const list = parsed && Array.isArray(parsed[module]) ? parsed[module] : [];
      return list;
    } catch (e) {
      return [];
    }
  }

  function recordGenHistory(module, metaTags = {}) {
    if (!module || !metaTags || typeof metaTags !== 'object') return;
    try {
      const raw = localStorage.getItem(GEN_HISTORY_KEY);
      const all = (raw && typeof JSON.parse(raw) === 'object') ? JSON.parse(raw) : {};
      const list = Array.isArray(all[module]) ? all[module] : [];
      const entry = {
        module,
        accent_pair: String(metaTags.accent_pair || '').trim(),
        voice_locales: Array.isArray(metaTags.voice_locales) ? metaTags.voice_locales.filter(Boolean) : [],
        persona_dynamic: String(metaTags.persona_dynamic || '').trim(),
        topic: String(metaTags.topic || '').trim(),
        topic_angle: String(metaTags.topic_angle || '').trim(),
        setting_city: String(metaTags.setting_city || '').trim(),
        conflict_type: String(metaTags.conflict_type || '').trim(),
        vibe: String(metaTags.vibe || '').trim(),
        characters: Array.isArray(metaTags.characters) ? metaTags.characters.filter(Boolean) : [],
        regional_idioms: Array.isArray(metaTags.regional_idioms) ? metaTags.regional_idioms.filter(Boolean) : [],
        grammar_ids: normalizeGrammarIds(metaTags.grammar_ids || []),
        ts: Date.now()
      };
      all[module] = [entry, ...list].slice(0, 20);
      localStorage.setItem(GEN_HISTORY_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  const _divUiState = {
    reading: { open: false, mood: 'random', customTopic: '', chipOffset: 0 },
    listening: { open: false, mood: 'random', customTopic: '', chipOffset: 0 },
    drama: { open: false, mood: 'random', customTopic: '', chipOffset: 0 }
  };

  function getDiversityOptions(module) {
    const st = _divUiState[module] || { mood: 'random', customTopic: '' };
    return { mood: st.mood || 'random', customTopic: String(st.customTopic || '').trim() };
  }

  function _rerenderModule(module) {
    if (module === 'reading') window.DTReading?.render?.();
    else if (module === 'listening') window.DTListening?.render?.();
    else if (module === 'drama') window.DTDrama?.render?.();
  }

  function toggleDiversityPanel(module) {
    if (!_divUiState[module]) return;
    _divUiState[module].open = !_divUiState[module].open;
    _rerenderModule(module);
  }

  function setDiversityMood(module, mood) {
    if (!_divUiState[module]) return;
    _divUiState[module].mood = mood || 'random';
    _rerenderModule(module);
  }

  function setDiversityTopic(module, val) {
    if (!_divUiState[module]) return;
    _divUiState[module].customTopic = String(val || '');
  }

  function rerollDiversityChips(module) {
    if (!_divUiState[module]) return;
    _divUiState[module].chipOffset = (_divUiState[module].chipOffset + 3) % DIVERSITY_MATRIX.INSPIRATION_CHIPS.length;
    _rerenderModule(module);
  }

  function pickDiversityChip(module, chipText) {
    if (!_divUiState[module]) return;
    _divUiState[module].customTopic = String(chipText || '').trim();
    _rerenderModule(module);
  }

  function renderDiversityControls(module) {
    const st = _divUiState[module] || { open: false, mood: 'random', customTopic: '', chipOffset: 0 };
    const chips = DIVERSITY_MATRIX.INSPIRATION_CHIPS;
    const shownChips = [0, 1, 2].map(i => chips[(st.chipOffset + i) % chips.length]);
    const hasCustom = Boolean(st.customTopic.trim() || st.mood !== 'random');

    return `
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <button type="button" onclick="DTCore.toggleDiversityPanel('${escapeAttr(module)}')"
                  class="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors"
                  style="background:${st.open || hasCustom ? 'var(--accent-soft)' : 'var(--elevated)'};color:${st.open || hasCustom ? 'var(--accent-hover)' : 'var(--muted)'};border:1px solid var(--border);">
            <span>✨ 自訂靈感／換口味</span>
            ${hasCustom ? `<span class="w-1.5 h-1.5 rounded-full" style="background:var(--accent);"></span>` : ''}
            <span class="text-[10px]">${st.open ? '▲' : '▼'}</span>
          </button>
          ${hasCustom && !st.open ? `<span class="text-[11px] truncate" style="color:var(--fg-soft);">${escapeHtml(st.customTopic.trim() || DIVERSITY_MATRIX.SOFT_MOOD_CAPSULES.find(c => c.id === st.mood)?.label || '')}</span>` : ''}
        </div>

        ${st.open ? `
          <div class="rounded-2xl p-3.5 space-y-3" style="background:var(--elevated);border:1px solid var(--border);">
            <div class="flex flex-wrap gap-1.5">
              ${DIVERSITY_MATRIX.SOFT_MOOD_CAPSULES.map(c => `
                <button type="button" onclick="DTCore.setDiversityMood('${escapeAttr(module)}','${escapeAttr(c.id)}')"
                        class="btn-press px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors"
                        style="${st.mood === c.id ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--card);color:var(--muted);'}">${escapeHtml(c.label)}</button>
              `).join('')}
            </div>

            <input type="text" value="${escapeAttr(st.customTopic)}"
                   oninput="DTCore.setDiversityTopic('${escapeAttr(module)}', this.value)"
                   placeholder="輸入任何想聊的主題、國籍或情境，留空則全隨機…"
                   class="dt-field w-full h-9 px-3 text-xs outline-none" />

            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[11px]" style="color:var(--muted);">靈感：</span>
              ${shownChips.map(ch => `
                <button type="button" onclick="DTCore.pickDiversityChip('${escapeAttr(module)}','${escapeAttr(ch)}')"
                        class="btn-press px-2 py-0.5 rounded-lg text-[11px] font-medium"
                        style="background:var(--card);color:var(--fg-soft);border:1px solid var(--border);">${escapeHtml(ch)}</button>
              `).join('')}
              <button type="button" onclick="DTCore.rerollDiversityChips('${escapeAttr(module)}')"
                      class="btn-press px-2 py-0.5 rounded-lg text-[11px]"
                      style="background:var(--card);color:var(--accent-hover);" title="換一批靈感">🔄</button>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function buildDiversityDirective(module, options = {}) {
    const mod = ['reading', 'listening', 'drama', 'speaking'].includes(module) ? module : 'listening';
    const history = getGenHistory(mod);
    const recent8 = history.slice(0, 8);
    const s = getState();

    // 1. Respect options.examSafeOnly when picking accent pair
    let accentPool = DIVERSITY_MATRIX.ACCENT_CULTURE_PAIRS;
    if (options.examSafeOnly) {
      accentPool = accentPool.filter(p => p.examSafe);
    }
    const recentAccents = new Set(recent8.map(h => h.accent_pair).filter(Boolean));
    const freshAccents = accentPool.filter(p => !recentAccents.has(p.id));
    const homeSeed = (!options.flipFromMeta && _pinnedHomeSeed) ? _pinnedHomeSeed : null;
    const pickedAccent = (homeSeed && accentPool.find(p => p.id === homeSeed.accentPair?.id))
      || pickRandom(freshAccents.length ? freshAccents : accentPool, 1)[0]
      || accentPool[0];

    // 2. Pick persona, names, topic, conflict, vibe (or flip from previous meta_tags)
    const flip = options.flipFromMeta && typeof options.flipFromMeta === 'object' ? options.flipFromMeta : null;
    const recentTopics = recent8.map(h => h.topic_angle || h.topic).filter(Boolean);
    const recentCities = new Set(recent8.slice(0, 4).map(h => h.setting_city).filter(Boolean));
    const recentVibes = new Set(recent8.slice(0, 3).map(h => h.vibe).filter(Boolean));
    const recentConflicts = new Set(recent8.slice(0, 4).map(h => h.conflict_type).filter(Boolean));
    const recentChars = [...new Set(recent8.flatMap(h => h.characters || []).filter(Boolean))];
    const recentIdioms = [...new Set(recent8.flatMap(h => h.regional_idioms || []).filter(Boolean))];

    const mood = options.softMood || getDiversityOptions(mod).mood || 'random';
    const domainHint = options.domainHint || (mood === 'random' ? '' : mood);
    const customTopic = String(options.customTopic ?? getDiversityOptions(mod).customTopic ?? '').trim();
    const isFocusedRealTopic = Boolean(customTopic || options.useNews) && !flip;

    let personaSeed = '';
    let resolvedDomain = domainHint || 'slang';
    let pickedFrame = null;
    let pickedRoleA = '';
    if (isFocusedRealTopic) {
      personaSeed = '';
      resolvedDomain = domainHint || (mod === 'reading' ? 'culture' : 'slang');
    } else if (flip && flip.persona_dynamic) {
      personaSeed = `FLIPPED PERSONA DYNAMIC: Reverse the roles/stances from "${flip.persona_dynamic}" so Speaker B now holds the opposite side of the situation!`;
    } else {
      const frames = DIVERSITY_MATRIX.SCENARIO_FRAMES.filter(f => !domainHint || f.domain === domainHint);
      const framePool = frames.length ? frames : DIVERSITY_MATRIX.SCENARIO_FRAMES;
      const recentSet = new Set(recent8.map(h => h.persona_dynamic).filter(Boolean));
      for (let attempt = 0; attempt < 20; attempt++) {
        const fr = pickRandom(framePool, 1)[0];
        const rA = pickRandom(fr.roleA, 1)[0];
        const rB = pickRandom(fr.roleB, 1)[0];
        if (rA === rB) continue;
        const tp = pickRandom(DIVERSITY_MATRIX.TEMPERAMENT_PAIRS, 1)[0];
        const flipT = Math.random() < 0.5;
        const cand = `${DIVERSITY_MATRIX.PERSONA_ARCHETYPES[rA]}（${flipT ? tp[0] : tp[1]}） vs. ${DIVERSITY_MATRIX.PERSONA_ARCHETYPES[rB]}（${flipT ? tp[1] : tp[0]}）`;
        if (!recentSet.has(cand)) {
          personaSeed = cand;
          pickedFrame = fr;
          pickedRoleA = DIVERSITY_MATRIX.PERSONA_ARCHETYPES[rA] || '';
          resolvedDomain = fr.domain || resolvedDomain;
          break;
        }
      }
      if (!personaSeed) personaSeed = pickRandom(DIVERSITY_MATRIX.PERSONA_DYNAMICS, 1)[0];
    }

    const effectiveLocales = (pickedFrame?.sameRegion && pickedAccent.locales?.[0])
      ? [pickedAccent.locales[0], pickedAccent.locales[0]]
      : (pickedAccent.locales || ['en-US', 'en-GB']);

    let topicSeed = '';
    if (flip && flip.topic) {
      topicSeed = `SAME TOPIC, FLIPPED PERSPECTIVE: Keep the core topic "${flip.topic}" and weave in some of these expressions (${(flip.regional_idioms || []).join(', ') || 'natural situational phrasing'}), but COMPLETELY FLIP the perspective!`;
    } else if (options.useNews) {
      topicSeed = customTopic
        ? `Search recent real-world news (last 7-14 days) about "${customTopic}" and ground the content in a real event.`
        : `Search recent real-world international news (last 7-14 days) on tech, economy, lifestyle, or culture.`;
    } else if (customTopic) {
      topicSeed = `USER INSPIRATION SEED (HIGHEST PRIORITY): "${customTopic}". Build an authentic scenario around this.`;
    } else {
      const pool = DIVERSITY_MATRIX.TOPIC_DOMAINS[resolvedDomain] || DIVERSITY_MATRIX.TOPIC_DOMAINS.slang;
      const freshTopics = pool.filter(t => !recentTopics.includes(t));
      topicSeed = pickRandom(freshTopics.length ? freshTopics : pool, 1)[0];
    }

    const freshNames = DIVERSITY_MATRIX.NAME_POOL.filter(n => !recentChars.includes(n));
    const names = options.isSitcom
      ? (Array.isArray(s.sitcomCast) && s.sitcomCast.length >= 2 ? s.sitcomCast : (s.sitcomCast = pickRandom(DIVERSITY_MATRIX.NAME_POOL, 2)))
      : pickRandom(freshNames.length >= 2 ? freshNames : DIVERSITY_MATRIX.NAME_POOL, 2);

    const conflictPool = DIVERSITY_MATRIX.NARRATIVE_CONFLICTS[mod] || DIVERSITY_MATRIX.NARRATIVE_CONFLICTS.listening;
    const freshConflicts = conflictPool.filter(c => !recentConflicts.has(c));
    const conflict = pickRandom(freshConflicts.length ? freshConflicts : conflictPool, 1)[0];
    const vibePool = DIVERSITY_MATRIX.VIBE_FILTERS || [];
    const freshVibes = vibePool.filter(v => !recentVibes.has(v.id) && !recentVibes.has(v.label));
    const vibe = homeSeed?.vibe || pickRandom(freshVibes.length ? freshVibes : vibePool, 1)[0];
    if (homeSeed) _pinnedHomeSeed = null;

    // Main-theme = 1 guardrail: skip cultural habit cue when vibe already carries dry_humor; otherwise ~35% subtle cue
    const cultureCues = (vibe.id === 'dry_humor') ? [] : effectiveLocales.map((loc, idx) => {
      if (Math.random() > 0.35) return '';
      const pool = DIVERSITY_MATRIX.CULTURE_HABITS?.[loc] || [];
      if (!pool.length) return '';
      return `Speaker ${idx === 0 ? 'A' : 'B'} (${loc}) ${pickRandom(pool, 1)[0]}`;
    }).filter(Boolean);

    // 3. Constraint Budget = 1 (Grammar Mission OR 1 Map Blindspot/Unseen OR 1 Vault Familiar Item)
    const cityPool = DIVERSITY_MATRIX.SETTING_CITIES?.[effectiveLocales[0]] || ['Seattle', 'London'];
    const freshCities = cityPool.filter(c => !recentCities.has(c));
    const settingCity = pickRandom(freshCities.length ? freshCities : cityPool, 1)[0];
    const REGIONAL_EXPR_BANK = DIVERSITY_MATRIX.REGIONAL_EXPR_BANK || {};
    const pickedRegionalPool = effectiveLocales
      .flatMap(loc => REGIONAL_EXPR_BANK[loc] || REGIONAL_EXPR_BANK['en-US'] || []);
    const uniqueRegionalPool = Array.from(new Set(pickedRegionalPool)).filter(e => !recentIdioms.includes(e));
    const optionalRegionalCandidates = pickRandom(uniqueRegionalPool.length >= 3 ? uniqueRegionalPool : pickedRegionalPool, 3);

    const lvl = options.level || 'B2';
    const levelFilteredNodes = GRAMMAR_MASTER_NODES.filter(n => {
      if (lvl === 'A2+') return ['G01', 'G02', 'G03', 'G04', 'G07'].includes(n.id);
      if (lvl === 'B1') return n.level <= 2;
      return true;
    });

    let targetConstraintLine = '';
    const activeMission = getActiveGrammarMission();
    if (activeMission) {
      targetConstraintLine = `LANGUAGE TARGET (Constraint Budget = 1): Naturally weave [${activeMission.nodeId}] ${activeMission.title} (${activeMission.formula}) into the content${mod === 'drama' ? ' (especially Speaker B lines)' : ''}, and include "${activeMission.nodeId}" in "grammar_ids".`;
    } else if (history.length % 2 === 0) {
      // Even turn: pick 1 blindspot or unseen grammar node from dt_grammar_map_state (filtered by CEFR level)
      const mapSt = getGrammarMapState();
      const blindNodes = levelFilteredNodes.filter(n => mapSt[n.id]?.blindspot);
      const unseenNodes = levelFilteredNodes.filter(n => !mapSt[n.id] || mapSt[n.id].status === 'unseen');
      const pool = blindNodes.length ? blindNodes : (unseenNodes.length ? unseenNodes : levelFilteredNodes);
      const pickedNode = pickRandom(pool, 1)[0];
      if (pickedNode) {
        targetConstraintLine = `BACKGROUND GRAMMAR NOURISHMENT (Constraint Budget = 1): Naturally incorporate [${pickedNode.id}] ${pickedNode.title} (${pickedNode.formula}) into one natural moment without forcing textbook stiffness, and include "${pickedNode.id}" in "grammar_ids".`;
      }
    } else {
      // Odd turn: pick 1 familiar item from dt_idiom_vault or dt_grammar_vault
      const famIdiom = mod !== 'reading' ? pickFamiliarIdiomItem() : null;
      const famGrammar = mod === 'reading' ? pickFamiliarGrammarItem() : null;
      if (famIdiom) {
        targetConstraintLine = `FAMILIAR REAPPEARANCE (Constraint Budget = 1): Naturally weave previously saved idiom "${famIdiom.word}" into one line and mark "is_familiar_reappearance": true.`;
      } else if (famGrammar) {
        targetConstraintLine = `FAMILIAR REAPPEARANCE (Constraint Budget = 1): Naturally weave previously saved structure "${famGrammar.formula || famGrammar.original_sentence}" into one paragraph and mark "is_familiar_reappearance": true.`;
      }
    }

    const avoidLines = [];
    if (recentTopics.length) avoidLines.push(`Recent topics: ${recentTopics.slice(0, 6).join(' | ')}`);
    if (!options.isSitcom && recentChars.length) avoidLines.push(`Recent names: ${recentChars.slice(0, 10).join(', ')}`);
    if (recentIdioms.length) avoidLines.push(`Recent idioms: ${recentIdioms.slice(0, 10).join(', ')}`);

    const accentHintsLine = options.suppressRegionalSlang
      ? `- Accent & Culture Pair: ${pickedAccent.label} (${effectiveLocales.join(' / ')}). Hints: Clear everyday international English (NO obscure regional slang; max 1 common phrasal verb).`
      : `- Accent & Culture Pair: ${pickedAccent.label} (${effectiveLocales.join(' / ')}). Hints: ${pickedAccent.slangHints}`;

    const domainZhMap = { workplace: '職場', slang: '日常', culture: '文化' };
    const domainLabel = domainZhMap[resolvedDomain] || '綜合';
    const briefZh = `[${domainLabel}] ${personaSeed} ｜ 焦點：${conflict}`;

    const rhythmPlan = (mod === 'listening' || mod === 'drama' || mod === 'speaking')
      ? pickRandom(DIVERSITY_MATRIX.TURN_RHYTHM_BLUEPRINTS || [], 1)[0]
      : null;

    if (isFocusedRealTopic) {
      const focusedTopicLine = options.useNews
        ? (customTopic
          ? `Search recent real-world news (last 7-14 days) about "${customTopic}" and ground the content strictly in verified facts.`
          : `Search recent real-world international news (last 7-14 days) and ground the content strictly in verified facts.`)
        : `STRICT TOPIC FOCUS: Ground the content directly in real-world facts, logic, and practical trade-offs of "${customTopic}". Do NOT invent unrelated cities, fictional café dialogues, random character dramas, or forced behavioral-economics moralizing.`;
      const focusedBlock = [
        `[FOCUSED REAL-WORLD MODE — RANDOM DIVERSITY DISABLED]`,
        focusedTopicLine,
        accentHintsLine,
        targetConstraintLine ? `- ${targetConstraintLine}` : '',
        avoidLines.length ? `- Avoid repeating: ${avoidLines.join(' ; ')}` : ''
      ].filter(Boolean).join('\n');

      return {
        promptBlock: focusedBlock,
        pickedSeed: {
          domain: resolvedDomain,
          briefZh: customTopic ? `[自訂] ${customTopic}` : `[真實新聞] 依搜尋事實生成`,
          rhythmPlan: null,
          settingCity: '',
          speakerRoleA: '',
          accentPair: pickedAccent,
          locales: effectiveLocales,
          persona: '',
          cultureCues: [],
          names: [],
          topic: customTopic || 'recent news',
          conflict: '',
          vibe: '',
          regionalCandidates: []
        }
      };
    }

    const promptBlock = [
      `[MULTI-CULTURAL DIVERSITY SEED]`,
      accentHintsLine,
      `- Setting / City: ${settingCity} (ground everyday details in this city naturally)`,
      `- Persona Dynamic (Primary): ${personaSeed}`,
      mod === 'speaking' ? `- Role Assignment: AI plays Speaker A, User plays Speaker B.` : '',
      cultureCues.length ? `- Optional Cultural Nuance (do NOT stereotype): ${cultureCues.join(' ; ')}` : '',
      `- Character Names: ${names.join(' & ')}`,
      `- Topic / Scenario: ${topicSeed}`,
      `- Situational Dynamic: ${conflict}`,
      `- Vibe Filter: ${vibe.label}`,
      rhythmPlan ? `- Rhythm Guide: ${rhythmPlan.join(' | ')}` : '',
      targetConstraintLine ? `- ${targetConstraintLine}` : '',
      (!options.suppressRegionalSlang && optionalRegionalCandidates.length) ? `- Optional regional expressions you MAY naturally use mid-sentence if they fit (pick at most 1, do NOT force): ${optionalRegionalCandidates.join(', ')}` : '',
      avoidLines.length ? `- STRICTLY AVOID repeating: ${avoidLines.join(' ; ')}` : ''
    ].filter(Boolean).join('\n');

    return {
      promptBlock,
      pickedSeed: {
        domain: resolvedDomain,
        briefZh,
        rhythmPlan,
        settingCity,
        speakerRoleA: pickedRoleA,
        accentPair: pickedAccent,
        locales: effectiveLocales,
        persona: personaSeed,
        cultureCues,
        names,
        topic: topicSeed,
        conflict,
        vibe: vibe.id,
        regionalCandidates: optionalRegionalCandidates
      }
    };
  }

  let _pinnedHomeSeed = null;

  function getHomeDiversityPreview() {
    if (!_pinnedHomeSeed) {
      const pool = DIVERSITY_MATRIX.ACCENT_CULTURE_PAIRS;
      const accentPair = pickRandom(pool, 1)[0] || pool[0];
      const vibe = pickRandom(DIVERSITY_MATRIX.VIBE_FILTERS, 1)[0];
      _pinnedHomeSeed = { accentPair, vibe };
    }
    return _pinnedHomeSeed;
  }

  function swapHomeDiversityPreview() {
    const curId = _pinnedHomeSeed?.accentPair?.id;
    const pool = DIVERSITY_MATRIX.ACCENT_CULTURE_PAIRS;
    const others = pool.filter(p => p.id !== curId);
    const accentPair = pickRandom(others.length ? others : pool, 1)[0] || pool[0];
    const vibe = pickRandom(DIVERSITY_MATRIX.VIBE_FILTERS, 1)[0];
    _pinnedHomeSeed = { accentPair, vibe };
    return _pinnedHomeSeed;
  }

  /* ============================================================================
     v6.1+ Storage Base (D1 / D2): dt_error_log, dt_chunk_srs, dt_input_log, dt_output_log
     ============================================================================ */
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
    return { schemaVersion: 1, settings: data.settings, cards: data.cards, offloaded: Boolean(data.offloaded) };
  }

  function saveChunkSrsStore(store) {
    const cards = Array.isArray(store?.cards) ? store.cards : [];
    const settings = store?.settings || { new_per_day: 8, max_reviews_per_day: 30 };
    if (cards.length > 2000) {
      const head = cards.slice(0, 2000);
      const overflow = cards.slice(2000);
      try { storageAdapter.setBlob('dt_chunk_srs_overflow', overflow); } catch (e) {}
      return safeWriteJson(CHUNK_SRS_KEY, { schemaVersion: 1, settings, cards: head, offloaded: true });
    }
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

  async function buildBackupPayload(opts = {}) {
    const syncMode = Boolean(opts.syncMode);
    const s = getState();
    const nowIso = new Date().toISOString();
    if (!syncMode) {
      s.lastBackupAt = getTodayStr();
      s.lastBackupTime = nowIso;
      saveState();
    }
    const readJsonKey = (k, fallback) => {
      try {
        const raw = localStorage.getItem(k);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    };

    const stateCopy = JSON.parse(JSON.stringify(s));
    stateCopy.lookupCache = {};
    if (syncMode) {
      const limits = window.DTConfig?.get('API_TUNING.sync.maxSyncedHistory') || { reading: 12, listening: 6, drama: 6, speaking: 8 };
      ['reading', 'listening', 'drama', 'speaking'].forEach((k) => {
        const list = Array.isArray(stateCopy.recentHistory?.[k]) ? stateCopy.recentHistory[k] : [];
        const pinned = list.filter(x => x.pinned);
        const unpinned = list.filter(x => !x.pinned);
        const cap = Number(limits[k]) || 8;
        stateCopy.recentHistory[k] = [...pinned, ...unpinned.slice(0, Math.max(0, cap - pinned.length))];
      });
    }

    if (Array.isArray(stateCopy.words)) {
      stateCopy.words = stateCopy.words.map(stripLegacySrsFields);
    }
    const idbBlobs = {};
    const allRecs = ['reading', 'listening', 'drama', 'speaking']
      .flatMap(k => Array.isArray(stateCopy.recentHistory?.[k]) ? stateCopy.recentHistory[k] : []);
    for (const rec of allRecs) {
      if (rec?.idbKey) {
        const val = await storageAdapter.getBlob(rec.idbKey);
        if (val !== null) idbBlobs[rec.idbKey] = val;
      }
    }
    return {
      _backupFormat: 'dt_english_os_v6',
      _exportedAt: nowIso,
      ...stateCopy,
      _vaults: {
        dt_idiom_vault: readJsonKey(IDIOM_VAULT_KEY, []),
        dt_grammar_vault: readJsonKey(GRAMMAR_VAULT_KEY, []),
        dt_grammar_map_state: readJsonKey(GRAMMAR_MAP_STATE_KEY, {}),
        dt_gen_history: readJsonKey(GEN_HISTORY_KEY, {}),
        dt_error_log: getErrorLog(),
        dt_chunk_srs: getChunkSrsStore(),
        dt_input_log: getInputLog(),
        dt_output_log: getOutputLog(),
        dt_exam_strategy_v1: window.DTStrategy?.getStore ? window.DTStrategy.getStore() : null
      },
      _idbBlobs: idbBlobs
    };
  }

  async function restoreBackupPayload(parsed, opts = {}) {
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.words)) {
      throw new Error('備份檔格式不正確');
    }
    const prevRestore = _isRestoringFromSync;
    _isRestoringFromSync = true;
    try {
      const clone = JSON.parse(JSON.stringify(parsed));
      const vaults = clone._vaults && typeof clone._vaults === 'object' ? clone._vaults : null;
      const idbBlobs = clone._idbBlobs && typeof clone._idbBlobs === 'object' ? clone._idbBlobs : null;
      delete clone._vaults;
      delete clone._idbBlobs;
      delete clone._coachConfig;
      delete clone._backupFormat;
      delete clone._exportedAt;
      if (Array.isArray(clone.words)) {
        clone.words = clone.words.map(stripLegacySrsFields);
      }
      if (!clone.weekendState && vaults?.dt_weekend_state_v1 && typeof vaults.dt_weekend_state_v1 === 'object') {
        clone.weekendState = vaults.dt_weekend_state_v1;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clone));
      if (vaults) {
        if (Array.isArray(vaults.dt_idiom_vault)) {
          localStorage.setItem(IDIOM_VAULT_KEY, JSON.stringify(vaults.dt_idiom_vault));
        }
        if (Array.isArray(vaults.dt_grammar_vault)) {
          localStorage.setItem(GRAMMAR_VAULT_KEY, JSON.stringify(vaults.dt_grammar_vault));
        }
        if (vaults.dt_grammar_map_state && typeof vaults.dt_grammar_map_state === 'object' && !Array.isArray(vaults.dt_grammar_map_state)) {
          localStorage.setItem(GRAMMAR_MAP_STATE_KEY, JSON.stringify(vaults.dt_grammar_map_state));
        }
        if (vaults.dt_gen_history && typeof vaults.dt_gen_history === 'object' && !Array.isArray(vaults.dt_gen_history)) {
          localStorage.setItem(GEN_HISTORY_KEY, JSON.stringify(vaults.dt_gen_history));
        }
        if (vaults.dt_error_log && typeof vaults.dt_error_log === 'object') {
          saveErrorLog(vaults.dt_error_log);
        }
        if (vaults.dt_chunk_srs && typeof vaults.dt_chunk_srs === 'object') {
          saveChunkSrsStore(vaults.dt_chunk_srs);
        }
        if (vaults.dt_input_log && typeof vaults.dt_input_log === 'object') {
          saveInputLog(vaults.dt_input_log);
        }
        if (vaults.dt_output_log && typeof vaults.dt_output_log === 'object') {
          saveOutputLog(vaults.dt_output_log);
        }
        if (vaults.dt_exam_strategy_v1 && typeof vaults.dt_exam_strategy_v1 === 'object' && window.DTStrategy?.saveStore) {
          window.DTStrategy.saveStore(vaults.dt_exam_strategy_v1);
        }
      }
      if (idbBlobs) {
        const tasks = Object.keys(idbBlobs).map(k => (idbBlobs[k] != null ? storageAdapter.setBlob(k, idbBlobs[k]) : Promise.resolve()));
        if (opts.awaitBlobs) await Promise.all(tasks);
      }
    } finally {
      _isRestoringFromSync = prevRestore;
    }
  }

  async function mergeBackupPayload(parsed) {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('備份檔格式不正確');
    }
    const s = getState();
    const added = { words: 0, reading: 0, listening: 0, drama: 0, speaking: 0, blobs: 0, customMission: 0, errorLog: 0, chunkSrs: 0, inputLog: 0, outputLog: 0 };

    // 1. Merge words (dedup by normKey or lowercased word; preserve existing progress)
    if (Array.isArray(parsed.words)) {
      if (!Array.isArray(s.words)) s.words = [];
      const getWordKey = (w) => String(w?.normKey || String(w?.word || '').toLowerCase().trim()).trim();
      const existingWordKeys = new Set(s.words.map(getWordKey).filter(Boolean));
      for (const w of parsed.words) {
        if (!w || typeof w !== 'object') continue;
        const key = getWordKey(w);
        if (!key || existingWordKeys.has(key)) continue;
        const copy = stripLegacySrsFields(JSON.parse(JSON.stringify(w)));
        if (!copy.normKey) copy.normKey = key;
        s.words.push(copy);
        existingWordKeys.add(key);
        added.words++;
      }
    }

    // 2. Merge recentHistory (reading, listening, drama, speaking; dedup by item.id)
    if (parsed.recentHistory && typeof parsed.recentHistory === 'object') {
      if (!s.recentHistory || typeof s.recentHistory !== 'object') s.recentHistory = {};
      for (const mod of ['reading', 'listening', 'drama', 'speaking']) {
        const incoming = parsed.recentHistory[mod];
        if (!Array.isArray(incoming) || !incoming.length) continue;
        if (!Array.isArray(s.recentHistory[mod])) s.recentHistory[mod] = [];
        const existingById = new Map(s.recentHistory[mod].filter(it => it?.id).map(it => [it.id, it]));
        const toPrepend = [];
        for (const item of incoming) {
          if (!item || typeof item !== 'object' || !item.id) continue;
          const prev = existingById.get(item.id);
          if (prev) {
            if (item._isCustom && !prev._isCustom) {
              prev._isCustom = true;
              if (item._customTopic && !prev._customTopic) prev._customTopic = String(item._customTopic).trim();
            }
            if (item._isExtension && !prev._isExtension) prev._isExtension = true;
            if (item._sourceTitle && !prev._sourceTitle) prev._sourceTitle = String(item._sourceTitle).trim();
            if (item._sourceLabel && !prev._sourceLabel) prev._sourceLabel = String(item._sourceLabel).trim();
            continue;
          }
          toPrepend.push(JSON.parse(JSON.stringify(item)));
          existingById.set(item.id, item);
          added[mod]++;
        }
        if (toPrepend.length) {
          s.recentHistory[mod].unshift(...toPrepend);
          for (const addedItem of toPrepend) {
            const mt = addedItem.data?.meta_tags || {};
            const chNames = Array.isArray(mt.characters) && mt.characters.length
              ? mt.characters
              : (addedItem.data?.speakers ? Object.values(addedItem.data.speakers).map(sp => sp?.name).filter(Boolean) : []);
            recordGenHistory(mod, {
              accent_pair: mt.accent_pair || '',
              topic: mt.topic || addedItem.title || addedItem.data?.title || addedItem.data?.episode_title || '',
              persona_dynamic: mt.persona_dynamic || '',
              characters: chNames,
              regional_idioms: Array.isArray(mt.regional_idioms) ? mt.regional_idioms : [],
              vibe: mt.vibe || addedItem.data?._scene_card?.vibe || '',
              grammar_ids: addedItem.data?.grammar_ids || mt.grammar_ids || []
            });
          }
        }
      }
    }

    // 3. Merge _idbBlobs (only write when key is missing or empty in local IndexedDB)
    if (parsed._idbBlobs && typeof parsed._idbBlobs === 'object' && !Array.isArray(parsed._idbBlobs)) {
      for (const [k, val] of Object.entries(parsed._idbBlobs)) {
        if (val === null || val === undefined || val === '') continue;
        const existing = await storageAdapter.getBlob(k);
        if (existing === null || existing === undefined || existing === '') {
          await storageAdapter.setBlob(k, JSON.parse(JSON.stringify(val)));
          added.blobs++;
        }
      }
    }

    // 4. Merge customMission (only populate if local customMission is empty)
    if (parsed.customMission && typeof parsed.customMission === 'object' && !Array.isArray(parsed.customMission)) {
      if (!s.customMission) {
        s.customMission = JSON.parse(JSON.stringify(parsed.customMission));
        added.customMission = 1;
      }
    }

    // 5. Merge grammarDrillsIndex (Phase 3 pack index)
    if (Array.isArray(parsed.grammarDrillsIndex) && parsed.grammarDrillsIndex.length) {
      if (!Array.isArray(s.grammarDrillsIndex)) s.grammarDrillsIndex = [];
      const seenPackIds = new Set(s.grammarDrillsIndex.map(x => x?.packId).filter(Boolean));
      parsed.grammarDrillsIndex.forEach(item => {
        if (item?.packId && !seenPackIds.has(item.packId)) {
          s.grammarDrillsIndex.unshift(JSON.parse(JSON.stringify(item)));
          seenPackIds.add(item.packId);
        }
      });
      s.grammarDrillsIndex = s.grammarDrillsIndex.slice(0, 30);
    }

    // 6. Merge v6.1+ 4 new vault keys (dedup-only, never overwrite progress)
    const vaults = parsed._vaults && typeof parsed._vaults === 'object' ? parsed._vaults : null;
    if (vaults) {
      if (vaults.dt_error_log) {
        const res = mergeErrorLogData(getErrorLog(), vaults.dt_error_log);
        saveErrorLog(res.data);
        added.errorLog = res.added;
      }
      if (vaults.dt_chunk_srs) {
        const res = mergeChunkSrsData(getChunkSrsStore(), vaults.dt_chunk_srs, false);
        saveChunkSrsStore(res.data);
        added.chunkSrs = res.added;
      }
      if (vaults.dt_input_log) {
        const res = mergeByIdLog(getInputLog(), vaults.dt_input_log);
        saveInputLog(res.data);
        added.inputLog = res.added;
      }
      if (vaults.dt_output_log) {
        const res = mergeByIdLog(getOutputLog(), vaults.dt_output_log);
        saveOutputLog(res.data);
        added.outputLog = res.added;
      }
      if (vaults.dt_exam_strategy_v1 && window.DTStrategy?.mergeStore) {
        const res = window.DTStrategy.mergeStore(window.DTStrategy.getStore(), vaults.dt_exam_strategy_v1);
        window.DTStrategy.saveStore(res.data);
        added.strategy = res.added;
      }
    }

    saveState();
    return added;
  }

  /* ============================================================================
     Option C: Static Pack Auto-Distribution (data/manifest.json + data/packs/)
     ============================================================================ */
  function getLoadedPackIds() {
    try {
      const raw = localStorage.getItem(LOADED_PACKS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function saveLoadedPackIds(ids) {
    try {
      localStorage.setItem(LOADED_PACKS_KEY, JSON.stringify(Array.from(new Set(ids))));
    } catch (e) {}
  }

  async function syncStaticPacks(opts = {}) {
    const silent = Boolean(opts.silent);
    const result = { addedPacks: 0, words: 0, reading: 0, listening: 0, drama: 0, error: null };
    try {
      const resp = await fetch(`./data/manifest.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) return result;
      const manifest = await resp.json();
      const packs = Array.isArray(manifest?.packs) ? manifest.packs : [];
      if (!packs.length) return result;

      const loaded = new Set(getLoadedPackIds());
      const unseen = packs
        .filter(p => p && p.id && p.file && !loaded.has(p.id))
        .sort((a, b) => String(a.date || a.id).localeCompare(String(b.date || b.id)));

      if (!unseen.length) return result;

      for (const pack of unseen) {
        const pResp = await fetch(`./data/packs/${encodeURIComponent(pack.file)}?t=${Date.now()}`, { cache: 'no-store' });
        if (!pResp.ok) continue;
        const payload = await pResp.json();
        if (!payload || payload._backupFormat !== 'dt_english_os_v6') continue;
        const added = await mergeBackupPayload(payload);
        loaded.add(pack.id);
        result.addedPacks++;
        result.words += added.words || 0;
        result.reading += added.reading || 0;
        result.listening += added.listening || 0;
        result.drama += added.drama || 0;
      }

      if (result.addedPacks > 0) {
        saveLoadedPackIds(Array.from(loaded));
        if (!silent && typeof showToast === 'function') {
          showToast(`已自動匯入 ${result.addedPacks} 份新教材（單字 +${result.words}）`);
        }
      }
      return result;
    } catch (e) {
      result.error = e?.message || 'Static pack sync failed';
      return result;
    }
  }

  async function resetAllLearningData() {
    const learningKeys = [
      STORAGE_KEY,
      LOADED_PACKS_KEY,
      GRAMMAR_VAULT_KEY,
      IDIOM_VAULT_KEY,
      GRAMMAR_MAP_STATE_KEY,
      GEN_HISTORY_KEY,
      WORD_CACHE_KEY,
      GIST_LAST_SYNC_KEY,
      ERROR_LOG_KEY,
      CHUNK_SRS_KEY,
      INPUT_LOG_KEY,
      OUTPUT_LOG_KEY,
      'dt_recent_speaking_missions',
      'dt_s3_recent_starters',
      'dt_exam_strategy_v1'
    ];
    try {
      learningKeys.forEach(k => {
        try { localStorage.removeItem(k); } catch (e) {}
      });
    } catch (e) {}
    try {
      await storageAdapter.clearAllBlobs();
    } catch (e) {}
  }

  /* ============================================================================
     Option B: Secret Gist Lightweight State Sync (Words, Grammar, Gen History)
     ============================================================================ */
  function getGistConfig() {
    try {
      return {
        gistId: (localStorage.getItem(GIST_ID_KEY) || '').trim(),
        token: (localStorage.getItem(GIST_TOKEN_KEY) || '').trim(),
        lastSync: localStorage.getItem(GIST_LAST_SYNC_KEY) || ''
      };
    } catch (e) { return { gistId: '', token: '', lastSync: '' }; }
  }

  function saveGistConfig({ gistId, token }) {
    try {
      if (gistId !== undefined) localStorage.setItem(GIST_ID_KEY, String(gistId || '').trim());
      if (token !== undefined) localStorage.setItem(GIST_TOKEN_KEY, String(token || '').trim());
    } catch (e) {}
  }

  function buildSyncStateSnapshot() {
    const s = getState();
    const wordsStatus = {};
    const customWords = [];
    if (Array.isArray(s.words)) {
      s.words.forEach(w => {
        if (!w || typeof w !== 'object') return;
        const k = normalizeKey(w.normKey || w.word || '');
        if (!k) return;
        const ts = w.statusUpdatedAt || w.addedDate || '';
        wordsStatus[k] = ts ? { status: w.status || 'unreviewed', updatedAt: ts } : { status: w.status || 'unreviewed' };
        if (w.type === 'sentence_fix' || (Array.isArray(w.sources) && w.sources.some(src => /lookup|manual|reading|listening|drama/i.test(src)))) {
          customWords.push(stripLegacySrsFields(JSON.parse(JSON.stringify(w))));
        }
      });
    }
    let grammarMapState = {};
    try { grammarMapState = JSON.parse(localStorage.getItem(GRAMMAR_MAP_STATE_KEY) || '{}') || {}; } catch (e) {}
    let genHistory = {};
    try {
      const parsed = JSON.parse(localStorage.getItem(GEN_HISTORY_KEY) || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) genHistory = parsed;
    } catch (e) {}
    const cutoff90 = addDays(getTodayStr(), -90);
    const activeErrors = (getErrorLog().entries || []).filter(e => e && e.status === 'active');
    const recentInputs = (getInputLog().entries || []).filter(e => e && String(e.date || '') >= cutoff90);
    const compactChunks = (getChunkSrsStore().cards || []).map(c => ({ id: c.id, sched: c.sched }));
    return {
      _schema: 'dt_sync_state_v1',
      updatedAt: new Date().toISOString(),
      wordsStatus,
      customWords: customWords.slice(-150),
      grammarMapState,
      grammarStats: s.grammarStats || {},
      genHistory,
      dt_error_log: { schemaVersion: 1, entries: activeErrors },
      dt_input_log: { schemaVersion: 1, entries: recentInputs },
      dt_chunk_srs: { schemaVersion: 1, cards: compactChunks },
      dt_exam_strategy_v1: window.DTStrategy?.buildSyncSnapshot ? window.DTStrategy.buildSyncSnapshot() : null
    };
  }

  function buildCompactGeneratorState() {
    const s = getState();
    const today = getTodayStr();
    let grammarMapState = {};
    try { grammarMapState = JSON.parse(localStorage.getItem(GRAMMAR_MAP_STATE_KEY) || '{}') || {}; } catch (e) {}
    const extraKeys = new Set();
    if (Array.isArray(s.words)) {
      s.words.forEach(w => {
        if (!w || typeof w !== 'object' || w.type === 'sentence_fix') return;
        const isManualOrCustom = Array.isArray(w.sources) && w.sources.some(src => /lookup|manual|reading|listening|drama|vocab_ai/i.test(src));
        if (!isManualOrCustom) return;
        const k = normalizeKey(w.normKey || w.word || '');
        if (k) extraKeys.add(k);
      });
    }

    // D3.1: targetErrors — active or due 30-day recheck, weighted, root-cause clustered (max 1 per grammar_id), top 4, <= 140 chars
    const daysSince = (dStr) => {
      if (!dStr) return 0;
      const ms = Date.parse(today + 'T12:00:00Z') - Date.parse(String(dStr).slice(0, 10) + 'T12:00:00Z');
      return Math.max(0, Math.floor(ms / 86400000));
    };
    const rawErrors = (getErrorLog().entries || []).filter(e => {
      if (!e || !e.wrong_en) return false;
      if (e.status === 'active') return true;
      if (e.status === 'mastered' && e.recheck_after && String(e.recheck_after) <= today) return true;
      return false;
    }).map(e => {
      const ageBonus = Math.min(14, daysSince(e.last_seen)) * 0.25;
      const weight = (e.status === 'active' ? 3.0 : 0)
        + Number(e.miss_count || 1) * 2.0
        + ageBonus
        - Number(e.hit_streak || 0) * 1.2;
      return { e, weight };
    }).sort((a, b) => b.weight - a.weight);

    const pickedByGid = new Set();
    const targetErrors = [];
    let masteredPicked = 0;
    for (const { e } of rawErrors) {
      if (e.status === 'mastered' && masteredPicked >= 1) continue;
      const gidKey = e.grammar_id || `NO_GID_${e.e_id}`;
      if (pickedByGid.has(gidKey)) continue;
      pickedByGid.add(gidKey);
      if (e.status === 'mastered') masteredPicked++;
      targetErrors.push({
        e_id: e.e_id,
        kind: e.kind || 'grammar',
        grammar_id: e.grammar_id || null,
        wrong_en: String(e.wrong_en || '').slice(0, 140),
        correct_en: String(e.correct_en || '').slice(0, 140),
        miss_count: Number(e.miss_count || 1)
      });
      if (targetErrors.length >= 4) break;
    }

    // D3.2: dueChunks — due within next 3 days, non-suspended, lowest ease first, top 6
    const cutoff3 = addDays(today, 3);
    const dueChunks = (getChunkSrsStore().cards || [])
      .filter(c => c && c.sched?.state !== 'suspended' && String(c.sched?.due || '') <= cutoff3)
      .sort((a, b) => Number(a.sched?.ease ?? 2.5) - Number(b.sched?.ease ?? 2.5))
      .slice(0, 6)
      .map(c => c.norm_key || c.answer_en)
      .filter(Boolean);

    // D3.3: inputThemes — top 3 topic_tags from last 7 days dt_input_log
    const cutoff7 = addDays(today, -7);
    const tagFreq = new Map();
    (getInputLog().entries || []).forEach(e => {
      if (!e || String(e.date || '') < cutoff7) return;
      (e.topic_tags || []).forEach(t => {
        const clean = String(t || '').trim().toLowerCase();
        if (clean) tagFreq.set(clean, (tagFreq.get(clean) || 0) + 1);
      });
    });
    const inputThemes = Array.from(tagFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([t]) => t);

    // D3.4: difficultyTier (1 | 2 | 3)
    const difficultyTier = [1, 2, 3].includes(Number(s.difficultyTier)) ? Number(s.difficultyTier) : 1;

    const payload = {
      _schema: 'dt_gen_state_v1',
      exportedAt: new Date().toISOString(),
      difficultyTier,
      grammarMapState,
      grammarStats: s.grammarStats || {},
      extraNormKeys: Array.from(extraKeys).slice(-120),
      targetErrors,
      dueChunks,
      inputThemes,
      strategyWeek: window.DTStrategy?.getWeeklyStateCodeFragment ? window.DTStrategy.getWeeklyStateCodeFragment(today) : null
    };

    // Enforce hard < 2.8 KB (2800 bytes) budget with priority-preserving trimming order:
    // 1. Compact grammarMapState (drop unseen && !blindspot) & grammarStats (top 10 with wrong > 0) FIRST
    if (JSON.stringify(payload).length >= 2800) {
      const compactMap = {};
      Object.entries(payload.grammarMapState || {}).forEach(([k, v]) => {
        if (v && (v.status !== 'unseen' || v.blindspot)) compactMap[k] = v;
      });
      payload.grammarMapState = compactMap;

      const compactStats = {};
      Object.entries(payload.grammarStats || {})
        .filter(([, st]) => st && Number(st.wrong || 0) > 0)
        .sort((a, b) => Number(b[1].wrong || 0) - Number(a[1].wrong || 0))
        .slice(0, 10)
        .forEach(([k, st]) => { compactStats[k] = st; });
      payload.grammarStats = compactStats;
    }
    // 2. Halve extraNormKeys (preserving >= 30 if possible, then emptying if still over)
    while (JSON.stringify(payload).length >= 2800 && payload.extraNormKeys.length > 30) {
      payload.extraNormKeys = payload.extraNormKeys.slice(Math.floor(payload.extraNormKeys.length / 2));
    }
    if (JSON.stringify(payload).length >= 2800 && payload.extraNormKeys.length > 0) {
      payload.extraNormKeys = [];
    }
    // 3. Only trim targetErrors last (never drop below 2)
    while (JSON.stringify(payload).length >= 2800 && payload.targetErrors.length > 2) {
      payload.targetErrors.pop();
    }

    return payload;
  }

  function setDifficultyTier(tier) {
    const s = getState();
    const t = [1, 2, 3].includes(Number(tier)) ? Number(tier) : 1;
    s.difficultyTier = t;
    saveState();
    return t;
  }

  async function copyGeneratorStateCode() {
    const txt = JSON.stringify(buildCompactGeneratorState());
    try {
      await navigator.clipboard.writeText(txt);
      if (typeof showToast === 'function') showToast(`已複製產包狀態碼（${(txt.length / 1024).toFixed(1)} KB）`);
      return { ok: true, size: txt.length };
    } catch (e) {
      window.prompt('請手動複製以下產包狀態碼：', txt);
      return { ok: false };
    }
  }

  function mergeSyncStateSnapshot(remote) {
    if (!remote || typeof remote !== 'object') return false;
    const s = getState();
    let changed = false;

    if (Array.isArray(remote.customWords) && remote.customWords.length) {
      if (!Array.isArray(s.words)) s.words = [];
      const existing = new Set(s.words.map(w => normalizeKey(w?.normKey || w?.word || '')).filter(Boolean));
      remote.customWords.forEach(rw => {
        const k = normalizeKey(rw?.normKey || rw?.word || '');
        if (!k || existing.has(k)) return;
        const copy = stripLegacySrsFields(JSON.parse(JSON.stringify(rw)));
        if (!copy.normKey) copy.normKey = k;
        s.words.push(copy);
        existing.add(k);
        changed = true;
      });
    }

    if (remote.wordsStatus && typeof remote.wordsStatus === 'object' && Array.isArray(s.words)) {
      s.words.forEach(w => {
        const k = normalizeKey(w?.normKey || w?.word || '');
        const rInfo = k ? remote.wordsStatus[k] : null;
        if (!rInfo || !rInfo.status) return;
        const localTime = Date.parse(w.statusUpdatedAt || w.addedDate || '1970-01-01T00:00:00.000Z') || 0;
        const remoteTime = Date.parse(rInfo.updatedAt || '1970-01-01T00:00:00.000Z') || 0;
        if (remoteTime > localTime && w.status !== rInfo.status) {
          w.status = rInfo.status;
          w.statusUpdatedAt = rInfo.updatedAt;
          changed = true;
        }
      });
    }

    if (remote.grammarMapState && typeof remote.grammarMapState === 'object') {
      let localMap = {};
      try { localMap = JSON.parse(localStorage.getItem(GRAMMAR_MAP_STATE_KEY) || '{}') || {}; } catch (e) {}
      let mapChanged = false;
      const rank = { unseen: 0, concept: 1, input: 2, output: 3 };
      Object.entries(remote.grammarMapState).forEach(([nid, rNode]) => {
        if (!rNode || typeof rNode !== 'object') return;
        const lNode = localMap[nid];
        if (!lNode) {
          localMap[nid] = rNode;
          mapChanged = true;
        } else {
          const merged = {
            status: (rank[rNode.status] || 0) > (rank[lNode.status] || 0) ? rNode.status : lNode.status,
            inputCount: Math.max(Number(lNode.inputCount || 0), Number(rNode.inputCount || 0)),
            outputCount: Math.max(Number(lNode.outputCount || 0), Number(rNode.outputCount || 0)),
            blindspot: Boolean(lNode.blindspot || rNode.blindspot)
          };
          if (JSON.stringify(merged) !== JSON.stringify(lNode)) {
            localMap[nid] = merged;
            mapChanged = true;
          }
        }
      });
      if (mapChanged) {
        try { localStorage.setItem(GRAMMAR_MAP_STATE_KEY, JSON.stringify(localMap)); } catch (e) {}
        changed = true;
      }
    }

    // Bug 1 fix: merge { correct, wrong, lastPracticed } properly (backwards-compatible with legacy total)
    if (remote.grammarStats && typeof remote.grammarStats === 'object') {
      if (!s.grammarStats || typeof s.grammarStats !== 'object') s.grammarStats = {};
      Object.entries(remote.grammarStats).forEach(([tag, rStat]) => {
        if (!rStat || typeof rStat !== 'object') return;
        const lStat = s.grammarStats[tag] || {};
        const lCorrect = Number(lStat.correct ?? Math.max(0, Number(lStat.total || 0) - Number(lStat.wrong || 0)));
        const rCorrect = Number(rStat.correct ?? Math.max(0, Number(rStat.total || 0) - Number(rStat.wrong || 0)));
        const lWrong = Number(lStat.wrong || 0);
        const rWrong = Number(rStat.wrong || 0);
        const nextCorrect = Math.max(lCorrect, rCorrect);
        const nextWrong = Math.max(lWrong, rWrong);
        const nextLast = String(rStat.lastPracticed || '') > String(lStat.lastPracticed || '')
          ? rStat.lastPracticed
          : (lStat.lastPracticed || rStat.lastPracticed || '');
        const merged = {
          correct: nextCorrect,
          wrong: nextWrong,
          lastPracticed: nextLast
        };
        if (
          !s.grammarStats[tag] ||
          merged.correct !== lCorrect ||
          merged.wrong !== lWrong ||
          merged.lastPracticed !== (lStat.lastPracticed || '')
        ) {
          s.grammarStats[tag] = merged;
          changed = true;
        }
      });
    }

    if (remote.genHistory && typeof remote.genHistory === 'object') {
      let localHist = {};
      try { localHist = JSON.parse(localStorage.getItem(GEN_HISTORY_KEY) || '{}') || {}; } catch (e) {}
      let histChanged = false;
      ['reading', 'listening', 'drama'].forEach(mod => {
        const rList = Array.isArray(remote.genHistory[mod]) ? remote.genHistory[mod] : [];
        if (!rList.length) return;
        const lList = Array.isArray(localHist[mod]) ? localHist[mod] : [];
        const seen = new Set(lList.map(x => `${x?.topic || ''}|${x?.savedAt || ''}`));
        rList.forEach(item => {
          const sig = `${item?.topic || ''}|${item?.savedAt || ''}`;
          if (item && !seen.has(sig)) {
            lList.push(item);
            seen.add(sig);
            histChanged = true;
          }
        });
        if (histChanged) {
          lList.sort((a, b) => String(b?.savedAt || '').localeCompare(String(a?.savedAt || '')));
          localHist[mod] = lList.slice(0, 20);
        }
      });
      if (histChanged) {
        try { localStorage.setItem(GEN_HISTORY_KEY, JSON.stringify(localHist)); } catch (e) {}
        changed = true;
      }
    }

    if (remote.dt_error_log && typeof remote.dt_error_log === 'object') {
      const res = mergeErrorLogData(getErrorLog(), remote.dt_error_log);
      if (res.added > 0 || JSON.stringify(res.data) !== JSON.stringify(getErrorLog())) {
        saveErrorLog(res.data);
        changed = true;
      }
    }

    if (remote.dt_input_log && typeof remote.dt_input_log === 'object') {
      const res = mergeByIdLog(getInputLog(), remote.dt_input_log);
      if (res.added > 0) {
        saveInputLog(res.data);
        changed = true;
      }
    }

    if (remote.dt_chunk_srs && typeof remote.dt_chunk_srs === 'object') {
      const before = JSON.stringify(getChunkSrsStore());
      const res = mergeChunkSrsData(getChunkSrsStore(), remote.dt_chunk_srs, true);
      if (JSON.stringify(res.data) !== before) {
        saveChunkSrsStore(res.data);
        changed = true;
      }
    }

    if (remote.dt_exam_strategy_v1 && typeof remote.dt_exam_strategy_v1 === 'object' && window.DTStrategy?.mergeStore) {
      const res = window.DTStrategy.mergeStore(window.DTStrategy.getStore(), remote.dt_exam_strategy_v1);
      if (res.added > 0) {
        window.DTStrategy.saveStore(res.data);
        changed = true;
      }
    }

    return changed;
  }

  async function syncWithGist(opts = {}) {
    const silent = Boolean(opts.silent);
    const force = Boolean(opts.force);
    const { gistId, token } = getGistConfig();
    if (!gistId || !token) return { skipped: true };
    if (_isSyncingGist) return { skipped: true };
    if (!force && !isGistAutoSyncDue()) return { skipped: true, reason: 'cooldown' };

    _isSyncingGist = true;
    try {
      const headers = {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github+json'
      };
      const getResp = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}?t=${Date.now()}`, {
        headers,
        cache: 'no-store'
      });
      if (!getResp.ok) {
        throw new Error(`Gist 讀取失敗 (HTTP ${getResp.status})`);
      }
      const gistData = await getResp.json();
      const fileObj = gistData?.files?.[GIST_SYNC_FILENAME];
      let remoteState = null;
      if (fileObj) {
        let rawContent = fileObj.content || '';
        if (fileObj.truncated && fileObj.raw_url) {
          const rawResp = await fetch(fileObj.raw_url, { cache: 'no-store' });
          if (rawResp.ok) rawContent = await rawResp.text();
        }
        try {
          if (rawContent.trim()) remoteState = JSON.parse(rawContent);
        } catch (e) {}
      }

      if (remoteState) {
        const merged = mergeSyncStateSnapshot(remoteState);
        if (merged) {
          stampChangedWordStatuses();
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(getState())); } catch (e) {}
        }
      }

      const nextSnapshot = buildSyncStateSnapshot();
      const patchResp = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: {
            [GIST_SYNC_FILENAME]: {
              content: JSON.stringify(nextSnapshot, null, 2)
            }
          }
        })
      });
      if (!patchResp.ok) {
        throw new Error(`Gist 寫入失敗 (HTTP ${patchResp.status})`);
      }

      const syncedAt = new Date().toISOString();
      try { localStorage.setItem(GIST_LAST_SYNC_KEY, syncedAt); } catch (e) {}
      if (!silent && typeof showToast === 'function') {
        showToast('Gist 跨裝置進度同步完成');
      }
      return { ok: true, syncedAt };
    } catch (e) {
      if (!silent && typeof showToast === 'function') {
        showToast(e?.message || 'Gist 同步失敗');
      }
      return { ok: false, error: e?.message || 'Gist 同步失敗' };
    } finally {
      _isSyncingGist = false;
    }
  }

  let _decision2Unavailable = false;

  async function callDecision2(instructions, sharedContext, questions, timeoutMs = 2800) {
    if (_decision2Unavailable || window.DTConfig?.get('API_TUNING.enableDecision2', false) === false) return null;
    const key = getApiKey();
    if (!key || !Array.isArray(questions) || !questions.length) return null;
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const promptPayload = {
        instructions: String(instructions || '').trim(),
        context: String(sharedContext || '').trim(),
        questions
      };
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-decision-2:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: ac.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: JSON.stringify(promptPayload) }] }]
          })
        }
      );
      if (resp.status === 404) {
        _decision2Unavailable = true;
        return null;
      }
      if (!resp.ok) return null;
      const json = await resp.json();
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (rawText) {
        try { return JSON.parse(rawText); } catch (e) { return null; }
      }
      return json;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function scrubCoachPicksInBackground(boxId) {
    const entry = _coachPicksRegistry[boxId];
    if (!entry || entry.scrubbed || entry.doneSummary || !entry.items?.length) return;
    entry.scrubbed = true;
    const dropThreshold = window.DTConfig?.get('API_TUNING.decision2DropThreshold', 0.45) ?? 0.45;
    const minKeep = window.DTConfig?.get('API_TUNING.decision2MinKeep', 2) ?? 2;
    const timeoutMs = window.DTConfig?.get('API_TUNING.decision2TimeoutMs', 6000) ?? 6000;
    const questions = entry.items.map(it => ({
      type: 'binary',
      text: `Is "${it.expr}" (${it.zh || ''}) a complete, useful English expression or grammar pattern worth saving (NOT a broken fragment like "never gonna travel" or a pure A1 filler like "the very")?`
    }));
    const res = await callDecision2(
      'Evaluate each English learning candidate strictly. Return true only for complete, useful words, idioms, or grammar formulas. Reject broken fragments or A1 filler.',
      `Module: ${entry.sourceLabel}`,
      questions,
      timeoutMs
    );
    const answers = Array.isArray(res?.answers) ? res.answers : (Array.isArray(res?.results) ? res.results : null);
    if (!answers || answers.length !== entry.items.length) return;
    const kept = entry.items.filter((it, idx) => {
      if (it._interacted) return true;
      const a = answers[idx];
      const prob = typeof a?.probability === 'number' ? a.probability : (typeof a?.score === 'number' ? a.score : (a?.value === false ? 0 : 1));
      return prob >= dropThreshold;
    });
    if (kept.length >= minKeep && kept.length < entry.items.length && !entry.doneSummary) {
      entry.items = kept;
      const el = document.getElementById(`coach-picks-${boxId}`);
      if (el) el.innerHTML = _buildCoachPicksInnerHtml(boxId);
    }
  }

  async function scrubHighlightsWithDecision2(items, contextLabel = '精讀') {
    if (!Array.isArray(items) || items.length < 3 || !getApiKey()) return items;
    const dropThreshold = window.DTConfig?.get('API_TUNING.decision2DropThreshold', 0.45) ?? 0.45;
    const minKeep = window.DTConfig?.get('API_TUNING.decision2MinKeep', 2) ?? 2;
    const timeoutMs = window.DTConfig?.get('API_TUNING.decision2TimeoutMs', 6000) ?? 6000;
    const questions = items.map(it => ({
      type: 'binary',
      text: `Is "${it.t || it.word || ''}" (${it.zh || ''}) a complete, valid English word or phrase worth saving to SRS (NOT a broken fragment or basic A1 function word)?`
    }));
    const res = await callDecision2(
      'Filter out broken fragments or pure A1 function words from SRS highlight candidates.',
      `Module: ${contextLabel}`,
      questions,
      timeoutMs
    );
    const answers = Array.isArray(res?.answers) ? res.answers : (Array.isArray(res?.results) ? res.results : null);
    if (!answers || answers.length !== items.length) return items;
    const kept = items.filter((it, idx) => {
      const a = answers[idx];
      const prob = typeof a?.probability === 'number' ? a.probability : (typeof a?.score === 'number' ? a.score : (a?.value === false ? 0 : 1));
      return prob >= dropThreshold;
    });
    return kept.length >= minKeep ? kept : items;
  }

  async function transcribeAudioWithGemini(base64Audio, mimeType = 'audio/mp4') {
    const key = getApiKey();
    if (!key) throw new Error('NO_API_KEY');
    if (!base64Audio) throw new Error('NO_AUDIO');
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-transcribe-1:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { inline_data: { mime_type: mimeType, data: base64Audio } },
              { text: 'Transcribe the spoken English verbatim. Preserve omitted endings (-ed, -s), omitted prepositions, or grammatical slips exactly as pronounced; do NOT auto-correct or hallucinate missing words. Output plain text only.' }
            ]
          }]
        })
      }
    );
    if (!resp.ok) {
      let detail = `HTTP ${resp.status}`;
      try { const err = await resp.json(); detail = err.error?.message || detail; } catch (e) {}
      throw new Error(detail);
    }
    const json = await resp.json();
    const parts = json?.candidates?.[0]?.content?.parts;
    return Array.isArray(parts)
      ? parts.map(p => (p && typeof p.text === 'string' ? p.text : '')).join('').trim()
      : '';
  }

  async function classifyGrammarNodesWithDecision2(articleText) {
    const text = String(articleText || '').trim().slice(0, 2400);
    if (!text || !getApiKey()) return [];
    const questions = GRAMMAR_MASTER_NODES.map(n => ({
      type: 'binary',
      text: `Does the passage clearly demonstrate [${n.id}] ${n.title} (${n.formula})?`
    }));
    const res = await callDecision2(
      'Identify which grammar structures clearly appear in the English passage.',
      text,
      questions,
      3200
    );
    const answers = Array.isArray(res?.answers) ? res.answers : (Array.isArray(res?.results) ? res.results : null);
    if (!answers) return [];
    const hits = [];
    GRAMMAR_MASTER_NODES.forEach((n, idx) => {
      const a = answers[idx];
      const prob = typeof a?.probability === 'number' ? a.probability : (typeof a?.score === 'number' ? a.score : (a?.value === true ? 1 : 0));
      if (prob >= 0.65) hits.push({ id: n.id, prob });
    });
    hits.sort((a, b) => b.prob - a.prob);
    return hits.slice(0, 4).map(h => h.id);
  }

  function renderFallbackBadge(data) {
    if (!data || data._isFallbackModel !== true) return '';
    const modelLabel = escapeHtml(data._usedModel || '備援模型');
    return `<span class="px-2 py-0.5 rounded-full text-[10.5px] font-medium whitespace-nowrap" style="background:rgba(251,191,36,0.12);color:var(--warning);border:1px solid rgba(251,191,36,0.28);">⚡ 備援模型 (${modelLabel})</span>`;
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
    COACH_FEEDBACK_SYSTEM_PROMPT,
    GLOBAL_COACH_SYSTEM_PROMPT,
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
    normalizeKey,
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
