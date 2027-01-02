/* ============================================================================
   DTListening Sub-module: renderS1S2 — Setup, Pre-Read (Stage 1) & One-Take (Stage 2) UI
   ============================================================================ */
window.__DTListeningModules = window.__DTListeningModules || {};
window.__DTListeningModules.renderS1S2 = (ctx) => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;

  function getRemainingTtsCount() {
    return V().getRemainingTtsCount ? V().getRemainingTtsCount() : 0;
  }

  function renderUpgradeAudioBtn() {
    const st = ctx.getRenderState();
    const speakerKeys = Object.keys(st.pack?.speakers || {});
    if (speakerKeys.length !== 2 || (st.pack?.segments || []).length < 2) return '';
    if (st.isGeminiCached) {
      return `<span class="inline-flex items-center gap-1.5 text-[12px] font-semibold whitespace-nowrap" style="color:var(--success);">${C().icon('check', 'w-3.5 h-3.5')}<span>真人音質已就緒（重播 0 額度）</span></span>`;
    }
    if (!C().getApiKey()) return '';
    if (!V().isGeminiTTSEnabled('listening')) {
      return `<span class="text-[12px] font-medium whitespace-nowrap" style="color:var(--muted);">今日真人額度已用盡（系統語音）</span>`;
    }
    const rem = getRemainingTtsCount();
    if (st.isUpgradingAudio) {
      return `
        <div class="inline-flex items-center gap-2">
          <span id="btn-listen-tts-upgrade" class="text-[12px] font-medium whitespace-nowrap" style="color:var(--accent-hover);">生成真人音軌中 ${st.ttsElapsedSec}s</span>
          <button id="btn-listen-tts-cancel" onclick="DTListening.cancelTtsUpgrade()" class="btn-press text-[12px] font-semibold whitespace-nowrap hover:underline" style="color:var(--error);">取消</button>
        </div>
      `;
    }
    return `
      <button id="btn-listen-tts-upgrade" onclick="DTListening.upgradeToGeminiAudio()" class="btn-press h-8 px-2 rounded-lg text-[12px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 hover:bg-white/[0.06] transition-colors" style="color:var(--accent-hover);">
        ${C().icon('sparkles', 'w-3.5 h-3.5')}<span>升級真人語音 (剩 ${rem} 次)</span>
      </button>
    `;
  }

  function renderTtsErrorBanner() {
    const st = ctx.getRenderState();
    if (!st.ttsError) return '';
    return C().renderApiErrorBanner(st.ttsError, {
      onRetry: 'DTListening.upgradeToGeminiAudio()',
      onFallback: 'DTListening.startStage2Playback(false)',
      fallbackLabel: '改用系統語音'
    });
  }

  function renderClickableStem(prefixKey, text, allowClick = true) {
    const st = ctx.getRenderState();
    return String(text ?? '').split(/(\s+)/).map((tok, i) => {
      if (/^\s+$/.test(tok)) return tok;
      const k = `${prefixKey}_${i}`;
      const on = !!st.highlightedStems[k];
      if (!allowClick && !on) return C().escapeHtml(tok);
      return `<span ${allowClick ? `onclick="DTListening.toggleStemWord('${k}')"` : ''} class="${allowClick ? 'cursor-pointer' : ''} rounded px-0.5 transition-colors" style="${on ? 'background: var(--accent-soft); color: var(--accent); font-weight: 600;' : ''}">${C().escapeHtml(tok)}</span>`;
    }).join('');
  }

  function renderQuestionsBlock(interactiveAnswer, allowHighlight) {
    const st = ctx.getRenderState();
    const { pack, userAnswers } = st;
    if (ctx.helpers.isMcQuestionPack(pack)) {
      return (pack.toeic_questions || []).map(q => `
        <div class="py-4 border-b last:border-b-0 space-y-2.5 text-left" style="border-color: var(--border);">
          <div class="font-en text-base md:text-[1.0625rem] font-semibold leading-[1.6] text-left" style="color: var(--fg);">
            <span class="tabular-nums mr-1.5 font-bold" style="color: var(--muted);">${C().escapeHtml(q.q_id)}</span>
            ${renderClickableStem(q.q_id, q.question, allowHighlight)}
          </div>
          <div class="divide-y" style="border-top: 1px solid var(--border); border-bottom: 1px solid var(--border);">
            ${q.options.map(opt => {
              const sel = userAnswers[q.q_id] === opt;
              return `<button ${interactiveAnswer ? '' : 'disabled'} onclick="DTListening.setAns('${C().escapeAttr(q.q_id)}','${C().escapeAttr(opt)}')" class="btn-press w-full text-left px-3 py-3 font-en text-[0.95rem] md:text-base leading-snug transition-colors" style="border-color: var(--border); ${sel ? 'background: var(--accent-soft); color: var(--accent); font-weight: 600;' : 'background: transparent; color: var(--fg-soft);'}">${C().escapeHtml(opt)}</button>`;
            }).join('')}
          </div>
        </div>
      `).join('');
    }
    const notes = pack.ielts_notes || { topic_heading: pack.title, bullets: [] };
    return `
      <div class="py-2 space-y-4 text-left">
        <div class="font-en text-base md:text-[1.0625rem] font-bold" style="color: var(--fg);">${C().escapeHtml(notes.topic_heading)}</div>
        <ul class="space-y-4 text-base md:text-[1.0625rem] font-en leading-[1.7]" style="color: var(--fg-soft);">
          ${notes.bullets.map(b => `
            <li class="flex flex-wrap items-baseline gap-1.5">
              <span class="text-sm mr-1" style="color:var(--muted);">•</span>
              <span>${renderClickableStem(b.b_id + '_p', b.prefix, allowHighlight)}</span>
              ${interactiveAnswer
                ? `<input type="text" value="${C().escapeAttr(userAnswers[b.b_id] || '')}" oninput="DTListening.setAns('${C().escapeAttr(b.b_id)}', this.value)" placeholder="${C().escapeAttr(b.b_id)}" class="cloze-input font-en text-[0.9375rem] md:text-base mx-1" />`
                : `<span class="px-2 py-0.5 rounded-md text-sm mx-1 border" style="border-color:var(--border-strong);color:var(--fg);">[ ${C().escapeHtml(b.b_id)} ]</span>`}
              <span>${renderClickableStem(b.b_id + '_s', b.suffix, allowHighlight)}</span>
            </li>
          `).join('')}
        </ul>
      </div>
    `;
  }

  function renderStage1PreRead() {
    const st = ctx.getRenderState();
    const { pack } = st;
    const pct = Math.max(0, Math.round((st.preCountdown / Math.max(1, st.preTotalSec)) * 100));
    const canGemini = V().isGeminiTTSEnabled('listening');
    const rem = getRemainingTtsCount();
    const castPreview = Object.values(pack.speakers || {}).map(sp => sp.casting?.accent_label || sp.accent_label || '🌐').join(' × ');
    return `
      <div class="space-y-2.5 sm:space-y-4">
        <div class="v5-card overflow-hidden">
          <div class="w-full h-1" style="background: var(--elevated);">
            <div id="pre-read-bar" class="h-full transition-all duration-1000 ease-linear" style="width: ${pct}%; background: var(--accent);"></div>
          </div>
          <div class="p-3.5 sm:p-6 space-y-2.5 sm:space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
              <div class="space-y-0.5 min-w-0">
                <div class="text-xs sm:text-[13px] flex items-center gap-1.5 flex-wrap" style="color: var(--muted);">
                  <span>先看題 · <span id="pre-read-sec" class="tabular-nums font-semibold" style="color: var(--fg);">${st.preCountdown}</span>s</span>
                  ${castPreview ? `<span>· ${C().escapeHtml(castPreview)}</span>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="font-en text-base sm:text-xl font-bold text-left leading-snug line-clamp-2" style="color: var(--fg);">${C().escapeHtml(pack.title)}</h2>
                  ${C().renderFallbackBadge?.(pack) || ''}
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                ${st.isGeminiCached ? `
                  <button onclick="DTListening.startStage2Playback(true)" class="btn-press h-9 sm:h-10 px-3 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5" style="background: var(--accent); color: var(--accent-fg);">
                    ${C().icon('play', 'w-3.5 h-3.5')}<span>播放真人版（0 額度）</span>
                  </button>
                ` : `
                  <button onclick="DTListening.startStage2Playback(false)" class="btn-press h-9 sm:h-10 px-3 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]" style="color: var(--fg);">
                    ${C().icon('play', 'w-3.5 h-3.5')}<span>開始播放</span>
                  </button>
                  ${canGemini ? `<button onclick="DTListening.startStage2Playback(true)" class="btn-press h-9 sm:h-10 px-3 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5" style="background: var(--accent); color: var(--accent-fg);">${C().icon('sparkles', 'w-3.5 h-3.5')}<span>真人音質 (剩 ${rem})</span></button>` : ''}
                `}
              </div>
            </div>
            <div>
              <div class="hidden sm:flex flex-wrap items-center gap-1.5 mb-3">
                <span class="text-[11px] font-medium mr-1" style="color:var(--muted);">考點預判：</span>
                ${['人/身分', '時間/數字', '原因/動作', '轉折結果'].map(tag => {
                  const on = !!st.stage1Predictions[tag];
                  return `<button onclick="DTListening.togglePrediction('${C().escapeAttr(tag)}')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors" style="${on ? 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);' : 'background:var(--elevated);color:var(--muted);border:1px solid transparent;'}">${C().escapeHtml(tag)}</button>`;
                }).join('')}
              </div>
              ${renderQuestionsBlock(false, true)}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderStage2OneTake() {
    const st = ctx.getRenderState();
    const canPause = st.practicePauseMode || st.pauseUsedCount < 1 || st.isPaused;
    const pct = Math.max(4, Math.round(((st.currentSegIdx || 1) / Math.max(1, st.totalSegs)) * 100));
    return `
      <div class="space-y-4">
        <div class="v5-card p-5 sm:p-6 space-y-4">
          <div class="rounded-2xl overflow-hidden border border-white/[0.06]" style="background:var(--elevated);">
            <div class="relative min-h-[68px] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div class="min-w-0 flex items-center gap-2.5">
                <span class="w-2.5 h-2.5 rounded-full shrink-0 ${st.isPaused ? '' : 'animate-pulse'}" style="background:${st.isPaused ? 'var(--muted)' : 'var(--accent)'};"></span>
                <div class="min-w-0 flex-1">
                  <div id="listen-seg-progress" class="tabular-nums text-xs font-semibold truncate" style="color: var(--fg);">
                    ${st.isPaused ? `已暫停 · 第 ${st.currentSegIdx || 1} / ${st.totalSegs} 段` : `播放中：第 ${st.currentSegIdx || 1} / ${st.totalSegs} 段`}
                  </div>
                  <div class="text-[11px] truncate" style="color:var(--muted);">${st.useGeminiAudio ? '真人雙人音檔' : '系統語音'} · ${st.practicePauseMode ? '練習模式' : '實戰模式'}</div>
                </div>
              </div>
              <div class="flex items-center justify-end gap-1.5 shrink-0">
                <button id="btn-listen-pause" onclick="DTListening.togglePauseStage2()" ${canPause ? '' : 'disabled'} class="btn-press h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40" style="${st.isPaused ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--card);color:var(--fg);border:1px solid rgba(255,255,255,0.1);'}">
                  ${st.isPaused ? `${C().icon('play', 'w-3.5 h-3.5')}<span>繼續</span>` : `${C().icon('pause', 'w-3.5 h-3.5')}<span>${st.practicePauseMode ? '暫停' : '暫停 (1次)'}</span>`}
                </button>
                <button onclick="DTListening.startStage2Playback()" title="重頭來過" aria-label="重頭來過" class="btn-press w-9 h-9 rounded-xl inline-flex items-center justify-center bg-white/[0.05] hover:bg-white/[0.1]" style="color: var(--muted);">${C().icon('reset', 'w-4 h-4')}</button>
                <button onclick="DTListening.submitStage2()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap" style="background: var(--accent); color: var(--accent-fg);">交卷對答案</button>
              </div>
              <div class="absolute bottom-0 left-0 right-0 h-[2px] bg-white/[0.06]"><div id="listen-seg-bar" class="h-full transition-all duration-300" style="width: ${pct}%; background: var(--accent);"></div></div>
            </div>
            <div class="px-3.5 py-2 flex items-center justify-between gap-2" style="border-top: 1px solid rgba(255,255,255,0.06);">
              <span class="text-[11px]" style="color:var(--muted);">一鏡到底作答中</span>
              ${renderUpgradeAudioBtn()}
            </div>
          </div>
          ${renderTtsErrorBanner()}
          <div>${renderQuestionsBlock(true, false)}</div>
        </div>
      </div>
    `;
  }

  function render() {
    const st = ctx.getRenderState();
    const root = document.getElementById('view-listening');
    if (!root || root.classList.contains('hidden')) return;
    if (st.pack && st.pack._examLong && st.stage > 0) { root.innerHTML = ctx.renderExamLong(); return; }

    if (!st.pack || st.stage === 0) {
      const effectiveSetupMode = st.setupMode || (C().getApiKey() ? 'ai' : 'quick');
      if (!st.setupMode) ctx.setSetupMode(effectiveSetupMode);
      const curPace = C().getState().listeningPace || 'normal';
      const geminiTtsOn = V().isGeminiTTSEnabled();
      const paceRowHtml = `
        <div class="flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <div class="flex items-center gap-2">
            <span style="color: var(--muted);">語速偏好</span>
            <div class="inline-flex rounded-full bg-white/[0.05] p-1">
              ${[{ id: 'slow', lbl: '清晰偏慢' }, { id: 'normal', lbl: '自然常速' }, { id: 'fast', lbl: '實戰微快' }].map(p => `<button onclick="DTListening.setPace('${p.id}')" class="btn-press h-9 px-3 rounded-full text-[13px] font-medium whitespace-nowrap" style="${curPace === p.id ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">${p.lbl}</button>`).join('')}
            </div>
          </div>
          <span class="px-3 h-8 inline-flex items-center rounded-full text-[12px] font-medium whitespace-nowrap" style="${geminiTtsOn ? 'background:var(--chunk-soft);color:var(--chunk-fg);' : 'background:rgba(255,255,255,0.06);color:var(--muted);'}">${geminiTtsOn ? '✨ Gemini 3.8 真人多國口音' : '系統語音（設定 API Key 解鎖真人音質）'}</span>
        </div>
      `;

      const recentList = C().getRecentHistory('listening');
      const recentHtml = recentList.length ? `
        <div id="listen-history-section" class="v5-card p-4 sm:p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-1 text-[13px]">
            <span class="font-semibold inline-flex items-center gap-1.5" style="color:var(--fg-soft);">${C().icon('history', 'w-4 h-4')}<span>精聽歷史紀錄（共 ${recentList.length} 篇）</span></span>
            <span style="color:var(--muted);">已快取音檔不扣額度</span>
          </div>
          <div class="grid grid-cols-1 gap-2 text-[13px]">
            ${recentList.map(rec => `
              <div class="rounded-xl bg-white/[0.04] hover:bg-white/[0.07] transition px-3 py-2 flex items-center justify-between gap-2 ${rec.pinned ? 'ring-1 ring-amber-400/35' : ''}">
                <button onclick="DTListening.loadRecent('${C().escapeAttr(rec.id)}')" class="flex-1 min-w-0 text-left space-y-0.5 py-1 hover:opacity-95">
                  <div class="flex items-center gap-1.5 text-[12px]" style="color:var(--muted);">
                    <span>${C().escapeHtml(rec.track)} · ${C().escapeHtml(rec.level)}</span>
                    <span class="tabular-nums">${C().escapeHtml(rec.savedAt)}</span>
                    ${rec._examLong ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">🎧 長篇聽力</span>` : ''}
                    ${rec.hasAudio ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--success-bg);color:var(--success);">真人音質</span>` : ''}
                  </div>
                  <div class="font-semibold truncate" style="color:var(--fg);">${C().escapeHtml(rec.title)}</div>
                </button>
                <div class="flex items-center gap-0.5 shrink-0">
                  <button onclick="DTListening.togglePinRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-10 grid place-items-center rounded-xl" style="color:${rec.pinned ? 'var(--warning)' : 'var(--muted)'};" title="${rec.pinned ? '取消置頂' : '置頂保留'}">${rec.pinned ? C().icon('starFilled', 'w-4 h-4') : C().icon('star', 'w-4 h-4')}</button>
                  <button onclick="DTListening.deleteRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-10 grid place-items-center rounded-xl" style="color:var(--muted);" title="刪除此紀錄">${C().icon('trash', 'w-4 h-4')}</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : '';

      const hasKey = Boolean(C().getApiKey());
      root.innerHTML = `
        <div class="${recentList.length ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start' : 'max-w-3xl mx-auto'}">
          <div class="v5-card p-5 sm:p-6 space-y-5 ${recentList.length ? 'lg:col-span-7' : ''}">
            <div class="space-y-1">
              <div class="text-[13px] font-medium" style="color: var(--muted);">多口音精聽 · 實戰與日常</div>
              <h2 class="text-xl font-bold text-balance">選擇今天的聽力練習</h2>
              <p class="text-[13px] sm:text-sm" style="color: var(--muted);">先看題 15 秒劃重點 → 一鏡到底實戰 → 逐段語感解析與選角揭曉</p>
            </div>
            <div class="space-y-4">
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[13px]">
                ${[
                  { id: 'TOEIC', title: 'TOEIC Part 3–4', sub: '約 1 分鐘 · 看題 15 秒 · 3 題選擇' },
                  { id: 'IELTS', title: 'IELTS Sec 3–4', sub: '3–4 分鐘 · 看題 25 秒 · 筆記填空' },
                  { id: 'CASUAL', title: '一般口語／Podcast', sub: '短中長自選 · 連音與片語聽寫' }
                ].map(t => `<button onclick="DTListening.setTrack('${t.id}')" class="btn-press p-3.5 rounded-xl text-left space-y-1 transition" style="${st.examTrack === t.id ? 'background:var(--accent-soft);color:var(--fg);box-shadow:inset 0 0 0 1px rgba(167,139,250,0.4);' : 'background:rgba(255,255,255,0.04);color:var(--muted);'}"><div class="font-bold text-sm" style="color:${st.examTrack === t.id ? 'var(--accent-hover)' : 'var(--fg)'};">${t.title}</div><div>${t.sub}</div></button>`).join('')}
              </div>
              ${st.examTrack === 'CASUAL' ? `
                <div class="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span style="color: var(--muted);">口語對話長度</span>
                  <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                    ${[{ id: 'short', lbl: '短 (~30s)' }, { id: 'medium', lbl: '中 (~60s)' }, { id: 'long', lbl: '長 (~2分)' }].map(len => `<button onclick="DTListening.setCasualLength('${len.id}')" class="btn-press h-9 px-3 rounded-full text-[13px] font-medium" style="${st.casualLength === len.id ? 'background:var(--card);color:var(--accent-hover);' : 'color:var(--muted);'}">${len.lbl}</button>`).join('')}
                  </div>
                </div>
              ` : ''}
              <div class="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <div class="flex items-center gap-2">
                  <span style="color: var(--muted);">難度</span>
                  <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                    ${['A2+','B1','B2','C1'].map(l => `<button onclick="DTListening.setLevel('${l}')" class="btn-press h-9 px-3 rounded-full text-[13px] font-medium whitespace-nowrap" style="${st.examLevel === l ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">${l}</button>`).join('')}
                  </div>
                </div>
              </div>
              ${!hasKey ? `<div class="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]" style="background:var(--warning-bg);color:var(--warning);"><span>🔒 尚未設定 Gemini API Key：主題與關鍵字客製出題需連線 AI 才能生成。</span><button onclick="DTApp.openDrawer()" class="btn-press h-8 px-3 rounded-lg font-semibold whitespace-nowrap" style="background:var(--card);color:var(--fg);">⚙ 前往設定</button></div>` : ''}
              <details class="rounded-2xl p-3.5 border border-white/[0.06]" style="background:var(--elevated);">
                <summary class="text-xs font-semibold cursor-pointer select-none flex items-center justify-between" style="color:var(--fg-soft);"><span>⚙ 進階設定（語速／實戰模式／自訂靈感）</span><span class="text-[11px]" style="color:var(--muted);">點擊展開</span></summary>
                <div class="pt-3 space-y-3">
                  <button onclick="DTListening.togglePracticeMode()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-medium" style="${st.practicePauseMode ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:rgba(255,255,255,0.05);color:var(--muted);'}">${st.practicePauseMode ? '✓ 練習模式（可隨時暫停）' : '實戰模式（允許暫停 1 次）'}</button>
                  ${paceRowHtml}
                  ${C().renderDiversityControls ? C().renderDiversityControls('listening') : ''}
                </div>
              </details>
              ${st.genError ? C().renderApiErrorBanner(st.genError, { onRetry: 'DTListening.generateExamListening()', onHistory: recentList.length ? 'DTListening.scrollToHistory()' : '' }) : ''}
              ${hasKey ? (st.isGenerating ? `
                <div class="rounded-2xl p-4 space-y-3 border border-white/[0.08]" style="background:var(--elevated);">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0"><span class="w-2 h-2 rounded-full animate-pulse shrink-0" style="background:var(--accent);"></span><span id="listen-gen-wait-text" class="text-sm font-medium truncate" style="color:var(--fg);">${C().escapeHtml(C().getWaitingStageText(st.genElapsedSec, 'listening'))}</span></div>
                    <span id="listen-gen-elapsed" class="text-xs font-mono tabular-nums shrink-0" style="color:var(--muted);">${st.genElapsedSec}s</span>
                  </div>
                  <div class="flex items-center justify-end"><button id="btn-cancel-gen-listen" onclick="DTListening.cancelGeneration()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]" style="color: var(--fg-soft);">${C().icon('close', 'w-3.5 h-3.5')}<span>取消生成</span></button></div>
                </div>
              ` : `<button id="btn-gen-long-listen" onclick="DTListening.generateExamListening()" class="btn-press w-full h-12 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2" style="background: var(--accent); color: var(--accent-fg);">${C().icon('sparkles', 'w-4 h-4')}<span>生成全新聽力對話與測驗</span></button>`) : `
                <button onclick="DTApp.openDrawer()" class="btn-press w-full h-12 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2" style="background: rgba(255,255,255,0.08); color: var(--fg);">${C().icon('key', 'w-4 h-4')}<span>設定 Gemini API Key 後解鎖 AI 客製出題</span></button>
              `}
            </div>
          </div>
          ${recentList.length ? `<div class="lg:col-span-5">${recentHtml}</div>` : ''}
        </div>
      `;
      return;
    }

    const brief = st.pack._scene_brief || (st.pack._scene_card ? [st.pack._scene_card.relationship, st.pack._scene_card.friction_or_goal].filter(Boolean).join(' ｜ ') : '');
    const topBar = `
      <div class="flex flex-wrap items-center justify-between gap-2.5 text-[13px] mb-4">
        <div class="flex items-center gap-2">
          <button onclick="DTListening.backToSetup()" class="btn-press h-10 px-3.5 rounded-xl font-semibold bg-white/[0.06] hover:bg-white/[0.1]" style="color: var(--fg);">← 返回選單</button>
          <button onclick="DTListening.restartPack()" class="btn-press h-10 px-3.5 rounded-xl font-medium bg-white/[0.04] hover:bg-white/[0.08]" style="color: var(--fg-soft);">重聽這篇</button>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="px-3 h-8 inline-flex items-center rounded-full bg-white/[0.06] text-[13px]" style="color: var(--muted);">${st.pack.track === 'CASUAL' ? '一般口語' : C().escapeHtml(st.pack.track)} · ${C().escapeHtml(st.pack.level)}</span>
          ${st.pack.register_tone ? `<span class="px-3 py-1 rounded-full text-[12px] font-medium" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(st.pack.register_tone)}</span>` : ''}
        </div>
      </div>
      ${brief ? `<div class="mb-3 px-3 py-1.5 rounded-xl text-[12px]" style="background:var(--elevated);color:var(--muted);">🎭 ${C().escapeHtml(brief)}</div>` : ''}
    `;

    if (st.stage === 1) root.innerHTML = topBar + renderStage1PreRead();
    else if (st.stage === 2) root.innerHTML = topBar + renderStage2OneTake();
    else {
      const missionBarHtml = C().renderGrammarMissionBar ? C().renderGrammarMissionBar('DTListening.clearGrammarMission()') : '';
      root.innerHTML = (missionBarHtml ? `<div class="mb-3">${missionBarHtml}</div>` : '') + topBar + ctx.renderStage3Xray();
    }
  }

  return {
    render, renderClickableStem, renderQuestionsBlock, getRemainingTtsCount,
    renderUpgradeAudioBtn, renderTtsErrorBanner, renderStage1PreRead, renderStage2OneTake
  };
};
