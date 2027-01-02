/* ============================================================================
   Core Sub-Module: Recent History (4-Module IDB), Weekend State & Personalization
   Registers on window.__DTCoreModules.historyWeekend
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};

window.__DTCoreModules.historyWeekend = function createCoreHistoryWeekend(deps) {
  const {
    getState,
    saveState,
    getTodayStr,
    addDays,
    normalizeWordStatus,
    pickRandom,
    storageAdapter,
    getGenHistory
  } = deps;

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
    return [...list.filter(x => x.pinned), ...list.filter(x => !x.pinned)];
  }

  /**
   * Stores ALL 4 heavy history kinds (reading, listening, drama, speaking) into IDB blobs
   * with lightweight metadata in localStorage, while keeping storageAdapter memory cache warm.
   */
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
    const idbKey = `hist_${kind}_${recId}`;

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
      ...(data._isExtension ? { _isExtension: true } : {}),
      ...(data._isCustom ? { _isCustom: true } : {}),
      ...(data._customTopic ? { _customTopic: String(data._customTopic).trim() } : {}),
      ...(data._sourceTitle ? { _sourceTitle: String(data._sourceTitle).trim() } : {}),
      ...(data._sourceLabel ? { _sourceLabel: String(data._sourceLabel).trim() } : {}),
      idbKey
    };

    const allWithNew = [entry, ...rest];
    s.recentHistory[kind] = [...allWithNew.filter(x => x.pinned), ...allWithNew.filter(x => !x.pinned)];
    // Write blob first so synchronous _blobMemCache is populated immediately before saveState()
    storageAdapter.setBlob(idbKey, clonedData);
    saveState();
    return recId;
  }

  function togglePinRecentHistory(kind, id) {
    const s = getState();
    const list = s.recentHistory?.[kind] || [];
    const target = list.find(x => x.id === id);
    if (!target) return false;
    target.pinned = !target.pinned;
    s.recentHistory[kind] = [...list.filter(x => x.pinned), ...list.filter(x => !x.pinned)];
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
    const rec = getRecentHistory(kind).find(x => x.id === id);
    if (!rec) return null;
    const today = getTodayStr();
    if (rec.lastOpenedAt !== today) {
      rec.lastOpenedAt = today;
      saveState();
    }
    if (rec.data) return rec.data;
    if (rec.idbKey) return await storageAdapter.getBlob(rec.idbKey);
    return null;
  }

  function loadRecentHistoryDataSync(kind, id) {
    const rec = getRecentHistory(kind).find(x => x.id === id);
    if (!rec) return null;
    if (rec.data) return rec.data;
    if (rec.idbKey && storageAdapter.getBlobSync) return storageAdapter.getBlobSync(rec.idbKey);
    return null;
  }

  async function saveIdbHistoryPatch(kind, id, updatedData) {
    const rec = getRecentHistory(kind).find(x => x.id === id);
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

  function markRecentAudioCached(kind, title) {
    if (!title || !['listening', 'drama'].includes(kind)) return;
    const s = getState();
    const key = String(title).trim();
    const target = (s.recentHistory?.[kind] || []).find(x => String(x.title || x.data?.title || x.data?.episode_title || '').trim() === key);
    if (target && !target.hasAudio) {
      target.hasAudio = true;
      saveState();
    }
  }

  /**
   * Shared History Controller factory to eliminate duplicated history list pagination,
   * pinning, deletion, and item-switching logic across Reading, Listening, and Drama.
   */
  function createHistoryController({ kind, pageSize = 8, onOpen, onAfterMutate }) {
    let page = 1;
    let filterMode = 'all';
    return {
      getPage: () => page,
      setPage: (p) => { page = Math.max(1, Number(p) || 1); },
      getFilter: () => filterMode,
      setFilter: (f) => { filterMode = f || 'all'; page = 1; },
      getFilteredList: () => {
        const all = getRecentHistory(kind);
        if (filterMode === 'pinned') return all.filter(x => x.pinned);
        if (filterMode === 'long') return all.filter(x => x._examLong);
        return all;
      },
      getPageSlice() {
        const items = this.getFilteredList();
        const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
        if (page > totalPages) page = totalPages;
        return {
          items: items.slice((page - 1) * pageSize, page * pageSize),
          total: items.length,
          page,
          totalPages
        };
      },
      async open(id) {
        const rec = getRecentHistory(kind).find(x => x.id === id) || null;
        const data = await loadRecentHistoryData(kind, id);
        if (data && typeof onOpen === 'function') return onOpen(data, id, rec);
        return null;
      },
      togglePin(id) {
        const res = togglePinRecentHistory(kind, id);
        if (typeof onAfterMutate === 'function') onAfterMutate('pin', id);
        return res;
      },
      remove(id) {
        const res = deleteRecentHistory(kind, id);
        if (typeof onAfterMutate === 'function') onAfterMutate('delete', id);
        return res;
      }
    };
  }

  /* ---- Weekend / Deep Mode State ---- */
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
    const def = { weekId: curWeek, startedAt: null, steps: { review: false, longListening: false, longReading: false, writing: false, backup: false }, completedMinutes: null };
    const s = getState();
    const raw = (s && s.weekendState && typeof s.weekendState === 'object') ? s.weekendState : null;
    if (!raw || raw.weekId !== curWeek) {
      if (s) { s.weekendState = def; saveState(); }
      return def;
    }
    return { ...def, ...raw, steps: { ...def.steps, ...(raw.steps || {}) } };
  }

  function saveWeekendState(wk) {
    const s = getState();
    if (!s) return;
    s.weekendState = wk;
    saveState();
  }

  function touchWeekendStart() {
    const wk = getWeekendState();
    if (!wk.startedAt) { wk.startedAt = Date.now(); saveWeekendState(wk); }
    return wk;
  }

  function _refreshWeekendViews() {
    if (typeof window !== 'undefined' && window.DTWeekend?.renderIfOpen) window.DTWeekend.renderIfOpen();
    if (typeof window !== 'undefined' && window.DTSpeaking?.render && getState().activeTab === 'today') window.DTSpeaking.render();
  }

  function markWeekendStep(stepKey, done = true) {
    const wk = getWeekendState();
    if (!wk.startedAt && done) wk.startedAt = Date.now();
    if (stepKey in wk.steps) wk.steps[stepKey] = Boolean(done);
    if (Object.values(wk.steps).every(Boolean) && wk.startedAt && !wk.completedMinutes) {
      wk.completedMinutes = Math.max(1, Math.round((Date.now() - wk.startedAt) / 60000));
    }
    saveWeekendState(wk);
    _refreshWeekendViews();
    return wk;
  }

  function resetWeekendState() {
    const wk = { weekId: getIsoWeekId(), startedAt: null, steps: { review: false, longListening: false, longReading: false, writing: false, backup: false }, completedMinutes: null };
    saveWeekendState(wk);
    _refreshWeekendViews();
    return wk;
  }

  function getWeeklyReportStats() {
    const s = getState();
    const cutoff = addDays(getTodayStr(), -6);
    const inWeek = (dateStr) => Boolean(dateStr && dateStr >= cutoff);
    const readings = (s.recentHistory?.reading || []).filter(r => inWeek(r.savedAt));
    const listenings = (s.recentHistory?.listening || []).filter(r => inWeek(r.savedAt));
    const dramas = (s.recentHistory?.drama || []).filter(r => inWeek(r.savedAt));
    const rawWpm = (s.wpmHistory || []).map(x => {
      if (typeof x === 'number' && Number.isFinite(x) && x > 0) return x;
      if (x && typeof x === 'object' && (!x.date || inWeek(x.date)) && Number(x.wpm) > 0) return Number(x.wpm);
      return 0;
    }).filter(v => v > 0);
    const wpmSample = rawWpm.slice(-10);
    const wk = getWeekendState();
    return {
      readingCount: readings.filter(r => !r._examLong).length,
      listenDramaCount: listenings.filter(r => !r._examLong).length + dramas.length,
      longCount: readings.filter(r => r._examLong).length + listenings.filter(r => r._examLong).length,
      newWords: (s.words || []).filter(w => inWeek(w.addedDate)).length,
      avgWpm: wpmSample.length ? Math.round(wpmSample.reduce((a, b) => a + b, 0) / wpmSample.length) : null,
      focusMins: wk.completedMinutes || (wk.startedAt ? Math.max(1, Math.round((Date.now() - wk.startedAt) / 60000)) : null)
    };
  }

  function shouldRemindBackup() {
    const s = getState();
    const today = getTodayStr();
    if (s.backupReminderDismissedAt === today) return false;
    const histCount = ['listening', 'reading', 'drama', 'speaking'].reduce((sum, k) => sum + (s.recentHistory?.[k]?.length || 0), 0);
    if (histCount < 3 && (s.words || []).length < 15) return false;
    if (!s.lastBackupAt) return true;
    return (new Date(today + 'T12:00:00').getTime() - new Date(s.lastBackupAt + 'T12:00:00').getTime()) >= 7 * 86400000;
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
    const minCount = Math.min(...candidates.map(c => counts.get(c) || 0));
    const leastUsed = candidates.filter(c => (counts.get(c) || 0) === minCount);
    return leastUsed[Math.floor(Math.random() * leastUsed.length)];
  }

  function buildPersonalizationBlock(kind, topicPref = 'auto', customKeyword = '', useNews = false) {
    const s = getState();
    const recentTitles = getRecentHistory(kind).slice(0, 5).map(x => x.title).filter(Boolean);
    const vocabPool = (s.words || []).filter(w => w.type !== 'sentence_fix' && normalizeWordStatus(w.status) !== 'mastered');
    const reviewWords = vocabPool.filter(w => w.status === 'review');
    const unreviewedWords = vocabPool.filter(w => w.status !== 'review');
    const pickedReview = pickRandom(reviewWords, Math.min(3, reviewWords.length));
    const pickedUnreviewed = pickedReview.length < 3 ? pickRandom(unreviewedWords, Math.min(3 - pickedReview.length, unreviewedWords.length)) : [];
    const pickedWords = [...pickedReview, ...pickedUnreviewed].map(w => w.word).filter(Boolean);

    let weakGrammarTag = '';
    if (s.grammarStats && typeof s.grammarStats === 'object') {
      const candidates = Object.entries(s.grammarStats)
        .map(([tag, rec]) => {
          const total = Number(rec?.correct || 0) + Number(rec?.wrong || 0);
          return { tag, wrong: Number(rec?.wrong || 0), total, errorRate: total > 0 ? Number(rec?.wrong || 0) / total : 0 };
        })
        .filter(x => x.total >= 3 && x.wrong >= 1 && x.errorRate >= 0.3)
        .sort((a, b) => (b.errorRate - a.errorRate) || (b.wrong - a.wrong));
      if (candidates.length) weakGrammarTag = candidates[0].tag;
    }

    const kw = String(customKeyword || '').trim();
    const topicAngle = useNews
      ? (kw ? `Search recent real-world news (last 7-14 days) about "${kw}" and base the content on a real, concrete recent event or trend.` : 'Search recent real-world international news (last 7-14 days, tech, economy, lifestyle, or culture) and base the content on a real, concrete recent event or trend.')
      : (kw ? `Focus specifically on this topic/keyword: "${kw}".` : `Fresh angle inspiration (avoid clichés): ${pickRandom(TOPIC_POOLS[topicPref] || Object.values(TOPIC_POOLS).flat(), 1)[0]}.`);

    const lines = [
      topicAngle,
      'ANTI-CLICHÉ & REALISM RULE: Include concrete details, realistic numbers, places, or verifiable details, or a genuine dilemma/viewpoint tension. Avoid generic textbook summaries like "in conclusion, balance is important".'
    ];
    if (recentTitles.length) lines.push(`DO NOT repeat or overlap with these recently practiced titles: ${recentTitles.map(t => `"${t}"`).join(', ')}.`);
    try {
      const hist = getGenHistory(kind).slice(0, 5);
      const idiomSet = new Set();
      for (const h of hist) (h.idioms || []).forEach(id => { if (id) idiomSet.add(id); });
      if (idiomSet.size) lines.push(`DO NOT reuse these recently practiced idioms/phrases: ${Array.from(idiomSet).slice(0, 8).join(', ')}.`);
    } catch (e) {}
    if (pickedWords.length) lines.push(`RECYCLE PRIORITY (naturally weave 1-3 of these learner words into the content if natural, do NOT force): ${pickedWords.join(', ')}.`);
    if (weakGrammarTag) lines.push(`GRAMMAR TARGET: Naturally demonstrate the learner's weak grammar area (${weakGrammarTag}) in at least 1 clear sentence.`);
    return lines.join('\n');
  }

  return {
    getRecentHistory,
    pushRecentHistory,
    togglePinRecentHistory,
    deleteRecentHistory,
    loadRecentHistoryData,
    loadRecentHistoryDataSync,
    saveIdbHistoryPatch,
    markRecentAudioCached,
    createHistoryController,
    getIsoWeekId,
    getWeekendState,
    saveWeekendState,
    touchWeekendStart,
    markWeekendStep,
    resetWeekendState,
    getWeeklyReportStats,
    shouldRemindBackup,
    dismissBackupReminder,
    hasTodayHistory,
    pickBalancedTrack,
    buildPersonalizationBlock
  };
};
