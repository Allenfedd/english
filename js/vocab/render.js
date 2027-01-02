/* ============================================================================
   Dual-Track English OS — Vocab Hub Renderer (SRS / Words / Idiom / Grammar)
   ============================================================================ */
window.__DTVocabModules = window.__DTVocabModules || {};

window.__DTVocabModules.render = function createVocabRender(ctx) {
  const { C, st } = ctx;

  function renderCard(item) {
    const s = C().getState();
    const mask = st.perCardMask[item.id] || s.globalMask || 'browse';
    const isFix = item.type === 'sentence_fix';
    const detailsOpen = st.expandedDetails.has(item.id);
    const stNorm = ctx.normStatus(item.status);
    const statusBadge = stNorm === 'mastered'
      ? { txt: '已學會', col: 'var(--sage)' }
      : stNorm === 'review'
        ? { txt: '需複習', col: 'var(--coral)' }
        : { txt: '未練習', col: 'var(--muted)' };

    if (isFix) {
      const subtypeLabels = {
        speaking: { txt: '🎯 口說錯句', border: 'var(--accent)' },
        listening: { txt: '🎧 聽力盲點', border: 'var(--sage)' },
        reading: { txt: '📖 精讀難句', border: 'var(--info)' },
        teacher: { txt: '✨ 語感亮點', border: 'var(--warning)' },
        part5: { txt: '⚡ Part 5 文法', border: 'var(--info)' }
      };
      const meta = subtypeLabels[item.subtype] || subtypeLabels.speaking;
      const gTag = item.grammarTag || C().inferGrammarTag(item.tip, item.original, item.natural);
      return `
        <article class="v5-card p-4 sm:p-5 space-y-3" style="border-left:3px solid ${meta.border};">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-1.5">
              <span style="color:var(--muted);">${meta.txt} · ${C().escapeHtml(item.track || 'IELTS')} · ${C().escapeHtml(item.level || 'B2')}</span>
              ${gTag ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--elevated);color:var(--accent);">${C().escapeHtml(gTag)}</span>` : ''}
            </div>
            <span class="text-[11px]" style="color:${statusBadge.col};">${statusBadge.txt}</span>
          </div>

          ${item.original ? `<div class="font-en text-xs ${item.subtype === 'reading' ? '' : 'line-through'}" style="color:var(--muted);">${item.subtype === 'reading' ? '' : '原句：'}${C().escapeHtml(item.original)}</div>` : ''}

          <div class="flex items-start justify-between gap-2">
            <div class="font-en text-base font-bold leading-snug" style="color:var(--fg);">${C().escapeHtml(item.natural)}</div>
            <button onclick="DTVocab.speakSentenceFix('${C().escapeAttr(item.natural)}', 0.94, '${C().escapeAttr(item.id)}')" class="btn-press p-2 rounded-xl text-sm shrink-0"
              style="background:var(--elevated);color:var(--accent);" aria-label="播放發音">${C().icon('volume', 'w-4 h-4')}</button>
          </div>

          ${item.formal ? `<div class="font-en text-xs" style="color:var(--muted);">正式寫作版：${C().escapeHtml(item.formal)}</div>` : ''}
          ${item.tip ? `<div class="font-zh text-xs" style="color:var(--muted);">${C().escapeHtml(item.tip)}</div>` : ''}
        </article>
      `;
    }

    const hideZh = mask === 'mask-zh';
    const hideEn = mask === 'mask-en';

    return `
      <article class="v5-card p-4 sm:p-5 space-y-3 relative">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs truncate" style="color:var(--muted);">
            ${C().escapeHtml(item.track)} · ${C().escapeHtml(item.level)} · ${C().escapeHtml(item.pos)}${item.register && item.register !== '通用' ? ' · ' + C().escapeHtml(item.register) : ''}
          </span>
          <div class="flex items-center gap-1.5 shrink-0">
            ${(item.isLeech || (item.lapses || 0) >= 3) ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--warning-bg);color:var(--warning);">🐢 頑固字×${item.lapses || 3}</span>` : ''}
            <button type="button" onclick="DTVocab.markStatus('${item.id}', 'review')"
              class="btn-press h-7 px-2 rounded-full text-[11px] font-medium border transition-colors whitespace-nowrap"
              style="${stNorm === 'review'
                ? 'background:var(--error-bg, rgba(244,63,94,0.14));border-color:var(--coral);color:var(--coral);'
                : 'background:transparent;border-color:var(--border);color:var(--muted);'}">
              ↻ 需複習
            </button>
            <button type="button" onclick="DTVocab.markStatus('${item.id}', 'mastered')"
              class="btn-press h-7 px-2 rounded-full text-[11px] font-medium border transition-colors whitespace-nowrap"
              style="${stNorm === 'mastered'
                ? 'background:var(--success-bg, rgba(52,211,153,0.14));border-color:var(--sage);color:var(--sage);'
                : 'background:transparent;border-color:var(--border);color:var(--muted);'}">
              ✓ 已學會
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between gap-2">
          ${hideEn ? `
            <div class="flex items-center gap-2">
              <button onclick="DTVoice.speak('${C().escapeAttr(item.word)}', {rate:0.92})" class="btn-press px-3 py-1.5 rounded-xl text-xs font-semibold"
                style="background:var(--accent-soft);color:var(--accent);">${C().icon('volume', 'w-3.5 h-3.5')}<span>聽音辨字</span></button>
              <button onclick="DTVocab.cycleCardMask('${item.id}', 'mask-en')" class="text-xs underline" style="color:var(--muted);">看拼字</button>
            </div>
          ` : `
            <h3 class="font-en text-[22px] font-bold tracking-tight leading-snug" style="color:var(--fg);">${C().escapeHtml(item.word)}</h3>
            <button onclick="DTVoice.speak('${C().escapeAttr(item.word)}', {rate:0.92})" class="btn-press p-2 rounded-xl text-xs shrink-0"
              style="background:var(--elevated);color:var(--accent);" aria-label="發音">${C().icon('volume', 'w-4 h-4')}</button>
          `}
        </div>

        ${hideZh ? `
          <button onclick="DTVocab.cycleCardMask('${item.id}', 'mask-zh')" class="w-full py-2.5 rounded-xl text-xs border"
            style="background:var(--elevated);border-color:var(--border);color:var(--muted);">已遮住中文與例句 · 點擊揭曉</button>
        ` : `
          <div class="space-y-2">
            <div class="font-zh text-[15px] font-medium leading-snug" style="color:var(--fg-soft);">${C().escapeHtml(item.zhDef)}</div>
            ${item.collocation ? `<div class="text-xs font-en" style="color:var(--muted);">搭配：<span style="color:var(--fg-soft);">${C().escapeHtml(item.collocation)}</span></div>` : ''}
            ${(() => {
              const exSent = item.context_sentence || item.exampleEn || '';
              const hasCtx = Boolean(item.context_sentence);
              const srcMap = { reading: '精讀', listening: '精聽', drama: '短劇', speaking: '口說' };
              const srcBadge = srcMap[item.sourceModule] || srcMap[item.source] || '';
              return exSent ? `
                <div class="pt-2 border-t space-y-1" style="border-color:var(--border);">
                  <div class="flex items-start justify-between gap-2">
                    <p class="font-en text-[13.5px] leading-relaxed" style="color:var(--fg-soft);">
                      ${hasCtx ? `<span class="text-[10px] px-1.5 py-0.5 rounded mr-1 font-semibold align-middle" style="background:var(--accent-soft);color:var(--accent-hover);">實戰原句${srcBadge ? ' · ' + srcBadge : ''}</span>` : (srcBadge ? `<span class="text-[10px] px-1.5 py-0.5 rounded mr-1 font-semibold align-middle" style="background:var(--elevated);color:var(--muted);">${srcBadge}</span>` : '')}${C().escapeHtml(exSent)}
                    </p>
                    <button onclick="DTVoice.speak('${C().escapeAttr(exSent)}', {rate:0.95})" class="text-xs shrink-0 opacity-75 hover:opacity-100 inline-flex items-center" style="color:var(--muted);" aria-label="播放例句">${C().icon('volume', 'w-3.5 h-3.5')}</button>
                  </div>
                  ${item.exampleZh ? `<p class="font-zh text-xs" style="color:var(--muted);">${C().escapeHtml(item.exampleZh)}</p>` : ''}
                </div>
              ` : '';
            })()}
          </div>
        `}

        <div class="flex items-center justify-between text-[11px]">
          <button onclick="DTVocab.toggleDetails('${item.id}')" style="color:var(--muted);">
            ${detailsOpen ? '▴ 收合英解與同義替換' : '▾ 英解・同義替換'}
          </button>
        </div>

        ${detailsOpen ? `
          <div class="p-3 rounded-xl space-y-2 text-xs" style="background:var(--elevated);color:var(--muted);">
            <div><strong style="color:var(--fg);">EN:</strong> <span class="font-en">${C().escapeHtml(item.enDef)}</span></div>
            ${item.upgrade_from ? `<div><strong style="color:var(--accent-hover);">✨ 平庸講法升級：</strong> <span class="font-en line-through opacity-75">${C().escapeHtml(item.upgrade_from)}</span> → <strong class="font-en" style="color:var(--fg);">${C().escapeHtml(item.word)}</strong></div>` : ''}
            ${item.synonyms ? `<div><strong style="color:var(--fg);">同義替換:</strong> ${C().escapeHtml(Array.isArray(item.synonyms) ? item.synonyms.join(', ') : item.synonyms)}</div>` : ''}
            ${Array.isArray(item.confusables) && item.confusables.length ? `
              <div class="pt-1.5 border-t border-white/[0.06] space-y-1.5">
                <div class="font-semibold" style="color:var(--warning);">⚖️ 易混詞辨析</div>
                ${item.confusables.map(cf => `
                  <div class="p-2 rounded-lg space-y-0.5" style="background:var(--card);">
                    <div><strong class="font-en" style="color:var(--fg);">${C().escapeHtml(cf.word)}</strong> — <span class="font-zh">${C().escapeHtml(cf.diff_zh)}</span></div>
                    ${cf.wrong_en ? `<div class="font-en text-[11px]" style="color:var(--danger);">✗ ${C().escapeHtml(cf.wrong_en)}</div>` : ''}
                    ${cf.right_en ? `<div class="font-en text-[11px]" style="color:var(--ok);">✓ ${C().escapeHtml(cf.right_en)}</div>` : ''}
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}
      </article>
    `;
  }

  function renderSwipeDeck(items) {
    const deckItems = ctx.getActiveSwipeDeck(items);
    if (!deckItems.length) {
      return `<div class="v5-card p-8 text-center text-sm font-zh" style="color:var(--muted);">這個篩選條件下沒有單字囉！</div>`;
    }
    const item = deckItems[st.swipeIdx % deckItems.length];
    const isFix = item.type === 'sentence_fix';
    const exSent = item.context_sentence || item.exampleEn || '';
    return `
      <div class="v5-card p-6 space-y-5 text-center">
        <div class="flex items-center justify-between text-xs" style="color:var(--muted);">
          <span>${C().escapeHtml(item.track || 'IELTS')} · ${C().escapeHtml(item.level || 'B2')} ${item.pos ? '· ' + C().escapeHtml(item.pos) : ''}</span>
          <span class="tabular-nums">${(st.swipeIdx % deckItems.length) + 1} / ${deckItems.length}</span>
        </div>

        <div class="py-6 space-y-3">
          ${isFix ? `<div class="text-xs font-semibold" style="color:var(--accent);">口說錯句回流</div>` : ''}
          <div class="font-en text-2xl sm:text-3xl font-bold leading-snug" style="color:var(--fg);">
            ${C().escapeHtml(isFix ? item.natural : item.word)}
          </div>
          <button onclick="${isFix ? `DTVocab.speakSentenceFix('${C().escapeAttr(item.natural)}', 0.94)` : `DTVoice.speak('${C().escapeAttr(item.word)}', {rate:0.93})`}"
            class="btn-press px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5" style="background:var(--elevated);color:var(--accent);">${C().icon('volume', 'w-3.5 h-3.5')}<span>播放發音</span></button>

          ${st.swipeRevealed ? `
            <div class="pt-4 space-y-2 text-left border-t" style="border-color:var(--border);">
              <div class="font-zh text-base font-medium" style="color:var(--fg);">${C().escapeHtml(item.zhDef || item.tip)}</div>
              ${item.collocation ? `<div class="text-xs font-en" style="color:var(--muted);">搭配：<span style="color:var(--fg-soft);">${C().escapeHtml(item.collocation)}</span></div>` : ''}
              ${exSent ? `<p class="font-en text-sm leading-relaxed" style="color:var(--fg-soft);">${item.context_sentence ? `<span class="text-[10px] px-1.5 py-0.5 rounded mr-1 font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">實戰原句</span>` : ''}${C().escapeHtml(exSent)}</p>` : ''}
              ${item.exampleZh ? `<p class="font-zh text-xs" style="color:var(--muted);">${C().escapeHtml(item.exampleZh)}</p>` : ''}
            </div>
          ` : `
            <div class="pt-2">
              <button onclick="DTVocab.toggleSwipeReveal()" class="btn-press px-5 py-2.5 rounded-2xl text-xs font-semibold"
                style="background:var(--elevated);color:var(--fg);">點擊翻面看中文與例句</button>
            </div>
          `}
        </div>

        <div class="space-y-2">
          <div class="grid grid-cols-3 gap-2">
            <button onclick="DTVocab.swipeAction('${item.id}', 'review')" class="btn-press py-3 rounded-2xl text-xs font-semibold"
              style="background:var(--error-bg);color:var(--error);">← 需複習</button>
            <button onclick="DTVocab.nextSwipe()" class="btn-press py-3 rounded-2xl text-xs"
              style="background:var(--elevated);color:var(--muted);">略過</button>
            <button onclick="DTVocab.swipeAction('${item.id}', 'mastered')" class="btn-press py-3 rounded-2xl text-xs font-semibold"
              style="background:var(--success-bg);color:var(--success);">已學會 →</button>
          </div>
        </div>
        <div class="hidden sm:flex items-center justify-center gap-3 pt-2 border-t text-[11px]" style="border-color:var(--border);color:var(--muted);">
          <span><kbd class="px-1.5 py-0.5 rounded border font-mono text-[10px]" style="border-color:var(--border-strong);">←</kbd> 需複習</span>
          <span><kbd class="px-1.5 py-0.5 rounded border font-mono text-[10px]" style="border-color:var(--border-strong);">Space</kbd> 翻面／發音</span>
          <span><kbd class="px-1.5 py-0.5 rounded border font-mono text-[10px]" style="border-color:var(--border-strong);">→</kbd> 已學會</span>
          <span><kbd class="px-1.5 py-0.5 rounded border font-mono text-[10px]" style="border-color:var(--border-strong);">↓</kbd> 略過</span>
        </div>
      </div>
    `;
  }

  function render() {
    const root = document.getElementById('view-vocab');
    if (!root) return;
    const s = C().getState();
    const due = ctx.getSourceCounts();
    const items = ctx.getFilteredItems();

    const masteredCount = s.words.filter(w => ctx.normStatus(w.status) === 'mastered').length;
    const totalVocab = Math.min(8000, s.baseVocab + masteredCount);
    const pct8k = Math.min(100, Math.round((totalVocab / 8000) * 100));
    const sourceScoped = s.words.filter(item => {
      if (st.sourceTab === 'real') return ctx.isRealSourceItem(item);
      if (st.sourceTab === 'daily') return ctx.isPureDailyItem(item);
      return true;
    });
    const scopedWordsOnly = sourceScoped.filter(w => w.type !== 'sentence_fix');
    const fixTotal = sourceScoped.filter(w => w.type === 'sentence_fix').length;
    const reviewTotal = scopedWordsOnly.filter(w => ctx.normStatus(w.status) === 'review').length;
    const unreviewedTotal = scopedWordsOnly.filter(w => ctx.normStatus(w.status) === 'unreviewed').length;
    const scopedMasteredTotal = scopedWordsOnly.filter(w => ctx.normStatus(w.status) === 'mastered').length;
    const isSwipe = s.vocabView === 'swipe';

    const filterChips = st.sourceTab === 'all'
      ? [
          { id: 'all', label: '全部', count: scopedWordsOnly.length },
          { id: 'active', label: '待學習', count: reviewTotal + unreviewedTotal },
          { id: 'review', label: '需複習', count: reviewTotal },
          { id: 'mastered', label: '已學會', count: scopedMasteredTotal },
          ...(fixTotal > 0 || st.vocabFilter === 'sentence_fix' ? [{ id: 'sentence_fix', label: '口說錯句', count: fixTotal }] : [])
        ]
      : [
          { id: 'active', label: '待學習', count: reviewTotal + unreviewedTotal },
          { id: 'review', label: '需複習', count: reviewTotal },
          { id: 'mastered', label: '已學會', count: scopedMasteredTotal }
        ];

    const wordOnlyList = (s.words || []).filter(w => w.type !== 'sentence_fix');
    const wordOnlyCount = wordOnlyList.length;
    const masteredWordCount = wordOnlyList.filter(w => ctx.normStatus(w.status) === 'mastered').length;
    const allNormKeys = Array.from(new Set(wordOnlyList.map(w => w.normKey || C().normalizeKey(w.word)).filter(Boolean))).sort();
    const sentenceFixesAll = (s.words || []).filter(w => w.type === 'sentence_fix');
    const idiomList = C().getIdiomVault ? C().getIdiomVault() : [];
    const grammarList = C().getGrammarVault ? C().getGrammarVault() : [];
    const grammarTotalCount = grammarList.length + sentenceFixesAll.length;
    const totalGrammarNodes = (C().ALL_GRAMMAR_NODES || C().GRAMMAR_MASTER_NODES || []).length || 30;

    const chunkDueInfo = window.DTChunkSRS?.getDueQueue ? window.DTChunkSRS.getDueQueue() : { queue: [] };
    const chunkDueCount = chunkDueInfo.queue.length;
    const vaultTabsHtml = `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-2xl border border-white/[0.06]" style="background:var(--elevated);">
        ${[
          { id: 'srs', label: `🧠 間隔複習 (${chunkDueCount})` },
          { id: 'words', label: `單字片語 (${wordOnlyCount})` },
          { id: 'idiom', label: `口語語塊 (${idiomList.length})` },
          { id: 'grammar', label: `文法句型 (${grammarTotalCount})` }
        ].map(tb => `
          <button onclick="DTVocab.setVaultTab('${tb.id}')" class="btn-press py-2.5 px-1.5 rounded-xl text-[11.5px] sm:text-[13px] font-semibold transition-colors whitespace-nowrap truncate"
            style="${st.vaultTab === tb.id ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 4px rgba(0,0,0,0.28);' : 'color:var(--muted);'}">
            ${tb.label}
          </button>
        `).join('')}
      </div>
    `;

    if (st.vaultTab === 'srs') {
      root.innerHTML = `
        <div class="space-y-4">
          ${vaultTabsHtml}
          ${window.DTChunkSRS?.renderTab ? window.DTChunkSRS.renderTab() : ''}
          ${ctx.renderTripletCard()}
        </div>
      `;
      return;
    }

    if (st.vaultTab === 'idiom') {
      const iTags = C().IDIOM_VAULT_TAGS || [];
      const qLow = st.searchQuery.trim().toLowerCase();
      const filtered = idiomList.filter(it => {
        if (st.idiomTagFilter !== 'ALL' && it.tag !== st.idiomTagFilter) return false;
        if (qLow && !`${it.word} ${it.zh_def} ${it.register_contrast} ${it.collocation_chunk}`.toLowerCase().includes(qLow)) return false;
        return true;
      });
      root.innerHTML = `
        <div class="space-y-3.5">
          ${vaultTabsHtml}
          <section class="v5-card p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-bold" style="color:var(--accent-hover);">💬 口語語塊（${filtered.length} 筆）</span>
              <input type="text" value="${C().escapeAttr(st.searchQuery)}" oninput="DTVocab.setSearch(this.value)" placeholder="搜尋片語、平替或中文..." class="dt-field h-8 px-3 text-xs outline-none w-48" />
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button onclick="DTVocab.setIdiomTagFilter('ALL')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-medium"
                style="${st.idiomTagFilter === 'ALL' ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--elevated);color:var(--muted);'}">全部</button>
              ${iTags.map(t => `
                <button onclick="DTVocab.setIdiomTagFilter('${C().escapeAttr(t)}')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-medium"
                  style="${st.idiomTagFilter === t ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--elevated);color:var(--muted);'}">${C().escapeHtml(t)}</button>
              `).join('')}
            </div>
          </section>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
            ${filtered.length ? filtered.map(it => {
              const exs = Array.isArray(it.portable_examples) ? it.portable_examples : [];
              const exHtml = `
                ${it.anti_literal_tip_zh ? `<div class="font-zh text-[11px]" style="color:var(--warning);">🛡️ ${C().escapeHtml(it.anti_literal_tip_zh)}</div>` : ''}
                ${exs.length ? `
                  <div class="space-y-1 pt-1 border-t border-white/[0.06]">
                    ${exs.map(ex => `
                      <div class="flex items-start justify-between gap-2 text-[11px]">
                        <span class="font-en" style="color:var(--fg-soft);">[${C().escapeHtml(ex.scene || '口語')}] ${C().escapeHtml(ex.en || '')}</span>
                        ${ex.en ? `
                          <div class="flex items-center gap-1 shrink-0">
                            <button type="button" onclick="DTVoice.speak('${C().escapeAttr(ex.en)}')" class="px-1.5 py-0.5 rounded" style="color:var(--accent);" aria-label="朗讀">${C().icon('volume', 'w-3 h-3')}</button>
                            <button type="button" onclick="DTCore.shadowCheckSentence(this, '${C().escapeAttr(ex.en)}')" class="px-1.5 py-0.5 rounded font-semibold" style="background:var(--elevated);color:var(--fg-soft);">🎙️ 跟讀</button>
                          </div>
                        ` : ''}
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
                <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06] text-[11px]">
                  <span style="color:var(--muted);">${it.status === 'mastered' ? '✓ 已熟練' : '🔄 待複習'}</span>
                  <div class="flex items-center gap-1.5">
                    <button onclick="DTVocab.reviewVaultItem('idiom','${C().escapeAttr(it.id)}',false)" class="px-2 py-0.5 rounded-lg" style="background:var(--elevated);color:var(--warning);">再複習</button>
                    <button onclick="DTVocab.reviewVaultItem('idiom','${C().escapeAttr(it.id)}',true)" class="px-2 py-0.5 rounded-lg font-semibold" style="background:var(--success-bg);color:var(--success);">✓ 熟練</button>
                    <button onclick="DTVocab.deleteVaultItem('idiom','${C().escapeAttr(it.id)}')" class="px-1.5 py-0.5 rounded-lg" style="color:var(--muted);">✕</button>
                  </div>
                </div>
              `;
              return `<div class="v5-card p-3.5">${C().renderVocabCard ? C().renderVocabCard(it, { compact: false, headerRightHtml: `<span class="px-2 py-0.5 rounded-full text-[10.5px]" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(it.tag || '')}</span>`, extraHtml: exHtml }) : C().escapeHtml(it.word)}</div>`;
            }).join('') : `
              <div class="v5-card p-8 text-center text-sm lg:col-span-2 space-y-3" style="color:var(--muted);">
                <div>尚未收藏口語語塊。在精讀搭配詞、精聽詞彙卡或微短劇點選「+ 收藏至口語語塊」即可累積！</div>
                <div class="flex flex-wrap items-center justify-center gap-2">
                  <button type="button" onclick="DTApp.switchTab('listening')" class="btn-press px-3.5 py-2 rounded-xl text-xs font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">🎧 前往精聽打撈語塊</button>
                  <button type="button" onclick="DTApp.switchTab('reading')" class="btn-press px-3.5 py-2 rounded-xl text-xs font-semibold" style="background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);">📖 前往精讀打撈語塊</button>
                </div>
              </div>
            `}
          </div>
        </div>
      `;
      return;
    }

    if (st.vaultTab === 'grammar') {
      const gTags = C().GRAMMAR_VAULT_TAGS || [];
      const qLow = st.searchQuery.trim().toLowerCase();
      const filtered = grammarList.filter(it => {
        if (st.grammarVaultTagFilter !== 'ALL' && it.tag !== st.grammarVaultTagFilter) return false;
        if (st.grammarExamFilter !== 'ALL') {
          const node = it.grammar_node_id ? C().getGrammarNode?.(it.grammar_node_id) : null;
          if (st.grammarExamFilter === 'TOEIC') {
            if (!(node ? node.isToeic : (it.source || '').includes('多益') || ['#轉折與對比', '#強調與平行結構', '#因果與條件假設'].includes(it.tag))) return false;
          } else if (st.grammarExamFilter === 'IELTS') {
            if (!(node ? node.isIelts : (it.source || '').includes('雅思') || ['#分詞與名詞化精簡', '#語氣與情態分寸', '#時態與完成式時間軸'].includes(it.tag))) return false;
          }
        }
        if (qLow && !`${it.formula} ${it.original_sentence} ${it.why_used_zh} ${it.anti_literal_tip_zh} ${it.grammar_node_id || ''}`.toLowerCase().includes(qLow)) return false;
        return true;
      });
      const filteredFixes = sentenceFixesAll.filter(w => {
        if (st.grammarVaultTagFilter !== 'ALL') {
          const gTag = w.grammarTag || C().inferGrammarTag?.(w.tip, w.original, w.natural);
          if (gTag !== st.grammarVaultTagFilter) return false;
        }
        if (st.grammarExamFilter !== 'ALL' && w.track && w.track !== st.grammarExamFilter) return false;
        if (qLow && !`${w.original || ''} ${w.natural || ''} ${w.tip || ''} ${w.grammarTag || ''}`.toLowerCase().includes(qLow)) return false;
        return true;
      });
      const totalShownGrammar = filtered.length + filteredFixes.length;
      root.innerHTML = `
        <div class="space-y-3.5">
          ${vaultTabsHtml}
          <section class="v5-card p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-3">
                <span class="text-xs font-bold" style="color:var(--accent-hover);">🧩 文法句型（${totalShownGrammar} 筆）</span>
                <button type="button" onclick="window.DTGrammar?.open('map')" class="btn-press text-[11px] font-semibold hover:underline" style="color:var(--muted);">🗺️ 查看 ${totalGrammarNodes} 節點文法地圖 →</button>
              </div>
              <input type="text" value="${C().escapeAttr(st.searchQuery)}" oninput="DTVocab.setSearch(this.value)" placeholder="搜尋公式、原句或錯句..." class="dt-field h-8 px-3 text-xs outline-none w-48" />
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button onclick="DTVocab.setGrammarVaultTagFilter('ALL')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-medium"
                style="${st.grammarVaultTagFilter === 'ALL' ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--elevated);color:var(--muted);'}">全部</button>
              ${gTags.map(t => `
                <button onclick="DTVocab.setGrammarVaultTagFilter('${C().escapeAttr(t)}')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-medium"
                  style="${st.grammarVaultTagFilter === t ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--elevated);color:var(--muted);'}">${C().escapeHtml(t)}</button>
              `).join('')}
              <span class="mx-1 opacity-30">|</span>
              <button onclick="DTVocab.setGrammarExamFilter('${st.grammarExamFilter === 'TOEIC' ? 'ALL' : 'TOEIC'}')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-semibold"
                style="${st.grammarExamFilter === 'TOEIC' ? 'background:var(--info-bg);color:var(--info);border:1px solid var(--info);' : 'background:var(--elevated);color:var(--muted);'}">🎯 多益</button>
              <button onclick="DTVocab.setGrammarExamFilter('${st.grammarExamFilter === 'IELTS' ? 'ALL' : 'IELTS'}')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-semibold"
                style="${st.grammarExamFilter === 'IELTS' ? 'background:var(--success-bg);color:var(--success);border:1px solid var(--success);' : 'background:var(--elevated);color:var(--muted);'}">🏆 雅思</button>
            </div>
          </section>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
            ${totalShownGrammar ? `
              ${filtered.map(it => {
                const nodeBadge = it.grammar_node_id && C().renderGrammarNodeBadges
                  ? C().renderGrammarNodeBadges([it.grammar_node_id])
                  : '';
                const footHtml = `
                  <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06] text-[11px]">
                    <span style="color:var(--muted);">${it.status === 'mastered' ? '✓ 已熟練' : '🔄 待複習'}</span>
                    <div class="flex items-center gap-1.5">
                      <button onclick="DTVocab.reviewVaultItem('grammar','${C().escapeAttr(it.id)}',false)" class="px-2 py-0.5 rounded-lg" style="background:var(--elevated);color:var(--warning);">再複習</button>
                      <button onclick="DTVocab.reviewVaultItem('grammar','${C().escapeAttr(it.id)}',true)" class="px-2 py-0.5 rounded-lg font-semibold" style="background:var(--success-bg);color:var(--success);">✓ 熟練</button>
                      <button onclick="DTVocab.deleteVaultItem('grammar','${C().escapeAttr(it.id)}')" class="px-1.5 py-0.5 rounded-lg" style="color:var(--muted);">✕</button>
                    </div>
                  </div>
                `;
                return `<div class="v5-card p-3.5 space-y-2">${nodeBadge}${it.original_sentence ? `<div class="font-en text-xs italic opacity-85" style="color:var(--fg-soft);">"${C().escapeHtml(it.original_sentence)}"</div>` : ''}${C().renderGrammarPatternCard ? C().renderGrammarPatternCard(it, { extraHtml: footHtml }) : C().escapeHtml(it.formula)}</div>`;
              }).join('')}
              ${filteredFixes.map(renderCard).join('')}
            ` : `
              <div class="v5-card p-8 text-center text-sm lg:col-span-2 space-y-3" style="color:var(--muted);">
                <div>尚未收藏文法句型或錯句。在精讀「+ 收藏此長難句複習」、精聽或口說練習中即可累積！</div>
                <button type="button" onclick="window.DTGrammar?.open('map')" class="btn-press px-4 py-2 rounded-xl text-xs font-semibold text-white" style="background:var(--accent);">🗺️ 前往 ${totalGrammarNodes} 節點文法總地圖開啟特訓</button>
              </div>
            `}
          </div>
        </div>
      `;
      return;
    }

    root.innerHTML = `
      <div class="space-y-3">
        ${isSwipe ? `
          <div class="flex items-center justify-between gap-2">
            <button onclick="DTVocab.setVocabView('list')" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap"
              style="background:var(--elevated);color:var(--fg);border:1px solid var(--border);">
              ← 返回列表
            </button>
            <span class="text-xs font-medium tabular-nums" style="color:var(--muted);">滑卡複習模式</span>
          </div>
          <div class="max-w-xl mx-auto">${renderSwipeDeck(items)}</div>
        ` : `
          ${vaultTabsHtml}
          <section class="v5-card p-3.5 sm:p-4 space-y-3">
            ${(() => {
              const sc = due;
              const srcTabs = [
                { id: 'daily', label: '每日詞庫', count: sc.daily.active },
                { id: 'real', label: '實戰收藏', count: sc.real.active },
                { id: 'all', label: '全部', count: sc.all.total }
              ];
              const curScope = sc[st.sourceTab] || sc.all;
              const activeCount = curScope.active ?? (curScope.review + curScope.unreviewed);
              const primaryDisabled = activeCount === 0;
              return `
                <div class="grid grid-cols-3 gap-1 p-1 rounded-xl border border-white/[0.06]" style="background:var(--elevated);">
                  ${srcTabs.map(tb => `
                    <button type="button" onclick="DTVocab.setSourceTab('${tb.id}')"
                      class="btn-press py-2 px-1.5 rounded-lg text-xs font-semibold whitespace-nowrap truncate transition-colors"
                      style="${st.sourceTab === tb.id ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,0.25);' : 'color:var(--muted);'}">
                      ${tb.label} <span class="tabular-nums opacity-75">(${tb.count})</span>
                    </button>
                  `).join('')}
                </div>

                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-0.5">
                  <button type="button" onclick="DTVocab.startSourceReview('${st.sourceTab}')" ${primaryDisabled ? 'disabled' : ''}
                    class="btn-press w-full sm:w-auto h-9 px-4 rounded-xl text-xs font-semibold whitespace-nowrap ${primaryDisabled ? 'opacity-45 cursor-not-allowed' : ''}"
                    style="background:${primaryDisabled ? 'var(--elevated)' : 'var(--accent)'};color:${primaryDisabled ? 'var(--muted)' : 'var(--accent-fg)'};">
                    ${st.sourceTab === 'real'
                      ? (activeCount > 0 ? `🔥 刷實戰收藏 (${activeCount})` : `🔥 刷實戰收藏 (0)`)
                      : (activeCount > 0 ? `⚡ 滑卡複習 (${activeCount})` : `✓ 全數已學會`)}
                  </button>

                  <div class="grid grid-cols-2 sm:flex items-center gap-1.5 shrink-0">
                    <button onclick="DTVocab.openSprint5Modal()" class="btn-press h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap"
                      style="background:rgba(255,255,255,0.05);color:var(--accent-hover);">
                      ⚡ 5 題快測
                    </button>
                    <button onclick="DTVocab.openQuizModal('mc')" class="btn-press h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap"
                      style="background:rgba(255,255,255,0.05);color:var(--fg-soft);">
                      選義／拼寫
                    </button>
                  </div>
                </div>
              `;
            })()}

            ${(() => {
              const gStats = C().getGrammarWeaknessStats ? C().getGrammarWeaknessStats() : [];
              const top3 = gStats.slice(0, 3);
              return `
                <div class="space-y-2.5 pt-2.5 border-t" style="border-color:var(--border);">
                  <div class="flex flex-col md:flex-row md:items-center gap-2">
                    <input id="vocab-search-inp" type="text" value="${C().escapeAttr(st.searchQuery)}" oninput="DTVocab.setSearch(this.value)"
                      placeholder="搜尋單字、搭配詞或中文釋義..." class="dt-field w-full md:flex-1 px-3 py-1.5 text-xs outline-none" />
                    <div class="flex items-center gap-1 overflow-x-auto shrink-0">
                      <span class="text-[11px] font-semibold mr-1 shrink-0" style="color:var(--muted);">難度</span>
                      ${['ALL', 'A2+', 'B1', 'B2', 'C1'].map(lv => `
                        <button onclick="DTVocab.setLevelFilter('${lv}')" class="btn-press h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                          style="background:${st.levelFilter === lv ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)'};color:${st.levelFilter === lv ? 'var(--fg)' : 'var(--muted)'};">${lv === 'ALL' ? '不限' : lv}</button>
                      `).join('')}
                    </div>
                  </div>

                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-[11px] font-semibold mr-0.5 shrink-0" style="color:var(--muted);">狀態</span>
                    ${filterChips.map(fc => `
                      <button onclick="DTVocab.setFilter('${fc.id}')" class="btn-press h-7 px-2.5 rounded-full text-xs font-medium whitespace-nowrap"
                        style="${st.vocabFilter === fc.id ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:rgba(255,255,255,0.05);color:var(--muted);'}">
                        ${fc.label}${fc.count !== null ? ` <span class="tabular-nums opacity-80">${fc.count}</span>` : ''}
                      </button>
                    `).join('')}
                  </div>

                  ${(top3.length || st.grammarTagFilter !== 'ALL') ? `
                    <div class="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                      <span class="font-semibold" style="color:var(--muted);">文法盲點：</span>
                      ${st.grammarTagFilter !== 'ALL' ? `
                        <button onclick="DTVocab.setGrammarTagFilter('ALL')" class="btn-press px-2 py-0.5 rounded-full border"
                          style="border-color:var(--border-strong);color:var(--muted);">✕ 清除</button>
                      ` : ''}
                      ${top3.map(gs => `
                        <button onclick="DTVocab.setGrammarTagFilter('${C().escapeAttr(gs.tag)}')" class="btn-press px-2 py-0.5 rounded-full font-medium border"
                          style="${st.grammarTagFilter === gs.tag ? 'background:var(--accent-soft);border-color:var(--accent);color:var(--accent);' : 'background:var(--elevated);border-color:var(--border);color:var(--fg-soft);'}">
                          ${C().escapeHtml(gs.tag)} <span class="tabular-nums opacity-75">(${gs.count})</span>
                        </button>
                      `).join('')}
                    </div>
                  ` : ''}
                </div>
              `;
            })()}
          </section>

          ${st.lastMarkedUndo ? `
            <div class="v5-card px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs fade-in" style="border-color:rgba(16,185,129,0.35);background:rgba(16,185,129,0.08);">
              <span style="color:var(--fg-soft);">✓ 已將 <strong class="font-en" style="color:var(--fg);">${C().escapeHtml(st.lastMarkedUndo.word)}</strong> 移出待學清單（收進「已學會」）</span>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="DTVocab.undoLastMark()" class="btn-press px-2.5 py-1 rounded-lg font-semibold"
                  style="background:var(--accent-soft);color:var(--accent-hover);">復原</button>
                <button type="button" onclick="DTVocab.dismissUndoBanner()" class="px-1.5 py-1 rounded-lg" style="color:var(--muted);">✕</button>
              </div>
            </div>
          ` : ''}

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
            ${items.length ? items.map(renderCard).join('') : `
              <div class="v5-card p-8 text-center text-sm font-zh lg:col-span-2 space-y-2.5" style="color:var(--muted);">
                ${(st.vocabFilter === 'active' && scopedMasteredTotal > 0 && !st.searchQuery.trim() && st.levelFilter === 'ALL') ? `
                  <div>🎉 目前待學清單已清空！（本分頁已學會 ${scopedMasteredTotal} 個字）</div>
                  <button type="button" onclick="DTVocab.setFilter('mastered')" class="btn-press px-3 py-1.5 rounded-xl text-xs font-semibold"
                    style="background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);">
                    查看已學會 (${scopedMasteredTotal})
                  </button>
                ` : `
                  <div>目前沒有符合條件的項目，試著切換篩選器或補貨新字！</div>
                `}
              </div>
            `}
          </div>
        `}

        <section class="v5-card p-4 space-y-3">
          <button onclick="DTVocab.toggleRestockPanel()" class="w-full flex items-center justify-between text-xs font-semibold" style="color:var(--fg-soft);">
            <span>詞彙里程碑（${totalVocab.toLocaleString()} / 8,000）與詞庫補貨</span>
            <span style="color:var(--muted);">${st.showRestockPanel ? '▴ 收合' : '▾ 展開'}</span>
          </button>

          ${st.showRestockPanel ? `
            <div class="space-y-4 pt-2 border-t" style="border-color:var(--border);">
              <div class="space-y-1.5">
                <div class="h-1.5 rounded-full overflow-hidden" style="background:var(--elevated);">
                  <div class="h-full rounded-full transition-all" style="width:${pct8k}%;background:var(--accent);"></div>
                </div>
                <div class="flex justify-between text-[10px] tabular-nums" style="color:var(--muted);">
                  <span>0</span><span>2k (B1)</span><span>4k (B2)</span><span>6k (TOEIC 900)</span><span>8k (IELTS 8.0)</span>
                </div>
                <div class="flex flex-wrap items-center gap-2 text-xs pt-1">
                  <span style="color:var(--muted);">基底</span>
                  <input type="number" value="${s.baseVocab}" onchange="DTVocab.updateBaseVocab(this.value)"
                    class="w-20 rounded-lg px-2 py-1 text-xs tabular-nums outline-none" style="background:var(--elevated);color:var(--fg);" />
                  <span class="text-[11px]" style="color:var(--fg-soft);">+ 已學會 <strong class="tabular-nums">${masteredCount}</strong> = 目前估計詞彙量 <strong class="tabular-nums" style="color:var(--accent-hover);">${totalVocab.toLocaleString()}</strong></span>
                </div>
              </div>

              <div class="space-y-2.5">
                <input id="vocab-restock-topic" type="text" value="${C().escapeAttr(st.restockTopic)}" oninput="DTVocab.setRestockTopic(this.value)"
                  placeholder="指定 AI 補貨主題（選填，如：軟體業會議、旅遊飯店、財經新聞...）"
                  class="dt-field w-full px-3 text-xs outline-none" />
                ${st.restockError ? C().renderApiErrorBanner(st.restockError, { onRetry: 'DTVocab.restockFromGemini()' }) : ''}
                ${st.isRestocking ? `
                  <div class="rounded-xl p-3 flex items-center justify-between gap-2 border border-white/[0.08]" style="background:var(--elevated);">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="w-2 h-2 rounded-full animate-pulse shrink-0" style="background:var(--accent);"></span>
                      <span class="text-xs font-medium truncate" style="color:var(--fg);">正在生成 25 個單字並自動去重...</span>
                    </div>
                    <button onclick="DTVocab.cancelRestock()" class="btn-press h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-white/[0.06]" style="color:var(--fg-soft);">取消</button>
                  </div>
                ` : `
                  <button id="btn-ai-restock" onclick="DTVocab.restockFromGemini()" class="btn-press w-full py-2.5 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    style="background:var(--accent);color:var(--accent-fg);">${C().icon('sparkles', 'w-3.5 h-3.5')}<span>AI 線上補貨 (+25 字)</span></button>
                `}
              </div>

              <div class="space-y-2">
                <div class="text-xs font-medium" style="color:var(--muted);">手動 JSON 去重匯入（支援單字陣列或含 words 的標準增量包）</div>
                <textarea id="manual-json-input" rows="2" placeholder='貼上 [{"word":"...", "zhDef":"..."}] 或 {"words":[...]}'
                  class="w-full rounded-xl p-2.5 text-xs outline-none" style="background:var(--elevated);color:var(--fg);"></textarea>
                <button onclick="DTVocab.importManualJson()" class="btn-press px-3.5 py-1.5 rounded-xl text-xs font-semibold"
                  style="background:var(--elevated);color:var(--accent);">預覽去重摘要</button>
              </div>

              ${st.pendingRestockPreview ? `
                <div class="p-3 rounded-xl space-y-2 border fade-in" style="background:var(--elevated);border-color:var(--accent);">
                  <div class="text-xs font-semibold" style="color:var(--fg);">
                    ${st.pendingRestockPreview.kind === 'ai' ? 'AI 補貨去重預覽' : '手動匯入去重預覽'}：
                    共 <span class="tabular-nums">${st.pendingRestockPreview.total}</span> 字｜可新增 <span class="tabular-nums" style="color:var(--success);">${st.pendingRestockPreview.addItems.length}</span> 字｜重複略過 <span class="tabular-nums" style="color:var(--muted);">${st.pendingRestockPreview.dupCount}</span> 字
                  </div>
                  ${st.pendingRestockPreview.addItems.length ? `
                    <div class="text-[11px] font-en leading-relaxed" style="color:var(--fg-soft);">
                      ${st.pendingRestockPreview.addItems.slice(0, 12).map(x => C().escapeHtml(x.word)).join(', ')}${st.pendingRestockPreview.addItems.length > 12 ? ` ... 等 ${st.pendingRestockPreview.addItems.length} 字` : ''}
                    </div>
                  ` : ''}
                  <div class="flex items-center gap-2 pt-0.5">
                    <button onclick="DTVocab.confirmRestockPreview()" ${st.pendingRestockPreview.addItems.length === 0 ? 'disabled' : ''}
                      class="btn-press h-8 px-3 rounded-lg text-xs font-semibold ${st.pendingRestockPreview.addItems.length === 0 ? 'opacity-45 cursor-not-allowed' : ''}"
                      style="background:var(--accent);color:var(--accent-fg);">確認寫入</button>
                    <button onclick="DTVocab.cancelRestockPreview()" class="btn-press h-8 px-3 rounded-lg text-xs font-medium"
                      style="background:var(--card);color:var(--muted);">取消</button>
                  </div>
                </div>
              ` : ''}

              <div class="pt-2 border-t space-y-2" style="border-color:var(--border);">
                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]" style="color:var(--muted);">
                  <button type="button" onclick="DTVocab.toggleNormKeysBaseline()" class="hover:underline text-left">
                    目前去重基準：已收錄 <strong class="tabular-nums">${allNormKeys.length}</strong> 字（含已學會 <strong class="tabular-nums">${masteredWordCount}</strong> 字）${st.showNormKeysBaseline ? ' ▴' : ' ▾'}
                  </button>
                  <button type="button" onclick="DTVocab.copyAllNormKeys()" class="btn-press px-2 py-1 rounded-lg font-medium"
                    style="background:var(--elevated);color:var(--accent-hover);">複製全部 normKey</button>
                </div>
                ${st.showNormKeysBaseline ? `
                  <div class="p-2.5 rounded-xl text-[11px] font-en leading-relaxed max-h-32 overflow-y-auto select-all"
                    style="background:var(--elevated);color:var(--fg-soft);">
                    ${allNormKeys.map(k => C().escapeHtml(k)).join(', ')}
                  </div>
                ` : ''}
              </div>
            </div>
          ` : ''}
        </section>
      </div>
    `;
  }

  return { renderCard, renderSwipeDeck, render };
};
