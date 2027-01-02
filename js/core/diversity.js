/* ============================================================================
   Core Sub-Module: Diversity Engine, Generation History & Home Preview
   Registers on window.__DTCoreModules.diversity
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};
window.__DTCoreModules.diversity = (deps) => {
  const {
    getState, getTodayStr, pickRandom, escapeHtml, escapeAttr, getRecentHistory,
    pickFamiliarGrammarItem, pickFamiliarIdiomItem
  } = deps;
  const GEN_HISTORY_KEY = 'dt_gen_history';

  const DIVERSITY_MATRIX = (typeof globalThis !== 'undefined' && globalThis.DT_SHARED_MATRIX)
    ? globalThis.DT_SHARED_MATRIX
    : {};

  function getGenHistory(module) {
    try {
      const raw = localStorage.getItem(GEN_HISTORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      const list = parsed && Array.isArray(parsed[module]) ? parsed[module] : [];
      return list;
    } catch (e) {
      return [];
    }
  }

  function recordGenHistory(module, metaTags = {}) {
    if (!module || !metaTags || typeof metaTags !== 'object') return;
    try {
      const raw = localStorage.getItem(GEN_HISTORY_KEY);
      const all = (raw && typeof JSON.parse(raw) === 'object') ? JSON.parse(raw) : {};
      const list = Array.isArray(all[module]) ? all[module] : [];
      const entry = {
        module,
        accent_pair: String(metaTags.accent_pair || '').trim(),
        voice_locales: Array.isArray(metaTags.voice_locales) ? metaTags.voice_locales.filter(Boolean) : [],
        persona_dynamic: String(metaTags.persona_dynamic || '').trim(),
        topic: String(metaTags.topic || '').trim(),
        topic_angle: String(metaTags.topic_angle || '').trim(),
        setting_city: String(metaTags.setting_city || '').trim(),
        conflict_type: String(metaTags.conflict_type || '').trim(),
        vibe: String(metaTags.vibe || '').trim(),
        characters: Array.isArray(metaTags.characters) ? metaTags.characters.filter(Boolean) : [],
        regional_idioms: Array.isArray(metaTags.regional_idioms) ? metaTags.regional_idioms.filter(Boolean) : [],
        grammar_ids: normalizeGrammarIds(metaTags.grammar_ids || []),
        ts: Date.now()
      };
      all[module] = [entry, ...list].slice(0, 20);
      localStorage.setItem(GEN_HISTORY_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  const _divUiState = {
    reading: { open: false, mood: 'random', customTopic: '', chipOffset: 0 },
    listening: { open: false, mood: 'random', customTopic: '', chipOffset: 0 },
    drama: { open: false, mood: 'random', customTopic: '', chipOffset: 0 }
  };

  function getDiversityOptions(module) {
    const st = _divUiState[module] || { mood: 'random', customTopic: '' };
    return { mood: st.mood || 'random', customTopic: String(st.customTopic || '').trim() };
  }

  function _rerenderModule(module) {
    if (module === 'reading') window.DTReading?.render?.();
    else if (module === 'listening') window.DTListening?.render?.();
    else if (module === 'drama') window.DTDrama?.render?.();
  }

  function toggleDiversityPanel(module) {
    if (!_divUiState[module]) return;
    _divUiState[module].open = !_divUiState[module].open;
    _rerenderModule(module);
  }

  function setDiversityMood(module, mood) {
    if (!_divUiState[module]) return;
    _divUiState[module].mood = mood || 'random';
    _rerenderModule(module);
  }

  function setDiversityTopic(module, val) {
    if (!_divUiState[module]) return;
    _divUiState[module].customTopic = String(val || '');
  }

  function rerollDiversityChips(module) {
    if (!_divUiState[module]) return;
    _divUiState[module].chipOffset = (_divUiState[module].chipOffset + 3) % DIVERSITY_MATRIX.INSPIRATION_CHIPS.length;
    _rerenderModule(module);
  }

  function pickDiversityChip(module, chipText) {
    if (!_divUiState[module]) return;
    _divUiState[module].customTopic = String(chipText || '').trim();
    _rerenderModule(module);
  }

  function renderDiversityControls(module) {
    const st = _divUiState[module] || { open: false, mood: 'random', customTopic: '', chipOffset: 0 };
    const chips = DIVERSITY_MATRIX.INSPIRATION_CHIPS;
    const shownChips = [0, 1, 2].map(i => chips[(st.chipOffset + i) % chips.length]);
    const hasCustom = Boolean(st.customTopic.trim() || st.mood !== 'random');

    return `
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <button type="button" onclick="DTCore.toggleDiversityPanel('${escapeAttr(module)}')"
                  class="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors"
                  style="background:${st.open || hasCustom ? 'var(--accent-soft)' : 'var(--elevated)'};color:${st.open || hasCustom ? 'var(--accent-hover)' : 'var(--muted)'};border:1px solid var(--border);">
            <span>✨ 自訂靈感／換口味</span>
            ${hasCustom ? `<span class="w-1.5 h-1.5 rounded-full" style="background:var(--accent);"></span>` : ''}
            <span class="text-[10px]">${st.open ? '▲' : '▼'}</span>
          </button>
          ${hasCustom && !st.open ? `<span class="text-[11px] truncate" style="color:var(--fg-soft);">${escapeHtml(st.customTopic.trim() || DIVERSITY_MATRIX.SOFT_MOOD_CAPSULES.find(c => c.id === st.mood)?.label || '')}</span>` : ''}
        </div>

        ${st.open ? `
          <div class="rounded-2xl p-3.5 space-y-3" style="background:var(--elevated);border:1px solid var(--border);">
            <div class="flex flex-wrap gap-1.5">
              ${DIVERSITY_MATRIX.SOFT_MOOD_CAPSULES.map(c => `
                <button type="button" onclick="DTCore.setDiversityMood('${escapeAttr(module)}','${escapeAttr(c.id)}')"
                        class="btn-press px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors"
                        style="${st.mood === c.id ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--card);color:var(--muted);'}">${escapeHtml(c.label)}</button>
              `).join('')}
            </div>

            <input type="text" value="${escapeAttr(st.customTopic)}"
                   oninput="DTCore.setDiversityTopic('${escapeAttr(module)}', this.value)"
                   placeholder="輸入任何想聊的主題、國籍或情境，留空則全隨機…"
                   class="dt-field w-full h-9 px-3 text-xs outline-none" />

            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[11px]" style="color:var(--muted);">靈感：</span>
              ${shownChips.map(ch => `
                <button type="button" onclick="DTCore.pickDiversityChip('${escapeAttr(module)}','${escapeAttr(ch)}')"
                        class="btn-press px-2 py-0.5 rounded-lg text-[11px] font-medium"
                        style="background:var(--card);color:var(--fg-soft);border:1px solid var(--border);">${escapeHtml(ch)}</button>
              `).join('')}
              <button type="button" onclick="DTCore.rerollDiversityChips('${escapeAttr(module)}')"
                      class="btn-press px-2 py-0.5 rounded-lg text-[11px]"
                      style="background:var(--card);color:var(--accent-hover);" title="換一批靈感">🔄</button>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function buildDiversityDirective(module, options = {}) {
    const mod = ['reading', 'listening', 'drama', 'speaking'].includes(module) ? module : 'listening';
    const history = getGenHistory(mod);
    const recent8 = history.slice(0, 8);
    const s = getState();

    // 1. Respect options.examSafeOnly when picking accent pair
    let accentPool = DIVERSITY_MATRIX.ACCENT_CULTURE_PAIRS;
    if (options.examSafeOnly) {
      accentPool = accentPool.filter(p => p.examSafe);
    }
    const recentAccents = new Set(recent8.map(h => h.accent_pair).filter(Boolean));
    const freshAccents = accentPool.filter(p => !recentAccents.has(p.id));
    const homeSeed = (!options.flipFromMeta && _pinnedHomeSeed) ? _pinnedHomeSeed : null;
    const pickedAccent = (homeSeed && accentPool.find(p => p.id === homeSeed.accentPair?.id))
      || pickRandom(freshAccents.length ? freshAccents : accentPool, 1)[0]
      || accentPool[0];

    // 2. Pick persona, names, topic, conflict, vibe (or flip from previous meta_tags)
    const flip = options.flipFromMeta && typeof options.flipFromMeta === 'object' ? options.flipFromMeta : null;
    const recentTopics = recent8.map(h => h.topic_angle || h.topic).filter(Boolean);
    const recentCities = new Set(recent8.slice(0, 4).map(h => h.setting_city).filter(Boolean));
    const recentVibes = new Set(recent8.slice(0, 3).map(h => h.vibe).filter(Boolean));
    const recentConflicts = new Set(recent8.slice(0, 4).map(h => h.conflict_type).filter(Boolean));
    const recentChars = [...new Set(recent8.flatMap(h => h.characters || []).filter(Boolean))];
    const recentIdioms = [...new Set(recent8.flatMap(h => h.regional_idioms || []).filter(Boolean))];

    const mood = options.softMood || getDiversityOptions(mod).mood || 'random';
    const domainHint = options.domainHint || (mood === 'random' ? '' : mood);
    const customTopic = String(options.customTopic ?? getDiversityOptions(mod).customTopic ?? '').trim();
    const isFocusedRealTopic = Boolean(customTopic || options.useNews) && !flip;

    let personaSeed = '';
    let resolvedDomain = domainHint || 'slang';
    let pickedFrame = null;
    let pickedRoleA = '';
    if (isFocusedRealTopic) {
      personaSeed = '';
      resolvedDomain = domainHint || (mod === 'reading' ? 'culture' : 'slang');
    } else if (flip && flip.persona_dynamic) {
      personaSeed = `FLIPPED PERSONA DYNAMIC: Reverse the roles/stances from "${flip.persona_dynamic}" so Speaker B now holds the opposite side of the situation!`;
    } else {
      const frames = DIVERSITY_MATRIX.SCENARIO_FRAMES.filter(f => !domainHint || f.domain === domainHint);
      const framePool = frames.length ? frames : DIVERSITY_MATRIX.SCENARIO_FRAMES;
      const recentSet = new Set(recent8.map(h => h.persona_dynamic).filter(Boolean));
      for (let attempt = 0; attempt < 20; attempt++) {
        const fr = pickRandom(framePool, 1)[0];
        const rA = pickRandom(fr.roleA, 1)[0];
        const rB = pickRandom(fr.roleB, 1)[0];
        if (rA === rB) continue;
        const tp = pickRandom(DIVERSITY_MATRIX.TEMPERAMENT_PAIRS, 1)[0];
        const flipT = Math.random() < 0.5;
        const cand = `${DIVERSITY_MATRIX.PERSONA_ARCHETYPES[rA]}（${flipT ? tp[0] : tp[1]}） vs. ${DIVERSITY_MATRIX.PERSONA_ARCHETYPES[rB]}（${flipT ? tp[1] : tp[0]}）`;
        if (!recentSet.has(cand)) {
          personaSeed = cand;
          pickedFrame = fr;
          pickedRoleA = DIVERSITY_MATRIX.PERSONA_ARCHETYPES[rA] || '';
          resolvedDomain = fr.domain || resolvedDomain;
          break;
        }
      }
      if (!personaSeed) personaSeed = pickRandom(DIVERSITY_MATRIX.PERSONA_DYNAMICS, 1)[0];
    }

    const effectiveLocales = (pickedFrame?.sameRegion && pickedAccent.locales?.[0])
      ? [pickedAccent.locales[0], pickedAccent.locales[0]]
      : (pickedAccent.locales || ['en-US', 'en-GB']);

    let topicSeed = '';
    if (flip && flip.topic) {
      topicSeed = `SAME TOPIC, FLIPPED PERSPECTIVE: Keep the core topic "${flip.topic}" and weave in some of these expressions (${(flip.regional_idioms || []).join(', ') || 'natural situational phrasing'}), but COMPLETELY FLIP the perspective!`;
    } else if (options.useNews) {
      topicSeed = customTopic
        ? `Search recent real-world news (last 7-14 days) about "${customTopic}" and ground the content in a real event.`
        : `Search recent real-world international news (last 7-14 days) on tech, economy, lifestyle, or culture.`;
    } else if (customTopic) {
      topicSeed = `USER INSPIRATION SEED (HIGHEST PRIORITY): "${customTopic}". Build an authentic scenario around this.`;
    } else {
      const pool = DIVERSITY_MATRIX.TOPIC_DOMAINS[resolvedDomain] || DIVERSITY_MATRIX.TOPIC_DOMAINS.slang;
      const freshTopics = pool.filter(t => !recentTopics.includes(t));
      topicSeed = pickRandom(freshTopics.length ? freshTopics : pool, 1)[0];
    }

    const freshNames = DIVERSITY_MATRIX.NAME_POOL.filter(n => !recentChars.includes(n));
    const names = options.isSitcom
      ? (Array.isArray(s.sitcomCast) && s.sitcomCast.length >= 2 ? s.sitcomCast : (s.sitcomCast = pickRandom(DIVERSITY_MATRIX.NAME_POOL, 2)))
      : pickRandom(freshNames.length >= 2 ? freshNames : DIVERSITY_MATRIX.NAME_POOL, 2);

    const conflictPool = DIVERSITY_MATRIX.NARRATIVE_CONFLICTS[mod] || DIVERSITY_MATRIX.NARRATIVE_CONFLICTS.listening;
    const freshConflicts = conflictPool.filter(c => !recentConflicts.has(c));
    const conflict = pickRandom(freshConflicts.length ? freshConflicts : conflictPool, 1)[0];
    const vibePool = DIVERSITY_MATRIX.VIBE_FILTERS || [];
    const freshVibes = vibePool.filter(v => !recentVibes.has(v.id) && !recentVibes.has(v.label));
    const vibe = homeSeed?.vibe || pickRandom(freshVibes.length ? freshVibes : vibePool, 1)[0];
    if (homeSeed) _pinnedHomeSeed = null;

    // Main-theme = 1 guardrail: skip cultural habit cue when vibe already carries dry_humor; otherwise ~35% subtle cue
    const cultureCues = (vibe.id === 'dry_humor') ? [] : effectiveLocales.map((loc, idx) => {
      if (Math.random() > 0.35) return '';
      const pool = DIVERSITY_MATRIX.CULTURE_HABITS?.[loc] || [];
      if (!pool.length) return '';
      return `Speaker ${idx === 0 ? 'A' : 'B'} (${loc}) ${pickRandom(pool, 1)[0]}`;
    }).filter(Boolean);

    // 3. Constraint Budget = 1 (Grammar Mission OR 1 Map Blindspot/Unseen OR 1 Vault Familiar Item)
    const cityPool = DIVERSITY_MATRIX.SETTING_CITIES?.[effectiveLocales[0]] || ['Seattle', 'London'];
    const freshCities = cityPool.filter(c => !recentCities.has(c));
    const settingCity = pickRandom(freshCities.length ? freshCities : cityPool, 1)[0];
    const REGIONAL_EXPR_BANK = DIVERSITY_MATRIX.REGIONAL_EXPR_BANK || {};
    const pickedRegionalPool = effectiveLocales
      .flatMap(loc => REGIONAL_EXPR_BANK[loc] || REGIONAL_EXPR_BANK['en-US'] || []);
    const uniqueRegionalPool = Array.from(new Set(pickedRegionalPool)).filter(e => !recentIdioms.includes(e));
    const optionalRegionalCandidates = pickRandom(uniqueRegionalPool.length >= 3 ? uniqueRegionalPool : pickedRegionalPool, 3);

    const lvl = options.level || 'B2';
    const levelFilteredNodes = GRAMMAR_MASTER_NODES.filter(n => {
      if (lvl === 'A2+') return ['G01', 'G02', 'G03', 'G04', 'G07'].includes(n.id);
      if (lvl === 'B1') return n.level <= 2;
      return true;
    });

    let targetConstraintLine = '';
    const activeMission = getActiveGrammarMission();
    if (activeMission) {
      targetConstraintLine = `LANGUAGE TARGET (Constraint Budget = 1): Naturally weave [${activeMission.nodeId}] ${activeMission.title} (${activeMission.formula}) into the content${mod === 'drama' ? ' (especially Speaker B lines)' : ''}, and include "${activeMission.nodeId}" in "grammar_ids".`;
    } else if (history.length % 2 === 0) {
      // Even turn: pick 1 blindspot or unseen grammar node from dt_grammar_map_state (filtered by CEFR level)
      const mapSt = getGrammarMapState();
      const blindNodes = levelFilteredNodes.filter(n => mapSt[n.id]?.blindspot);
      const unseenNodes = levelFilteredNodes.filter(n => !mapSt[n.id] || mapSt[n.id].status === 'unseen');
      const pool = blindNodes.length ? blindNodes : (unseenNodes.length ? unseenNodes : levelFilteredNodes);
      const pickedNode = pickRandom(pool, 1)[0];
      if (pickedNode) {
        targetConstraintLine = `BACKGROUND GRAMMAR NOURISHMENT (Constraint Budget = 1): Naturally incorporate [${pickedNode.id}] ${pickedNode.title} (${pickedNode.formula}) into one natural moment without forcing textbook stiffness, and include "${pickedNode.id}" in "grammar_ids".`;
      }
    } else {
      // Odd turn: pick 1 familiar item from dt_idiom_vault or dt_grammar_vault
      const famIdiom = mod !== 'reading' ? pickFamiliarIdiomItem() : null;
      const famGrammar = mod === 'reading' ? pickFamiliarGrammarItem() : null;
      if (famIdiom) {
        targetConstraintLine = `FAMILIAR REAPPEARANCE (Constraint Budget = 1): Naturally weave previously saved idiom "${famIdiom.word}" into one line and mark "is_familiar_reappearance": true.`;
      } else if (famGrammar) {
        targetConstraintLine = `FAMILIAR REAPPEARANCE (Constraint Budget = 1): Naturally weave previously saved structure "${famGrammar.formula || famGrammar.original_sentence}" into one paragraph and mark "is_familiar_reappearance": true.`;
      }
    }

    const avoidLines = [];
    if (recentTopics.length) avoidLines.push(`Recent topics: ${recentTopics.slice(0, 6).join(' | ')}`);
    if (!options.isSitcom && recentChars.length) avoidLines.push(`Recent names: ${recentChars.slice(0, 10).join(', ')}`);
    if (recentIdioms.length) avoidLines.push(`Recent idioms: ${recentIdioms.slice(0, 10).join(', ')}`);

    const accentHintsLine = options.suppressRegionalSlang
      ? `- Accent & Culture Pair: ${pickedAccent.label} (${effectiveLocales.join(' / ')}). Hints: Clear everyday international English (NO obscure regional slang; max 1 common phrasal verb).`
      : `- Accent & Culture Pair: ${pickedAccent.label} (${effectiveLocales.join(' / ')}). Hints: ${pickedAccent.slangHints}`;

    const domainZhMap = { workplace: '職場', slang: '日常', culture: '文化' };
    const domainLabel = domainZhMap[resolvedDomain] || '綜合';
    const briefZh = `[${domainLabel}] ${personaSeed} ｜ 焦點：${conflict}`;

    const rhythmPlan = (mod === 'listening' || mod === 'drama' || mod === 'speaking')
      ? pickRandom(DIVERSITY_MATRIX.TURN_RHYTHM_BLUEPRINTS || [], 1)[0]
      : null;

    if (isFocusedRealTopic) {
      const focusedTopicLine = options.useNews
        ? (customTopic
          ? `Search recent real-world news (last 7-14 days) about "${customTopic}" and ground the content strictly in verified facts.`
          : `Search recent real-world international news (last 7-14 days) and ground the content strictly in verified facts.`)
        : `STRICT TOPIC FOCUS: Ground the content directly in real-world facts, logic, and practical trade-offs of "${customTopic}". Do NOT invent unrelated cities, fictional café dialogues, random character dramas, or forced behavioral-economics moralizing.`;
      const focusedBlock = [
        `[FOCUSED REAL-WORLD MODE — RANDOM DIVERSITY DISABLED]`,
        focusedTopicLine,
        accentHintsLine,
        targetConstraintLine ? `- ${targetConstraintLine}` : '',
        avoidLines.length ? `- Avoid repeating: ${avoidLines.join(' ; ')}` : ''
      ].filter(Boolean).join('\n');

      return {
        promptBlock: focusedBlock,
        pickedSeed: {
          domain: resolvedDomain,
          briefZh: customTopic ? `[自訂] ${customTopic}` : `[真實新聞] 依搜尋事實生成`,
          rhythmPlan: null,
          settingCity: '',
          speakerRoleA: '',
          accentPair: pickedAccent,
          locales: effectiveLocales,
          persona: '',
          cultureCues: [],
          names: [],
          topic: customTopic || 'recent news',
          conflict: '',
          vibe: '',
          regionalCandidates: []
        }
      };
    }

    const promptBlock = [
      `[MULTI-CULTURAL DIVERSITY SEED]`,
      accentHintsLine,
      `- Setting / City: ${settingCity} (ground everyday details in this city naturally)`,
      `- Persona Dynamic (Primary): ${personaSeed}`,
      mod === 'speaking' ? `- Role Assignment: AI plays Speaker A, User plays Speaker B.` : '',
      cultureCues.length ? `- Optional Cultural Nuance (do NOT stereotype): ${cultureCues.join(' ; ')}` : '',
      `- Character Names: ${names.join(' & ')}`,
      `- Topic / Scenario: ${topicSeed}`,
      `- Situational Dynamic: ${conflict}`,
      `- Vibe Filter: ${vibe.label}`,
      rhythmPlan ? `- Rhythm Guide: ${rhythmPlan.join(' | ')}` : '',
      targetConstraintLine ? `- ${targetConstraintLine}` : '',
      (!options.suppressRegionalSlang && optionalRegionalCandidates.length) ? `- Optional regional expressions you MAY naturally use mid-sentence if they fit (pick at most 1, do NOT force): ${optionalRegionalCandidates.join(', ')}` : '',
      avoidLines.length ? `- STRICTLY AVOID repeating: ${avoidLines.join(' ; ')}` : ''
    ].filter(Boolean).join('\n');

    return {
      promptBlock,
      pickedSeed: {
        domain: resolvedDomain,
        briefZh,
        rhythmPlan,
        settingCity,
        speakerRoleA: pickedRoleA,
        accentPair: pickedAccent,
        locales: effectiveLocales,
        persona: personaSeed,
        cultureCues,
        names,
        topic: topicSeed,
        conflict,
        vibe: vibe.id,
        regionalCandidates: optionalRegionalCandidates
      }
    };
  }

  let _pinnedHomeSeed = null;

  function getHomeDiversityPreview() {
    if (!_pinnedHomeSeed) {
      const pool = DIVERSITY_MATRIX.ACCENT_CULTURE_PAIRS;
      const accentPair = pickRandom(pool, 1)[0] || pool[0];
      const vibe = pickRandom(DIVERSITY_MATRIX.VIBE_FILTERS, 1)[0];
      _pinnedHomeSeed = { accentPair, vibe };
    }
    return _pinnedHomeSeed;
  }

  function swapHomeDiversityPreview() {
    const curId = _pinnedHomeSeed?.accentPair?.id;
    const pool = DIVERSITY_MATRIX.ACCENT_CULTURE_PAIRS;
    const others = pool.filter(p => p.id !== curId);
    const accentPair = pickRandom(others.length ? others : pool, 1)[0] || pool[0];
    const vibe = pickRandom(DIVERSITY_MATRIX.VIBE_FILTERS, 1)[0];
    _pinnedHomeSeed = { accentPair, vibe };
    return _pinnedHomeSeed;
  }

  return {
    DIVERSITY_MATRIX, getGenHistory, recordGenHistory, getDiversityOptions,
    toggleDiversityPanel, setDiversityMood, setDiversityTopic, rerollDiversityChips,
    pickDiversityChip, renderDiversityControls, buildDiversityDirective,
    getHomeDiversityPreview, swapHomeDiversityPreview
  };
};
