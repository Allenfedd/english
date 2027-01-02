/* ============================================================================
   Dual-Track English OS v6 — Grammar Lab Facade
   Thin coordinator over js/grammar/{engines, render}.js
   ============================================================================ */
window.DTGrammar = (() => {
  const C = () => window.DTCore;
  const D = () => window.DTData;
  const V = () => window.DTVoice;
  const LESSONS = window.DTGrammarLessons || {};

  const st = {
    activeTab: 'map',
    mapFilter: 'ALL',
    selectedNodeId: 'G01',
    microExpanded: false,
    focusedMicroId: null,
    nodeQuizState: {},
    selectedTag: '#詞性與語態',
    isGeneratingAI: false,
    aiAbortCtrl: null,
    aiError: null,
    aiLastAction: '',
    isListeningMic: false,
    drillItems: [],
    drillIdx: 0,
    drillPicked: null,
    drillTimed: true,
    drillSec: 15,
    drillTimer: null,
    drillQuestionStartTs: Date.now(),
    drillScore: 0,
    drillHintShown: false,
    surgeryMode: 'spot',
    surgeryIdx: 0,
    surgeryInput: '',
    surgeryResult: null,
    surgeryHintShown: false,
    customSurgeryList: { spot: [], combine: [] },
    dailyPackDrills: [],
    dailyDrillAnswers: {},
    dailyDrillResults: {}
  };

  const ctx = {
    C, D, V, st, LESSONS,
    render: () => renderMod.render(),
    getNodeEnrichment: (node) => enginesMod.getNodeEnrichment(node),
    getSurgeryList: () => enginesMod.getSurgeryList()
  };

  const mods = window.__DTGrammarModules || {};
  const enginesMod = mods.engines(ctx);
  const renderMod = mods.render(ctx);

  function open(tab = 'map', focusTag = null) {
    C().hideToast?.();
    const reqTab = tab === 'lessons' ? 'map' : (tab || 'map');
    st.activeTab = ['map', 'drill', 'surgery', 'radar'].includes(reqTab) ? reqTab : 'map';
    const resolvedFocusId = focusTag && !C().isValidGrammarId?.(focusTag)
      ? (C().resolveGrammarIdFromTagOrText?.(focusTag, '') || '')
      : '';
    const effectiveFocus = C().isValidGrammarId?.(focusTag) ? focusTag : resolvedFocusId;
    if (effectiveFocus && C().isValidGrammarId?.(effectiveFocus)) {
      const nid = String(effectiveFocus).trim().toUpperCase();
      const targetNode = C().getGrammarNodeById?.(nid) || C().getGrammarNode?.(nid);
      if (targetNode?.track === 'micro') {
        st.microExpanded = true;
        st.focusedMicroId = nid;
        if (st.activeTab === 'drill') enginesMod.startDrill(nid, false);
      } else {
        st.focusedMicroId = null;
        st.selectedNodeId = nid;
        C().markGrammarNodeConcept?.(nid);
        if (st.activeTab === 'drill') enginesMod.startDrill(nid, false);
      }
      if (focusTag && LESSONS[focusTag]) st.selectedTag = focusTag;
    } else {
      if (focusTag && LESSONS[focusTag]) st.selectedTag = focusTag;
      if (st.activeTab === 'drill') enginesMod.startDrill(focusTag || 'ALL', false);
    }
    const modal = document.getElementById('modal-grammar');
    if (modal) {
      modal.classList.remove('hidden');
      modal.style.display = 'flex';
    }
    enginesMod.loadDailyPackDrills().then(() => renderMod.render());
    renderMod.render();
  }

  function close() {
    C().hideToast?.();
    enginesMod.clearDrillTimer();
    enginesMod.cancelAI(true);
    if (st.isListeningMic) {
      V()?.stopMic?.();
      st.isListeningMic = false;
    }
    const modal = document.getElementById('modal-grammar');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = '';
    }
    if (C().getState().activeTab === 'today') window.DTSpeaking?.render?.();
  }

  function jumpToLinkedRef(mod, index = 0) {
    close();
    const idx = Math.max(0, Number(index) || 0);
    if (mod === 'drama') {
      window.DTDrama?.openModal?.();
      return;
    }
    if (mod === 'listening') {
      window.DTApp?.switchTab?.('listening');
      if (idx > 0) setTimeout(() => document.querySelector(`[data-seg-idx="${idx}"]`)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }), 80);
      return;
    }
    window.DTApp?.switchTab?.('reading');
    if (idx > 0) setTimeout(() => document.querySelector(`[data-sent-idx="${idx}"]`)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }), 80);
  }

  function setTab(tab) {
    enginesMod.clearDrillTimer();
    st.aiError = null;
    st.activeTab = tab;
    if (tab === 'drill' && !st.drillItems.length) enginesMod.startDrill(st.selectedTag, true);
    renderMod.render();
  }

  function selectTag(tag) {
    st.selectedTag = tag;
    st.aiError = null;
    C().markGrammarLessonRead(tag);
    renderMod.render();
  }

  function speakExample(text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    window.DTVoice?.speak?.(clean, { useGeminiTTS: false, rate: 0.96 });
  }

  function toggleDrillHint() { st.drillHintShown = !st.drillHintShown; renderMod.render(); }
  function toggleSurgeryHint() { st.surgeryHintShown = !st.surgeryHintShown; renderMod.render(); }
  function setMapFilter(f) { st.mapFilter = f || 'ALL'; renderMod.render(); }
  function selectMapNode(nodeId) { st.selectedNodeId = nodeId; C().markGrammarNodeConcept?.(nodeId); renderMod.render(); }
  function setSurgeryInput(v) { st.surgeryInput = v; }

  function answerMapNodeQuiz(nodeId, picked) {
    const node = C().getGrammarNodeById?.(nodeId) || C().getGrammarNode?.(nodeId);
    if (!node || !node.quiz) return;
    const correct = picked === node.quiz.ans;
    st.nodeQuizState[nodeId] = { picked, correct };
    C().setGrammarNodeBlindspot?.(nodeId, !correct);
    renderMod.render();
  }

  function launchMissionToModule(nodeId, targetModule) {
    const node = C().getGrammarNodeById?.(nodeId) || C().getGrammarNode?.(nodeId);
    if (!node) return;
    C().markGrammarNodeConcept?.(node.id);
    C().setActiveGrammarMission?.({
      nodeId: node.id,
      title: node.title,
      formula: node.formula,
      targetModule
    });
    close();
    if (targetModule === 'reading') {
      window.DTApp?.switchTab?.('reading');
      setTimeout(() => window.DTReading?.generateAIArticle?.({ fromMission: true }), 80);
    } else if (targetModule === 'listening') {
      window.DTApp?.switchTab?.('listening');
      setTimeout(() => window.DTListening?.generateExamListening?.({ fromMission: true }), 80);
    } else if (targetModule === 'drama') {
      if (window.DTDrama?.generateFromExternal) {
        window.DTDrama.generateFromExternal({
          targetGrammar: `[${node.id}] ${node.title} (${node.formula})`,
          targetGrammarNodeId: node.id,
          sourceLabel: `文法總地圖 · ${node.id}`
        });
      } else {
        C().showToast('微短劇模組尚未就緒');
      }
    }
  }

  function sendWeaknessToDrama(tag) {
    if (!window.DTDrama?.generateFromExternal) {
      C().showToast('微短劇模組尚未就緒');
      return;
    }
    const lesson = LESSONS[tag] || null;
    close();
    window.DTDrama.generateFromExternal({
      targetGrammar: `${tag}${lesson?.title ? `（${lesson.title}）` : ''}`,
      sourceLabel: `文法弱點雷達 · ${tag}`
    });
  }

  return {
    LESSONS,
    open,
    close,
    setMapFilter,
    selectMapNode,
    answerMapNodeQuiz,
    launchMissionToModule,
    getHomePreview: enginesMod.getHomePreview,
    cancelAI: enginesMod.cancelAI,
    retryLastAI: enginesMod.retryLastAI,
    setTab,
    selectTag,
    practiceFixInSurgery: enginesMod.practiceFixInSurgery,
    drillFromRealFix: enginesMod.drillFromRealFix,
    micSurgeryInput: enginesMod.micSurgeryInput,
    generateAINodeRefresh: enginesMod.generateAINodeRefresh,
    speakExample,
    toggleDrillHint,
    toggleSurgeryHint,
    startDrill: enginesMod.startDrill,
    generateAIDrill: enginesMod.generateAIDrill,
    toggleDrillTimed: enginesMod.toggleDrillTimed,
    pickDrillAnswer: enginesMod.pickDrillAnswer,
    nextDrill: enginesMod.nextDrill,
    saveDrillToSRS: enginesMod.saveDrillToSRS,
    setSurgeryMode: enginesMod.setSurgeryMode,
    setSurgeryInput,
    nextSurgery: enginesMod.nextSurgery,
    submitSurgery: enginesMod.submitSurgery,
    saveSurgeryToSRS: enginesMod.saveSurgeryToSRS,
    generateAISurgery: enginesMod.generateAISurgery,
    sendWeaknessToDrama,
    submitDailyDrillChoose: enginesMod.submitDailyDrillChoose,
    submitDailyDrillText: enginesMod.submitDailyDrillText,
    jumpToLinkedRef,
    render: renderMod.render
  };
})();
