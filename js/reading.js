/* ============================================================================
   Dual-Track English OS v6 — DTReading Thin Facade & State Coordinator
   Composes js/reading/{lookup, exam_long, gen, actions, render_s1_s2, render_s3}.js
   ============================================================================ */
window.DTReading = (() => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;
  const SCAFFOLD_PREF_KEY = 'dt_reading_scaffold_mode_v1';

  const state = {
    entryMode: 'ai',
    aiTrack: 'IELTS',
    aiLevel: 'A2+',
    topicPref: 'auto',
    customKeyword: '',
    customSimplify: false,
    article: null,
    isDailyCustom: false,
    scaffoldMode: 'highlight',
    stage1ZhBlurred: true,
    peekedSentenceIdx: new Set(),
    shownNatZhIdx: new Set(),
    activeSentenceGloss: null,
    stage: 0,
    readStartTs: 0,
    elapsedSec: 0,
    lastWPM: 0,
    userAnswers: {},
    quizSubmitted: false,
    activeEvidence: null,
    r2sFeedback: null,
    r2sModelsUnlocked: false,
    r2sChecklist: [false, false, false, false],
    recallInputs: {},
    recallResults: {},
    showStage1Zh: false,
    stage1ZhLoading: false,
    pureReadingMode: false,
    highlightCollocations: true,
    xrayModeOn: true,
    expandedXrayKey: 0,
    xrayImitation: {},
    activeGlossaryIdx: null,
    chunkPacerMode: false,
    pacerRunning: false,
    pacerIdx: 0,
    pacerWpm: 180,
    evidenceFirstMode: false,
    clickedParas: new Set(),
    xrayRevealed: new Set(),
    microWriteOpen: false,
    microWriteText: '',
    microWriteFeedback: null,
    microWriteLoading: false,
    paraZhHelp: new Set(),
    zhHelpCount: 0
  };

  let readTimerInt = null;
  let pacerTimerInt = null;

  const _RM = window.__DTReadingModules || {};
  let _examLong = null;
  let _lookup = null;
  let _gen = null;
  let _actions = null;
  let _renderS1S2 = null;
  let _renderS3 = null;

  function stopReadTimer() {
    if (readTimerInt) { clearInterval(readTimerInt); readTimerInt = null; }
    if (pacerTimerInt) { clearInterval(pacerTimerInt); pacerTimerInt = null; state.pacerRunning = false; }
    _lookup?.stopSystemReader?.();
  }

  function formatSec(sec) {
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }

  function resolveDefaultScaffoldForLevel(level) {
    const pref = window.DTConfig?.get('UI_PREFS.defaultScaffoldMode', 'auto') || 'auto';
    if (pref !== 'auto' && ['full', 'structure', 'highlight'].includes(pref)) return pref;
    try {
      const saved = localStorage.getItem(SCAFFOLD_PREF_KEY);
      if (saved && ['full', 'structure', 'highlight'].includes(saved)) return saved;
    } catch (e) {}
    return window.DTConfig?.getLevelProfile(level)?.defaultScaffold || (level === 'A2+' ? 'full' : 'highlight');
  }

  function isWordMasteredForAutoFade(term, lemma) {
    const s = C().getState();
    const nk1 = C().normalizeKey(term);
    const nk2 = lemma ? C().normalizeKey(lemma) : '';
    return (s.words || []).some(w => w.type !== 'sentence_fix' && (w.normKey === nk1 || (nk2 && w.normKey === nk2)) && w.status === 'mastered');
  }

  function isGrammarMasteredForAutoFade(nodeId) {
    if (!nodeId || !C().getGrammarNodeState) return false;
    const st = C().getGrammarNodeState(nodeId);
    return st.status === 'output' && !st.blindspot;
  }

  function getSafeSentenceZh(s) {
    if (!s) return '';
    if (s.nat_zh) return String(s.nat_zh).trim();
    if (Array.isArray(s._litParts) && s._litParts.length) return s._litParts.join('');
    return String(s.lit_zh || '').replace(/[\/／]\s*/g, '').trim();
  }

  function loadArticle(data, dailyMode = false, skipHistory = false, existingRecId = null) {
    stopReadTimer();
    if (data && !data._examLong && Array.isArray(data.passages) && (data.examType === 'toeic_multi' || data.examType === 'ielts_long')) {
      data._examLong = true;
      if (!data.word_count) {
        data.word_count = data.passages.reduce((sum, p) => sum + (p.paragraphs || []).join(' ').split(/\s+/).filter(Boolean).length, 0);
      }
      if (!data._sentenceNotes) data._sentenceNotes = {};
    }
    const upgraded = data?._examLong ? data : _gen.normalizeCompactArticle(data);
    const pushedRecId = !skipHistory ? C().pushRecentHistory('reading', upgraded) : existingRecId;
    if (Array.isArray(upgraded?.vocab_glossary)) C().cacheVocabGlossary?.(upgraded.vocab_glossary);

    // Reset ALL per-article interactive state so nothing leaks across articles
    state.article = upgraded;
    _examLong.initForArticle(pushedRecId);
    state.isDailyCustom = dailyMode;
    const hasCompact = Array.isArray(upgraded?.sentences) && upgraded.sentences.length > 0;
    state.scaffoldMode = hasCompact ? resolveDefaultScaffoldForLevel(upgraded?.level || state.aiLevel) : 'highlight';
    state.stage1ZhBlurred = true;
    state.peekedSentenceIdx = new Set();
    state.shownNatZhIdx = new Set();
    state.activeSentenceGloss = null;
    state.stage = 1;
    state.elapsedSec = 0;
    state.lastWPM = 0;
    state.userAnswers = {};
    state.quizSubmitted = false;
    state.activeEvidence = null;
    state.r2sFeedback = null;
    state.r2sModelsUnlocked = false;
    state.r2sChecklist = [false, false, false, false];
    state.recallInputs = {};
    state.recallResults = {};
    state.showStage1Zh = false;
    state.stage1ZhLoading = false;
    state.pureReadingMode = false;
    state.highlightCollocations = true;
    state.xrayModeOn = true;
    state.xrayImitation = {};
    state.activeGlossaryIdx = null;
    state.chunkPacerMode = false;
    state.pacerRunning = false;
    state.pacerIdx = 0;
    state.evidenceFirstMode = false;
    state.clickedParas = new Set();
    state.xrayRevealed = new Set();
    state.microWriteOpen = false;
    state.microWriteText = '';
    state.microWriteFeedback = null;
    state.microWriteLoading = false;
    state.paraZhHelp = new Set();
    state.zhHelpCount = 0;
    state.expandedXrayKey = (upgraded?.xray_sentences?.length) ? 0 : null;

    state.readStartTs = Date.now();
    readTimerInt = setInterval(() => {
      state.elapsedSec = Math.floor((Date.now() - state.readStartTs) / 1000);
      const el = document.getElementById('read-timer-clock');
      if (state.article?._examLong && !state.quizSubmitted) {
        const limitSec = _examLong.getExamLongLimitSec();
        const rem = Math.max(0, limitSec - state.elapsedSec);
        if (el) { el.textContent = `⏳ ${formatSec(rem)}`; el.style.color = rem <= 60 ? '#fb7185' : 'var(--fg-soft)'; }
        const qsLen = Math.max(1, (state.article.questions || []).length);
        const avgBudget = Math.max(1, Math.round(limitSec / qsLen));
        const ratio = Math.max(0, state.elapsedSec - _examLong.getExamLongState().examLongLastAnsSec) / avgBudget;
        const bar = document.getElementById('exam-long-pacing-bar');
        const hint = document.getElementById('exam-long-pace-hint');
        const col = ratio > 1 ? '#f43f5e' : (ratio >= 0.75 ? '#f59e0b' : '#10b981');
        if (bar) { bar.style.width = `${Math.min(100, Math.round(ratio * 100))}%`; bar.style.background = col; }
        if (hint) { hint.style.color = col; hint.textContent = ratio > 1 ? '⚠ 建議先猜並做記號跳過' : (ratio >= 0.75 ? '即將超時' : '節奏良好'); }
        if (rem <= 0) _examLong.submitExamLongQuiz(true);
      } else if (el) {
        el.textContent = formatSec(state.elapsedSec);
      }
    }, 500);
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const _history = C()?.createHistoryController
    ? C().createHistoryController({
        kind: 'reading',
        onOpen: (rawData, id) => {
          const rec = (C().getRecentHistory?.('reading') || []).find(x => x.id === id);
          loadArticle(JSON.parse(JSON.stringify(rawData)), rawData.track === 'DAILY', true, id);
          C().showToast(`🕒 已載入重溫：${rec?.title || rawData.title || ''}`);
        },
        onAfterMutate: (action) => {
          render();
          if (action === 'delete') C().showToast('🗑️ 已刪除該筆精讀紀錄');
        }
      })
    : null;

  async function loadRecent(id) {
    if (_history) {
      const res = await _history.open(id);
      if (res === null) {
        const exists = (C().getRecentHistory?.('reading') || []).some(x => x.id === id);
        if (exists) C().showToast('無法讀取此紀錄內容（可能已被清理）');
      }
      return;
    }
    const list = C().getRecentHistory ? C().getRecentHistory('reading') : [];
    const rec = list.find(x => x.id === id);
    if (!rec) return;
    const rawData = C().loadRecentHistoryData ? await C().loadRecentHistoryData('reading', id) : rec.data;
    if (!rawData) { C().showToast('無法讀取此紀錄內容（可能已被清理）'); return; }
    loadArticle(JSON.parse(JSON.stringify(rawData)), rawData.track === 'DAILY', true, id);
    C().showToast(`🕒 已載入重溫：${rec.title}`);
  }

  function togglePinRecent(id) { if (_history) _history.togglePin(id); else { C().togglePinRecentHistory('reading', id); render(); } }
  function deleteRecent(id) { if (_history) _history.remove(id); else if (C().deleteRecentHistory('reading', id)) { render(); C().showToast('🗑️ 已刪除該筆精讀紀錄'); } }

  function finishBlindRead() {
    stopReadTimer();
    const secs = Math.max(5, Math.round((Date.now() - state.readStartTs) / 1000));
    state.elapsedSec = secs;
    const wc = state.article.word_count || state.article.paragraphs.map(p => p.text).join(' ').split(/\s+/).length;
    state.lastWPM = Math.round((wc / secs) * 60);
    C().recordWPM(state.lastWPM);
    state.stage = 2;
    C().showToast(`盲讀完成！本次字速 ${state.lastWPM} WPM，請完成驗收後進入精讀`);
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setStage(n) {
    _lookup.stopSystemReader();
    if (n !== 1) stopReadTimer();
    state.stage = n;
    if (n === 3) {
      if (state.lastWPM > 0) C().markDailyTaskDone('reading');
      if (state.article && !state.article._mapInputRecorded) {
        const gids = C().normalizeGrammarIds ? C().normalizeGrammarIds(state.article.grammar_ids) : [];
        if (gids.length) {
          gids.forEach(id => C().recordGrammarNodeInput?.(id, 1));
          state.article._mapInputRecorded = true;
          C().showToast(`🗺️ 已為文法地圖 [${gids.join('、')}] 累計實戰輸入 +1`);
        }
      }
    }
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function backToLanding() { stopReadTimer(); state.article = null; state.stage = 0; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function restartArticle() { if (!state.article) return; loadArticle(state.article, state.isDailyCustom, true); C().showToast('🔄 已重設本篇文章，重新開始計時盲讀'); }
  function scrollToHistory() { document.getElementById('read-history-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  function setEntryMode(m) { state.entryMode = m; render(); }
  function setAITrack(t) { state.aiTrack = t; render(); }
  function setAILevel(l) { state.aiLevel = l; render(); }
  function setTopicPref(p) { state.topicPref = p; render(); }
  function setCustomKeyword(kw) { state.customKeyword = kw; }
  function setCustomSimplify(v) { state.customSimplify = v; render(); }
  function setPureReading(v) { state.pureReadingMode = !!v; render(); }
  function toggleCollocations() { state.highlightCollocations = !state.highlightCollocations; render(); }
  function toggleXrayMode() { state.xrayModeOn = !state.xrayModeOn; render(); }
  function clearGrammarMission() { C().clearActiveGrammarMission?.(); render(); }
  function unlockR2SModels() { state.r2sModelsUnlocked = true; render(); }
  function toggleR2SCheck(idx) { if (idx >= 0 && idx < state.r2sChecklist.length) state.r2sChecklist[idx] = !state.r2sChecklist[idx]; }
  function setRecallInput(idx, val) { state.recallInputs[idx] = val; }
  function setMicroWriteText(val) { state.microWriteText = val; }
  function toggleMicroWrite() { state.microWriteOpen = !state.microWriteOpen; render(); }
  function toggleEvidenceFirst() { state.evidenceFirstMode = !state.evidenceFirstMode; state.clickedParas.clear(); render(); }
  function markParaEvidence(pId) { state.clickedParas.add(pId); render(); }
  function revealXray(idx, collapse) { if (collapse) state.xrayRevealed.delete(idx); else state.xrayRevealed.add(idx); render(); }
  function revealParaZh(pId) { if (!state.paraZhHelp.has(pId)) { state.paraZhHelp.add(pId); state.zhHelpCount += 1; } render(); }
  function setScaffoldMode(m) { if (!['full', 'structure', 'highlight'].includes(m)) return; state.scaffoldMode = m; try { localStorage.setItem(SCAFFOLD_PREF_KEY, m); } catch (e) {} render(); }
  function toggleBlurZh() { state.stage1ZhBlurred = !state.stage1ZhBlurred; if (state.stage1ZhBlurred) state.peekedSentenceIdx.clear(); render(); }
  function peekSentenceZh(sIdx) { if (state.peekedSentenceIdx.has(sIdx)) state.peekedSentenceIdx.delete(sIdx); else state.peekedSentenceIdx.add(sIdx); render(); }
  function toggleNatZh(sIdx) { if (state.shownNatZhIdx.has(sIdx)) state.shownNatZhIdx.delete(sIdx); else state.shownNatZhIdx.add(sIdx); render(); }
  function openSentenceGloss(sIdx, gIdx) {
    const g = state.article?.sentences?.[sIdx]?.glosses?.[gIdx];
    if (!g) return;
    state.activeSentenceGloss = (state.activeSentenceGloss && state.activeSentenceGloss.sIdx === sIdx && state.activeSentenceGloss.t === g.t) ? null : { sIdx, ...g };
    render();
  }
  function focusGlossaryWord(idx) {
    state.activeGlossaryIdx = idx;
    render();
    setTimeout(() => { document.getElementById(`rd-glossary-card-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50);
  }
  function selectXray(idx) {
    state.expandedXrayKey = idx;
    render();
    if (window.innerWidth < 1024) setTimeout(() => { document.getElementById('rd-xray-inspector')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 40);
  }
  function toggleChunkPacer() {
    state.chunkPacerMode = !state.chunkPacerMode;
    state.pacerIdx = 0;
    if (state.chunkPacerMode) state.pacerWpm = Math.min(260, Math.max(150, Math.round((state.lastWPM || 165) * 1.1)));
    if (!state.chunkPacerMode && pacerTimerInt) { clearInterval(pacerTimerInt); pacerTimerInt = null; state.pacerRunning = false; }
    render();
  }
  function setPacerWpm(wpm) {
    state.pacerWpm = Number(wpm) || 180;
    if (state.pacerRunning) { stepPacer(); stepPacer(); } else render();
  }
  function stepPacer() {
    if (state.pacerRunning) { clearInterval(pacerTimerInt); pacerTimerInt = null; state.pacerRunning = false; render(); return; }
    const totalChunks = (state.article?.paragraphs || []).reduce((acc, p) => acc + _renderS1S2.splitIntoSenseChunks(p.text).length, 0);
    if (!totalChunks) return;
    state.pacerRunning = true;
    const msPerChunk = Math.max(450, Math.round((5 / (state.pacerWpm / 60)) * 1000));
    pacerTimerInt = setInterval(() => {
      if (state.pacerIdx >= totalChunks - 1) { clearInterval(pacerTimerInt); pacerTimerInt = null; state.pacerRunning = false; }
      else state.pacerIdx += 1;
      render();
    }, msPerChunk);
    render();
  }
  function speakText(txt) {
    if (!txt) return;
    const rawLoc = state.article?.meta_tags?.voice_locales?.[0] || 'en-US';
    V().speak(txt, { useGeminiTTS: false, accent: V().normalizeLocale ? V().normalizeLocale(rawLoc) : rawLoc, rate: 0.96 });
  }
  function micXrayImitation(idx) {
    if (!V()?.startMic) return C().showToast('此瀏覽器不支援語音輸入');
    V().startMic({
      onResult: (t) => { const inp = document.getElementById(`xray-imit-input-${idx}`); if (inp && t) inp.value = t; },
      onError: () => C().showToast('語音辨識失敗，請再試一次')
    });
  }

  const _ctx = {
    state,
    getArticle: () => state.article,
    setArticle: (v) => { state.article = v; },
    getStage: () => state.stage,
    getUserAnswers: () => state.userAnswers,
    getQuizSubmitted: () => state.quizSubmitted,
    setQuizSubmitted: (v) => { state.quizSubmitted = Boolean(v); },
    getElapsedSec: () => state.elapsedSec,
    getLastWPM: () => state.lastWPM,
    setLastWPM: (v) => { state.lastWPM = v; },
    getSetupOpts: () => ({ aiTrack: state.aiTrack, aiLevel: state.aiLevel, topicPref: state.topicPref, customKeyword: state.customKeyword, customSimplify: state.customSimplify }),
    getCollsToDramaBusy: () => _actions.getCollsToDramaBusy(),
    stopReadTimer,
    loadArticle,
    backToLanding,
    formatSec,
    render: () => _renderS1S2.render(),
    renderExamLong: () => _examLong.renderExamLong(),
    renderStage3: () => _renderS3.renderStage3(),
    renderPreReadMapCard: () => _renderS1S2.renderPreReadMapCard(),
    splitIntoSenseChunks: (t) => _renderS1S2.splitIntoSenseChunks(t),
    isWordMasteredForAutoFade,
    isGrammarMasteredForAutoFade,
    getSafeSentenceZh,
    canExtendArticle: () => _actions.canExtendArticle(),
    findLinkedDramaRecord: () => _actions.findLinkedDramaRecord(),
    findLinkedSpeakingRecord: () => _actions.findLinkedSpeakingRecord(),
    getRenderState: () => {
      const rs = _lookup ? _lookup.getReaderState() : { ttsReaderActive: false, ttsReaderPaused: false, ttsReaderIdx: -1, ttsReaderRate: 1.0 };
      const els = _examLong ? _examLong.getExamLongState() : { strategyFlashAnswers: {}, strategyFlashSubmitted: false };
      const gs = _gen ? _gen.getGenState() : { isGenerating: false, genError: null, genElapsedSec: 0 };
      return { ...state, ...rs, ...gs, strategyFlashAnswers: els.strategyFlashAnswers, strategyFlashSubmitted: els.strategyFlashSubmitted };
    }
  };

  _examLong = _RM.examLong(_ctx);
  _lookup = _RM.lookup(_ctx);
  _gen = _RM.gen(_ctx);
  _actions = _RM.actions(_ctx);
  _renderS1S2 = _RM.renderS1S2(_ctx);
  _renderS3 = _RM.renderS3(_ctx);

  const render = () => _renderS1S2.render();
  // Stop both reading timers/pacer AND system reader when leaving Reading tab
  const stopSystemReader = () => stopReadTimer();

  return {
    clearGrammarMission, unlockR2SModels, toggleR2SCheck,
    evaluateRecallAttempt: _actions.evaluateRecallAttempt, setRecallInput, submitRecall: _actions.submitRecall, saveRecallMiss: _actions.saveRecallMiss,
    render, setEntryMode, setAITrack, setAILevel, setTopicPref, setCustomKeyword,
    togglePinRecent, deleteRecent, setCustomSimplify, setPureReading,
    generateAIArticle: _gen.generateAIArticle, cancelGeneration: _gen.cancelGeneration,
    scrollToHistory, processCustomArticle: _gen.processCustomArticle, loadRecent,
    finishBlindRead, toggleStage1Zh: _actions.toggleStage1Zh, speakText, micXrayImitation,
    setStage, backToLanding, restartArticle,
    pickAnswer: _actions.pickAnswer, submitReadingQuiz: _actions.submitReadingQuiz, locateEvidence: _actions.locateEvidence,
    micR2S: _actions.micR2S, submitR2S: _actions.submitR2S, saveR2SToSRS: _actions.saveR2SToSRS,
    saveXrayToSRS: _actions.saveXrayToSRS, submitXrayImitation: _actions.submitXrayImitation,
    saveImitationToSRS: _actions.saveImitationToSRS, saveAllCollocationsToSRS: _actions.saveAllCollocationsToSRS,
    sendCollocationsToDrama: _actions.sendCollocationsToDrama, sendToSpeakingMission: _actions.sendToSpeakingMission,
    lookupWord: _lookup.lookupWord, enhanceLookupWithAI: _lookup.enhanceLookupWithAI,
    addLookupUnified: _lookup.addLookupUnified, addLookupToVocab: _lookup.addLookupToVocab,
    saveLookupToIdiomVault: _lookup.saveLookupToIdiomVault,
    toggleCollocations, focusGlossaryWord, toggleXrayMode, selectXray, toggleXray: selectXray,
    toggleChunkPacer, revealParaZh, setPacerWpm, stepPacer,
    toggleEvidenceFirst, markParaEvidence, revealXray,
    toggleMicroWrite, setMicroWriteText, submitMicroWrite: _actions.submitMicroWrite,
    setScaffoldMode, toggleBlurZh, peekSentenceZh, toggleNatZh, openSentenceGloss,
    saveHighlightGloss: _actions.saveHighlightGloss,
    toggleSystemReader: _lookup.toggleSystemReader, toggleSystemReaderPause: _lookup.toggleSystemReaderPause,
    setSystemReaderRate: _lookup.setSystemReaderRate, stopSystemReader,
    setExamLongPassage: _examLong.setExamLongPassage, toggleExamLongDrawer: _examLong.toggleExamLongDrawer,
    setExamLongAns: _examLong.setExamLongAns, submitExamLongQuiz: _examLong.submitExamLongQuiz,
    locateExamLongEvidence: _examLong.locateExamLongEvidence, setExamLongMobileTab: _examLong.setExamLongMobileTab,
    toggleExamLongAllPassages: _examLong.toggleExamLongAllPassages, toggleExamLongGist: _examLong.toggleExamLongGist,
    showExamLongKeySentence: _examLong.showExamLongKeySentence, showExamLongBreakdown: _examLong.showExamLongBreakdown,
    explainExamLongSentence: _examLong.explainExamLongSentence, clearExamLongNote: _examLong.clearExamLongNote,
    finishExamLongReading: _examLong.finishExamLongReading, toggleExamLongFlag: _examLong.toggleExamLongFlag,
    setExamLongAttribution: _examLong.setExamLongAttribution, setStrategyFlashAns: _examLong.setStrategyFlashAns,
    submitStrategyFlash: _examLong.submitStrategyFlash
  };
})();
