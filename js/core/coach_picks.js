/* ============================================================================
   Core Sub-Module: Coach Picks Box (3-Layer Filter + Map Weighting + Triage)
   Registers on window.__DTCoreModules.coachPicks
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};
window.__DTCoreModules.coachPicks = (deps) => {
  const {
    getState, getTodayStr, normalizeKey, escapeHtml, escapeAttr, showToast, renderGlobalMetrics,
    addWordsWithDedup, getWordCacheItem, getGrammarNodeById, isValidGrammarId, getGrammarMapState,
    hasGrammarVaultItem, hasIdiomVaultItem, addGrammarVaultItem, addIdiomVaultItem
  } = deps;
  const COACH_PICK_BLACKLIST = new Set([
    'the very', 'such as', 'however', 'therefore', 'moreover', 'in addition',
    'for example', 'for instance', 'a lot of', 'lots of', 'kind of', 'sort of',
    'because of', 'in fact', 'of course', 'as well', 'and so on'
  ]);

  const _coachPicksRegistry = {};

  function _normalizePickTarget(pick) {
    const t = String(pick?.target_vault || '').toLowerCase().trim();
    if (t === 'word' || t === 'idiom' || t === 'grammar') return t;
    const badge = String(pick?.reason_badge || '');
    if (badge.includes('句型') || badge.includes('文法') || pick?.grammar_node_id || pick?.formula) return 'grammar';
    if (badge.includes('搭配') || badge.includes('口頭禪') || badge.includes('慣用')) return 'idiom';
    return 'word';
  }

  function _filterAndWeightCoachPicks(rawPicks) {
    if (!Array.isArray(rawPicks) || !rawPicks.length) return [];
    const s = getState();
    const existingWords = new Set((s.words || []).filter(w => w.type !== 'sentence_fix').map(w => normalizeKey(w.word)));
    const mapState = getGrammarMapState();
    const seenKeys = new Set();
    const processed = [];

    rawPicks.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const expr = String(raw.expr || raw.word || raw.phrase || raw.formula || '').trim();
      const nk = normalizeKey(expr);
      if (!nk || COACH_PICK_BLACKLIST.has(nk) || window.DTData?.A1_A2_BLOCKLIST?.has(nk)) return;
      if (seenKeys.has(nk)) return;

      const target = _normalizePickTarget(raw);
      if (target === 'word' && existingWords.has(nk)) return;
      if (target === 'idiom' && hasIdiomVaultItem(expr)) return;
      if (target === 'grammar' && hasGrammarVaultItem(raw.original_sentence || expr, raw.formula || expr)) return;

      seenKeys.add(nk);
      const nodeIdRaw = String(raw.grammar_node_id || '').trim().toUpperCase();
      const nodeId = isValidGrammarId(nodeIdRaw) ? nodeIdRaw : '';
      const nodeSt = nodeId ? (mapState[nodeId] || { status: 'unseen', blindspot: false }) : null;

      let priority = 2;
      let mapBadge = '';
      if (target === 'grammar' && nodeId) {
        if (nodeSt?.blindspot) {
          priority = 0;
          mapBadge = `🔥 補齊盲區 ${nodeId}`;
        } else if (!nodeSt || nodeSt.status === 'unseen') {
          priority = 1;
          mapBadge = `🆕 解鎖 ${nodeId}`;
        }
      }

      const isRegionalSlang = Boolean(raw.is_regional_slang);
      const isBlocker = Boolean(raw.is_blocker) || (Array.isArray(raw.roles) && raw.roles.includes('blocker'));
      const regionBadge = String(raw.region_badge || '').trim();

      processed.push({
        _idx: idx,
        target,
        expr,
        formula: String(raw.formula || (target === 'grammar' ? expr : '')).trim(),
        zh: String(raw.zh || raw.zh_def || raw.meaning_zh || '').trim(),
        casual_alt: String(raw.casual_alt || raw.register_contrast || '').trim(),
        reason_badge: String(raw.reason_badge || (target === 'word' ? '✨ 替換平庸詞' : target === 'idiom' ? '💬 母語口頭禪' : '📐 句型升級公式')).trim(),
        tag: String(raw.tag || '').trim(),
        grammar_node_id: nodeId,
        example_en: String(raw.example_en || raw.original_sentence || '').trim(),
        why_used_zh: String(raw.why_used_zh || raw.tip || '').trim(),
        anti_literal_tip_zh: String(raw.anti_literal_tip_zh || '').trim(),
        isRegionalSlang,
        isBlocker,
        regionBadge,
        mapBadge,
        priority,
        selected: false
      });
    });

    processed.sort((a, b) => a.priority - b.priority);
    return processed.slice(0, 8);
  }

  function renderCoachPicksBox(rawPicks, context = {}) {
    const boxId = String(context.boxId || ('cp_' + Math.random().toString(36).slice(2, 8)));
    const items = _filterAndWeightCoachPicks(rawPicks);
    if (!items.length) return '';

    _coachPicksRegistry[boxId] = {
      items,
      sourceLabel: String(context.sourceLabel || '實戰').trim(),
      doneSummary: null
    };

    return `<div id="coach-picks-${escapeAttr(boxId)}" class="rounded-2xl p-4 space-y-3" style="background:var(--elevated);border:1px solid var(--border);">${_buildCoachPicksInnerHtml(boxId)}</div>`;
  }

  const DAILY_COLLECT_SOFT_CAP = 8;

  function _getTodayCollectedWordCount() {
    try {
      const today = getTodayStr();
      const words = Array.isArray(getState()?.words) ? getState().words : [];
      return words.filter(w => {
        if (!w || w.type === 'sentence_fix') return false;
        if (w.addedDate !== today) return false;
        const srcs = Array.isArray(w.sources) ? w.sources : [];
        return !srcs.includes('vocab_daily');
      }).length;
    } catch {
      return 0;
    }
  }

  function _buildCoachPicksInnerHtml(boxId) {
    const entry = _coachPicksRegistry[boxId];
    if (!entry) return '';
    if (entry.doneSummary) {
      return `
        <div class="flex items-center justify-between gap-2 text-xs font-medium" style="color:var(--success);">
          <span>${escapeHtml(entry.doneSummary)}</span>
        </div>
      `;
    }
    const items = entry.items;
    const selectedCount = items.filter(x => x.selected).length;
    const todayCount = _getTodayCollectedWordCount();
    const isAtSoftCap = todayCount >= DAILY_COLLECT_SOFT_CAP;
    const capBadgeStyle = isAtSoftCap
      ? 'background:rgba(251,191,36,0.14);color:var(--warning);border:1px solid rgba(251,191,36,0.35);'
      : 'background:rgba(139,92,246,0.12);color:var(--fg-soft);border:1px solid rgba(139,92,246,0.28);';
    const capBadgeText = isAtSoftCap
      ? `今日已收 ${todayCount}/${DAILY_COLLECT_SOFT_CAP}（其餘先看懂就好）`
      : `今日已收 ${todayCount}/${DAILY_COLLECT_SOFT_CAP} 個`;
    const groups = [
      { key: 'word', label: '單字片語' },
      { key: 'idiom', label: '口語語塊' },
      { key: 'grammar', label: '文法句型' }
    ];

    const groupsHtml = groups.map(g => {
      const list = items.filter(x => x.target === g.key);
      if (!list.length) return '';
      return `
        <div class="space-y-1.5">
          <div class="text-[11px] font-semibold" style="color:var(--muted);">${g.label}</div>
          <div class="flex flex-wrap gap-1.5">
            ${list.map(it => {
              const active = it.selected;
              const style = active
                ? 'background:rgba(139,92,246,0.16);border:1px solid rgba(139,92,246,0.45);color:var(--fg);'
                : 'background:var(--card);border:1px solid var(--border);color:var(--muted);opacity:0.82;';
              const modeBadge = it.isRegionalSlang
                ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full" style="background:rgba(251,191,36,0.12);color:var(--warning);">👂 聽懂辨識</span>`
                : (it.isBlocker
                    ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full" style="background:rgba(148,163,184,0.14);color:var(--muted);">👁️ 只認不背</span>`
                    : `<span class="text-[10px] px-1.5 py-0.5 rounded-full" style="background:rgba(255,255,255,0.06);color:var(--muted);">🎯 ${escapeHtml(it.reason_badge)}</span>`);
              return `
                <button type="button" onclick="DTCore.toggleCoachPick('${escapeAttr(boxId)}', ${it._idx})"
                        class="btn-press text-left px-2.5 py-1.5 rounded-xl text-[11.5px] flex flex-wrap items-center gap-1.5 transition-all" style="${style}">
                  <span style="color:${active ? 'var(--accent-hover)' : 'var(--muted)'};">${active ? '✓' : '☐'}</span>
                  <span class="font-en font-semibold">${escapeHtml(it.expr)}</span>
                  ${it.zh ? `<span class="font-zh text-[11px]" style="color:var(--fg-soft);">· ${escapeHtml(it.zh)}</span>` : ''}
                  ${it.regionBadge ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full" style="background:rgba(255,255,255,0.06);color:var(--fg-soft);">${escapeHtml(it.regionBadge)}</span>` : ''}
                  ${modeBadge}
                  ${it.mapBadge ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full font-semibold" style="background:rgba(248,113,113,0.16);color:var(--warning);">${escapeHtml(it.mapBadge)}</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="text-xs font-bold" style="color:var(--fg);">⚡ 今日推薦收藏 <span class="font-normal text-[11px]" style="color:var(--muted);">（預設不自動入庫；建議挑 5–8 個想講的語塊，其餘只認不背）</span></div>
        <span class="text-[10.5px] px-2 py-0.5 rounded-full font-medium" style="${capBadgeStyle}">${escapeHtml(capBadgeText)}</span>
      </div>
      <div class="space-y-2.5">${groupsHtml}</div>
      <div class="pt-1 flex justify-end">
        <button type="button" onclick="DTCore.collectCoachPicks('${escapeAttr(boxId)}')" ${selectedCount === 0 ? 'disabled' : ''}
                class="btn-press px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all ${selectedCount === 0 ? 'opacity-40 cursor-not-allowed' : ''}"
                style="background:var(--accent);">⚡ 收藏已選（${selectedCount} 項）</button>
      </div>
    `;
  }

  function toggleCoachPick(boxId, itemIdx) {
    const entry = _coachPicksRegistry[boxId];
    if (!entry || entry.doneSummary) return;
    const item = entry.items.find(x => x._idx === itemIdx);
    if (!item) return;
    item.selected = !item.selected;
    item._interacted = true;
    const el = document.getElementById(`coach-picks-${boxId}`);
    if (el) el.innerHTML = _buildCoachPicksInnerHtml(boxId);
  }

  function collectCoachPicks(boxId) {
    const entry = _coachPicksRegistry[boxId];
    if (!entry || entry.doneSummary) return;
    const chosen = entry.items.filter(x => x.selected);
    if (!chosen.length) return;

    const wordCandidates = [];
    let idiomCount = 0;
    let grammarCount = 0;
    const advancedNodes = [];

    const lbl = String(entry.sourceLabel || '');
    const pickSource = lbl.includes('精聽') ? 'listening' : (lbl.includes('微短劇') ? 'drama' : 'reading');

    chosen.forEach(it => {
      if (it.target === 'word') {
        wordCandidates.push({
          word: it.expr,
          zhDef: it.zh || '高階實戰詞彙',
          collocation: it.casual_alt || it.expr,
          exampleEn: it.example_en || '',
          context_sentence: it.example_en || '',
          source: pickSource,
          level: 'B2',
          track: getState().dayMode === 'toeic' ? 'TOEIC' : 'IELTS'
        });
      } else if (it.target === 'idiom') {
        const res = addIdiomVaultItem({
          word: it.expr,
          zh_def: it.zh,
          register_contrast: it.casual_alt,
          tag: it.tag,
          anti_literal_tip_zh: it.anti_literal_tip_zh,
          portable_examples: it.example_en ? [{ en: it.example_en, zh: it.zh }] : [],
          source: entry.sourceLabel
        });
        if (res.added) idiomCount += 1;
      } else if (it.target === 'grammar') {
        const res = addGrammarVaultItem({
          tag: it.tag,
          grammar_node_id: it.grammar_node_id,
          formula: it.formula || it.expr,
          original_sentence: it.example_en || it.expr,
          why_used_zh: it.why_used_zh || it.zh,
          anti_literal_tip_zh: it.anti_literal_tip_zh,
          source: entry.sourceLabel
        });
        if (res.added) grammarCount += 1;
        if (it.grammar_node_id) {
          recordGrammarNodeInput(it.grammar_node_id, 1);
          if (!advancedNodes.includes(it.grammar_node_id)) advancedNodes.push(it.grammar_node_id);
        }
      }
    });

    let wordCount = 0;
    if (wordCandidates.length) {
      const wRes = addWordsWithDedup(wordCandidates, getState().dayNumber, { source: pickSource });
      wordCount = wRes.added.length + (wRes.merged?.length || 0);
    }

    const parts = [];
    if (wordCount) parts.push(`${wordCount} 單字片語`);
    if (idiomCount) parts.push(`${idiomCount} 口語語塊`);
    if (grammarCount) parts.push(`${grammarCount} 文法句型`);
    const nodeNote = advancedNodes.length ? `，並推進文法地圖 [${advancedNodes.join('、')}]` : '';
    const afterTodayCount = _getTodayCollectedWordCount();
    const capNote = wordCount && afterTodayCount >= DAILY_COLLECT_SOFT_CAP
      ? `（今日主動單字已收 ${afterTodayCount}/${DAILY_COLLECT_SOFT_CAP}，其餘生字先看懂就好）`
      : '';
    entry.doneSummary = `✓ 已分流存入 ${parts.length ? parts.join('、') : '已選項目'}${nodeNote}${capNote}！`;

    const el = document.getElementById(`coach-picks-${boxId}`);
    if (el) el.innerHTML = _buildCoachPicksInnerHtml(boxId);
    showToast(entry.doneSummary);
    renderGlobalMetrics();
  }

  return {
    _coachPicksRegistry, _buildCoachPicksInnerHtml,
    renderCoachPicksBox, toggleCoachPick, collectCoachPicks
  };
};
