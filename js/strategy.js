/* ============================================================================
   Exam Strategy Layer Engine (v6.2)
   20 Strategy Cards × Timed Drills × Trap Attribution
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
        pinnedCardId: null
      },
      progress: {},
      drillLog: []
    };
  }

  function sanitizeStore(raw) {
    const base = defaultStore();
    if (!raw || typeof raw !== 'object') return base;
    if (raw.prefs && typeof raw.prefs === 'object') {
      if (['both', 'TOEIC', 'IELTS'].includes(raw.prefs.targetExam)) base.prefs.targetExam = raw.prefs.targetExam;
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
    if (_cardsData) return { cards: _cardsData, specs: _specsData };
    if (_loadPromise) return _loadPromise;
    _loadPromise = (async () => {
      try {
        const cRes = await fetch(CARDS_URL, { cache: 'no-cache' });
        if (cRes.ok) _cardsData = await cRes.json();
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

    const out = [];
    const maxLen = Math.max(fullT.length, fullI.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < fullT.length) out.push(fullT[i]);
      if (i < fullI.length) out.push(fullI[i]);
    }
    return out;
  }

  function pickWeeklyCard(today = todayStr()) {
    const cards = getCards();
    if (!cards.length) return null;
    const store = getStore();
    const { targetExam, pinnedCardId } = store.prefs;

    if (pinnedCardId) {
      const pinned = getCardById(pinnedCardId);
      if (pinned) return pinned;
    }

    const orderedIds = getOrderedIds(targetExam);
    const pool = orderedIds.map(id => getCardById(id)).filter(Boolean);
    if (!pool.length) return cards[0];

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

    const scored = pool.map(card => {
      const p = store.progress[card.id] || {};
      const acc30 = Number.isFinite(p.acc30) ? p.acc30 : 0.7;
      const timeoutRate = Number.isFinite(p.timeoutRate) ? p.timeoutRate : 0;
      const weakness = (1 - acc30) * 0.7 + timeoutRate * 0.3;
      const daysSincePractice = p.lastPracticed ? daysBetween(p.lastPracticed, today) : 999;
      const isMasteredCooling = p.status === 'mastered' && p.recheckAfter && String(p.recheckAfter) > today;
      const isRecent = daysSincePractice < 21;
      return { card, weakness, daysSincePractice, isMasteredCooling, isRecent };
    });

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

    const idx = store.drillLog.findIndex(d => d.id === entry.id);
    const prevEntry = idx >= 0 ? store.drillLog[idx] : null;
    if (idx >= 0) store.drillLog[idx] = entry;
    else store.drillLog.unshift(entry);
    store.drillLog = store.drillLog.slice(0, 60);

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

    if (store.prefs.pinnedCardId === cardId && entry.source === 'weekend_drill') {
      store.prefs.pinnedCardId = null;
    }

    saveStore(store);

    if (window.DTCore?.recordErrorLogEntry) {
      const prevAttrByQ = new Map(
        (prevEntry?.items || []).map(it => [String(it.q_id || ''), it.attribution || null])
      );
      entry.items.forEach(it => {
        if (!it.correct && (it.attribution === 'trap' || it.attribution === 'misread')) {
          const prevAttr = prevAttrByQ.get(String(it.q_id || ''));
          if (prevAttr === it.attribution) return;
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

  function getDashboardStats(today = todayStr()) {
    const store = getStore();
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

    return {
      buckets: buckets.map(b => b.label),
      heatmapRows,
      topTraps,
      pacing,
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
      drillLog: compactDrills
    };
  }

  function mergeStore(localRaw, remoteRaw) {
    const local = sanitizeStore(localRaw);
    const remote = sanitizeStore(remoteRaw);
    let added = 0;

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

    return {
      added,
      data: {
        schemaVersion: 1,
        prefs: local.prefs,
        progress: mergedProgress,
        drillLog: mergedDrills
      }
    };
  }

  /* ============================================================================
     Modal UI (#modal-strategy) — App Dark Theme
     ============================================================================ */
  async function open(tab = 'card', cardId = null) {
    const modal = document.getElementById('modal-strategy');
    if (!modal) return;
    _activeTab = tab === 'stats' ? 'stats' : 'card';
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
    _activeTab = tab === 'stats' ? 'stats' : 'card';
    render();
  }

  function selectCard(cardId) {
    _viewingCardId = cardId;
    _revealedExamples = new Set();
    _treeOpen = false;
    render();
  }

  function changeTargetExam(exam) {
    setPrefs({ targetExam: exam });
    const next = pickWeeklyCard();
    if (next) _viewingCardId = next.id;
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

  function renderCardTab() {
    const cards = getCards();
    if (!cards.length) {
      return '<div class="text-sm p-6 text-center" style="color:var(--muted);">策略卡資料載入中，請稍候…</div>';
    }
    const weekly = pickWeeklyCard();
    const card = getCardById(_viewingCardId) || weekly || cards[0];
    const store = getStore();
    const prog = store.progress[card.id] || { status: 'unseen' };
    const isPinned = store.prefs.pinnedCardId === card.id;
    const isWeekly = weekly && weekly.id === card.id;

    const statusBadge = prog.status === 'mastered'
      ? '<span class="px-2 py-0.5 text-[11px] font-bold rounded-full" style="background:rgba(52,211,153,0.18);color:var(--success);">已熟練</span>'
      : prog.status === 'learning'
        ? '<span class="px-2 py-0.5 text-[11px] font-bold rounded-full" style="background:rgba(251,191,36,0.18);color:var(--warning);">演練中</span>'
        : '<span class="px-2 py-0.5 text-[11px] font-bold rounded-full" style="background:var(--card);color:var(--muted);">未讀</span>';

    const cardOptions = cards.map(c => {
      const mark = store.progress[c.id]?.status === 'mastered' ? '✓ ' : (c.id === weekly?.id ? '★ ' : '');
      return `<option value="${esc(c.id)}" ${c.id === card.id ? 'selected' : ''}>${mark}[${esc(c.id)}] ${esc(c.exam)} · ${esc(c.title_zh)}</option>`;
    }).join('');

    const stepsHtml = (card.steps_zh || []).map(st =>
      `<li class="text-xs sm:text-sm leading-relaxed" style="color:var(--fg-soft);">${esc(st)}</li>`
    ).join('');

    const treeHtml = Array.isArray(card.decision_tree) && card.decision_tree.length
      ? `<div class="mt-3 border rounded-xl overflow-hidden" style="border-color:var(--border);background:var(--card);">
           <button type="button" onclick="window.DTStrategy.toggleDecisionTree()"
             class="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold transition"
             style="color:var(--accent-hover);">
             <span>🌳 考場秒判流程樹 (${card.decision_tree.length} 步)</span>
             <span>${_treeOpen ? '收合 ▲' : '展開 ▼'}</span>
           </button>
           ${_treeOpen ? `<div class="px-3.5 pb-3 space-y-2 border-t pt-2.5" style="border-color:var(--border);">
             ${card.decision_tree.map((node, i) => `
               <div class="rounded-lg p-2.5 border text-xs" style="background:var(--elevated);border-color:var(--border);">
                 <div class="font-bold" style="color:var(--fg);">Q${i + 1}. ${esc(node.q)}</div>
                 <div class="mt-1.5 flex flex-wrap gap-2">
                   <span class="px-2 py-0.5 rounded font-semibold" style="background:rgba(52,211,153,0.16);color:var(--success);">YES → ${esc(node.yes)}</span>
                   <span class="px-2 py-0.5 rounded font-semibold" style="background:rgba(244,63,94,0.16);color:#fda4af;">NO → ${esc(node.no)}</span>
                 </div>
               </div>
             `).join('')}
           </div>` : ''}
         </div>`
      : '';

    const trapsHtml = (card.traps || []).map(t => `
      <div class="p-3 rounded-xl border space-y-1.5" style="background:rgba(244,63,94,0.08);border-color:rgba(244,63,94,0.28);">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-bold px-2 py-0.5 rounded-full" style="background:rgba(244,63,94,0.22);color:#fda4af;">${esc(getTrapLabel(t.trap_type))}</span>
          <span class="text-[11px] font-bold" style="color:#fda4af;">正解：${esc(t.answer)}</span>
        </div>
        <div class="text-xs font-en" style="color:var(--fg-soft);"><span class="font-bold" style="color:var(--muted);">原文：</span>${esc(t.example_text)}</div>
        <div class="text-xs font-en font-medium" style="color:var(--fg);"><span class="font-bold" style="color:var(--muted);">題目：</span>${esc(t.example_statement)}</div>
        <div class="text-xs pt-1.5 border-t" style="border-color:rgba(244,63,94,0.2);color:var(--fg-soft);">💡 ${esc(t.how_to_spot_zh)}</div>
      </div>
    `).join('');

    const we = card.worked_example || {};
    const statementsHtml = (we.statements || []).map((st, idx) => {
      const revealed = _revealedExamples.has(idx);
      return `
        <div class="p-3 rounded-xl border space-y-1.5" style="background:var(--card);border-color:var(--border);">
          <div class="flex items-start justify-between gap-2">
            <div class="text-xs sm:text-sm font-en font-semibold" style="color:var(--fg);">${idx + 1}. ${esc(st.text)}</div>
            ${!revealed
              ? `<button type="button" onclick="window.DTStrategy.revealExample(${idx})"
                   class="btn-press shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold"
                   style="background:var(--accent);color:var(--accent-fg);">揭曉解析</button>`
              : `<span class="shrink-0 px-2 py-0.5 rounded-full text-xs font-bold" style="background:rgba(52,211,153,0.18);color:var(--success);">${esc(st.answer)}</span>`
            }
          </div>
          ${revealed ? `
            <div class="pt-1.5 border-t space-y-1 text-xs" style="border-color:var(--border);">
              ${st.evidence_quote ? `<div class="font-en italic" style="color:var(--accent-hover);">📌 證據："${esc(st.evidence_quote)}"</div>` : '<div class="italic" style="color:var(--muted);">📌 原文無對應佐證</div>'}
              <div style="color:var(--fg-soft);">🧠 ${esc(st.reasoning_zh)}</div>
            </div>
          ` : `<div class="text-[11px]" style="color:var(--muted);">先自己判斷答案，再點「揭曉解析」對照考場推理。</div>`}
        </div>
      `;
    }).join('');

    return `
      <div class="space-y-4">
        <!-- Card Selector, Target Exam & Pin -->
        <div class="v5-elevated flex flex-wrap items-center gap-2 p-3 rounded-xl border" style="border-color:var(--border);">
          <select aria-label="目標考試" onchange="window.DTStrategy.changeTargetExam(this.value)"
            class="text-xs font-semibold rounded-lg px-2.5 py-2 outline-none border"
            style="background:var(--card);color:var(--fg);border-color:var(--border);">
            <option value="both" ${store.prefs.targetExam === 'both' ? 'selected' : ''}>TOEIC＋IELTS</option>
            <option value="TOEIC" ${store.prefs.targetExam === 'TOEIC' ? 'selected' : ''}>僅 TOEIC</option>
            <option value="IELTS" ${store.prefs.targetExam === 'IELTS' ? 'selected' : ''}>僅 IELTS</option>
          </select>
          <select aria-label="選擇策略卡" onchange="window.DTStrategy.selectCard(this.value)"
            class="flex-1 min-w-[180px] text-xs sm:text-sm font-semibold rounded-lg px-2.5 py-2 outline-none border"
            style="background:var(--card);color:var(--fg);border-color:var(--border);">
            ${cardOptions}
          </select>
          <button type="button" onclick="window.DTStrategy.togglePinCard('${esc(card.id)}')"
            class="btn-press px-3 py-2 rounded-lg text-xs font-bold border"
            style="${isPinned
              ? 'background:rgba(251,191,36,0.22);color:var(--warning);border-color:rgba(251,191,36,0.5);'
              : 'background:var(--card);color:var(--fg-soft);border-color:var(--border);'}">
            ${isPinned ? '📌 已鎖定' : '📌 設為焦點'}
          </button>
        </div>

        <!-- Core Banner -->
        <div class="p-4 rounded-2xl border space-y-2" style="background:linear-gradient(135deg, rgba(139,92,246,0.22), rgba(99,102,241,0.1));border-color:rgba(167,139,250,0.4);">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2 py-0.5 text-[11px] font-bold rounded-full font-mono" style="background:var(--accent-soft);color:var(--accent-hover);">${esc(card.id)}</span>
            <span class="px-2 py-0.5 text-[11px] font-bold rounded-full" style="background:var(--card);color:var(--fg-soft);">${esc(card.exam)} · ${esc(card.section.toUpperCase())}</span>
            ${isWeekly ? '<span class="px-2 py-0.5 text-[11px] font-bold rounded-full" style="background:rgba(251,191,36,0.22);color:var(--warning);">★ 本週主攻</span>' : ''}
            ${statusBadge}
            <span class="ml-auto text-xs font-semibold tabular-nums" style="color:var(--fg-soft);">⏱ 每題預算 ${Number(card.time_budget_sec || 60)} 秒</span>
          </div>
          <h3 class="text-base sm:text-lg font-bold tracking-tight" style="color:var(--fg);">${esc(card.title_zh)}</h3>
          <p class="text-xs sm:text-sm leading-relaxed rounded-xl px-3 py-2 border" style="background:var(--card);border-color:var(--border);color:var(--fg);">
            🎯 <span class="font-semibold" style="color:var(--accent-hover);">核心口訣：</span>${esc(card.core_rule_zh)}
          </p>
        </div>

        <!-- Action Steps + Decision Tree -->
        <div class="v5-elevated p-4 rounded-2xl border" style="border-color:var(--border);">
          <h4 class="text-xs font-bold uppercase tracking-wider mb-2" style="color:var(--muted);">考場執行步驟 (Step-by-Step)</h4>
          <ul class="space-y-1.5">${stepsHtml}</ul>
          ${treeHtml}
        </div>

        <!-- Common Traps -->
        <div class="space-y-2">
          <h4 class="text-xs font-bold uppercase tracking-wider" style="color:var(--muted);">常見誘答陷阱 (${(card.traps || []).length})</h4>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${trapsHtml}</div>
        </div>

        <!-- Worked Example (Mask -> Reveal) -->
        <div class="v5-elevated p-4 rounded-2xl border space-y-3" style="border-color:var(--border);">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-bold uppercase tracking-wider" style="color:var(--fg-soft);">🔍 拆解範例（先遮答案自行判斷）</h4>
            <span class="text-[11px]" style="color:var(--muted);">100% 自製模擬短文</span>
          </div>
          <div class="p-3 rounded-xl border text-xs sm:text-sm font-en leading-relaxed whitespace-pre-line" style="background:var(--card);border-color:var(--border);color:var(--fg-soft);">${esc(we.passage || '')}</div>
          <div class="space-y-2">${statementsHtml}</div>
        </div>

        <!-- Self-check & Complete CTA -->
        <div class="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border" style="background:rgba(52,211,153,0.1);border-color:rgba(52,211,153,0.32);">
          <div class="text-xs space-y-0.5" style="color:var(--fg-soft);">
            <div class="font-bold" style="color:var(--success);">考前自檢清單：</div>
            ${(card.self_check_zh || []).map(q => `<div>☐ ${esc(q)}</div>`).join('')}
          </div>
          <button type="button" onclick="window.DTStrategy.completeCardStudy('${esc(card.id)}')"
            class="btn-press px-4 py-2 rounded-xl text-xs sm:text-sm font-bold"
            style="background:var(--success);color:#0b1116;">
            ✅ 完成讀卡與拆解
          </button>
        </div>
      </div>
    `;
  }

  function renderStatsTab() {
    const stats = getDashboardStats();
    const cellStyle = (acc) => {
      if (acc === null) return 'background:var(--card);color:var(--muted);';
      if (acc >= 85) return 'background:rgba(52,211,153,0.2);color:var(--success);font-weight:700;';
      if (acc >= 65) return 'background:rgba(251,191,36,0.2);color:var(--warning);font-weight:700;';
      return 'background:rgba(244,63,94,0.22);color:#fda4af;font-weight:700;';
    };

    const heatmapHtml = stats.heatmapRows.length
      ? `<div class="overflow-x-auto">
           <table class="w-full text-xs border-collapse">
             <thead>
               <tr class="border-b" style="color:var(--muted);border-color:var(--border);">
                 <th class="text-left py-2 pr-2 font-bold">題型</th>
                 ${stats.buckets.map(b => `<th class="py-2 px-1 text-center font-bold">${esc(b)}</th>`).join('')}
               </tr>
             </thead>
             <tbody class="divide-y" style="border-color:var(--border);">
               ${stats.heatmapRows.map(r => `
                 <tr>
                   <td class="py-2 pr-2 font-bold whitespace-nowrap" style="color:var(--fg);">${esc(r.qType)} <span class="text-[10px]" style="color:var(--muted);">${esc(r.exam)}</span></td>
                   ${r.cells.map(c => `
                     <td class="py-1.5 px-1 text-center">
                       <div class="rounded-lg py-1 px-1.5 tabular-nums" style="${cellStyle(c.acc)}">
                         ${c.acc !== null ? `${c.acc}%` : '—'}
                         ${c.timeoutRate > 0 ? `<div class="text-[9px]" style="color:#fda4af;">⏱${c.timeoutRate}%</div>` : ''}
                       </div>
                     </td>
                   `).join('')}
                 </tr>
               `).join('')}
             </tbody>
           </table>
         </div>`
      : '<div class="text-xs py-4 text-center" style="color:var(--muted);">尚無限時演練紀錄。完成一次週末挑戰或週間策略快練後，這裡會自動呈現近 4 週熱力圖。</div>';

    const trapsHtml = stats.topTraps.length
      ? stats.topTraps.map((t, idx) => {
          const isOpen = _expandedTrap === t.trapType;
          return `
            <div class="border rounded-xl overflow-hidden" style="border-color:rgba(244,63,94,0.3);background:rgba(244,63,94,0.06);">
              <button type="button" onclick="window.DTStrategy.toggleTrapExpand('${esc(t.trapType)}')"
                class="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold"
                style="color:var(--fg);">
                <span>#${idx + 1} ${esc(t.labelZh)} <span class="font-mono font-normal" style="color:var(--muted);">(${esc(t.trapType)})</span></span>
                <span class="px-2 py-0.5 rounded-full text-[11px]" style="background:rgba(244,63,94,0.25);color:#fda4af;">${t.count} 次 ${isOpen ? '▲' : '▼'}</span>
              </button>
              ${isOpen ? `<div class="px-3.5 pb-3 pt-2 border-t space-y-1.5" style="border-color:rgba(244,63,94,0.2);background:var(--card);">
                ${t.examples.map(ex => `
                  <div class="text-xs p-2 rounded-lg border" style="background:var(--elevated);border-color:var(--border);">
                    <div class="text-[10px]" style="color:var(--muted);">${esc(ex.date)} · ${esc(ex.cardId)} · ${esc(ex.qType)}</div>
                    ${ex.question ? `<div class="font-en font-medium mt-0.5" style="color:var(--fg);">${esc(ex.question)}</div>` : ''}
                    ${ex.correctAnswer ? `<div class="mt-0.5" style="color:var(--success);">正解：${esc(ex.correctAnswer)}</div>` : ''}
                  </div>
                `).join('')}
              </div>` : ''}
            </div>
          `;
        }).join('')
      : '<div class="text-xs py-3 text-center" style="color:var(--muted);">近 60 天尚無踩雷紀錄，保持敏銳度！</div>';

    const pacingHtml = stats.pacing.length
      ? stats.pacing.map(p => {
          const pct = Math.min(140, Math.round(p.ratio * 100));
          const barColor = p.ratio > 1 ? '#f43f5e' : p.ratio >= 0.75 ? '#f59e0b' : '#34d399';
          return `
            <div class="space-y-1">
              <div class="flex justify-between text-xs">
                <span class="font-bold" style="color:var(--fg-soft);">${esc(p.qType)} (${esc(p.exam)})</span>
                <span class="font-mono tabular-nums" style="color:${p.ratio > 1 ? '#fda4af' : 'var(--muted)'};">${p.avgSec}s / ${p.budgetSec}s (${pct}%)</span>
              </div>
              <div class="h-2 rounded-full overflow-hidden" style="background:var(--card);">
                <div class="h-full rounded-full" style="width:${Math.min(100, pct)}%;background:${barColor};"></div>
              </div>
            </div>
          `;
        }).join('')
      : '<div class="text-xs py-2 text-center" style="color:var(--muted);">尚無配速數據。</div>';

    return `
      <div class="space-y-4">
        <div class="grid grid-cols-2 gap-2.5 text-center">
          <div class="v5-elevated p-3 rounded-xl border" style="border-color:var(--border);">
            <div class="text-lg font-extrabold tabular-nums" style="color:var(--accent-hover);">${stats.totalDrills}</div>
            <div class="text-[11px] font-semibold" style="color:var(--muted);">累計演練次數</div>
          </div>
          <div class="v5-elevated p-3 rounded-xl border" style="border-color:var(--border);">
            <div class="text-lg font-extrabold tabular-nums" style="color:var(--success);">${stats.masteredCount} / ${getCards().length || 20}</div>
            <div class="text-[11px] font-semibold" style="color:var(--muted);">已熟練策略卡</div>
          </div>
        </div>

        <div class="v5-elevated p-4 rounded-2xl border space-y-2" style="border-color:var(--border);">
          <h4 class="text-xs font-bold uppercase tracking-wider" style="color:var(--muted);">📊 題型近 4 週熱力圖（角落標示超時比例）</h4>
          ${heatmapHtml}
        </div>

        <div class="v5-elevated p-4 rounded-2xl border space-y-2.5" style="border-color:var(--border);">
          <h4 class="text-xs font-bold uppercase tracking-wider" style="color:var(--muted);">🚨 最常中招陷阱 Top 3（點擊展開錯題）</h4>
          ${trapsHtml}
        </div>

        <div class="v5-elevated p-4 rounded-2xl border space-y-2.5" style="border-color:var(--border);">
          <h4 class="text-xs font-bold uppercase tracking-wider" style="color:var(--muted);">⏱ 各題型平均配速 vs 考場預算</h4>
          ${pacingHtml}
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
      { id: 'stats', label: '📊 陷阱與熱力圖' }
    ];
    tabsEl.innerHTML = tabs.map(t => `
      <button type="button" onclick="window.DTStrategy.switchTab('${t.id}')"
        class="btn-press flex-1 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition"
        style="${_activeTab === t.id
          ? 'background:var(--accent);color:var(--accent-fg);'
          : 'background:var(--elevated);color:var(--muted);'}">
        ${t.label}
      </button>
    `).join('');

    body.innerHTML = _activeTab === 'card' ? renderCardTab() : renderStatsTab();
  }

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
    getDashboardStats,
    getWeeklyStateCodeFragment,
    buildSyncSnapshot,
    mergeStore,
    open,
    close,
    render,
    switchTab,
    selectCard,
    changeTargetExam,
    togglePinCard,
    toggleDecisionTree,
    revealExample,
    completeCardStudy,
    toggleTrapExpand
  };
})();
