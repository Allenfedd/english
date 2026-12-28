/* ============================================================================
   DTReading Sub-module: render — Landing, Pre-Read, Stage 1–3 & X-Ray UI
   ============================================================================ */
window.__DTReadingModules = window.__DTReadingModules || {};
window.__DTReadingModules.render = (ctx) => {
  const C = () => window.DTCore;
  const D = () => window.DTData;

  function render() {
    const { entryMode, aiTrack, aiLevel, topicPref, customKeyword, customSimplify, article, isDailyCustom, scaffoldMode, stage1ZhBlurred, peekedSentenceIdx, shownNatZhIdx, activeSentenceGloss, ttsReaderActive, ttsReaderPaused, ttsReaderIdx, ttsReaderRate, stage, elapsedSec, lastWPM, userAnswers, quizSubmitted, activeEvidence, r2sFeedback, r2sModelsUnlocked, r2sChecklist, recallInputs, recallResults, showStage1Zh, stage1ZhLoading, pureReadingMode, highlightCollocations, xrayModeOn, expandedXrayKey, xrayImitation, activeGlossaryIdx, chunkPacerMode, pacerRunning, pacerIdx, pacerWpm, evidenceFirstMode, clickedParas, xrayRevealed, microWriteOpen, microWriteText, microWriteFeedback, microWriteLoading, paraZhHelp, zhHelpCount, isGenerating, genError, genElapsedSec, strategyFlashAnswers, strategyFlashSubmitted } = ctx.getRenderState();
    const root = document.getElementById('view-reading');
    if (!root || root.classList.contains('hidden')) return;

    if (!article || stage === 0) {
      root.innerHTML = renderLanding();
      return;
    }

    if (article._examLong) {
      root.innerHTML = ctx.renderExamLong();
      return;
    }

    const stepBtns = [
      { n: 1, label: '1. 限時閱讀' },
      { n: 2, label: isDailyCustom ? '2. 讀轉說驗收' : '2. 閱讀理解測驗' },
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
              ${article.track === 'DAILY' ? '日常專欄' : C().escapeHtml(article.track)} · ${C().escapeHtml(article.level)} · ${article.word_count || (article.paragraphs || []).map(p => p.text || '').join(' ').trim().split(/\s+/).filter(Boolean).length || 0} 字
              ${lastWPM ? `· <strong class="ml-1" style="color:var(--accent-hover);">${lastWPM} WPM</strong>` : ''}
            </span>
            ${article.register_tone ? `
              <span class="px-2.5 py-1 rounded-full text-[11px] font-medium" style="background:var(--accent-soft);color:var(--accent-hover);">
                ${C().escapeHtml(article.register_tone)}
              </span>
            ` : ''}
          </div>
        </div>

        <div class="inline-flex rounded-full bg-white/[0.05] p-1 w-full sm:w-auto overflow-x-auto no-scrollbar">
          ${stepBtns.map(b => `
            <button onclick="DTReading.setStage(${b.n})" class="btn-press h-9 px-4 rounded-full text-sm font-medium whitespace-nowrap flex-1 sm:flex-initial"
              style="${stage === b.n ? 'background:var(--accent);color:var(--accent-fg);font-weight:600;' : 'color:var(--muted);'}">
              ${b.label}
            </button>
          `).join('')}
        </div>

        ${stage === 1 ? renderStage1() : (stage === 2 ? renderStage2() : renderStage3())}
      </div>
    `;
  }

  function renderLanding() {
    const { entryMode, aiTrack, aiLevel, topicPref, customKeyword, customSimplify, article, isDailyCustom, scaffoldMode, stage1ZhBlurred, peekedSentenceIdx, shownNatZhIdx, activeSentenceGloss, ttsReaderActive, ttsReaderPaused, ttsReaderIdx, ttsReaderRate, stage, elapsedSec, lastWPM, userAnswers, quizSubmitted, activeEvidence, r2sFeedback, r2sModelsUnlocked, r2sChecklist, recallInputs, recallResults, showStage1Zh, stage1ZhLoading, pureReadingMode, highlightCollocations, xrayModeOn, expandedXrayKey, xrayImitation, activeGlossaryIdx, chunkPacerMode, pacerRunning, pacerIdx, pacerWpm, evidenceFirstMode, clickedParas, xrayRevealed, microWriteOpen, microWriteText, microWriteFeedback, microWriteLoading, paraZhHelp, zhHelpCount, isGenerating, genError, genElapsedSec, strategyFlashAnswers, strategyFlashSubmitted } = ctx.getRenderState();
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
                style="${entryMode === 'ai' ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">AI 生成短文</button>
              <button onclick="DTReading.setEntryMode('custom')" class="btn-press h-10 px-4 rounded-full text-sm font-medium whitespace-nowrap"
                style="${entryMode === 'custom' ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">貼上外媒文章</button>
            </div>
          </div>

          ${entryMode === 'ai' ? `
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[13px]">
              ${[
                { id: 'IELTS', title: 'IELTS 思辨', sub: '學術評論 · 含 TFNG 陷阱' },
                { id: 'TOEIC', title: 'TOEIC 職場', sub: '商務公告 · 郵件推論' },
                { id: 'DAILY', title: '日常專欄／外媒', sub: '生活文化 · 讀轉說驗收' }
              ].map(tr => `
                <button type="button" onclick="DTReading.setAITrack('${tr.id}')" class="btn-press p-3.5 rounded-xl text-left space-y-1 transition"
                  style="${aiTrack === tr.id ? 'background:var(--accent-soft);color:var(--fg);box-shadow:inset 0 0 0 1px rgba(167,139,250,0.4);' : 'background:rgba(255,255,255,0.04);color:var(--muted);'}">
                  <div class="font-bold text-sm" style="color:${aiTrack === tr.id ? 'var(--accent-hover)' : 'var(--fg)'};">${tr.title}</div>
                  <div>${tr.sub}</div>
                </button>
              `).join('')}
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <div class="flex items-center gap-1.5">
                <span style="color:var(--muted);">難度分級</span>
                <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                  ${[
                    { id: 'A2+', lbl: 'A2+ 暖身' },
                    { id: 'B1', lbl: 'B1 進階' },
                    { id: 'B2', lbl: 'B2 職場' },
                    { id: 'C1', lbl: 'C1 學術' }
                  ].map(lv => `
                    <button type="button" onclick="DTReading.setAILevel('${lv.id}')" class="btn-press h-8 px-3 rounded-full text-xs font-semibold"
                      style="${aiLevel === lv.id ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">${lv.lbl}</button>
                  `).join('')}
                </div>
              </div>
              <button type="button" onclick="DTReading.setTopicPref('${topicPref === 'news' ? 'auto' : 'news'}')"
                      class="btn-press px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${!C().getApiKey() ? 'opacity-50 pointer-events-none' : ''}"
                      style="${topicPref === 'news' ? 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);' : 'background:var(--elevated);color:var(--muted);border:1px solid var(--border);'}">
                <span>📰 結合近期真實新聞（連網搜尋）</span>
                ${topicPref === 'news' ? '<span>✓</span>' : ''}
              </button>
            </div>
            ${C().renderDiversityControls ? C().renderDiversityControls('reading') : ''}
            ${!C().getApiKey() ? `
              <div class="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]" style="background:var(--warning-bg);color:var(--warning);">
                <span>尚未設定 Gemini API Key：AI 客製短文需連線才能生成，請先至設定填入。</span>
                <button onclick="DTApp.openDrawer()" class="btn-press h-8 px-3 rounded-lg font-semibold whitespace-nowrap inline-flex items-center gap-1.5" style="background:var(--card);color:var(--fg);">
                  ${C().icon('key', 'w-3.5 h-3.5')}
                  <span>前往設定</span>
                </button>
              </div>
            ` : ''}
            ${genError ? C().renderApiErrorBanner(genError, {
              onRetry: 'DTReading.generateAIArticle()',
              onHistory: recentList.length ? 'DTReading.scrollToHistory()' : ''
            }) : ''}
            <div class="space-y-3.5">
              ${C().getApiKey() ? (isGenerating ? `
                <div class="rounded-2xl p-4 space-y-3 border border-white/[0.08]" style="background:var(--elevated);">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-2 h-2 rounded-full animate-pulse shrink-0" style="background:var(--accent);"></span>
                      <span id="read-gen-wait-text" class="text-sm font-medium truncate" style="color:var(--fg);">${C().escapeHtml(C().getWaitingStageText(genElapsedSec, 'reading'))}</span>
                    </div>
                    <span id="read-gen-elapsed" class="text-xs font-mono tabular-nums shrink-0" style="color:var(--muted);">${genElapsedSec}s</span>
                  </div>
                  <div class="flex items-center justify-end">
                    <button id="btn-cancel-gen-reading" onclick="DTReading.cancelGeneration()"
                      class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]"
                      style="color: var(--fg-soft);">
                      ${C().icon('close', 'w-3.5 h-3.5')}
                      <span>取消生成</span>
                    </button>
                  </div>
                </div>
              ` : `
                <button id="btn-gen-reading" onclick="DTReading.generateAIArticle()"
                  class="btn-press w-full h-12 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
                  style="background: var(--accent); color: var(--accent-fg);">
                  ${C().icon('sparkles', 'w-4 h-4')}
                  <span>生成今日精讀短文（${aiLevel === 'A2+' ? '120–180 字' : '250–380 字'}）</span>
                </button>
              `) : `
                <button onclick="DTApp.openDrawer()"
                  class="btn-press w-full h-12 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
                  style="background: rgba(255,255,255,0.08); color: var(--fg);">
                  ${C().icon('key', 'w-4 h-4')}
                  <span>設定 Gemini API Key 後解鎖 AI 生成</span>
                </button>
              `}
            </div>
          ` : `
            <div class="space-y-3.5">
              <textarea id="custom-article-input" rows="5" placeholder="貼上你想讀的英文新聞、Newsletter 或工作郵件段落..."
                class="w-full rounded-xl bg-white/[0.05] border-0 p-3.5 font-en text-sm outline-none focus:bg-white/[0.07] focus:ring-2 focus:ring-violet-400/50" style="color: var(--fg);"></textarea>
              <div class="flex items-center justify-between text-[13px]">
                <span style="color: var(--muted);">文章處理方式：</span>
                <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                  <button onclick="DTReading.setCustomSimplify(false)" class="btn-press h-9 px-3.5 rounded-full text-sm font-medium"
                    style="${!customSimplify ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">保留原文</button>
                  <button onclick="DTReading.setCustomSimplify(true)" class="btn-press h-9 px-3.5 rounded-full text-sm font-medium"
                    style="${customSimplify ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">AI 簡化為 B2</button>
                </div>
              </div>
              <button id="btn-proc-custom" onclick="DTReading.processCustomArticle()"
                class="btn-press w-full h-12 rounded-xl text-sm font-semibold"
                style="background: var(--accent); color: var(--accent-fg);">
                進入日常精讀閉環（含讀轉說）
              </button>
            </div>
          `}
        </div>
        ${recentList.length ? `<div class="lg:col-span-5">${recentHtml}</div>` : ''}
      </div>
    `;
  }

  function splitIntoSenseChunks(text) {
    const raw = String(text || '').trim();
    if (!raw) return [];
    const clauses = raw.split(/(?<=[,;:.!?])\s+/).filter(Boolean);
    const out = [];
    clauses.forEach(cl => {
      const words = cl.split(/\s+/).filter(Boolean);
      if (words.length <= 6) {
        out.push(cl);
      } else {
        for (let i = 0; i < words.length; i += 5) {
          out.push(words.slice(i, i + 5).join(' '));
        }
      }
    });
    return out;
  }

  function renderPreReadMapCard() {
    const { entryMode, aiTrack, aiLevel, topicPref, customKeyword, customSimplify, article, isDailyCustom, scaffoldMode, stage1ZhBlurred, peekedSentenceIdx, shownNatZhIdx, activeSentenceGloss, ttsReaderActive, ttsReaderPaused, ttsReaderIdx, ttsReaderRate, stage, elapsedSec, lastWPM, userAnswers, quizSubmitted, activeEvidence, r2sFeedback, r2sModelsUnlocked, r2sChecklist, recallInputs, recallResults, showStage1Zh, stage1ZhLoading, pureReadingMode, highlightCollocations, xrayModeOn, expandedXrayKey, xrayImitation, activeGlossaryIdx, chunkPacerMode, pacerRunning, pacerIdx, pacerWpm, evidenceFirstMode, clickedParas, xrayRevealed, microWriteOpen, microWriteText, microWriteFeedback, microWriteLoading, paraZhHelp, zhHelpCount, isGenerating, genError, genElapsedSec, strategyFlashAnswers, strategyFlashSubmitted } = ctx.getRenderState();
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

  function renderStage1() {
    const { entryMode, aiTrack, aiLevel, topicPref, customKeyword, customSimplify, article, isDailyCustom, scaffoldMode, stage1ZhBlurred, peekedSentenceIdx, shownNatZhIdx, activeSentenceGloss, ttsReaderActive, ttsReaderPaused, ttsReaderIdx, ttsReaderRate, stage, elapsedSec, lastWPM, userAnswers, quizSubmitted, activeEvidence, r2sFeedback, r2sModelsUnlocked, r2sChecklist, recallInputs, recallResults, showStage1Zh, stage1ZhLoading, pureReadingMode, highlightCollocations, xrayModeOn, expandedXrayKey, xrayImitation, activeGlossaryIdx, chunkPacerMode, pacerRunning, pacerIdx, pacerWpm, evidenceFirstMode, clickedParas, xrayRevealed, microWriteOpen, microWriteText, microWriteFeedback, microWriteLoading, paraZhHelp, zhHelpCount, isGenerating, genError, genElapsedSec, strategyFlashAnswers, strategyFlashSubmitted } = ctx.getRenderState();
    const hasCompact = Array.isArray(article?.sentences) && article.sentences.length > 0;
    const isFullScaffold = hasCompact && scaffoldMode === 'full';
    const showPreReadMap = hasCompact && (isFullScaffold || article?.level === 'A2+');
    const hideWpm = isFullScaffold && (window.DTConfig?.get('SCAFFOLD_PROFILES.full.hideWpmPressure', true) !== false);

    const tokenizeInteractive = (text, ctxText) => {
      return String(text || '').split(/(\s+)/).map(tok => {
        if (/^\s+$/.test(tok)) return tok;
        const clean = tok.replace(/^[^a-zA-Z]+|[^a-zA-Z'-]+$/g, '');
        if (clean.length < 2) return C().escapeHtml(tok);
        return `<span onclick="DTReading.lookupWord('${C().escapeAttr(clean)}', '${C().escapeAttr(ctxText)}')" class="cursor-pointer inline-block px-0.5 py-0.5 rounded transition-colors hover:underline decoration-dotted underline-offset-4">${C().escapeHtml(tok)}</span>`;
      }).join('');
    };

    const renderScaffoldSentenceStage1 = (s, sIdx) => {
      const chunks = Array.isArray(s.chunks) ? s.chunks : splitIntoSenseChunks(s.en || '');
      const coreSet = new Set(Array.isArray(s.core_idx) ? s.core_idx : []);
      const isAligned = s._chunkAligned !== false;
      const enHtml = isAligned
        ? chunks.map((ch, cIdx) => {
            const isCore = coreSet.has(cIdx);
            const spanHtml = isCore
              ? `<span class="px-1 rounded font-semibold" style="background:rgba(160,143,255,0.16);color:var(--fg);">${tokenizeInteractive(ch, chunks.join(' '))}</span>`
              : `<span>${tokenizeInteractive(ch, chunks.join(' '))}</span>`;
            const sep = cIdx < chunks.length - 1 ? `<span class="px-1 select-none" style="color:var(--muted);opacity:0.45;">/</span>` : '';
            return spanHtml + sep;
          }).join('')
        : `<span>${tokenizeInteractive(chunks.join(' '), chunks.join(' '))}</span>`;
      const natZhText = ctx.getSafeSentenceZh(s);
      const showLitMode = shownNatZhIdx.has(sIdx) && isAligned && s.lit_zh;
      const zhDisplay = showLitMode ? s.lit_zh : natZhText;
      const isBlurred = stage1ZhBlurred && !peekedSentenceIdx.has(sIdx);
      return `
        <div class="space-y-1.5 pb-3 border-b border-white/[0.05] last:border-0 last:pb-0">
          <p class="font-reading text-[17.5px] md:text-[18.5px] leading-[1.78]" style="color:var(--fg-soft);">${enHtml}</p>
          ${zhDisplay ? `
            <div class="flex items-start justify-between gap-2">
              <div onclick="DTReading.peekSentenceZh(${sIdx})"
                class="flex-1 min-w-0 font-zh text-[12.5px] leading-relaxed cursor-pointer select-none transition-all rounded px-1.5 py-0.5"
                style="color:var(--muted);opacity:0.85;${isBlurred ? 'filter:blur(5px);' : ''}"
                title="${isBlurred ? '點擊暫時偷看中文' : ''}">
                ${C().escapeHtml(zhDisplay)}
              </div>
              ${isAligned && s.lit_zh ? `
                <button type="button" onclick="DTReading.toggleNatZh(${sIdx})"
                  class="btn-press shrink-0 px-2 py-0.5 rounded-md text-[10.5px] font-medium"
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
        const isCur = idx === pacerIdx;
        const isPast = idx < pacerIdx;
        return `<span class="inline px-1 py-0.5 rounded transition-opacity duration-200" style="${isCur ? 'background:var(--accent-soft);color:var(--fg);font-weight:600;' : (isPast ? 'opacity:0.35;color:var(--muted);' : 'color:var(--fg-soft);')}">${C().escapeHtml(ch)}</span> <span style="color:var(--muted);opacity:0.45;">/</span> `;
      }).join('');
      globalChunkOffset += chunks.length;
      return html;
    };

    return `
      <div class="v5-card p-5 sm:p-7 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-[13px]" style="color: var(--muted);">${isFullScaffold ? '全解輔助閱讀（點中文可偷看）' : (chunkPacerMode ? '意群配速器（讀過的意群淡出，防回視）' : '沉浸閱讀（點擊任意生字可即查）')}</span>
            ${!hideWpm ? `<span id="read-timer-clock" class="text-xs font-mono tabular-nums px-2 py-0.5 rounded-md bg-white/[0.05]" style="color: var(--accent-hover);">${ctx.formatSec(elapsedSec)}</span>` : ''}
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            ${isFullScaffold ? `
              <button onclick="DTReading.toggleBlurZh()" class="btn-press h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]"
                style="color: ${stage1ZhBlurred ? 'var(--fg-soft)' : 'var(--accent-hover)'};">
                <span>${stage1ZhBlurred ? '🙈 遮住中文' : '👁️ 顯示中文'}</span>
              </button>
            ` : `
              <button onclick="DTReading.toggleChunkPacer()" class="btn-press h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                style="${chunkPacerMode ? 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);' : 'background:rgba(255,255,255,0.06);color:var(--fg-soft);'}">
                <span>${chunkPacerMode ? '關閉配速器' : '意群配速器'}</span>
              </button>
              ${chunkPacerMode ? `
                <select onchange="DTReading.setPacerWpm(Number(this.value))" class="dt-field h-8 px-2 text-xs rounded-lg outline-none">
                  ${[150, 180, 210, 240].map(w => `<option value="${w}" ${pacerWpm === w ? 'selected' : ''}>${w} WPM</option>`).join('')}
                </select>
                <button onclick="DTReading.stepPacer(0)" class="btn-press h-8 px-2.5 rounded-lg text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">
                  ${pacerRunning ? '暫停' : '啟動'}
                </button>
              ` : ''}
              <button onclick="DTReading.toggleStage1Zh()" class="btn-press h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]"
                style="color: ${showStage1Zh ? 'var(--accent-hover)' : 'var(--fg-soft)'};">
                ${showStage1Zh ? C().icon('eyeOff', 'w-3.5 h-3.5') : C().icon('eye', 'w-3.5 h-3.5')}
                <span>${stage1ZhLoading ? '載入翻譯中...' : (showStage1Zh ? '隱藏中文對照' : '顯示中文對照')}</span>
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
          ${isFullScaffold ? `
            <div class="space-y-3.5">
              ${article.sentences.map((s, sIdx) => renderScaffoldSentenceStage1(s, sIdx)).join('')}
            </div>
          ` : article.paragraphs.map(p => `
            <div class="space-y-2">
              <p class="font-reading text-[18px] md:text-[19px] leading-[1.78]" style="color: var(--fg-soft);">
                ${chunkPacerMode ? renderPacerPara(p) : tokenizeInteractive(p.text, p.text.slice(0, 220))}
              </p>
              ${(showStage1Zh || paraZhHelp.has(p.p_id)) && p.zh ? `
                <p class="font-serif-zh text-[13.5px] leading-relaxed pl-3 border-l-2" style="border-color:var(--accent-soft);color:var(--muted);">
                  ${C().escapeHtml(p.zh)}
                </p>
              ` : (p.zh ? `
                <button onclick="DTReading.revealParaZh('${C().escapeAttr(p.p_id)}')" class="text-[11px] opacity-70 hover:opacity-100 underline" style="color:var(--muted);">
                  這段卡住？點此求救中文${zhHelpCount > 0 ? `（已求救 ${zhHelpCount} 次）` : ''}
                </button>
              ` : '')}
            </div>
          `).join('')}
        </div>

        <button onclick="DTReading.finishBlindRead()"
          class="btn-press w-full h-12 rounded-xl text-sm font-semibold"
          style="background: var(--accent); color: var(--accent-fg);">
          我讀懂了 · 進入理解檢核 →
        </button>
      </div>
    `;
  }

  function renderParagraphWithEvidence(p) {
    const { entryMode, aiTrack, aiLevel, topicPref, customKeyword, customSimplify, article, isDailyCustom, scaffoldMode, stage1ZhBlurred, peekedSentenceIdx, shownNatZhIdx, activeSentenceGloss, ttsReaderActive, ttsReaderPaused, ttsReaderIdx, ttsReaderRate, stage, elapsedSec, lastWPM, userAnswers, quizSubmitted, activeEvidence, r2sFeedback, r2sModelsUnlocked, r2sChecklist, recallInputs, recallResults, showStage1Zh, stage1ZhLoading, pureReadingMode, highlightCollocations, xrayModeOn, expandedXrayKey, xrayImitation, activeGlossaryIdx, chunkPacerMode, pacerRunning, pacerIdx, pacerWpm, evidenceFirstMode, clickedParas, xrayRevealed, microWriteOpen, microWriteText, microWriteFeedback, microWriteLoading, paraZhHelp, zhHelpCount, isGenerating, genError, genElapsedSec, strategyFlashAnswers, strategyFlashSubmitted } = ctx.getRenderState();
    let html = C().escapeHtml(p.text);
    const ev = activeEvidence;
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
    const isMarkedEv = evidenceFirstMode && clickedParas.has(p.p_id);
    return `
      <p id="rd-para-${p.p_id}" onclick="${evidenceFirstMode && !quizSubmitted ? `DTReading.markParaEvidence('${C().escapeAttr(p.p_id)}')` : ''}"
        class="font-reading text-[18px] md:text-[19px] leading-[1.75] transition-all rounded-xl ${evidenceFirstMode && !quizSubmitted ? 'cursor-pointer hover:bg-white/[0.04] p-2' : ''} ${isParaFallback ? 'p-3 evidence-pulse' : ''}"
        style="color: var(--fg-soft); ${isParaFallback ? 'background: var(--accent-soft);' : (isMarkedEv ? 'background: rgba(160,143,255,0.09); border-left: 3px solid var(--accent);' : '')}">
        ${isMarkedEv && !isParaFallback ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-bold mr-1.5 align-middle whitespace-nowrap" style="background:var(--accent-soft);color:var(--accent-hover);">✓ 已標記證據段</span>` : ''}
        ${isParaFallback ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold mr-1.5 align-middle whitespace-nowrap" style="background:var(--accent);color:var(--accent-fg);">${C().escapeHtml(ev.q_id)} 段落證據</span>` : ''}
        ${html}
      </p>
    `;
  }

  function renderStage2() {
    const { entryMode, aiTrack, aiLevel, topicPref, customKeyword, customSimplify, article, isDailyCustom, scaffoldMode, stage1ZhBlurred, peekedSentenceIdx, shownNatZhIdx, activeSentenceGloss, ttsReaderActive, ttsReaderPaused, ttsReaderIdx, ttsReaderRate, stage, elapsedSec, lastWPM, userAnswers, quizSubmitted, activeEvidence, r2sFeedback, r2sModelsUnlocked, r2sChecklist, recallInputs, recallResults, showStage1Zh, stage1ZhLoading, pureReadingMode, highlightCollocations, xrayModeOn, expandedXrayKey, xrayImitation, activeGlossaryIdx, chunkPacerMode, pacerRunning, pacerIdx, pacerWpm, evidenceFirstMode, clickedParas, xrayRevealed, microWriteOpen, microWriteText, microWriteFeedback, microWriteLoading, paraZhHelp, zhHelpCount, isGenerating, genError, genElapsedSec, strategyFlashAnswers, strategyFlashSubmitted } = ctx.getRenderState();
    const coreChunks = (article.collocations || []).slice(0, 2);
    const antiLiteralGuide = article.read_to_speak_anti_literal_zh || '避免逐字翻譯中文邏輯，試著用自己的話改寫文章核心概念。';
    const r2sBoxHtml = `
      <div class="space-y-3 text-xs">
        <div class="font-zh text-sm font-medium leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(article.read_to_speak_prompt_zh || '試著用 1–2 句英文總結這篇文章的核心重點。')}</div>
        ${coreChunks.length ? `
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[11px]" style="color:var(--muted);">核心語塊提示：</span>
            ${coreChunks.map(c => `<span class="px-2 py-0.5 rounded-full font-en text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(c)}</span>`).join('')}
          </div>
        ` : ''}
        <div class="px-3 py-2 rounded-lg text-[11px]" style="background:var(--card);color:var(--muted);">
          💡 防直譯引導：${C().escapeHtml(antiLiteralGuide)}
        </div>
        ${article.read_to_speak_starter ? `
          <div class="px-3 py-2 rounded-lg font-en text-[12px]" style="background:var(--card);color:var(--accent-hover);">
            開頭提示：${C().escapeHtml(article.read_to_speak_starter)}
          </div>
        ` : ''}
        <div class="flex gap-2">
          <button onclick="DTReading.micR2S()" class="btn-press v5-elevated px-3.5 py-2.5 text-sm shrink-0 inline-flex items-center" style="color:var(--accent);" aria-label="語音輸入">${C().icon('mic', 'w-4 h-4')}</button>
          <textarea id="r2s-input" rows="2" placeholder="用 1–2 句自然口語英文總結文章（選填）..."
            class="v5-elevated flex-1 p-3 text-sm outline-none" style="color:var(--fg);"></textarea>
        </div>
        <button id="btn-r2s-submit" onclick="DTReading.submitR2S()" class="btn-press w-full py-2.5 rounded-xl text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.12]"
          style="color: var(--fg);">送出並取得讀後口說建議</button>
        <div class="p-3 rounded-xl space-y-1.5" style="background:var(--card);">
          <div class="text-[11px] font-semibold" style="color:var(--muted);">✅ 讀後口說 4 項自我檢查</div>
          <div class="grid grid-cols-2 gap-1.5 text-[11px]">
            ${['用到至少 1 個轉折／因果連接詞', '自然套用 1–2 個本篇搭配詞', '句型有長短變化不單調', '時態與人稱前後一致'].map((lbl, ci) => `
              <label class="flex items-center gap-1.5 cursor-pointer font-zh" style="color:var(--fg-soft);">
                <input type="checkbox" ${r2sChecklist[ci] ? 'checked' : ''} onchange="DTReading.toggleR2SCheck(${ci})" class="accent-purple-400">
                <span>${lbl}</span>
              </label>
            `).join('')}
          </div>
        </div>
        ${article.read_to_speak_models ? (() => {
          const unlocked = r2sModelsUnlocked || Boolean(r2sFeedback);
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
              ${m.casual?.en ? `
                <div class="p-2.5 rounded-lg space-y-1" style="background:var(--card);">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-semibold" style="color:var(--ok);">💬 日常口語版</span>
                    ${Array.isArray(m.casual.moves) && m.casual.moves.length ? `<span class="text-[10px]" style="color:var(--muted);">${m.casual.moves.map(mv => C().escapeHtml(mv)).join(' → ')}</span>` : ''}
                  </div>
                  <div class="font-en leading-relaxed" style="color:var(--fg);">${C().escapeHtml(m.casual.en)}</div>
                </div>
              ` : ''}
              ${m.exam?.en ? `
                <div class="p-2.5 rounded-lg space-y-1" style="background:var(--card);">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-semibold" style="color:var(--accent-hover);">🎓 考試升級版</span>
                    ${Array.isArray(m.exam.moves) && m.exam.moves.length ? `<span class="text-[10px]" style="color:var(--muted);">${m.exam.moves.map(mv => C().escapeHtml(mv)).join(' → ')}</span>` : ''}
                  </div>
                  <div class="font-en leading-relaxed" style="color:var(--fg);">${C().escapeHtml(m.exam.en)}</div>
                  ${Array.isArray(m.exam.used_collocations) && m.exam.used_collocations.length ? `
                    <div class="flex flex-wrap gap-1 pt-1">
                      ${m.exam.used_collocations.map(uc => `<span class="px-1.5 py-0.5 rounded text-[10px] font-en" style="background:var(--accent-soft);color:var(--accent-hover);">🔗 ${C().escapeHtml(uc)}</span>`).join('')}
                    </div>
                  ` : ''}
                </div>
              ` : ''}
            </div>
          `;
        })() : ''}
        ${r2sFeedback ? `
          <div class="v5-elevated p-3.5 space-y-2 text-xs fade-in">
            <div class="flex items-center justify-between">
              <span class="font-bold" style="color: var(--accent);">母語者道地改寫示範</span>
              <button onclick="DTReading.saveR2SToSRS()" class="px-2.5 py-1 rounded-lg font-semibold" style="background:var(--card);color:var(--accent);">+ 加入間隔複習</button>
            </div>
            <div class="font-en text-sm font-semibold">${C().escapeHtml(r2sFeedback.natural)}</div>
            ${r2sFeedback.anti_literal_diagnosis ? `<div class="font-zh" style="color:var(--fg-soft);">🔍 防直譯診斷：${C().escapeHtml(r2sFeedback.anti_literal_diagnosis)}</div>` : ''}
            ${r2sFeedback.tip ? `<div class="font-zh" style="color: var(--muted);">${C().escapeHtml(r2sFeedback.tip)}</div>` : ''}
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

    // Core Comprehension Questions + Optional R2S Challenge
    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- Article Reference Box (Scroll target for Evidence Locator) -->
        <div class="v5-card p-5 sm:p-6 space-y-4 lg:col-span-7 lg:sticky lg:top-20">
          <div class="space-y-2 pb-3 border-b v5-divider">
            <h3 class="font-reading text-lg sm:text-xl font-bold leading-snug text-balance" style="color: var(--fg);">${C().escapeHtml(article.title)}</h3>
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="px-2 py-0.5 rounded-md border whitespace-nowrap shrink-0" style="border-color:var(--border-strong);color:var(--muted);">${C().escapeHtml(article.track)} · ${C().escapeHtml(article.level)}</span>
              <span class="tabular-nums whitespace-nowrap shrink-0" style="color:var(--muted);">${article.word_count || (article.paragraphs || []).map(p => p.text || '').join(' ').trim().split(/\s+/).filter(Boolean).length || 0} 字</span>
              ${lastWPM ? `<span class="tabular-nums px-2 py-0.5 rounded-md font-semibold whitespace-nowrap shrink-0" style="background:var(--accent-soft);color:var(--accent);">${lastWPM} WPM</span>` : ''}
              ${ctx.canExtendArticle() ? `<span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold whitespace-nowrap shrink-0" style="background:var(--warning-bg);color:var(--warning);">✨ 自訂主題</span>` : ''}
              ${C().renderFallbackBadge?.(article) || ''}
            </div>
          </div>
          <div class="space-y-[1.15em]">
            ${article.paragraphs.map(p => renderParagraphWithEvidence(p)).join('')}
          </div>
        </div>

        <!-- Questions -->
        <div class="v5-card p-5 space-y-5 lg:col-span-5">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b v5-divider">
            <span class="text-xs font-semibold" style="color:var(--muted);">理解檢核（${article.questions.length} 題）</span>
            <button onclick="DTReading.toggleEvidenceFirst()" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold"
              style="${evidenceFirstMode ? 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);' : 'background:var(--elevated);color:var(--muted);'}">
              ${evidenceFirstMode ? '✓ 先點原文證據鎖定中' : '開啟：先點原文證據'}
            </button>
          </div>
          ${evidenceFirstMode && !quizSubmitted && clickedParas.size === 0 ? `
            <div class="rounded-xl p-3 text-xs font-medium" style="background:var(--warning-bg);color:var(--warning);">
              請先點擊左側任何一個原文段落標記「證據位置」，才會解鎖選項作答。
            </div>
          ` : ''}
          ${article.questions.map((q) => {
            const chosen = userAnswers[q.q_id];
            const isCorrect = quizSubmitted && chosen === q.answer;
            const lockedByEv = evidenceFirstMode && !quizSubmitted && clickedParas.size === 0;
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
                    if (quizSubmitted) {
                      if (opt === q.answer) style = 'background: var(--success-bg); color: var(--success); font-weight: 600;';
                      else if (opt === chosen) style = 'background: var(--error-bg); color: var(--error);';
                    } else if (opt === chosen) {
                      style = 'background: var(--accent-soft); color: var(--accent); font-weight: 600;';
                    }
                    return `<button ${quizSubmitted || lockedByEv ? 'disabled' : ''} onclick="DTReading.pickAnswer('${C().escapeAttr(q.q_id)}', '${C().escapeAttr(opt)}')"
                      class="btn-press w-full text-left px-3 py-3 font-en text-[0.95rem] leading-snug" style="border-color: var(--border); ${style}">
                      ${C().escapeHtml(opt)}
                    </button>`;
                  }).join('')}
                </div>

                ${quizSubmitted ? `
                  <div class="v5-elevated p-3.5 space-y-2.5 text-xs sm:text-[0.84375rem] fade-in">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="font-bold" style="color: ${isCorrect ? 'var(--success)' : 'var(--error)'};">
                        ${isCorrect ? '✓ 答對' : `✕ 正解：${C().escapeHtml(q.answer)}`}
                      </span>
                      <button onclick="DTReading.locateEvidence('${C().escapeAttr(q.q_id)}')"
                        class="btn-press px-2.5 py-1.5 rounded-lg font-semibold text-xs" style="background:var(--card);color:var(--accent);">
                        定位原文證據
                      </button>
                    </div>
                    ${(q.paraphrase_pairs || []).length ? `
                      <div class="flex flex-wrap gap-1.5">
                        ${q.paraphrase_pairs.map(pp => `<span class="px-2 py-0.5 rounded font-en text-xs border" style="border-color:var(--border-strong);color:var(--fg-soft);">${C().escapeHtml(pp)}</span>`).join('')}
                      </div>
                    ` : ''}
                    <div class="font-zh leading-relaxed" style="color: var(--muted);">${C().escapeHtml(q.logic_explanation_zh)}</div>
                    ${q.evidence_quote ? `<div class="font-reading text-[0.875rem] italic opacity-85">原文證據："${C().escapeHtml(q.evidence_quote)}"</div>` : ''}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}

          ${!quizSubmitted ? `
            <button onclick="DTReading.submitReadingQuiz()" class="btn-press w-full py-3.5 rounded-2xl text-sm font-semibold"
              style="background: var(--accent); color: var(--accent-fg);">交卷並檢討證據</button>
          ` : `
            <button onclick="DTReading.setStage(3)" class="btn-press w-full py-3.5 rounded-2xl text-sm font-semibold"
              style="background: var(--accent); color: var(--accent-fg);">進入句型與跨情境精讀 →</button>
          `}

          <details class="rounded-xl px-3.5 py-2.5 border border-white/[0.06]" style="background:rgba(28, 28, 40, 0.45);">
            <summary class="cursor-pointer list-none flex items-center justify-between text-xs font-medium select-none" style="color: var(--muted);">
              <span>${article?.level === 'A2+' ? '選做：用 1 句英文重點復述' : '選填：一句話英文讀後摘要挑戰'}</span>
              <span>▾</span>
            </summary>
            <div class="pt-3">${r2sBoxHtml}</div>
          </details>

          ${article?.strategy_flash?.items?.length ? (() => {
            const sf = article.strategy_flash;
            const sfCard = window.DTStrategy?.getCardById?.(sf.strategy_card_id);
            const sfCorrect = sf.items.filter(it => strategyFlashAnswers[it.q_id] === it.answerIndex).length;
            return `
              <div class="p-4 rounded-2xl border space-y-3" style="background:var(--elevated);border-color:rgba(129,140,248,0.4);">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="text-xs font-bold" style="color:var(--accent-hover);">⚡ 週間策略快練（${sf.items.length} 題 · ${C().escapeHtml(sf.strategy_card_id || '')}）</div>
                  ${sfCard ? `<button type="button" onclick="window.DTStrategy?.open('card','${C().escapeAttr(sf.strategy_card_id)}')" class="text-[11px] underline" style="color:var(--muted);">看口訣</button>` : ''}
                </div>
                ${sf.items.map((it, idx) => {
                  const picked = strategyFlashAnswers[it.q_id];
                  const ok = strategyFlashSubmitted && picked === it.answerIndex;
                  return `
                    <div class="p-3 rounded-xl space-y-2 text-xs" style="background:var(--card);">
                      <div class="flex items-start justify-between gap-2">
                        <div class="font-en font-semibold" style="color:var(--fg);">${idx + 1}. ${C().escapeHtml(it.stem || it.question || '')}</div>
                        ${strategyFlashSubmitted ? `<span class="shrink-0 font-bold" style="color:${ok ? 'var(--success)' : 'var(--error)'};">${ok ? '✓' : '✕'}</span>` : ''}
                      </div>
                      <div class="space-y-1">
                        ${(it.options || []).map((opt, oIdx) => {
                          let st = 'background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);';
                          if (strategyFlashSubmitted) {
                            if (oIdx === it.answerIndex) st = 'background:var(--success-bg);color:var(--success);border:1px solid var(--success);font-weight:600;';
                            else if (picked === oIdx) st = 'background:var(--error-bg);color:var(--error);border:1px solid var(--error);';
                          } else if (picked === oIdx) {
                            st = 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);font-weight:600;';
                          }
                          return `<button type="button" ${strategyFlashSubmitted ? 'disabled' : ''} onclick="DTReading.setStrategyFlashAns('${C().escapeAttr(String(it.q_id))}', ${oIdx})" class="btn-press w-full text-left px-2.5 py-1.5 rounded-lg font-en text-xs" style="${st}">${C().escapeHtml(opt)}</button>`;
                        }).join('')}
                      </div>
                      ${strategyFlashSubmitted ? `
                        <div class="pt-1.5 border-t border-white/[0.06] space-y-1 text-[11px]">
                          ${it.trap_type ? `<span class="inline-block px-1.5 py-0.5 rounded font-semibold" style="background:rgba(244,63,94,0.16);color:#fda4af;">陷阱：${C().escapeHtml(window.DTStrategy?.getTrapLabel?.(it.trap_type) || it.trap_type)}</span>` : ''}
                          <div class="font-zh" style="color:var(--fg-soft);">${C().escapeHtml(it.explain_zh || '')}</div>
                        </div>
                      ` : ''}
                    </div>
                  `;
                }).join('')}
                ${!strategyFlashSubmitted ? `
                  <button type="button" onclick="DTReading.submitStrategyFlash()" class="btn-press w-full py-2.5 rounded-xl text-xs font-bold" style="background:var(--accent);color:var(--accent-fg);">提交策略快練</button>
                ` : `
                  <div class="text-xs font-semibold text-center" style="color:var(--success);">✓ 快練完成：${sfCorrect} / ${sf.items.length} 題（已寫入策略覆盤紀錄）</div>
                `}
              </div>
            `;
          })() : ''}
        </div>
      </div>
    `;
  }

  function renderStage3() {
    const { entryMode, aiTrack, aiLevel, topicPref, customKeyword, customSimplify, article, isDailyCustom, scaffoldMode, stage1ZhBlurred, peekedSentenceIdx, shownNatZhIdx, activeSentenceGloss, ttsReaderActive, ttsReaderPaused, ttsReaderIdx, ttsReaderRate, stage, elapsedSec, lastWPM, userAnswers, quizSubmitted, activeEvidence, r2sFeedback, r2sModelsUnlocked, r2sChecklist, recallInputs, recallResults, showStage1Zh, stage1ZhLoading, pureReadingMode, highlightCollocations, xrayModeOn, expandedXrayKey, xrayImitation, activeGlossaryIdx, chunkPacerMode, pacerRunning, pacerIdx, pacerWpm, evidenceFirstMode, clickedParas, xrayRevealed, microWriteOpen, microWriteText, microWriteFeedback, microWriteLoading, paraZhHelp, zhHelpCount, isGenerating, genError, genElapsedSec, strategyFlashAnswers, strategyFlashSubmitted } = ctx.getRenderState();
    const xrays = (article.xray_sentences || []).filter(x => x && (
      String(x.original_sentence || '').trim() ||
      (Array.isArray(x.chunks) && x.chunks.length > 0) ||
      String(x.grammar_tip_zh || '').trim()
    ));
    const colls = article.collocations || [];
    const glossary = Array.isArray(article.vocab_glossary) ? article.vocab_glossary : [];
    const showCollsNow = !pureReadingMode && highlightCollocations;
    const showXrayNow = !pureReadingMode && xrayModeOn;
    const activeXrayIdx = xrays.length ? (expandedXrayKey !== null && xrays[expandedXrayKey] ? expandedXrayKey : 0) : -1;

    const glossaryLookup = new Map();
    glossary.forEach((g, idx) => {
      const gw = String(g.word || '').toLowerCase().trim();
      const gl = String(g.lemma || '').toLowerCase().trim();
      if (gw && !glossaryLookup.has(gw)) glossaryLookup.set(gw, idx);
      if (gl && !glossaryLookup.has(gl)) glossaryLookup.set(gl, idx);
    });

    const decoratePlainWithGlossary = (text) => {
      if (pureReadingMode || !glossaryLookup.size) return C().escapeHtml(text);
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
      colls.forEach(c => {
        if (!c) return;
        raw = raw.replace(new RegExp(C().escapeRegex(c), 'gi'), '§§CS§§$&§§CE§§');
      });
      return raw.split(/(§§CS§§[\s\S]*?§§CE§§)/).map(seg => {
        if (seg.startsWith('§§CS§§')) {
          const inner = seg.slice(6, -6);
          return `<span class="px-1 rounded font-medium" style="background: var(--chunk-soft); color: var(--chunk-fg);">${decoratePlainWithGlossary(inner)}</span>`;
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
          if (sent && raw.includes(sent)) {
            raw = raw.replace(sent, `§§XS:${x.idx}§§${sent}§§XE§§`);
          }
        });
        paraHtml = raw.split(/(§§XS:\d+§§[\s\S]*?§§XE§§)/).map(part => {
          const m = part.match(/^§§XS:(\d+)§§([\s\S]*?)§§XE§§$/);
          if (m) {
            const xIdx = Number(m[1]);
            const inner = m[2];
            const isSel = xIdx === activeXrayIdx;
            return `<span onclick="DTReading.selectXray(${xIdx})" class="cursor-pointer rounded-md px-1 py-0.5 transition-colors" title="點擊切換右側長難句 #${xIdx + 1}" style="background:${isSel ? 'rgba(167,139,250,0.22)' : 'rgba(167,139,250,0.08)'};outline:${isSel ? '1px solid rgba(167,139,250,0.45)' : 'none'};">${decorateCollsAndGlossary(inner)}</span>`;
          }
          return decorateCollsAndGlossary(part);
        }).join('');
      } else {
        paraHtml = decorateCollsAndGlossary(p.text || '');
      }

      // Compact X-ray trigger pills below paragraph (dissection renders in right-hand Inspector)
      const xrayButtons = showXrayNow && paraXrays.length ? `
        <div class="flex flex-wrap gap-2 pt-1.5">
          ${paraXrays.map(x => `
            <button onclick="DTReading.selectXray(${x.idx})" class="btn-press px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap"
              style="${expandedXrayKey === x.idx ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--accent-soft);color:var(--accent);'}">
              🔍 拆解長難句 #${x.idx + 1}
            </button>
          `).join('')}
        </div>
      ` : '';

      return `
        <div class="space-y-2 pb-5 border-b v5-divider last:border-0 last:pb-0">
          <p class="font-reading text-[18px] md:text-[19px] leading-[1.78]" style="color: var(--fg-soft);">${paraHtml}</p>
          ${xrayButtons}
        </div>
      `;
    };

    const activeXray = xrays.length
      ? (expandedXrayKey !== null && xrays[expandedXrayKey] ? { ...xrays[expandedXrayKey], idx: expandedXrayKey } : { ...xrays[0], idx: 0 })
      : null;

    const hasCompact = Array.isArray(article?.sentences) && article.sentences.length > 0;
    const effMode = hasCompact ? scaffoldMode : 'highlight';
    const isScaffoldView = hasCompact && (effMode === 'full' || effMode === 'structure');
    const isFullView = hasCompact && effMode === 'full';
    const isA2Plus = article?.level === 'A2+';

    const renderScaffoldSentenceStage3 = (s, sIdx) => {
      const chunks = Array.isArray(s.chunks) ? s.chunks : splitIntoSenseChunks(s.en || '');
      const fullSent = chunks.join(' ');
      const coreSet = new Set(Array.isArray(s.core_idx) ? s.core_idx : []);
      const isAligned3 = s._chunkAligned !== false;
      const enHtml = isAligned3
        ? chunks.map((ch, cIdx) => {
            const isCore = coreSet.has(cIdx);
            const wordsHtml = String(ch || '').split(/(\s+)/).map(tok => {
              if (/^\s+$/.test(tok)) return tok;
              const clean = tok.replace(/^[^a-zA-Z]+|[^a-zA-Z'-]+$/g, '');
              if (clean.length < 2) return C().escapeHtml(tok);
              return `<span onclick="DTReading.lookupWord('${C().escapeAttr(clean)}', '${C().escapeAttr(fullSent)}')" class="cursor-pointer hover:underline decoration-dotted underline-offset-4">${C().escapeHtml(tok)}</span>`;
            }).join('');
            const inner = isCore
              ? `<span class="px-1 rounded font-semibold" style="background:rgba(160,143,255,0.16);color:var(--fg);">${wordsHtml}</span>`
              : `<span>${wordsHtml}</span>`;
            const sep = cIdx < chunks.length - 1 ? `<span class="px-1 select-none" style="color:var(--muted);opacity:0.45;">/</span>` : '';
            return inner + sep;
          }).join('')
        : `<span>${String(fullSent || '').split(/(\s+)/).map(tok => {
            if (/^\s+$/.test(tok)) return tok;
            const clean = tok.replace(/^[^a-zA-Z]+|[^a-zA-Z'-]+$/g, '');
            if (clean.length < 2) return C().escapeHtml(tok);
            return `<span onclick="DTReading.lookupWord('${C().escapeAttr(clean)}', '${C().escapeAttr(fullSent)}')" class="cursor-pointer hover:underline decoration-dotted underline-offset-4">${C().escapeHtml(tok)}</span>`;
          }).join('')}</span>`;

      const glosses = Array.isArray(s.glosses) ? s.glosses : [];
      const visibleGlosses = glosses
        .filter(g => (g.hl === 1 || g.hl === true) || !ctx.isWordMasteredForAutoFade(g.t, g.l))
        .sort((a, b) => ((b.hl === 1 || b.hl === true) ? 1 : 0) - ((a.hl === 1 || a.hl === true) ? 1 : 0))
        .slice(0, 4);
      const gNodes = (Array.isArray(s.g) ? s.g : [])
        .filter(gid => !ctx.isGrammarMasteredForAutoFade(gid))
        .sort((a, b) => (C().getGrammarNodeState?.(b)?.blindspot ? 1 : 0) - (C().getGrammarNodeState?.(a)?.blindspot ? 1 : 0))
        .slice(0, 2);
      const isSpeakingNow = ttsReaderActive && ttsReaderIdx === sIdx;
      const isBlurred = stage1ZhBlurred && !peekedSentenceIdx.has(sIdx);

      const natZhText3 = ctx.getSafeSentenceZh(s);
      const showLitMode3 = shownNatZhIdx.has(sIdx) && isAligned3 && s.lit_zh;
      const zhDisplay3 = showLitMode3 ? s.lit_zh : natZhText3;
      const showLitBtn3 = isAligned3 && s.lit_zh;

      return `
        <div id="rd-sent-${sIdx}" class="space-y-1.5 pb-3.5 border-b border-white/[0.06] last:border-0 last:pb-0 rounded-xl transition-colors ${isSpeakingNow ? 'p-2.5 ring-1 ring-violet-400/50 bg-violet-500/10' : ''}">
          <p class="font-reading text-[17.5px] md:text-[18.5px] leading-[1.78]" style="color:var(--fg-soft);">${enHtml}</p>
          ${isFullView && zhDisplay3 ? `
            <div class="flex items-start justify-between gap-2">
              <div onclick="DTReading.peekSentenceZh(${sIdx})"
                class="flex-1 min-w-0 font-zh text-[12.5px] leading-relaxed cursor-pointer select-none transition-all"
                style="color:var(--muted);opacity:0.85;${isBlurred ? 'filter:blur(5px);' : ''}">
                ${C().escapeHtml(zhDisplay3)}
              </div>
              ${showLitBtn3 ? `
                <button type="button" onclick="DTReading.toggleNatZh(${sIdx})"
                  class="btn-press shrink-0 px-2 py-0.5 rounded-md text-[10.5px] font-medium"
                  style="background:${showLitMode3 ? 'var(--accent-soft)' : 'rgba(255,255,255,0.06)'};color:${showLitMode3 ? 'var(--accent-hover)' : 'var(--muted)'};">
                  ${showLitMode3 ? '回自然中譯' : '逐塊直譯'}
                </button>
              ` : ''}
            </div>
          ` : ''}
          ${(visibleGlosses.length || gNodes.length) ? `
            <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
              ${visibleGlosses.map((g, gIdx) => {
                const isHl = g.hl === 1 || g.hl === true;
                return isHl ? `
                  <span class="inline-flex items-center rounded-lg overflow-hidden text-[11px]" style="background:var(--accent-soft);border:1px solid rgba(167,139,250,0.35);">
                    <button type="button" onclick="DTReading.openSentenceGloss(${sIdx}, ${gIdx})" class="px-2 py-0.5 font-en font-semibold" style="color:var(--accent-hover);">${C().escapeHtml(g.t)} · ${C().escapeHtml(g.zh || '')}</button>
                    <button type="button" onclick="DTReading.saveHighlightGloss(${sIdx}, ${gIdx})" class="px-1.5 py-0.5 font-semibold border-l border-purple-400/30 hover:bg-purple-400/20" style="color:var(--fg);" title="收藏至間隔複習">+ 收這句</button>
                  </span>
                ` : `
                  <button type="button" onclick="DTReading.openSentenceGloss(${sIdx}, ${gIdx})"
                    class="btn-press px-2 py-0.5 rounded-lg text-[11px] inline-flex items-center gap-1"
                    style="background:rgba(255,255,255,0.05);color:var(--muted);">
                    <span class="font-en">${C().escapeHtml(g.t)}</span>
                    <span class="font-zh opacity-85">${C().escapeHtml(g.zh || '')}</span>
                  </button>
                `;
              }).join('')}
              ${gNodes.map(gid => `
                <button type="button" onclick="DTCore.openGrammarQuickDrawer('${C().escapeAttr(gid)}')"
                  class="btn-press px-2 py-0.5 rounded-lg text-[10.5px] font-mono font-semibold"
                  style="background:var(--elevated);color:var(--info);border:1px solid rgba(111,198,255,0.25);">
                  ${C().escapeHtml(gid)}
                </button>
              `).join('')}
            </div>
          ` : ''}
          ${(activeSentenceGloss && activeSentenceGloss.sIdx === sIdx) ? `
            <div class="p-2.5 rounded-xl text-xs flex items-center justify-between gap-2" style="background:var(--elevated);border:1px solid var(--border);">
              <div class="space-y-0.5 min-w-0">
                <div class="font-en font-semibold" style="color:var(--fg);">${C().escapeHtml(activeSentenceGloss.t)} ${activeSentenceGloss.l ? `<span class="text-[11px] font-normal" style="color:var(--muted);">(${C().escapeHtml(activeSentenceGloss.l)})</span>` : ''}</div>
                <div class="font-zh" style="color:var(--fg-soft);">${C().escapeHtml(activeSentenceGloss.zh || '')}</div>
              </div>
              <button type="button" onclick="DTReading.lookupWord('${C().escapeAttr(activeSentenceGloss.t)}', '${C().escapeAttr(fullSent)}')"
                class="btn-press shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium" style="background:var(--card);color:var(--accent-hover);">查詳解</button>
            </div>
          ` : ''}
        </div>
      `;
    };

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="v5-card p-5 sm:p-6 space-y-5 lg:col-span-7">
          <!-- Row 1: Always fixed title + [全解 | 結構 | 亮點] -->
          <div class="flex items-center justify-between gap-2.5 min-h-[46px]">
            <div class="min-w-0">
              <div class="text-[13px] font-medium truncate" style="color: var(--muted);">第 3 階段 · ${isScaffoldView ? '漸進鷹架精讀' : '長難句精讀'}</div>
              <div class="text-[12px] sm:text-sm mt-0.5 truncate" style="color: var(--fg-soft);">${isFullView ? '逐句意群切分＋自動褪去熟練註解' : (effMode === 'structure' ? '純英文＋意群與主幹底色（卡住才點中文）' : '專注拆解長難句結構與高頻語塊套用')}</div>
            </div>
            <div class="shrink-0 flex items-center" style="flex-shrink: 0;">
              ${hasCompact ? `
                <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                  ${[
                    { id: 'full', lbl: '全解' },
                    { id: 'structure', lbl: '結構' },
                    { id: 'highlight', lbl: '亮點' }
                  ].map(m => `
                    <button type="button" onclick="DTReading.setScaffoldMode('${m.id}')" class="btn-press h-8 px-3 rounded-full text-xs font-semibold whitespace-nowrap"
                      style="${effMode === m.id ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">${m.lbl}</button>
                  `).join('')}
                </div>
              ` : `<span class="text-[11px] px-2.5 py-1 rounded-full whitespace-nowrap" style="background:var(--elevated);color:var(--muted);">舊版文章 · 僅亮點模式</span>`}
            </div>
          </div>

          <!-- Row 2: Dynamic sub-toolbar with consistent min-height -->
          <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-white/[0.06] min-h-[50px]" style="background:var(--elevated);">
            ${isScaffoldView ? `
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="DTReading.toggleSystemReader()" class="btn-press h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                  style="background:${ttsReaderActive ? 'var(--accent)' : 'var(--accent-soft)'};color:${ttsReaderActive ? 'var(--accent-fg)' : 'var(--accent-hover)'};">
                  <span>${ttsReaderActive ? '⏹ 停止朗讀' : '🔊 聽整篇斷句節奏'}</span>
                </button>
                ${ttsReaderActive ? `
                  <button type="button" onclick="DTReading.toggleSystemReaderPause()" class="btn-press h-8 px-2.5 rounded-lg text-xs font-medium"
                    style="background:var(--card);color:var(--fg-soft);">
                    ${ttsReaderPaused ? '▶ 繼續' : '⏸ 暫停'}
                  </button>
                ` : ''}
                <button type="button" onclick="DTReading.setSystemReaderRate(${ttsReaderRate === 1.0 ? 0.85 : 1.0})" class="btn-press h-8 px-2.5 rounded-lg text-xs font-mono"
                  style="background:var(--card);color:var(--muted);">
                  ${ttsReaderRate}x
                </button>
              </div>
              ${isFullView ? `
                <button type="button" onclick="DTReading.toggleBlurZh()" class="btn-press h-8 px-2.5 rounded-lg text-xs font-medium"
                  style="background:var(--card);color:${stage1ZhBlurred ? 'var(--muted)' : 'var(--accent-hover)'};">
                  ${stage1ZhBlurred ? '🙈 遮住中文' : '👁️ 中文已開'}
                </button>
              ` : ''}
            ` : `
              <div class="flex flex-wrap items-center gap-1.5">
                <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                  <button onclick="DTReading.setPureReading(true)" class="btn-press h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap"
                    style="${pureReadingMode ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">純淨閱讀</button>
                  <button onclick="DTReading.setPureReading(false)" class="btn-press h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap"
                    style="${!pureReadingMode ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">精讀標註</button>
                </div>
                ${!pureReadingMode ? `
                  <button onclick="DTReading.toggleCollocations()" class="btn-press h-8 px-2.5 rounded-full text-xs font-medium whitespace-nowrap"
                    style="${highlightCollocations ? 'background:var(--chunk-soft);color:var(--chunk-fg);' : 'background:rgba(255,255,255,0.05);color:var(--muted);'}">
                    高頻語塊
                  </button>
                  <button onclick="DTReading.toggleXrayMode()" class="btn-press h-8 px-2.5 rounded-full text-xs font-medium whitespace-nowrap"
                    style="${xrayModeOn ? 'background:var(--accent-soft);color:var(--accent);' : 'background:rgba(255,255,255,0.05);color:var(--muted);'}">
                    🔍 句型標記
                  </button>
                ` : ''}
              </div>
            `}
          </div>
          ${isScaffoldView ? renderPreReadMapCard() : ''}

          <div class="space-y-4">
            ${isScaffoldView
              ? article.sentences.map((s, sIdx) => renderScaffoldSentenceStage3(s, sIdx)).join('')
              : article.paragraphs.map(p => renderClickableParagraph(p)).join('')}
          </div>

          ${(Array.isArray(article.vocab_glossary) && article.vocab_glossary.length) ? `
            <div class="pt-4 border-t v5-divider space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-bold" style="color: var(--accent-hover);">💎 本篇核心高階詞彙（${article.vocab_glossary.length} 個）</span>
                <span class="text-[11px]" style="color: var(--muted);">書面精準度 × 口語平替對照</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${article.vocab_glossary.map((v, gIdx) => `
                  <div id="rd-glossary-card-${gIdx}" class="rounded-xl transition-all" style="${activeGlossaryIdx === gIdx ? 'outline:1.5px solid var(--accent);' : ''}">
                    ${C().renderVocabCard ? C().renderVocabCard(v, { compact: true }) : `<div class="p-2.5 rounded-xl text-xs" style="background:var(--elevated);">${C().escapeHtml(v.word)} — ${C().escapeHtml(v.zh_def || '')}</div>`}
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- Sticky Right-Hand Inspector: X-Ray Dissection + Collocations -->
        <div id="rd-xray-inspector" class="space-y-4 lg:col-span-5 lg:sticky lg:top-20">
          ${xrays.length ? `
            <div class="v5-card p-4 sm:p-5 space-y-3.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold" style="color: var(--accent);">🔍 長難句拆解</span>
                <div class="flex items-center gap-1">
                  ${xrays.map((_, idx) => `
                    <button onclick="DTReading.selectXray(${idx})" class="btn-press px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums"
                      style="${(activeXray && activeXray.idx === idx) ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--elevated);color:var(--muted);'}">
                      #${idx + 1}
                    </button>
                  `).join('')}
                </div>
              </div>
              ${activeXray ? renderXrayDissectionCard(activeXray) : ''}
            </div>
          ` : `
            <div class="v5-card p-4 text-[0.84375rem] space-y-1.5" style="color:var(--muted);">
              <div class="font-semibold" style="color:var(--fg);">💡 精讀小技巧</div>
              <p>點擊右側長難句卡片或搭配詞，即可深入拆解與套用。</p>
            </div>
          `}

          ${colls.length ? `
            <div class="v5-card p-4 sm:p-5 space-y-2.5 text-[0.84375rem]">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-semibold" style="color: var(--warning);">✨ 核心搭配詞</span>
                <span class="text-[11px]" style="color:var(--muted);">點擊單詞可查義與收藏</span>
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${colls.map(c => `<button onclick="DTReading.lookupWord('${C().escapeAttr(c)}', '${C().escapeAttr(article.title)}')" class="btn-press px-2.5 py-1.5 rounded-lg font-en font-medium" style="background:var(--elevated);color:var(--fg);">+ ${C().escapeHtml(c)}</button>`).join('')}
              </div>
            </div>
          ` : ''}

          <!-- R2 Active Recall Drills (3-question chunk extraction) -->
          ${Array.isArray(article.recall_drills) && article.recall_drills.length ? `
            <div class="v5-elevated p-4 space-y-3 border border-white/[0.08]">
              <div>
                <div class="text-xs font-bold" style="color:var(--accent-hover);">🧠 主動回想（看中譯回想關鍵語塊）</div>
                <div class="text-[11px]" style="color:var(--muted);">不看原文，依提示回想句子的核心搭配與文法骨架（寬鬆比對大小寫與縮寫）</div>
              </div>
              <div class="space-y-3">
                ${article.recall_drills.map((rc, ri) => {
                  const res = recallResults[ri] || null;
                  return `
                    <div class="p-3 rounded-xl space-y-2 text-xs" style="background:var(--card);">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-semibold" style="color:var(--fg);">Q${ri + 1} · ${C().escapeHtml(rc.prompt_zh || '')}</span>
                        ${rc.grammar_id ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(rc.grammar_id)}</span>` : ''}
                      </div>
                      ${rc.scaffold_en ? `<div class="font-en text-[11.5px]" style="color:var(--muted);">骨架提示：${C().escapeHtml(rc.scaffold_en)}</div>` : `<div class="text-[11px]" style="color:var(--warning);">🔥 進階無提示挑戰</div>`}
                      <div class="flex gap-2">
                        <input id="rd-recall-inp-${ri}" type="text" value="${C().escapeAttr(recallInputs[ri] || '')}" oninput="DTReading.setRecallInput(${ri}, this.value)"
                          onkeydown="if(event.key==='Enter') DTReading.submitRecall(${ri})"
                          placeholder="輸入你的英文句子..." class="flex-1 rounded-lg px-3 py-2 font-en text-xs outline-none" style="background:var(--elevated);color:var(--fg);" />
                        <button type="button" onclick="DTReading.submitRecall(${ri})" class="btn-press px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0" style="background:var(--accent);color:var(--accent-fg);">核對</button>
                      </div>
                      ${res ? `
                        <div class="p-2.5 rounded-lg space-y-1.5" style="background:var(--elevated);">
                          <div class="font-semibold" style="color:${res.allHit ? 'var(--ok)' : 'var(--warning)'};">
                            ${res.allHit ? '🎉 關鍵語塊全數命中！' : `命中 ${res.hits.length} / ${(rc.key_chunks || []).length} 個關鍵語塊`}
                          </div>
                          <div class="flex flex-wrap gap-1.5">
                            ${(rc.key_chunks || []).map(kc => {
                              const hit = res.hits.includes(kc);
                              return `<span class="px-2 py-0.5 rounded-full font-en text-[11px]" style="background:${hit ? 'rgba(52,211,153,0.16)' : 'rgba(248,113,113,0.16)'};color:${hit ? 'var(--ok)' : 'var(--danger)'};">${hit ? '✓' : '✗'} ${C().escapeHtml(kc)}</span>`;
                            }).join('')}
                          </div>
                          <div class="font-en text-[11.5px]" style="color:var(--fg-soft);">原句：${C().escapeHtml(rc.answer_en || '')}</div>
                          ${!res.allHit ? `
                            <div class="flex flex-wrap gap-1.5 pt-1">
                              <button type="button" onclick="DTReading.saveRecallMiss(${ri}, 'srs')" class="px-2 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">+ 漏塊加入間隔複習</button>
                              <button type="button" onclick="DTReading.saveRecallMiss(${ri}, 'error')" class="px-2 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--card);color:var(--warning);">+ 寫入錯誤日誌</button>
                            </div>
                          ` : ''}
                        </div>
                      ` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}

          <!-- 10-Min IELTS Micro-Writing Challenge -->
          ${C().renderCoachPicksBox ? C().renderCoachPicksBox(article.curated_picks, { boxId: 'reading_' + (article.id || 'cur'), sourceLabel: '精讀' }) : ''}
          <div class="v5-elevated p-4 space-y-3 border border-white/[0.08]">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="text-xs font-bold" style="color:var(--accent-hover);">${isA2Plus ? '✏️ 1 句仿寫挑戰（10–15 字短句）' : '10 分鐘 IELTS 微寫作（80–120 字實戰段）'}${(() => { const m = C().getActiveGrammarMission?.(); return m ? ` · 🎯 指定套用 [${C().escapeHtml(m.nodeId)}]` : ''; })()}</div>
                <div class="text-[11px]" style="color:var(--muted);">${isA2Plus ? '挑本篇 1 個亮點詞或句型，寫出 1 句自己的生活造句' : '延伸本篇主題寫一段論證（Topic + Reason + Example），由 AI 依 TR/CC/LR/GRA 批改'}</div>
              </div>
              <button onclick="DTReading.toggleMicroWrite()" class="btn-press h-8 px-3 rounded-lg text-xs font-semibold"
                style="${microWriteOpen ? 'background:var(--card);color:var(--muted);' : 'background:var(--accent-soft);color:var(--accent-hover);'}">
                ${microWriteOpen ? '收合寫作區' : (isA2Plus ? '展開 1 句仿寫' : '展開微寫作')}
              </button>
            </div>
            ${microWriteOpen ? (() => {
              const wc = String(microWriteText || '').trim().split(/\s+/).filter(Boolean).length;
              const targetMin = isA2Plus ? 8 : 75;
              const targetMax = isA2Plus ? 22 : 140;
              return `
                <div class="space-y-2.5 pt-2 border-t v5-divider">
                  <div class="p-2.5 rounded-xl text-xs font-en" style="background:var(--card);color:var(--fg-soft);">
                    ${isA2Plus
                      ? `Prompt: Pick 1 useful word/phrase from "<strong>${C().escapeHtml(article.title)}</strong>" and write 1 natural sentence (10–15 words).`
                      : `Prompt: In relation to "<strong>${C().escapeHtml(article.title)}</strong>", discuss one major challenge and explain how individuals or organizations can respond effectively. (80–120 words)`}
                  </div>
                  <textarea rows="${isA2Plus ? '2' : '5'}" oninput="DTReading.setMicroWriteText(this.value)" placeholder="${isA2Plus ? 'Write 1 short sentence (10–15 words)...' : 'Write your 80–120 word IELTS body paragraph here...'}"
                    class="w-full rounded-xl p-3 text-sm font-reading outline-none border border-white/[0.08]"
                    style="background:var(--card);color:var(--fg);">${C().escapeHtml(microWriteText)}</textarea>
                  <div class="flex items-center justify-between gap-2 text-xs">
                    <span class="tabular-nums font-mono" style="color:${wc >= targetMin && wc <= targetMax ? 'var(--success)' : 'var(--muted)'};">目前字數：${wc} words</span>
                    <button onclick="DTReading.submitMicroWrite()" ${microWriteLoading ? 'disabled' : ''} class="btn-press h-9 px-4 rounded-xl text-xs font-semibold disabled:opacity-50"
                      style="background:var(--accent);color:var(--accent-fg);">
                      ${microWriteLoading ? '批改中...' : (isA2Plus ? '送出短句檢查' : '送出 IELTS 批改')}
                    </button>
                  </div>
                  ${microWriteFeedback ? `
                    <div class="p-3.5 rounded-xl space-y-2 text-xs border border-white/[0.06]" style="background:var(--card);">
                      ${!isA2Plus ? `
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <span class="font-bold" style="color:var(--success);">預估參考分數（微段落僅供參考）：Band ${C().escapeHtml(String(microWriteFeedback.band || '-'))}</span>
                          <span class="font-mono text-[11px]" style="color:var(--muted);">TR ${C().escapeHtml(String(microWriteFeedback.tr || '-'))} · CC ${C().escapeHtml(String(microWriteFeedback.cc || '-'))} · LR ${C().escapeHtml(String(microWriteFeedback.lr || '-'))} · GRA ${C().escapeHtml(String(microWriteFeedback.gra || '-'))}</span>
                        </div>
                      ` : `<div class="font-bold" style="color:var(--success);">✓ 短句檢查回饋</div>`}
                      <div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(microWriteFeedback.comment_zh || '')}</div>
                      ${microWriteFeedback.upgraded_sentence ? `
                        <div class="p-2.5 rounded-lg space-y-1" style="background:var(--elevated);">
                          <div class="text-[11px] font-semibold" style="color:var(--accent-hover);">${isA2Plus ? '更道地說法示範：' : '高分改寫示範：'}</div>
                          <div class="font-en" style="color:var(--fg);">${C().escapeHtml(microWriteFeedback.upgraded_sentence)}</div>
                        </div>
                      ` : ''}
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
            <button onclick="DTReading.backToLanding()" class="btn-press w-full py-3.5 rounded-2xl text-sm font-semibold"
              style="background: var(--accent); color: var(--accent-fg);">← 完成精讀・返回生成新文章</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderXrayDissectionCard(x) {
    const { entryMode, aiTrack, aiLevel, topicPref, customKeyword, customSimplify, article, isDailyCustom, scaffoldMode, stage1ZhBlurred, peekedSentenceIdx, shownNatZhIdx, activeSentenceGloss, ttsReaderActive, ttsReaderPaused, ttsReaderIdx, ttsReaderRate, stage, elapsedSec, lastWPM, userAnswers, quizSubmitted, activeEvidence, r2sFeedback, r2sModelsUnlocked, r2sChecklist, recallInputs, recallResults, showStage1Zh, stage1ZhLoading, pureReadingMode, highlightCollocations, xrayModeOn, expandedXrayKey, xrayImitation, activeGlossaryIdx, chunkPacerMode, pacerRunning, pacerIdx, pacerWpm, evidenceFirstMode, clickedParas, xrayRevealed, microWriteOpen, microWriteText, microWriteFeedback, microWriteLoading, paraZhHelp, zhHelpCount, isGenerating, genError, genElapsedSec, strategyFlashAnswers, strategyFlashSubmitted } = ctx.getRenderState();
    const roleStyles = {
      core: 'background: var(--core-bg); color: var(--core-fg);',
      modifier: 'background: var(--mod-bg); color: var(--mod-fg);',
      connector: 'background: var(--conn-bg); color: var(--conn-fg);'
    };
    const gTag = x.grammar_tag || C().inferGrammarTag(x.grammar_tip_zh, x.original_sentence);
    const isSaved = (C().hasGrammarVaultItem && C().hasGrammarVaultItem(x.original_sentence))
      || (C().getState().words || []).some(w => w.normKey === C().normalizeKey(x.original_sentence));
    const imit = xrayImitation[x.idx] || null;
    const examples = (Array.isArray(x.portable_examples) && x.portable_examples.length)
      ? x.portable_examples
      : (Array.isArray(x.real_life_examples) ? x.real_life_examples : []);
    const evo = (x.sentence_evolution && typeof x.sentence_evolution === 'object') ? x.sentence_evolution : null;
    const evoSteps = Array.isArray(evo?.upgrade_steps_zh) ? evo.upgrade_steps_zh : [];
    const sentVocab = Array.isArray(x.sentence_vocab) ? x.sentence_vocab : [];
    const isXrayRevealed = xrayRevealed.has(x.idx);
    const origSent = String(x.original_sentence || '').trim();
    const hasCoachDiag = Boolean(x.why_used_zh || x.anti_literal_tip_zh || x.grammar_tip_zh);
    return `
      <div class="space-y-3.5 fade-in">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            ${gTag ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent);">${C().escapeHtml(gTag)}</span>` : ''}
            ${x.is_familiar_reappearance ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold" style="background:var(--warning-bg);color:var(--warning);">✨ 熟面孔重現</span>` : ''}
            ${x.formula ? `<span class="font-mono text-[11px] px-2 py-0.5 rounded-md" style="background:var(--elevated);color:var(--accent-hover);">${C().escapeHtml(x.formula)}</span>` : ''}
            ${C().renderGrammarNodeBadges ? C().renderGrammarNodeBadges(x.grammar_node_id ? [x.grammar_node_id] : (article?.grammar_ids || []).slice(0, 2)) : ''}
          </div>
          <button onclick="DTGrammar.open('lessons'${gTag ? `, '${C().escapeAttr(gTag)}'` : ''})" class="btn-press text-[11px] font-semibold hover:underline" style="color:var(--accent-hover);">
            去文法實驗室深造 →
          </button>
        </div>

        <!-- Unified Collapsible Dissection + Coach Diagnosis Card -->
        <div class="p-3.5 rounded-xl space-y-3 border text-xs" style="background: var(--elevated); border-color: var(--border);">
          ${!isXrayRevealed ? `
            ${origSent ? `<div class="font-reading text-[0.9rem] opacity-90 italic leading-relaxed" style="color:var(--fg);">"${C().escapeHtml(origSent)}"</div>` : ''}
            ${(x.why_used_zh || x.grammar_tip_zh) ? `<div class="font-zh leading-relaxed" style="color:var(--fg-soft);">💡 ${C().escapeHtml(x.why_used_zh || x.grammar_tip_zh)}</div>` : ''}
            <button onclick="DTReading.revealXray(${x.idx})" class="btn-press h-8 px-3.5 rounded-lg text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">
              展開完整拆解與例句 ▾
            </button>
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
              ${evoSteps.length ? `
                <div class="space-y-1 pt-0.5">
                  ${evoSteps.map(st => `<div class="font-zh text-[11.5px]" style="color:var(--fg-soft);">${C().escapeHtml(st)}</div>`).join('')}
                </div>
              ` : ''}
              ${evo.word_order_restore_zh ? `
                <div class="p-2.5 rounded-xl font-zh text-[11.5px]" style="background:rgba(251,191,36,0.08);border:1px solid rgba(251,191,36,0.25);color:var(--warning);">
                  🔄 <strong>語序還原：</strong>${C().escapeHtml(evo.word_order_restore_zh)}
                </div>
              ` : ''}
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
                          <button onclick="DTReading.speakText('${C().escapeAttr(ex.en)}')" class="btn-press px-2 py-0.5 rounded-md inline-flex items-center gap-1 text-[11px]" style="color:var(--accent);" aria-label="朗讀例句">
                            ${C().icon('volume', 'w-3 h-3')}<span>朗讀</span>
                          </button>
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
            <input id="xray-imit-input-${x.idx}" type="text" value="${C().escapeAttr(imit?.text || '')}"
              placeholder="換個自己的生活或職場情境仿寫一句..."
              class="flex-1 min-w-0 rounded-xl px-3 py-2 text-xs font-en outline-none border"
              style="background:var(--card);color:var(--fg);border-color:var(--border);" />
            <button type="button" onclick="DTReading.micXrayImitation(${x.idx})" class="btn-press px-2.5 py-2 rounded-xl text-xs font-semibold shrink-0"
              style="background:var(--card);color:var(--fg-soft);" title="語音輸入">🎙️</button>
            <button id="btn-xray-imit-${x.idx}" type="button" onclick="DTReading.submitXrayImitation(${x.idx})" class="btn-press px-3 py-2 rounded-xl text-xs font-semibold shrink-0"
              style="background:var(--accent);color:var(--accent-fg);">批改</button>
          </div>
          ${imit?.feedback ? `
            <div class="p-2.5 rounded-xl space-y-1.5" style="background:var(--card);">
              ${imit.feedback.grammar_fix_zh ? `<div class="font-zh leading-relaxed" style="color:var(--fg-soft);">📐 <strong>文法檢核：</strong>${C().escapeHtml(imit.feedback.grammar_fix_zh)}</div>` : ''}
              ${imit.feedback.contrast_tension_zh ? `<div class="font-zh leading-relaxed" style="color:var(--fg-soft);">⚖️ <strong>邏輯張力：</strong>${C().escapeHtml(imit.feedback.contrast_tension_zh)}</div>` : ''}
              ${imit.feedback.anti_literal_fix_zh ? `<div class="font-zh leading-relaxed" style="color:var(--warning);">🛡️ <strong>反直譯診斷：</strong>${C().escapeHtml(imit.feedback.anti_literal_fix_zh)}</div>` : ''}
              ${imit.feedback.natural ? `<div class="font-en font-semibold leading-snug" style="color:var(--success);">✓ ${C().escapeHtml(imit.feedback.natural)}</div>` : ''}
              ${imit.feedback.tip ? `<div class="font-zh text-[11px] leading-relaxed" style="color:var(--muted);">💡 ${C().escapeHtml(imit.feedback.tip)}</div>` : ''}
              <button type="button" onclick="DTReading.saveImitationToSRS(${x.idx})" class="btn-press mt-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                style="background:var(--accent-soft);color:var(--accent-hover);">+ 收入錯句複習池</button>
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

  return {
    render,
    renderLanding,
    splitIntoSenseChunks,
    renderPreReadMapCard,
    renderStage1,
    renderParagraphWithEvidence,
    renderStage2,
    renderStage3,
    renderXrayDissectionCard
  };
};
