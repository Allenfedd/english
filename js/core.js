/* ============================================================================
   Dual-Track English OS v6 — Global Core Engine, Storage & Gemini 4 Hydrogen API
   ============================================================================ */
window.DTCore = (() => {
  const STORAGE_KEY = 'dual_track_english_os_v6';
  const LEGACY_KEYS = ['dual_track_english_os_v5', 'dual_track_english_os_v3', 'dual_track_english_os_v2'];
  const API_KEY_STORAGE = 'dual_track_gemini_api_key';
  const MODEL_STORAGE = 'dual_track_gemini_model';
  const FONT_SCALE_STORAGE = 'dual_track_font_scale_v6';
  const SRS_INTERVALS = [1, 3, 7, 21, 90];

  const MODELS = [
    { id: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen（預設：主力）' },
    { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash（備援／批次生成）' },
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
      .replace(/[^a-z0-9\s'-]/g, '')
      .replace(/\s+/g, ' ');
  }

  function addDays(dateStr, days) {
    const d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function makeWordRecord(w, idx, batchDay = 1) {
    const today = getTodayStr();
    return {
      id: 'w_' + Date.now() + '_' + idx + '_' + normalizeKey(w.word).replace(/\s+/g, '_'),
      type: 'word',
      word: String(w.word || '').trim(),
      normKey: normalizeKey(w.word),
      pos: w.pos || 'n./v.',
      level: ['B1', 'B2', 'C1'].includes(w.level) ? w.level : 'B2',
      track: w.track === 'TOEIC' ? 'TOEIC' : 'IELTS',
      register: w.register || '通用',
      enDef: w.enDef || '',
      zhDef: w.zhDef || '',
      collocation: w.collocation || w.word,
      synonyms: w.synonyms || '',
      exampleEn: w.exampleEn || '',
      exampleZh: w.exampleZh || '',
      batchDay,
      addedDate: today,
      status: w.status || 'unreviewed',
      srsBox: typeof w.srsBox === 'number' ? w.srsBox : 0,
      nextReviewDate: today
    };
  }

  const DAILY_LIMITS = { newSaved: 12, reviewed: 25 };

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
    return '#Chinglish矯正';
  }

  function makeSentenceFixRecord(item) {
    const today = getTodayStr();
    return {
      id: 'sf_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      type: 'sentence_fix',
      subtype: item.subtype || 'speaking', // 'speaking' | 'listening' | 'reading' | 'teacher' | 'part5'
      grammarTag: item.grammarTag || inferGrammarTag(item.tip, item.original, item.natural),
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
      status: 'review',
      srsBox: 0,
      nextReviewDate: today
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
      accentStrategy: 'ai_random', // ai_random | exam_pool | global_pool | locked_single
      lockedVoiceName: '',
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
      words: window.DTData.INITIAL_TODAY_WORDS.map((w, i) => makeWordRecord(w, i, 1))
    };
  }

  let state = null;

  function loadState() {
    const today = getTodayStr();
    let parsed = null;
    try {
      const currentRaw = localStorage.getItem(STORAGE_KEY);
      const raw = currentRaw || LEGACY_KEYS.map(k => localStorage.getItem(k)).find(Boolean);
      if (raw) parsed = JSON.parse(raw);
    } catch (e) {}

    const base = buildInitialState();
    if (parsed && Array.isArray(parsed.words) && parsed.words.length > 0) {
      state = Object.assign(base, parsed);
      // Ensure backward compatibility on word items
      state.words = state.words.map(w => ({
        type: w.type || 'word',
        batchDay: w.batchDay || 1,
        ...(w.type === 'sentence_fix' && !w.grammarTag ? { grammarTag: inferGrammarTag(w.tip, w.original, w.natural) } : {}),
        ...w
      }));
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
    } else {
      state = base;
    }
    saveState();
    // Auto-delete legacy keys once v6 is saved so old versions never linger
    try { LEGACY_KEYS.forEach(k => localStorage.removeItem(k)); } catch (e) {}
    return state;
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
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
        counts[tag] = (counts[tag] || 0) + 1;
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
      exists.srsBox = 0;
      exists.nextReviewDate = getTodayStr();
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

  function addWordsWithDedup(candidates, batchDay = state.dayNumber) {
    const ex = new Set(state.words.filter(w => w.type !== 'sentence_fix').map(w => normalizeKey(w.word)));
    const added = [], duplicates = [];
    candidates.forEach((item, idx) => {
      if (!item || !item.word) return;
      const k = normalizeKey(item.word);
      if (!k || ex.has(k) || window.DTData.A1_A2_BLOCKLIST.has(k)) {
        duplicates.push(item.word);
        return;
      }
      ex.add(k);
      state.words.unshift(makeWordRecord(item, idx, batchDay));
      added.push(item.word);
    });
    if (added.length) incrementDailyCount('newSaved', added.length);
    saveState();
    renderGlobalMetrics();
    return { added, duplicates };
  }

  function markItemStatus(id, status, opts = {}) {
    const item = state.words.find(w => w.id === id);
    if (!item) return;
    const today = getTodayStr();
    const modeMap = { recognition: 0, recall: 1, output: 2, spontaneous: 3 };
    const reqMode = typeof opts.mode === 'string' && modeMap[opts.mode] !== undefined ? modeMap[opts.mode] : 0;

    if (status === 'unarchived') {
      item.status = 'unreviewed';
      item.srsBox = 0;
      item.nextReviewDate = today;
    } else if (status === 'archived') {
      item.status = 'archived';
      item.srsBox = 4;
      item.modeLevel = Math.max(item.modeLevel || 0, 2);
      item.nextReviewDate = addDays(today, 90);
    } else if (status === 'learned') {
      item.modeLevel = Math.max(item.modeLevel || 0, reqMode);
      if (item.type === 'sentence_fix') {
        const fixIntervals = [1, 3, 7, 30];
        const maxBox = item.modeLevel >= 2 ? 3 : 2;
        item.srsBox = Math.min(maxBox, (item.srsBox || 0) + 1);
        item.status = (item.srsBox >= 3 && item.modeLevel >= 2) ? 'archived' : 'learned';
        item.nextReviewDate = addDays(today, fixIntervals[item.srsBox]);
      } else {
        // Only output/spontaneous (modeLevel >= 2) can unlock Box 3 (21d) & Box 4 (90d)
        const maxBox = item.modeLevel >= 2 ? 4 : 2;
        item.srsBox = Math.min(maxBox, Math.max(1, (item.srsBox || 0) + 1));
        item.status = 'learned';
        item.nextReviewDate = addDays(today, SRS_INTERVALS[item.srsBox]);
      }
      if (!Array.isArray(item.reviews)) item.reviews = [];
      item.reviews.push({ date: today, mode: opts.mode || 'recognition', ok: true, latencyMs: opts.latencyMs || null });
      if (item.reviews.length > 10) item.reviews = item.reviews.slice(-10);
      incrementDailyCount('reviewed', 1);
    } else {
      item.status = 'review';
      item.srsBox = Math.min(1, item.srsBox || 0);
      item.lapses = (item.lapses || 0) + 1;
      item.modeLevel = Math.max(0, (item.modeLevel || 0) - 1);
      if (item.lapses >= 3) item.isLeech = true;
      item.nextReviewDate = addDays(today, 1);
      if (!Array.isArray(item.reviews)) item.reviews = [];
      item.reviews.push({ date: today, mode: opts.mode || 'recognition', ok: false, latencyMs: opts.latencyMs || null });
      if (item.reviews.length > 10) item.reviews = item.reviews.slice(-10);
      incrementDailyCount('reviewed', 1);
    }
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
    const day7Eligible = state.words.filter(w => w.type !== 'sentence_fix' && (w.srsBox || 0) >= 2);
    const day7Passed = day7Eligible.filter(w => (w.modeLevel || 0) >= 2);
    const day7OutputPct = day7Eligible.length ? Math.round((day7Passed.length / day7Eligible.length) * 100) : null;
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

  function getDueCounts() {
    const today = getTodayStr();
    const dueFixes = state.words.filter(w => w.type === 'sentence_fix' && (w.status === 'review' || (w.status === 'learned' && w.nextReviewDate <= today)));
    const dueWords = state.words.filter(w => w.type !== 'sentence_fix' && (w.status === 'review' || (w.status === 'learned' && w.nextReviewDate <= today)));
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
    const saved = safeStorageGet(MODEL_STORAGE);
    return MODELS.some(m => m.id === saved) ? saved : 'gemini-4-hydrogen';
  }
  function saveSelectedModel(modelId) {
    if (MODELS.some(m => m.id === modelId)) safeStorageSet(MODEL_STORAGE, modelId);
  }

  function getAccentPromptInstruction() {
    const strat = state.accentStrategy || 'ai_random';
    if (strat === 'exam_pool') {
      return 'Accent strategy: Exam Pool ONLY. Assign each speaker an accent strictly from ["en-US", "en-GB", "en-AU", "en-CA"] with matching accent_label (e.g. "🇬🇧 英國", "🇺🇸 美國", "🇦🇺 澳洲", "🇨🇦 加拿大") and authentic local phrasing.';
    }
    if (strat === 'global_pool') {
      return 'Accent strategy: Global Workplace Pool. Assign each speaker an accent from ["en-US", "en-GB", "en-AU", "en-CA", "en-IN", "en-IE", "en-ZA"] with matching accent_label and authentic local phrasing.';
    }
    if (strat === 'locked_single') {
      return 'Accent strategy: Single Accent. Assign speakers "en-US" with accent_label "🇺🇸 美國" and natural American phrasing.';
    }
    return 'Accent strategy: AI Contextual Choice. Pick realistic international accents from ["en-US", "en-GB", "en-AU", "en-CA", "en-IE", "en-IN"] matching the scenario, with matching accent_label (e.g. "🇬🇧 英國") and authentic local expressions.';
  }

  const GLOBAL_COACH_SYSTEM_PROMPT = `You are an elite bilingual English coach for Taiwanese learners (CEFR B1-C1). Follow these 4 non-negotiable rules in ALL content generation and learner feedback:
1. TOP-LEVEL REGISTER & TONE (頂層語境定調):
   - Every generated dialogue, article, or practice pack MUST include a concise top-level register & tone positioning (e.g. "💼 半正式研討會 ｜ 英國大學學術討論語氣", "☕ 茶水間吐槽 · B2 ｜ 同事間隨性非正式口語") so learners immediately calibrate word choice.
   - Show this positioning once at the top under the main title; NEVER repeat it inside individual turn/segment cards.
2. ANTI-LITERAL THINKING (防直譯思考):
   - Before writing teaching notes or grading learner output, silently anticipate the stiff "Chinglish" a Taiwanese learner would literally translate from Chinese (e.g. translating "把超大簡報甩給我" as "gave me a very big presentation").
   - Highlight authentic native idioms/collocations (e.g. "dump [work] on me") AND always contrast them with a plain/everyday/textbook equivalent so learners understand register levels.
3. DUAL-TRACK DEEP EXPLANATION (雙軌深度解析結構):
   - Never give thin literal translations or rigid exam-only notes. Always pair (a) colloquial/regional/register nuance with (b) practical reusable sentence patterns/extensions.
4. NATURAL TAIWANESE MANDARIN (自然台灣口語中譯):
   - All Traditional Chinese translations and explanations MUST sound like natural everyday Taiwanese spoken Mandarin. Strictly avoid stiff translationese (e.g. translate "mate" as 「老兄」「兄弟」 or omit naturally, NEVER 「夥伴」).
5. STRICT ACCENT & LEXICAL ISOLATION (地區用字隔離):
   - Strictly isolate each speaker's regional vocabulary and spelling by their assigned accent: US speakers MUST NEVER use UK/AU slang (such as reckon, knackered, mate, bloke, cheers); UK/AU speakers should prioritize authentic local phrasing and British/Australian spelling.
6. CONCISE UI LENGTH CAP (字數上限防呆):
   - Keep every single-line explanation, nuance note, acting cue, or diagnostic feedback (e.g., nuance_zh, acting_cue_zh, rule_diagnosis_zh, anti_literal_register_zh) crisp and under 40 Traditional Chinese characters so Dark Mode UI cards stay clean and scannable.`;

  function buildCoachSystemInstruction(extra = '') {
    const base = GLOBAL_COACH_SYSTEM_PROMPT;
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
    const word = String(item.word || item.phrase || '').trim();
    if (!word) return null;
    const lemma = String(item.lemma || lemmatizeWord(word) || word.toLowerCase()).trim();
    return {
      ...item,
      word,
      lemma,
      pos: String(item.pos || '').trim(),
      level: String(item.level || 'B2').trim(),
      zh_def: String(item.zh_def || item.zhDef || item.meaning_zh || '').trim(),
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
    const item = {
      id: 'gv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      tag: inferGrammarVaultTag(raw.tag || raw.grammar_tag, `${raw.formula || ''} ${raw.original_sentence || ''}`),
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
      createdAt: today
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
    if (!raw || typeof raw !== 'object') return { added: false };
    const word = String(raw.word || raw.phrase || '').trim();
    const nk = normalizeKey(word);
    if (!nk) return { added: false };
    const list = getIdiomVault();
    if (list.some(x => normalizeKey(x.word || x.phrase) === nk)) {
      return { added: false, duplicate: true };
    }
    const today = getTodayStr();
    const item = {
      id: 'iv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      word,
      lemma: String(raw.lemma || lemmatizeWord(word) || word.toLowerCase()).trim(),
      pos: String(raw.pos || 'phr.').trim(),
      level: String(raw.level || 'B2').trim(),
      tag: inferIdiomVaultTag(raw.tag, `${word} ${raw.zh_def || ''}`, raw.pos || ''),
      zh_def: String(raw.zh_def || raw.zhDef || raw.meaning_zh || raw.nuance_zh || '').trim(),
      register_contrast: String(raw.register_contrast || raw.casual_alt || raw.plain_alt || '').trim(),
      collocation_chunk: String(raw.collocation_chunk || raw.collocation || '').trim(),
      anti_literal_tip_zh: String(raw.anti_literal_tip_zh || '').trim(),
      portable_examples: Array.isArray(raw.portable_examples) ? raw.portable_examples : [],
      source: String(raw.source || '精讀').trim(),
      srsBox: 0,
      nextReview: addDays(today, 1),
      createdAt: today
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

  function shadowCheckSentence(btnEl, targetEn) {
    const target = String(targetEn || '').trim();
    if (!target || !window.DTVoice?.startMic) {
      showToast('瀏覽器不支援語音辨識');
      return;
    }
    if (btnEl) {
      btnEl.textContent = '🔴 聆聽...';
      btnEl.style.color = 'var(--error)';
    }
    window.DTVoice.startMic({
      onStart: () => {
        if (btnEl) btnEl.textContent = '🔴 請跟讀...';
      },
      onResult: (transcript) => {
        const score = calcKeywordOverlap(transcript, target);
        if (score >= 0.5) {
          incrementSpoken(1);
          if (btnEl) {
            btnEl.textContent = '✓ 跟讀通過';
            btnEl.style.background = 'var(--success-bg)';
            btnEl.style.color = 'var(--success)';
          }
          showToast(`🎙️ 跟讀通過（關鍵字吻合 ${Math.round(score * 100)}%，開口 +1）`);
        } else {
          if (btnEl) {
            btnEl.textContent = '🎙️ 再試一次';
            btnEl.style.color = 'var(--warning)';
          }
          showToast(`辨識到：「${String(transcript).slice(0, 36)}」可再對照朗讀試一次`);
        }
      },
      onEnd: () => {
        if (btnEl && btnEl.textContent.includes('聆聽') || btnEl?.textContent?.includes('請跟讀')) {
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
    const desiredLevel = opts.thinkingLevel || 'medium';
    const timeoutMs = typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0 ? opts.timeoutMs : 0;
    const deadline = timeoutMs ? Date.now() + timeoutMs : 0;

    const runRequest = async (targetModel, withSearch, reqTimeoutMs) => {
      const generationConfig = withSearch ? {} : { responseMimeType: 'application/json' };
      if (typeof opts.maxOutputTokens === 'number' && opts.maxOutputTokens > 0) {
        generationConfig.maxOutputTokens = opts.maxOutputTokens;
      }
      if (typeof opts.thinkingBudget === 'number') {
        generationConfig.thinkingConfig = { thinkingBudget: opts.thinkingBudget };
      } else if (targetModel === 'gemini-4-hydrogen' || targetModel === 'gemini-3.8-flash') {
        generationConfig.thinkingConfig = { thinkingLevel: desiredLevel };
      } else if (targetModel === 'gemini-3.5-flash-lite') {
        generationConfig.thinkingConfig = { thinkingLevel: desiredLevel === 'low' ? 'minimal' : 'low' };
      }

      const body = {
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig
      };
      if (withSearch) {
        body.tools = [{ google_search: {} }];
      }
      const sysInstr = opts.skipGlobalCoach
        ? opts.systemInstruction
        : buildCoachSystemInstruction(opts.systemInstruction || '');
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
      const rawText = (cand?.content?.parts?.map(p => p.text || '').join('') || '').trim();
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/, '').trim();
      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch (e) {
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (!match) throw e;
        const candidate = match[0]
          .replace(/,\s*([}\]])/g, '$1')
          .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]+/g, ' ');
        try {
          parsed = JSON.parse(candidate);
        } catch (e2) {
          // Repair unescaped newlines inside string values
          const noRawNewlines = candidate.replace(/"(?:\\.|[^"\\])*"/g, m => m.replace(/\r?\n/g, '\\n'));
          parsed = JSON.parse(noRawNewlines);
        }
      }

      if (withSearch && parsed && typeof parsed === 'object') {
        const chunks = cand?.groundingMetadata?.groundingChunks || [];
        const sources = chunks
          .filter(c => c.web && c.web.uri)
          .slice(0, 2)
          .map(c => ({ title: c.web.title || '相關新聞報導', uri: c.web.uri }));
        if (sources.length) parsed._groundingSources = sources;
      }
      return parsed;
    };

    const runWithFallback = async (withSearch) => {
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
          const result = await runRequest(targetModel, withSearch, rem);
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
      try {
        return await runWithFallback(true);
      } catch (e) {
        if (e?.aborted) throw e;
        // Fallback smoothly without search grounding if quota/tool fails
        return await runWithFallback(false);
      }
    }
    return await runWithFallback(false);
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

    const learnedAll = s.words.filter(w => w.status === 'learned' || w.status === 'archived').length;
    const totalVocab = Math.min(8000, s.baseVocab + learnedAll);
    const avgWpm = getAverageWPM();

    if (elAct) {
      if ((s.todaySpokenCount || 0) > 0) {
        elAct.innerHTML = `今日開口 <strong class="tabular-nums font-bold" style="color:var(--sage);">${s.todaySpokenCount}</strong> 句`;
      } else if (avgWpm > 0) {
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
    let legacyBytes = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        const v = localStorage.getItem(k) || '';
        const bytes = (k.length + v.length) * 2; // UTF-16 approx
        totalBytes += bytes;
        if (LEGACY_KEYS.includes(k)) legacyBytes += bytes;
      }
    } catch (e) {}
    const lookupCount = Object.keys(s.lookupCache || {}).length;
    const archivedWords = s.words.filter(w => w.type !== 'sentence_fix' && w.status === 'archived').length;
    const archivedFixes = s.words.filter(w => w.type === 'sentence_fix' && w.status === 'archived').length;
    return {
      totalKB: Math.round((totalBytes / 1024) * 10) / 10,
      legacyKB: Math.round((legacyBytes / 1024) * 10) / 10,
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
    let clearedLegacy = 0;
    LEGACY_KEYS.forEach(k => {
      if (localStorage.getItem(k) !== null) {
        localStorage.removeItem(k);
        clearedLegacy++;
      }
    });
    saveState();
    return { clearedLookup, clearedLegacy };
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
    const entry = {
      id: existing?.id || (kind + '_' + Date.now()),
      savedAt: getTodayStr(),
      title: titleKey || defaultTitle,
      track: kind === 'drama'
        ? (data.mode === 'sitcom' ? `EP ${data._epNum || 1}` : (data._scene || '單集快刷'))
        : (data.track || 'IELTS'),
      level: data._level || data.level || 'B2',
      pinned: Boolean(existing?.pinned),
      hasAudio: Boolean(existing?.hasAudio || data._hasGeminiAudio),
      data: JSON.parse(JSON.stringify(data))
    };

    const allWithNew = [entry, ...rest];
    const pinned = allWithNew.filter(x => x.pinned);
    const unpinned = allWithNew.filter(x => !x.pinned);
    s.recentHistory[kind] = [...pinned, ...unpinned];
    saveState();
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
    const next = list.filter(x => x.id !== id);
    if (next.length === list.length) return false;
    s.recentHistory[kind] = next;
    saveState();
    return true;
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
    const recentTitles = getRecentHistory(kind).slice(0, 5).map(x => x.title).filter(Boolean);
    const vocabPool = (s.words || []).filter(w => w.type !== 'sentence_fix');
    const priorityWords = vocabPool.filter(w => w.status === 'review' || w.register === '高頻搭配');
    const sourceWords = priorityWords.length >= 2 ? priorityWords : vocabPool.filter(w => w.status === 'unreviewed');
    const pickedWords = pickRandom(sourceWords, Math.min(3, sourceWords.length)).map(w => w.word);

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
      'ANTI-CLICHÉ & REALISM RULE: Include concrete details, realistic numbers/names, or a genuine dilemma/viewpoint tension. Avoid generic textbook summaries like "in conclusion, balance is important".'
    ];
    if (recentTitles.length) {
      lines.push(`DO NOT repeat or overlap with these recently practiced titles: ${recentTitles.map(t => `"${t}"`).join(', ')}.`);
    }
    if (pickedWords.length) {
      lines.push(`Naturally weave 2-3 of these learner review words/phrases into the text if they fit smoothly: ${pickedWords.join(', ')}.`);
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

  return {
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
    GLOBAL_COACH_SYSTEM_PROMPT,
    buildCoachSystemInstruction,
    lemmatizeWord,
    getWordCacheItem,
    setWordCacheItem,
    cacheVocabGlossary,
    renderVocabCard,
    renderGrammarPatternCard,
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
    icon,
    mapApiError,
    renderApiErrorBanner,
    getWaitingStageText,
    getFontScale,
    setFontScale,
    showToast,
    renderGlobalMetrics,
    pickRandom,
    escapeHtml,
    escapeAttr,
    escapeRegex,
    calcKeywordOverlap,
    getStorageStats,
    cleanupLegacyAndCache,
    pruneArchivedWords,
    pruneArchivedFixes
  };
})();
