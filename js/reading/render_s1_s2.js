/* ============================================================================
   DTReading Sub-module: renderS1S2 — Landing, Pre-Read Map, Stage 1 & Stage 2 UI
   ============================================================================ */
window.__DTReadingModules = window.__DTReadingModules || {};
window.__DTReadingModules.renderS1S2 = (ctx) => {
  const C = () => window.DTCore;

  function splitIntoSenseChunks(text) {
    const raw = String(text || '').trim();
    if (!raw) return [];
    const clauses = raw.split(/(?<=[,;:.!?])\s+/).filter(Boolean);
    const out = [];
    clauses.forEach(cl => {
      const words = cl.split(/\s+/).filter(Boolean);
      if (words.length <= 6) out.push(cl);
      else {
        for (let i = 0; i < words.length; i += 5) out.push(words.slice(i, i + 5).join(' '));
      }
    });
    return out;
  }

  function renderPreReadMapCard() {
    const article = ctx.getArticle();
    const sum = String(article?.summary_zh || '').trim();
    const blockers = Array.isArray(article?.key_blockers) ? article.key_blockers : [];
    if (!sum && !blockers.length) return '';
    return `
      <details class="rounded-2xl p-3.5 border border-white/[0.08]" style="background:var(--elevated);">
        <summary class="cursor-pointer select-none list-none flex items-center justify-between gap-2 text-xs font-semibold" style="color:var(--accent-hover);">
          <span>🗺️ 讀前通關地圖（2 句梗概 · ${blockers.length} 個關鍵字）</span>
          <span class="text-[11px] font-normal" style="color:var(--muted);">點擊展開 ▾</span>
        </summary>
        <div class="mt-3 space-y-2.5 text-xs">
          ${sum ? `<div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(sum)}</div>` : ''}
          ${blockers.length ? `
            <div class="flex flex-wrap gap-1.5 pt-1">
              ${blockers.map(b => `
                <button type="button" onclick="DTReading.lookupWord('${C().escapeAttr(b.t || b.term || '')}', '${C().escapeAttr(sum)}')"
                  class="btn-press px-2.5 py-1 rounded-full text-[11.5px] inline-flex items-center gap-1"
                  style="background:var(--card);color:var(--fg);border:1px solid var(--border);">
                  <span class="font-en font-semibold">${C().escapeHtml(b.t || b.term || '')}</span>
                  ${b.pos ? `<span class="text-[10px]" style="color:var(--muted);">${C().escapeHtml(b.pos)}</span>` : ''}
                  <span class="font-zh" style="color:var(--fg-soft);">· ${C().escapeHtml(b.zh || '')}</span>
                </button>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </details>
    `;
  }

  function renderLanding() {
    const st = ctx.getRenderState();
    const recentList = C().getRecentHistory('reading');
    const recentHtml = recentList.length ? `
      <div id="read-history-section" class="v5-card p-4 sm:p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-1 text-[13px]">
          <span class="font-semibold inline-flex items-center gap-1.5" style="color:var(--fg-soft);">
            ${C().icon('history', 'w-4 h-4')}
            <span>精讀歷史紀錄（共 ${recentList.length} 篇）</span>
          </span>
          <span style="color:var(--muted);">點擊立即重讀</span>
        </div>
        <div class="grid grid-cols-1 gap-2 text-[13px]">
          ${recentList.map(rec => `
            <div class="rounded-xl bg-white/[0.04] hover:bg-white/[0.07] transition px-3 py-2 flex items-center justify-between gap-2 ${rec.pinned ? 'ring-1 ring-amber-400/35' : ''}">
              <button onclick="DTReading.loadRecent('${C().escapeAttr(rec.id)}')" class="flex-1 min-w-0 text-left space-y-0.5 py-1 hover:opacity-95">
                <div class="flex items-center gap-1.5 text-[12px]" style="color:var(--muted);">
                  <span>${C().escapeHtml(rec.track === 'DAILY' ? '專欄' : rec.track)} · ${C().escapeHtml(rec.level)}</span>
                  <span class="tabular-nums">${C().escapeHtml(rec.savedAt)}</span>
                  ${rec._examLong ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">📖 長篇閱讀</span>` : ''}
                  ${rec._isCustom ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--warning-bg);color:var(--warning);">✨ 自訂主題</span>` : ''}
                </div>
                <div class="font-semibold truncate" style="color:var(--fg);">${C().escapeHtml(rec.title)}</div>
              </button>
              <div class="flex items-center gap-0.5 shrink-0">
                <button onclick="DTReading.togglePinRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-10 grid place-items-center rounded-xl"
                  style="color:${rec.pinned ? 'var(--warning)' : 'var(--muted)'};" title="${rec.pinned ? '取消置頂' : '置頂保留'}" aria-label="${rec.pinned ? '取消置頂' : '置頂保留'}">
                  ${rec.pinned ? C().icon('starFilled', 'w-4 h-4') : C().icon('star', 'w-4 h-4')}
                </button>
                <button onclick="DTReading.deleteRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-10 grid place-items-center rounded-xl"
                  style="color:var(--muted);" title="刪除此紀錄" aria-label="刪除此紀錄">${C().icon('trash', 'w-4 h-4')}</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';

    return `
      <div class="${recentList.length ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start' : 'max-w-3xl mx-auto'}">
        <div class="v5-card p-5 sm:p-6 space-y-5 ${recentList.length ? 'lg:col-span-7' : ''}">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="text-[13px] font-medium" style="color: var(--muted);">三階段精讀</div>
              <h2 class="text-xl font-bold mt-0.5 text-balance">盲讀計速 → 檢核理解 → 長難句拆解</h2>
            </div>
            <div class="inline-flex rounded-full bg-white/[0.05] p-1 self-start sm:self-auto shrink-0">
              <button onclick="DTReading.setEntryMode('ai')" class="btn-press h-10 px-4 rounded-full text-sm font-medium whitespace-nowrap"
                style="${st.entryMode === 'ai' ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">AI 生成短文</button>
              <button onclick="DTReading.setEntryMode('custom')" class="btn-press h-10 px-4 rounded-full text-sm font-medium whitespace-nowrap"
                style="${st.entryMode === 'custom' ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">貼上外媒文章</button>
            </div>
          </div>

          ${st.entryMode === 'ai' ? `
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[13px]">
              ${[
                { id: 'IELTS', title: 'IELTS 思辨', sub: '學術評論 · 含 TFNG 陷阱' },
                { id: 'TOEIC', title: 'TOEIC 職場', sub: '商務公告 · 郵件推論' },
                { id: 'DAILY', title: '日常專欄／外媒', sub: '生活文化 · 讀轉說驗收' }
              ].map(tr => `
                <button type="button" onclick="DTReading.setAITrack('${tr.id}')" class="btn-press p-3.5 rounded-xl text-left space-y-1 transition"
                  style="${st.aiTrack === tr.id ? 'background:var(--accent-soft);color:var(--fg);box-shadow:inset 0 0 0 1px rgba(167,139,250,0.4);' : 'background:rgba(255,255,255,0.04);color:var(--muted);'}">
                  <div class="font-bold text-sm" style="color:${st.aiTrack === tr.id ? 'var(--accent-hover)' : 'var(--fg)'};">${tr.title}</div>
                  <div>${tr.sub}</div>
                </button>
              `).join('')}
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <div class="flex items-center gap-1.5">
                <span style="color:var(--muted);">難度分級</span>
                <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                  ${[{ id: 'A2+', lbl: 'A2+ 暖身' }, { id: 'B1', lbl: 'B1 進階' }, { id: 'B2', lbl: 'B2 職場' }, { id: 'C1', lbl: 'C1 學術' }].map(lv => `
                    <button type="button" onclick="DTReading.setAILevel('${lv.id}')" class="btn-press h-8 px-3 rounded-full text-xs font-semibold"
                      style="${st.aiLevel === lv.id ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">${lv.lbl}</button>
                  `).join('')}
                </div>
              </div>
              <button type="button" onclick="DTReading.setTopicPref('${st.topicPref === 'news' ? 'auto' : 'news'}')"
                class="btn-press px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${!C().getApiKey() ? 'opacity-50 pointer-events-none' : ''}"
                style="${st.topicPref === 'news' ? 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);' : 'background:var(--elevated);color:var(--muted);border:1px solid var(--border);'}">
                <span>📰 結合近期真實新聞（連網搜尋）</span>
                ${st.topicPref === 'news' ? '<span>✓</span>' : ''}
              </button>
            </div>
            ${C().renderDiversityControls ? C().renderDiversityControls('reading') : ''}
            ${!C().getApiKey() ? `
              <div class="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]" style="background:var(--warning-bg);color:var(--warning);">
                <span>尚未設定 Gemini API Key：AI 客製短文需連線才能生成，請先至設定填入。</span>
                <button onclick="DTApp.openDrawer()" class="btn-press h-8 px-3 rounded-lg font-semibold whitespace-nowrap inline-flex items-center gap-1.5" style="background:var(--card);color:var(--fg);">
                  ${C().icon('key', 'w-3.5 h-3.5')}<span>前往設定</span>
                </button>
              </div>
            ` : ''}
            ${st.genError ? C().renderApiErrorBanner(st.genError, {
              onRetry: 'DTReading.generateAIArticle()',
              onHistory: recentList.length ? 'DTReading.scrollToHistory()' : ''
            }) : ''}
            <div class="space-y-3.5">
              ${C().getApiKey() ? (st.isGenerating ? `
                <div class="rounded-2xl p-4 space-y-3 border border-white/[0.08]" style="background:var(--elevated);">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-2 h-2 rounded-full animate-pulse shrink-0" style="background:var(--accent);"></span>
                      <span id="read-gen-wait-text" class="text-sm font-medium truncate" style="color:var(--fg);">${C().escapeHtml(C().getWaitingStageText(st.genElapsedSec, 'reading'))}</span>
                    </div>
                    <span id="read-gen-elapsed" class="text-xs font-mono tabular-nums shrink-0" style="color:var(--muted);">${st.genElapsedSec}s</span>
                  </div>
                  <div class="flex items-center justify-end">
                    <button id="btn-cancel-gen-reading" onclick="DTReading.cancelGeneration()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]" style="color: var(--fg-soft);">
                      ${C().icon('close', 'w-3.5 h-3.5')}<span>取消生成</span>
                    </button>
                  </div>
                </div>
              ` : `
                <button id="btn-gen-reading" onclick="DTReading.generateAIArticle()" class="btn-press w-full h-12 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2" style="background: var(--accent); color: var(--accent-fg);">
                  ${C().icon('sparkles', 'w-4 h-4')}<span>生成今日精讀短文（${st.aiLevel === 'A2+' ? '120–180 字' : '250–380 字'}）</span>
                </button>
              `) : `
                <button onclick="DTApp.openDrawer()" class="btn-press w-full h-12 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2" style="background: rgba(255,255,255,0.08); color: var(--fg);">
                  ${C().icon('key', 'w-4 h-4')}<span>設定 Gemini API Key 後解鎖 AI 生成</span>
                </button>
              `}
            </div>
          ` : `
            <div class="space-y-3.5">
              <textarea id="custom-article-input" rows="5" placeholder="貼上你想讀的英文新聞、Newsletter 或工作郵件段落..." class="w-full rounded-xl bg-white/[0.05] border-0 p-3.5 font-en text-sm outline-none focus:bg-white/[0.07] focus:ring-2 focus:ring-violet-400/50" style="color: var(--fg);"></textarea>
              <div class="flex items-center justify-between text-[13px]">
                <span style="color: var(--muted);">文章處理方式：</span>
                <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                  <button onclick="DTReading.setCustomSimplify(false)" class="btn-press h-9 px-3.5 rounded-full text-sm font-medium" style="${!st.customSimplify ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">保留原文</button>
                  <button onclick="DTReading.setCustomSimplify(true)" class="btn-press h-9 px-3.5 rounded-full text-sm font-medium" style="${st.customSimplify ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">AI 簡化為 B2</button>
                </div>
              </div>
              <button id="btn-proc-custom" onclick="DTReading.processCustomArticle()" class="btn-press w-full h-12 rounded-xl text-sm font-semibold" style="background: var(--accent); color: var(--accent-fg);">
                進入日常精讀閉環（含讀轉說）
              </button>
            </div>
          `}
        </div>
        ${recentList.length ? `<div class="lg:col-span-5">${recentHtml}</div>` : ''}
      </div>
    `;
  }

  function renderStage1() {
    const st = ctx.getRenderState();
    const { article } = st;
    const hasCompact = Array.isArray(article?.sentences) && article.sentences.length > 0;
    const isFullScaffold = hasCompact && st.scaffoldMode === 'full';
    const showPreReadMap = hasCompact && (isFullScaffold || article?.level === 'A2+');
    const hideWpm = isFullScaffold && (window.DTConfig?.get('SCAFFOLD_PROFILES.full.hideWpmPressure', true) !== false);

    const tokenizeInteractive = (text, ctxText) => String(text || '').split(/(\s+)/).map(tok => {
      if (/^\s+$/.test(tok)) return tok;
      const clean = tok.replace(/^[^a-zA-Z]+|[^a-zA-Z'-]+$/g, '');
      if (clean.length < 2) return C().escapeHtml(tok);
      return `<span onclick="DTReading.lookupWord('${C().escapeAttr(clean)}', '${C().escapeAttr(ctxText)}')" class="cursor-pointer inline-block px-0.5 py-0.5 rounded transition-colors hover:underline decoration-dotted underline-offset-4">${C().escapeHtml(tok)}</span>`;
    }).join('');

    const renderScaffoldSentenceStage1 = (s, sIdx) => {
      const chunks = Array.isArray(s.chunks) ? s.chunks : splitIntoSenseChunks(s.en || '');
      const coreSet = new Set(Array.isArray(s.core_idx) ? s.core_idx : []);
      const isAligned = s._chunkAligned !== false;
      const enHtml = isAligned
        ? chunks.map((ch, cIdx) => {
            const inner = coreSet.has(cIdx)
              ? `<span class="px-1 rounded font-semibold" style="background:rgba(160,143,255,0.16);color:var(--fg);">${tokenizeInteractive(ch, chunks.join(' '))}</span>`
              : `<span>${tokenizeInteractive(ch, chunks.join(' '))}</span>`;
            return inner + (cIdx < chunks.length - 1 ? `<span class="px-1 select-none" style="color:var(--muted);opacity:0.45;">/</span>` : '');
          }).join('')
        : `<span>${tokenizeInteractive(chunks.join(' '), chunks.join(' '))}</span>`;
      const showLitMode = st.shownNatZhIdx.has(sIdx) && isAligned && s.lit_zh;
      const zhDisplay = showLitMode ? s.lit_zh : ctx.getSafeSentenceZh(s);
      const isBlurred = st.stage1ZhBlurred && !st.peekedSentenceIdx.has(sIdx);
      return `
        <div class="space-y-1.5 pb-3 border-b border-white/[0.05] last:border-0 last:pb-0">
          <p class="font-reading text-[17.5px] md:text-[18.5px] leading-[1.78]" style="color:var(--fg-soft);">${enHtml}</p>
          ${zhDisplay ? `
            <div class="flex items-start justify-between gap-2">
              <div onclick="DTReading.peekSentenceZh(${sIdx})" class="flex-1 min-w-0 font-zh text-[12.5px] leading-relaxed cursor-pointer select-none transition-all rounded px-1.5 py-0.5"
                style="color:var(--muted);opacity:0.85;${isBlurred ? 'filter:blur(5px);' : ''}" title="${isBlurred ? '點擊暫時偷看中文' : ''}">
                ${C().escapeHtml(zhDisplay)}
              </div>
              ${isAligned && s.lit_zh ? `
                <button type="button" onclick="DTReading.toggleNatZh(${sIdx})" class="btn-press shrink-0 px-2 py-0.5 rounded-md text-[10.5px] font-medium"
                  style="background:${showLitMode ? 'var(--accent-soft)' : 'rgba(255,255,255,0.06)'};color:${showLitMode ? 'var(--accent-hover)' : 'var(--muted)'};">
                  ${showLitMode ? '回自然中譯' : '逐塊直譯'}
                </button>
              ` : ''}
            </div>
          ` : ''}
        </div>
      `;
    };

    let globalChunkOffset = 0;
    const renderPacerPara = (p) => {
      const chunks = splitIntoSenseChunks(p.text);
      const html = chunks.map((ch, i) => {
        const idx = globalChunkOffset + i;
        const isCur = idx === st.pacerIdx;
        const isPast = idx < st.pacerIdx;
        return `<span class="inline px-1 py-0.5 rounded transition-opacity duration-200" style="${isCur ? 'background:var(--accent-soft);color:var(--fg);font-weight:600;' : (isPast ? 'opacity:0.35;color:var(--muted);' : 'color:var(--fg-soft);')}">${C().escapeHtml(ch)}</span> <span style="color:var(--muted);opacity:0.45;">/</span> `;
      }).join('');
      globalChunkOffset += chunks.length;
      return html;
    };

    return `
      <div class="v5-card p-5 sm:p-7 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-[13px]" style="color: var(--muted);">${isFullScaffold ? '全解輔助閱讀（點中文可偷看）' : (st.chunkPacerMode ? '意群配速器（讀過的意群淡出，防回視）' : '沉浸閱讀（點擊任意生字可即查）')}</span>
            ${!hideWpm ? `<span id="read-timer-clock" class="text-xs font-mono tabular-nums px-2 py-0.5 rounded-md bg-white/[0.05]" style="color: var(--accent-hover);">${ctx.formatSec(st.elapsedSec)}</span>` : ''}
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            ${isFullScaffold ? `
              <button onclick="DTReading.toggleBlurZh()" class="btn-press h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]" style="color: ${st.stage1ZhBlurred ? 'var(--fg-soft)' : 'var(--accent-hover)'};">
                <span>${st.stage1ZhBlurred ? '🙈 遮住中文' : '👁️ 顯示中文'}</span>
              </button>
            ` : `
              <button onclick="DTReading.toggleChunkPacer()" class="btn-press h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                style="${st.chunkPacerMode ? 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);' : 'background:rgba(255,255,255,0.06);color:var(--fg-soft);'}">
                <span>${st.chunkPacerMode ? '關閉配速器' : '意群配速器'}</span>
              </button>
              ${st.chunkPacerMode ? `
                <select onchange="DTReading.setPacerWpm(Number(this.value))" class="dt-field h-8 px-2 text-xs rounded-lg outline-none">
                  ${[150, 180, 210, 240].map(w => `<option value="${w}" ${st.pacerWpm === w ? 'selected' : ''}>${w} WPM</option>`).join('')}
                </select>
                <button onclick="DTReading.stepPacer(0)" class="btn-press h-8 px-2.5 rounded-lg text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">${st.pacerRunning ? '暫停' : '啟動'}</button>
              ` : ''}
              <button onclick="DTReading.toggleStage1Zh()" class="btn-press h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]" style="color: ${st.showStage1Zh ? 'var(--accent-hover)' : 'var(--fg-soft)'};">
                ${st.showStage1Zh ? C().icon('eyeOff', 'w-3.5 h-3.5') : C().icon('eye', 'w-3.5 h-3.5')}
                <span>${st.stage1ZhLoading ? '載入翻譯中...' : (st.showStage1Zh ? '隱藏中文對照' : '顯示中文對照')}</span>
              </button>
            `}
          </div>
        </div>

        ${showPreReadMap ? `<div class="max-w-[68ch] mx-auto">${renderPreReadMapCard()}</div>` : ''}
        <div class="max-w-[68ch] mx-auto flex flex-wrap items-center gap-2">
          <h2 class="font-reading text-xl md:text-2xl font-bold leading-snug text-balance" style="color: var(--fg);">${C().escapeHtml(article.title)}</h2>
          ${C().renderFallbackBadge?.(article) || ''}
        </div>
        ${article.sources?.length ? `
          <div class="flex flex-wrap items-center gap-1.5 text-[12px] max-w-[68ch] mx-auto" style="color:var(--muted);">
            <span>取材新聞：</span>
            ${article.sources.map(src => `<a href="${C().escapeAttr(src.uri)}" target="_blank" rel="noopener noreferrer" class="underline hover:opacity-80" style="color:var(--accent);">${C().escapeHtml(src.title)}</a>`).join(' · ')}
          </div>
        ` : ''}
        <div class="max-w-[68ch] mx-auto space-y-5">
          ${isFullScaffold ? `<div class="space-y-3.5">${article.sentences.map((s, sIdx) => renderScaffoldSentenceStage1(s, sIdx)).join('')}</div>`
            : article.paragraphs.map(p => `
              <div class="space-y-2">
                <p class="font-reading text-[18px] md:text-[19px] leading-[1.78]" style="color: var(--fg-soft);">${st.chunkPacerMode ? renderPacerPara(p) : tokenizeInteractive(p.text, p.text.slice(0, 220))}</p>
                ${(st.showStage1Zh || st.paraZhHelp.has(p.p_id)) && p.zh ? `
                  <p class="font-serif-zh text-[13.5px] leading-relaxed pl-3 border-l-2" style="border-color:var(--accent-soft);color:var(--muted);">${C().escapeHtml(p.zh)}</p>
                ` : (p.zh ? `<button onclick="DTReading.revealParaZh('${C().escapeAttr(p.p_id)}')" class="text-[11px] opacity-70 hover:opacity-100 underline" style="color:var(--muted);">這段卡住？點此求救中文${st.zhHelpCount > 0 ? `（已求救 ${st.zhHelpCount} 次）` : ''}</button>` : '')}
              </div>
            `).join('')}
        </div>
        <button onclick="DTReading.finishBlindRead()" class="btn-press w-full h-12 rounded-xl text-sm font-semibold" style="background: var(--accent); color: var(--accent-fg);">
          我讀懂了 · 進入理解檢核 →
        </button>
      </div>
    `;
  }

  function renderParagraphWithEvidence(p) {
    const st = ctx.getRenderState();
    let html = C().escapeHtml(p.text);
    const ev = st.activeEvidence;
    let isParaFallback = false;
    if (ev && ev.p_id === p.p_id) {
      const colorBg = ev.isCorrect ? 'var(--success-bg)' : 'var(--error-bg)';
      const colorFg = ev.isCorrect ? 'var(--success)' : 'var(--error)';
      const escapedQuote = C().escapeHtml(ev.quote || '');
      if (escapedQuote && html.includes(escapedQuote)) {
        html = html.replace(
          escapedQuote,
          `<mark class="evidence-pulse px-1.5 py-0.5 rounded-md font-medium" style="background:${colorBg};color:var(--fg);border-bottom:2px solid ${colorFg};"><span class="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold mr-1.5 align-middle whitespace-nowrap" style="background:${colorFg};color:var(--accent-fg);">${C().escapeHtml(ev.q_id)} 證據</span>${escapedQuote}</mark>`
        );
      } else {
        isParaFallback = true;
      }
    }
    const isMarkedEv = st.evidenceFirstMode && st.clickedParas.has(p.p_id);
    return `
      <p id="rd-para-${p.p_id}" onclick="${st.evidenceFirstMode && !st.quizSubmitted ? `DTReading.markParaEvidence('${C().escapeAttr(p.p_id)}')` : ''}"
        class="font-reading text-[18px] md:text-[19px] leading-[1.75] transition-all rounded-xl ${st.evidenceFirstMode && !st.quizSubmitted ? 'cursor-pointer hover:bg-white/[0.04] p-2' : ''} ${isParaFallback ? 'p-3 evidence-pulse' : ''}"
        style="color: var(--fg-soft); ${isParaFallback ? 'background: var(--accent-soft);' : (isMarkedEv ? 'background: rgba(160,143,255,0.09); border-left: 3px solid var(--accent);' : '')}">
        ${isMarkedEv && !isParaFallback ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-bold mr-1.5 align-middle whitespace-nowrap" style="background:var(--accent-soft);color:var(--accent-hover);">✓ 已標記證據段</span>` : ''}
        ${isParaFallback ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold mr-1.5 align-middle whitespace-nowrap" style="background:var(--accent);color:var(--accent-fg);">${C().escapeHtml(ev.q_id)} 段落證據</span>` : ''}
        ${html}
      </p>
    `;
  }

  function renderStage2() {
    const st = ctx.getRenderState();
    const { article } = st;
    const coreChunks = (article.collocations || []).slice(0, 2);
    const antiLiteralGuide = article.read_to_speak_anti_literal_zh || '避免逐字翻譯中文邏輯，試著用自己的話改寫文章核心概念。';
    const r2sBoxHtml = `
      <div class="space-y-3 text-xs">
        <div class="font-zh text-sm font-medium leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(article.read_to_speak_prompt_zh || '試著用 1–2 句英文總結這篇文章的核心重點。')}</div>
        ${coreChunks.length ? `<div class="flex flex-wrap items-center gap-1.5"><span class="text-[11px]" style="color:var(--muted);">核心語塊提示：</span>${coreChunks.map(c => `<span class="px-2 py-0.5 rounded-full font-en text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(c)}</span>`).join('')}</div>` : ''}
        <div class="px-3 py-2 rounded-lg text-[11px]" style="background:var(--card);color:var(--muted);">💡 防直譯引導：${C().escapeHtml(antiLiteralGuide)}</div>
        ${article.read_to_speak_starter ? `<div class="px-3 py-2 rounded-lg font-en text-[12px]" style="background:var(--card);color:var(--accent-hover);">開頭提示：${C().escapeHtml(article.read_to_speak_starter)}</div>` : ''}
        <div class="flex gap-2">
          <button onclick="DTReading.micR2S()" class="btn-press v5-elevated px-3.5 py-2.5 text-sm shrink-0 inline-flex items-center" style="color:var(--accent);" aria-label="語音輸入">${C().icon('mic', 'w-4 h-4')}</button>
          <textarea id="r2s-input" rows="2" placeholder="用 1–2 句自然口語英文總結文章（選填）..." class="v5-elevated flex-1 p-3 text-sm outline-none" style="color:var(--fg);">${C().escapeHtml(st.r2sFeedback?.original || '')}</textarea>
        </div>
        <button id="btn-r2s-submit" onclick="DTReading.submitR2S()" class="btn-press w-full py-2.5 rounded-xl text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.12]" style="color: var(--fg);">送出並取得讀後口說建議</button>
        <div class="p-3 rounded-xl space-y-1.5" style="background:var(--card);">
          <div class="text-[11px] font-semibold" style="color:var(--muted);">✅ 讀後口說 4 項自我檢查</div>
          <div class="grid grid-cols-2 gap-1.5 text-[11px]">
            ${['用到至少 1 個轉折／因果連接詞', '自然套用 1–2 個本篇搭配詞', '句型有長短變化不單調', '時態與人稱前後一致'].map((lbl, ci) => `
              <label class="flex items-center gap-1.5 cursor-pointer font-zh" style="color:var(--fg-soft);">
                <input type="checkbox" ${st.r2sChecklist[ci] ? 'checked' : ''} onchange="DTReading.toggleR2SCheck(${ci})" class="accent-purple-400">
                <span>${lbl}</span>
              </label>
            `).join('')}
          </div>
        </div>
        ${article.read_to_speak_models ? (() => {
          const unlocked = st.r2sModelsUnlocked || Boolean(st.r2sFeedback);
          const m = article.read_to_speak_models;
          if (!unlocked) {
            return `
              <div class="p-3 rounded-xl border border-dashed flex items-center justify-between gap-2" style="background:var(--card);border-color:var(--border);">
                <span class="font-zh text-[11px]" style="color:var(--muted);">🔒 雙層口說示範（日常版／考試版）已防劇透鎖定，先自己講一次或點擊展開對照</span>
                <button type="button" onclick="DTReading.unlockR2SModels()" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0" style="background:var(--accent-soft);color:var(--accent-hover);">先看示範</button>
              </div>
            `;
          }
          return `
            <div class="p-3.5 rounded-xl space-y-2.5 border text-xs" style="background:var(--elevated);border-color:var(--border);">
              <div class="font-semibold" style="color:var(--accent-hover);">🗣️ 讀後口說雙層示範</div>
              ${m.casual?.en ? `<div class="p-2.5 rounded-lg space-y-1" style="background:var(--card);"><div class="flex items-center justify-between gap-2"><span class="text-[11px] font-semibold" style="color:var(--ok);">💬 日常口語版</span>${Array.isArray(m.casual.moves) && m.casual.moves.length ? `<span class="text-[10px]" style="color:var(--muted);">${m.casual.moves.map(mv => C().escapeHtml(mv)).join(' → ')}</span>` : ''}</div><div class="font-en leading-relaxed" style="color:var(--fg);">${C().escapeHtml(m.casual.en)}</div></div>` : ''}
              ${m.exam?.en ? `<div class="p-2.5 rounded-lg space-y-1" style="background:var(--card);"><div class="flex items-center justify-between gap-2"><span class="text-[11px] font-semibold" style="color:var(--accent-hover);">🎓 考試升級版</span>${Array.isArray(m.exam.moves) && m.exam.moves.length ? `<span class="text-[10px]" style="color:var(--muted);">${m.exam.moves.map(mv => C().escapeHtml(mv)).join(' → ')}</span>` : ''}</div><div class="font-en leading-relaxed" style="color:var(--fg);">${C().escapeHtml(m.exam.en)}</div>${Array.isArray(m.exam.used_collocations) && m.exam.used_collocations.length ? `<div class="flex flex-wrap gap-1 pt-1">${m.exam.used_collocations.map(uc => `<span class="px-1.5 py-0.5 rounded text-[10px] font-en" style="background:var(--accent-soft);color:var(--accent-hover);">🔗 ${C().escapeHtml(uc)}</span>`).join('')}</div>` : ''}</div>` : ''}
            </div>
          `;
        })() : ''}
        ${st.r2sFeedback ? `
          <div class="v5-elevated p-3.5 space-y-2 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-bold" style="color: var(--accent);">母語者道地改寫示範</span>
              <button onclick="DTReading.saveR2SToSRS()" class="px-2.5 py-1 rounded-lg font-semibold" style="background:var(--card);color:var(--accent);">+ 加入間隔複習</button>
            </div>
            <div class="font-en text-sm font-semibold">${C().escapeHtml(st.r2sFeedback.natural)}</div>
            ${st.r2sFeedback.anti_literal_diagnosis ? `<div class="font-zh" style="color:var(--fg-soft);">🔍 防直譯診斷：${C().escapeHtml(st.r2sFeedback.anti_literal_diagnosis)}</div>` : ''}
            ${st.r2sFeedback.tip ? `<div class="font-zh" style="color: var(--muted);">${C().escapeHtml(st.r2sFeedback.tip)}</div>` : ''}
          </div>
        ` : ''}
      </div>
    `;

    if (!article.questions || !article.questions.length) {
      return `
        <div class="v5-card p-5 sm:p-6 space-y-4 max-w-3xl mx-auto">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium" style="color: var(--muted);">口說摘要挑戰（選填）</span>
            <button onclick="DTReading.setStage(3)" class="btn-press h-9 px-4 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">進入長難句與套用精讀 →</button>
          </div>
          ${r2sBoxHtml}
        </div>
      `;
    }

    const r2sShouldBeOpen = Boolean(st.r2sFeedback || st.r2sModelsUnlocked);
    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="v5-card p-5 sm:p-6 space-y-4 lg:col-span-7 lg:sticky lg:top-20">
          <div class="space-y-2 pb-3 border-b v5-divider">
            <h3 class="font-reading text-lg sm:text-xl font-bold leading-snug text-balance" style="color: var(--fg);">${C().escapeHtml(article.title)}</h3>
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="px-2 py-0.5 rounded-md border whitespace-nowrap shrink-0" style="border-color:var(--border-strong);color:var(--muted);">${C().escapeHtml(article.track)} · ${C().escapeHtml(article.level)}</span>
              <span class="tabular-nums whitespace-nowrap shrink-0" style="color:var(--muted);">${article.word_count || (article.paragraphs || []).map(p => p.text || '').join(' ').trim().split(/\s+/).filter(Boolean).length || 0} 字</span>
              ${st.lastWPM ? `<span class="tabular-nums px-2 py-0.5 rounded-md font-semibold whitespace-nowrap shrink-0" style="background:var(--accent-soft);color:var(--accent);">${st.lastWPM} WPM</span>` : ''}
              ${ctx.canExtendArticle() ? `<span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold whitespace-nowrap shrink-0" style="background:var(--warning-bg);color:var(--warning);">✨ 自訂主題</span>` : ''}
              ${C().renderFallbackBadge?.(article) || ''}
            </div>
          </div>
          <div class="space-y-[1.15em]">${article.paragraphs.map(p => renderParagraphWithEvidence(p)).join('')}</div>
        </div>

        <div class="v5-card p-5 space-y-5 lg:col-span-5">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b v5-divider">
            <span class="text-xs font-semibold" style="color:var(--muted);">理解檢核（${article.questions.length} 題）</span>
            <button onclick="DTReading.toggleEvidenceFirst()" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold"
              style="${st.evidenceFirstMode ? 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);' : 'background:var(--elevated);color:var(--muted);'}">
              ${st.evidenceFirstMode ? '✓ 先點原文證據鎖定中' : '開啟：先點原文證據'}
            </button>
          </div>
          ${st.evidenceFirstMode && !st.quizSubmitted && st.clickedParas.size === 0 ? `<div class="rounded-xl p-3 text-xs font-medium" style="background:var(--warning-bg);color:var(--warning);">請先點擊左側任何一個原文段落標記「證據位置」，才會解鎖選項作答。</div>` : ''}
          ${article.questions.map((q) => {
            const chosen = st.userAnswers[q.q_id];
            const isCorrect = st.quizSubmitted && chosen === q.answer;
            const lockedByEv = st.evidenceFirstMode && !st.quizSubmitted && st.clickedParas.size === 0;
            return `
              <div class="space-y-3 pb-4 border-b v5-divider last:border-0 last:pb-0 text-left">
                <div class="font-en text-base font-semibold leading-relaxed" style="color: var(--fg);">
                  <span class="tabular-nums mr-1.5 font-bold" style="color:var(--muted);">${C().escapeHtml(q.q_id)}</span>
                  <span class="text-[11px] px-1.5 py-0.5 rounded mr-1 border" style="border-color:var(--border-strong);color:var(--muted);">${C().escapeHtml(q.type)}</span>
                  ${C().escapeHtml(q.question)}
                </div>
                <div class="divide-y ${lockedByEv ? 'opacity-45 pointer-events-none' : ''}" style="border-top: 1px solid var(--border); border-bottom: 1px solid var(--border);">
                  ${q.options.map(opt => {
                    let style = 'background: transparent; color: var(--fg-soft);';
                    if (st.quizSubmitted) {
                      if (opt === q.answer) style = 'background: var(--success-bg); color: var(--success); font-weight: 600;';
                      else if (opt === chosen) style = 'background: var(--error-bg); color: var(--error);';
                    } else if (opt === chosen) {
                      style = 'background: var(--accent-soft); color: var(--accent); font-weight: 600;';
                    }
                    return `<button ${st.quizSubmitted || lockedByEv ? 'disabled' : ''} onclick="DTReading.pickAnswer('${C().escapeAttr(q.q_id)}', '${C().escapeAttr(opt)}')" class="btn-press w-full text-left px-3 py-3 font-en text-[0.95rem] leading-snug" style="border-color: var(--border); ${style}">${C().escapeHtml(opt)}</button>`;
                  }).join('')}
                </div>
                ${st.quizSubmitted ? `
                  <div class="v5-elevated p-3.5 space-y-2.5 text-xs sm:text-[0.84375rem]">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="font-bold" style="color: ${isCorrect ? 'var(--success)' : 'var(--error)'};">${isCorrect ? '✓ 答對' : `✕ 正解：${C().escapeHtml(q.answer)}`}</span>
                      <button onclick="DTReading.locateEvidence('${C().escapeAttr(q.q_id)}')" class="btn-press px-2.5 py-1.5 rounded-lg font-semibold text-xs" style="background:var(--card);color:var(--accent);">定位原文證據</button>
                    </div>
                    ${(q.paraphrase_pairs || []).length ? `<div class="flex flex-wrap gap-1.5">${q.paraphrase_pairs.map(pp => `<span class="px-2 py-0.5 rounded font-en text-xs border" style="border-color:var(--border-strong);color:var(--fg-soft);">${C().escapeHtml(pp)}</span>`).join('')}</div>` : ''}
                    <div class="font-zh leading-relaxed" style="color: var(--muted);">${C().escapeHtml(q.logic_explanation_zh)}</div>
                    ${q.evidence_quote ? `<div class="font-reading text-[0.875rem] italic opacity-85">原文證據："${C().escapeHtml(q.evidence_quote)}"</div>` : ''}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}

          ${!st.quizSubmitted ? `
            <button onclick="DTReading.submitReadingQuiz()" class="btn-press w-full py-3.5 rounded-2xl text-sm font-semibold" style="background: var(--accent); color: var(--accent-fg);">交卷並檢討證據</button>
          ` : `
            <button onclick="DTReading.setStage(3)" class="btn-press w-full py-3.5 rounded-2xl text-sm font-semibold" style="background: var(--accent); color: var(--accent-fg);">進入句型與跨情境精讀 →</button>
          `}

          <details ${r2sShouldBeOpen ? 'open' : ''} class="rounded-xl px-3.5 py-2.5 border border-white/[0.06]" style="background:rgba(28, 28, 40, 0.45);">
            <summary class="cursor-pointer list-none flex items-center justify-between text-xs font-medium select-none" style="color: var(--muted);">
              <span>${article?.level === 'A2+' ? '選做：用 1 句英文重點復述' : '選填：一句話英文讀後摘要挑戰'}</span>
              <span>▾</span>
            </summary>
            <div class="pt-3">${r2sBoxHtml}</div>
          </details>

          ${article?.strategy_flash?.items?.length ? (() => {
            const sf = article.strategy_flash;
            const sfCard = window.DTStrategy?.getCardById?.(sf.strategy_card_id);
            const sfCorrect = sf.items.filter(it => st.strategyFlashAnswers[it.q_id] === it.answerIndex).length;
            return `
              <div class="p-4 rounded-2xl border space-y-3" style="background:var(--elevated);border-color:rgba(129,140,248,0.4);">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="text-xs font-bold" style="color:var(--accent-hover);">⚡ 週間策略快練（${sf.items.length} 題 · ${C().escapeHtml(sf.strategy_card_id || '')}）</div>
                  ${sfCard ? `<button type="button" onclick="window.DTStrategy?.open('card','${C().escapeAttr(sf.strategy_card_id)}')" class="text-[11px] underline" style="color:var(--muted);">看口訣</button>` : ''}
                </div>
                ${sf.items.map((it, idx) => {
                  const picked = st.strategyFlashAnswers[it.q_id];
                  const ok = st.strategyFlashSubmitted && picked === it.answerIndex;
                  return `
                    <div class="p-3 rounded-xl space-y-2 text-xs" style="background:var(--card);">
                      <div class="flex items-start justify-between gap-2">
                        <div class="font-en font-semibold" style="color:var(--fg);">${idx + 1}. ${C().escapeHtml(it.stem || it.question || '')}</div>
                        ${st.strategyFlashSubmitted ? `<span class="shrink-0 font-bold" style="color:${ok ? 'var(--success)' : 'var(--error)'};">${ok ? '✓' : '✕'}</span>` : ''}
                      </div>
                      <div class="space-y-1">
                        ${(it.options || []).map((opt, oIdx) => {
                          let optSt = 'background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);';
                          if (st.strategyFlashSubmitted) {
                            if (oIdx === it.answerIndex) optSt = 'background:var(--success-bg);color:var(--success);border:1px solid var(--success);font-weight:600;';
                            else if (picked === oIdx) optSt = 'background:var(--error-bg);color:var(--error);border:1px solid var(--error);';
                          } else if (picked === oIdx) {
                            optSt = 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);font-weight:600;';
                          }
                          return `<button type="button" ${st.strategyFlashSubmitted ? 'disabled' : ''} onclick="DTReading.setStrategyFlashAns('${C().escapeAttr(String(it.q_id))}', ${oIdx})" class="btn-press w-full text-left px-2.5 py-1.5 rounded-lg font-en text-xs" style="${optSt}">${C().escapeHtml(opt)}</button>`;
                        }).join('')}
                      </div>
                      ${st.strategyFlashSubmitted ? `<div class="pt-1.5 border-t border-white/[0.06] space-y-1 text-[11px]">${it.trap_type ? `<span class="inline-block px-1.5 py-0.5 rounded font-semibold" style="background:rgba(244,63,94,0.16);color:#fda4af;">陷阱：${C().escapeHtml(window.DTStrategy?.getTrapLabel?.(it.trap_type) || it.trap_type)}</span>` : ''}<div class="font-zh" style="color:var(--fg-soft);">${C().escapeHtml(it.explain_zh || '')}</div></div>` : ''}
                    </div>
                  `;
                }).join('')}
                ${!st.strategyFlashSubmitted ? `<button type="button" onclick="DTReading.submitStrategyFlash()" class="btn-press w-full py-2.5 rounded-xl text-xs font-bold" style="background:var(--accent);color:var(--accent-fg);">提交策略快練</button>` : `<div class="text-xs font-semibold text-center" style="color:var(--success);">✓ 快練完成：${sfCorrect} / ${sf.items.length} 題（已寫入策略覆盤紀錄）</div>`}
              </div>
            `;
          })() : ''}
        </div>
      </div>
    `;
  }

  function render() {
    const st = ctx.getRenderState();
    const root = document.getElementById('view-reading');
    if (!root || root.classList.contains('hidden')) return;
    if (!st.article || st.stage === 0) { root.innerHTML = renderLanding(); return; }
    if (st.article._examLong) { root.innerHTML = ctx.renderExamLong(); return; }

    const stepBtns = [
      { n: 1, label: '1. 限時閱讀' },
      { n: 2, label: st.isDailyCustom ? '2. 讀轉說驗收' : '2. 閱讀理解測驗' },
      { n: 3, label: '3. 長難句精讀' }
    ];

    root.innerHTML = `
      <div class="space-y-5">
        ${C().renderGrammarMissionBar ? C().renderGrammarMissionBar('DTReading.clearGrammarMission()') : ''}
        <div class="flex flex-wrap items-center justify-between gap-2.5 text-[13px]">
          <div class="flex items-center gap-2">
            <button onclick="DTReading.backToLanding()" class="btn-press h-10 px-3.5 rounded-xl font-semibold bg-white/[0.06] hover:bg-white/[0.1]" style="color: var(--fg);">← 返回選單</button>
            <button onclick="DTReading.restartArticle()" class="btn-press h-10 px-3.5 rounded-xl font-medium bg-white/[0.04] hover:bg-white/[0.08]" style="color: var(--fg-soft);">重練這篇</button>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="tabular-nums px-3 h-8 inline-flex items-center rounded-full bg-white/[0.06] text-[13px]" style="color: var(--muted);">
              ${st.article.track === 'DAILY' ? '日常專欄' : C().escapeHtml(st.article.track)} · ${C().escapeHtml(st.article.level)} · ${st.article.word_count || (st.article.paragraphs || []).map(p => p.text || '').join(' ').trim().split(/\s+/).filter(Boolean).length || 0} 字
              ${st.lastWPM ? `· <strong class="ml-1" style="color:var(--accent-hover);">${st.lastWPM} WPM</strong>` : ''}
            </span>
            ${st.article.register_tone ? `<span class="px-2.5 py-1 rounded-full text-[11px] font-medium" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(st.article.register_tone)}</span>` : ''}
          </div>
        </div>
        <div class="inline-flex rounded-full bg-white/[0.05] p-1 w-full sm:w-auto overflow-x-auto no-scrollbar">
          ${stepBtns.map(b => `<button onclick="DTReading.setStage(${b.n})" class="btn-press h-9 px-4 rounded-full text-sm font-medium whitespace-nowrap flex-1 sm:flex-initial" style="${st.stage === b.n ? 'background:var(--accent);color:var(--accent-fg);font-weight:600;' : 'color:var(--muted);'}">${b.label}</button>`).join('')}
        </div>
        ${st.stage === 1 ? renderStage1() : (st.stage === 2 ? renderStage2() : ctx.renderStage3())}
      </div>
    `;
  }

  return {
    render,
    renderLanding,
    splitIntoSenseChunks,
    renderPreReadMapCard,
    renderStage1,
    renderParagraphWithEvidence,
    renderStage2
  };
};
