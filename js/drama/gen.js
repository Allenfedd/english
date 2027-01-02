/* ============================================================================
   Dual-Track English OS — Drama Generation, Vocab Targeting & Sequel/Flip Flow
   ============================================================================ */
window.__DTDramaModules = window.__DTDramaModules || {};

window.__DTDramaModules.gen = function createDramaGen(ctx) {
  const { C, V, st, SCENE_TAGS, LEVEL_SPECS, EXT_TURN_SPECS } = ctx;

  function getVocabPool() {
    const s = C().getState();
    const vocab = (s.words || []).filter(w => w.type !== 'sentence_fix');
    const review = vocab.filter(w => w.status === 'review');
    const unreviewed = vocab.filter(w => w.status === 'unreviewed');
    const rawPool = [...review, ...unreviewed, ...vocab];
    const unique = [];
    const seen = new Set();
    for (const w of rawPool) {
      if (!seen.has(w.normKey)) {
        seen.add(w.normKey);
        unique.push(w);
      }
    }
    return unique;
  }

  function pickTargetWords(level) {
    const spec = LEVEL_SPECS[level] || LEVEL_SPECS.B2;
    const pool = getVocabPool();
    const byKey = new Map(pool.map(w => [w.normKey, w]));

    const kept = [];
    const used = new Set();
    for (const ct of st.customTargets) {
      const fresh = byKey.get(ct.normKey);
      if (fresh && !used.has(fresh.normKey)) {
        kept.push(fresh);
        used.add(fresh.normKey);
      }
      if (kept.length >= spec.wordCount) break;
    }

    if (kept.length < spec.wordCount && pool.length) {
      for (let i = 0; i < pool.length && kept.length < spec.wordCount; i++) {
        const w = pool[(st.targetCursor + i) % pool.length];
        if (!used.has(w.normKey)) {
          kept.push(w);
          used.add(w.normKey);
        }
      }
    }

    st.customTargets = kept;
    return kept;
  }

  function rerollTargetWords() {
    const spec = LEVEL_SPECS[st.selectedLevel] || LEVEL_SPECS.B2;
    const pool = getVocabPool();
    if (pool.length <= spec.wordCount) {
      C().showToast(`詞庫目前共 ${pool.length} 個單字，已全部納入`);
      return;
    }
    st.targetCursor = (st.targetCursor + spec.wordCount) % pool.length;
    st.customTargets = [];
    pickTargetWords(st.selectedLevel);
    ctx.render();
  }

  function swapTargetWord(idx) {
    const pool = getVocabPool();
    const current = pickTargetWords(st.selectedLevel);
    const target = current[idx];
    if (!target) return;
    if (pool.length <= current.length) {
      C().showToast('詞庫目前沒有其他可替換的單字了');
      return;
    }
    const used = new Set(current.map(w => w.normKey));
    const startIdx = Math.max(0, pool.findIndex(w => w.normKey === target.normKey));
    for (let step = 1; step <= pool.length; step++) {
      const cand = pool[(startIdx + step) % pool.length];
      if (!used.has(cand.normKey)) {
        st.customTargets[idx] = cand;
        ctx.render();
        return;
      }
    }
  }

  function clearExternalConfig() {
    st.externalConfig = null;
    if (st.episode && st.episode._externalSource) {
      delete st.episode._externalSource;
    }
    C().showToast('已切回日常隨機詞庫模式');
    ctx.render();
  }

  async function generateFromExternal(opts = {}) {
    const targetWords = Array.isArray(opts.targetWords)
      ? opts.targetWords.map(w => String(w || '').trim()).filter(Boolean)
      : [];
    const targetGrammar = String(opts.targetGrammar || '').trim();
    const sourceLabel = String(opts.sourceLabel || '跨模組連動').trim();
    const customTopic = String(opts.customTopic || '').trim();
    const brief = String(opts.brief || '').trim();
    const extLevel = String(opts.level || '').trim();
    const isExtension = Boolean(opts.isExtension);
    const sourceTitle = String(opts.sourceTitle || customTopic || '').trim();
    const continueFrom = (opts.continueFrom && typeof opts.continueFrom === 'object') ? opts.continueFrom : null;
    if (!targetWords.length && !targetGrammar && !customTopic && !brief && !continueFrom) {
      C().showToast('缺少目標詞彙或情境參數');
      return { ok: false };
    }
    if (extLevel && LEVEL_SPECS[extLevel]) {
      st.selectedLevel = extLevel;
    }
    st.externalConfig = {
      targetWords,
      targetGrammar,
      targetGrammarNodeId: opts.targetGrammarNodeId || '',
      sourceLabel,
      sourceTitle,
      isExtension,
      continueFrom,
      extEp: opts.extEp || null,
      extHistory: Array.isArray(opts.extHistory) ? opts.extHistory : null,
      sceneHint: opts.sceneHint || '',
      customTopic,
      brief
    };
    st.showSequelComposer = false;
    st.sequelTwistInput = '';
    st.dramaMode = 'single';
    if (opts.sceneHint && SCENE_TAGS.some(t => t.id === opts.sceneHint)) {
      st.selectedScene = opts.sceneHint;
    }
    ctx.openModal();
    return await generateEpisode({ fromMission: Boolean(opts.targetGrammarNodeId) });
  }

  function cancelGeneration(silent = false) {
    if (st.genTimer) {
      clearInterval(st.genTimer);
      st.genTimer = null;
    }
    if (st.genAbortCtrl) {
      st.genAbortCtrl.abort();
      st.genAbortCtrl = null;
    }
    st.isGenerating = false;
    st.genElapsedSec = 0;
    if (!silent) {
      C().dismissActiveGen?.();
      ctx.render();
    }
  }

  async function generateEpisode(extSignalOrOpts = null) {
    const isFromMission = Boolean(extSignalOrOpts && typeof extSignalOrOpts === 'object' && extSignalOrOpts.fromMission);
    const extSignal = (extSignalOrOpts && typeof extSignalOrOpts.aborted === 'boolean') ? extSignalOrOpts : (extSignalOrOpts?.signal || null);
    if (!isFromMission) {
      C().clearActiveGrammarMission?.();
    }
    if (st.isGenerating) return { ok: false, busy: true };
    if (C().canStartGen && !C().canStartGen()) return { ok: false, busy: true };
    if (!C().getApiKey()) {
      st.genError = new Error('NO_API_KEY');
      ctx.render();
      return { ok: false, error: st.genError };
    }
    ctx.stopPlayback();
    st.genError = null;
    st.isGenerating = true;
    st.genElapsedSec = 0;
    const genId = C().startActiveGen ? C().startActiveGen({
      module: 'drama',
      label: `${st.selectedLevel} 微短劇`,
      retryFn: () => generateEpisode()
    }) : null;
    st.genAbortCtrl = new AbortController();
    const onExtAbort = () => cancelGeneration();
    if (extSignal) {
      if (extSignal.aborted) { cancelGeneration(); return { ok: false, aborted: true }; }
      extSignal.addEventListener('abort', onExtAbort, { once: true });
    }
    if (st.genTimer) clearInterval(st.genTimer);
    st.genTimer = setInterval(() => {
      st.genElapsedSec++;
      const msgEl = document.getElementById('drama-gen-wait-text');
      if (msgEl) msgEl.textContent = C().getWaitingStageText(st.genElapsedSec, 'drama');
      const secEl = document.getElementById('drama-gen-elapsed');
      if (secEl) secEl.textContent = `${st.genElapsedSec}s`;
    }, 1000);
    ctx.render();

    const activeExt = st.externalConfig;
    const spec = LEVEL_SPECS[st.selectedLevel] || LEVEL_SPECS.B2;
    const isExtSingle = st.dramaMode !== 'sitcom' && Boolean(activeExt);
    const isExtDrama = isExtSingle && Boolean(activeExt?.isExtension);
    const continueFrom = isExtDrama && activeExt?.continueFrom && typeof activeExt.continueFrom === 'object'
      ? activeExt.continueFrom
      : null;
    const activeSpec = isExtDrama ? (EXT_TURN_SPECS[st.selectedLevel] || EXT_TURN_SPECS.B2) : spec;
    const extWords = isExtSingle && activeExt?.targetWords?.length ? activeExt.targetWords : null;
    const extGrammar = isExtSingle && activeExt?.targetGrammar ? activeExt.targetGrammar : '';
    const hasExtContext = isExtSingle && Boolean(activeExt?.customTopic || activeExt?.brief || continueFrom);
    const targets = extWords
      ? extWords.map(w => ({ word: w, zhDef: '' }))
      : (hasExtContext ? [] : pickTargetWords(st.selectedLevel));
    const dueIdioms = (!extWords && !extGrammar && !hasExtContext && C().pickDueIdiomItems) ? C().pickDueIdiomItems(2) : [];
    const targetIdiomsRaw = dueIdioms.map(x => x.word);
    const targetIdiomsList = dueIdioms.map(x => `${x.word} (${x.zh_def || ''})`).join(', ');
    const targetList = targets.length
      ? targets.map(w => w.zhDef ? `${w.word} (${w.zhDef})` : w.word).join(', ')
      : (hasExtContext
          ? '(No preset list; choose 3 natural practical B1–B2 phrases that fit the REAL-WORLD SCENARIO BRIEF below)'
          : '(No fixed target vocabulary; focus on the required grammar structure below)');
    const targetRaw = targets.map(w => w.word);
    const s = C().getState();
    const epNum = (s.sitcomHistory?.length || 0) + 1;

    const sitcomNames = Array.isArray(s.sitcomCast) && s.sitcomCast.length >= 2
      ? s.sitcomCast
      : (s.sitcomCast = (C().DIVERSITY_MATRIX?.NAME_POOL ? C().DIVERSITY_MATRIX.NAME_POOL.slice(0, 2) : ['Liam', 'Chloe']));
    const lockedSpkA = continueFrom?.speakers?.A;
    const lockedSpkB = continueFrom?.speakers?.B;
    const modeBlock = st.dramaMode === 'sitcom'
      ? `Mode: "sitcom" (Vocab Sitcom Episode ${epNum}). Fixed recurring characters: Speaker A = "${sitcomNames[0]}", Speaker B = "${sitcomNames[1]}".
Previous episodes summary (continue naturally from this continuity, or start fresh if empty):
${s.sitcomHistory && s.sitcomHistory.length ? s.sitcomHistory.map((h, i) => `EP ${i + 1}: ${h}`).join('\n') : 'None yet — this is Season Premiere Episode 1!'}`
      : (continueFrom && lockedSpkA?.name && lockedSpkB?.name
          ? `Mode: "single" (Extension Episode ${continueFrom.epNum || 2} — direct sequel!).
KEEP THE EXACT SAME CAST AND ACCENTS (do NOT invent new names or swap accents):
- Speaker A: "${lockedSpkA.name}" (${lockedSpkA.gender || 'F'}, accent "${lockedSpkA.accent || 'en-US'}", label "${lockedSpkA.accent_label || '🇺🇸 美國'}")
- Speaker B: "${lockedSpkB.name}" (${lockedSpkB.gender || 'M'}, accent "${lockedSpkB.accent || 'en-GB'}", label "${lockedSpkB.accent_label || '🇬🇧 英國'}")`
          : `Mode: "single" (Standalone Short Episode). Scene vibe: ${activeExt?.sceneHint || st.selectedScene}. Pick two natural first names for Speaker A and Speaker B.`);

    const activeMission = C().getActiveGrammarMission ? C().getActiveGrammarMission() : null;
    const effectiveGrammar = extGrammar || (activeMission ? `[${activeMission.nodeId}] ${activeMission.title} (${activeMission.formula})` : '');
    const grammarBlock = effectiveGrammar
      ? `\nREQUIRED GRAMMAR FOCUS: Speaker B MUST naturally use the grammar structure "${effectiveGrammar}" at least twice in their lines, and set "has_target_grammar": true on those Role B lines.`
      : '';
    const idiomBlock = targetIdiomsRaw.length
      ? `\nTarget spoken idioms/chunks to weave naturally into Speaker B's lines: ${targetIdiomsList}.`
      : '';
    const flipMeta = (extSignalOrOpts && typeof extSignalOrOpts === 'object') ? extSignalOrOpts.flipFromMeta : null;
    const pickedSceneObj = SCENE_TAGS.find(t => t.id === st.selectedScene);
    const customDramaTopic = String((isExtSingle ? activeExt?.customTopic : '') || C().getDiversityOptions?.('drama')?.customTopic || '').trim();
    const externalBrief = isExtSingle ? String(activeExt?.brief || '').trim() : '';
    const externalBriefBlock = externalBrief
      ? `\nREAL-WORLD SCENARIO BRIEF (MUST FOLLOW): "${externalBrief}". Ground the ${activeSpec.turns}-turn dialogue directly in this real situation and its constraints rather than inventing an unrelated café or random office chat.`
      : '';
    const continuityBlock = continueFrom
      ? `\nPREVIOUS EPISODE CONTINUITY (EP ${continueFrom.epNum || 2}):
${(Array.isArray(continueFrom.history) && continueFrom.history.length ? continueFrom.history : [continueFrom.prevSummary]).filter(Boolean).map((h, i) => `- EP ${i + 1}: ${h}`).join('\n')}
- Previous title (DO NOT reuse this exact title; make a fresh title for EP ${continueFrom.epNum || 2}): "${continueFrom.prevTitle || ''}"
${continueFrom.twist ? `- NEXT-EPISODE TWIST (MUST HAPPEN): "${continueFrom.twist}"` : '- Advance naturally to the next realistic conflict or follow-up stage of this situation.'}`
      : '';
    const negotiationArcBlock = isExtDrama
      ? `\nEXTENSION 5-BEAT NEGOTIATION ARC (MANDATORY):
Structure all ${activeSpec.turns} turns as a realistic back-and-forth negotiation (NEVER let Speaker A immediately agree on turn 1 or 2!):
1. 亮出底線 (State bottom line & push back on the default option)
2. 條件拉鋸 (Counter-offer, ask follow-up constraint, or weigh trade-offs)
3. 條款確認 (Verify fees, waiver rules, deadlines, or policy limits)
4. 鎖定條件 (Pin down exact confirmation details / backup conditions)
5. 務實收尾 (Confirm receipt/next step calmly — leave room for bonus_improv_line)
- Include at most 1 core negotiation phrase per Role B turn so speech stays natural, NOT stuffed.
- On EVERY turn in "dialogue", fill "beat_zh" with a concise Traditional Chinese stage tag (≤ 6 chars, e.g. "亮出底線", "條件拉鋸", "條款確認", "鎖定條件", "務實收尾").`
      : '';
    const div = continueFrom
      ? {
          promptBlock: `Keep vocabulary strictly appropriate for CEFR ${st.selectedLevel}${(st.selectedLevel === 'A2+' || st.selectedLevel === 'B1') ? ' (exam-safe practical wording, no obscure regional slang)' : ''}.`,
          pickedSeed: { locales: [lockedSpkA?.accent || 'en-US', lockedSpkB?.accent || 'en-GB'] }
        }
      : (C().buildDiversityDirective
          ? C().buildDiversityDirective('drama', {
              isSitcom: st.dramaMode === 'sitcom',
              level: st.selectedLevel,
              customTopic: customDramaTopic,
              suppressRegionalSlang: st.selectedLevel === 'A2+',
              examSafeOnly: st.selectedLevel === 'A2+' || st.selectedLevel === 'B1',
              flipFromMeta: flipMeta || null,
              domainHint: customDramaTopic ? '' : (pickedSceneObj?.domain || '')
            })
          : { promptBlock: '', pickedSeed: { locales: ['en-US', 'en-GB'] } });

    const prompt = `Write a lively, ultra-natural English micro-drama dialogue for a Taiwanese learner at CEFR ${st.selectedLevel}.
${modeBlock}
${div.promptBlock}${externalBriefBlock}${continuityBlock}${negotiationArcBlock}
Target vocabulary words to weave in naturally: ${targetList}
Target word exact strings: ${JSON.stringify(targetRaw)}${idiomBlock}${grammarBlock}

${st.selectedLevel === 'A2+' ? 'A2+ WARM-UP SPEC: Use exactly 2 high-frequency practical target words/chunks, short natural sentences, ZERO obscure slang, and keep "bonus_idioms" to at most 1 item.\n' : ''}CRITICAL REQUIREMENTS:
1. ANTI-TEXTBOOK RULE: 100% authentic native spoken English—use natural contractions and phrasal verbs appropriate to each speaker's assigned accent, relationship, and register (never mix region-specific slang across accents). Match the register naturally to the topic and speakers' relationship; allow brief reactions (e.g. "Got it.", "Deal.") while keeping discourse-marker openers to at most 1 turn. NEVER use "Furthermore", "Moreover", "In conclusion", "How are you? I'm fine."
2. LENGTH: Exactly ${activeSpec.turns} dialogue turns total (alternating A, B, A, B...), total length around ${activeSpec.wordsRange} English words.
3. ROLE B PRIORITY: Place ALL (or almost all) of the target vocabulary words and target spoken idioms inside Speaker B's lines, because the learner will play Role B in Acting Mode!
4. REGISTER & TONE: Provide a concise top-level "register_tone" string (e.g. "同事間隨性非正式口語" or "朋友聚餐輕鬆口語").
5. CORE IDIOM & BONUS IDIOMS: Pick 1 core spoken reaction/idiom from Role B as "core_idiom" (for saving into the user's Idiom Vault), AND 1-2 additional high-value colloquialisms in "bonus_idioms". Each "bonus_idioms[].phrase" MUST match "dialogue[].en" verbatim (including exact casing) and MUST NOT overlap with "target_words" or "target_idioms".
6. ACTING & ANTI-LITERAL SCAFFOLDING:
   - Role A lines: fill "emotion_zh" only, and set "acting_cue_zh" and "l2_anti_literal_hint" to "".
   - Role B lines: fill "acting_cue_zh" (concrete emotion, pace, and stressed words matching the scene) and "l2_anti_literal_hint" (1 short line pairing an authentic chunk from the line with the Chinglish phrasing to avoid).
7. ${C().getAccentPromptInstruction()}
8. Include a "bonus_improv_line" spoken by Speaker A at the very end that throws an unexpected fun twist / follow-up question for Speaker B to improvise.
9. "episode_summary" must be under 90 Chinese characters summarizing what happened for future sitcom continuity.
10. SCENE CARD RULE: Fill "_scene_card" FIRST, then write "dialogue" following that relationship, friction_or_goal, and vibe. Use "_scene_card" only to anchor the opening tone—do NOT over-dramatize into soap-opera conflict or force every line to spell it out; keep realistic everyday/workplace pacing with room to breathe.

Return strict JSON ONLY matching this exact schema:
{
  "_scene_card": {
    "relationship": "<concise relationship between speakers>",
    "friction_or_goal": "<concise immediate small issue or info exchange>",
    "vibe": "<concise overall mood>"
  },
  "episode_title": "string (catchy short title)",
  "mode": "${st.dramaMode}",
  "register_tone": "<concise setting & tone label in Traditional Chinese>",
  "speakers": {
    "A": { "name": "<speaker A name>", "gender": "M|F", "accent": "<locale>", "accent_label": "<flag + region>" },
    "B": { "name": "<speaker B name>", "gender": "M|F", "accent": "<locale>", "accent_label": "<flag + region>" }
  },
  "target_words": ${JSON.stringify(targetRaw)},
  "target_idioms": ${JSON.stringify(targetIdiomsRaw)},
  "grammar_ids": ${JSON.stringify(activeMission ? [activeMission.nodeId] : [])},
  "core_idiom": {
    "phrase": "1 core spoken reaction or idiom from Role B",
    "zh_def": "自然台灣口語釋義（20字內）",
    "register_contrast": "普通平替：...",
    "collocation_chunk": "1個常見搭配語塊"
  },
  "bonus_idioms": [
    {
      "phrase": "exact verbatim idiom/slang from dialogue",
      "nuance_zh": "母語語感與自然台灣口語解釋（1句）",
      "plain_alt": "<plain everyday alternative>",
      "collocation_chunk": "<common collocation chunk>"
    }
  ],
  "dialogue": [
    {
      "turn": 1,
      "speaker": "A",${isExtDrama ? '\n      "beat_zh": "≤6字談判階段標籤（如 亮出底線 / 條件拉鋸 / 條款確認 / 鎖定條件 / 務實收尾）",' : ''}
      "emotion_zh": "2-6字情緒動作提示",
      "acting_cue_zh": "具體表演、語速與重音提示（Role B 必填）",
      "l2_anti_literal_hint": "<60-100 Traditional Chinese chars: 台灣人常見直譯錯法 -> 母語者骨架與語氣差異（Role B 必填）>",
      "en": "Natural English line",
      "zh": "自然台灣口語繁中翻譯"
    }
  ],
  "episode_summary": "string (under 90 Chinese chars)",
  "bonus_improv_line": {
    "speaker": "A",
    "en": "Unexpected follow-up line from A",
    "zh": "自然台灣口語繁中翻譯"
  },
  "curated_picks": [
    {
      "target_vault": "word|idiom|grammar",
      "expr": "B1+-C1 high-value word, idiom/chunk, or grammar formula (NO basic words or function words)",
      "zh": "自然繁中釋義",
      "casual_alt": "口語平替",
      "reason_badge": "✨ 替換平庸詞|🔗 黃金搭配詞|💬 母語口頭禪|📐 句型升級公式",
      "tag": "optional vault tag",
      "grammar_node_id": "<valid_node_id> (required when target_vault is grammar)",
      "example_en": "exact sentence or natural example",
      "why_used_zh": "60-120字 1v1 家教語氣／搭配邊界／防直譯說明",
      "is_regional_slang": false,
      "region_badge": "optional flag + region"
    }
  ]
}`;

    try {
      const data = await C().callGeminiJSON(prompt, {
        thinkingLevel: 'medium',
        maxOutputTokens: 12288,
        signal: st.genAbortCtrl.signal
      });
      if (st.genTimer) { clearInterval(st.genTimer); st.genTimer = null; }
      const wasAborted = st.genAbortCtrl?.signal?.aborted || extSignal?.aborted;
      st.genAbortCtrl = null;
      if (extSignal) extSignal.removeEventListener('abort', onExtAbort);
      st.isGenerating = false;
      st.genElapsedSec = 0;
      if (wasAborted) {
        C().dismissActiveGen?.();
        ctx.render();
        return { ok: false, aborted: true };
      }
      if (!data || !Array.isArray(data.dialogue) || data.dialogue.length < 4) {
        throw new Error('劇本格式異常，請再試一次');
      }
      const normLoc = (l) => (V().normalizeLocale ? V().normalizeLocale(l) : (l || 'en-US'));
      if (data.speakers?.A) data.speakers.A.accent = normLoc(continueFrom?.speakers?.A?.accent || data.speakers.A.accent || div.pickedSeed?.locales?.[0]);
      if (data.speakers?.B) data.speakers.B.accent = normLoc(continueFrom?.speakers?.B?.accent || data.speakers.B.accent || div.pickedSeed?.locales?.[1]);
      if (continueFrom?.speakers?.A?.name && data.speakers?.A) data.speakers.A.name = continueFrom.speakers.A.name;
      if (continueFrom?.speakers?.B?.name && data.speakers?.B) data.speakers.B.name = continueFrom.speakers.B.name;
      if (continueFrom && data.episode_title && continueFrom.prevTitle &&
          String(data.episode_title).trim().toLowerCase() === String(continueFrom.prevTitle).trim().toLowerCase()) {
        data.episode_title = `${String(data.episode_title).trim()} · EP ${continueFrom.epNum || 2}`;
      }
      data._scene_brief = div.pickedSeed?.briefZh || '';
      data.meta_tags = {
        accent_pair: div.pickedSeed?.accentPair?.id || 'gb_us',
        voice_locales: [data.speakers?.A?.accent || 'en-US', data.speakers?.B?.accent || 'en-GB'],
        persona_dynamic: div.pickedSeed?.persona || '',
        topic: data.episode_title || '',
        topic_angle: div.pickedSeed?.topic || '',
        setting_city: div.pickedSeed?.settingCity || '',
        conflict_type: div.pickedSeed?.conflict || '',
        vibe: div.pickedSeed?.vibe || '',
        characters: [data.speakers?.A?.name, data.speakers?.B?.name].filter(Boolean),
        regional_idioms: div.pickedSeed?.regionalCandidates || []
      };
      if (!Array.isArray(data.grammar_ids)) data.grammar_ids = [];
      const matchTerms = (lineEn, terms) => {
        const low = String(lineEn || '').toLowerCase();
        const toks = low.split(/[^a-z'-]+/).map(t => C().lemmatizeWord ? C().lemmatizeWord(t) : t).filter(Boolean);
        return (terms || []).filter(term => {
          const tLow = String(term || '').toLowerCase().trim();
          if (!tLow) return false;
          if (low.includes(tLow)) return true;
          const tLem = C().lemmatizeWord ? C().lemmatizeWord(tLow) : tLow;
          return !tLow.includes(' ') && toks.includes(tLem);
        });
      };
      data.dialogue = data.dialogue.map(turn => ({
        ...turn,
        used_target_words: matchTerms(turn.en, data.target_words || targetRaw),
        used_target_idioms: matchTerms(turn.en, data.target_idioms || targetIdiomsRaw)
      }));
      C().normalizeHighlights?.(data);
      C().recordGenHistory?.('drama', { ...data.meta_tags, grammar_ids: data.grammar_ids });
      data._isPreset = false;
      data._scene = st.dramaMode === 'sitcom' ? '連續劇 Sitcom' : (activeExt?.sceneHint || st.selectedScene);
      data._level = st.selectedLevel;
      if (activeExt) {
        data._externalSource = activeExt.sourceLabel;
        if (activeExt.isExtension) {
          data._isExtension = true;
          data._extEp = continueFrom?.epNum || activeExt.extEp || 1;
          const histSrc = Array.isArray(continueFrom?.history) && continueFrom.history.length
            ? continueFrom.history
            : (Array.isArray(activeExt.extHistory) ? activeExt.extHistory : null);
          if (histSrc && histSrc.length) data._extHistory = histSrc.slice(-3);
          if (activeExt.brief) data._extBrief = activeExt.brief;
        }
        if (activeExt.sourceTitle) data._sourceTitle = activeExt.sourceTitle;
        if (activeExt.targetGrammar) data._targetGrammar = activeExt.targetGrammar;
        if (activeExt.targetGrammarNodeId) data._targetGrammarNodeId = activeExt.targetGrammarNodeId;
        if (activeExt.sourceLabel) data._sourceLabel = activeExt.sourceLabel;
        // Clear one-shot external config so subsequent manual generations don't stay stuck in external mode
        if (st.externalConfig === activeExt) st.externalConfig = null;
      }
      if (st.dramaMode === 'sitcom') data._epNum = epNum;
      st.episode = data;
      st.episodeByMode[st.dramaMode] = data;
      if (Array.isArray(data.bonus_idioms) && data.bonus_idioms.length) {
        C().cacheVocabGlossary?.(data.bonus_idioms.map(b => ({
          word: b.phrase,
          pos: 'idiom',
          level: data._level || 'B2',
          zh_def: b.nuance_zh || '',
          register_contrast: b.plain_alt ? `普通平替：${b.plain_alt}` : '',
          collocation_chunk: b.collocation_chunk || ''
        })));
      }
      st.condExpanded[st.dramaMode] = false;
      st.showSequelComposer = false;
      st.sequelTwistInput = '';
      st.genError = null;
      if (st.dramaMode === 'sitcom' && data.episode_summary) {
        s.sitcomHistory = [...(s.sitcomHistory || []), String(data.episode_summary).slice(0, 100)].slice(-3);
        C().saveState();
      }
      const savedId = C().pushRecentHistory('drama', data);
      ctx.resetActingState();
      ctx.checkDramaAudioCache();
      const modalOpen = !document.getElementById('modal-drama')?.classList.contains('hidden');
      if (modalOpen) {
        C().dismissActiveGen?.();
        C().showToast(`已生成微短劇：${data.episode_title}`);
        ctx.render();
      } else {
        C().completeActiveGen?.(genId, savedId);
      }
      return { ok: true };
    } catch (e) {
      if (st.genTimer) { clearInterval(st.genTimer); st.genTimer = null; }
      const wasAborted = e?.aborted || st.genAbortCtrl?.signal?.aborted || extSignal?.aborted;
      st.genAbortCtrl = null;
      if (extSignal) extSignal.removeEventListener('abort', onExtAbort);
      st.isGenerating = false;
      st.genElapsedSec = 0;
      if (!wasAborted) {
        st.genError = e;
        C().failActiveGen?.(genId, C().mapApiError?.(e)?.title || e.message);
      } else {
        C().dismissActiveGen?.();
      }
      ctx.render();
      return { ok: false, aborted: Boolean(wasAborted), error: st.genError };
    }
  }

  function continueExtensionEpisode() {
    if (!st.episode || !st.episode._isExtension) return;
    ctx.stopPlayback();
    const ep = st.episode;
    const srcTitle = String(ep._sourceTitle || ep._externalSource || ep.episode_title || '').trim();
    const srcLabel = String(ep._sourceLabel || (srcTitle ? `延伸微短劇 · ${srcTitle}` : '延伸微短劇')).trim();
    const history = [
      ...(Array.isArray(ep._extHistory) ? ep._extHistory : []),
      ep.episode_summary || ''
    ].map(x => String(x || '').trim()).filter(Boolean).slice(-3);
    const nextEp = (ep._extEp || 1) + 1;
    const twist = String(document.getElementById('drama-sequel-twist')?.value ?? st.sequelTwistInput ?? '').trim();
    const brief = String(ep._extBrief || ep.episode_summary || '').trim();
    st.showSequelComposer = false;
    st.sequelTwistInput = '';
    return generateFromExternal({
      customTopic: srcTitle,
      brief,
      level: ep._level || st.selectedLevel,
      isExtension: true,
      sourceTitle: srcTitle,
      sourceLabel: srcLabel,
      continueFrom: {
        prevTitle: ep.episode_title || '',
        prevSummary: ep.episode_summary || '',
        history,
        epNum: nextEp,
        speakers: ep.speakers ? JSON.parse(JSON.stringify(ep.speakers)) : null,
        twist
      }
    });
  }

  function flipPerspectiveReplay() {
    if (!st.episode) return;
    ctx.stopPlayback();
    const ep = st.episode;
    const fallbackMeta = {
      topic: ep.episode_title || ep._scene || '',
      persona_dynamic: ep._scene || '',
      regional_idioms: (ep.bonus_idioms || []).map(b => b.phrase).filter(Boolean)
    };
    const meta = (ep.meta_tags && ep.meta_tags.topic) ? ep.meta_tags : fallbackMeta;
    if (ep._isExtension) {
      const srcTitle = String(ep._sourceTitle || ep._externalSource || ep.episode_title || '').trim();
      const srcLabel = String(ep._sourceLabel || (srcTitle ? `延伸微短劇 · ${srcTitle}` : '延伸微短劇')).trim();
      const brief = String(ep._extBrief || ep.episode_summary || '').trim();
      if (ep._level && LEVEL_SPECS[ep._level]) st.selectedLevel = ep._level;
      st.externalConfig = {
        targetWords: [],
        targetGrammar: ep._targetGrammar || '',
        targetGrammarNodeId: ep._targetGrammarNodeId || '',
        sourceLabel: srcLabel,
        sourceTitle: srcTitle,
        isExtension: true,
        extEp: ep._extEp || 1,
        extHistory: Array.isArray(ep._extHistory) ? ep._extHistory.slice(-3) : null,
        continueFrom: null,
        sceneHint: '',
        customTopic: srcTitle,
        brief
      };
      st.dramaMode = 'single';
    }
    return generateEpisode({ flipFromMeta: meta });
  }

  return {
    getVocabPool,
    pickTargetWords,
    rerollTargetWords,
    swapTargetWord,
    clearExternalConfig,
    generateFromExternal,
    cancelGeneration,
    generateEpisode,
    continueExtensionEpisode,
    flipPerspectiveReplay
  };
};
