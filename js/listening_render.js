/* ============================================================================
   DTListening Sub-module: render — Stage 1–3 & Questions HTML Templates
   ============================================================================ */
window.__DTListeningModules = window.__DTListeningModules || {};
window.__DTListeningModules.render = (ctx) => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;

  function render() {
    const { setupMode, examTrack, examLevel, casualLength, topicPref, customKeyword, practicePauseMode, pack, stage, preCountdown, preTotalSec, highlightedStems, currentSegIdx, totalSegs, userAnswers, postBufferSec, isPaused, pauseUsedCount, showSignpost, showTrap, showParaphrase, playingSegId, part5MicroQuizState, stage1Predictions, revealedSegs, zhRevealedSegs, segLastRate, segDiagDone, realLifeRevealed, dictationSegIdx, dictationInput, dictationResult, clozeInputs, clozeResults, expandedInsights, selectedSegVocab, openSegMenuId, stage3SubTab, useGeminiAudio, isGeminiCached, isUpgradingAudio, ttsError, ttsElapsedSec, isGenerating, genError, genElapsedSec } = ctx.getRenderState();
    const root = document.getElementById('view-listening');
    if (!root || root.classList.contains('hidden')) return;

    if (pack && pack._examLong && stage > 0) {
      root.innerHTML = ctx.renderExamLong();
      return;
    }

    if (!pack || stage === 0) {
      const effectiveSetupMode = setupMode || (C().getApiKey() ? 'ai' : 'quick');
      if (!setupMode) ctx.setSetupMode(effectiveSetupMode);
      const curPace = C().getState().listeningPace || 'normal';
      const geminiTtsOn = V().isGeminiTTSEnabled();
      const paceRowHtml = `
        <div class="flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <div class="flex items-center gap-2">
            <span style="color: var(--muted);">語速偏好</span>
            <div class="inline-flex rounded-full bg-white/[0.05] p-1">
              ${[
                { id: 'slow', lbl: '清晰偏慢' },
                { id: 'normal', lbl: '自然常速' },
                { id: 'fast', lbl: '實戰微快' }
              ].map(p => `
                <button onclick="DTListening.setPace('${p.id}')" class="btn-press h-9 px-3 rounded-full text-[13px] font-medium whitespace-nowrap"
                  style="${curPace === p.id ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">${p.lbl}</button>
              `).join('')}
            </div>
          </div>
          <span class="px-3 h-8 inline-flex items-center rounded-full text-[12px] font-medium whitespace-nowrap"
            style="${geminiTtsOn ? 'background:var(--chunk-soft);color:var(--chunk-fg);' : 'background:rgba(255,255,255,0.06);color:var(--muted);'}">
            ${geminiTtsOn ? '✨ Gemini 3.8 真人多國口音' : '系統語音（設定 API Key 解鎖真人音質）'}
          </span>
        </div>
      `;

      const recentList = C().getRecentHistory('listening');
      const recentHtml = recentList.length ? `
        <div id="listen-history-section" class="v5-card p-4 sm:p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-1 text-[13px]">
            <span class="font-semibold inline-flex items-center gap-1.5" style="color:var(--fg-soft);">
              ${C().icon('history', 'w-4 h-4')}
              <span>精聽歷史紀錄（共 ${recentList.length} 篇）</span>
            </span>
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
                  <button onclick="DTListening.togglePinRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-10 grid place-items-center rounded-xl"
                    style="color:${rec.pinned ? 'var(--warning)' : 'var(--muted)'};" title="${rec.pinned ? '取消置頂' : '置頂保留'}" aria-label="${rec.pinned ? '取消置頂' : '置頂保留'}">
                    ${rec.pinned ? C().icon('starFilled', 'w-4 h-4') : C().icon('star', 'w-4 h-4')}
                  </button>
                  <button onclick="DTListening.deleteRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-10 grid place-items-center rounded-xl"
                    style="color:var(--muted);" title="刪除此紀錄" aria-label="刪除此紀錄">${C().icon('trash', 'w-4 h-4')}</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : '';

      root.innerHTML = `
        <div class="${recentList.length ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start' : 'max-w-3xl mx-auto'}">
          <div class="v5-card p-5 sm:p-6 space-y-5 ${recentList.length ? 'lg:col-span-7' : ''}">
            <div class="space-y-1">
              <div class="text-[13px] font-medium" style="color: var(--muted);">多口音精聽 · 實戰與日常</div>
              <h2 class="text-xl font-bold text-balance">選擇今天的聽力練習</h2>
              <p class="text-[13px] sm:text-sm" style="color: var(--muted);">
                先看題 15 秒劃重點 → 一鏡到底實戰 → 逐段語感解析與選角揭曉
              </p>
            </div>

              <div class="space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[13px]">
                  <button onclick="DTListening.setTrack('TOEIC')" class="btn-press p-3.5 rounded-xl text-left space-y-1 transition"
                    style="${examTrack === 'TOEIC' ? 'background:var(--accent-soft);color:var(--fg);box-shadow:inset 0 0 0 1px rgba(167,139,250,0.4);' : 'background:rgba(255,255,255,0.04);color:var(--muted);'}">
                    <div class="font-bold text-sm" style="color:${examTrack === 'TOEIC' ? 'var(--accent-hover)' : 'var(--fg)'};">TOEIC Part 3–4</div>
                    <div>約 1 分鐘 · 看題 15 秒 · 3 題選擇</div>
                  </button>
                  <button onclick="DTListening.setTrack('IELTS')" class="btn-press p-3.5 rounded-xl text-left space-y-1 transition"
                    style="${examTrack === 'IELTS' ? 'background:var(--accent-soft);color:var(--fg);box-shadow:inset 0 0 0 1px rgba(167,139,250,0.4);' : 'background:rgba(255,255,255,0.04);color:var(--muted);'}">
                    <div class="font-bold text-sm" style="color:${examTrack === 'IELTS' ? 'var(--accent-hover)' : 'var(--fg)'};">IELTS Sec 3–4</div>
                    <div>3–4 分鐘 · 看題 25 秒 · 筆記填空</div>
                  </button>
                  <button onclick="DTListening.setTrack('CASUAL')" class="btn-press p-3.5 rounded-xl text-left space-y-1 transition"
                    style="${examTrack === 'CASUAL' ? 'background:var(--accent-soft);color:var(--fg);box-shadow:inset 0 0 0 1px rgba(167,139,250,0.4);' : 'background:rgba(255,255,255,0.04);color:var(--muted);'}">
                    <div class="font-bold text-sm" style="color:${examTrack === 'CASUAL' ? 'var(--accent-hover)' : 'var(--fg)'};">一般口語／Podcast</div>
                    <div>短中長自選 · 連音與片語聽寫</div>
                  </button>
                </div>

                ${examTrack === 'CASUAL' ? `
                  <div class="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <span style="color: var(--muted);">口語對話長度</span>
                    <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                      ${[
                        { id: 'short', lbl: '短 (~30s)' },
                        { id: 'medium', lbl: '中 (~60s)' },
                        { id: 'long', lbl: '長 (~2分)' }
                      ].map(len => `
                        <button onclick="DTListening.setCasualLength('${len.id}')" class="btn-press h-9 px-3 rounded-full text-[13px] font-medium"
                          style="${casualLength === len.id ? 'background:var(--card);color:var(--accent-hover);' : 'color:var(--muted);'}">${len.lbl}</button>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}

                <div class="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <div class="flex items-center gap-2">
                    <span style="color: var(--muted);">難度</span>
                    <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                      ${['A2+','B1','B2','C1'].map(l => `
                        <button onclick="DTListening.setLevel('${l}')" class="btn-press h-9 px-3 rounded-full text-[13px] font-medium whitespace-nowrap"
                          style="${examLevel === l ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">${l}</button>
                      `).join('')}
                    </div>
                  </div>
                </div>

                ${(() => {
                  const hasKey = Boolean(C().getApiKey());
                  return `
                    ${!hasKey ? `
                      <div class="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]" style="background:var(--warning-bg);color:var(--warning);">
                        <span>🔒 尚未設定 Gemini API Key：主題與關鍵字客製出題需連線 AI 才能生成，請先設定 Key 或切回「快速開始」。</span>
                        <button onclick="DTApp.openDrawer()" class="btn-press h-8 px-3 rounded-lg font-semibold whitespace-nowrap" style="background:var(--card);color:var(--fg);">⚙ 前往設定</button>
                      </div>
                    ` : ''}

                    <details class="rounded-2xl p-3.5 border border-white/[0.06]" style="background:var(--elevated);">
                      <summary class="text-xs font-semibold cursor-pointer select-none flex items-center justify-between" style="color:var(--fg-soft);">
                        <span>⚙ 進階設定（語速／實戰模式／自訂靈感）</span>
                        <span class="text-[11px]" style="color:var(--muted);">點擊展開</span>
                      </summary>
                      <div class="pt-3 space-y-3">
                        <button onclick="DTListening.togglePracticeMode()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-medium"
                          style="${practicePauseMode ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:rgba(255,255,255,0.05);color:var(--muted);'}">
                          ${practicePauseMode ? '✓ 練習模式（可隨時暫停）' : '實戰模式（允許暫停 1 次）'}
                        </button>
                        ${paceRowHtml}
                        ${C().renderDiversityControls ? C().renderDiversityControls('listening') : ''}
                      </div>
                    </details>

                    ${genError ? C().renderApiErrorBanner(genError, {
                      onRetry: 'DTListening.generateExamListening()',
                      onHistory: recentList.length ? 'DTListening.scrollToHistory()' : ''
                    }) : ''}

                    ${hasKey ? (isGenerating ? `
                      <div class="rounded-2xl p-4 space-y-3 border border-white/[0.08]" style="background:var(--elevated);">
                        <div class="flex items-center justify-between gap-2">
                          <div class="flex items-center gap-2.5 min-w-0">
                            <span class="w-2 h-2 rounded-full animate-pulse shrink-0" style="background:var(--accent);"></span>
                            <span id="listen-gen-wait-text" class="text-sm font-medium truncate" style="color:var(--fg);">${C().escapeHtml(C().getWaitingStageText(genElapsedSec, 'listening'))}</span>
                          </div>
                          <span id="listen-gen-elapsed" class="text-xs font-mono tabular-nums shrink-0" style="color:var(--muted);">${genElapsedSec}s</span>
                        </div>
                        <div class="flex items-center justify-end">
                          <button id="btn-cancel-gen-listen" onclick="DTListening.cancelGeneration()"
                            class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]"
                            style="color: var(--fg-soft);">
                            ${C().icon('close', 'w-3.5 h-3.5')}
                            <span>取消生成</span>
                          </button>
                        </div>
                      </div>
                    ` : `
                      <button id="btn-gen-long-listen" onclick="DTListening.generateExamListening()"
                        class="btn-press w-full h-12 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
                        style="background: var(--accent); color: var(--accent-fg);">
                        ${C().icon('sparkles', 'w-4 h-4')}
                        <span>生成全新聽力對話與測驗</span>
                      </button>
                    `) : `
                      <button onclick="DTApp.openDrawer()"
                        class="btn-press w-full h-12 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
                        style="background: rgba(255,255,255,0.08); color: var(--fg);">
                        ${C().icon('key', 'w-4 h-4')}
                        <span>設定 Gemini API Key 後解鎖 AI 客製出題</span>
                      </button>
                    `}
                  `;
                })()}
              </div>
          </div>
          ${recentList.length ? `<div class="lg:col-span-5">${recentHtml}</div>` : ''}
        </div>
      `;
      return;
    }

    const topBar = `
      <div class="flex flex-wrap items-center justify-between gap-2.5 text-[13px] mb-4">
        <div class="flex items-center gap-2">
          <button onclick="DTListening.backToSetup()" class="btn-press h-10 px-3.5 rounded-xl font-semibold bg-white/[0.06] hover:bg-white/[0.1]"
            style="color: var(--fg);">← 返回選單</button>
          <button onclick="DTListening.restartPack()" class="btn-press h-10 px-3.5 rounded-xl font-medium bg-white/[0.04] hover:bg-white/[0.08]"
            style="color: var(--fg-soft);">重聽這篇</button>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="px-3 h-8 inline-flex items-center rounded-full bg-white/[0.06] text-[13px]" style="color: var(--muted);">
            ${pack.track === 'CASUAL' ? '一般口語' : C().escapeHtml(pack.track)} · ${C().escapeHtml(pack.level)}
          </span>
          ${pack.register_tone ? `
            <span class="px-3 py-1 rounded-full text-[12px] font-medium" style="background:var(--accent-soft);color:var(--accent-hover);">
              ${C().escapeHtml(pack.register_tone)}
            </span>
          ` : ''}
        </div>
      </div>
      ${(() => {
        const brief = pack._scene_brief || (pack._scene_card ? [pack._scene_card.relationship, pack._scene_card.friction_or_goal].filter(Boolean).join(' ｜ ') : '');
        return brief ? `<div class="mb-3 px-3 py-1.5 rounded-xl text-[12px]" style="background:var(--elevated);color:var(--muted);">🎭 ${C().escapeHtml(brief)}</div>` : '';
      })()}
    `;

    if (stage === 1) {
      root.innerHTML = topBar + renderStage1PreRead();
    } else if (stage === 2) {
      root.innerHTML = topBar + renderStage2OneTake();
    } else {
      const missionBarHtml = C().renderGrammarMissionBar ? C().renderGrammarMissionBar('DTListening.clearGrammarMission()') : '';
      root.innerHTML = (missionBarHtml ? `<div class="mb-3">${missionBarHtml}</div>` : '') + topBar + renderStage3Xray();
    }
  }

  function renderClickableStem(prefixKey, text, allowClick = true) {
    const { setupMode, examTrack, examLevel, casualLength, topicPref, customKeyword, practicePauseMode, pack, stage, preCountdown, preTotalSec, highlightedStems, currentSegIdx, totalSegs, userAnswers, postBufferSec, isPaused, pauseUsedCount, showSignpost, showTrap, showParaphrase, playingSegId, part5MicroQuizState, stage1Predictions, revealedSegs, zhRevealedSegs, segLastRate, segDiagDone, realLifeRevealed, dictationSegIdx, dictationInput, dictationResult, clozeInputs, clozeResults, expandedInsights, selectedSegVocab, openSegMenuId, stage3SubTab, useGeminiAudio, isGeminiCached, isUpgradingAudio, ttsError, ttsElapsedSec, isGenerating, genError, genElapsedSec } = ctx.getRenderState();
    return String(text ?? '').split(/(\s+)/).map((tok, i) => {
      if (/^\s+$/.test(tok)) return tok;
      const k = `${prefixKey}_${i}`;
      const on = !!highlightedStems[k];
      if (!allowClick && !on) return C().escapeHtml(tok);
      return `<span ${allowClick ? `onclick="DTListening.toggleStemWord('${k}')"` : ''} class="${allowClick ? 'cursor-pointer' : ''} rounded px-0.5 transition-colors"
        style="${on ? 'background: var(--accent-soft); color: var(--accent); font-weight: 600;' : ''}">${C().escapeHtml(tok)}</span>`;
    }).join('');
  }

  /* Flat, high-contrast question block (preserves pre-read highlights during Stage 2 playback!) */
  function renderQuestionsBlock(interactiveAnswer, allowHighlight) {
    const { setupMode, examTrack, examLevel, casualLength, topicPref, customKeyword, practicePauseMode, pack, stage, preCountdown, preTotalSec, highlightedStems, currentSegIdx, totalSegs, userAnswers, postBufferSec, isPaused, pauseUsedCount, showSignpost, showTrap, showParaphrase, playingSegId, part5MicroQuizState, stage1Predictions, revealedSegs, zhRevealedSegs, segLastRate, segDiagDone, realLifeRevealed, dictationSegIdx, dictationInput, dictationResult, clozeInputs, clozeResults, expandedInsights, selectedSegVocab, openSegMenuId, stage3SubTab, useGeminiAudio, isGeminiCached, isUpgradingAudio, ttsError, ttsElapsedSec, isGenerating, genError, genElapsedSec } = ctx.getRenderState();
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
              return `<button ${interactiveAnswer ? '' : 'disabled'} onclick="DTListening.setAns('${C().escapeAttr(q.q_id)}','${C().escapeAttr(opt)}')"
                class="btn-press w-full text-left px-3 py-3 font-en text-[0.95rem] md:text-base leading-snug transition-colors"
                style="border-color: var(--border); ${sel ? 'background: var(--accent-soft); color: var(--accent); font-weight: 600;' : 'background: transparent; color: var(--fg-soft);'}">
                ${C().escapeHtml(opt)}
              </button>`;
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
                ? `<input type="text" value="${C().escapeAttr(userAnswers[b.b_id] || '')}" oninput="DTListening.setAns('${C().escapeAttr(b.b_id)}', this.value)"
                     placeholder="${C().escapeAttr(b.b_id)}" class="cloze-input font-en text-[0.9375rem] md:text-base mx-1" />`
                : `<span class="px-2 py-0.5 rounded-md text-sm mx-1 border" style="border-color:var(--border-strong);color:var(--fg);">[ ${C().escapeHtml(b.b_id)} ]</span>`
              }
              <span>${renderClickableStem(b.b_id + '_s', b.suffix, allowHighlight)}</span>
            </li>
          `).join('')}
        </ul>
      </div>
    `;
  }

  function getRemainingTtsCount() {
    return V().getRemainingTtsCount ? V().getRemainingTtsCount() : 0;
  }

  function renderUpgradeAudioBtn() {
    const { setupMode, examTrack, examLevel, casualLength, topicPref, customKeyword, practicePauseMode, pack, stage, preCountdown, preTotalSec, highlightedStems, currentSegIdx, totalSegs, userAnswers, postBufferSec, isPaused, pauseUsedCount, showSignpost, showTrap, showParaphrase, playingSegId, part5MicroQuizState, stage1Predictions, revealedSegs, zhRevealedSegs, segLastRate, segDiagDone, realLifeRevealed, dictationSegIdx, dictationInput, dictationResult, clozeInputs, clozeResults, expandedInsights, selectedSegVocab, openSegMenuId, stage3SubTab, useGeminiAudio, isGeminiCached, isUpgradingAudio, ttsError, ttsElapsedSec, isGenerating, genError, genElapsedSec } = ctx.getRenderState();
    const speakerKeys = Object.keys(pack?.speakers || {});
    if (speakerKeys.length !== 2 || (pack?.segments || []).length < 2) return '';
    if (isGeminiCached) {
      return `<span class="inline-flex items-center gap-1.5 text-[12px] font-semibold whitespace-nowrap" style="color:var(--success);">${C().icon('check', 'w-3.5 h-3.5')}<span>真人音質已就緒（重播 0 額度）</span></span>`;
    }
    if (!C().getApiKey()) return '';
    if (!V().isGeminiTTSEnabled('listening')) {
      return `<span class="text-[12px] font-medium whitespace-nowrap" style="color:var(--muted);">今日真人額度已用盡（系統語音）</span>`;
    }
    const rem = getRemainingTtsCount();
    if (isUpgradingAudio) {
      return `
        <div class="inline-flex items-center gap-2">
          <span id="btn-listen-tts-upgrade" class="text-[12px] font-medium whitespace-nowrap" style="color:var(--accent-hover);">生成真人音軌中 ${ttsElapsedSec}s</span>
          <button id="btn-listen-tts-cancel" onclick="DTListening.cancelTtsUpgrade()"
            class="btn-press text-[12px] font-semibold whitespace-nowrap hover:underline"
            style="color:var(--error);">取消</button>
        </div>
      `;
    }
    return `
      <button id="btn-listen-tts-upgrade" onclick="DTListening.upgradeToGeminiAudio()"
        class="btn-press h-8 px-2 rounded-lg text-[12px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 hover:bg-white/[0.06] transition-colors"
        style="color:var(--accent-hover);">
        ${C().icon('sparkles', 'w-3.5 h-3.5')}
        <span>升級真人語音 (剩 ${rem} 次)</span>
      </button>
    `;
  }

  function renderTtsErrorBanner() {
    const { setupMode, examTrack, examLevel, casualLength, topicPref, customKeyword, practicePauseMode, pack, stage, preCountdown, preTotalSec, highlightedStems, currentSegIdx, totalSegs, userAnswers, postBufferSec, isPaused, pauseUsedCount, showSignpost, showTrap, showParaphrase, playingSegId, part5MicroQuizState, stage1Predictions, revealedSegs, zhRevealedSegs, segLastRate, segDiagDone, realLifeRevealed, dictationSegIdx, dictationInput, dictationResult, clozeInputs, clozeResults, expandedInsights, selectedSegVocab, openSegMenuId, stage3SubTab, useGeminiAudio, isGeminiCached, isUpgradingAudio, ttsError, ttsElapsedSec, isGenerating, genError, genElapsedSec } = ctx.getRenderState();
    if (!ttsError) return '';
    return C().renderApiErrorBanner(ttsError, {
      onRetry: 'DTListening.upgradeToGeminiAudio()',
      onFallback: 'DTListening.startStage2Playback(false)',
      fallbackLabel: '改用系統語音'
    });
  }

  function renderStage1PreRead() {
    const { setupMode, examTrack, examLevel, casualLength, topicPref, customKeyword, practicePauseMode, pack, stage, preCountdown, preTotalSec, highlightedStems, currentSegIdx, totalSegs, userAnswers, postBufferSec, isPaused, pauseUsedCount, showSignpost, showTrap, showParaphrase, playingSegId, part5MicroQuizState, stage1Predictions, revealedSegs, zhRevealedSegs, segLastRate, segDiagDone, realLifeRevealed, dictationSegIdx, dictationInput, dictationResult, clozeInputs, clozeResults, expandedInsights, selectedSegVocab, openSegMenuId, stage3SubTab, useGeminiAudio, isGeminiCached, isUpgradingAudio, ttsError, ttsElapsedSec, isGenerating, genError, genElapsedSec } = ctx.getRenderState();
    const pct = Math.max(0, Math.round((preCountdown / Math.max(1, preTotalSec)) * 100));
    const canGemini = V().isGeminiTTSEnabled('listening');
    const rem = getRemainingTtsCount();
    const castPreview = Object.values(pack.speakers || {}).map(sp => sp.casting?.accent_label || sp.accent_label || '🌐').join(' × ');
    return `
      <div class="space-y-2.5 sm:space-y-4">
        <div class="v5-card overflow-hidden">
          <!-- Thin shrinking countdown progress bar -->
          <div class="w-full h-1" style="background: var(--elevated);">
            <div id="pre-read-bar" class="h-full transition-all duration-1000 ease-linear" style="width: ${pct}%; background: var(--accent);"></div>
          </div>

          <div class="p-3.5 sm:p-6 space-y-2.5 sm:space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
              <div class="space-y-0.5 min-w-0">
                <div class="text-xs sm:text-[13px] flex items-center gap-1.5 flex-wrap" style="color: var(--muted);">
                  <span>先看題 · <span id="pre-read-sec" class="tabular-nums font-semibold" style="color: var(--fg);">${preCountdown}</span>s</span>
                  ${castPreview ? `<span>· ${C().escapeHtml(castPreview)}</span>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="font-en text-base sm:text-xl font-bold text-left leading-snug line-clamp-2" style="color: var(--fg);">${C().escapeHtml(pack.title)}</h2>
                  ${C().renderFallbackBadge?.(pack) || ''}
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                ${isGeminiCached ? `
                  <button onclick="DTListening.startStage2Playback(true)" class="btn-press h-9 sm:h-10 px-3 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5"
                    style="background: var(--accent); color: var(--accent-fg);">
                    ${C().icon('play', 'w-3.5 h-3.5')}
                    <span>播放真人版（0 額度）</span>
                  </button>
                ` : `
                  <button onclick="DTListening.startStage2Playback(false)" class="btn-press h-9 sm:h-10 px-3 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]"
                    style="color: var(--fg);">
                    ${C().icon('play', 'w-3.5 h-3.5')}
                    <span>開始播放</span>
                  </button>
                  ${canGemini ? `
                    <button onclick="DTListening.startStage2Playback(true)" class="btn-press h-9 sm:h-10 px-3 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5"
                      style="background: var(--accent); color: var(--accent-fg);">
                      ${C().icon('sparkles', 'w-3.5 h-3.5')}
                      <span>真人音質 (剩 ${rem})</span>
                    </button>
                  ` : ''}
                `}
              </div>
            </div>
            <div>
              <div class="hidden sm:flex flex-wrap items-center gap-1.5 mb-3">
                <span class="text-[11px] font-medium mr-1" style="color:var(--muted);">考點預判：</span>
                ${['人/身分', '時間/數字', '原因/動作', '轉折結果'].map(tag => {
                  const on = !!stage1Predictions[tag];
                  return `<button onclick="DTListening.togglePrediction('${C().escapeAttr(tag)}')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors"
                    style="${on ? 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);' : 'background:var(--elevated);color:var(--muted);border:1px solid transparent;'}">${C().escapeHtml(tag)}</button>`;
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
    const { setupMode, examTrack, examLevel, casualLength, topicPref, customKeyword, practicePauseMode, pack, stage, preCountdown, preTotalSec, highlightedStems, currentSegIdx, totalSegs, userAnswers, postBufferSec, isPaused, pauseUsedCount, showSignpost, showTrap, showParaphrase, playingSegId, part5MicroQuizState, stage1Predictions, revealedSegs, zhRevealedSegs, segLastRate, segDiagDone, realLifeRevealed, dictationSegIdx, dictationInput, dictationResult, clozeInputs, clozeResults, expandedInsights, selectedSegVocab, openSegMenuId, stage3SubTab, useGeminiAudio, isGeminiCached, isUpgradingAudio, ttsError, ttsElapsedSec, isGenerating, genError, genElapsedSec } = ctx.getRenderState();
    const canPause = practicePauseMode || pauseUsedCount < 1 || isPaused;
    const pct = Math.max(4, Math.round(((currentSegIdx || 1) / Math.max(1, totalSegs)) * 100));
    return `
      <div class="space-y-4">
        <div class="v5-card p-5 sm:p-6 space-y-4">
          <!-- Scheme B Two-Layer Playback Control Card (Zero-shift fixed min-height) -->
          <div class="rounded-2xl overflow-hidden border border-white/[0.06]" style="background:var(--elevated);">
            <div class="relative min-h-[68px] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div class="min-w-0 flex items-center gap-2.5">
                <span class="w-2.5 h-2.5 rounded-full shrink-0 ${isPaused ? '' : 'animate-pulse'}"
                  style="background:${isPaused ? 'var(--muted)' : 'var(--accent)'};"></span>
                <div class="min-w-0 flex-1">
                  <div id="listen-seg-progress" class="tabular-nums text-xs font-semibold truncate" style="color: var(--fg);">
                    ${isPaused ? `已暫停 · 第 ${currentSegIdx || 1} / ${totalSegs} 段` : `播放中：第 ${currentSegIdx || 1} / ${totalSegs} 段`}
                  </div>
                  <div class="text-[11px] truncate" style="color:var(--muted);">
                    ${useGeminiAudio ? '真人雙人音檔' : '系統語音'} · ${practicePauseMode ? '練習模式' : '實戰模式'}
                  </div>
                </div>
              </div>
              <div class="flex items-center justify-end gap-1.5 shrink-0">
                <button id="btn-listen-pause" onclick="DTListening.togglePauseStage2()" ${canPause ? '' : 'disabled'}
                  class="btn-press h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40"
                  style="${isPaused ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--card);color:var(--fg);border:1px solid rgba(255,255,255,0.1);'}">
                  ${isPaused
                    ? `${C().icon('play', 'w-3.5 h-3.5')}<span>繼續</span>`
                    : `${C().icon('pause', 'w-3.5 h-3.5')}<span>${practicePauseMode ? '暫停' : '暫停 (1次)'}</span>`}
                </button>
                <button onclick="DTListening.startStage2Playback()" title="重頭來過" aria-label="重頭來過"
                  class="btn-press w-9 h-9 rounded-xl inline-flex items-center justify-center bg-white/[0.05] hover:bg-white/[0.1]"
                  style="color: var(--muted);">
                  ${C().icon('reset', 'w-4 h-4')}
                </button>
                <button onclick="DTListening.submitStage2()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                  style="background: var(--accent); color: var(--accent-fg);">交卷對答案</button>
              </div>
              <div class="absolute bottom-0 left-0 right-0 h-[2px] bg-white/[0.06]">
                <div id="listen-seg-bar" class="h-full transition-all duration-300" style="width: ${pct}%; background: var(--accent);"></div>
              </div>
            </div>

            <!-- Lower Auxiliary Toolbar -->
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

  function renderStage3Xray() {
    const { setupMode, examTrack, examLevel, casualLength, topicPref, customKeyword, practicePauseMode, pack, stage, preCountdown, preTotalSec, highlightedStems, currentSegIdx, totalSegs, userAnswers, postBufferSec, isPaused, pauseUsedCount, showSignpost, showTrap, showParaphrase, playingSegId, part5MicroQuizState, stage1Predictions, revealedSegs, zhRevealedSegs, segLastRate, segDiagDone, realLifeRevealed, dictationSegIdx, dictationInput, dictationResult, clozeInputs, clozeResults, expandedInsights, selectedSegVocab, openSegMenuId, stage3SubTab, useGeminiAudio, isGeminiCached, isUpgradingAudio, ttsError, ttsElapsedSec, isGenerating, genError, genElapsedSec } = ctx.getRenderState();
    const speakers = pack.speakers || {};
    const pace = ctx.helpers.getPaceSpec();
    const showGeminiCast = Boolean((useGeminiAudio || isGeminiCached) && V().isGeminiTTSEnabled('listening'));
    const speakerBadges = Object.values(speakers).map(sp => {
      const cast = sp.casting;
      if (!showGeminiCast || !cast) {
        return `
          <div class="v5-elevated px-3 py-2 text-xs space-y-1 flex-1 min-w-[200px]">
            <div class="flex items-center justify-between gap-1.5">
              <span class="font-bold" style="color:var(--fg);">${C().escapeHtml(cast?.accent_label || sp.accent_label || '🌐')} · ${C().escapeHtml(sp.name)}</span>
              <span class="text-[11px]" style="color:var(--muted);">${cast?.genderLabel ? `${C().escapeHtml(cast.genderLabel)} · ` : ''}系統語音 (${C().escapeHtml(cast?.accent || sp.accent || 'en-US')})</span>
            </div>
          </div>
        `;
      }
      return `
        <div class="v5-elevated px-3 py-2 text-xs space-y-1 flex-1 min-w-[200px]">
          <div class="flex items-center justify-between gap-1.5">
            <span class="font-bold" style="color:var(--fg);">${C().escapeHtml(cast.accent_label)} · ${C().escapeHtml(sp.name)}</span>
            <span class="text-[11px]" style="color:var(--accent);">${cast.age}歲 · ${C().escapeHtml(cast.genderLabel || '')} · ${C().escapeHtml(cast.role)}</span>
          </div>
          <div class="flex flex-wrap gap-1 text-[11px]" style="color:var(--muted);">
            <span class="px-1.5 py-0.5 rounded font-mono" style="background:var(--card);">${C().escapeHtml(cast.voiceName || '')}${cast.textureLabel ? ` (${C().escapeHtml(cast.textureLabel)})` : ''}</span>
            <span class="px-1.5 py-0.5 rounded" style="background:var(--card);">語速：${C().escapeHtml(cast.paceLabel)}</span>
            <span class="px-1.5 py-0.5 rounded" style="background:var(--card);">咬字：${C().escapeHtml(cast.clarityLabel)}</span>
          </div>
        </div>
      `;
    }).join('');

    // Score calculation
    let correct = 0, total = 0, resultsHtml = '';
    if (ctx.helpers.isMcQuestionPack(pack)) {
      const qs = pack.toeic_questions || [];
      total = qs.length;
      resultsHtml = qs.map(q => {
        const ok = userAnswers[q.q_id] === q.answer;
        if (ok) correct++;
        return `
          <div class="v5-elevated p-3 space-y-1 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-en font-semibold">${C().escapeHtml(q.q_id)}. ${C().escapeHtml(q.question)}</span>
              <span class="font-bold shrink-0" style="color: ${ok ? 'var(--success)' : 'var(--error)'};">${ok ? '✓ 對' : '✕ 錯'}</span>
            </div>
            <div class="font-en" style="color: var(--muted);">你的答案：${C().escapeHtml(userAnswers[q.q_id] || '未作答')} ｜ 正解：<strong style="color:var(--success);">${C().escapeHtml(q.answer)}</strong></div>
          </div>
        `;
      }).join('');
    } else {
      const bullets = pack.ielts_notes?.bullets || [];
      total = bullets.length;
      resultsHtml = bullets.map(b => {
        const ok = ctx.helpers.isNoteAnswerCorrect(b, userAnswers[b.b_id]);
        if (ok) correct++;
        return `
          <div class="v5-elevated p-3 space-y-1 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-mono font-semibold">${C().escapeHtml(b.b_id)}</span>
              <span class="font-bold" style="color: ${ok ? 'var(--success)' : 'var(--error)'};">${ok ? '✓ 對' : '✕ 錯'}</span>
            </div>
            <div class="font-en">${C().escapeHtml(b.prefix)}<strong style="color:${ok ? 'var(--success)' : 'var(--error)'};">[${C().escapeHtml(userAnswers[b.b_id] || '空白')} → ${C().escapeHtml(b.blank_answer)}]</strong>${C().escapeHtml(b.suffix)}</div>
          </div>
        `;
      }).join('');
    }

    const highlights = pack.xray_highlights || [];
    const speakerKeys = Object.keys(speakers);
    const signpostCount = highlights.filter(h => h.type === 'signpost').length;
    const trapCount = highlights.filter(h => h.type === 'trap').length;
    const paraphraseCount = highlights.filter(h => h.type === 'paraphrase').length;

    const savedNormKeys = new Set((C().getState().words || []).map(w => w.normKey));
    const teacherSegIds = new Set(
      highlights
        .filter(h => h.type === 'paraphrase' || h.type === 'trap')
        .map(h => h.seg_id)
    );
    const teacherSegs = (pack.segments || []).filter(seg => teacherSegIds.has(seg.seg_id));

    const segmentsHtml = (pack.segments || []).map((seg) => {
      const spk = speakers[seg.speaker] || { name: seg.speaker, accent: 'en-US', accent_label: '🇺🇸' };
      const segAccentLabel = (showGeminiCast && spk.casting?.accent_label) ? spk.casting.accent_label : (spk.accent_label || '');
      const isPlayingThis = playingSegId === seg.seg_id;
      const isTeacherPick = teacherSegIds.has(seg.seg_id);
      const isSaved = savedNormKeys.has(C().normalizeKey(seg.text));
      let segHtml = C().escapeHtml(seg.text);
      const segHls = highlights.filter(h => h.seg_id === seg.seg_id);
      const fallbackCards = [];

      segHls.forEach(h => {
        if (h.type === 'signpost' && !showSignpost) return;
        if (h.type === 'trap' && !showTrap) return;
        if (h.type === 'paraphrase' && !showParaphrase) return;
        const styleMap = {
          signpost: 'background: var(--warning-bg); border-bottom: 2px solid var(--warning);',
          trap: 'background: var(--error-bg); border-bottom: 2px solid var(--error);',
          paraphrase: 'background: var(--success-bg); border-bottom: 2px solid var(--success);'
        };
        const escQ = C().escapeHtml(h.exact_quote || '');
        if (escQ && segHtml.includes(escQ)) {
          segHtml = segHtml.replace(escQ, `<mark class="px-1 rounded" style="${styleMap[h.type] || ''} color: var(--fg);">${escQ}</mark>`);
        }
        fallbackCards.push(h);
      });

      const isRevealed = revealedSegs.has(seg.seg_id);
      const diagDone = segDiagDone[seg.seg_id];
      const segLast = segLastRate[seg.seg_id];
      const isInsightOpen = expandedInsights.has(seg.seg_id);
      const segVocabList = Array.isArray(seg.segment_vocab) ? seg.segment_vocab : [];
      const activeVocabIdx = typeof selectedSegVocab[seg.seg_id] === 'number' ? selectedSegVocab[seg.seg_id] : 0;
      const pronBreakdown = String(seg.pronunciation_breakdown || '').trim();
      const portablePat = (seg.portable_pattern && typeof seg.portable_pattern === 'object') ? seg.portable_pattern : null;

      // Legacy fallback arrays
      const colNuances = Array.isArray(seg.colloquial_nuances) ? seg.colloquial_nuances : [];
      const domVocab = Array.isArray(seg.domain_vocab) ? seg.domain_vocab : [];
      const pracPatterns = Array.isArray(seg.practical_patterns) ? seg.practical_patterns : [];

      const pills = segVocabList.length
        ? segVocabList.map((v, i) => ({ label: v.word, idx: i }))
        : (Array.isArray(seg.key_pills) && seg.key_pills.length
          ? seg.key_pills.map((p, i) => ({ label: p, idx: i }))
          : segHls.map((h, i) => ({ label: h.exact_quote, idx: i })).filter(x => x.label).slice(0, 3));

      const hasRichInsights = Boolean(pronBreakdown || segVocabList.length || portablePat || colNuances.length || domVocab.length || pracPatterns.length || fallbackCards.length);

      const segRateVal = segLast || 1.0;
      const canSaveSeg = Boolean(isTeacherPick || portablePat || diagDone === 'revealed' || isSaved);
      const hasSegZh = Boolean(String(seg.zh || '').trim());
      const isZhOpen = zhRevealedSegs.has(seg.seg_id);
      return `
        <div data-seg-id="${C().escapeAttr(seg.seg_id)}" data-teacher-pick="${isTeacherPick ? '1' : '0'}" class="v5-elevated p-4 sm:p-5 space-y-3 transition-colors"
          style="${isPlayingThis ? 'border-left: 3px solid var(--accent); background: var(--card);' : (isTeacherPick ? 'border-left: 3px solid var(--warning);' : 'border-left: 3px solid transparent;')}">
          <div class="flex flex-wrap items-center justify-between gap-2 text-[0.84375rem]">
            <div class="flex flex-wrap items-center gap-2 min-w-0">
              <span class="font-semibold truncate">${C().escapeHtml(segAccentLabel)} ${C().escapeHtml(spk.name)}</span>
              ${isTeacherPick ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap" style="background:var(--warning-bg);color:var(--warning);">✨ 必收重點</span>` : ''}
              ${diagDone ? `<span class="px-2 py-0.5 rounded-md text-[10.5px] font-semibold whitespace-nowrap" style="background:${diagDone === 'understood' ? 'var(--success-bg)' : 'var(--accent-soft)'};color:${diagDone === 'understood' ? 'var(--success)' : 'var(--accent-hover)'};">${diagDone === 'understood' ? '✓ 已聽懂' : '已記錄弱項'}</span>` : ''}
              <span class="seg-playing-badge inline-flex items-center gap-1 text-xs font-medium ${isPlayingThis ? '' : 'hidden'}" style="color:var(--accent);"><span class="eq-bars"><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span></span>播放中</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button onclick="${isPlayingThis ? `DTListening.replaySegment('${C().escapeAttr(seg.seg_id)}')` : `DTListening.playSegRate('${C().escapeAttr(seg.seg_id)}', ${segRateVal})`}"
                class="seg-replay-btn btn-press h-8 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1"
                style="${isPlayingThis ? 'background: var(--accent); color: var(--accent-fg);' : 'background: var(--card); color: var(--accent);'}">
                ${isPlayingThis ? `${C().icon('reset', 'w-3.5 h-3.5')}<span>停止</span>` : `${C().icon('play', 'w-3.5 h-3.5')}<span>播放</span>`}
              </button>
              <button onclick="DTListening.cycleSegRate('${C().escapeAttr(seg.seg_id)}')"
                class="btn-press h-8 px-2 rounded-lg text-[11px] font-mono font-semibold whitespace-nowrap"
                style="background:var(--card);color:var(--fg-soft);" title="切換語速">${segRateVal}x</button>
              <button onclick="DTListening.markSegUnderstood('${C().escapeAttr(seg.seg_id)}')"
                class="btn-press h-8 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap"
                style="background:var(--success-bg);color:var(--success);">✓ 聽懂了</button>
              <button onclick="DTListening.revealSegment('${C().escapeAttr(seg.seg_id)}', ${isRevealed ? 'true' : 'false'})"
                class="btn-press h-8 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap"
                style="background:${isRevealed ? 'var(--accent-soft)' : 'var(--card)'};color:var(--accent-hover);">👁 ${isRevealed ? '收合' : '逐字稿'}</button>
            </div>
          </div>

          ${pills.length ? `
            <div class="flex flex-wrap items-center gap-1.5">
              ${pills.map(p => {
                const isActivePill = isInsightOpen && activeVocabIdx === p.idx;
                return `<button type="button" onclick="DTListening.selectSegVocab('${C().escapeAttr(seg.seg_id)}', ${p.idx})" class="px-2.5 py-0.5 rounded-full text-[11px] font-en font-medium transition hover:opacity-90" style="background:${isActivePill ? 'var(--accent-soft)' : 'var(--card)'};color:${isActivePill ? 'var(--accent)' : 'var(--accent-hover)'};border:1px solid ${isActivePill ? 'var(--accent)' : 'rgba(255,255,255,0.08)'};">${C().escapeHtml(p.label)}</button>`;
              }).join('')}
            </div>
          ` : ''}

          ${isRevealed ? `
            <p class="font-en text-base md:text-[1.0625rem] leading-[1.7]">${segHtml}</p>
            ${(hasSegZh || hasRichInsights || canSaveSeg) ? `
              <div class="space-y-2 pt-0.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  ${hasSegZh ? `
                    <button type="button" onclick="DTListening.toggleSegZh('${C().escapeAttr(seg.seg_id)}')"
                      class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                      style="background:${isZhOpen ? 'var(--accent-soft)' : 'var(--card)'};color:${isZhOpen ? 'var(--accent-hover)' : 'var(--muted)'};">
                      ${isZhOpen ? '隱藏中譯' : '顯示中譯'}
                    </button>
                  ` : ''}
                  ${hasRichInsights ? `
                    <button type="button" onclick="DTListening.toggleSegInsight('${C().escapeAttr(seg.seg_id)}')"
                      class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                      style="background:${isInsightOpen ? 'var(--accent-soft)' : 'var(--card)'};color:${isInsightOpen ? 'var(--accent-hover)' : 'var(--fg-soft)'};">
                      ${isInsightOpen ? '收合解析' : '💡 深度解析'}
                    </button>
                  ` : ''}
                  ${canSaveSeg ? `
                    <button type="button" onclick="DTListening.saveSegmentToSRS('${C().escapeAttr(seg.seg_id)}')"
                      class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                      style="background:${isSaved ? 'var(--success-bg)' : 'var(--card)'};color:${isSaved ? 'var(--success)' : 'var(--fg-soft)'};">
                      ${isSaved ? '✓ 已收這句' : '+ 收藏此句'}
                    </button>
                  ` : ''}
                  ${seg.text && C().shadowCheckSentence ? `
                    <button type="button" onclick="DTCore.shadowCheckSentence(this, '${C().escapeAttr(seg.text)}')"
                      class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                      style="background:var(--card);color:var(--accent-hover);">
                      🎙️ 跟讀
                    </button>
                  ` : ''}
                </div>
                ${(hasSegZh && isZhOpen) ? `<p class="font-zh text-sm leading-relaxed pl-2.5 border-l-2" style="color:var(--fg-soft);border-color:var(--border-strong);">${C().escapeHtml(String(seg.zh).trim())}</p>` : ''}
              </div>
            ` : ''}
          ` : ''}

          ${isInsightOpen && hasRichInsights ? `
            <div class="p-3.5 rounded-xl space-y-3.5 border border-white/[0.08] text-xs" style="background:var(--card);">
              ${pronBreakdown ? `
                <div class="space-y-1">
                  <div class="font-bold" style="color:var(--warning);">🎧 連音與口音聽感拆解</div>
                  <div class="font-zh leading-relaxed pl-2 border-l-2 border-amber-400/50" style="color:var(--fg-soft);">${C().escapeHtml(pronBreakdown)}</div>
                </div>
              ` : ''}
              ${segVocabList.length ? `
                <div class="space-y-2">
                  <div class="font-bold" style="color:var(--accent-hover);">💎 道地詞彙與平替對照</div>
                  ${segVocabList.map((v, vIdx) => {
                    const savedIdiom = C().hasIdiomVaultItem?.(v.word);
                    const famBadge = v.is_familiar_reappearance ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--warning-bg);color:var(--warning);">✨ 熟面孔重現</span>` : '';
                    const saveBtn = `<button type="button" onclick="DTListening.saveSegVocabToIdiomVault('${C().escapeAttr(seg.seg_id)}', ${vIdx})" class="btn-press px-2 py-0.5 rounded-lg text-[10.5px] font-semibold whitespace-nowrap" style="${savedIdiom ? 'background:var(--success-bg);color:var(--success);' : 'background:var(--warning-bg);color:var(--warning);'}">${savedIdiom ? '✓ 已收語塊' : '+ 收藏至口語語塊'}</button>`;
                    return `
                      <div class="rounded-xl transition-all" style="${vIdx === activeVocabIdx ? 'outline:1.5px solid var(--accent);' : ''}">
                        ${C().renderVocabCard ? C().renderVocabCard(v, { compact: true, headerRightHtml: `${famBadge}${saveBtn}` }) : `<div class="p-2">${C().escapeHtml(v.word)} — ${C().escapeHtml(v.zh_def)}</div>`}
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : ''}
              ${portablePat ? (() => {
                const patSaved = C().hasGrammarVaultItem?.(portablePat.formula || seg.text);
                const patBtn = `<button type="button" onclick="DTListening.savePatternToGrammarVault('${C().escapeAttr(seg.seg_id)}')" class="btn-press px-2 py-0.5 rounded-lg text-[10.5px] font-semibold whitespace-nowrap" style="${patSaved ? 'background:var(--success-bg);color:var(--success);' : 'background:var(--accent-soft);color:var(--accent-hover);'}">${patSaved ? '✓ 已收句型' : '+ 收藏此句型'}</button>`;
                const segNodeId = portablePat.grammar_node_id || (pack.grammar_ids || [])[0] || '';
                const nodeBadges = segNodeId && C().renderGrammarNodeBadges ? C().renderGrammarNodeBadges([segNodeId]) : '';
                const p5Quiz = seg.part5_quiz && Array.isArray(seg.part5_quiz.options) ? seg.part5_quiz : null;
                const p5St = part5MicroQuizState[seg.seg_id] || null;
                return `
                  <div class="space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-1.5">
                      <div class="font-bold" style="color:var(--sage);">🗣️ 萬用口說句型遷移</div>
                      ${nodeBadges}
                    </div>
                    ${C().renderGrammarPatternCard ? C().renderGrammarPatternCard(portablePat, { headerRightHtml: patBtn }) : `<div class="font-en">${C().escapeHtml(portablePat.formula || '')}</div>`}
                    ${p5Quiz ? `
                      <div class="rounded-xl p-3 space-y-2 text-xs" style="background:var(--card);border:1px solid var(--border);">
                        <div class="font-semibold" style="color:var(--info);">🎯 多益 Part 5 風格微測驗</div>
                        <div class="font-en" style="color:var(--fg-soft);">${C().escapeHtml(p5Quiz.question)}</div>
                        <div class="grid grid-cols-2 gap-1.5">
                          ${p5Quiz.options.map(opt => {
                            const answered = Boolean(p5St);
                            const isPicked = p5St?.picked === opt;
                            const isAns = opt === p5Quiz.answer;
                            let st = 'background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);';
                            if (answered) {
                              if (isAns) st = 'background:var(--success-bg);color:var(--success);border:1px solid var(--success);';
                              else if (isPicked) st = 'background:var(--error-bg);color:var(--error);border:1px solid var(--error);';
                            }
                            return `<button type="button" onclick="DTListening.answerPart5MicroQuiz('${C().escapeAttr(seg.seg_id)}','${C().escapeAttr(opt)}','${C().escapeAttr(p5Quiz.answer)}','${C().escapeAttr(segNodeId)}')" class="btn-press py-1.5 px-2.5 rounded-lg font-en text-left text-xs" style="${st}">${C().escapeHtml(opt)}</button>`;
                          }).join('')}
                        </div>
                        ${p5St ? `<div class="font-zh text-[11px]" style="color:${p5St.correct ? 'var(--success)' : 'var(--error)'};">${p5St.correct ? '✓ 答對！已推進文法地圖實戰輸入。' : '✕ 答錯，已標記為 🔥 實戰盲區。'}${C().escapeHtml(p5Quiz.tip || '')}</div>` : ''}
                      </div>
                    ` : ''}
                  </div>
                `;
              })() : ''}
              ${!pronBreakdown && !segVocabList.length && !portablePat ? `
                ${colNuances.length ? `
                  <div class="space-y-1.5">
                    <div class="font-bold" style="color:var(--warning);">🗣️ 道地口語亮點</div>
                    ${colNuances.map(c => `
                      <div class="pl-2 border-l-2 border-amber-400/50 space-y-0.5">
                        <div><span class="font-en font-semibold" style="color:var(--fg);">${C().escapeHtml(c.phrase || '')}</span> ${c.textbook_alt ? `<span class="text-[11px]" style="color:var(--muted);">（教科書寫法：${C().escapeHtml(c.textbook_alt)}）</span>` : ''}</div>
                        <div class="font-zh" style="color:var(--fg-soft);">${C().escapeHtml(c.nuance_zh || '')}</div>
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
                ${domVocab.length ? `
                  <div class="space-y-2">
                    <div class="font-bold" style="color:var(--accent-hover);">💎 道地詞彙與平替對照</div>
                    ${domVocab.map(v => C().renderVocabCard ? C().renderVocabCard({
                      word: v.word, pos: v.pos || '', level: v.level || pack.level || 'B2',
                      zh_def: v.meaning_zh || v.zh_def || '',
                      register_contrast: v.casual_alt ? `日常口語平替：${v.casual_alt}` : (v.register_contrast || '')
                    }, { compact: true }) : '').join('')}
                  </div>
                ` : ''}
                ${pracPatterns.length ? `
                  <div class="space-y-2">
                    <div class="font-bold" style="color:var(--sage);">🗣️ 萬用口說句型遷移</div>
                    ${pracPatterns.map(p => C().renderGrammarPatternCard ? C().renderGrammarPatternCard({
                      formula: p.pattern || '', portable_examples: p.examples || []
                    }) : '').join('')}
                  </div>
                ` : ''}
                ${!colNuances.length && !domVocab.length && !pracPatterns.length && fallbackCards.length ? `
                  <div class="space-y-1.5">
                    <div class="font-bold" style="color:var(--accent-hover);">💡 考點與語感解析</div>
                    ${fallbackCards.map(fc => `<div class="font-zh" style="color:var(--fg-soft);">${C().escapeHtml(fc.note_zh)}</div>`).join('')}
                  </div>
                ` : ''}
              ` : ''}
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="v5-card p-5 space-y-4 lg:col-span-5 lg:sticky lg:top-20">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-xs font-mono uppercase" style="color: var(--success);">逐段複盤</div>
              <h2 class="text-base font-bold mt-0.5">答對 ${correct} / ${total} 題 · ${showGeminiCast ? '口音揭曉' : '角色與解答'}</h2>
              ${pack.register_tone ? `
                <div class="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium"
                  style="background:var(--accent-soft);color:var(--accent-hover);">
                  ${C().escapeHtml(pack.register_tone)}
                </div>
              ` : ''}
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              ${renderUpgradeAudioBtn()}
              ${showGeminiCast ? `<button onclick="DTListening.rerollCasting()" class="btn-press h-9 px-3 rounded-xl text-[12px] font-semibold bg-white/[0.05] inline-flex items-center gap-1.5" style="color: var(--fg-soft);">${C().icon('shuffle', 'w-3.5 h-3.5')}<span>重骰選角</span></button>` : ''}
              <button onclick="DTListening.restartPack()" class="btn-press h-9 px-3 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1.5"
                style="background: var(--accent-soft); color: var(--accent-hover);">${C().icon('refresh', 'w-3.5 h-3.5')}<span>重聽</span></button>
              <button onclick="DTListening.backToSetup()" class="btn-press h-9 px-3 rounded-xl text-[12px] bg-white/[0.05]">生成新篇／返回</button>
            </div>
          </div>

          ${renderTtsErrorBanner()}

          <div class="flex flex-wrap gap-1.5">${speakerBadges}</div>
          ${(pack.sources || []).length ? `
            <div class="text-[11px] flex flex-wrap items-center gap-1.5" style="color:var(--muted);">
              <span>📰 取材新聞：</span>
              ${pack.sources.map(src => `<a href="${C().escapeAttr(src.uri)}" target="_blank" rel="noopener" class="underline hover:opacity-80 truncate max-w-[220px]" style="color:var(--accent);">${C().escapeHtml(src.title)}</a>`).join(' · ')}
            </div>
          ` : ''}
          <div class="space-y-2">${resultsHtml}</div>
        </div>

        <div class="v5-card p-5 space-y-4 lg:col-span-7">
          ${(() => {
            const usesCount = Array.isArray(pack.real_life_uses) ? pack.real_life_uses.length : 0;
            const segsCount = (pack.segments || []).length;
            const isPackA2Plus = pack?.level === 'A2+';
            const s3Tabs = isPackA2Plus
              ? [
                  { id: 'segments', lbl: `逐段精聽 (${segsCount})` },
                  { id: 'reallife', lbl: `實戰接話${usesCount ? ` (${usesCount})` : ''}` }
                ]
              : [
                  { id: 'segments', lbl: `逐段診斷 (${segsCount})` },
                  { id: 'dictation', lbl: '關鍵連音填空' },
                  { id: 'reallife', lbl: `實戰接話${usesCount ? ` (${usesCount})` : ''}` }
                ];
            const activeStage3SubTab = (isPackA2Plus && stage3SubTab === 'dictation') ? 'segments' : stage3SubTab;
            if (activeStage3SubTab !== stage3SubTab) ctx.setStage3SubTab(activeStage3SubTab);
            return `
              <div class="grid ${isPackA2Plus ? 'grid-cols-2' : 'grid-cols-3'} gap-1 p-1 rounded-2xl" style="background:var(--elevated);">
                ${s3Tabs.map(tb => `
                  <button onclick="DTListening.setStage3SubTab('${tb.id}')" class="btn-press py-2 px-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap"
                    style="${activeStage3SubTab === tb.id ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 4px rgba(0,0,0,0.25);' : 'color:var(--muted);'}">
                    ${tb.lbl}
                  </button>
                `).join('')}
              </div>
            `;
          })()}

          ${((pack?.level === 'A2+' && stage3SubTab === 'dictation') ? 'segments' : stage3SubTab) === 'segments' ? `
            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <h3 class="text-sm font-bold">逐段語感解析</h3>
                  <button onclick="DTListening.toggleAllSegs()" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/[0.05] hover:bg-white/[0.1]" style="color:var(--fg-soft);">
                    ${revealedSegs.size >= (pack.segments || []).length ? '全部遮蔽' : '全部揭曉'}
                  </button>
                </div>
                <div class="flex flex-wrap gap-1.5 text-xs">
                  <button onclick="DTListening.toggleHl('signpost')" class="btn-press px-2.5 py-1 rounded-xl tabular-nums whitespace-nowrap"
                    style="${showSignpost ? 'background:var(--warning-bg);color:var(--warning);' : 'background:var(--elevated);color:var(--muted);'}">🚧 轉場／訊號 ${signpostCount}</button>
                  <button onclick="DTListening.toggleHl('trap')" class="btn-press px-2.5 py-1 rounded-xl tabular-nums whitespace-nowrap"
                    style="${showTrap ? 'background:var(--error-bg);color:var(--error);' : 'background:var(--elevated);color:var(--muted);'}">⚠️ 改口／連音 ${trapCount}</button>
                  <button onclick="DTListening.toggleHl('paraphrase')" class="btn-press px-2.5 py-1 rounded-xl tabular-nums whitespace-nowrap"
                    style="${showParaphrase ? 'background:var(--success-bg);color:var(--success);' : 'background:var(--elevated);color:var(--muted);'}">替換／慣用語 ${paraphraseCount}</button>
                </div>
              </div>
              <div class="text-[11px]" style="color:var(--muted);">先盲聽重播（1.0x → 0.8x），聽懂後點「✓ 聽懂了」或揭曉逐字稿</div>
            </div>
            <div class="space-y-3">${segmentsHtml}</div>
          ` : ''}

          ${stage3SubTab === 'reallife' ? (() => {
            const uses = Array.isArray(pack.real_life_uses) ? pack.real_life_uses : [];
            const usesHtml = uses.length ? (() => {
              const highlightPhrase = (sentence, phrase) => {
                const esc = C().escapeHtml(sentence || '');
                if (!phrase) return esc;
                const re = new RegExp(`(${C().escapeRegex(phrase)})`, 'gi');
                return esc.replace(re, `<mark class="px-1.5 py-0.5 rounded font-semibold" style="background:rgba(255, 196, 107, 0.22);color:var(--warning);">$1</mark>`);
              };
              return `
                <div class="space-y-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-bold" style="color:var(--warning);">生活裡這樣用（實戰接話）</span>
                    <span class="text-[11px]" style="color:var(--muted);">聽懂後直接學起來怎麼接</span>
                  </div>
                  <div class="space-y-2.5">
                    ${uses.map((u, idx) => `
                      <div class="v5-elevated p-3.5 space-y-2 border border-white/[0.06]">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <div class="min-w-0">
                            <span class="font-en text-sm font-bold" style="color:var(--warning);">${C().escapeHtml(u.phrase)}</span>
                            <span class="ml-2 text-xs font-zh" style="color:var(--muted);">${C().escapeHtml(u.meaning_zh || '')}</span>
                          </div>
                          <div class="flex items-center gap-1.5 shrink-0">
                            <button onclick="DTListening.speakRealLifePair(${idx})" class="btn-press h-7 px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1" style="background:var(--card);color:var(--accent);">
                              ${C().icon('volume', 'w-3 h-3')}<span>聽對話</span>
                            </button>
                            <button onclick="DTListening.saveRealLifeToSRS(${idx})" class="btn-press h-7 px-2.5 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">
                              + 收詞庫
                            </button>
                          </div>
                        </div>
                        <div class="space-y-1.5 text-xs">
                          <div class="p-2.5 rounded-xl" style="background:var(--card);">
                            <div class="text-[10.5px] mb-0.5" style="color:var(--muted);">對方：</div>
                            <div class="font-en" style="color:var(--fg-soft);">${C().escapeHtml(u.prompt_en || '')}</div>
                            <div class="font-zh text-[11px] mt-0.5" style="color:var(--muted);">${C().escapeHtml(u.prompt_zh || '')}</div>
                          </div>
                          ${realLifeRevealed.has(idx) ? `
                            <div class="p-2.5 rounded-xl space-y-1" style="background:rgba(160, 143, 255, 0.08);">
                              <div class="text-[10.5px] mb-0.5" style="color:var(--accent-hover);">你這樣接：</div>
                              <div class="font-en font-medium" style="color:var(--fg);">${highlightPhrase(u.reply_en || '', u.phrase)}</div>
                              <div class="font-zh text-[11px]" style="color:var(--muted);">${C().escapeHtml(u.reply_zh || '')}</div>
                              ${(u.tone_tag || u.plain_alt) ? `
                                <div class="pt-1.5 mt-1 border-t border-white/[0.06] flex flex-wrap items-center gap-2 text-[11px]">
                                  ${u.tone_tag ? `<span class="px-2 py-0.5 rounded-full font-medium" style="background:var(--card);color:var(--accent-hover);">${C().escapeHtml(u.tone_tag)}</span>` : ''}
                                  ${u.plain_alt ? `<span style="color:var(--muted);">普通說法對照：<span class="font-en" style="color:var(--fg-soft);">${C().escapeHtml(u.plain_alt)}</span></span>` : ''}
                                </div>
                              ` : ''}
                            </div>
                          ` : `
                            <button onclick="DTListening.revealRealLife(${idx})" class="btn-press w-full p-2.5 rounded-xl text-left text-xs font-semibold flex items-center justify-between"
                              style="background:rgba(160, 143, 255, 0.08);color:var(--accent-hover);border:1px dashed rgba(160, 143, 255, 0.3);">
                              <span>先自己試著接話（點此揭曉母語者接法）</span>
                              <span>揭曉 →</span>
                            </button>
                          `}
                        </div>
                      </div>
                    `).join('')}
                  </div>
                </div>
              `;
            })() : `<div class="text-xs py-4 text-center" style="color:var(--muted);">本篇暫無實戰接話卡片</div>`;

            const fullText = (pack.segments || []).map(s => s.text).join(' ');
            let cs = Array.isArray(pack.connected_speech) && pack.connected_speech.length ? pack.connected_speech : [];
            if (!cs.length) {
              const autoPatterns = [
                { re: /\bgoing to\b|\bgonna\b/i, phrase: 'going to / gonna', sound_hint: '/ˈɡənə/', tip_zh: '快語速常弱讀成 gonna，後面直接接原形動詞。' },
                { re: /\bwant to\b|\bwanna\b/i, phrase: 'want to / wanna', sound_hint: '/ˈwɑnə/', tip_zh: 't 在鼻音 n 後常省略，聽起來像 wanna。' },
                { re: /\bkind of\b|\bkinda\b/i, phrase: 'kind of / kinda', sound_hint: '/ˈkaɪndə/', tip_zh: 'of 弱讀為 /ə/，連成 kinda 表「有點」。' },
                { re: /\b(would|could|should|might)'ve\b|\b(would|could|should|might) have\b/i, phrase: 'should/would/might have', sound_hint: '/-dəv/', tip_zh: '助動詞後接 have 常縮讀為 /əv/，極易漏聽過去推測語氣。' }
              ];
              cs = autoPatterns.filter(p => p.re.test(fullText)).slice(0, 2);
            }
            let tp = Array.isArray(pack.turning_points) && pack.turning_points.length ? pack.turning_points : [];
            if (!tp.length) {
              tp = highlights.filter(h => h.type === 'signpost' || h.type === 'trap').slice(0, 2).map(h => ({
                signal: h.exact_quote,
                explanation_zh: h.note_zh
              }));
            }
            const advHtml = (cs.length || tp.length) ? `
              <div class="space-y-2.5 pt-2 border-t v5-divider text-xs">
                <div class="font-bold" style="color: var(--fg-soft);">進階語音與考點解析（連音／轉折）</div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  ${cs.length ? `
                    <div class="v5-elevated p-3 space-y-2 border" style="border-color:var(--border);">
                      <div class="font-semibold" style="color:var(--accent);">連音與弱讀拆解</div>
                      ${cs.map(c => `
                        <div class="space-y-0.5">
                          <div class="font-en font-semibold" style="color:var(--fg);">${C().escapeHtml(c.phrase)} <span class="font-mono text-[11px]" style="color:var(--accent);">${C().escapeHtml(c.sound_hint || '')}</span></div>
                          <div class="font-zh" style="color:var(--muted);">${C().escapeHtml(c.tip_zh)}</div>
                        </div>
                      `).join('')}
                    </div>
                  ` : ''}
                  ${tp.length ? `
                    <div class="v5-elevated p-3 space-y-2 border" style="border-color:var(--border);">
                      <div class="font-semibold" style="color:var(--warning);">轉折／語氣考點</div>
                      ${tp.map(t => `
                        <div class="space-y-0.5">
                          <div class="font-en font-semibold" style="color:var(--fg);">"${C().escapeHtml(t.signal)}"</div>
                          <div class="font-zh" style="color:var(--muted);">${C().escapeHtml(t.explanation_zh)}</div>
                        </div>
                      `).join('')}
                    </div>
                  ` : ''}
                </div>
              </div>
            ` : '';
            return usesHtml + advHtml;
          })() : ''}

          ${stage3SubTab === 'dictation' ? (() => {
            const segs = pack.segments || [];
            if (!segs.length) return '';
            const safeIdx = Math.min(dictationSegIdx, segs.length - 1);
            const dSeg = segs[safeIdx];
            const parsed = ctx.helpers.parseSmartCloze(dSeg);
            const curInputs = clozeInputs[dSeg.seg_id] || [];
            const curRes = clozeResults[dSeg.seg_id] || null;
            return `
              <div class="v5-elevated p-4 space-y-3 border border-white/[0.08]">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div class="text-xs font-bold" style="color:var(--accent-hover);">關鍵連音填空（Smart Cloze）</div>
                    <div class="text-[11px]" style="color:var(--muted);">聽第 ${safeIdx + 1} 段，直接填入挖空的連音、弱讀或核心慣用語</div>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button onclick="DTListening.playSegRate('${C().escapeAttr(dSeg.seg_id)}', 1.0)" class="btn-press h-8 px-2.5 rounded-lg text-xs font-semibold" style="background:var(--card);color:var(--fg);">1.0x</button>
                    <button onclick="DTListening.playSegRate('${C().escapeAttr(dSeg.seg_id)}', 0.8)" class="btn-press h-8 px-2.5 rounded-lg text-xs font-semibold" style="background:var(--card);color:var(--warning);">0.8x</button>
                    <select onchange="DTListening.setDictationSeg(Number(this.value))" class="dt-field h-8 px-2 text-xs rounded-lg outline-none">
                      ${segs.map((s, i) => `<option value="${i}" ${i === safeIdx ? 'selected' : ''}>第 ${i + 1} 段</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div class="p-3.5 rounded-xl font-en text-sm leading-loose border border-white/[0.08]" style="background:var(--card);color:var(--fg);">
                  ${parsed.parts.map(pt => {
                    if (pt.type === 'text') return C().escapeHtml(pt.text);
                    const bRes = curRes?.blanks?.[pt.idx];
                    const val = curInputs[pt.idx] || '';
                    const wPx = Math.max(72, Math.min(180, pt.expected.length * 9 + 22));
                    const borderCol = bRes ? (bRes.ok ? 'var(--success)' : 'var(--error)') : 'var(--accent)';
                    return `<span class="inline-flex items-center gap-1 mx-1 align-baseline"><input type="text" value="${C().escapeAttr(val)}" oninput="DTListening.setClozeInput('${C().escapeAttr(dSeg.seg_id)}', ${pt.idx}, this.value)" placeholder="____" style="width:${wPx}px;background:var(--elevated);color:var(--fg);border-bottom:2px solid ${borderCol};" class="px-2 py-0.5 rounded text-center font-en text-xs outline-none" />${bRes && !bRes.ok ? `<span class="text-[11px] font-semibold" style="color:var(--success);">(${C().escapeHtml(pt.expected)})</span>` : ''}</span>`;
                  }).join('')}
                </div>
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[11px]" style="color:var(--muted);">共 ${parsed.blanks.length} 處弱讀／連音關鍵空格</span>
                  <button onclick="DTListening.checkSmartCloze('${C().escapeAttr(dSeg.seg_id)}')" class="btn-press h-8 px-3.5 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">核對填空</button>
                </div>
                ${curRes ? `
                  <div class="p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between" style="background:var(--card);">
                    <span style="color:${curRes.hit === curRes.total ? 'var(--success)' : 'var(--warning)'};">命中 ${curRes.hit} / ${curRes.total} 格</span>
                    <span style="color:var(--muted);">已記錄弱讀／連音診斷</span>
                  </div>
                ` : ''}
              </div>
            `;
          })() : ''}
          ${C().renderCoachPicksBox ? C().renderCoachPicksBox(pack.curated_picks, { boxId: 'listening_' + (pack.id || 'cur'), sourceLabel: '精聽' }) : ''}
        </div>
      </div>
    `;
  }

  function updateReplaySegmentUI() {
    const { setupMode, examTrack, examLevel, casualLength, topicPref, customKeyword, practicePauseMode, pack, stage, preCountdown, preTotalSec, highlightedStems, currentSegIdx, totalSegs, userAnswers, postBufferSec, isPaused, pauseUsedCount, showSignpost, showTrap, showParaphrase, playingSegId, part5MicroQuizState, stage1Predictions, revealedSegs, zhRevealedSegs, segLastRate, segDiagDone, realLifeRevealed, dictationSegIdx, dictationInput, dictationResult, clozeInputs, clozeResults, expandedInsights, selectedSegVocab, openSegMenuId, stage3SubTab, useGeminiAudio, isGeminiCached, isUpgradingAudio, ttsError, ttsElapsedSec, isGenerating, genError, genElapsedSec } = ctx.getRenderState();
    document.querySelectorAll('[data-seg-id]').forEach(card => {
      const id = card.getAttribute('data-seg-id');
      const isPlayingThis = playingSegId === id;
      const isTeacher = card.getAttribute('data-teacher-pick') === '1';
      card.style.borderLeft = isPlayingThis
        ? '3px solid var(--accent)'
        : (isTeacher ? '3px solid var(--warning)' : '3px solid transparent');
      card.style.background = isPlayingThis ? 'var(--card)' : '';
      const badge = card.querySelector('.seg-playing-badge');
      if (badge) badge.classList.toggle('hidden', !isPlayingThis);
      const btn = card.querySelector('.seg-replay-btn');
      if (btn) {
        btn.style.background = isPlayingThis ? 'var(--accent)' : 'var(--card)';
        btn.style.color = isPlayingThis ? 'var(--accent-fg)' : 'var(--accent)';
        btn.innerHTML = isPlayingThis
          ? `${C().icon('reset', 'w-3.5 h-3.5')}<span>停止</span>`
          : `${C().icon('play', 'w-3.5 h-3.5')}<span>播放</span>`;
      }
    });
  }

  return {
    render,
    renderClickableStem,
    renderQuestionsBlock,
    getRemainingTtsCount,
    renderUpgradeAudioBtn,
    renderTtsErrorBanner,
    renderStage1PreRead,
    renderStage2OneTake,
    renderStage3Xray,
    updateReplaySegmentUI
  };
};
