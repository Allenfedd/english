/* ============================================================================
   Exam Strategy Layer Engine (v6.2)
   20 Strategy Cards × Timed Drills × Trap Attribution × Official Mock Log
   Single localStorage key: dt_exam_strategy_v1 (all I/O wrapped in try/catch)
   ============================================================================ */
(function () {
  const STORE_KEY = 'dt_exam_strategy_v1';
  const CARDS_URL = './data/strategy_cards.json';
  const SPECS_URL = './data/exam_specs.json';

  const TRAP_LABELS_ZH = {
    paraphrase: '同義替換',
    verbatim_lure: '照抄原文誘答',
    similar_sound: '相似音陷阱',
    self_correction: '自我修正／改口',
    not_given_overreach: '常識腦補 (NG誤判)',
    extreme_word: '極端限定詞 (all/only)',
    partial_match: '只對一半 (片面符合)',
    wrong_speaker: '張冠李戴 (錯說話者)',
    wrong_time: '時間／順序／時態錯置',
    opposite: '語意相反／漏看否定',
    word_limit: '超字數／單複數／拼字',
    grammar_fit: '詞性或文法不合',
    time_pressure: '超時壓力亂猜'
  };

  const TOEIC_ORDER = [
    'T-P7-01', 'T-P5-01', 'T-P34-01', 'T-P7-04', 'T-P2-01', 'T-P6-01',
    'T-P7-02', 'T-P7-03', 'T-P34-02', 'T-P34-03', 'T-P5-02', 'T-P2-02'
  ];
  const IELTS_ORDER = [
    'I-R-01', 'I-L-01', 'I-R-02', 'I-W-01', 'I-R-03', 'I-L-02', 'I-R-04', 'I-S-01'
  ];

  let _cardsData = null;
  let _specsData = null;
  let _loadPromise = null;

  // UI transient state
  let _activeTab = 'card';
  let _viewingCardId = null;
  let _revealedExamples = new Set();
  let _treeOpen = false;
  let _expandedTrap = null;

  function todayStr() {
    if (window.DTCore?.getTodayStr) return window.DTCore.getTodayStr();
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function addDays(baseStr, delta) {
    if (window.DTCore?.addDays) return window.DTCore.addDays(baseStr, delta);
    const ms = Date.parse(String(baseStr).slice(0, 10) + 'T12:00:00Z');
    const d = new Date((Number.isFinite(ms) ? ms : Date.now()) + delta * 86400000);
    return d.toISOString().slice(0, 10);
  }

  function daysBetween(olderStr, newerStr) {
    if (!olderStr || !newerStr) return 999;
    const a = Date.parse(String(olderStr).slice(0, 10) + 'T12:00:00Z');
    const b = Date.parse(String(newerStr).slice(0, 10) + 'T12:00:00Z');
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
    return Math.floor((b - a) / 86400000);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function defaultStore() {
    return {
      schemaVersion: 1,
      prefs: {
        targetExam: 'both', // 'both' | 'TOEIC' | 'IELTS'
        challengeDay: 0,    // 0 = Sunday .. 6 = Saturday
        pinnedCardId: null
      },
      progress: {},
      drillLog: [],
      mockLog: []
    };
  }

  function sanitizeStore(raw) {
    const base = defaultStore();
    if (!raw || typeof raw !== 'object') return base;
    if (raw.prefs && typeof raw.prefs === 'object') {
      if (['both', 'TOEIC', 'IELTS'].includes(raw.prefs.targetExam)) base.prefs.targetExam = raw.prefs.targetExam;
      const cd = Number(raw.prefs.challengeDay);
      if (Number.isInteger(cd) && cd >= 0 && cd <= 6) base.prefs.challengeDay = cd;
      if (typeof raw.prefs.pinnedCardId === 'string' && raw.prefs.pinnedCardId.trim()) {
        base.prefs.pinnedCardId = raw.prefs.pinnedCardId.trim();
      }
    }
    if (raw.progress && typeof raw.progress === 'object' && !Array.isArray(raw.progress)) {
      base.progress = raw.progress;
    }
    if (Array.isArray(raw.drillLog)) {
      base.drillLog = raw.drillLog.filter(x => x && typeof x === 'object').slice(0, 60);
    }
    if (Array.isArray(raw.mockLog)) {
      base.mockLog = raw.mockLog.filter(x => x && typeof x === 'object').slice(0, 48);
    }
    return base;
  }

  function getStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultStore();
      return sanitizeStore(JSON.parse(raw));
    } catch (e) {
      return defaultStore();
    }
  }

  function saveStore(store) {
    try {
      const clean = sanitizeStore(store);
      localStorage.setItem(STORE_KEY, JSON.stringify(clean));
      return true;
    } catch (e) {
      return false;
    }
  }

  function resetStore() {
    try { localStorage.removeItem(STORE_KEY); } catch (e) {}
  }

  function getPrefs() {
    return getStore().prefs;
  }

  function setPrefs(partial) {
    const store = getStore();
    if (partial && typeof partial === 'object') {
      if (['both', 'TOEIC', 'IELTS'].includes(partial.targetExam)) store.prefs.targetExam = partial.targetExam;
      if (partial.challengeDay !== undefined) {
        const cd = Number(partial.challengeDay);
        if (Number.isInteger(cd) && cd >= 0 && cd <= 6) store.prefs.challengeDay = cd;
      }
      if (partial.pinnedCardId !== undefined) {
        store.prefs.pinnedCardId = partial.pinnedCardId ? String(partial.pinnedCardId).trim() : null;
      }
    }
    saveStore(store);
    return store.prefs;
  }

  function setAssetsForTest(cardsData, specsData) {
    _cardsData = cardsData || null;
    _specsData = specsData || null;
  }

  async function loadAssets() {
    if (_cardsData && _specsData) return { cards: _cardsData, specs: _specsData };
    if (_loadPromise) return _loadPromise;
    _loadPromise = (async () => {
      try {
        const [cRes, sRes] = await Promise.all([
          fetch(CARDS_URL, { cache: 'no-cache' }),
          fetch(SPECS_URL, { cache: 'no-cache' })
        ]);
        if (cRes.ok) _cardsData = await cRes.json();
        if (sRes.ok) _specsData = await sRes.json();
      } catch (e) {
        console.warn('[DTStrategy] Failed to load strategy assets:', e);
      } finally {
        _loadPromise = null;
      }
      return { cards: _cardsData, specs: _specsData };
    })();
    return _loadPromise;
  }

  function getCards() {
    return Array.isArray(_cardsData?.cards) ? _cardsData.cards : [];
  }

  function getCardById(id) {
    if (!id) return null;
    return getCards().find(c => c.id === id) || null;
  }

  function getExamSpecs() {
    return _specsData || null;
  }

  function getTrapLabel(trapType) {
    return TRAP_LABELS_ZH[trapType] || trapType || '其他陷阱';
  }

  function getOrderedIds(targetExam) {
    const tList = TOEIC_ORDER.filter(id => getCardById(id));
    const iList = IELTS_ORDER.filter(id => getCardById(id));
    const allIds = getCards().map(c => c.id);
    const extraT = allIds.filter(id => id.startsWith('T-') && !tList.includes(id));
    const extraI = allIds.filter(id => id.startsWith('I-') && !iList.includes(id));
    const fullT = [...tList, ...extraT];
    const fullI = [...iList, ...extraI];

    if (targetExam === 'TOEIC') return fullT;
    if (targetExam === 'IELTS') return fullI;

    // Alternating TOEIC / IELTS for 'both'
    const out = [];
    const maxLen = Math.max(fullT.length, fullI.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < fullT.length) out.push(fullT[i]);
      if (i < fullI.length) out.push(fullI[i]);
    }
    return out;
  }

  function computeMockSectionGap(card, mockLog) {
    if (!Array.isArray(mockLog) || !mockLog.length) return 0;
    const latest = mockLog.find(m => m && m.exam === card.exam);
    if (!latest || !latest.sections) return 0;
    if (card.exam === 'TOEIC') {
      const targetPerSec = 450; // 900 / 2
      const score = Number(card.section === 'listening' ? latest.sections.listening : latest.sections.reading);
      if (!Number.isFinite(score) || score <= 0) return 0;
      return Math.max(0, Math.min(1, (targetPerSec - score) / targetPerSec));
    }
    if (card.exam === 'IELTS') {
      const targetBand = 8.0;
      const score = Number(latest.sections[card.section]);
      if (!Number.isFinite(score) || score <= 0) return 0;
      return Math.max(0, Math.min(1, (targetBand - score) / 4.0));
    }
    return 0;
  }

  function pickWeeklyCard(today = todayStr()) {
    const cards = getCards();
    if (!cards.length) return null;
    const store = getStore();
    const { targetExam, pinnedCardId } = store.prefs;

    // 1. User manual pin takes priority
    if (pinnedCardId) {
      const pinned = getCardById(pinnedCardId);
      if (pinned) return pinned;
    }

    const orderedIds = getOrderedIds(targetExam);
    const pool = orderedIds.map(id => getCardById(id)).filter(Boolean);
    if (!pool.length) return cards[0];

    // 2. Round 1: unseen cards exist -> follow ordered sequence (respecting TOEIC/IELTS alternation for 'both')
    const unseen = pool.filter(c => {
      const p = store.progress[c.id];
      return !p || !p.status || p.status === 'unseen';
    });
    if (unseen.length > 0) {
      if (targetExam === 'both' && store.drillLog.length > 0) {
        const lastCard = getCardById(store.drillLog[0].cardId);
        if (lastCard) {
          const wantExam = lastCard.exam === 'TOEIC' ? 'IELTS' : 'TOEIC';
          const alt = unseen.find(c => c.exam === wantExam);
          if (alt) return alt;
        }
      }
      return unseen[0];
    }

    // 3. Round 2+: Weakness ranking
    // weakness(q_type) = (1 - acc30) * 0.6 + timeoutRate * 0.25 + mockGap * 0.15
    const scored = pool.map(card => {
      const p = store.progress[card.id] || {};
      const acc30 = Number.isFinite(p.acc30) ? p.acc30 : 0.7;
      const timeoutRate = Number.isFinite(p.timeoutRate) ? p.timeoutRate : 0;
      const mockGap = computeMockSectionGap(card, store.mockLog);
      const weakness = (1 - acc30) * 0.6 + timeoutRate * 0.25 + mockGap * 0.15;
      const daysSincePractice = p.lastPracticed ? daysBetween(p.lastPracticed, today) : 999;
      const isMasteredCooling = p.status === 'mastered' && p.recheckAfter && String(p.recheckAfter) > today;
      const isRecent = daysSincePractice < 21;
      return { card, weakness, daysSincePractice, isMasteredCooling, isRecent };
    });

    // Prefer non-cooling & non-recent cards first
    let candidates = scored.filter(x => !x.isMasteredCooling && !x.isRecent);
    if (!candidates.length) candidates = scored.filter(x => !x.isMasteredCooling);
    if (!candidates.length) candidates = scored;

    candidates.sort((a, b) => b.weakness - a.weakness || b.daysSincePractice - a.daysSincePractice);
    return candidates[0].card;
  }

  function markCardRead(cardId) {
    if (!cardId) return;
    const store = getStore();
    const today = todayStr();
    const cur = store.progress[cardId] || { status: 'unseen', attempts: 0 };
    if (cur.status === 'unseen') cur.status = 'learning';
    cur.lastReadDate = today;
    store.progress[cardId] = cur;
    saveStore(store);
  }

  function buildRuleSummary(session) {
    const items = Array.isArray(session?.items) ? session.items : [];
    const total = Number(session?.totalQ || items.length || 0);
    const correct = Number(session?.correctQ || 0);
    const timeoutCount = Number(session?.timeoutCount || 0);
    const wrongItems = items.filter(it => it && !it.correct);

    if (total === 0) return '本次演練已記錄。';
    if (wrongItems.length === 0 && timeoutCount === 0) {
      return `全對 ${correct}/${total} 且零超時！考場配速與題型策略非常穩定。`;
    }
    const trapCounts = new Map();
    wrongItems.forEach(it => {
      const t = it.trap_type || (it.attribution === 'time' ? 'time_pressure' : '');
      if (t) trapCounts.set(t, (trapCounts.get(t) || 0) + 1);
    });
    const topTrap = Array.from(trapCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    if (topTrap) {
      const [trapKey, cnt] = topTrap;
      const label = getTrapLabel(trapKey);
      const tips = {
        not_given_overreach: '原文沒寫的千萬別用常識補，看到比較級或未提及資訊直接判 NG。',
        extreme_word: '先圈出 all / only / never 等限定詞，範圍不符就是 False。',
        verbatim_lure: '照抄原文關鍵字的選項往往是誘答，優先找同義替換。',
        self_correction: '聽到 but / actually / sorry 務必把前面筆記劃掉，答案在改口後。',
        similar_sound: 'Part 2 聽到與題目發音太像的選項，先懷疑是陷阱。',
        partial_match: '選項只對前半段不算對，務必讀完後半段再決定。',
        wrong_time: '看清「原本計畫」vs「最後決定」的時態與時間副詞。',
        time_pressure: '卡關超過配速紅線就先猜並做記號跳過，把時間留給會拿分的題。'
      };
      return `本次 ${correct}/${total} 題答對；「${label}」失分 ${cnt} 題：${tips[trapKey] || '覆盤時重看誘答理由，下週會加強同類陷阱。'}`;
    }
    if (timeoutCount > 0) {
      return `本次 ${correct}/${total} 題答對，有 ${timeoutCount} 題超時；建議達紅線立即做記號先跳過。`;
    }
    return `本次 ${correct}/${total} 題答對，錯題已寫入覆盤紀錄供下週策略加權。`;
  }

  function recordDrillSession(session) {
    if (!session || typeof session !== 'object') return { summary: '' };
    const store = getStore();
    const today = session.date || todayStr();
    const items = Array.isArray(session.items) ? session.items : [];
    const totalQ = Number(session.totalQ || items.length || 0);
    const correctQ = Number(session.correctQ ?? items.filter(i => i?.correct).length);
    const timeoutCount = Number(session.timeoutCount ?? items.filter(i => i?.overBudget).length);
    const avgSec = Number(session.avgSec ?? (
      items.length ? Math.round(items.reduce((s, i) => s + Number(i?.sec || 0), 0) / items.length) : 0
    ));
    const budgetSec = Number(session.budgetSec || 60);
    const cardId = session.cardId || pickWeeklyCard(today)?.id || 'T-P7-01';
    const card = getCardById(cardId);
    const qType = session.qType || card?.q_type || 'general';

    const entry = {
      id: session.id || `DRL-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      date: today,
      cardId,
      qType,
      source: session.source || 'weekend_drill',
      totalQ,
      correctQ,
      avgSec,
      budgetSec,
      timeoutCount,
      items: items.map(it => ({
        q_id: it.q_id || '',
        correct: Boolean(it.correct),
        sec: Number(it.sec || 0),
        flagged: Boolean(it.flagged),
        overBudget: Boolean(it.overBudget),
        trap_type: it.trap_type || null,
        attribution: it.attribution || null,
        question: String(it.question || '').slice(0, 120),
        userAnswer: String(it.userAnswer || '').slice(0, 80),
        correctAnswer: String(it.correctAnswer || '').slice(0, 80)
      }))
    };

    // Upsert by id
    const idx = store.drillLog.findIndex(d => d.id === entry.id);
    if (idx >= 0) store.drillLog[idx] = entry;
    else store.drillLog.unshift(entry);
    store.drillLog = store.drillLog.slice(0, 60);

    // Recompute 30-day progress for cardId
    const cutoff30 = addDays(today, -30);
    const recentForCard = store.drillLog.filter(d => d.cardId === cardId && String(d.date || '') >= cutoff30);
    const sumTotal = recentForCard.reduce((s, d) => s + Number(d.totalQ || 0), 0);
    const sumCorrect = recentForCard.reduce((s, d) => s + Number(d.correctQ || 0), 0);
    const sumTimeout = recentForCard.reduce((s, d) => s + Number(d.timeoutCount || 0), 0);
    const acc30 = sumTotal > 0 ? Number((sumCorrect / sumTotal).toFixed(3)) : 0;
    const timeoutRate = sumTotal > 0 ? Number((sumTimeout / sumTotal).toFixed(3)) : 0;
    const prev = store.progress[cardId] || {};
    const attempts = Number(prev.attempts || 0) + (idx >= 0 ? 0 : 1);
    const isMastered = acc30 >= 0.85 && timeoutRate === 0 && attempts >= 2;

    store.progress[cardId] = {
      status: isMastered ? 'mastered' : 'learning',
      lastPracticed: today,
      lastReadDate: prev.lastReadDate || today,
      acc30,
      timeoutRate,
      attempts,
      recheckAfter: isMastered ? addDays(today, 60) : null
    };

    // Clear pinned card once practiced on weekend drill
    if (store.prefs.pinnedCardId === cardId && entry.source === 'weekend_drill') {
      store.prefs.pinnedCardId = null;
    }

    saveStore(store);

    // Write back trap / misread attributions to DTCore dt_error_log
    if (window.DTCore?.recordErrorLogEntry) {
      entry.items.forEach(it => {
        if (!it.correct && (it.attribution === 'trap' || it.attribution === 'misread')) {
          window.DTCore.recordErrorLogEntry({
            kind: 'strategy',
            trap_type: it.trap_type || (it.attribution === 'misread' ? 'partial_match' : 'paraphrase'),
            q_type: qType,
            grammar_id: card?.linked_grammar?.[0] || null,
            wrong_en: it.userAnswer || it.question || `[${qType}] ${it.trap_type || 'trap'}`,
            correct_en: it.correctAnswer || card?.core_rule_zh || '',
            origin: { date: today, module: entry.source, ref: `${cardId}:${it.q_id || ''}` }
          });
        }
      });
    }

    return { entry, summary: buildRuleSummary(entry) };
  }

  function addMockEntry(input) {
    if (!input || !['TOEIC', 'IELTS'].includes(input.exam)) return null;
    const store = getStore();
    const entry = {
      id: input.id || `MOCK-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      date: input.date || todayStr(),
      exam: input.exam,
      book: String(input.book || '').trim().slice(0, 60),
      round: String(input.round || '').trim().slice(0, 30),
      total: Number(input.total || 0),
      sections: input.sections && typeof input.sections === 'object' ? input.sections : {}
    };
    store.mockLog.unshift(entry);
    store.mockLog.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    store.mockLog = store.mockLog.slice(0, 48);
    saveStore(store);
    return entry;
  }

  function deleteMockEntry(id) {
    const store = getStore();
    store.mockLog = store.mockLog.filter(m => m.id !== id);
    saveStore(store);
  }

  function getDashboardStats(today = todayStr()) {
    const store = getStore();
    // 1. 4-week heatmap buckets (W-3, W-2, W-1, This Week)
    const buckets = [3, 2, 1, 0].map(w => {
      const start = addDays(today, -(w * 7 + 6));
      const end = addDays(today, -(w * 7));
      return { label: w === 0 ? '本週' : `${w}週前`, start, end };
    });

    const byQType = new Map();
    store.drillLog.forEach(d => {
      const qt = d.qType || 'general';
      if (!byQType.has(qt)) {
        const card = getCardById(d.cardId);
        byQType.set(qt, {
          qType: qt,
          exam: card?.exam || (String(d.cardId || '').startsWith('I-') ? 'IELTS' : 'TOEIC'),
          cells: buckets.map(() => ({ total: 0, correct: 0, timeout: 0 })),
          secSum: 0,
          secCount: 0,
          budgetSec: d.budgetSec || card?.time_budget_sec || 60
        });
      }
      const row = byQType.get(qt);
      const bIdx = buckets.findIndex(b => String(d.date || '') >= b.start && String(d.date || '') <= b.end);
      if (bIdx >= 0) {
        row.cells[bIdx].total += Number(d.totalQ || 0);
        row.cells[bIdx].correct += Number(d.correctQ || 0);
        row.cells[bIdx].timeout += Number(d.timeoutCount || 0);
      }
      if (Number(d.avgSec) > 0 && Number(d.totalQ) > 0) {
        row.secSum += Number(d.avgSec) * Number(d.totalQ);
        row.secCount += Number(d.totalQ);
      }
    });

    const heatmapRows = Array.from(byQType.values()).map(r => ({
      qType: r.qType,
      exam: r.exam,
      cells: r.cells.map(c => ({
        count: c.total,
        acc: c.total > 0 ? Math.round((c.correct / c.total) * 100) : null,
        timeoutRate: c.total > 0 ? Math.round((c.timeout / c.total) * 100) : 0
      }))
    }));

    const pacing = Array.from(byQType.values())
      .filter(r => r.secCount > 0)
      .map(r => {
        const avgSec = Math.round(r.secSum / r.secCount);
        const ratio = Number((avgSec / Math.max(1, r.budgetSec)).toFixed(2));
        return { qType: r.qType, exam: r.exam, avgSec, budgetSec: r.budgetSec, ratio };
      })
      .sort((a, b) => b.ratio - a.ratio);

    // 2. Top 3 trap leaderboard (last 60 days)
    const cutoff60 = addDays(today, -60);
    const trapMap = new Map();
    store.drillLog.forEach(d => {
      if (String(d.date || '') < cutoff60) return;
      (d.items || []).forEach(it => {
        if (!it || it.correct) return;
        const t = it.trap_type || (it.attribution === 'time' ? 'time_pressure' : null);
        if (!t) return;
        if (!trapMap.has(t)) trapMap.set(t, { trapType: t, labelZh: getTrapLabel(t), count: 0, examples: [] });
        const rec = trapMap.get(t);
        rec.count++;
        if (rec.examples.length < 8) {
          rec.examples.push({
            date: d.date,
            cardId: d.cardId,
            qType: d.qType,
            question: it.question,
            userAnswer: it.userAnswer,
            correctAnswer: it.correctAnswer
          });
        }
      });
    });
    const topTraps = Array.from(trapMap.values()).sort((a, b) => b.count - a.count).slice(0, 3);

    // 3. Mock trends
    const toeicMocks = store.mockLog.filter(m => m.exam === 'TOEIC').slice(0, 8).reverse();
    const ieltsMocks = store.mockLog.filter(m => m.exam === 'IELTS').slice(0, 8).reverse();

    return {
      buckets: buckets.map(b => b.label),
      heatmapRows,
      topTraps,
      pacing,
      mockTrends: {
        TOEIC: { target: 900, entries: toeicMocks },
        IELTS: { target: 8.0, entries: ieltsMocks }
      },
      totalDrills: store.drillLog.length,
      masteredCount: Object.values(store.progress).filter(p => p?.status === 'mastered').length
    };
  }

  function getWeeklyStateCodeFragment(today = todayStr()) {
    const card = pickWeeklyCard(today);
    const stats = getDashboardStats(today);
    const weakTraps = stats.topTraps.map(t => t.trapType).slice(0, 3);
    const prefs = getPrefs();
    return {
      card_id: card?.id || (prefs.targetExam === 'IELTS' ? 'I-R-01' : 'T-P7-01'),
      q_type: card?.q_type || (prefs.targetExam === 'IELTS' ? 'TFNG' : 'paraphrase'),
      target_exam: prefs.targetExam,
      weak_traps: weakTraps
    };
  }

  function buildSyncSnapshot(today = todayStr()) {
    const store = getStore();
    const cutoff90 = addDays(today, -90);
    // For Gist sync, keep drillLog compact (last 90 days, summary without bulky item strings)
    const compactDrills = store.drillLog
      .filter(d => d && String(d.date || '') >= cutoff90)
      .slice(0, 40)
      .map(d => ({
        id: d.id,
        date: d.date,
        cardId: d.cardId,
        qType: d.qType,
        source: d.source,
        totalQ: d.totalQ,
        correctQ: d.correctQ,
        avgSec: d.avgSec,
        budgetSec: d.budgetSec,
        timeoutCount: d.timeoutCount,
        items: (d.items || []).filter(i => !i.correct && i.trap_type).map(i => ({
          q_id: i.q_id,
          correct: false,
          trap_type: i.trap_type,
          attribution: i.attribution
        }))
      }));
    return {
      schemaVersion: 1,
      prefs: store.prefs,
      progress: store.progress,
      drillLog: compactDrills,
      mockLog: store.mockLog
    };
  }

  function mergeStore(localRaw, remoteRaw) {
    const local = sanitizeStore(localRaw);
    const remote = sanitizeStore(remoteRaw);
    let added = 0;

    // Progress: keep entry with newer lastPracticed (or lastReadDate)
    const mergedProgress = { ...local.progress };
    Object.entries(remote.progress).forEach(([cid, rp]) => {
      if (!rp || typeof rp !== 'object') return;
      const lp = mergedProgress[cid];
      if (!lp) {
        mergedProgress[cid] = rp;
        added++;
      } else {
        const lDate = String(lp.lastPracticed || lp.lastReadDate || '');
        const rDate = String(rp.lastPracticed || rp.lastReadDate || '');
        if (rDate > lDate) {
          mergedProgress[cid] = rp;
          added++;
        }
      }
    });

    // drillLog: dedup by id
    const drillMap = new Map();
    local.drillLog.forEach(d => { if (d?.id) drillMap.set(d.id, d); });
    remote.drillLog.forEach(d => {
      if (d?.id && !drillMap.has(d.id)) {
        drillMap.set(d.id, d);
        added++;
      }
    });
    const mergedDrills = Array.from(drillMap.values())
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
      .slice(0, 60);

    // mockLog: dedup by id
    const mockMap = new Map();
    local.mockLog.forEach(m => { if (m?.id) mockMap.set(m.id, m); });
    remote.mockLog.forEach(m => {
      if (m?.id && !mockMap.has(m.id)) {
        mockMap.set(m.id, m);
        added++;
      }
    });
    const mergedMocks = Array.from(mockMap.values())
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
      .slice(0, 48);

    return {
      added,
      data: {
        schemaVersion: 1,
        prefs: local.prefs,
        progress: mergedProgress,
        drillLog: mergedDrills,
        mockLog: mergedMocks
      }
    };
  }

  /* ============================================================================
     Modal UI (#modal-strategy)
     ============================================================================ */
  async function open(tab = 'card', cardId = null) {
    const modal = document.getElementById('modal-strategy');
    if (!modal) return;
    _activeTab = ['card', 'stats', 'mock'].includes(tab) ? tab : 'card';
    if (cardId) _viewingCardId = cardId;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    await loadAssets();
    if (!_viewingCardId) {
      const weekly = pickWeeklyCard();
      _viewingCardId = weekly?.id || getCards()[0]?.id || null;
    }
    render();
  }

  function close() {
    const modal = document.getElementById('modal-strategy');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function switchTab(tab) {
    _activeTab = tab;
    render();
  }

  function selectCard(cardId) {
    _viewingCardId = cardId;
    _revealedExamples = new Set();
    _treeOpen = false;
    render();
  }

  function togglePinCard(cardId) {
    const prefs = getPrefs();
    setPrefs({ pinnedCardId: prefs.pinnedCardId === cardId ? null : cardId });
    render();
  }

  function toggleDecisionTree() {
    _treeOpen = !_treeOpen;
    render();
  }

  function revealExample(idx) {
    _revealedExamples.add(idx);
    render();
  }

  function completeCardStudy(cardId) {
    markCardRead(cardId);
    if (window.DTCore?.showToast) {
      window.DTCore.showToast('✅ 已完成本張策略卡讀卡與拆解！可以開始限時演練。');
    }
    render();
  }

  function toggleTrapExpand(trapType) {
    _expandedTrap = _expandedTrap === trapType ? null : trapType;
    render();
  }

  function submitMockForm(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const form = document.getElementById('strategy-mock-form');
    if (!form) return;
    const exam = form.querySelector('[name="exam"]')?.value || 'TOEIC';
    const date = form.querySelector('[name="date"]')?.value || todayStr();
    const book = form.querySelector('[name="book"]')?.value || '';
    const round = form.querySelector('[name="round"]')?.value || '';
    let total = 0;
    let sections = {};
    if (exam === 'TOEIC') {
      const l = Number(form.querySelector('[name="toeic_l"]')?.value || 0);
      const r = Number(form.querySelector('[name="toeic_r"]')?.value || 0);
      total = l + r;
      sections = { listening: l, reading: r };
    } else {
      const l = Number(form.querySelector('[name="ielts_l"]')?.value || 0);
      const r = Number(form.querySelector('[name="ielts_r"]')?.value || 0);
      const w = Number(form.querySelector('[name="ielts_w"]')?.value || 0);
      const s = Number(form.querySelector('[name="ielts_s"]')?.value || 0);
      const vals = [l, r, w, s].filter(v => v > 0);
      const rawAvg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      total = Math.round(rawAvg * 2) / 2;
      sections = { listening: l, reading: r, writing: w, speaking: s };
    }
    if (total <= 0) {
      if (window.DTCore?.showToast) window.DTCore.showToast('請輸入至少一項分數');
      return;
    }
    addMockEntry({ exam, date, book, round, total, sections });
    if (window.DTCore?.showToast) window.DTCore.showToast(`✅ 已登錄 ${exam} 模考成績（${total}）`);
    render();
  }

  function renderCardTab() {
    const cards = getCards();
    if (!cards.length) {
      return '<div class="text-sm text-slate-500 p-6 text-center">策略卡資料載入中，請稍候…</div>';
    }
    const weekly = pickWeeklyCard();
    const card = getCardById(_viewingCardId) || weekly || cards[0];
    const store = getStore();
    const prog = store.progress[card.id] || { status: 'unseen' };
    const isPinned = store.prefs.pinnedCardId === card.id;
    const isWeekly = weekly && weekly.id === card.id;

    const statusBadge = prog.status === 'mastered'
      ? '<span class="px-2 py-0.5 text-[11px] font-bold rounded-full bg-emerald-100 text-emerald-700">已熟練</span>'
      : prog.status === 'learning'
        ? '<span class="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-100 text-amber-700">演練中</span>'
        : '<span class="px-2 py-0.5 text-[11px] font-bold rounded-full bg-slate-100 text-slate-600">未讀</span>';

    const cardOptions = cards.map(c => {
      const mark = store.progress[c.id]?.status === 'mastered' ? '✓ ' : (c.id === weekly?.id ? '★ ' : '');
      return `<option value="${esc(c.id)}" ${c.id === card.id ? 'selected' : ''}>${mark}[${esc(c.id)}] ${esc(c.exam)} · ${esc(c.title_zh)}</option>`;
    }).join('');

    const stepsHtml = (card.steps_zh || []).map(st =>
      `<li class="text-sm text-slate-700 leading-relaxed">${esc(st)}</li>`
    ).join('');

    const treeHtml = Array.isArray(card.decision_tree) && card.decision_tree.length
      ? `<div class="mt-3 border border-indigo-200 rounded-xl bg-indigo-50/50 overflow-hidden">
           <button type="button" onclick="window.DTStrategy.toggleDecisionTree()"
             class="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-indigo-800 hover:bg-indigo-100/60 transition">
             <span>🌳 考場秒判流程樹 (${card.decision_tree.length} 步)</span>
             <span>${_treeOpen ? '收合 ▲' : '展開 ▼'}</span>
           </button>
           ${_treeOpen ? `<div class="px-3.5 pb-3 space-y-2 border-t border-indigo-100 pt-2.5">
             ${card.decision_tree.map((node, i) => `
               <div class="bg-white rounded-lg p-2.5 border border-indigo-100 text-xs">
                 <div class="font-bold text-slate-800">Q${i + 1}. ${esc(node.q)}</div>
                 <div class="mt-1 flex flex-wrap gap-2">
                   <span class="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">YES → ${esc(node.yes)}</span>
                   <span class="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold">NO → ${esc(node.no)}</span>
                 </div>
               </div>
             `).join('')}
           </div>` : ''}
         </div>`
      : '';

    const trapsHtml = (card.traps || []).map(t => `
      <div class="p-3 rounded-xl bg-rose-50/70 border border-rose-200/80 space-y-1">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-rose-600 text-white">${esc(getTrapLabel(t.trap_type))}</span>
          <span class="text-[11px] font-bold text-rose-700">正解：${esc(t.answer)}</span>
        </div>
        <div class="text-xs text-slate-700 mt-1" lang="en"><span class="font-bold text-slate-500">原文：</span>${esc(t.example_text)}</div>
        <div class="text-xs text-slate-800 font-medium" lang="en"><span class="font-bold text-slate-500">題目：</span>${esc(t.example_statement)}</div>
        <div class="text-xs text-rose-800 pt-1 border-t border-rose-200/60">💡 ${esc(t.how_to_spot_zh)}</div>
      </div>
    `).join('');

    const we = card.worked_example || {};
    const statementsHtml = (we.statements || []).map((st, idx) => {
      const revealed = _revealedExamples.has(idx);
      return `
        <div class="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5">
          <div class="flex items-start justify-between gap-2">
            <div class="text-xs sm:text-sm font-semibold text-slate-800" lang="en">${idx + 1}. ${esc(st.text)}</div>
            ${!revealed
              ? `<button type="button" onclick="window.DTStrategy.revealExample(${idx})"
                   class="shrink-0 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition">揭曉解析</button>`
              : `<span class="shrink-0 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">${esc(st.answer)}</span>`
            }
          </div>
          ${revealed ? `
            <div class="pt-1.5 border-t border-slate-100 space-y-1 text-xs">
              ${st.evidence_quote ? `<div class="text-indigo-700 italic" lang="en">📌 證據："${esc(st.evidence_quote)}"</div>` : '<div class="text-slate-500 italic">📌 原文無對應佐證</div>'}
              <div class="text-slate-700">🧠 ${esc(st.reasoning_zh)}</div>
            </div>
          ` : `<div class="text-[11px] text-slate-400">先自己判斷答案，再點「揭曉解析」對照考場推理。</div>`}
        </div>
      `;
    }).join('');

    return `
      <div class="space-y-4">
        <!-- Card Selector & Pin -->
        <div class="flex flex-wrap items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <select aria-label="選擇策略卡" onchange="window.DTStrategy.selectCard(this.value)"
            class="flex-1 min-w-[200px] text-xs sm:text-sm font-semibold bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-800">
            ${cardOptions}
          </select>
          <button type="button" onclick="window.DTStrategy.togglePinCard('${esc(card.id)}')"
            class="px-3 py-2 rounded-lg text-xs font-bold border transition ${isPinned ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'}">
            ${isPinned ? '📌 已鎖定為下週卡' : '📌 設為本週／下週焦點'}
          </button>
        </div>

        <!-- Core Banner -->
        <div class="p-4 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-700 text-white shadow-sm">
          <div class="flex flex-wrap items-center gap-2 mb-1.5">
            <span class="px-2 py-0.5 text-[11px] font-extrabold rounded-full bg-white/20">${esc(card.id)}</span>
            <span class="px-2 py-0.5 text-[11px] font-bold rounded-full bg-white/15">${esc(card.exam)} · ${esc(card.section.toUpperCase())}</span>
            ${isWeekly ? '<span class="px-2 py-0.5 text-[11px] font-extrabold rounded-full bg-amber-400 text-slate-900">★ 本週主攻</span>' : ''}
            ${statusBadge}
            <span class="ml-auto text-xs font-bold text-indigo-100">⏱ 每題預算 ${Number(card.time_budget_sec || 60)} 秒</span>
          </div>
          <h3 class="text-lg font-extrabold tracking-tight">${esc(card.title_zh)}</h3>
          <p class="mt-1.5 text-sm text-indigo-50 font-medium leading-relaxed bg-white/10 rounded-xl px-3 py-2">
            🎯 核心口訣：${esc(card.core_rule_zh)}
          </p>
        </div>

        <!-- Action Steps + Decision Tree -->
        <div class="p-4 rounded-2xl bg-white border border-slate-200">
          <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">考場執行步驟 (Step-by-Step)</h4>
          <ul class="space-y-1.5">${stepsHtml}</ul>
          ${treeHtml}
        </div>

        <!-- Common Traps -->
        <div class="space-y-2">
          <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">常見誘答陷阱 (${(card.traps || []).length})</h4>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${trapsHtml}</div>
        </div>

        <!-- Worked Example (Mask -> Reveal) -->
        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-600">🔍 拆解範例（先遮答案自行判斷）</h4>
            <span class="text-[11px] text-slate-400">100% 自製模擬短文</span>
          </div>
          <div class="p-3 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line" lang="en">${esc(we.passage || '')}</div>
          <div class="space-y-2">${statementsHtml}</div>
        </div>

        <!-- Self-check & Complete CTA -->
        <div class="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
          <div class="text-xs text-emerald-900 space-y-0.5">
            <div class="font-extrabold">考前自檢清單：</div>
            ${(card.self_check_zh || []).map(q => `<div>☐ ${esc(q)}</div>`).join('')}
          </div>
          <button type="button" onclick="window.DTStrategy.completeCardStudy('${esc(card.id)}')"
            class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-extrabold hover:bg-emerald-700 transition shadow-sm">
            ✅ 完成讀卡與拆解
          </button>
        </div>
      </div>
    `;
  }

  function renderStatsTab() {
    const stats = getDashboardStats();
    const cellColor = (acc) => {
      if (acc === null) return 'bg-slate-100 text-slate-400';
      if (acc >= 85) return 'bg-emerald-100 text-emerald-800 font-bold';
      if (acc >= 65) return 'bg-amber-100 text-amber-800 font-bold';
      return 'bg-rose-100 text-rose-800 font-bold';
    };

    const heatmapHtml = stats.heatmapRows.length
      ? `<div class="overflow-x-auto">
           <table class="w-full text-xs border-collapse">
             <thead>
               <tr class="text-slate-500 border-b border-slate-200">
                 <th class="text-left py-2 pr-2 font-bold">題型</th>
                 ${stats.buckets.map(b => `<th class="py-2 px-1 text-center font-bold">${esc(b)}</th>`).join('')}
               </tr>
             </thead>
             <tbody class="divide-y divide-slate-100">
               ${stats.heatmapRows.map(r => `
                 <tr>
                   <td class="py-2 pr-2 font-bold text-slate-700 whitespace-nowrap">${esc(r.qType)} <span class="text-[10px] text-slate-400">${esc(r.exam)}</span></td>
                   ${r.cells.map(c => `
                     <td class="py-1.5 px-1 text-center">
                       <div class="rounded-lg py-1 px-1.5 ${cellColor(c.acc)}">
                         ${c.acc !== null ? `${c.acc}%` : '—'}
                         ${c.timeoutRate > 0 ? `<div class="text-[9px] text-rose-600">⏱${c.timeoutRate}%</div>` : ''}
                       </div>
                     </td>
                   `).join('')}
                 </tr>
               `).join('')}
             </tbody>
           </table>
         </div>`
      : '<div class="text-xs text-slate-500 py-4 text-center">尚無限時演練紀錄。完成一次週末挑戰或週間策略快練後，這裡會自動呈現近 4 週熱力圖。</div>';

    const trapsHtml = stats.topTraps.length
      ? stats.topTraps.map((t, idx) => {
          const isOpen = _expandedTrap === t.trapType;
          return `
            <div class="border border-rose-200 rounded-xl bg-rose-50/40 overflow-hidden">
              <button type="button" onclick="window.DTStrategy.toggleTrapExpand('${esc(t.trapType)}')"
                class="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-800 hover:bg-rose-50 transition">
                <span>#${idx + 1} ${esc(t.labelZh)} <span class="text-slate-400 font-mono">(${esc(t.trapType)})</span></span>
                <span class="px-2 py-0.5 rounded-full bg-rose-600 text-white">${t.count} 次 ${isOpen ? '▲' : '▼'}</span>
              </button>
              ${isOpen ? `<div class="px-3.5 pb-3 pt-2 border-t border-rose-100 space-y-1.5 bg-white">
                ${t.examples.map(ex => `
                  <div class="text-xs p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <div class="text-[10px] text-slate-400">${esc(ex.date)} · ${esc(ex.cardId)} · ${esc(ex.qType)}</div>
                    ${ex.question ? `<div class="text-slate-700 font-medium mt-0.5" lang="en">${esc(ex.question)}</div>` : ''}
                    ${ex.correctAnswer ? `<div class="text-emerald-700 mt-0.5">正解：${esc(ex.correctAnswer)}</div>` : ''}
                  </div>
                `).join('')}
              </div>` : ''}
            </div>
          `;
        }).join('')
      : '<div class="text-xs text-slate-500 py-3 text-center">近 60 天尚無踩雷紀錄，保持敏銳度！</div>';

    const pacingHtml = stats.pacing.length
      ? stats.pacing.map(p => {
          const pct = Math.min(140, Math.round(p.ratio * 100));
          const barColor = p.ratio > 1 ? 'bg-rose-500' : p.ratio >= 0.75 ? 'bg-amber-500' : 'bg-emerald-500';
          return `
            <div class="space-y-1">
              <div class="flex justify-between text-xs">
                <span class="font-bold text-slate-700">${esc(p.qType)} (${esc(p.exam)})</span>
                <span class="font-mono ${p.ratio > 1 ? 'text-rose-600 font-bold' : 'text-slate-600'}">${p.avgSec}s / ${p.budgetSec}s (${pct}%)</span>
              </div>
              <div class="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div class="h-full ${barColor}" style="width:${Math.min(100, pct)}%"></div>
              </div>
            </div>
          `;
        }).join('')
      : '<div class="text-xs text-slate-500 py-2 text-center">尚無配速數據。</div>';

    const renderMockLine = (examName, obj) => {
      if (!obj.entries.length) {
        return `<div class="text-xs text-slate-400">尚無 ${examName} 模考紀錄（目標 ${obj.target}）。</div>`;
      }
      return `
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-xs font-bold text-slate-700">
            <span>${examName} 模考趨勢</span>
            <span class="text-indigo-600">🎯 目標 ${obj.target}</span>
          </div>
          <div class="flex items-end gap-2 h-20 pt-2">
            ${obj.entries.map(m => {
              const maxVal = examName === 'TOEIC' ? 990 : 9.0;
              const hPct = Math.max(12, Math.min(100, Math.round((Number(m.total || 0) / maxVal) * 100)));
              const hit = Number(m.total || 0) >= obj.target;
              return `
                <div class="flex-1 flex flex-col items-center gap-1">
                  <span class="text-[10px] font-bold ${hit ? 'text-emerald-600' : 'text-slate-700'}">${esc(m.total)}</span>
                  <div class="w-full max-w-[32px] rounded-t-md ${hit ? 'bg-emerald-500' : 'bg-indigo-500'}" style="height:${hPct}%"></div>
                  <span class="text-[9px] text-slate-400">${esc(String(m.date || '').slice(5))}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    };

    return `
      <div class="space-y-4">
        <div class="grid grid-cols-3 gap-2.5 text-center">
          <div class="p-3 rounded-xl bg-indigo-50 border border-indigo-100">
            <div class="text-lg font-extrabold text-indigo-700">${stats.totalDrills}</div>
            <div class="text-[11px] font-bold text-indigo-600">累計演練次數</div>
          </div>
          <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
            <div class="text-lg font-extrabold text-emerald-700">${stats.masteredCount} / ${getCards().length || 20}</div>
            <div class="text-[11px] font-bold text-emerald-600">已熟練策略卡</div>
          </div>
          <div class="p-3 rounded-xl bg-amber-50 border border-amber-100">
            <div class="text-lg font-extrabold text-amber-700">${getStore().mockLog.length}</div>
            <div class="text-[11px] font-bold text-amber-600">官方模考紀錄</div>
          </div>
        </div>

        <div class="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
          <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">📊 題型近 4 週熱力圖（角落標示超時比例）</h4>
          ${heatmapHtml}
        </div>

        <div class="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
          <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">🚨 最常中招陷阱 Top 3（點擊展開錯題）</h4>
          ${trapsHtml}
        </div>

        <div class="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
          <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">⏱ 各題型平均配速 vs 考場預算</h4>
          ${pacingHtml}
        </div>

        <div class="p-4 rounded-2xl bg-white border border-slate-200 space-y-4">
          <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">📈 官方模考趨勢線</h4>
          ${renderMockLine('TOEIC', stats.mockTrends.TOEIC)}
          <div class="border-t border-slate-100 pt-3">${renderMockLine('IELTS', stats.mockTrends.IELTS)}</div>
        </div>
      </div>
    `;
  }

  function renderMockTab() {
    const store = getStore();
    const listHtml = store.mockLog.length
      ? store.mockLog.map(m => `
          <div class="flex items-center justify-between gap-2 p-3 rounded-xl bg-white border border-slate-200 text-xs">
            <div>
              <div class="font-extrabold text-slate-800">
                <span class="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 mr-1">${esc(m.exam)}</span>
                總分 ${esc(m.total)}
                <span class="text-slate-400 font-normal ml-1">${esc(m.date)}</span>
              </div>
              <div class="text-slate-500 mt-0.5">
                ${esc(m.book || '官方模考題本')} ${m.round ? `· ${esc(m.round)}` : ''}
                ${m.exam === 'TOEIC'
                  ? ` · L ${esc(m.sections?.listening ?? '-')} / R ${esc(m.sections?.reading ?? '-')}`
                  : ` · L ${esc(m.sections?.listening ?? '-')} / R ${esc(m.sections?.reading ?? '-')} / W ${esc(m.sections?.writing ?? '-')} / S ${esc(m.sections?.speaking ?? '-')}`
                }
              </div>
            </div>
            <button type="button" onclick="window.DTStrategy.deleteMockEntry('${esc(m.id)}'); window.DTStrategy.render();"
              class="text-slate-400 hover:text-rose-600 px-2 py-1 rounded">刪除</button>
          </div>
        `).join('')
      : '<div class="text-xs text-slate-500 text-center py-4">尚無模考紀錄。建議每月用 ETS 官方題本或 Cambridge IELTS 完整測驗 1 次並登錄分數。</div>';

    return `
      <div class="space-y-4">
        <div class="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          ⚠️ <strong>版權與使用原則</strong>：請使用自行購買的 ETS 官方多益題本或 Cambridge IELTS 模考書作答，本頁僅登錄分數與各區塊失分，用來自動加權每週策略卡輪替。
        </div>

        <form id="strategy-mock-form" onsubmit="window.DTStrategy.submitMockForm(event)"
          class="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">考試別</label>
              <select name="exam" onchange="document.getElementById('mock-toeic-fields').classList.toggle('hidden', this.value !== 'TOEIC'); document.getElementById('mock-ielts-fields').classList.toggle('hidden', this.value !== 'IELTS');"
                class="w-full text-xs font-semibold border border-slate-300 rounded-lg px-2.5 py-2">
                <option value="TOEIC">TOEIC L&amp;R (目標 900)</option>
                <option value="IELTS">IELTS Academic (目標 8.0)</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">測驗日期</label>
              <input type="date" name="date" value="${esc(todayStr())}"
                class="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">使用書目</label>
              <input type="text" name="book" placeholder="例如：ETS 官方 8 / Cambridge 19"
                class="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">回次</label>
              <input type="text" name="round" placeholder="例如：Test 1"
                class="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2" />
            </div>
          </div>

          <div id="mock-toeic-fields" class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">聽力 Listening (5–495)</label>
              <input type="number" name="toeic_l" min="5" max="495" step="5" placeholder="420"
                class="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">閱讀 Reading (5–495)</label>
              <input type="number" name="toeic_r" min="5" max="495" step="5" placeholder="395"
                class="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2" />
            </div>
          </div>

          <div id="mock-ielts-fields" class="hidden grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">Listening</label>
              <input type="number" name="ielts_l" min="0" max="9" step="0.5" placeholder="7.5"
                class="w-full text-xs border border-slate-300 rounded-lg px-2 py-2" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">Reading</label>
              <input type="number" name="ielts_r" min="0" max="9" step="0.5" placeholder="7.0"
                class="w-full text-xs border border-slate-300 rounded-lg px-2 py-2" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">Writing</label>
              <input type="number" name="ielts_w" min="0" max="9" step="0.5" placeholder="6.5"
                class="w-full text-xs border border-slate-300 rounded-lg px-2 py-2" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">Speaking</label>
              <input type="number" name="ielts_s" min="0" max="9" step="0.5" placeholder="6.5"
                class="w-full text-xs border border-slate-300 rounded-lg px-2 py-2" />
            </div>
          </div>

          <button type="submit"
            class="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-extrabold hover:bg-indigo-700 transition">
            ➕ 儲存官方模考分數
          </button>
        </form>

        <div class="space-y-2">
          <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">歷史模考紀錄</h4>
          ${listHtml}
        </div>
      </div>
    `;
  }

  function render() {
    const body = document.getElementById('strategy-modal-body');
    const tabsEl = document.getElementById('strategy-modal-tabs');
    if (!body || !tabsEl) return;

    const tabs = [
      { id: 'card', label: '📖 本週策略卡' },
      { id: 'stats', label: '📊 陷阱與熱力圖' },
      { id: 'mock', label: '📝 官方模考登錄' }
    ];
    tabsEl.innerHTML = tabs.map(t => `
      <button type="button" onclick="window.DTStrategy.switchTab('${t.id}')"
        class="flex-1 py-2 px-2 rounded-xl text-xs sm:text-sm font-extrabold transition ${_activeTab === t.id ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}">
        ${t.label}
      </button>
    `).join('');

    if (_activeTab === 'card') body.innerHTML = renderCardTab();
    else if (_activeTab === 'stats') body.innerHTML = renderStatsTab();
    else body.innerHTML = renderMockTab();
  }

  // Eagerly prefetch assets in browser environment
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    setTimeout(() => { loadAssets().catch(() => {}); }, 300);
  }

  window.DTStrategy = {
    STORE_KEY,
    TRAP_LABELS_ZH,
    loadAssets,
    setAssetsForTest,
    getStore,
    saveStore,
    resetStore,
    getPrefs,
    setPrefs,
    getCards,
    getCardById,
    getExamSpecs,
    getTrapLabel,
    pickWeeklyCard,
    markCardRead,
    buildRuleSummary,
    recordDrillSession,
    addMockEntry,
    deleteMockEntry,
    getDashboardStats,
    getWeeklyStateCodeFragment,
    buildSyncSnapshot,
    mergeStore,
    open,
    close,
    render,
    switchTab,
    selectCard,
    togglePinCard,
    toggleDecisionTree,
    revealExample,
    completeCardStudy,
    toggleTrapExpand,
    submitMockForm
  };
})();
