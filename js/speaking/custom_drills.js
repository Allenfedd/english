/* ============================================================================
   Dual-Track English OS — Speaking Custom Scenarios, Fluency Drills & Helpers
   ============================================================================ */
window.__DTSpeakingModules = window.__DTSpeakingModules || {};

window.__DTSpeakingModules.customDrills = function createSpeakingCustomDrills(ctx) {
  const { C, V, st, RAPID_PROMPTS } = ctx;

  function _renderCustomPrefillInfo() {
    const infoEl = document.getElementById('custom-scenario-prefill-info');
    if (!infoEl) return;
    if (!st.customPrefill || (!st.customPrefill.brief && !(st.customPrefill.chunks || []).length)) {
      infoEl.classList.add('hidden');
      infoEl.innerHTML = '';
      return;
    }
    const core = (st.customPrefill.chunks || []).slice(0, 3);
    const bonus = (st.customPrefill.chunks || []).slice(3, 5);
    infoEl.classList.remove('hidden');
    infoEl.innerHTML = `
      <div class="font-semibold" style="color:var(--accent-hover);">📖 已從《${C().escapeHtml(st.customPrefill.sourceTitle || '閱讀文章')}》帶入情境（可再補充你的底線條件）</div>
      ${core.length ? `<div>🎯 主攻 (3)：<span class="font-en">${C().escapeHtml(core.join(' · '))}</span></div>` : ''}
      ${bonus.length ? `<div style="color:var(--muted);">🎧 加分 (2)：<span class="font-en">${C().escapeHtml(bonus.join(' · '))}</span></div>` : ''}
    `;
  }

  function openCustomModal(prefill = null) {
    st.customPrefill = (prefill && typeof prefill === 'object') ? {
      topic: String(prefill.topic || '').trim(),
      level: String(prefill.level || '').trim(),
      brief: String(prefill.brief || '').trim(),
      sourceTitle: String(prefill.sourceTitle || prefill.topic || '').trim(),
      chunks: Array.isArray(prefill.chunks) ? prefill.chunks.map(x => String(x || '').trim()).filter(Boolean).slice(0, 5) : []
    } : null;

    const lvlEl = document.getElementById('custom-scenario-level');
    if (lvlEl) {
      const targetLvl = st.customPrefill?.level || ctx.getDefaultCefrLevel();
      lvlEl.value = ['A2+', 'B1', 'B2', 'C1'].includes(targetLvl) ? targetLvl : 'B2';
    }
    const inp = document.getElementById('custom-scenario-input');
    if (inp) {
      if (st.customPrefill) {
        inp.value = st.customPrefill.brief || st.customPrefill.topic || '';
        st.lastPrefilledByReading = true;
      } else if (st.lastPrefilledByReading) {
        inp.value = '';
        st.lastPrefilledByReading = false;
      }
    }
    _renderCustomPrefillInfo();
    document.getElementById('modal-custom-scenario')?.classList.remove('hidden');
  }

  function openCustomFromReading(payload) {
    if (window.DTApp?.switchTab) window.DTApp.switchTab('today');
    if (payload?.existingRecId) {
      setTimeout(() => ctx.loadRecent(payload.existingRecId), 60);
      return;
    }
    setTimeout(() => openCustomModal(payload), 60);
  }

  function fillCustomPreset(txt) {
    st.customPrefill = null;
    _renderCustomPrefillInfo();
    const inp = document.getElementById('custom-scenario-input');
    if (inp) inp.value = txt;
  }

  function cancelCustomScenario() {
    if (st.customAbortCtrl) {
      st.customAbortCtrl.abort();
      st.customAbortCtrl = null;
    }
    const btn = document.getElementById('btn-gen-custom');
    const cBtn = document.getElementById('btn-cancel-custom');
    if (btn) { btn.disabled = false; btn.textContent = '生成 3 關劇本'; }
    if (cBtn) cBtn.classList.add('hidden');
  }

  async function generateCustomScenario() {
    const topic = (document.getElementById('custom-scenario-input')?.value || '').trim();
    const level = document.getElementById('custom-scenario-level')?.value || ctx.getDefaultCefrLevel();
    const errEl = document.getElementById('custom-scenario-error');
    if (errEl) errEl.innerHTML = '';
    if (!topic) { C().showToast('請輸入今天想練的情境！'); return; }
    if (!C().getApiKey()) {
      if (errEl) errEl.innerHTML = C().renderApiErrorBanner(new Error('NO_API_KEY'));
      return;
    }

    const btn = document.getElementById('btn-gen-custom');
    const cBtn = document.getElementById('btn-cancel-custom');
    if (btn) { btn.disabled = true; btn.textContent = 'AI 生成專屬劇本中...'; }
    if (cBtn) cBtn.classList.remove('hidden');

    st.customAbortCtrl = new AbortController();
    const s = C().getState();
    let mission = null;
    let genErr = null;
    try {
      const personalizationBlock = C().buildPersonalizationBlock('speaking', 'auto', topic, false);
      const div = C().buildDiversityDirective
        ? C().buildDiversityDirective('speaking', {
            customTopic: topic,
            level,
            suppressRegionalSlang: level === 'A2+',
            examSafeOnly: level === 'A2+' || level === 'B1'
          })
        : { promptBlock: '', pickedSeed: {} };
      const prefillChunks = Array.isArray(st.customPrefill?.chunks) ? st.customPrefill.chunks.filter(Boolean).slice(0, 5) : [];
      const coreChunks = prefillChunks.slice(0, 3);
      const bonusChunks = prefillChunks.slice(3, 5);
      const hasSplit = prefillChunks.length >= 4;
      const prefillBlock = st.customPrefill ? `
REAL-WORLD CONSTRAINTS (MUST FOLLOW):
- Source reading: "${st.customPrefill.sourceTitle || topic}"
- User scenario & bottom-line constraints: "${topic}"
${coreChunks.length ? `- CORE 3 CHUNKS (learner's main weapons — put them FIRST as chunks[0..2]; distribute so Turn 1 uses ~1 and Turn 2 uses ~2 in ideas1/ideas2 & s2): ${coreChunks.join(', ')}` : ''}
${bonusChunks.length ? `- BONUS 2 CHUNKS (context / echo — put them LAST as chunks[3..4]; weave them naturally into the AI speaker's turn1Ai/turn2AiFallback or s1 so the learner hears them first without overload): ${bonusChunks.join(', ')}` : ''}
Keep "chunks" as a flat 5-string array: [core1, core2, core3, bonus1, bonus2].` : '';

      const grammarNodesRef = (C().ALL_GRAMMAR_NODES || C().GRAMMAR_MASTER_NODES || []).map(n => n.id).join(', ');
      const prompt = `Create a 3-stage English speaking quest for topic: "${topic}", CEFR level: ${level}.
${C().getAccentPromptInstruction()}
${personalizationBlock}
${div.promptBlock}
${prefillBlock}
Valid grammar node IDs for "grammar_ids": ${grammarNodesRef || 'G01-G27, M01-M03'}.
Use 100% authentic native spoken English (contractions, phrasal verbs, ZERO textbook words). Match the register naturally to the topic and speakers—allow brief reactions while avoiding repetitive filler openers.
SCENE CARD RULE: Fill "_scene_card" FIRST, then write "s1", "s2", and "s3" following that relationship, friction_or_goal, and vibe. Use "_scene_card" only to anchor the starting tone—keep everyday/workplace pacing natural without over-dramatizing.
Return ONLY pure JSON:
{
  "_scene_card": {
    "relationship": "<concise relationship between speakers>",
    "friction_or_goal": "<concise immediate small issue or info exchange>",
    "vibe": "<concise overall mood>"
  },
  "id": "custom_1",
  "title": "Short Traditional Chinese title",
  "register_tone": "<concise register & tone positioning <= 30 zh chars>",
  "grammar_ids": ["G05"],
  "track": "TOEIC or IELTS",
  "level": "${level}",
  "chunks": ["chunk1","chunk2","chunk3","chunk4","chunk5"],
  "speaker": {"name":"<speaker name>","accent":"<locale>","accent_label":"<flag + region>"},
  "s1": {
    "title": "情境 A · short zh title",
    "parts": [{"type":"pattern|chunk|plain","text":"..."}],
    "fullEn": "full natural sentence using chunk1 & chunk2",
    "zh": "Traditional Chinese translation"
  },
  "s2": {
    "title": "全新情境 B · different sub-context zh title",
    "zhPrompt": "Traditional Chinese prompt for new scenario B",
    "answer": ["chunkA","chunkB","chunkC","chunkD","chunkE"],
    "chips": ["...shuffled answer chunks + 2 textbook distractors..."]
  },
  "s3": {
    "title": "真實應用 C · zh roleplay title",
    "roleDesc": "short role description in zh",
    "turn1Ai": "Natural opening question from AI role",
    "turn1Zh": "Traditional Chinese translation of turn1Ai",
    "turn2AiFallback": "Natural follow-up question",
    "turn2ZhFallback": "Traditional Chinese translation",
    "ideas1": [{"zh":"思路1","en":"Natural opening chunk..."},{"zh":"思路2","en":"Natural opening chunk..."}],
    "ideas2": [{"zh":"思路1","en":"Natural opening chunk..."},{"zh":"思路2","en":"Natural opening chunk..."}],
    "fallbackSpoken": "1 natural native spoken version",
    "fallbackFormal": "1 polished C1 business/formal version"
  }
}`;
      mission = await C().callGeminiJSON(prompt, {
        thinkingLevel: 'medium',
        maxOutputTokens: 12288,
        signal: st.customAbortCtrl.signal
      });
      if (mission) {
        if (C().normalizeGrammarIds) mission.grammar_ids = C().normalizeGrammarIds(mission.grammar_ids);
        if (!mission.register_tone && mission._scene_card?.vibe) {
          mission.register_tone = String(mission._scene_card.vibe).slice(0, 35);
        }
      }
      if (mission && div.pickedSeed?.speakerRoleA) mission._speakerRole = div.pickedSeed.speakerRoleA;
      if (mission && st.customPrefill) {
        if (hasSplit) mission._splitChunks = true;
        mission._isExtension = true;
        if (st.customPrefill.sourceTitle) {
          mission.sourceTitle = st.customPrefill.sourceTitle;
          mission._sourceTitle = st.customPrefill.sourceTitle;
          mission._sourceLabel = `延伸口說 · ${st.customPrefill.sourceTitle}`;
        }
        mission.brief = topic;
      }
    } catch (e) {
      if (!(e?.aborted || st.customAbortCtrl?.signal?.aborted)) genErr = e;
    } finally {
      const wasAborted = st.customAbortCtrl?.signal?.aborted;
      st.customAbortCtrl = null;
      if (btn) { btn.disabled = false; btn.textContent = '生成 3 關劇本'; }
      if (cBtn) cBtn.classList.add('hidden');
      if (wasAborted) {
        C().showToast('已取消生成');
        return;
      }
    }

    if (genErr) {
      if (errEl) errEl.innerHTML = C().renderApiErrorBanner(genErr, { onRetry: 'DTSpeaking.generateCustomScenario()' });
      return;
    }

    if (!mission || !mission.s1) {
      if (errEl) errEl.innerHTML = C().renderApiErrorBanner(new Error('劇本格式異常，請重試'), { onRetry: 'DTSpeaking.generateCustomScenario()' });
      return;
    }

    s.customMission = mission;
    s.stageDone = { 1: false, 2: false, 3: false };
    C().pushRecentHistory('speaking', mission);
    C().saveState();
    st.s2Selected = [];
    st.s2ShowAnswer = false;
    st.s2HintCount = 0;
    ctx.resetStage3();
    st.activeQuestOpen = true;
    st.currentStage = 1;
    if (btn) { btn.disabled = false; btn.textContent = '生成專屬三關劇本'; }
    st.customPrefill = null;
    _renderCustomPrefillInfo();
    document.getElementById('modal-custom-scenario')?.classList.add('hidden');
    ctx.render();
    C().showToast(`已載入專屬情境：「${mission.title}」`);
  }

  function openDrill(mode) {
    st.drillModalMode = mode;
    if (mode === 'rapid') {
      st.rapidIdx = 0;
      st.rapidAnswers = [];
      st.rapidStartTs = performance.now();
      ctx.speakStage3Line(RAPID_PROMPTS[0], 1.0);
    } else if (mode === '432') {
      st.fluencyRound = 1;
      st.fluencySecLeft = 240;
      st.fluencyRunning = false;
      if (st.fluencyTimerInt) { clearInterval(st.fluencyTimerInt); st.fluencyTimerInt = null; }
    }
    ctx.render();
  }

  function closeDrill() {
    st.drillModalMode = null;
    st.fluencyRunning = false;
    if (st.fluencyTimerInt) { clearInterval(st.fluencyTimerInt); st.fluencyTimerInt = null; }
    V().stopAll();
    ctx.render();
  }

  function micRapidAnswer() {
    const startTs = performance.now();
    V().startMic({
      onStart: () => C().showToast('直接講 1-2 句即可...'),
      onSpeechStart: () => {
        const ms = Math.round(performance.now() - startTs);
        C().recordLatency?.(ms);
        st.rapidAnswers.push({ q: RAPID_PROMPTS[st.rapidIdx], ms });
      },
      onResult: () => {
        C().incrementSpoken(1);
        nextRapidQuestion();
      }
    });
  }

  function nextRapidQuestion() {
    st.rapidIdx += 1;
    if (st.rapidIdx < RAPID_PROMPTS.length) {
      ctx.speakStage3Line(RAPID_PROMPTS[st.rapidIdx], 1.0);
    }
    ctx.render();
  }

  function toggleFluencyTimer() {
    if (st.fluencyRunning) {
      st.fluencyRunning = false;
      if (st.fluencyTimerInt) { clearInterval(st.fluencyTimerInt); st.fluencyTimerInt = null; }
      ctx.render();
      return;
    }
    st.fluencyRunning = true;
    st.fluencyTimerInt = setInterval(() => {
      if (st.fluencySecLeft > 0) {
        st.fluencySecLeft -= 1;
      } else {
        clearInterval(st.fluencyTimerInt);
        st.fluencyTimerInt = null;
        st.fluencyRunning = false;
        C().incrementSpoken(1);
        C().showToast('本輪時間到！點「進入下一輪」縮短時間再講一次');
      }
      if (st.drillModalMode === '432') ctx.render();
    }, 1000);
    ctx.render();
  }

  function nextFluencyRound() {
    if (st.fluencyTimerInt) { clearInterval(st.fluencyTimerInt); st.fluencyTimerInt = null; }
    st.fluencyRunning = false;
    st.fluencyRound = st.fluencyRound >= 3 ? 1 : st.fluencyRound + 1;
    st.fluencySecLeft = st.fluencyRound === 1 ? 240 : (st.fluencyRound === 2 ? 180 : 120);
    ctx.render();
  }

  function clearCustomMission() {
    const s = C().getState();
    s.customMission = null;
    st.activeChunkPreview = null;
    C().saveState();
    st.s2Selected = [];
    st.s2ShowAnswer = false;
    st.s2HintCount = 0;
    ctx.resetStage3();
    ctx.render();
  }

  function switchDayMode(mode) {
    const s = C().getState();
    s.dayMode = mode;
    s.customMission = null;
    st.activeChunkPreview = null;
    C().saveState();
    st.s2Selected = [];
    st.s2ShowAnswer = false;
    st.s2HintCount = 0;
    ctx.resetStage3();
    ctx.render();
  }

  function saveTeacherPick() {
    const m = ctx.getActiveMission();
    if (!m?.s1?.fullEn) return;
    C().addSentenceFix({
      subtype: 'teacher',
      natural: m.s1.fullEn,
      formal: m.s3?.fallbackFormal || '',
      tip: `${m.s1.zh || ''}（今日必背萬用骨架）`,
      track: m.track || 'IELTS',
      level: m.level || 'B2',
      register: '語感亮點',
      voiceMeta: {
        voiceName: (m.speaker?.accent || '').toLowerCase().startsWith('en-gb') ? 'Kore' : 'Puck',
        accent: m.speaker?.accent || 'en-US',
        stylePrompt: 'friendly 30-year-old native speaker having a natural casual conversation, warm and relaxed'
      }
    });
    C().showToast('✨ 已收藏這句語感亮點到複習池！');
    ctx.render();
  }

  function stopTimers() {
    if (st.s3RingTimer) { clearInterval(st.s3RingTimer); st.s3RingTimer = null; }
    st.s3RingLeft = 0;
    if (st.fluencyTimerInt) { clearInterval(st.fluencyTimerInt); st.fluencyTimerInt = null; }
    st.fluencyRunning = false;
  }

  return {
    openCustomModal,
    openCustomFromReading,
    fillCustomPreset,
    cancelCustomScenario,
    generateCustomScenario,
    openDrill,
    closeDrill,
    micRapidAnswer,
    nextRapidQuestion,
    toggleFluencyTimer,
    nextFluencyRound,
    clearCustomMission,
    switchDayMode,
    saveTeacherPick,
    stopTimers
  };
};
