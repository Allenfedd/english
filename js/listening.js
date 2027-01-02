/* ============================================================================
   Dual-Track English OS v6 — DTListening Thin Facade & State Coordinator
   Composes js/listening/{gen, exam_long, render_s1_s2, render_s3}.js
   ============================================================================ */
window.DTListening = (() => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;

  const state = {
    setupMode: null,
    examTrack: 'TOEIC',
    examLevel: 'A2+',
    casualLength: 'medium',
    topicPref: 'auto',
    customKeyword: '',
    practicePauseMode: false,
    pack: null,
    stage: 0,
    preCountdown: 15,
    preTotalSec: 15,
    highlightedStems: {},
    currentSegIdx: 0,
    totalSegs: 0,
    userAnswers: {},
    postBufferSec: 0,
    isPaused: false,
    pauseUsedCount: 0,
    showSignpost: true,
    showTrap: true,
    showParaphrase: true,
    playingSegId: null,
    part5MicroQuizState: {},
    stage1Predictions: {},
    revealedSegs: new Set(),
    zhRevealedSegs: new Set(),
    segLastRate: {},
    segDiagDone: {},
    realLifeRevealed: new Set(),
    dictationSegIdx: 0,
    dictationInput: '',
    dictationResult: null,
    clozeInputs: {},
    clozeResults: {},
    expandedInsights: new Set(),
    selectedSegVocab: {},
    openSegMenuId: null,
    stage3SubTab: 'segments',
    useGeminiAudio: false,
    isGeminiCached: false,
    ttsError: null
  };

  let preTimerInt = null;
  let postBufferInt = null;

  const _LM = window.__DTListeningModules || {};
  let _examLong = null;
  let _gen = null;
  let _renderS1S2 = null;
  let _renderS3 = null;

  function getPaceSpec() {
    const pace = C().getState().listeningPace || 'normal';
    const curLvl = state.pack?.level || state.examLevel;
    if (pace === 'slow' || (curLvl === 'A2+' && pace === 'normal')) {
      return { id: 'slow', label: '清晰偏慢', rate: 0.88, styleHint: 'overall slow and clear speed' };
    }
    if (pace === 'fast') return { id: 'fast', label: '實戰微快', rate: 1.09, styleHint: 'overall fast native speed' };
    return { id: 'normal', label: '自然常速', rate: 0.98, styleHint: 'overall natural speed' };
  }

  function buildDialogueSpec(targetPack) {
    const p = targetPack || state.pack;
    if (!p) return null;
    const speakers = p.speakers || {};
    const speakerKeys = Object.keys(speakers);
    if (speakerKeys.length !== 2 || (p.segments || []).length < 2) return null;
    const pace = getPaceSpec();
    return {
      module: 'listening',
      speakers: speakerKeys.map((k, idx) => {
        const spk = speakers[k] || {};
        const cast = spk.casting || {};
        return {
          alias: k,
          voiceName: cast.voiceName || (idx % 2 === 0 ? 'Kore' : 'Puck'),
          accent: cast.accent || spk.accent || 'en-US',
          style: cast.styleBase ? `${cast.styleBase}, ${pace.styleHint}` : pace.styleHint
        };
      }),
      turns: p.segments.map(seg => ({ speaker: seg.speaker, text: seg.text })),
      playbackRate: pace.rate
    };
  }

  // Shared TTS upgrade controller from DTVoice (eliminates duplicated polling & abort glue)
  const _ttsUpgrade = V()?.createTtsUpgradeController
    ? V().createTtsUpgradeController({
        getSpec: () => buildDialogueSpec(state.pack),
        onStart: () => { state.ttsError = null; render(); },
        onTick: (sec) => {
          const btn = document.getElementById('btn-listen-tts-upgrade');
          if (btn) btn.textContent = `生成真人音軌中... ${sec}s`;
        },
        onSuccess: () => {
          state.isGeminiCached = true;
          state.useGeminiAudio = true;
          state.ttsError = null;
          if (state.pack) C().markRecentAudioCached?.('listening', state.pack.title);
          C().showToast('已升級為 Gemini 真人雙人音軌（可點播放或重播切換）');
          render();
        },
        onError: (errMsg) => { state.ttsError = new Error(errMsg || '真人音軌生成未成功'); render(); },
        onUnavailable: (msg) => { state.ttsError = new Error(msg); render(); },
        onCancel: () => render()
      })
    : null;

  function cancelTtsUpgrade() {
    _ttsUpgrade?.cancel?.(true);
    render();
  }

  async function upgradeToGeminiAudio() {
    V().unlockAudio?.();
    if (!state.pack || _ttsUpgrade?.isUpgrading?.()) return;
    if (!V().isGeminiTTSEnabled('listening')) {
      state.ttsError = new Error(!C().getApiKey() ? 'NO_API_KEY' : '429 quota exceeded');
      render();
      return;
    }
    await _ttsUpgrade?.start?.();
  }

  function assignSmartCasting(data, forceReroll = false) {
    const track = ['TOEIC', 'IELTS', 'CASUAL'].includes(data.track) ? data.track : 'TOEIC';
    const speakers = data.speakers || {};
    const usedNationalities = new Set();
    const usedRoles = new Set();
    const usedVoices = new Set();
    Object.keys(speakers).forEach((k, idx) => {
      const spk = speakers[k];
      if (spk.casting && !forceReroll) {
        spk.casting = V().sanitizePersona(spk.casting, track);
        if (spk.casting.nationalityId) usedNationalities.add(spk.casting.nationalityId);
        if (spk.casting.role) usedRoles.add(spk.casting.role);
        if (spk.casting.voiceName) usedVoices.add(spk.casting.voiceName);
        return;
      }
      const personaParts = String(data._scene_card?.relationship || data.meta_tags?.persona_dynamic || '').split(/\s+vs\.?\s+/i);
      spk.casting = V().rollSequentialPersona({
        strategy: 'ai_random', track, preferredAccent: spk.accent, speakerName: spk.name,
        speakerIndex: idx, age: spk.age, personaHint: spk.role || spk.age || personaParts[idx] || '',
        forceReroll, usedNationalities, usedRoles, usedVoices
      });
    });
  }

  function clearAllTimers() {
    _examLong?.stopPlayback?.();
    _ttsUpgrade?.reset?.();
    if (preTimerInt) { clearInterval(preTimerInt); preTimerInt = null; }
    if (postBufferInt) { clearInterval(postBufferInt); postBufferInt = null; }
    state.isPaused = false;
    state.playingSegId = null;
    V().stopAll();
  }

  function isMcQuestionPack(p) {
    if (!p || typeof p !== 'object') return false;
    if (p.track === 'TOEIC') return true;
    const hasMc = Array.isArray(p.toeic_questions) && p.toeic_questions.length > 0;
    const hasBullets = Array.isArray(p.ielts_notes?.bullets) && p.ielts_notes.bullets.length > 0;
    if (p.level === 'A2+' && hasMc) return true;
    return hasMc && !hasBullets;
  }

  function loadPack(data, skipHistory = false, existingRecId = null) {
    V().unlockAudio?.();
    clearAllTimers();
    if (data && !data._examLong && Array.isArray(data.sets) && (data.examType === 'toeic_sets' || data.examType === 'ielts_long' || data.examType === 'ielts_monologue')) {
      data._examLong = true;
    }
    if (data?._examLong) {
      if (!data.track) data.track = data.examType === 'toeic_sets' ? 'TOEIC' : 'IELTS';
      _examLong.assignExamLongVoices(data);
      const pushedRecId = !skipHistory ? C().pushRecentHistory('listening', data) : existingRecId;
      state.pack = data;
      state.stage = 1;
      state.userAnswers = {};
      state.useGeminiAudio = false;
      state.isGeminiCached = false;
      state.ttsError = null;
      _examLong.initForPack(pushedRecId);
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    _gen.normalizeListeningPack(data);
    assignSmartCasting(data);
    if (!skipHistory) _examLong.setExamLongRecId(C().pushRecentHistory('listening', data));
    if (Array.isArray(data?.segments)) {
      const segVocabs = data.segments.flatMap(s => Array.isArray(s.segment_vocab) ? s.segment_vocab : []);
      if (segVocabs.length) C().cacheVocabGlossary?.(segVocabs);
    }

    // Reset ALL per-pack state cleanly so nothing leaks across switching packs
    state.pack = data;
    state.stage = 1;
    state.highlightedStems = {};
    state.userAnswers = {};
    state.clozeInputs = {};
    state.clozeResults = {};
    state.expandedInsights = new Set();
    state.selectedSegVocab = {};
    state.openSegMenuId = null;
    state.part5MicroQuizState = {};
    state.stage1Predictions = {};
    state.revealedSegs = new Set();
    state.zhRevealedSegs = new Set();
    state.segLastRate = {};
    state.segDiagDone = {};
    state.realLifeRevealed = new Set();
    state.dictationSegIdx = 0;
    state.dictationInput = '';
    state.dictationResult = null;
    state.stage3SubTab = 'segments';
    state.playingSegId = null;
    state.currentSegIdx = 0;
    state.totalSegs = (data.segments || []).length;
    state.postBufferSec = 0;
    state.isPaused = false;
    state.pauseUsedCount = 0;
    state.useGeminiAudio = false;
    state.isGeminiCached = false;
    state.ttsError = null;

    const spec = buildDialogueSpec(data);
    if (spec && V().hasCachedMultiSpeaker) {
      V().hasCachedMultiSpeaker(spec).then((hit) => {
        if (hit && state.pack === data) {
          state.isGeminiCached = true;
          state.useGeminiAudio = true;
          C().markRecentAudioCached?.('listening', data.title);
          if (state.stage >= 1) render();
        }
      });
    }

    state.preTotalSec = data.track === 'IELTS' ? 25 : (data.track === 'CASUAL' ? 12 : 15);
    state.preCountdown = state.preTotalSec;
    render();
    preTimerInt = setInterval(() => {
      state.preCountdown--;
      const el = document.getElementById('pre-read-sec');
      const bar = document.getElementById('pre-read-bar');
      if (el) el.textContent = state.preCountdown;
      if (bar) bar.style.width = Math.max(0, Math.round((state.preCountdown / Math.max(1, state.preTotalSec)) * 100)) + '%';
      if (state.preCountdown <= 0) {
        clearInterval(preTimerInt);
        preTimerInt = null;
        startStage2Playback();
      }
    }, 1000);
  }

  function startStage2Playback(forceGemini) {
    if (typeof forceGemini === 'boolean') state.useGeminiAudio = forceGemini;
    clearAllTimers();
    state.stage = 2;
    state.currentSegIdx = 0;
    state.postBufferSec = 0;
    state.isPaused = false;
    render();

    const speakers = state.pack.speakers || {};
    const speakerKeys = Object.keys(speakers);
    const pace = getPaceSpec();
    const useGemini = Boolean(state.useGeminiAudio && V().isGeminiTTSEnabled('listening'));

    const items = state.pack.segments.map((seg) => {
      const spk = speakers[seg.speaker] || { accent: 'en-US' };
      const spkIdx = Math.max(0, speakerKeys.indexOf(seg.speaker));
      const cast = spk.casting || {};
      const combinedRate = Math.max(0.75, Math.min(1.25, pace.rate + (cast.rateDelta || 0)));
      return {
        module: 'listening', text: seg.text, accent: cast.accent || spk.accent || 'en-US',
        speakerIndex: spkIdx, gender: cast.gender || (V().inferGenderFromName ? V().inferGenderFromName(spk.name, spkIdx) : null),
        rate: combinedRate, playbackRate: combinedRate, pauseAfterMs: 550, useGeminiTTS: useGemini,
        voiceName: cast.voiceName || (spkIdx % 2 === 0 ? 'Kore' : 'Puck'),
        stylePrompt: cast.styleBase ? `${cast.styleBase}, ${pace.styleHint}` : pace.styleHint
      };
    });

    const callbacks = {
      pauseMs: 550, forceSystem: !useGemini, fallbackItems: items,
      onPreparing: () => { const txt = document.getElementById('listen-seg-progress'); if (txt) txt.textContent = '✨ AI 雙人合併配音生成中（僅 1 次額度）...'; },
      onReady: () => {
        state.isGeminiCached = true;
        C().markRecentAudioCached?.('listening', state.pack.title);
        state.currentSegIdx = Math.max(1, state.currentSegIdx);
        const txt = document.getElementById('listen-seg-progress');
        if (txt) txt.textContent = speakerKeys.length === 2 && useGemini ? '播放中：✨ Gemini 真人雙人音檔' : `播放中：第 1 / ${state.totalSegs} 段`;
      },
      onProgress: (pct) => { const bar = document.getElementById('listen-seg-bar'); if (bar) bar.style.width = Math.max(4, pct) + '%'; },
      onBlocked: () => {
        const txt = document.getElementById('listen-seg-progress');
        if (txt) txt.textContent = '⚠️ 瀏覽器阻擋自動播放，請點「沒聲音點此」';
        C().showToast('瀏覽器阻擋自動播放，請點擊「沒聲音點此」啟動語音');
      },
      onItemStart: (idx) => {
        state.currentSegIdx = idx + 1;
        const txt = document.getElementById('listen-seg-progress');
        const bar = document.getElementById('listen-seg-bar');
        if (txt) txt.textContent = `播放中：第 ${state.currentSegIdx} / ${state.totalSegs} 段`;
        if (bar) bar.style.width = Math.round((state.currentSegIdx / state.totalSegs) * 100) + '%';
      },
      onComplete: () => {
        if (state.stage !== 2) return;
        state.postBufferSec = 10;
        const statusEl = document.getElementById('listen-seg-progress');
        if (statusEl) statusEl.textContent = `播畢 · ${state.postBufferSec} 秒後自動交卷`;
        postBufferInt = setInterval(() => {
          state.postBufferSec--;
          const el = document.getElementById('listen-seg-progress');
          if (el) el.textContent = `播畢 · ${state.postBufferSec} 秒後自動交卷`;
          if (state.postBufferSec <= 0) { clearInterval(postBufferInt); postBufferInt = null; submitStage2(); }
        }, 1000);
      }
    };

    if (useGemini && speakerKeys.length === 2 && state.pack.segments.length >= 2 && V().playMultiSpeakerDialogue) {
      state.ttsError = '';
      V().playMultiSpeakerDialogue(buildDialogueSpec(state.pack), {
        ...callbacks, timeoutMs: 25000,
        onSynthesisError: (errMsg) => {
          state.ttsError = errMsg || '真人語音合成失敗，請重試或改用系統語音';
          state.useGeminiAudio = false;
          render();
        }
      });
    } else {
      V().playQueue(items, callbacks);
    }
  }

  function togglePauseStage2() {
    if (state.stage !== 2) return;
    if (!state.isPaused) {
      if (!state.practicePauseMode && state.pauseUsedCount >= 1) { C().showToast('實戰模式僅提供 1 次緩衝暫停'); return; }
      if (V().pauseCurrent()) { state.isPaused = true; state.pauseUsedCount++; render(); C().showToast('已暫停，準備好再按繼續'); }
    } else if (V().resumeCurrent()) { state.isPaused = false; render(); }
  }

  function submitStage2() {
    clearAllTimers();
    state.stage = 3;
    const s = C().getState();
    const qCount = isMcQuestionPack(state.pack) ? (state.pack.toeic_questions?.length || 3) : (state.pack.ielts_notes?.bullets?.length || 4);
    s.examDrillCount += qCount;
    if (state.currentSegIdx >= 1 || Object.keys(state.userAnswers).length > 0) C().markDailyTaskDone('listening');
    C().saveState();
    C().renderGlobalMetrics();
    render();
  }

  function replaySegment(segId, customRate) {
    if (!state.pack) return;
    if (state.playingSegId === segId && !customRate) { state.playingSegId = null; V().stopAll(); _renderS3.updateReplaySegmentUI(); return; }
    const segIdx = (state.pack.segments || []).findIndex(s => s.seg_id === segId);
    const seg = segIdx >= 0 ? state.pack.segments[segIdx] : null;
    if (!seg) return;
    const speakers = state.pack.speakers || {};
    const speakerKeys = Object.keys(speakers);
    const spk = speakers[seg.speaker] || { accent: 'en-US' };
    const spkIdx = Math.max(0, speakerKeys.indexOf(seg.speaker));
    const cast = spk.casting || {};
    const pace = getPaceSpec();
    const targetRate = typeof customRate === 'number' ? customRate : pace.rate;
    const combinedRate = Math.max(0.65, Math.min(1.3, targetRate + (cast.rateDelta || 0)));
    state.playingSegId = segId;
    _renderS3.updateReplaySegmentUI();

    const finishReplay = () => { if (state.playingSegId === segId) { state.playingSegId = null; _renderS3.updateReplaySegmentUI(); } };
    const playFallbackSystem = () => V().speak(seg.text, {
      module: 'listening', useGeminiTTS: false, accent: cast.accent || spk.accent, speakerIndex: spkIdx,
      gender: cast.gender || (V().inferGenderFromName ? V().inferGenderFromName(spk.name, spkIdx) : null),
      rate: combinedRate, onEnd: finishReplay
    });
    const msSpec = (state.isGeminiCached || state.useGeminiAudio) ? buildDialogueSpec(state.pack) : null;
    if (msSpec && V().playMultiSpeakerSegment) {
      V().playMultiSpeakerSegment(msSpec, segIdx, { playbackRate: targetRate, onEnd: finishReplay, onFallback: playFallbackSystem });
      return;
    }
    playFallbackSystem();
  }

  const _history = C()?.createHistoryController
    ? C().createHistoryController({
        kind: 'listening',
        onOpen: (rawData, id) => {
          const rec = (C().getRecentHistory?.('listening') || []).find(x => x.id === id);
          loadPack(JSON.parse(JSON.stringify(rawData)), true, id);
          C().showToast(`🕒 已載入重溫：${rec?.title || rawData.title || ''}`);
        },
        onAfterMutate: (action, id) => {
          render();
          if (action === 'delete') C().showToast('🗑️ 已刪除該筆精聽紀錄');
          else if (action === 'pin') {
            const rec = (C().getRecentHistory?.('listening') || []).find(x => x.id === id);
            C().showToast(rec?.pinned ? '⭐ 已置頂精聽紀錄' : '已取消置頂');
          }
        }
      })
    : null;

  async function loadRecent(id) {
    if (_history) {
      const res = await _history.open(id);
      if (res === null && (C().getRecentHistory?.('listening') || []).some(x => x.id === id)) {
        C().showToast('無法讀取此紀錄內容（可能已被清理）');
      }
      return;
    }
    const rec = (C().getRecentHistory('listening') || []).find(x => x.id === id);
    if (!rec) return;
    const rawData = C().loadRecentHistoryData ? await C().loadRecentHistoryData('listening', id) : rec.data;
    if (!rawData) { C().showToast('無法讀取此紀錄內容（可能已被清理）'); return; }
    loadPack(JSON.parse(JSON.stringify(rawData)), true, id);
    C().showToast(`🕒 已載入重溫：${rec.title}`);
  }

  function togglePinRecent(id) { if (_history) _history.togglePin(id); else { const p = C().togglePinRecentHistory('listening', id); C().showToast(p ? '⭐ 已置頂精聽紀錄' : '已取消置頂'); render(); } }
  function deleteRecent(id) { if (_history) _history.remove(id); else if (C().deleteRecentHistory('listening', id)) { render(); C().showToast('🗑️ 已刪除該筆精聽紀錄'); } }

  function backToSetup() { clearAllTimers(); state.pack = null; state.stage = 0; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function rerollCasting() { if (!state.pack) return; assignSmartCasting(state.pack, true); loadPack(state.pack, true); C().showToast('🎲 已重新隨機配對國籍、年齡、身分、語速與咬字清晰度！'); }
  function restartPack() { if (!state.pack) return; loadPack(state.pack, true); C().showToast('🔄 已重設本篇聽力，重新預讀並重聽一鏡到底'); }
  function scrollToHistory() { document.getElementById('listen-history-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  function setSetupMode(m) { state.setupMode = m; render(); }
  function setTrack(t) { state.examTrack = t; render(); }
  function setLevel(l) { state.examLevel = l; render(); }
  function setCasualLength(len) { state.casualLength = len; render(); }
  function setTopicPref(p) { state.topicPref = p; render(); }
  function setCustomKeyword(kw) { state.customKeyword = kw; }
  function setPace(p) { const s = C().getState(); s.listeningPace = p; C().saveState(); render(); }
  function togglePracticeMode() { state.practicePauseMode = !state.practicePauseMode; render(); }
  function toggleStemWord(k) { state.highlightedStems[k] = !state.highlightedStems[k]; render(); }
  function setAns(id, val) { state.userAnswers[id] = val; if (isMcQuestionPack(state.pack)) render(); }
  function toggleHl(t) { if (t === 'signpost') state.showSignpost = !state.showSignpost; if (t === 'trap') state.showTrap = !state.showTrap; if (t === 'paraphrase') state.showParaphrase = !state.showParaphrase; render(); }
  function togglePrediction(tag) { state.stage1Predictions[tag] = !state.stage1Predictions[tag]; render(); }
  function toggleSegMenu(segId) { state.openSegMenuId = state.openSegMenuId === segId ? null : segId; render(); }
  function cycleSegRate(segId) { const order = [1.0, 0.8, 1.15]; state.segLastRate[segId] = order[(order.indexOf(state.segLastRate[segId] || 1.0) + 1) % order.length]; render(); }
  function playSegRate(segId, rate) { if (state.playingSegId === segId) { replaySegment(segId); return; } state.segLastRate[segId] = rate; render(); replaySegment(segId, rate); }
  function markSegUnderstood(segId) {
    const rate = state.segLastRate[segId] || 1.0;
    C().recordErrorStat?.(rate < 0.95 ? 'weak_form' : 'paraphrase');
    state.segDiagDone[segId] = 'understood';
    state.revealedSegs.add(segId);
    C().showToast(rate < 0.95 ? '已標記：弱讀/連音造成卡關，慢速後聽懂' : '已標記：1.0x 原速聽懂 ✓');
    render();
  }
  function revealSegment(segId, collapse) {
    if (collapse) { state.revealedSegs.delete(segId); state.zhRevealedSegs.delete(segId); render(); return; }
    if (!state.segDiagDone[segId]) {
      const hls = (state.pack?.xray_highlights || []).filter(h => h.seg_id === segId);
      C().recordErrorStat?.(hls.some(h => h.type === 'trap') ? 'trap' : (state.segLastRate[segId] && state.segLastRate[segId] < 0.95 ? 'vocab' : 'weak_form'));
      state.segDiagDone[segId] = 'revealed';
    }
    state.revealedSegs.add(segId);
    render();
  }
  function toggleSegZh(segId) { if (state.zhRevealedSegs.has(segId)) state.zhRevealedSegs.delete(segId); else state.zhRevealedSegs.add(segId); render(); }
  function toggleAllSegs() {
    const segs = state.pack?.segments || [];
    if (state.revealedSegs.size >= segs.length) { state.revealedSegs.clear(); state.zhRevealedSegs.clear(); }
    else segs.forEach(s => state.revealedSegs.add(s.seg_id));
    render();
  }
  function revealRealLife(idx) { state.realLifeRevealed.add(idx); render(); }
  function setDictationSeg(idx) { state.dictationSegIdx = idx; state.dictationResult = null; render(); }
  function setDictationInput(val) { state.dictationInput = val; }
  function setStage3SubTab(tab) { state.stage3SubTab = tab || 'segments'; render(); }
  function toggleSegInsight(segId) { if (state.expandedInsights.has(segId)) state.expandedInsights.delete(segId); else state.expandedInsights.add(segId); render(); }
  function selectSegVocab(segId, idx) { state.selectedSegVocab[segId] = idx; state.expandedInsights.add(segId); render(); }
  function setClozeInput(segId, idx, val) { if (!state.clozeInputs[segId]) state.clozeInputs[segId] = []; state.clozeInputs[segId][idx] = val; }
  function clearGrammarMission() { C().clearActiveGrammarMission?.(); render(); }
  function answerPart5MicroQuiz(segId, picked, ans, nodeId) {
    const correct = picked === ans;
    state.part5MicroQuizState[segId] = { picked, correct };
    if (nodeId) { if (correct) C().recordGrammarNodeInput?.(nodeId, 1); else C().setGrammarNodeBlindspot?.(nodeId, true); }
    render();
  }

  const _ctx = {
    state,
    getPack: () => state.pack,
    getStage: () => state.stage,
    getUserAnswers: () => state.userAnswers,
    getUseGeminiAudio: () => state.useGeminiAudio,
    setUseGeminiAudio: (v) => { state.useGeminiAudio = Boolean(v); },
    getIsGeminiCached: () => state.isGeminiCached,
    setIsGeminiCached: (v) => { state.isGeminiCached = Boolean(v); },
    setStage: (v) => { state.stage = v; },
    setSetupMode: (v) => { state.setupMode = v; },
    setStage3SubTab: (v) => { state.stage3SubTab = v; },
    getSetupOpts: () => ({ examTrack: state.examTrack, examLevel: state.examLevel, casualLength: state.casualLength, topicPref: state.topicPref, customKeyword: state.customKeyword }),
    clearAllTimers, getPaceSpec, loadPack, backToSetup,
    gradeLongBlankAnswer: (...a) => _gen.gradeLongBlankAnswer(...a),
    render: () => _renderS1S2.render(),
    renderExamLong: () => _examLong.renderExamLong(),
    renderStage3Xray: () => _renderS3.renderStage3Xray(),
    renderUpgradeAudioBtn: () => _renderS1S2.renderUpgradeAudioBtn(),
    renderTtsErrorBanner: () => _renderS1S2.renderTtsErrorBanner(),
    getRemainingTtsCount: () => _renderS1S2.getRemainingTtsCount(),
    helpers: {
      isNoteAnswerCorrect: (...a) => _gen.isNoteAnswerCorrect(...a),
      isMcQuestionPack,
      getPaceSpec,
      parseSmartCloze: (...a) => _gen.parseSmartCloze(...a)
    },
    getRenderState: () => {
      const gs = _gen ? _gen.getGenState() : { isGenerating: false, genError: null, genElapsedSec: 0 };
      return {
        ...state, ...gs,
        isUpgradingAudio: Boolean(_ttsUpgrade?.isUpgrading?.()),
        ttsElapsedSec: _ttsUpgrade?.getElapsedSec?.() || 0
      };
    }
  };

  _examLong = _LM.examLong(_ctx);
  _gen = _LM.gen(_ctx);
  _renderS1S2 = _LM.renderS1S2(_ctx);
  _renderS3 = _LM.renderS3(_ctx);

  const render = () => _renderS1S2.render();

  return {
    gradeLongBlankAnswer: _gen.gradeLongBlankAnswer, clearGrammarMission, answerPart5MicroQuiz, render, clearAllTimers,
    setSetupMode, setTrack, setLevel, setCasualLength, setTopicPref, setCustomKeyword, setPace,
    togglePracticeMode, togglePauseStage2,
    generateExamListening: _gen.generateExamListening, cancelGeneration: _gen.cancelGeneration,
    scrollToHistory, loadRecent, togglePinRecent, deleteRecent,
    saveSegmentToSRS: _gen.saveSegmentToSRS, speakRealLifePair: _gen.speakRealLifePair,
    saveRealLifeToSRS: _gen.saveRealLifeToSRS, saveAllTeacherPicks: _gen.saveAllTeacherPicks,
    rerollCasting, restartPack, upgradeToGeminiAudio, cancelTtsUpgrade,
    startStage2Playback, submitStage2, backToSetup, toggleStemWord, setAns, toggleHl,
    togglePrediction, playSegRate, cycleSegRate, toggleSegMenu, markSegUnderstood,
    revealSegment, toggleSegZh, toggleAllSegs, revealRealLife, setDictationSeg, setDictationInput,
    setStage3SubTab, toggleSegInsight, selectSegVocab,
    saveSegVocabToIdiomVault: _gen.saveSegVocabToIdiomVault, savePatternToGrammarVault: _gen.savePatternToGrammarVault,
    setClozeInput, checkSmartCloze: _gen.checkSmartCloze, checkDictation: _gen.checkDictation, replaySegment,
    startExamLongPlay: _examLong.startExamLongPlay, togglePauseExamLong: _examLong.togglePauseExamLong,
    setExamLongAns: _examLong.setExamLongAns, submitExamLongQuiz: _examLong.submitExamLongQuiz,
    playExamLongSegment: _examLong.playExamLongSegment, toggleExamLongGist: _examLong.toggleExamLongGist,
    setExamLongMobileTab: _examLong.setExamLongMobileTab, setExamLongTranscriptSet: _examLong.setExamLongTranscriptSet,
    scrollToExamLongNote: _examLong.scrollToExamLongNote, toggleExamLongTranscript: _examLong.toggleExamLongTranscript,
    saveExamLongLineToVocab: _examLong.saveExamLongLineToVocab, explainExamLongSentence: _examLong.explainExamLongSentence,
    clearExamLongNote: _examLong.clearExamLongNote, finishExamLongListening: _examLong.finishExamLongListening,
    toggleExamLongFlag: _examLong.toggleExamLongFlag, setExamLongAttribution: _examLong.setExamLongAttribution
  };
})();
