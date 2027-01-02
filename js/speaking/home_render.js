/* ============================================================================
   Dual-Track English OS — Speaking Home Dashboard & Drill Panel Renderer
   ============================================================================ */
window.__DTSpeakingModules = window.__DTSpeakingModules || {};

window.__DTSpeakingModules.homeRender = function createSpeakingHomeRender(ctx) {
  const { C, st, RAPID_PROMPTS } = ctx;

  function formatTimer(sec) {
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }

  function renderDrillPanel() {
    if (st.drillModalMode === 'rapid') {
      const done = st.rapidIdx >= RAPID_PROMPTS.length;
      const avgMs = st.rapidAnswers.length ? Math.round(st.rapidAnswers.reduce((a, b) => a + b.ms, 0) / st.rapidAnswers.length) : 0;
      return `
        <div class="v5-card p-5 space-y-4 border border-white/[0.1]">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="text-xs font-bold" style="color:var(--accent-hover);">⚡ 10 題批次快問快答（Rapid-Fire Fluency）</div>
              <div class="text-[11px]" style="color:var(--muted);">零翻譯、不檢討文法，目標是每題 3 秒內開口接住</div>
            </div>
            <button onclick="DTSpeaking.closeDrill()" class="btn-press px-2.5 py-1 rounded-lg text-xs bg-white/[0.06]" style="color:var(--muted);">關閉</button>
          </div>
          ${done ? `
            <div class="p-4 rounded-xl space-y-2" style="background:var(--elevated);">
              <div class="text-sm font-bold" style="color:var(--success);">完成 10 題快問快答！平均起口反應：${avgMs} ms</div>
              <button onclick="DTSpeaking.openDrill('rapid')" class="btn-press h-9 px-4 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">再刷一輪</button>
            </div>
          ` : `
            <div class="p-4 rounded-xl space-y-3" style="background:var(--elevated);">
              <div class="flex items-center justify-between text-xs">
                <span class="font-mono font-bold" style="color:var(--accent);">Q ${st.rapidIdx + 1} / ${RAPID_PROMPTS.length}</span>
                <button onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(RAPID_PROMPTS[st.rapidIdx])}', 1.0)" class="btn-press px-2 py-0.5 rounded bg-white/[0.06] text-[11px]" style="color:var(--fg-soft);">🔊 朗讀題目</button>
              </div>
              <div class="font-en text-base font-bold leading-snug" style="color:var(--fg);">${C().escapeHtml(RAPID_PROMPTS[st.rapidIdx])}</div>
              <div class="flex flex-wrap gap-2">
                <button onclick="DTSpeaking.micRapidAnswer()" class="btn-press flex-1 min-w-[160px] h-10 px-3 rounded-xl text-xs font-semibold whitespace-nowrap" style="background:var(--accent);color:var(--accent-fg);">🎤 立刻開口作答（計時）</button>
                <button onclick="DTSpeaking.nextRapidQuestion()" class="btn-press h-10 px-3.5 rounded-xl text-xs font-medium bg-white/[0.06] whitespace-nowrap" style="color:var(--fg-soft);">下一題 →</button>
              </div>
            </div>
          `}
        </div>
      `;
    }
    if (st.drillModalMode === '432') {
      const roundLabel = st.fluencyRound === 1 ? '第 1 輪 · 4 分鐘（建立想法）' : (st.fluencyRound === 2 ? '第 2 輪 · 3 分鐘（加速不卡詞）' : '第 3 輪 · 2 分鐘（極限自動化）');
      return `
        <div class="v5-card p-5 space-y-4 border border-white/[0.1]">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="text-xs font-bold" style="color:var(--success);">⏱ 4 / 3 / 2 口說流暢度訓練</div>
              <div class="text-[11px]" style="color:var(--muted);">同一主題連講三次、時間遞減，強迫大腦從「想字」切換到「自動提取」</div>
            </div>
            <button onclick="DTSpeaking.closeDrill()" class="btn-press px-2.5 py-1 rounded-lg text-xs bg-white/[0.06]" style="color:var(--muted);">關閉</button>
          </div>
          <div class="p-4 rounded-xl space-y-3" style="background:var(--elevated);">
            <div class="text-xs font-semibold" style="color:var(--accent-hover);">${roundLabel}</div>
            <div class="font-en text-sm font-medium" style="color:var(--fg);">${C().escapeHtml(st.fluencyTopic)}</div>
            <div class="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <div class="text-2xl font-mono font-bold tabular-nums" style="color:var(--fg);">${formatTimer(st.fluencySecLeft)}</div>
              <div class="flex items-center gap-2">
                <button onclick="DTSpeaking.toggleFluencyTimer()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap" style="background:var(--accent);color:var(--accent-fg);">${st.fluencyRunning ? '暫停' : '開始計時'}</button>
                <button onclick="DTSpeaking.nextFluencyRound()" class="btn-press h-9 px-3 rounded-xl text-xs font-medium bg-white/[0.06] whitespace-nowrap" style="color:var(--fg-soft);">進入下一輪 →</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }
    return '';
  }

  function renderHomeView(root, s, m) {
    const due = C().getDueBreakdown ? C().getDueBreakdown() : { totalDue: 0 };
    const dueTotal = due.totalDue;
    const doneStages = (s.stageDone[1] ? 1 : 0) + (s.stageDone[2] ? 1 : 0) + (s.stageDone[3] ? 1 : 0);
    const speakDone = doneStages >= 3;
    const todayDone = s.todayDone || {};
    const listenDone = !!todayDone.listening;
    const readDone = !!todayDone.reading;
    const dramaDone = !!todayDone.drama;

    const icons = {
      speak: `<svg class="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
      listen: `<svg class="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/></svg>`,
      read: `<svg class="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
      drama: `<svg class="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m10 9 5 3-5 3V9Z"/></svg>`
    };

    const firstUnfinishedStage = [1, 2, 3].find(i => !s.stageDone[i]) || 1;
    const coreRows = [
      {
        done: speakDone,
        icon: icons.speak,
        title: '口說實戰 10 分鐘',
        sub: speakDone ? '三關已完成' : `${doneStages} / 3 關 · ${m.title}`,
        action: `DTSpeaking.openQuest(${speakDone ? 1 : firstUnfinishedStage})`
      },
      {
        done: listenDone,
        icon: icons.listen,
        title: '多口音精聽 1 篇',
        sub: listenDone ? '已完成今日精聽' : '盲聽抓題 → 連音弱讀 → 多益微測驗',
        action: `DTApp.switchTab('listening')`
      },
      {
        done: readDone,
        icon: icons.read,
        title: '深度精讀 1 篇',
        sub: readDone ? '已完成今日精讀' : '限時閱讀 → 結構拆解 → 造句微寫作',
        action: `DTApp.switchTab('reading')`
      },
      {
        done: dramaDone,
        icon: icons.drama,
        title: '微短劇實戰（廣播／演戲）',
        sub: dramaDone ? '已完成今日微短劇' : '多國口音雙人對話＋看中文接戲',
        action: `DTDrama.openModal()`
      }
    ];
    const firstPendingIdx = coreRows.findIndex(r => !r.done);
    const coreDoneCount = coreRows.filter(r => r.done).length;
    const progressPct = Math.round((coreDoneCount / coreRows.length) * 100);
    const isGrandSlam = coreDoneCount === coreRows.length;

    const focusPool = [
      ...(s.words || []).filter(w => w.type !== 'sentence_fix' && w.status === 'review'),
      ...(s.words || []).filter(w => w.type !== 'sentence_fix' && w.status === 'unreviewed'),
      ...(s.words || []).filter(w => w.type !== 'sentence_fix' && w.status !== 'mastered')
    ];
    const focusWords = [];
    const focusSeen = new Set();
    for (const w of focusPool) {
      if (!focusSeen.has(w.normKey)) {
        focusSeen.add(w.normKey);
        focusWords.push(w);
      }
      if (focusWords.length >= 4) break;
    }
    const selectedFocusMeta = st.activeFocusWord
      ? focusWords.find(w => w.word === st.activeFocusWord) || null
      : null;

    const gPreview = window.DTGrammar?.getHomePreview ? window.DTGrammar.getHomePreview() : null;
    const gNodes = C().ALL_GRAMMAR_NODES || C().GRAMMAR_MASTER_NODES || [];
    const gSum = gPreview?.summary || { total: gNodes.length || 30, output: 0, input: 0, concept: 0, unseen: gNodes.length || 30, blindspot: 0 };
    const gMap = gPreview?.mapState || {};
    const recNode = gPreview?.recommendedNode || null;
    const recType = gPreview?.recType || 'unseen';
    const kpi = C().getLearningDashboardStats ? C().getLearningDashboardStats() : null;
    const kpiValidCount = kpi
      ? [kpi.medianLatencyMs, kpi.funcMissPct !== null ? kpi.funcMissPct : null, kpi.latestEffWpm, kpi.day7OutputPct !== null ? kpi.day7OutputPct : null].filter(v => v !== null && v !== undefined && v !== 0).length
      : 0;

    const wordTotal = (s.words || []).filter(w => w.type !== 'sentence_fix').length;
    const idiomTotal = C().getIdiomVault ? C().getIdiomVault().length : 0;
    const grammarVaultTotal = (s.words || []).filter(w => w.type === 'sentence_fix').length + (C().getGrammarVault ? C().getGrammarVault().length : 0);
    const curDisplayLevel = m.level || ctx.getDefaultCefrLevel();

    // 7-day Four-Strand Balance Diagnostic (counts items with completedAt/lastOpenedAt + todayDone + speaking stage3)
    const todayStr = C().getTodayStr();
    const cutoff7 = (() => {
      const d = new Date(todayStr + 'T12:00:00');
      d.setDate(d.getDate() - 7);
      return d.toISOString().slice(0, 10);
    })();
    const isDoneIn7d = (x) => {
      const dt = String(x?.completedAt || x?.lastOpenedAt || '');
      return Boolean(dt && dt.slice(0, 10) >= cutoff7);
    };
    const doneRead7d = (s.recentHistory?.reading || []).filter(isDoneIn7d).length;
    const doneListen7d = (s.recentHistory?.listening || []).filter(isDoneIn7d).length;
    const doneDrama7d = (s.recentHistory?.drama || []).filter(isDoneIn7d).length;
    const doneSpeaking7d = (s.recentHistory?.speaking || []).filter(isDoneIn7d).length;
    const todayDoneFlags = s.todayDone && s.todayDone.date === todayStr ? s.todayDone : {};
    const speakingDoneToday = Boolean(todayDoneFlags.speaking || s.stageDone?.[3]);
    const sIntensive = (Math.max(doneRead7d, todayDoneFlags.reading ? 1 : 0) * 15)
      + (Math.max(doneListen7d, todayDoneFlags.listening ? 1 : 0) * 12);
    const sExtensive = (C().getInputLog?.().entries || []).filter(e => String(e?.date || '') >= cutoff7).reduce((acc, e) => acc + Number(e.minutes || 0), 0);
    const sOutput = ((C().getOutputLog?.().entries || []).filter(e => String(e?.date || '') >= cutoff7).length * 20)
      + (Math.max(doneDrama7d, todayDoneFlags.drama ? 1 : 0) * 10)
      + (Math.max(doneSpeaking7d, speakingDoneToday ? 1 : 0) * 10);
    const rawSrsReviews7d = (C().getChunkSrsStore?.().cards || []).reduce((acc, c) => acc + (c.history || []).filter(h => String(h.d || '') >= cutoff7).length, 0);
    const sSrs = Math.round(rawSrsReviews7d * 0.4);
    const strandSum = sIntensive + sExtensive + sOutput + sSrs;
    const strands = [
      { label: '精學輸入', val: sIntensive, pct: strandSum ? Math.round((sIntensive / strandSum) * 100) : 0, color: '#8b7cf6' },
      { label: '泛聽泛讀', val: sExtensive, pct: strandSum ? Math.round((sExtensive / strandSum) * 100) : 0, color: '#38bdf8' },
      { label: '主動產出', val: sOutput, pct: strandSum ? Math.round((sOutput / strandSum) * 100) : 0, color: '#34d399' },
      { label: '間隔複習', val: sSrs, pct: strandSum ? Math.round((sSrs / strandSum) * 100) : 0, color: '#fbbf24' }
    ];
    const lowStrands = strandSum >= 45 ? strands.filter(it => it.pct < 10).map(it => it.label) : [];
    const srsDueInfo = window.DTChunkSRS?.getDueQueue ? window.DTChunkSRS.getDueQueue() : { queue: [], suspendedCount: 0 };

    root.innerHTML = `
      <div class="space-y-4">
        <div class="v5-card p-3.5 sm:p-4 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="font-semibold" style="color:var(--fg);">📊 近 7 天四股均衡診斷</div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" onclick="DTApp.switchTab('vocab');DTVocab.setVaultTab('srs');" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--elevated);color:var(--accent-hover);">🧠 間隔複習 (${srsDueInfo.queue.length})</button>
              ${srsDueInfo.suspendedCount > 0 ? `<button type="button" onclick="DTApp.switchTab('vocab');DTVocab.setVaultTab('srs');DTChunkSRS.toggleSuspendedList();" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--warning-bg);color:var(--warning);">⚠️ 常忘卡 ${srsDueInfo.suspendedCount} 張</button>` : ''}
              <button type="button" onclick="DTInput.open('log')" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--elevated);color:#7dd3fc;">🎧 泛聽泛讀</button>
              <button type="button" onclick="DTWriting.open('10m_peel')" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--elevated);color:var(--ok);">✍️ 寫作批改</button>
            </div>
          </div>
          <div class="h-2 rounded-full overflow-hidden flex" style="background:var(--elevated);">
            ${strandSum > 0 ? strands.map(it => it.pct > 0 ? `<div style="width:${it.pct}%;background:${it.color};" title="${it.label} ${it.pct}%"></div>` : '').join('') : `<div style="width:100%;background:var(--border);"></div>`}
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]" style="color:var(--muted);">
            <div class="flex flex-wrap gap-3">
              ${strands.map(it => `<span><span style="color:${it.color};">●</span> ${it.label} ${it.pct}%</span>`).join('')}
            </div>
            ${lowStrands.length
              ? `<span style="color:var(--warning);">💡 近 7 天「${lowStrands.join('、')}」較少，有空時可優先加強</span>`
              : (strandSum > 0 && strandSum < 45 ? `<span>🌱 本週累積 ${strandSum} 分鐘（達 45 分鐘後開啟均衡提醒）</span>` : '')}
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div class="lg:col-span-7 space-y-4">
            <div class="v5-card p-5 space-y-4">
              <div class="space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2 flex-wrap text-xs">
                    <span class="px-2.5 py-1 rounded-full font-semibold tabular-nums bg-white/[0.06] whitespace-nowrap" style="color: var(--fg-soft);">
                      Day ${s.dayNumber} · ${C().escapeHtml(m.track)} ${C().escapeHtml(curDisplayLevel)}
                    </span>
                    <span class="tabular-nums font-bold whitespace-nowrap" style="color:${isGrandSlam ? 'var(--success)' : 'var(--accent-hover)'};">
                      ${isGrandSlam ? '🏆 全滿貫' : `今日進度 ${coreDoneCount} / ${coreRows.length}`}
                    </span>
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="text-lg sm:text-xl font-bold tracking-tight leading-snug" style="color: var(--fg);">${C().escapeHtml(m.title)}</h2>
                  ${C().renderFallbackBadge?.(m) || ''}
                </div>
              </div>

              ${focusWords.length ? `
                <div class="rounded-xl p-3 space-y-2" style="background:var(--elevated);border:1px solid var(--border);">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-semibold" style="color:var(--muted);">今日焦點單字</span>
                    <button type="button" onclick="DTVocab.openSprint5Modal()" class="btn-press text-[11px] font-semibold whitespace-nowrap" style="color:var(--accent-hover);">⚡ 5 題快測暖身 →</button>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    ${focusWords.map(w => {
                      const isSel = st.activeFocusWord === w.word;
                      return `
                        <button type="button" onclick="DTSpeaking.previewFocusWord('${C().escapeAttr(w.word)}')"
                          class="btn-press px-2.5 h-7 rounded-full font-en text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          style="${isSel ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--card);color:var(--fg);border:1px solid var(--border);'}">
                          <span>${C().escapeHtml(w.word)}</span>
                          <span class="opacity-70">${C().icon('volume', 'w-3 h-3')}</span>
                        </button>
                      `;
                    }).join('')}
                  </div>
                  ${selectedFocusMeta ? (() => {
                    const casualAlt = selectedFocusMeta.synonyms || selectedFocusMeta.collocation || '';
                    return `
                      <div class="pt-1.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div class="min-w-0 flex-1 space-y-0.5">
                          <div>
                            <span class="font-en font-bold" style="color:var(--accent-hover);">${C().escapeHtml(selectedFocusMeta.word)}</span>
                            <span class="ml-2 font-zh" style="color:var(--fg-soft);">${C().escapeHtml(selectedFocusMeta.zhDef || '')}</span>
                          </div>
                          ${casualAlt ? `
                            <div class="flex items-center gap-1.5 text-[11px]" style="color:var(--muted);">
                              <span>💬 口語平替：<strong class="font-en" style="color:var(--fg-soft);">${C().escapeHtml(casualAlt)}</strong></span>
                              <button type="button" onclick="DTVoice.speak('${C().escapeAttr(casualAlt)}',{useGeminiTTS:false,rate:0.94})" class="px-1 py-0.5 rounded" style="color:var(--accent);" aria-label="播放平替">${C().icon('volume', 'w-3 h-3')}</button>
                            </div>
                          ` : ''}
                        </div>
                      </div>
                    `;
                  })() : ''}
                </div>
              ` : ''}

              <div class="h-1.5 rounded-full overflow-hidden bg-white/10">
                <div class="h-full rounded-full transition-all duration-300 bg-gradient-to-r from-indigo-500 to-purple-400" style="width:${progressPct}%;"></div>
              </div>

              <div class="space-y-2">
                ${coreRows.map((row, idx) => {
                  const isNext = idx === firstPendingIdx;
                  const rowStyle = isNext
                    ? 'background:var(--elevated);border:1px solid rgba(139,92,246,0.35);box-shadow:0 0 20px rgba(139,92,246,0.14);'
                    : 'background:var(--elevated);border:1px solid rgba(255,255,255,0.06);';
                  return `
                    <div onclick="${row.action}" role="button" tabindex="0"
                         class="w-full p-3.5 rounded-xl flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${row.done ? 'opacity-65 hover:opacity-90' : 'hover:bg-white/[0.06]'}"
                         style="${rowStyle}">
                      <div class="flex items-center gap-3 min-w-0">
                        <span class="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                          style="${row.done ? 'background:rgba(16,185,129,0.2);color:#34d399;' : (isNext ? 'border:1px solid rgba(192,132,252,0.5);color:#d8b4fe;' : 'border:1px solid rgba(255,255,255,0.15);color:var(--muted);')}">${row.done ? '✓' : (idx + 1)}</span>
                        <div class="min-w-0">
                          <div class="text-sm font-semibold flex flex-wrap items-center gap-2 ${row.done ? 'line-through' : ''}" style="color:${row.done ? 'var(--fg-soft)' : 'var(--fg)'};">
                            <span>${row.title}</span>
                            ${row.extraHtml || ''}
                          </div>
                          <div class="text-xs truncate" style="color:var(--muted);">${C().escapeHtml(row.sub)}</div>
                        </div>
                      </div>
                      ${isNext ? `<span class="px-3 py-1 rounded-full bg-purple-500 text-white text-xs font-medium shrink-0">開始 →</span>` : `<span class="text-xs shrink-0" style="color:var(--muted);">${row.done ? '復盤 ›' : '›'}</span>`}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            ${st.drillModalMode ? renderDrillPanel() : ''}

            ${(kpi && kpiValidCount >= 2) ? `
              <div class="v5-card px-5 py-4 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold" style="color:var(--fg-soft);">學習真實指標（KPI 儀表板）</span>
                  <span class="text-[11px]" style="color:var(--muted);">反映真實輸出速度與聽讀品質</span>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div class="v5-elevated p-2.5 space-y-0.5">
                    <div class="text-[10.5px]" style="color:var(--muted);">起口延遲中位數</div>
                    <div class="font-mono font-bold text-sm" style="color:${kpi.medianLatencyMs && kpi.medianLatencyMs <= 3000 ? 'var(--success)' : 'var(--accent-hover)'};">${kpi.medianLatencyMs ? `${kpi.medianLatencyMs} ms` : '--'}</div>
                  </div>
                  <div class="v5-elevated p-2.5 space-y-0.5">
                    <div class="text-[10.5px]" style="color:var(--muted);">功能詞漏聽率</div>
                    <div class="font-mono font-bold text-sm" style="color:var(--warning);">${kpi.funcMissPct !== null ? `${kpi.funcMissPct}%` : '--'}</div>
                  </div>
                  <div class="v5-elevated p-2.5 space-y-0.5">
                    <div class="text-[10.5px]" style="color:var(--muted);">閱讀有效 WPM</div>
                    <div class="font-mono font-bold text-sm" style="color:var(--fg);">${kpi.latestEffWpm ? `${kpi.latestEffWpm} WPM` : '--'}</div>
                  </div>
                  <div class="v5-elevated p-2.5 space-y-0.5">
                    <div class="text-[10.5px]" style="color:var(--muted);">詞庫主動產出率</div>
                    <div class="font-mono font-bold text-sm" style="color:var(--success);">${kpi.day7OutputPct !== null ? `${kpi.day7OutputPct}%` : '--'}</div>
                  </div>
                </div>
              </div>
            ` : ''}
          </div>

          <div class="lg:col-span-5 space-y-4">
            <div onclick="DTGrammar.open('map')" role="button" tabindex="0" class="v5-card p-5 space-y-4 cursor-pointer hover:border-white/20 transition-colors">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <h2 class="text-sm font-bold" style="color:var(--fg);">${gSum.total || gNodes.length || 30} 節點文法總地圖</h2>
                  <p class="text-[11px] mt-0.5" style="color:var(--muted);">點擊卡片開啟完整講義與實戰啟動器</p>
                </div>
                <span class="text-xs font-semibold shrink-0" style="color:#34d399;">已內化 ${gSum.output} / ${gSum.total || gNodes.length || 30}</span>
              </div>

              <div class="grid grid-cols-10 gap-1.5" title="G01–M03 熟練度分佈">
                ${gNodes.map(n => {
                  const nodeSt = gMap[n.id] || { status: 'unseen', blindspot: false };
                  let cls = 'bg-white/10';
                  if (nodeSt.blindspot) cls = 'bg-rose-500 animate-pulse';
                  else if (nodeSt.status === 'output') cls = 'bg-emerald-400';
                  else if (nodeSt.status === 'input') cls = 'bg-purple-400';
                  else if (nodeSt.status === 'concept') cls = 'bg-sky-400';
                  const tip = `${n.id} ${n.title}${nodeSt.blindspot ? '（🔥 實戰盲區）' : ''}`;
                  return `<button type="button" onclick="event.stopPropagation();DTGrammar.open('map','${n.id}')" class="h-2.5 rounded-sm ${cls} hover:opacity-80 transition-opacity" title="${C().escapeAttr(tip)}" aria-label="${C().escapeAttr(tip)}"></button>`;
                }).join('')}
              </div>

              ${recNode ? (() => {
                const pState = st.homeNodeQuizPicked && st.homeNodeQuizPicked.nodeId === recNode.id ? st.homeNodeQuizPicked : null;
                return `
                  <div onclick="event.stopPropagation()" class="rounded-xl p-3.5 space-y-3 cursor-default" style="background:var(--elevated);border:1px solid rgba(255,255,255,0.06);">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <span class="text-[11px] px-2 py-0.5 rounded inline-block font-medium"
                              style="${recType === 'blindspot' ? 'background:rgba(244,63,94,0.15);color:#fda4af;border:1px solid rgba(244,63,94,0.25);' : 'background:rgba(139,92,246,0.15);color:#c4b5fd;border:1px solid rgba(139,92,246,0.25);'}">
                          ${recType === 'blindspot' ? `🔥 實戰盲區 · ${recNode.id}` : `🆕 推薦節點 · ${recNode.id}`}
                        </span>
                        <div class="text-sm font-semibold mt-1.5 font-zh" style="color:var(--fg);">${C().escapeHtml(recNode.title)}</div>
                        <div class="text-xs font-mono mt-0.5 truncate" style="color:rgba(165,180,252,0.9);">${C().escapeHtml(recNode.formula)}</div>
                      </div>
                      <button type="button" onclick="DTSpeaking.toggleHomeQuiz()"
                              class="btn-press shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition"
                              style="${recType === 'blindspot' ? 'background:rgba(244,63,94,0.2);color:#fecdd3;border:1px solid rgba(244,63,94,0.3);' : 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid rgba(139,92,246,0.3);'}">
                        ${recType === 'blindspot' ? '🔥 修復盲區' : '⚡ 1 題秒測'}
                      </button>
                    </div>

                    ${st.homeQuizOpen && recNode.quiz ? `
                      <div class="pt-2.5 border-t border-white/10 space-y-2 text-xs">
                        <p class="font-en" style="color:var(--fg);">${C().escapeHtml(recNode.quiz.q)}</p>
                        <div class="grid grid-cols-2 gap-1.5">
                          ${recNode.quiz.opts.map(opt => {
                            let optStyle = 'background:rgba(255,255,255,0.05);color:var(--fg-soft);border:1px solid transparent;';
                            if (pState) {
                              if (opt === recNode.quiz.ans) optStyle = 'background:rgba(16,185,129,0.2);border:1px solid rgba(16,185,129,0.4);color:#a7f3d0;';
                              else if (opt === pState.picked) optStyle = 'background:rgba(244,63,94,0.2);border:1px solid rgba(244,63,94,0.4);color:#fecdd3;';
                            }
                            return `<button type="button" onclick="DTSpeaking.pickHomeNodeQuiz('${recNode.id}','${C().escapeAttr(opt)}','${C().escapeAttr(recNode.quiz.ans)}')" class="btn-press p-2 rounded text-left font-en text-[11.5px]" style="${optStyle}">${C().escapeHtml(opt)}</button>`;
                          }).join('')}
                        </div>
                        ${pState ? `<div class="font-zh text-[11px]" style="color:${pState.correct ? '#34d399' : '#fda4af'};">${pState.correct ? '✓ 答對！' : '✕ 答錯（已標記盲區）。'}${C().escapeHtml(recNode.quiz.tip)}</div>` : ''}
                      </div>
                    ` : ''}
                  </div>
                `;
              })() : ''}
            </div>

            <div onclick="DTApp.switchTab('vocab')" role="button" tabindex="0" class="v5-card p-4 sm:p-5 space-y-3 cursor-pointer hover:border-white/20 transition-colors">
              <div class="flex items-center justify-between gap-2 min-w-0">
                <div class="text-sm font-bold whitespace-nowrap shrink-0" style="color:var(--fg);">詞庫與複習</div>
                ${dueTotal > 0 ? `
                  <button type="button" onclick="event.stopPropagation();DTVocab.openSprint5Modal()"
                          class="btn-press px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
                          style="background:var(--accent-soft);color:var(--accent-hover);">⚡ 開始複習（${dueTotal} 題）</button>
                ` : `
                  <div class="flex items-center gap-2 shrink-0">
                    <span class="text-xs font-semibold whitespace-nowrap" style="color:var(--success);">✓ 全部已學會</span>
                    <button type="button" onclick="event.stopPropagation();DTVocab.openQuizModal()"
                            class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                            style="background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);">✏️ 語境拼寫</button>
                  </div>
                `}
              </div>
              <div class="grid grid-cols-3 gap-2 text-center text-xs">
                <div class="v5-elevated p-2.5">
                  <div class="font-mono font-bold text-sm" style="color:var(--accent-hover);">${wordTotal}</div>
                  <div class="text-[10.5px] whitespace-nowrap" style="color:var(--muted);">單字片語</div>
                </div>
                <div class="v5-elevated p-2.5">
                  <div class="font-mono font-bold text-sm" style="color:var(--warning);">${idiomTotal}</div>
                  <div class="text-[10.5px] whitespace-nowrap" style="color:var(--muted);">口語語塊</div>
                </div>
                <div class="v5-elevated p-2.5">
                  <div class="font-mono font-bold text-sm" style="color:var(--info);">${grammarVaultTotal}</div>
                  <div class="text-[10.5px] whitespace-nowrap" style="color:var(--muted);">文法句型</div>
                </div>
              </div>
            </div>

            ${(() => {
              const dow = new Date().getDay();
              const isWknd = dow === 0 || dow === 6;
              const wk = C().getWeekendState ? C().getWeekendState() : { steps: {} };
              const wkDone = Object.values(wk.steps || {}).filter(Boolean).length;
              if (isWknd) {
                return `
                  <div onclick="DTWeekend.open()" role="button" tabindex="0" class="v5-card p-4 sm:p-5 space-y-2.5 cursor-pointer hover:border-white/25 transition-colors"
                    style="border:1px solid rgba(139,92,246,0.35);background:linear-gradient(135deg,rgba(139,92,246,0.12),rgba(16,185,129,0.06));">
                    <div class="flex items-center justify-between gap-2">
                      <div class="text-sm font-bold whitespace-nowrap" style="color:var(--fg);">🌿 深度／週末模式（30–40m）</div>
                      <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums whitespace-nowrap"
                        style="background:var(--accent-soft);color:var(--accent-hover);">本週進度 ${wkDone} / 4</span>
                    </div>
                    <div class="text-xs" style="color:var(--fg-soft);">清倉複習 ＋ 長篇聽力連播 ＋ 長篇閱讀實戰 ＋ 週報備份</div>
                    <div class="text-xs font-semibold" style="color:var(--accent-hover);">打開 4 步深度清單 →</div>
                  </div>
                `;
              }
              return `
                <button type="button" onclick="DTWeekend.open()" class="btn-press v5-card w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:border-white/20 transition-colors">
                  <span class="text-xs font-semibold truncate" style="color:var(--fg-soft);">🌿 深度／週末模式（30–40m）</span>
                  <span class="text-[11px] font-mono tabular-nums shrink-0" style="color:var(--muted);">本週 ${wkDone}/4 →</span>
                </button>
              `;
            })()}
          </div>
        </div>

        ${(() => {
          const recentSpk = C().getRecentHistory('speaking');
          if (!recentSpk.length) return '';
          return `
            <div class="v5-card p-4 sm:p-5 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-1 text-[13px]">
                <span class="font-semibold" style="color:var(--fg-soft);">🕒 口說情境歷史紀錄（共 ${recentSpk.length} 篇）</span>
                <span style="color:var(--muted);">點擊載入練習</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px]">
                ${recentSpk.map(rec => `
                  <div class="v5-elevated p-3 flex items-center justify-between gap-1.5" style="${rec.pinned ? 'box-shadow: inset 0 0 0 1px var(--warning);' : ''}">
                    <button onclick="DTSpeaking.loadRecent('${C().escapeAttr(rec.id)}')" class="flex-1 min-w-0 text-left space-y-1 hover:opacity-95 py-1">
                      <div class="flex flex-wrap items-center gap-1.5 text-xs" style="color:var(--muted);">
                        <span>${C().escapeHtml(rec.track)} · ${C().escapeHtml(rec.level)}</span>
                        <span class="tabular-nums">${C().escapeHtml(rec.savedAt)}</span>
                        ${(rec._isExtension || rec.data?._isExtension || String(rec._sourceLabel || rec.data?._sourceLabel || '').startsWith('延伸口說')) ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:rgba(167,139,250,0.2);color:var(--accent-hover);">🔗 延伸口說</span>` : ''}
                      </div>
                      <div class="font-semibold truncate" style="color:var(--fg);">${C().escapeHtml(rec.title)}</div>
                    </button>
                    <div class="flex items-center shrink-0">
                      <button onclick="DTSpeaking.togglePinRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-11 grid place-items-center rounded-xl hover:bg-white/[0.06] text-base"
                        style="color:${rec.pinned ? 'var(--warning)' : 'var(--muted)'};" title="${rec.pinned ? '取消置頂' : '置頂保留'}">
                        ${rec.pinned ? C().icon('starFilled', 'w-4 h-4') : C().icon('star', 'w-4 h-4')}
                      </button>
                      <button onclick="DTSpeaking.deleteRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-11 grid place-items-center rounded-xl hover:bg-white/[0.06] text-sm"
                        style="color:var(--muted);" title="刪除此紀錄" aria-label="刪除此紀錄">${C().icon('trash', 'w-4 h-4')}</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          `;
        })()}
      </div>
    `;
  }

  return { renderHomeView, renderDrillPanel };
};
