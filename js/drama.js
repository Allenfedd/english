/* ============================================================================
   Dual-Track English OS v6 — Vocab Micro-Drama Facade
   Thin coordinator over js/drama/{gen, audio_acting, render}.js
   ============================================================================ */
window.DTDrama = (() => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;

  const SCENE_TAGS = [
    { id: '隨機驚喜', label: '🎲 隨機驚喜', domain: '', desc: '從全生活光譜隨機抽取情境與人設' },
    { id: '職場日常', label: '💼 職場日常', domain: 'workplace', desc: '職場溝通、同事協作與資源協調' },
    { id: '朋友與生活', label: '🍻 朋友與生活', domain: 'slang', desc: '朋友聚餐、合租室友與日常吐槽' },
    { id: '服務與旅遊', label: '✈️ 服務與旅遊', domain: 'slang', desc: '咖啡廳、診所、機場、租車與櫃檯交涉' },
    { id: '文化與跨世代', label: '🏡 文化與跨世代', domain: 'culture', desc: '社區鄰里、老店、校園與跨世代互動' }
  ];

  const LEVEL_SPECS = {
    'A2+': { wordCount: 2, turns: '4', wordsRange: '50-70', durationLabel: '20–30 秒' },
    B1: { wordCount: 3, turns: '6', wordsRange: '80-110', durationLabel: '30–40 秒' },
    B2: { wordCount: 4, turns: '8', wordsRange: '130-170', durationLabel: '50–70 秒' },
    C1: { wordCount: 5, turns: '8-10', wordsRange: '180-250', durationLabel: '75–100 秒' }
  };

  const EXT_TURN_SPECS = {
    'A2+': { turns: '6', wordsRange: '80-110' },
    B1: { turns: '8', wordsRange: '130-160' },
    B2: { turns: '10', wordsRange: '160-220' },
    C1: { turns: '10', wordsRange: '200-250' }
  };

  const st = {
    dramaMode: 'sitcom',
    selectedScene: SCENE_TAGS[0].id,
    selectedLevel: 'A2+',
    practiceMode: 'broadcast',
    episode: null,
    episodeByMode: { single: null, sitcom: null },
    condExpanded: { single: true, sitcom: true },
    showZh: true,
    isGenerating: false,
    genElapsedSec: 0,
    genTimer: null,
    genAbortCtrl: null,
    genError: null,
    isPlaying: false,
    isPaused: false,
    playMode: '',
    playRoundLabel: '',
    playProgressPct: 0,
    playLineCounter: '',
    activeTurnIdx: -1,
    useGeminiAudio: false,
    isGeminiCached: false,
    isUpgradingAudio: false,
    dramaTtsError: null,
    dramaTtsElapsed: 0,
    actingTier: 'L1',
    actingIdx: 0,
    waitingForUser: false,
    actingComplete: false,
    actingPeek: false,
    actingTimer: null,
    hitTargetWords: new Set(),
    hitTargetIdioms: new Set(),
    actingLog: [],
    customTargets: [],
    targetCursor: 0,
    externalConfig: null,
    activeBonusIdiom: null,
    isMicActive: false,
    spaceHoldActive: false,
    l3Feedback: null,
    showSequelComposer: false,
    sequelTwistInput: ''
  };

  const ctx = {
    C, V, st, SCENE_TAGS, LEVEL_SPECS, EXT_TURN_SPECS,
    openModal: () => openModal(),
    render: () => renderMod.render(),
    clearActingTimer: () => broadcastMod.clearActingTimer(),
    stopPlayback: () => broadcastMod.stopPlayback(),
    accentOf: (k) => broadcastMod.accentOf(k),
    dramaVoiceOpts: (k, e, r) => broadcastMod.dramaVoiceOpts(k, e, r),
    resetActingState: () => actingMod.resetActingState(),
    checkDramaAudioCache: () => broadcastMod.checkDramaAudioCache(),
    pickTargetWords: (lv) => genMod.pickTargetWords(lv)
  };

  const mods = window.__DTDramaModules || {};
  const genMod = mods.gen(ctx);
  const broadcastMod = mods.broadcast(ctx);
  const actingMod = mods.acting(ctx);
  const renderMod = mods.render(ctx);

  let _historyCtrl = null;
  function getHistoryCtrl() {
    if (!_historyCtrl && C()?.createHistoryController) {
      _historyCtrl = C().createHistoryController({
        kind: 'drama',
        onOpen: (rawData, id, rec) => {
          broadcastMod.stopPlayback();
          st.episode = JSON.parse(JSON.stringify(rawData));
          st.episode._isPreset = false;
          st.dramaMode = st.episode.mode === 'sitcom' ? 'sitcom' : 'single';
          st.episodeByMode[st.dramaMode] = st.episode;
          st.condExpanded[st.dramaMode] = false;
          st.showSequelComposer = false;
          st.sequelTwistInput = '';
          st.genError = null;
          actingMod.resetActingState();
          broadcastMod.checkDramaAudioCache();
          C().showToast(`已載入歷史劇本：${rec?.title || st.episode.episode_title || ''}`);
          renderMod.render();
        },
        onAfterMutate: () => renderMod.render()
      });
    }
    return _historyCtrl;
  }

  function openModal() {
    C().hideToast?.();
    const modal = document.getElementById('modal-drama');
    if (!modal) return;
    modal.classList.remove('hidden');
    if (!st.episode) st.condExpanded[st.dramaMode] = true;
    actingMod.bindDramaSpaceKey();
    renderMod.render();
  }

  function closeModal() {
    C().hideToast?.();
    broadcastMod.cancelTtsUpgrade(true);
    broadcastMod.stopPlayback();
    if (st.isMicActive) {
      V().stopGeminiMic?.();
      V().stopMic?.();
      st.isMicActive = false;
    }
    st.spaceHoldActive = false;
    st.activeBonusIdiom = null;
    actingMod.unbindDramaSpaceKey();
    genMod.cancelGeneration(true);
    const modal = document.getElementById('modal-drama');
    if (modal) modal.classList.add('hidden');
  }

  function setDramaMode(m) {
    if (m === st.dramaMode) return;
    broadcastMod.stopPlayback();
    st.episodeByMode[st.dramaMode] = st.episode;
    st.dramaMode = m;
    st.episode = st.episodeByMode[m] || null;
    if (!st.episode) st.condExpanded[m] = true;
    st.genError = null;
    actingMod.resetActingState();
    broadcastMod.checkDramaAudioCache();
    renderMod.render();
  }

  function toggleCondExpanded() {
    st.condExpanded[st.dramaMode] = !st.condExpanded[st.dramaMode];
    renderMod.render();
  }

  function setScene(sceneId) {
    st.selectedScene = sceneId;
    renderMod.render();
  }

  function setLevel(lv) {
    st.selectedLevel = lv;
    renderMod.render();
  }

  function setPracticeMode(pm) {
    broadcastMod.stopPlayback();
    st.practiceMode = pm;
    if (pm === 'acting') actingMod.resetActingState();
    renderMod.render();
  }

  function toggleZh() {
    st.showZh = !st.showZh;
    renderMod.render();
  }

  function resetSeason() {
    const s = C().getState();
    s.sitcomHistory = [];
    C().saveState();
    C().showToast('已開啟全新一季，連續劇角色故事線已重置');
    renderMod.render();
  }

  function scrollToHistory() {
    const el = document.getElementById('drama-history-section');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function loadRecent(id) {
    const ctrl = getHistoryCtrl();
    if (ctrl) return ctrl.open(id);
    const rec = C().getRecentHistory('drama').find(x => x.id === id);
    if (!rec) return;
    const rawData = C().loadRecentHistoryData ? await C().loadRecentHistoryData('drama', id) : rec.data;
    if (!rawData) return;
    broadcastMod.stopPlayback();
    st.episode = JSON.parse(JSON.stringify(rawData));
    st.episode._isPreset = false;
    st.dramaMode = st.episode.mode === 'sitcom' ? 'sitcom' : 'single';
    st.episodeByMode[st.dramaMode] = st.episode;
    st.condExpanded[st.dramaMode] = false;
    st.showSequelComposer = false;
    st.sequelTwistInput = '';
    st.genError = null;
    actingMod.resetActingState();
    broadcastMod.checkDramaAudioCache();
    C().showToast(`已載入歷史劇本：${rec.title}`);
    renderMod.render();
  }

  function togglePinRecent(id) {
    const ctrl = getHistoryCtrl();
    if (ctrl) return ctrl.togglePin(id);
    const pinned = C().togglePinRecentHistory('drama', id);
    C().showToast(pinned ? '已置頂保留此劇本' : '已取消置頂');
    renderMod.render();
  }

  function deleteRecent(id) {
    const ctrl = getHistoryCtrl();
    if (ctrl) return ctrl.remove(id);
    C().deleteRecentHistory('drama', id);
    C().showToast('已刪除此微短劇紀錄');
    renderMod.render();
  }

  function toggleBonusPopover(idx) {
    const item = st.episode?.bonus_idioms?.[idx];
    if (!item) return;
    st.activeBonusIdiom = (st.activeBonusIdiom && st.activeBonusIdiom.phrase === item.phrase) ? null : item;
    renderMod.render();
  }

  function closeBonusPopover() {
    st.activeBonusIdiom = null;
    renderMod.render();
  }

  function openSequelComposer() {
    if (!st.episode || !st.episode._isExtension) return;
    st.showSequelComposer = !st.showSequelComposer;
    renderMod.render();
    if (st.showSequelComposer) setTimeout(() => document.getElementById('drama-sequel-twist')?.focus(), 30);
  }

  function closeSequelComposer() {
    st.showSequelComposer = false;
    st.sequelTwistInput = '';
    renderMod.render();
  }

  function updateSequelTwist(val) {
    st.sequelTwistInput = String(val || '');
  }

  return {
    clearGrammarMission: () => { C().clearActiveGrammarMission?.(); renderMod.render(); },
    flipPerspectiveReplay: genMod.flipPerspectiveReplay,
    openSequelComposer,
    closeSequelComposer,
    updateSequelTwist,
    continueExtensionEpisode: genMod.continueExtensionEpisode,
    openModal,
    closeModal,
    stopPlayback: broadcastMod.stopPlayback,
    setDramaMode,
    toggleCondExpanded,
    setScene,
    setLevel,
    setPracticeMode,
    toggleZh,
    resetSeason,
    scrollToHistory,
    rerollTargetWords: genMod.rerollTargetWords,
    swapTargetWord: genMod.swapTargetWord,
    loadRecent,
    togglePinRecent,
    deleteRecent,
    generateEpisode: genMod.generateEpisode,
    cancelGeneration: genMod.cancelGeneration,
    playSinglePass: broadcastMod.playSinglePass,
    playCommute3Rounds: broadcastMod.playCommute3Rounds,
    togglePausePlayback: broadcastMod.togglePausePlayback,
    resetPlayback: broadcastMod.resetPlayback,
    upgradeToGeminiAudio: broadcastMod.upgradeToGeminiAudio,
    cancelTtsUpgrade: broadcastMod.cancelTtsUpgrade,
    speakLine: broadcastMod.speakLine,
    setActingTier: actingMod.setActingTier,
    startActing: actingMod.startActing,
    replayLastRoleA: actingMod.replayLastRoleA,
    toggleActingPeek: actingMod.toggleActingPeek,
    micRoleB: actingMod.micRoleB,
    submitRoleBInput: actingMod.submitRoleBInput,
    skipBonusImprov: actingMod.skipBonusImprov,
    generateFromExternal: genMod.generateFromExternal,
    clearExternalConfig: genMod.clearExternalConfig,
    toggleBonusPopover,
    closeBonusPopover,
    speakText: broadcastMod.speakText,
    saveL3RewriteToSRS: actingMod.saveL3RewriteToSRS,
    saveCoreIdiomToVault: actingMod.saveCoreIdiomToVault,
    render: renderMod.render
  };
})();
