/* ============================================================================
   Dual-Track English OS v6 — Module 1: Speaking & Today Home Facade
   Thin coordinator over js/speaking/{home_render, quest_render, quest, custom_drills}.js
   ============================================================================ */
window.DTSpeaking = (() => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;
  const D = () => window.DTData;

  const S3_STARTER_POOLS = {
    A: ['In my case…', "From what I've seen…", 'The main thing for me is…', 'What stands out to me is…', 'Looking at it simply…'],
    B: ['That makes sense—though…', 'I see what you mean, and…', 'True, especially when…', "I'm partly with you there, except…", 'One angle to add is…'],
    C: ['Give me a second to think…', 'Good question—let me break it down…', 'Off the top of my head…', 'How should I put this…', "That's a tough one—maybe…"]
  };

  const RAPID_PROMPTS = [
    'What is one decision you made this week that saved you time?',
    'Would you rather work remotely or in an office? Give one reason.',
    'Tell me about a skill you are currently trying to improve.',
    'What makes a meeting productive in your opinion?',
    'How do you usually handle tight deadlines?',
    'Describe your favorite place to unwind after work.',
    'Why is lifelong learning important in your field?',
    'What is one small habit that keeps you focused?',
    'If you could change one thing about daily commuting, what would it be?',
    'What advice would you give someone starting in your role?'
  ];

  const st = {
    activeQuestOpen: false,
    activeChunkPreview: null,
    activeFocusWord: null,
    homeGrammarPick: null,
    homeQuizOpen: false,
    homeNodeQuizPicked: null,
    currentStage: 1,
    s2Selected: [],
    s2ShowAnswer: false,
    s2HintCount: 0,
    s3Turn: 1,
    s3Messages: [],
    s3PendingFix: null,
    s3Ideas: [],
    s3FixesCollected: [],
    s3Settled: false,
    s3SettlementData: null,
    s3HitTargets: new Set(),
    s3StarterChips: [],
    sessionMissionKey: null,
    customAbortCtrl: null,
    customPrefill: null,
    lastPrefilledByReading: false,
    focusWordRevealed: false,
    s1PassCount: 0,
    s3AiEndedAt: 0,
    s3LastLatencyMs: null,
    s3RingLeft: 0,
    s3RingTimer: null,
    drillModalMode: null,
    rapidIdx: 0,
    rapidAnswers: [],
    rapidStartTs: 0,
    fluencyRound: 1,
    fluencySecLeft: 240,
    fluencyRunning: false,
    fluencyTimerInt: null,
    fluencyTopic: 'Describe a challenge you solved recently and what you learned from it.'
  };

  const ctx = {
    C, V, D, st, S3_STARTER_POOLS, RAPID_PROMPTS,
    render: () => render(),
    getDefaultCefrLevel: () => questMod.getDefaultCefrLevel(),
    getS3LearnedTargets: () => questMod.getS3LearnedTargets(),
    getActiveMission: () => questMod.getActiveMission(),
    pickStage3Starters: () => questMod.pickStage3Starters(),
    resetStage3: () => questMod.resetStage3(),
    speakStage3Line: (t, r, c) => questMod.speakStage3Line(t, r, c),
    loadRecent: (id) => loadRecent(id)
  };

  const mods = window.__DTSpeakingModules || {};
  const questMod = mods.quest(ctx);
  const customMod = mods.customDrills(ctx);
  const homeRenderMod = mods.homeRender(ctx);
  const questRenderMod = mods.questRender(ctx);

  let _historyCtrl = null;
  function getHistoryCtrl() {
    if (!_historyCtrl && C()?.createHistoryController) {
      _historyCtrl = C().createHistoryController({
        kind: 'speaking',
        onOpen: (rawData, id, rec) => {
          const s = C().getState();
          s.customMission = JSON.parse(JSON.stringify(rawData));
          s.stageDone = { 1: false, 2: false, 3: false };
          st.activeChunkPreview = null;
          C().saveState();
          st.s2Selected = [];
          st.s2ShowAnswer = false;
          st.s2HintCount = 0;
          questMod.resetStage3();
          st.activeQuestOpen = true;
          st.currentStage = 1;
          render();
          C().showToast(`已載入情境：「${rec?.title || rawData.title || ''}」`);
        },
        onAfterMutate: (action) => {
          render();
          if (action === 'delete') C().showToast('🗑️ 已刪除該筆口說紀錄');
        }
      });
    }
    return _historyCtrl;
  }

  function render() {
    const root = document.getElementById('view-today');
    if (!root) return;
    const s = C().getState();
    const m = questMod.getActiveMission();
    if (!m) return;
    if (!st.activeQuestOpen) {
      homeRenderMod.renderHomeView(root, s, m);
    } else {
      questRenderMod.renderQuestView(root, s, m);
    }
  }

  function openQuest(stageNum) {
    st.activeQuestOpen = true;
    if (stageNum) st.currentStage = stageNum;
    if (!st.s3Messages.length) questMod.resetStage3();
    else if (stageNum === 3) questMod.pickStage3Starters();
    render();
  }

  function closeQuest() {
    V().stopAll();
    customMod.stopTimers();
    st.activeQuestOpen = false;
    render();
  }

  function goStage(n) {
    V().stopAll();
    if (n !== 3 && st.s3RingTimer) { clearInterval(st.s3RingTimer); st.s3RingTimer = null; st.s3RingLeft = 0; }
    st.currentStage = n;
    if (n === 3 && !st.s3Messages.length) questMod.resetStage3();
    else if (n === 3) questMod.pickStage3Starters();
    render();
  }

  function swapHomeDiversity() { C().swapHomeDiversityPreview?.(); render(); }
  function toggleHomeQuiz() { st.homeQuizOpen = !st.homeQuizOpen; render(); }

  function pickHomeNodeQuiz(nodeId, picked, ans) {
    const correct = picked === ans;
    st.homeNodeQuizPicked = { nodeId, picked, correct };
    if (correct) C().recordGrammarNodeInput?.(nodeId, 1);
    else C().setGrammarNodeBlindspot?.(nodeId, true);
    render();
  }

  function pickHomeGrammarCheck(tag, picked, ans) {
    const correct = picked === ans;
    st.homeGrammarPick = { tag, picked, correct };
    C().recordGrammarAttempt?.(tag, correct);
    render();
  }

  function previewFocusWord(word) {
    st.activeFocusWord = (st.activeFocusWord === word ? null : word);
    st.focusWordRevealed = st.activeFocusWord !== null;
    V().speak(word, { useGeminiTTS: false, rate: 0.94 });
    render();
  }

  function revealFocusWord() { st.focusWordRevealed = true; render(); }
  function resetS1Pass() { st.s1PassCount = 0; render(); }

  function micStage2OralFirst() {
    V().startMic({
      onStart: () => C().showToast('先看中文提示直接用英文說一遍...'),
      onResult: (t) => C().showToast(`已辨識："${t}" — 現在拼積木核對語序！`)
    });
  }

  function previewChunk(ch, accent) {
    V().speak(ch, { accent: accent || 'en-US', rate: 0.94 });
    st.activeChunkPreview = (st.activeChunkPreview === ch ? null : ch);
    render();
  }

  function closeChunkPreview() { st.activeChunkPreview = null; render(); }

  async function loadRecent(id) {
    const ctrl = getHistoryCtrl();
    if (ctrl) return ctrl.open(id);
    const rec = C().getRecentHistory('speaking').find(x => x.id === id);
    if (!rec) return;
    const rawData = C().loadRecentHistoryData ? await C().loadRecentHistoryData('speaking', id) : rec.data;
    if (!rawData) return;
    const s = C().getState();
    s.customMission = JSON.parse(JSON.stringify(rawData));
    s.stageDone = { 1: false, 2: false, 3: false };
    st.activeChunkPreview = null;
    C().saveState();
    st.s2Selected = [];
    st.s2ShowAnswer = false;
    st.s2HintCount = 0;
    questMod.resetStage3();
    st.activeQuestOpen = true;
    st.currentStage = 1;
    render();
    C().showToast(`已載入情境：「${rec.title}」`);
  }

  function togglePinRecent(id) {
    const ctrl = getHistoryCtrl();
    if (ctrl) return ctrl.togglePin(id);
    C().togglePinRecentHistory('speaking', id);
    render();
  }

  function deleteRecent(id) {
    const ctrl = getHistoryCtrl();
    if (ctrl) return ctrl.remove(id);
    if (C().deleteRecentHistory('speaking', id)) {
      render();
      C().showToast('🗑️ 已刪除該筆口說紀錄');
    }
  }

  return {
    render,
    previewChunk,
    previewFocusWord,
    revealFocusWord,
    resetS1Pass,
    micStage2OralFirst,
    openDrill: customMod.openDrill,
    closeDrill: customMod.closeDrill,
    micRapidAnswer: customMod.micRapidAnswer,
    nextRapidQuestion: customMod.nextRapidQuestion,
    toggleFluencyTimer: customMod.toggleFluencyTimer,
    nextFluencyRound: customMod.nextFluencyRound,
    stopTimers: customMod.stopTimers,
    swapHomeDiversity,
    toggleHomeQuiz,
    pickHomeNodeQuiz,
    pickHomeGrammarCheck,
    closeChunkPreview,
    saveTeacherPick: customMod.saveTeacherPick,
    loadRecent,
    togglePinRecent,
    deleteRecent,
    openQuest,
    closeQuest,
    goStage,
    speakStage3Line: questMod.speakStage3Line,
    micShadowStage1: questMod.micShadowStage1,
    completeStage1: questMod.completeStage1,
    s2Add: questMod.s2Add,
    s2Remove: questMod.s2Remove,
    s2Clear: questMod.s2Clear,
    s2ToggleAnswer: questMod.s2ToggleAnswer,
    s2HintNext: questMod.s2HintNext,
    s2ApplyAnswer: questMod.s2ApplyAnswer,
    completeStage2: questMod.completeStage2,
    toggleMsgZh: questMod.toggleMsgZh,
    requestStarterChunks: questMod.requestStarterChunks,
    insertStarter: questMod.insertStarter,
    micStage3Input: questMod.micStage3Input,
    sendStage3: questMod.sendStage3,
    savePendingFixToSRS: questMod.savePendingFixToSRS,
    runRespeakMic: questMod.runRespeakMic,
    checkRespeakTyped: questMod.checkRespeakTyped,
    overrideRespeak: questMod.overrideRespeak,
    skipRespeak: questMod.skipRespeak,
    saveSelectedSettlementFixes: questMod.saveSelectedSettlementFixes,
    restartStage3: questMod.restartStage3,
    playStage3FullReplay: questMod.playStage3FullReplay,
    openCustomModal: customMod.openCustomModal,
    openCustomFromReading: customMod.openCustomFromReading,
    fillCustomPreset: customMod.fillCustomPreset,
    generateCustomScenario: customMod.generateCustomScenario,
    cancelCustomScenario: customMod.cancelCustomScenario,
    clearCustomMission: customMod.clearCustomMission,
    switchDayMode: customMod.switchDayMode
  };
})();
