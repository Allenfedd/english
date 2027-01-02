/* ============================================================================
   Dual-Track English OS v6 — Review & Vocab Hub Facade
   Thin coordinator over js/vocab/{restock_triplet, sprint_quiz, render}.js
   ============================================================================ */
window.DTVocab = (() => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;

  const st = {
    vaultTab: 'srs',
    sourceTab: 'real',
    swipeRoundIds: null,
    idiomTagFilter: 'ALL',
    grammarVaultTagFilter: 'ALL',
    grammarExamFilter: 'ALL',
    vocabFilter: 'active',
    lastMarkedUndo: null,
    levelFilter: 'ALL',
    grammarTagFilter: 'ALL',
    searchQuery: '',
    showSearchBar: false,
    showFilterPanel: false,
    perCardMask: {},
    expandedDetails: new Set(),
    openMenuCardId: null,
    swipeIdx: 0,
    swipeRevealed: false,
    showRestockPanel: false,
    restockTopic: '',
    isRestocking: false,
    restockAbortCtrl: null,
    restockError: null,
    pendingRestockPreview: null,
    showNormKeysBaseline: false,
    tripletWords: [],
    tripletResult: null,
    tripletLoading: false,
    tripletError: '',
    sprintItems: [],
    sprintIdx: 0,
    sprintRevealed: false,
    sprintMaskMode: 'mask-zh',
    sprintScore: 0,
    sprintFixPassed: false,
    sprintLastSpoken: '',
    sprintPart5Answer: '',
    quizMode: 'mc',
    quizItems: [],
    quizIdx: 0,
    quizScore: 0,
    quizAnswered: false,
    quizPickedOpt: '',
    quizFeedback: ''
  };

  function isRealSourceItem(item) {
    if (C().isRealSourceItem) return C().isRealSourceItem(item);
    if (!item) return false;
    if (item.type === 'sentence_fix') return true;
    const srcs = Array.isArray(item.sources) && item.sources.length ? item.sources : ['legacy'];
    return srcs.some(x => x === 'reading' || x === 'listening' || x === 'drama' || x === 'legacy');
  }

  function isPureDailyItem(item) {
    if (C().isPureDailyItem) return C().isPureDailyItem(item);
    if (!item || item.type === 'sentence_fix') return false;
    if (isRealSourceItem(item)) return false;
    const srcs = Array.isArray(item.sources) ? item.sources : [];
    return srcs.includes('vocab_daily');
  }

  function normStatus(status) {
    if (status === 'mastered' || status === 'learned' || status === 'archived') return 'mastered';
    if (status === 'review') return 'review';
    return 'unreviewed';
  }

  function getSourceCounts() {
    if (C().getDueBreakdown) return C().getDueBreakdown();
    const s = C().getState();
    const calc = (pred) => {
      const pool = (s.words || []).filter(pred);
      let review = 0, unreviewed = 0, mastered = 0;
      pool.forEach(w => {
        const ns = normStatus(w.status);
        if (ns === 'review') review++;
        else if (ns === 'mastered') mastered++;
        else unreviewed++;
      });
      return { total: pool.length, review, unreviewed, mastered, active: review + unreviewed, due: review, fresh: unreviewed };
    };
    const real = calc(isRealSourceItem);
    const daily = calc(isPureDailyItem);
    const all = calc(() => true);
    return { totalDue: all.active, real, daily, all };
  }

  function getFilteredItems() {
    const s = C().getState();
    const q = st.searchQuery.trim().toLowerCase();

    return s.words.filter(item => {
      if (st.vocabFilter !== 'sentence_fix' && item.type === 'sentence_fix') return false;
      if (st.sourceTab === 'real' && !isRealSourceItem(item)) return false;
      if (st.sourceTab === 'daily' && !isPureDailyItem(item)) return false;

      const ns = normStatus(item.status);
      if (st.vocabFilter === 'active') {
        if (ns === 'mastered') return false;
      } else if (st.vocabFilter === 'review') {
        if (ns !== 'review') return false;
      } else if (st.vocabFilter === 'unreviewed') {
        if (ns !== 'unreviewed') return false;
      } else if (st.vocabFilter === 'mastered') {
        if (ns !== 'mastered') return false;
      } else if (st.vocabFilter === 'sentence_fix') {
        if (item.type !== 'sentence_fix') return false;
      }

      if (st.levelFilter !== 'ALL' && item.level !== st.levelFilter) return false;
      if (st.grammarTagFilter !== 'ALL') {
        if (item.type !== 'sentence_fix') return false;
        const tag = item.grammarTag || C().inferGrammarTag(item.tip, item.original, item.natural);
        if (tag !== st.grammarTagFilter) return false;
      }

      if (q) {
        const hay = `${item.word} ${item.zhDef} ${item.collocation || ''} ${item.original || ''} ${item.natural || ''} ${item.grammarTag || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function getActiveSwipeDeck(fallbackItems) {
    const s = C().getState();
    if (Array.isArray(st.swipeRoundIds) && st.swipeRoundIds.length) {
      return st.swipeRoundIds.map(id => (s.words || []).find(w => w.id === id)).filter(Boolean);
    }
    return fallbackItems || getFilteredItems();
  }

  const ctx = {
    C, V, st,
    isRealSourceItem,
    isPureDailyItem,
    normStatus,
    getSourceCounts,
    getFilteredItems,
    getActiveSwipeDeck,
    render: () => renderMod.render(),
    renderTripletCard: () => restockMod.renderTripletCard()
  };

  const mods = window.__DTVocabModules || {};
  const restockMod = mods.restockTriplet(ctx);
  const sprintQuizMod = mods.sprintQuiz(ctx);
  const renderMod = mods.render(ctx);

  function setVocabView(v) {
    const s = C().getState();
    s.vocabView = v;
    if (v !== 'swipe') st.swipeRoundIds = null;
    st.swipeIdx = 0;
    st.swipeRevealed = false;
    C().saveState();
    renderMod.render();
  }

  function setGlobalMask(m) {
    const s = C().getState();
    s.globalMask = m;
    st.perCardMask = {};
    C().saveState();
    renderMod.render();
  }

  function cycleGlobalMask() {
    const order = ['browse', 'mask-zh', 'mask-en'];
    const s = C().getState();
    setGlobalMask(order[(order.indexOf(s.globalMask || 'browse') + 1) % order.length]);
  }

  function toggleSearchBar() {
    st.showSearchBar = !st.showSearchBar;
    if (!st.showSearchBar) st.searchQuery = '';
    renderMod.render();
    if (st.showSearchBar) setTimeout(() => document.getElementById('vocab-search-inp')?.focus(), 30);
  }

  function toggleFilterPanel() { st.showFilterPanel = !st.showFilterPanel; renderMod.render(); }
  function setFilter(f) { st.vocabFilter = f; st.swipeIdx = 0; st.swipeRevealed = false; renderMod.render(); }
  function setLevelFilter(lv) { st.levelFilter = lv; st.swipeIdx = 0; st.swipeRevealed = false; renderMod.render(); }
  function setSearch(val) { st.searchQuery = val; renderMod.render(); }

  function cycleCardMask(id, mode) {
    const s = C().getState();
    const cur = st.perCardMask[id] || s.globalMask || 'browse';
    st.perCardMask[id] = cur === mode ? 'browse' : mode;
    if (st.perCardMask[id] === 'mask-en') {
      const item = s.words.find(w => w.id === id);
      if (item) V().speak(item.type === 'sentence_fix' ? item.natural : item.word, { rate: 0.94 });
    }
    renderMod.render();
  }

  function toggleDetails(id) {
    if (st.expandedDetails.has(id)) st.expandedDetails.delete(id);
    else st.expandedDetails.add(id);
    renderMod.render();
  }

  function toggleCardMenu(id) { st.openMenuCardId = (st.openMenuCardId === id ? null : id); renderMod.render(); }

  function markStatus(id, status) {
    st.openMenuCardId = null;
    const s = C().getState();
    const item = s.words.find(w => w.id === id);
    const curSt = normStatus(item?.status);
    const targetSt = normStatus(status);
    const nextSt = (curSt === targetSt) ? 'unreviewed' : targetSt;
    C().markItemStatus(id, nextSt);
    st.lastMarkedUndo = (nextSt === 'mastered' && item && st.vocabFilter === 'active')
      ? { id, word: item.word, prevStatus: curSt }
      : null;
    const dueAfter = C().getDueCounts();
    if (dueAfter.fixCount + dueAfter.wordCount === 0) C().markDailyTaskDone('vocab');
    const label = nextSt === 'mastered' ? '✓ 已標記為「已學會」' : nextSt === 'review' ? '↻ 已標記為「需複習」' : '↺ 已退回「未練習」';
    C().showToast(label);
    renderMod.render();
    if (window.DTSpeaking) window.DTSpeaking.render();
  }

  function undoLastMark() {
    if (!st.lastMarkedUndo) return;
    const { id, word, prevStatus } = st.lastMarkedUndo;
    st.lastMarkedUndo = null;
    C().markItemStatus(id, prevStatus || 'unreviewed');
    C().showToast(`↺ 已復原「${word}」`);
    renderMod.render();
    if (window.DTSpeaking) window.DTSpeaking.render();
  }

  function dismissUndoBanner() { st.lastMarkedUndo = null; renderMod.render(); }

  function swipeAction(id, status) {
    C().markItemStatus(id, status);
    st.swipeRevealed = false;
    if (Array.isArray(st.swipeRoundIds) && st.swipeRoundIds.length) {
      st.swipeRoundIds = st.swipeRoundIds.filter(x => x !== id);
      if (!st.swipeRoundIds.length) {
        st.swipeRoundIds = null;
        st.swipeIdx = 0;
        C().getState().vocabView = 'list';
        C().saveState();
        C().markWeekendStep?.('review', true);
        C().showToast('🎉 本輪卡片複習完成！');
      } else if (st.swipeIdx >= st.swipeRoundIds.length) {
        st.swipeIdx = 0;
      }
    } else {
      const list = getFilteredItems();
      if (list.length) st.swipeIdx = (st.swipeIdx + 1) % list.length;
      else st.swipeIdx = 0;
    }
    renderMod.render();
    if (window.DTSpeaking) window.DTSpeaking.render();
  }

  function toggleSwipeReveal() { st.swipeRevealed = !st.swipeRevealed; renderMod.render(); }

  function nextSwipe() {
    const len = getActiveSwipeDeck().length;
    if (!len) return;
    st.swipeIdx = (st.swipeIdx + 1) % len;
    st.swipeRevealed = false;
    renderMod.render();
  }

  function toggleRestockPanel() { st.showRestockPanel = !st.showRestockPanel; renderMod.render(); }

  function updateBaseVocab(val) {
    const s = C().getState();
    s.baseVocab = Math.max(0, Math.min(7000, parseInt(val, 10) || 0));
    C().saveState();
    C().renderGlobalMetrics();
    renderMod.render();
  }

  function speakSentenceFix(text, rate = 0.95, itemId = '') {
    const item = itemId ? (C().getState().words || []).find(w => w.id === itemId) : null;
    const vm = item?.voiceMeta || null;
    V().speak(text, {
      module: 'vocab',
      useGeminiTTS: false,
      voiceName: vm?.voiceName || 'Kore',
      accent: vm?.accent || 'en-US',
      stylePrompt: vm?.stylePrompt || 'friendly 30-year-old native speaker demonstrating natural spoken English',
      playbackRate: rate,
      rate
    });
  }

  function setGrammarTagFilter(tag) {
    st.grammarTagFilter = (st.grammarTagFilter === tag && tag !== 'ALL') ? 'ALL' : tag;
    if (st.grammarTagFilter !== 'ALL' && st.vocabFilter !== 'sentence_fix' && st.vocabFilter !== 'all') {
      st.vocabFilter = 'sentence_fix';
    }
    renderMod.render();
  }

  function setSourceTab(t) {
    st.sourceTab = ['real', 'daily', 'all'].includes(t) ? t : 'daily';
    if (st.vocabFilter !== 'sentence_fix') st.vocabFilter = st.sourceTab === 'all' ? 'all' : 'active';
    st.lastMarkedUndo = null;
    st.swipeRoundIds = null;
    st.swipeIdx = 0;
    st.swipeRevealed = false;
    renderMod.render();
  }

  function startSourceReview(scope = 'daily') {
    const s = C().getState();
    const pred = scope === 'daily' ? isPureDailyItem : (scope === 'real' ? isRealSourceItem : () => true);
    const pool = (s.words || []).filter(pred);
    const picked = [...pool.filter(w => normStatus(w.status) === 'review'), ...pool.filter(w => normStatus(w.status) === 'unreviewed')].slice(0, 12);
    if (!picked.length) {
      C().showToast(scope === 'real' ? '實戰收藏目前全數已學會或尚無單字！' : '目前沒有需複習或未練習的單字');
      return;
    }
    // Always switch vaultTab to 'words' so swipe deck renders even when invoked from 'srs' or Weekend modal
    st.vaultTab = 'words';
    st.sourceTab = ['daily', 'real', 'all'].includes(scope) ? scope : 'daily';
    st.vocabFilter = 'all';
    st.levelFilter = 'ALL';
    st.swipeRoundIds = picked.map(w => w.id);
    s.vocabView = 'swipe';
    st.swipeIdx = 0;
    st.swipeRevealed = false;
    C().saveState();
    renderMod.render();
    const scopeLabel = scope === 'real' ? '實戰收藏' : (scope === 'daily' ? '每日詞庫' : '全部');
    C().showToast(`已載入 ${picked.length} 張${scopeLabel}卡片（優先需複習 → 未練習）`);
  }

  function setVaultTab(t) { st.vaultTab = t || 'words'; renderMod.render(); }
  function setIdiomTagFilter(t) { st.idiomTagFilter = t || 'ALL'; renderMod.render(); }
  function setGrammarVaultTagFilter(t) { st.grammarVaultTagFilter = t || 'ALL'; renderMod.render(); }
  function setGrammarExamFilter(e) { st.grammarExamFilter = e || 'ALL'; renderMod.render(); }
  function reviewVaultItem(kind, id, passed) {
    if (kind === 'idiom') C().reviewIdiomVaultItem?.(id, passed);
    else C().reviewGrammarVaultItem?.(id, passed);
    C().showToast(passed ? '✓ 已推進間隔複習排程' : '已排入今日重新複習');
    renderMod.render();
  }
  function deleteVaultItem(kind, id) {
    if (kind === 'idiom') C().removeIdiomVaultItem?.(id);
    else C().removeGrammarVaultItem?.(id);
    C().showToast('已從詞庫移除');
    renderMod.render();
  }

  // Desktop keyboard shortcuts for Swipe Deck (blocks when ANY modal is open & respects swipeRoundIds)
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', (e) => {
      const tag = (e.target?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
      const viewVocab = document.getElementById('view-vocab');
      if (!viewVocab || viewVocab.classList.contains('hidden')) return;
      if (st.vaultTab !== 'words') return;
      if (document.querySelector?.('[id^="modal-"]:not(.hidden)')) return;
      const s = C()?.getState?.();
      if (!s || s.vocabView !== 'swipe') return;
      const deckItems = getActiveSwipeDeck();
      if (!deckItems.length) return;
      const item = deckItems[st.swipeIdx % deckItems.length];
      if (!item) return;

      if (e.key === 'ArrowLeft') { e.preventDefault(); swipeAction(item.id, 'review'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); swipeAction(item.id, 'mastered'); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); nextSwipe(); }
      else if (e.code === 'Space') {
        e.preventDefault();
        if (!st.swipeRevealed) toggleSwipeReveal();
        else V().speak(item.type === 'sentence_fix' ? item.natural : item.word, { rate: 0.93 });
      }
    });
  }

  return {
    render: renderMod.render,
    setSourceTab,
    startSourceReview,
    setVaultTab,
    setIdiomTagFilter,
    setGrammarVaultTagFilter,
    setGrammarExamFilter,
    reviewVaultItem,
    deleteVaultItem,
    speakSentenceFix,
    setVocabView,
    setGlobalMask,
    cycleGlobalMask,
    toggleSearchBar,
    toggleFilterPanel,
    setFilter,
    setLevelFilter,
    setGrammarTagFilter,
    setSearch,
    cycleCardMask,
    toggleDetails,
    toggleCardMenu,
    markStatus,
    swipeAction,
    toggleSwipeReveal,
    nextSwipe,
    toggleRestockPanel,
    updateBaseVocab,
    restockFromGemini: restockMod.restockFromGemini,
    confirmRestockPreview: restockMod.confirmRestockPreview,
    cancelRestockPreview: restockMod.cancelRestockPreview,
    toggleNormKeysBaseline: restockMod.toggleNormKeysBaseline,
    copyAllNormKeys: restockMod.copyAllNormKeys,
    setRestockTopic: restockMod.setRestockTopic,
    cancelRestock: restockMod.cancelRestock,
    dismissBackupTip: restockMod.dismissBackupTip,
    importManualJson: restockMod.importManualJson,
    openSprint5Modal: sprintQuizMod.openSprint5Modal,
    closeSprint5Modal: sprintQuizMod.closeSprint5Modal,
    setSprintMask: sprintQuizMod.setSprintMask,
    revealSprint: sprintQuizMod.revealSprint,
    pickSprintPart5: sprintQuizMod.pickSprintPart5,
    savePart5ToSRS: sprintQuizMod.savePart5ToSRS,
    sprintSpeakWordBonus: sprintQuizMod.sprintSpeakWordBonus,
    sprintCheckTypedFix: sprintQuizMod.sprintCheckTypedFix,
    answerSprint: sprintQuizMod.answerSprint,
    openQuizModal: sprintQuizMod.openQuizModal,
    closeQuizModal: sprintQuizMod.closeQuizModal,
    rerollTriplet: restockMod.rerollTriplet,
    generateTripletDialogue: restockMod.generateTripletDialogue,
    setQuizMode: sprintQuizMod.setQuizMode,
    pickQuizOption: sprintQuizMod.pickQuizOption,
    submitQuizSpell: sprintQuizMod.submitQuizSpell,
    nextQuizQ: sprintQuizMod.nextQuizQ,
    undoLastMark,
    dismissUndoBanner
  };
})();
