/* ============================================================================
   Exam Strategy Layer Engine (v6.2)
   20 Strategy Cards × Timed Drills × Trap Attribution
   Single localStorage key: dt_exam_strategy_v1 (all I/O wrapped in try/catch)
   ============================================================================ */
window.DTStrategy = (() => {
  const STORE_KEY = 'dt_exam_strategy_v1';
  const CARDS_URL = './data/strategy_cards.json';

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

  const st = {
    activeTab: 'card',
    viewingCardId: null,
    revealedExamples: new Set(),
    treeOpen: false,
    expandedTrap: null
  };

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
      prefs: { targetExam: 'both', pinnedCardId: null },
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
      localStorage.setItem(STORE_KEY, JSON.stringify(sanitizeStore(store)));
      return true;
    } catch (e) {
      return false;
    }
  }

  function resetStore() {
    try { localStorage.removeItem(STORE_KEY); } catch (e) {}
  }

  function getPrefs() { return getStore().prefs; }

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

  function getCards() { return Array.isArray(_cardsData?.cards) ? _cardsData.cards : []; }
  function getCardById(id) { return id ? (getCards().find(c => c.id === id) || null) : null; }
  function getExamSpecs() { return _specsData || null; }
  function getTrapLabel(trapType) { return TRAP_LABELS_ZH[trapType] || trapType || '其他陷阱'; }

  function getOrderedIds(targetExam) {
    const tList = TOEIC_ORDER.filter(id => getCardById(id));
    const iList = IELTS_ORDER.filter(id => getCardById(id));
    const allIds = getCards().map(c => c.id);
    const fullT = [...tList, ...allIds.filter(id => id.startsWith('T-') && !tList.includes(id))];
    const fullI = [...iList, ...allIds.filter(id => id.startsWith('I-') && !iList.includes(id))];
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
    const pool = getOrderedIds(targetExam).map(id => getCardById(id)).filter(Boolean);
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
    return { schemaVersion: 1, prefs: store.prefs, progress: store.progress, drillLog: compactDrills };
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
      data: { schemaVersion: 1, prefs: local.prefs, progress: mergedProgress, drillLog: mergedDrills }
    };
  }

  const renderMod = window.__DTStrategyModules?.render
    ? window.__DTStrategyModules.render({ esc, st, getCards, getCardById, getStore, pickWeeklyCard, getTrapLabel, getDashboardStats })
    : { render: () => {} };

  async function open(tab = 'card', cardId = null) {
    const modal = document.getElementById('modal-strategy');
    if (!modal) return;
    st.activeTab = tab === 'stats' ? 'stats' : 'card';
    st.revealedExamples = new Set();
    st.treeOpen = false;
    if (cardId) st.viewingCardId = cardId;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    await loadAssets();
    if (!st.viewingCardId) {
      const weekly = pickWeeklyCard();
      st.viewingCardId = weekly?.id || getCards()[0]?.id || null;
    }
    renderMod.render();
  }

  function close() {
    const modal = document.getElementById('modal-strategy');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function switchTab(tab) { st.activeTab = tab === 'stats' ? 'stats' : 'card'; renderMod.render(); }
  function selectCard(cardId) { st.viewingCardId = cardId; st.revealedExamples = new Set(); st.treeOpen = false; renderMod.render(); }
  function changeTargetExam(exam) {
    setPrefs({ targetExam: exam });
    const next = pickWeeklyCard();
    if (next) st.viewingCardId = next.id;
    renderMod.render();
  }
  function togglePinCard(cardId) {
    const prefs = getPrefs();
    setPrefs({ pinnedCardId: prefs.pinnedCardId === cardId ? null : cardId });
    renderMod.render();
  }
  function toggleDecisionTree() { st.treeOpen = !st.treeOpen; renderMod.render(); }
  function revealExample(idx) { st.revealedExamples.add(idx); renderMod.render(); }
  function completeCardStudy(cardId) {
    markCardRead(cardId);
    window.DTCore?.showToast?.('✅ 已完成本張策略卡讀卡與拆解！可以開始限時演練。');
    renderMod.render();
  }
  function toggleTrapExpand(trapType) { st.expandedTrap = st.expandedTrap === trapType ? null : trapType; renderMod.render(); }

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    setTimeout(() => { loadAssets().catch(() => {}); }, 300);
  }

  return {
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
    render: renderMod.render,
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
