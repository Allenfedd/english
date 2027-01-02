/* ============================================================================
   DTReading Sub-module: renderS3 — Stage 3 Deep X-Ray, Recall & Micro-Write UI
   ============================================================================ */
window.__DTReadingModules = window.__DTReadingModules || {};
window.__DTReadingModules.renderS3 = (ctx) => {
  const C = () => window.DTCore;

  function renderXrayDissectionCard(x) {
    const st = ctx.getRenderState();
    const { article } = st;
    const roleStyles = {
      core: 'background: var(--core-bg); color: var(--core-fg);',
      modifier: 'background: var(--mod-bg); color: var(--mod-fg);',
      connector: 'background: var(--conn-bg); color: var(--conn-fg);'
    };
    const gTag = x.grammar_tag || C().inferGrammarTag(x.grammar_tip_zh, x.original_sentence);
    const isSaved = (C().hasGrammarVaultItem && C().hasGrammarVaultItem(x.original_sentence))
      || (C().getState().words || []).some(w => w.normKey === C().normalizeKey(x.original_sentence));
    const imit = st.xrayImitation[x.idx] || null;
    const examples = (Array.isArray(x.portable_examples) && x.portable_examples.length)
      ? x.portable_examples
      : (Array.isArray(x.real_life_examples) ? x.real_life_examples : []);
    const evo = (x.sentence_evolution && typeof x.sentence_evolution === 'object') ? x.sentence_evolution : null;
    const evoSteps = Array.isArray(evo?.upgrade_steps_zh) ? evo.upgrade_steps_zh : [];
    const isXrayRevealed = st.xrayRevealed.has(x.idx);
    const origSent = String(x.original_sentence || '').trim();
    const hasCoachDiag = Boolean(x.why_used_zh || x.anti_literal_tip_zh || x.grammar_tip_zh);
    const targetNodeId = x.grammar_node_id || (article?.grammar_ids || [])[0] || '';

    return `
      <div class="space-y-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            ${gTag ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent);">${C().escapeHtml(gTag)}</span>` : ''}
            ${x.is_familiar_reappearance ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold" style="background:var(--warning-bg);color:var(--warning);">✨ 熟面孔重現</span>` : ''}
            ${x.formula ? `<span class="font-mono text-[11px] px-2 py-0.5 rounded-md" style="background:var(--elevated);color:var(--accent-hover);">${C().escapeHtml(x.formula)}</span>` : ''}
            ${C().renderGrammarNodeBadges ? C().renderGrammarNodeBadges(x.grammar_node_id ? [x.grammar_node_id] : (article?.grammar_ids || []).slice(0, 2)) : ''}
          </div>
          <button onclick="DTGrammar.open('map'${targetNodeId ? `, '${C().escapeAttr(targetNodeId)}'` : ''})" class="btn-press text-[11px] font-semibold hover:underline" style="color:var(--accent-hover);">
            去文法實驗室深造 →
          </button>
        </div>

        <div class="p-3.5 rounded-xl space-y-3 border text-xs" style="background: var(--elevated); border-color: var(--border);">
          ${!isXrayRevealed ? `
            ${origSent ? `<div class="font-reading text-[0.9rem] opacity-90 italic leading-relaxed" style="color:var(--fg);">"${C().escapeHtml(origSent)}"</div>` : ''}
            ${(x.why_used_zh || x.grammar_tip_zh) ? `<div class="font-zh leading-relaxed" style="color:var(--fg-soft);">💡 ${C().escapeHtml(x.why_used_zh || x.grammar_tip_zh)}</div>` : ''}
            <button onclick="DTReading.revealXray(${x.idx})" class="btn-press h-8 px-3.5 rounded-lg text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">展開完整拆解與例句 ▾</button>
          ` : `
            <div class="flex items-center justify-between gap-2">
              <div class="font-semibold" style="color: var(--accent);">句型進化、意群與教練診斷</div>
              <button onclick="DTReading.revealXray(${x.idx}, true)" class="text-[11px] font-medium" style="color:var(--muted);">收合 ▴</button>
            </div>
            ${evo?.basic_version ? `
              <div class="grid grid-cols-1 ${evo.mid_version ? 'gap-2' : 'sm:grid-cols-2 gap-2'}">
                <div class="p-2.5 rounded-xl space-y-1" style="background:var(--card);">
                  <div class="text-[10.5px] font-semibold" style="color:var(--muted);">${evo.mid_version ? 'Step 1 · 基礎直白句' : '基礎直白句'}</div>
                  <div class="font-en leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(evo.basic_version)}</div>
                </div>
                ${evo.mid_version ? `
                  <div class="p-2.5 rounded-xl space-y-1 border border-sky-400/25" style="background:var(--card);">
                    <div class="text-[10.5px] font-semibold" style="color:#7dd3fc;">Step 2 · 進階過渡句</div>
                    <div class="font-en leading-relaxed" style="color:var(--fg);">${C().escapeHtml(evo.mid_version)}</div>
                  </div>
                ` : ''}
                <div class="p-2.5 rounded-xl space-y-1 border border-purple-400/30" style="background:var(--card);">
                  <div class="text-[10.5px] font-semibold" style="color:var(--accent-hover);">${evo.mid_version ? 'Step 3 · ✨ 原文高分句' : '✨ 原文高分句'}</div>
                  <div class="font-en font-medium leading-relaxed" style="color:var(--fg);">${C().escapeHtml(x.original_sentence)}</div>
                </div>
              </div>
              ${evoSteps.length ? `<div class="space-y-1 pt-0.5">${evoSteps.map(s => `<div class="font-zh text-[11.5px]" style="color:var(--fg-soft);">${C().escapeHtml(s)}</div>`).join('')}</div>` : ''}
              ${evo.word_order_restore_zh ? `<div class="p-2.5 rounded-xl font-zh text-[11.5px]" style="background:rgba(251,191,36,0.08);border:1px solid rgba(251,191,36,0.25);color:var(--warning);">🔄 <strong>語序還原：</strong>${C().escapeHtml(evo.word_order_restore_zh)}</div>` : ''}
            ` : `
              <div class="font-en text-[0.9rem] font-bold leading-snug" style="color: var(--fg);">${C().escapeHtml(x.core_trunk_en || x.original_sentence)}</div>
              ${x.core_trunk_zh ? `<div class="font-zh text-xs" style="color: var(--muted);">${C().escapeHtml(x.core_trunk_zh)}</div>` : ''}
            `}

            ${(x.chunks && x.chunks.length) ? `
              <div class="pt-2 border-t border-white/[0.06] space-y-1.5">
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <span class="font-semibold" style="color: var(--fg);">意群色塊</span>
                  <span class="text-[10.5px]" style="color: var(--muted);">紫=主幹 · 藍=修飾 · 綠=連接</span>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  ${(x.chunks || []).map(ch => `
                    <div class="px-2.5 py-1.5 rounded-xl space-y-0.5" style="${roleStyles[ch.role] || roleStyles.modifier}">
                      <div class="font-en text-xs font-semibold leading-snug">${C().escapeHtml(ch.en)}</div>
                      <div class="font-zh text-[11px] opacity-90">${C().escapeHtml(ch.zh)}</div>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            ${hasCoachDiag ? `
              <div class="pt-2 border-t border-white/[0.06] space-y-1.5">
                ${(x.why_used_zh || x.grammar_tip_zh) ? `<div class="font-zh leading-relaxed" style="color: var(--fg-soft);">🎯 <strong>語氣與功能：</strong>${C().escapeHtml(x.why_used_zh || x.grammar_tip_zh)}</div>` : ''}
                ${(x.anti_literal_tip_zh || x.grammar_tip_zh) ? `<div class="font-zh leading-relaxed" style="color: var(--warning);">🛡️ <strong>防直譯提醒：</strong>${C().escapeHtml(x.anti_literal_tip_zh || x.grammar_tip_zh)}</div>` : ''}
              </div>
            ` : ''}

            ${examples.length ? `
              <div class="pt-2 border-t border-white/[0.06] space-y-1.5">
                <div class="font-semibold" style="color: var(--fg);">套用例句</div>
                ${examples.slice(0, 2).map(ex => {
                  const sc = String(ex.scene || '實用');
                  const scBadge = sc.includes('職') ? '💼 職場' : (sc.includes('日') ? '💬 日常' : sc);
                  return `
                    <div class="p-2.5 rounded-xl space-y-1" style="background:var(--card);">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[10.5px] font-semibold px-1.5 py-0.5 rounded" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(scBadge)}</span>
                        <div class="flex items-center gap-1">
                          <button onclick="DTReading.speakText('${C().escapeAttr(ex.en)}')" class="btn-press px-2 py-0.5 rounded-md inline-flex items-center gap-1 text-[11px]" style="color:var(--accent);" aria-label="朗讀例句">${C().icon('volume', 'w-3 h-3')}<span>朗讀</span></button>
                          <button type="button" onclick="DTCore.shadowCheckSentence(this, '${C().escapeAttr(ex.en)}')" class="btn-press px-2 py-0.5 rounded-md text-[11px] font-semibold" style="background:var(--elevated);color:var(--fg-soft);">🎙️ 跟讀</button>
                        </div>
                      </div>
                      <div class="font-en font-medium" style="color:var(--fg);">${C().escapeHtml(ex.en)}</div>
                      <div class="font-zh text-[11px]" style="color:var(--muted);">${C().escapeHtml(ex.zh || '')}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}
          `}
        </div>

        <div class="p-3 rounded-xl space-y-2 text-xs border border-white/[0.06]" style="background:var(--elevated);">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-semibold" style="color:var(--accent-hover);">✍️ 句型仿寫實戰（套用此句骨架換主題造 1 句）</span>
            ${x.formula ? `<span class="font-en text-[11px] px-2 py-0.5 rounded" style="background:var(--card);color:var(--muted);">${C().escapeHtml(x.formula)}</span>` : ''}
          </div>
          <div class="flex items-center gap-1.5">
            <input id="xray-imit-input-${x.idx}" type="text" value="${C().escapeAttr(imit?.text || '')}" placeholder="換個自己的生活或職場情境仿寫一句..."
              class="flex-1 min-w-0 rounded-xl px-3 py-2 text-xs font-en outline-none border" style="background:var(--card);color:var(--fg);border-color:var(--border);" />
            <button type="button" onclick="DTReading.micXrayImitation(${x.idx})" class="btn-press px-2.5 py-2 rounded-xl text-xs font-semibold shrink-0" style="background:var(--card);color:var(--fg-soft);" title="語音輸入">🎙️</button>
            <button id="btn-xray-imit-${x.idx}" type="button" onclick="DTReading.submitXrayImitation(${x.idx})" class="btn-press px-3 py-2 rounded-xl text-xs font-semibold shrink-0" style="background:var(--accent);color:var(--accent-fg);">批改</button>
          </div>
          ${imit?.feedback ? `
            <div class="p-2.5 rounded-xl space-y-1.5" style="background:var(--card);">
              ${imit.feedback.grammar_fix_zh ? `<div class="font-zh leading-relaxed" style="color:var(--fg-soft);">📐 <strong>文法檢核：</strong>${C().escapeHtml(imit.feedback.grammar_fix_zh)}</div>` : ''}
              ${imit.feedback.contrast_tension_zh ? `<div class="font-zh leading-relaxed" style="color:var(--fg-soft);">⚖️ <strong>邏輯張力：</strong>${C().escapeHtml(imit.feedback.contrast_tension_zh)}</div>` : ''}
              ${imit.feedback.anti_literal_fix_zh ? `<div class="font-zh leading-relaxed" style="color:var(--warning);">🛡️ <strong>反直譯診斷：</strong>${C().escapeHtml(imit.feedback.anti_literal_fix_zh)}</div>` : ''}
              ${imit.feedback.natural ? `<div class="font-en font-semibold leading-snug" style="color:var(--success);">✓ ${C().escapeHtml(imit.feedback.natural)}</div>` : ''}
              ${imit.feedback.tip ? `<div class="font-zh text-[11px] leading-relaxed" style="color:var(--muted);">💡 ${C().escapeHtml(imit.feedback.tip)}</div>` : ''}
              <button type="button" onclick="DTReading.saveImitationToSRS(${x.idx})" class="btn-press mt-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">+ 收入錯句複習池</button>
            </div>
          ` : ''}
        </div>

        <button onclick="DTReading.saveXrayToSRS(${x.idx})" class="btn-press w-full py-2.5 rounded-xl text-xs font-semibold"
          style="${isSaved ? 'background:var(--chunk-soft);color:var(--success);' : 'background:var(--elevated);color:var(--accent);'}">
          ${isSaved ? '✓ 已收藏此長難句' : '+ 收藏此長難句複習'}
        </button>
      </div>
    `;
  }

  function renderStage3() {
    const st = ctx.getRenderState();
    const { article } = st;
    const xrays = (article.xray_sentences || []).filter(x => x && (
      String(x.original_sentence || '').trim() ||
      (Array.isArray(x.chunks) && x.chunks.length > 0) ||
      String(x.grammar_tip_zh || '').trim()
    ));
    const colls = article.collocations || [];
    const glossary = Array.isArray(article.vocab_glossary) ? article.vocab_glossary : [];
    const showCollsNow = !st.pureReadingMode && st.highlightCollocations;
    const showXrayNow = !st.pureReadingMode && st.xrayModeOn;
    const activeXrayIdx = xrays.length ? (st.expandedXrayKey !== null && xrays[st.expandedXrayKey] ? st.expandedXrayKey : 0) : -1;

    const glossaryLookup = new Map();
    glossary.forEach((g, idx) => {
      const gw = String(g.word || '').toLowerCase().trim();
      const gl = String(g.lemma || '').toLowerCase().trim();
      if (gw && !glossaryLookup.has(gw)) glossaryLookup.set(gw, idx);
      if (gl && !glossaryLookup.has(gl)) glossaryLookup.set(gl, idx);
    });

    const decoratePlainWithGlossary = (text) => {
      if (st.pureReadingMode || !glossaryLookup.size) return C().escapeHtml(text);
      return String(text || '').split(/(\s+)/).map(tok => {
        if (/^\s+$/.test(tok)) return tok;
        const clean = tok.replace(/^[^a-zA-Z]+|[^a-zA-Z'-]+$/g, '').toLowerCase();
        if (clean.length < 3) return C().escapeHtml(tok);
        const lem = C().lemmatizeWord ? C().lemmatizeWord(clean) : clean;
        const gIdx = glossaryLookup.has(clean) ? glossaryLookup.get(clean) : (glossaryLookup.has(lem) ? glossaryLookup.get(lem) : undefined);
        if (gIdx === undefined) return C().escapeHtml(tok);
        return `<button type="button" onclick="event.stopPropagation(); DTReading.focusGlossaryWord(${gIdx})" class="border-b border-dashed border-purple-400/80 hover:text-purple-300 cursor-pointer transition-colors">${C().escapeHtml(tok)}</button>`;
      }).join('');
    };

    const decorateCollsAndGlossary = (text) => {
      if (!showCollsNow || !colls.length) return decoratePlainWithGlossary(text);
      let raw = text || '';
      colls.forEach(c => { if (c) raw = raw.replace(new RegExp(C().escapeRegex(c), 'gi'), '§§CS§§$&§§CE§§'); });
      return raw.split(/(§§CS§§[\s\S]*?§§CE§§)/).map(seg => {
        if (seg.startsWith('§§CS§§')) {
          return `<span class="px-1 rounded font-medium" style="background: var(--chunk-soft); color: var(--chunk-fg);">${decoratePlainWithGlossary(seg.slice(6, -6))}</span>`;
        }
        return decoratePlainWithGlossary(seg);
      }).join('');
    };

    const renderClickableParagraph = (p) => {
      const paraXrays = xrays.map((x, idx) => ({ ...x, idx })).filter(x => x.p_id === p.p_id);
      let paraHtml = '';
      if (showXrayNow && paraXrays.length) {
        let raw = p.text || '';
        paraXrays.forEach(x => {
          const sent = String(x.original_sentence || '').trim();
          if (sent && raw.includes(sent)) raw = raw.replace(sent, `§§XS:${x.idx}§§${sent}§§XE§§`);
        });
        paraHtml = raw.split(/(§§XS:\d+§§[\s\S]*?§§XE§§)/).map(part => {
          const m = part.match(/^§§XS:(\d+)§§([\s\S]*?)§§XE§§$/);
          if (m) {
            const xIdx = Number(m[1]);
            const isSel = xIdx === activeXrayIdx;
            return `<span onclick="DTReading.selectXray(${xIdx})" class="cursor-pointer rounded-md px-1 py-0.5 transition-colors" title="點擊切換右側長難句 #${xIdx + 1}" style="background:${isSel ? 'rgba(167,139,250,0.22)' : 'rgba(167,139,250,0.08)'};outline:${isSel ? '1px solid rgba(167,139,250,0.45)' : 'none'};">${decorateCollsAndGlossary(m[2])}</span>`;
          }
          return decorateCollsAndGlossary(part);
        }).join('');
      } else {
        paraHtml = decorateCollsAndGlossary(p.text || '');
      }
      const xrayButtons = showXrayNow && paraXrays.length ? `
        <div class="flex flex-wrap gap-2 pt-1.5">
          ${paraXrays.map(x => `<button onclick="DTReading.selectXray(${x.idx})" class="btn-press px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap" style="${st.expandedXrayKey === x.idx ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--accent-soft);color:var(--accent);'}">🔍 拆解長難句 #${x.idx + 1}</button>`).join('')}
        </div>
      ` : '';
      return `<div class="space-y-2 pb-5 border-b v5-divider last:border-0 last:pb-0"><p class="font-reading text-[18px] md:text-[19px] leading-[1.78]" style="color: var(--fg-soft);">${paraHtml}</p>${xrayButtons}</div>`;
    };

    const activeXray = xrays.length
      ? (st.expandedXrayKey !== null && xrays[st.expandedXrayKey] ? { ...xrays[st.expandedXrayKey], idx: st.expandedXrayKey } : { ...xrays[0], idx: 0 })
      : null;

    const hasCompact = Array.isArray(article?.sentences) && article.sentences.length > 0;
    const effMode = hasCompact ? st.scaffoldMode : 'highlight';
    const isScaffoldView = hasCompact && (effMode === 'full' || effMode === 'structure');
    const isFullView = hasCompact && effMode === 'full';
    const isA2Plus = article?.level === 'A2+';

    const renderScaffoldSentenceStage3 = (s, sIdx) => {
      const chunks = Array.isArray(s.chunks) ? s.chunks : ctx.splitIntoSenseChunks(s.en || '');
      const fullSent = chunks.join(' ');
      const coreSet = new Set(Array.isArray(s.core_idx) ? s.core_idx : []);
      const isAligned3 = s._chunkAligned !== false;
      const tokSpan = (str) => String(str || '').split(/(\s+)/).map(tok => {
        if (/^\s+$/.test(tok)) return tok;
        const clean = tok.replace(/^[^a-zA-Z]+|[^a-zA-Z'-]+$/g, '');
        if (clean.length < 2) return C().escapeHtml(tok);
        return `<span onclick="DTReading.lookupWord('${C().escapeAttr(clean)}', '${C().escapeAttr(fullSent)}')" class="cursor-pointer hover:underline decoration-dotted underline-offset-4">${C().escapeHtml(tok)}</span>`;
      }).join('');
      const enHtml = isAligned3
        ? chunks.map((ch, cIdx) => {
            const inner = coreSet.has(cIdx) ? `<span class="px-1 rounded font-semibold" style="background:rgba(160,143,255,0.16);color:var(--fg);">${tokSpan(ch)}</span>` : `<span>${tokSpan(ch)}</span>`;
            return inner + (cIdx < chunks.length - 1 ? `<span class="px-1 select-none" style="color:var(--muted);opacity:0.45;">/</span>` : '');
          }).join('')
        : `<span>${tokSpan(fullSent)}</span>`;

      const visibleGlosses = (Array.isArray(s.glosses) ? s.glosses : [])
        .filter(g => (g.hl === 1 || g.hl === true) || !ctx.isWordMasteredForAutoFade(g.t, g.l))
        .sort((a, b) => ((b.hl === 1 || b.hl === true) ? 1 : 0) - ((a.hl === 1 || a.hl === true) ? 1 : 0))
        .slice(0, 4);
      const gNodes = (Array.isArray(s.g) ? s.g : [])
        .filter(gid => !ctx.isGrammarMasteredForAutoFade(gid))
        .sort((a, b) => (C().getGrammarNodeState?.(b)?.blindspot ? 1 : 0) - (C().getGrammarNodeState?.(a)?.blindspot ? 1 : 0))
        .slice(0, 2);
      const isSpeakingNow = st.ttsReaderActive && st.ttsReaderIdx === sIdx;
      const isBlurred = st.stage1ZhBlurred && !st.peekedSentenceIdx.has(sIdx);
      const showLitMode3 = st.shownNatZhIdx.has(sIdx) && isAligned3 && s.lit_zh;
      const zhDisplay3 = showLitMode3 ? s.lit_zh : ctx.getSafeSentenceZh(s);

      return `
        <div id="rd-sent-${sIdx}" class="space-y-1.5 pb-3.5 border-b border-white/[0.06] last:border-0 last:pb-0 rounded-xl transition-colors ${isSpeakingNow ? 'p-2.5 ring-1 ring-violet-400/50 bg-violet-500/10' : ''}">
          <p class="font-reading text-[17.5px] md:text-[18.5px] leading-[1.78]" style="color:var(--fg-soft);">${enHtml}</p>
          ${isFullView && zhDisplay3 ? `
            <div class="flex items-start justify-between gap-2">
              <div onclick="DTReading.peekSentenceZh(${sIdx})" class="flex-1 min-w-0 font-zh text-[12.5px] leading-relaxed cursor-pointer select-none transition-all" style="color:var(--muted);opacity:0.85;${isBlurred ? 'filter:blur(5px);' : ''}">${C().escapeHtml(zhDisplay3)}</div>
              ${isAligned3 && s.lit_zh ? `<button type="button" onclick="DTReading.toggleNatZh(${sIdx})" class="btn-press shrink-0 px-2 py-0.5 rounded-md text-[10.5px] font-medium" style="background:${showLitMode3 ? 'var(--accent-soft)' : 'rgba(255,255,255,0.06)'};color:${showLitMode3 ? 'var(--accent-hover)' : 'var(--muted)'};">${showLitMode3 ? '回自然中譯' : '逐塊直譯'}</button>` : ''}
            </div>
          ` : ''}
          ${(visibleGlosses.length || gNodes.length) ? `
            <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
              ${visibleGlosses.map((g, gIdx) => (g.hl === 1 || g.hl === true) ? `
                <span class="inline-flex items-center rounded-lg overflow-hidden text-[11px]" style="background:var(--accent-soft);border:1px solid rgba(167,139,250,0.35);">
                  <button type="button" onclick="DTReading.openSentenceGloss(${sIdx}, ${gIdx})" class="px-2 py-0.5 font-en font-semibold" style="color:var(--accent-hover);">${C().escapeHtml(g.t)} · ${C().escapeHtml(g.zh || '')}</button>
                  <button type="button" onclick="DTReading.saveHighlightGloss(${sIdx}, ${gIdx})" class="px-1.5 py-0.5 font-semibold border-l border-purple-400/30 hover:bg-purple-400/20" style="color:var(--fg);" title="收藏至間隔複習">+ 收這句</button>
                </span>
              ` : `
                <button type="button" onclick="DTReading.openSentenceGloss(${sIdx}, ${gIdx})" class="btn-press px-2 py-0.5 rounded-lg text-[11px] inline-flex items-center gap-1" style="background:rgba(255,255,255,0.05);color:var(--muted);">
                  <span class="font-en">${C().escapeHtml(g.t)}</span><span class="font-zh opacity-85">${C().escapeHtml(g.zh || '')}</span>
                </button>
              `).join('')}
              ${gNodes.map(gid => `<button type="button" onclick="DTCore.openGrammarQuickDrawer('${C().escapeAttr(gid)}')" class="btn-press px-2 py-0.5 rounded-lg text-[10.5px] font-mono font-semibold" style="background:var(--elevated);color:var(--info);border:1px solid rgba(111,198,255,0.25);">${C().escapeHtml(gid)}</button>`).join('')}
            </div>
          ` : ''}
          ${(st.activeSentenceGloss && st.activeSentenceGloss.sIdx === sIdx) ? `
            <div class="p-2.5 rounded-xl text-xs flex items-center justify-between gap-2" style="background:var(--elevated);border:1px solid var(--border);">
              <div class="space-y-0.5 min-w-0">
                <div class="font-en font-semibold" style="color:var(--fg);">${C().escapeHtml(st.activeSentenceGloss.t)} ${st.activeSentenceGloss.l ? `<span class="text-[11px] font-normal" style="color:var(--muted);">(${C().escapeHtml(st.activeSentenceGloss.l)})</span>` : ''}</div>
                <div class="font-zh" style="color:var(--fg-soft);">${C().escapeHtml(st.activeSentenceGloss.zh || '')}</div>
              </div>
              <button type="button" onclick="DTReading.lookupWord('${C().escapeAttr(st.activeSentenceGloss.t)}', '${C().escapeAttr(fullSent)}')" class="btn-press shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium" style="background:var(--card);color:var(--accent-hover);">查詳解</button>
            </div>
          ` : ''}
        </div>
      `;
    };

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="v5-card p-5 sm:p-6 space-y-5 lg:col-span-7">
          <div class="flex items-center justify-between gap-2.5 min-h-[46px]">
            <div class="min-w-0">
              <div class="text-[13px] font-medium truncate" style="color: var(--muted);">第 3 階段 · ${isScaffoldView ? '漸進鷹架精讀' : '長難句精讀'}</div>
              <div class="text-[12px] sm:text-sm mt-0.5 truncate" style="color: var(--fg-soft);">${isFullView ? '逐句意群切分＋自動褪去熟練註解' : (effMode === 'structure' ? '純英文＋意群與主幹底色（卡住才點中文）' : '專注拆解長難句結構與高頻語塊套用')}</div>
            </div>
            <div class="shrink-0 flex items-center" style="flex-shrink: 0;">
              ${hasCompact ? `
                <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                  ${[{ id: 'full', lbl: '全解' }, { id: 'structure', lbl: '結構' }, { id: 'highlight', lbl: '亮點' }].map(m => `<button type="button" onclick="DTReading.setScaffoldMode('${m.id}')" class="btn-press h-8 px-3 rounded-full text-xs font-semibold whitespace-nowrap" style="${effMode === m.id ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">${m.lbl}</button>`).join('')}
                </div>
              ` : `<span class="text-[11px] px-2.5 py-1 rounded-full whitespace-nowrap" style="background:var(--elevated);color:var(--muted);">舊版文章 · 僅亮點模式</span>`}
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-white/[0.06] min-h-[50px]" style="background:var(--elevated);">
            ${isScaffoldView ? `
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="DTReading.toggleSystemReader()" class="btn-press h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5" style="background:${st.ttsReaderActive ? 'var(--accent)' : 'var(--accent-soft)'};color:${st.ttsReaderActive ? 'var(--accent-fg)' : 'var(--accent-hover)'};">
                  <span>${st.ttsReaderActive ? '⏹ 停止朗讀' : '🔊 聽整篇斷句節奏'}</span>
                </button>
                ${st.ttsReaderActive ? `<button type="button" onclick="DTReading.toggleSystemReaderPause()" class="btn-press h-8 px-2.5 rounded-lg text-xs font-medium" style="background:var(--card);color:var(--fg-soft);">${st.ttsReaderPaused ? '▶ 繼續' : '⏸ 暫停'}</button>` : ''}
                <button type="button" onclick="DTReading.setSystemReaderRate(${st.ttsReaderRate === 1.0 ? 0.85 : 1.0})" class="btn-press h-8 px-2.5 rounded-lg text-xs font-mono" style="background:var(--card);color:var(--muted);">${st.ttsReaderRate}x</button>
              </div>
              ${isFullView ? `<button type="button" onclick="DTReading.toggleBlurZh()" class="btn-press h-8 px-2.5 rounded-lg text-xs font-medium" style="background:var(--card);color:${st.stage1ZhBlurred ? 'var(--muted)' : 'var(--accent-hover)'};">${st.stage1ZhBlurred ? '🙈 遮住中文' : '👁️ 中文已開'}</button>` : ''}
            ` : `
              <div class="flex flex-wrap items-center gap-1.5">
                <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                  <button onclick="DTReading.setPureReading(true)" class="btn-press h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap" style="${st.pureReadingMode ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">純淨閱讀</button>
                  <button onclick="DTReading.setPureReading(false)" class="btn-press h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap" style="${!st.pureReadingMode ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">精讀標註</button>
                </div>
                ${!st.pureReadingMode ? `
                  <button onclick="DTReading.toggleCollocations()" class="btn-press h-8 px-2.5 rounded-full text-xs font-medium whitespace-nowrap" style="${st.highlightCollocations ? 'background:var(--chunk-soft);color:var(--chunk-fg);' : 'background:rgba(255,255,255,0.05);color:var(--muted);'}">高頻語塊</button>
                  <button onclick="DTReading.toggleXrayMode()" class="btn-press h-8 px-2.5 rounded-full text-xs font-medium whitespace-nowrap" style="${st.xrayModeOn ? 'background:var(--accent-soft);color:var(--accent);' : 'background:rgba(255,255,255,0.05);color:var(--muted);'}">🔍 句型標記</button>
                ` : ''}
              </div>
            `}
          </div>
          ${isScaffoldView ? ctx.renderPreReadMapCard() : ''}
          <div class="space-y-4">
            ${isScaffoldView ? article.sentences.map((s, sIdx) => renderScaffoldSentenceStage3(s, sIdx)).join('') : article.paragraphs.map(p => renderClickableParagraph(p)).join('')}
          </div>
          ${glossary.length ? `
            <div class="pt-4 border-t v5-divider space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-bold" style="color: var(--accent-hover);">💎 本篇核心高階詞彙（${glossary.length} 個）</span>
                <span class="text-[11px]" style="color: var(--muted);">書面精準度 × 口語平替對照</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${glossary.map((v, gIdx) => `<div id="rd-glossary-card-${gIdx}" class="rounded-xl transition-all" style="${st.activeGlossaryIdx === gIdx ? 'outline:1.5px solid var(--accent);' : ''}">${C().renderVocabCard ? C().renderVocabCard(v, { compact: true }) : `<div class="p-2.5 rounded-xl text-xs" style="background:var(--elevated);">${C().escapeHtml(v.word)} — ${C().escapeHtml(v.zh_def || '')}</div>`}</div>`).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <div id="rd-xray-inspector" class="space-y-4 lg:col-span-5 lg:sticky lg:top-20">
          ${xrays.length ? `
            <div class="v5-card p-4 sm:p-5 space-y-3.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold" style="color: var(--accent);">🔍 長難句拆解</span>
                <div class="flex items-center gap-1">
                  ${xrays.map((_, idx) => `<button onclick="DTReading.selectXray(${idx})" class="btn-press px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums" style="${(activeXray && activeXray.idx === idx) ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--elevated);color:var(--muted);'}">#${idx + 1}</button>`).join('')}
                </div>
              </div>
              ${activeXray ? renderXrayDissectionCard(activeXray) : ''}
            </div>
          ` : `<div class="v5-card p-4 text-[0.84375rem] space-y-1.5" style="color:var(--muted);"><div class="font-semibold" style="color:var(--fg);">💡 精讀小技巧</div><p>點擊右側長難句卡片或搭配詞，即可深入拆解與套用。</p></div>`}

          ${colls.length ? `
            <div class="v5-card p-4 sm:p-5 space-y-2.5 text-[0.84375rem]">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-semibold" style="color: var(--warning);">✨ 核心搭配詞</span>
                <span class="text-[11px]" style="color:var(--muted);">點擊單詞可查義與收藏</span>
              </div>
              <div class="flex flex-wrap gap-1.5">${colls.map(c => `<button onclick="DTReading.lookupWord('${C().escapeAttr(c)}', '${C().escapeAttr(article.title)}')" class="btn-press px-2.5 py-1.5 rounded-lg font-en font-medium" style="background:var(--elevated);color:var(--fg);">+ ${C().escapeHtml(c)}</button>`).join('')}</div>
            </div>
          ` : ''}

          ${Array.isArray(article.recall_drills) && article.recall_drills.length ? `
            <div class="v5-elevated p-4 space-y-3 border border-white/[0.08]">
              <div>
                <div class="text-xs font-bold" style="color:var(--accent-hover);">🧠 主動回想（看中譯回想關鍵語塊）</div>
                <div class="text-[11px]" style="color:var(--muted);">不看原文，依提示回想句子的核心搭配與文法骨架（寬鬆比對大小寫與縮寫）</div>
              </div>
              <div class="space-y-3">
                ${article.recall_drills.map((rc, ri) => {
                  const res = st.recallResults[ri] || null;
                  return `
                    <div class="p-3 rounded-xl space-y-2 text-xs" style="background:var(--card);">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-semibold" style="color:var(--fg);">Q${ri + 1} · ${C().escapeHtml(rc.prompt_zh || '')}</span>
                        ${rc.grammar_id ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(rc.grammar_id)}</span>` : ''}
                      </div>
                      ${rc.scaffold_en ? `<div class="font-en text-[11.5px]" style="color:var(--muted);">骨架提示：${C().escapeHtml(rc.scaffold_en)}</div>` : `<div class="text-[11px]" style="color:var(--warning);">🔥 進階無提示挑戰</div>`}
                      <div class="flex gap-2">
                        <input id="rd-recall-inp-${ri}" type="text" value="${C().escapeAttr(st.recallInputs[ri] || '')}" oninput="DTReading.setRecallInput(${ri}, this.value)" onkeydown="if(event.key==='Enter') DTReading.submitRecall(${ri})" placeholder="輸入你的英文句子..." class="flex-1 rounded-lg px-3 py-2 font-en text-xs outline-none" style="background:var(--elevated);color:var(--fg);" />
                        <button type="button" onclick="DTReading.submitRecall(${ri})" class="btn-press px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0" style="background:var(--accent);color:var(--accent-fg);">核對</button>
                      </div>
                      ${res ? `
                        <div class="p-2.5 rounded-lg space-y-1.5" style="background:var(--elevated);">
                          <div class="font-semibold" style="color:${res.allHit ? 'var(--ok)' : 'var(--warning)'};">${res.allHit ? '🎉 關鍵語塊全數命中！' : `命中 ${res.hits.length} / ${(rc.key_chunks || []).length} 個關鍵語塊`}</div>
                          <div class="flex flex-wrap gap-1.5">${(rc.key_chunks || []).map(kc => { const hit = res.hits.includes(kc); return `<span class="px-2 py-0.5 rounded-full font-en text-[11px]" style="background:${hit ? 'rgba(52,211,153,0.16)' : 'rgba(248,113,113,0.16)'};color:${hit ? 'var(--ok)' : 'var(--danger)'};">${hit ? '✓' : '✗'} ${C().escapeHtml(kc)}</span>`; }).join('')}</div>
                          <div class="font-en text-[11.5px]" style="color:var(--fg-soft);">原句：${C().escapeHtml(rc.answer_en || '')}</div>
                          ${!res.allHit ? `<div class="flex flex-wrap gap-1.5 pt-1"><button type="button" onclick="DTReading.saveRecallMiss(${ri}, 'srs')" class="px-2 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">+ 漏塊加入間隔複習</button><button type="button" onclick="DTReading.saveRecallMiss(${ri}, 'error')" class="px-2 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--card);color:var(--warning);">+ 寫入錯誤日誌</button></div>` : ''}
                        </div>
                      ` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}

          ${C().renderCoachPicksBox ? C().renderCoachPicksBox(article.curated_picks, { boxId: 'reading_' + (article.id || 'cur'), sourceLabel: '精讀' }) : ''}
          <div class="v5-elevated p-4 space-y-3 border border-white/[0.08]">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="text-xs font-bold" style="color:var(--accent-hover);">${isA2Plus ? '✏️ 1 句仿寫挑戰（10–15 字短句）' : '10 分鐘 IELTS 微寫作（80–120 字實戰段）'}${(() => { const m = C().getActiveGrammarMission?.(); return m ? ` · 🎯 指定套用 [${C().escapeHtml(m.nodeId)}]` : ''; })()}</div>
                <div class="text-[11px]" style="color:var(--muted);">${isA2Plus ? '挑本篇 1 個亮點詞或句型，寫出 1 句自己的生活造句' : '延伸本篇主題寫一段論證（Topic + Reason + Example），由 AI 依 TR/CC/LR/GRA 批改'}</div>
              </div>
              <button onclick="DTReading.toggleMicroWrite()" class="btn-press h-8 px-3 rounded-lg text-xs font-semibold" style="${st.microWriteOpen ? 'background:var(--card);color:var(--muted);' : 'background:var(--accent-soft);color:var(--accent-hover);'}">${st.microWriteOpen ? '收合寫作區' : (isA2Plus ? '展開 1 句仿寫' : '展開微寫作')}</button>
            </div>
            ${st.microWriteOpen ? (() => {
              const wc = String(st.microWriteText || '').trim().split(/\s+/).filter(Boolean).length;
              const targetMin = isA2Plus ? 8 : 75;
              const targetMax = isA2Plus ? 22 : 140;
              return `
                <div class="space-y-2.5 pt-2 border-t v5-divider">
                  <div class="p-2.5 rounded-xl text-xs font-en" style="background:var(--card);color:var(--fg-soft);">${isA2Plus ? `Prompt: Pick 1 useful word/phrase from "<strong>${C().escapeHtml(article.title)}</strong>" and write 1 natural sentence (10–15 words).` : `Prompt: In relation to "<strong>${C().escapeHtml(article.title)}</strong>", discuss one major challenge and explain how individuals or organizations can respond effectively. (80–120 words)`}</div>
                  <textarea rows="${isA2Plus ? '2' : '5'}" oninput="DTReading.setMicroWriteText(this.value)" placeholder="${isA2Plus ? 'Write 1 short sentence (10–15 words)...' : 'Write your 80–120 word IELTS body paragraph here...'}" class="w-full rounded-xl p-3 text-sm font-reading outline-none border border-white/[0.08]" style="background:var(--card);color:var(--fg);">${C().escapeHtml(st.microWriteText)}</textarea>
                  <div class="flex items-center justify-between gap-2 text-xs">
                    <span class="tabular-nums font-mono" style="color:${wc >= targetMin && wc <= targetMax ? 'var(--success)' : 'var(--muted)'};">目前字數：${wc} words</span>
                    <button onclick="DTReading.submitMicroWrite()" ${st.microWriteLoading ? 'disabled' : ''} class="btn-press h-9 px-4 rounded-xl text-xs font-semibold disabled:opacity-50" style="background:var(--accent);color:var(--accent-fg);">${st.microWriteLoading ? '批改中...' : (isA2Plus ? '送出短句檢查' : '送出 IELTS 批改')}</button>
                  </div>
                  ${st.microWriteFeedback ? `
                    <div class="p-3.5 rounded-xl space-y-2 text-xs border border-white/[0.06]" style="background:var(--card);">
                      ${!isA2Plus ? `<div class="flex flex-wrap items-center justify-between gap-2"><span class="font-bold" style="color:var(--success);">預估參考分數（微段落僅供參考）：Band ${C().escapeHtml(String(st.microWriteFeedback.band || '-'))}</span><span class="font-mono text-[11px]" style="color:var(--muted);">TR ${C().escapeHtml(String(st.microWriteFeedback.tr || '-'))} · CC ${C().escapeHtml(String(st.microWriteFeedback.cc || '-'))} · LR ${C().escapeHtml(String(st.microWriteFeedback.lr || '-'))} · GRA ${C().escapeHtml(String(st.microWriteFeedback.gra || '-'))}</span></div>` : `<div class="font-bold" style="color:var(--success);">✓ 短句檢查回饋</div>`}
                      <div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(st.microWriteFeedback.comment_zh || '')}</div>
                      ${st.microWriteFeedback.upgraded_sentence ? `<div class="p-2.5 rounded-lg space-y-1" style="background:var(--elevated);"><div class="text-[11px] font-semibold" style="color:var(--accent-hover);">${isA2Plus ? '更道地說法示範：' : '高分改寫示範：'}</div><div class="font-en" style="color:var(--fg);">${C().escapeHtml(st.microWriteFeedback.upgraded_sentence)}</div></div>` : ''}
                    </div>
                  ` : ''}
                </div>
              `;
            })() : ''}
          </div>

          <div class="space-y-2">
            ${colls.length ? (() => {
              const linked = ctx.findLinkedDramaRecord();
              return linked
                ? `<button onclick="DTReading.sendCollocationsToDrama()" class="btn-press w-full py-3 rounded-2xl text-xs font-semibold" style="background: var(--success-bg); color: var(--success);">🎬 已生成延伸微短劇 · 開啟演戲</button>`
                : `<button onclick="DTReading.sendCollocationsToDrama()" ${ctx.getCollsToDramaBusy() ? 'disabled' : ''} class="btn-press w-full py-3 rounded-2xl text-xs font-semibold disabled:opacity-50" style="background: var(--elevated); color: var(--accent-hover); border: 1px solid var(--border);">${ctx.getCollsToDramaBusy() ? '🎬 延伸微短劇生成中...' : '🎬 下一步：用本篇搭配詞生成微短劇'}</button>`;
            })() : ''}
            <button type="button" onclick="DTReading.sendToSpeakingMission()" class="btn-press w-full py-2.5 rounded-2xl text-xs font-semibold" style="background: var(--accent-soft); color: var(--accent-hover); border: 1px solid rgba(167,139,250,0.35);">🗣️ 轉成口說實戰（帶入背景與 3+2 語塊）</button>
            <button onclick="DTReading.backToLanding()" class="btn-press w-full py-3.5 rounded-2xl text-sm font-semibold" style="background: var(--accent); color: var(--accent-fg);">← 完成精讀・返回生成新文章</button>
          </div>
        </div>
      </div>
    `;
  }

  return { renderStage3, renderXrayDissectionCard };
};
