/* ============================================================================
   Dual-Track English OS — Weekend / Deep Mode (Read-Only Pack Player + Checklist)
   ============================================================================ */
window.DTWeekend = (() => {
  const C = () => window.DTCore;

  function isOpen() {
    const m = document.getElementById('modal-weekend');
    return Boolean(m && !m.classList.contains('hidden'));
  }

  function open() {
    C().hideToast?.();
    const m = document.getElementById('modal-weekend');
    if (!m) return;
    m.classList.remove('hidden');
    m.style.display = 'flex';
    render();
  }

  function close() {
    C().hideToast?.();
    const m = document.getElementById('modal-weekend');
    if (!m) return;
    m.classList.add('hidden');
    m.style.display = '';
  }

  function renderIfOpen() {
    if (isOpen()) render();
  }

  function toggleStep(key) {
    const wk = C().getWeekendState();
    C().markWeekendStep(key, !wk.steps[key]);
  }

  function resetWeek() {
    C().resetWeekendState();
    C().showToast('已重置本週深度清單進度');
  }

  function startVocabClear() {
    C().touchWeekendStart();
    const due = C().getDueBreakdown ? (C().getDueBreakdown().real.active ?? C().getDueBreakdown().real.due) : 0;
    if (due === 0) {
      C().markWeekendStep('review', true);
      C().showToast('實戰收藏本週已清空 ✓');
      return;
    }
    close();
    window.DTApp?.switchTab('vocab');
    window.DTVocab?.startSourceReview?.('real');
  }

  function openLongPack(kind, id) {
    const list = (C().getRecentHistory?.(kind) || []).filter(r => r._examLong);
    const target = id ? list.find(r => r.id === id) : list[0];
    if (!target) {
      C().showToast('尚未匯入週末長篇教材，請先同步最新教材包');
      return;
    }
    C().touchWeekendStart();
    close();
    window.DTApp?.switchTab(kind);
    if (kind === 'reading') window.DTReading?.loadRecent?.(target.id);
    else window.DTListening?.loadRecent?.(target.id);
  }

  async function syncWeekendPacks() {
    await window.DTApp?.checkStaticPacksNow?.();
    render();
  }

  async function exportAndCompleteBackup() {
    C().touchWeekendStart();
    await window.DTApp?.exportBackupJson?.();
    C().markWeekendStep('backup', true);
  }

  function startWeeklyWriting(tierId = '20m_practical') {
    C().touchWeekendStart();
    close();
    window.DTWriting?.open?.(tierId);
  }

  function openChunkSrsClear() {
    C().touchWeekendStart();
    close();
    window.DTApp?.switchTab?.('vocab');
    window.DTVocab?.setVaultTab?.('srs');
  }

  function renderPackList(kind, items, emptyText, primaryLabel) {
    if (!items.length) {
      return `
        <div class="rounded-xl p-3 text-[11px] flex flex-wrap items-center justify-between gap-2" style="background:var(--card);color:var(--muted);border:1px dashed var(--border);">
          <span>${C().escapeHtml(emptyText)}</span>
          <button type="button" onclick="DTWeekend.syncWeekendPacks()" class="btn-press px-2.5 py-1 rounded-lg font-medium"
            style="background:var(--elevated);color:var(--accent-hover);">🔄 檢查新教材包</button>
        </div>
      `;
    }
    const latest = items[0];
    const others = items.slice(1, 4);
    const badgeText = (it) => {
      const et = it.data?.examType || it.track || '';
      const lv = it.level || '';
      const tag = et === 'toeic_multi' ? 'TOEIC 跨篇'
        : (et === 'toeic_sets' ? 'TOEIC 組題'
        : (et === 'ielts_monologue' ? 'IELTS Sec4 長獨白'
        : (et === 'ielts_long' ? 'IELTS 長篇' : (it.track || '長篇'))));
      return [tag, lv, it.savedAt].filter(Boolean).join(' · ');
    };
    return `
      <div class="space-y-2">
        <div class="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5" style="background:var(--card);border:1px solid var(--border-strong);">
          <div class="min-w-0 flex-1 space-y-0.5">
            <div class="text-xs font-semibold truncate" style="color:var(--fg);">${C().escapeHtml(latest.title || '週末長篇實戰')}</div>
            <div class="text-[10px] font-mono" style="color:var(--accent-hover);">${C().escapeHtml(badgeText(latest))}</div>
          </div>
          <button type="button" onclick="DTWeekend.openLongPack('${kind}','${C().escapeAttr(latest.id)}')" class="btn-press h-8 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
            style="background:var(--accent);color:var(--accent-fg);">${primaryLabel}</button>
        </div>
        ${others.length ? `
          <div class="space-y-1">
            <div class="text-[10px]" style="color:var(--muted);">歷史長篇（點擊直接切換）：</div>
            <div class="flex flex-wrap gap-1.5">
              ${others.map(it => `
                <button type="button" onclick="DTWeekend.openLongPack('${kind}','${C().escapeAttr(it.id)}')"
                  class="btn-press px-2.5 py-1 rounded-lg text-[11px] truncate max-w-[220px]"
                  style="background:var(--card);color:var(--fg-soft);border:1px solid var(--border);" title="${C().escapeAttr(it.title || '')}">
                  ${C().escapeHtml(it.title || it.savedAt || '長篇')}
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function render() {
    const body = document.getElementById('weekend-modal-body');
    if (!body) return;
    const wk = C().getWeekendState();
    const steps = wk.steps || {};
    const stepKeys = ['review', 'longListening', 'longReading', 'writing', 'backup'];
    const doneCount = stepKeys.filter(k => Boolean(steps[k])).length;
    const dueReal = C().getDueBreakdown ? (C().getDueBreakdown().real.active ?? C().getDueBreakdown().real.due) : 0;
    const chunkDue = window.DTChunkSRS?.getDueQueue ? window.DTChunkSRS.getDueQueue().queue.length : 0;
    const activeErrs = (C().getErrorLog?.().entries || []).filter(e => e.status === 'active').length;
    const recentLongListen = (C().getRecentHistory?.('listening') || []).filter(r => r._examLong);
    const recentLongRead = (C().getRecentHistory?.('reading') || []).filter(r => r._examLong);
    const rep = C().getWeeklyReportStats ? C().getWeeklyReportStats() : {};

    const gPreview = window.DTGrammar?.getHomePreview ? window.DTGrammar.getHomePreview() : null;
    const blindNode = gPreview?.recType === 'blindspot' ? gPreview.recommendedNode : null;

    const metricItems = [];
    if (rep.readingCount > 0) metricItems.push(`短精讀 ${rep.readingCount} 篇`);
    if (rep.listenDramaCount > 0) metricItems.push(`精聽／短劇 ${rep.listenDramaCount} 篇`);
    if (rep.longCount > 0) metricItems.push(`長篇實戰 ${rep.longCount} 回`);
    if (rep.newWords > 0) metricItems.push(`新收藏 ${rep.newWords} 字`);
    if (rep.avgWpm) metricItems.push(`均速 ${rep.avgWpm} WPM`);

    const focusNote = rep.focusMins
      ? (rep.focusMins > 180 ? '⏱ 本週已進入深度複習節奏' : `⏱ 本次深度專注約 ${rep.focusMins} 分鐘`)
      : '';

    const weeklyCard = window.DTStrategy?.pickWeeklyCard ? window.DTStrategy.pickWeeklyCard() : null;
    const weeklyStrategyHtml = window.DTStrategy ? `
        <!-- Weekly Exam Strategy Focus Card -->
        <div class="v5-elevated p-4 space-y-2 border" style="border-color:rgba(129,140,248,0.45);background:linear-gradient(135deg, rgba(99,102,241,0.12), rgba(139,92,246,0.06));">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs font-bold flex items-center gap-1.5" style="color:var(--accent-hover);">
              <span>🎯 本週考場策略焦點卡</span>
              ${weeklyCard ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono" style="background:var(--accent-soft);">${C().escapeHtml(weeklyCard.id)} · ${C().escapeHtml(weeklyCard.exam)}</span>` : ''}
            </div>
            <span class="text-[10.5px]" style="color:var(--muted);">讀卡 5m → 拆解 3m → 限時演練</span>
          </div>
          <div class="text-xs font-semibold" style="color:var(--fg);">
            ${weeklyCard ? `${C().escapeHtml(weeklyCard.title_zh)} — <span style="color:var(--fg-soft);font-weight:400;">${C().escapeHtml(weeklyCard.core_rule_zh)}</span>` : '點擊開啟 20 張 TOEIC × IELTS 題型策略卡庫'}
          </div>
          <div class="flex flex-wrap items-center gap-2 pt-0.5">
            <button type="button" onclick="DTWeekend.close();DTStrategy.open('card')" class="btn-press h-8 px-3 rounded-xl text-xs font-semibold"
              style="background:var(--accent);color:var(--accent-fg);">📖 讀卡＋拆解範例 (8m)</button>
            <button type="button" onclick="DTWeekend.close();DTStrategy.open('stats')" class="btn-press h-8 px-3 rounded-xl text-xs font-semibold"
              style="background:var(--card);color:var(--fg);">📊 陷阱統計與熱力圖</button>
          </div>
        </div>
    ` : '';

    body.innerHTML = `
      <div class="space-y-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div style="color:var(--fg-soft);">
            完成 <strong class="tabular-nums" style="color:var(--accent-hover);">${doneCount} / 5</strong> 步 · 本週螺旋總驗收 ＋ C1 耐力實戰
          </div>
          <div class="flex items-center gap-2">
            ${blindNode ? `
              <button type="button" onclick="DTWeekend.close();DTGrammar.open('map','${C().escapeAttr(blindNode.id)}')" class="btn-press text-[11px] font-semibold hover:underline" style="color:#fda4af;">
                補 1 個文法紅點 (${C().escapeHtml(blindNode.id)}) →
              </button>
            ` : ''}
            <button type="button" onclick="DTWeekend.resetWeek()" class="btn-press text-[11px]" style="color:var(--muted);">重置本週</button>
          </div>
        </div>

        ${weeklyStrategyHtml}

        <!-- Step 1: Weekly SRS + Error Log + Vocab Clear -->
        <div class="v5-elevated p-4 space-y-2.5 border" style="border-color:${steps.review ? 'rgba(52,211,153,0.4)' : 'var(--border)'};">
          <div class="text-xs font-bold flex items-center gap-2" style="color:${steps.review ? 'var(--success)' : 'var(--fg)'};">
            <button type="button" onclick="DTWeekend.toggleStep('review')" class="w-5 h-5 rounded-md border inline-flex items-center justify-center text-[11px]"
              style="${steps.review ? 'background:var(--success);border-color:var(--success);color:#fff;' : 'border-color:var(--border-strong);color:transparent;'}">✓</button>
            <span>步驟 1｜本週錯題與間隔複習清倉（5–8 分鐘 · 0 額度）</span>
          </div>
          <div class="text-[11px] pl-7" style="color:var(--muted);">
            到期語塊卡 ${chunkDue} 張 · 活躍錯題 ${activeErrs} 筆 · 實戰單字待複習 ${dueReal} 筆
          </div>
          <div class="flex flex-wrap items-center gap-2 pl-7">
            <button type="button" onclick="DTWeekend.openChunkSrsClear()" class="btn-press h-8 px-3 rounded-xl text-xs font-semibold"
              style="background:var(--accent);color:var(--accent-fg);">🧠 清間隔複習 (${chunkDue})</button>
            ${activeErrs > 0 ? `
              <button type="button" onclick="DTWeekend.close();DTGrammar.open('surgery')" class="btn-press h-8 px-3 rounded-xl text-xs font-semibold"
                style="background:var(--warning-bg);color:var(--warning);">🛠️ 練錯題弱點 (${activeErrs})</button>
            ` : ''}
            <button type="button" onclick="DTWeekend.startVocabClear()" class="btn-press h-8 px-3 rounded-xl text-xs font-semibold"
              style="background:var(--card);color:var(--fg);">🔥 清實戰收藏 (${dueReal})</button>
          </div>
        </div>

        <!-- Step 2: Long Listening -->
        <div class="v5-elevated p-4 space-y-2.5 border" style="border-color:${steps.longListening ? 'rgba(52,211,153,0.4)' : 'var(--border)'};">
          <div class="text-xs font-bold flex items-center justify-between gap-2" style="color:${steps.longListening ? 'var(--success)' : 'var(--fg)'};">
            <div class="flex items-center gap-2">
              <button type="button" onclick="DTWeekend.toggleStep('longListening')" class="w-5 h-5 rounded-md border inline-flex items-center justify-center text-[11px]"
                style="${steps.longListening ? 'background:var(--success);border-color:var(--success);color:#fff;' : 'border-color:var(--border-strong);color:transparent;'}">✓</button>
              <span>步驟 2｜長篇聽力耐力實戰（12–15 分鐘 · 0 額度）</span>
            </div>
            <span class="text-[10px] font-mono" style="color:var(--muted);">${recentLongListen.length} 份可用</span>
          </div>
          <div class="pl-7">
            ${renderPackList('listening', recentLongListen, '尚未匯入週末長篇聽力包（支援 TOEIC 三組 / IELTS 討論 / Section 4 長獨白）', '開始長篇聽力 →')}
          </div>
        </div>

        <!-- Step 3: Long Reading -->
        <div class="v5-elevated p-4 space-y-2.5 border" style="border-color:${steps.longReading ? 'rgba(52,211,153,0.4)' : 'var(--border)'};">
          <div class="text-xs font-bold flex items-center justify-between gap-2" style="color:${steps.longReading ? 'var(--success)' : 'var(--fg)'};">
            <div class="flex items-center gap-2">
              <button type="button" onclick="DTWeekend.toggleStep('longReading')" class="w-5 h-5 rounded-md border inline-flex items-center justify-center text-[11px]"
                style="${steps.longReading ? 'background:var(--success);border-color:var(--success);color:#fff;' : 'border-color:var(--border-strong);color:transparent;'}">✓</button>
              <span>步驟 3｜長篇閱讀耐力實戰（15–20 分鐘 · 0 額度）</span>
            </div>
            <span class="text-[10px] font-mono" style="color:var(--muted);">${recentLongRead.length} 份可用</span>
          </div>
          <div class="pl-7">
            ${renderPackList('reading', recentLongRead, '尚未匯入週末長篇閱讀包（支援 IELTS 700–900 字段落配對 / TOEIC 跨篇）', '開始長篇閱讀 →')}
          </div>
        </div>

        <!-- Step 4: Weekly Timed Writing -->
        <div class="v5-elevated p-4 space-y-2.5 border" style="border-color:${steps.writing ? 'rgba(52,211,153,0.4)' : 'var(--border)'};">
          <div class="text-xs font-bold flex items-center gap-2" style="color:${steps.writing ? 'var(--success)' : 'var(--fg)'};">
            <button type="button" onclick="DTWeekend.toggleStep('writing')" class="w-5 h-5 rounded-md border inline-flex items-center justify-center text-[11px]"
              style="${steps.writing ? 'background:var(--success);border-color:var(--success);color:#fff;' : 'border-color:var(--border-strong);color:transparent;'}">✓</button>
            <span>步驟 4｜每週限時寫作實戰（20 或 40 分鐘 · 1 次 AI 評分）</span>
          </div>
          <div class="text-[11px] pl-7" style="color:var(--muted);">一鍵開啟寫作批改中心，套用官方 IELTS Rubric 與防幻覺查核。</div>
          <div class="flex flex-wrap items-center gap-2 pl-7">
            <button type="button" onclick="DTWeekend.startWeeklyWriting('20m_practical')" class="btn-press h-8 px-3 rounded-xl text-xs font-semibold"
              style="background:var(--accent-soft);color:var(--accent-hover);">✍️ 20m Email / Task 1</button>
            <button type="button" onclick="DTWeekend.startWeeklyWriting('40m_essay')" class="btn-press h-8 px-3 rounded-xl text-xs font-semibold"
              style="background:var(--card);color:var(--fg);border:1px solid var(--border);">📝 40m IELTS Task 2</button>
          </div>
        </div>

        <!-- Step 5: Weekly Summary & Backup -->
        <div class="v5-elevated p-4 space-y-2.5 border" style="border-color:${steps.backup ? 'rgba(52,211,153,0.4)' : 'var(--border)'};">
          <div class="text-xs font-bold flex items-center gap-2" style="color:${steps.backup ? 'var(--success)' : 'var(--fg)'};">
            <button type="button" onclick="DTWeekend.toggleStep('backup')" class="w-5 h-5 rounded-md border inline-flex items-center justify-center text-[11px]"
              style="${steps.backup ? 'background:var(--success);border-color:var(--success);color:#fff;' : 'border-color:var(--border-strong);color:transparent;'}">✓</button>
            <span>步驟 5｜本週學習週報 ＋ 備份同步（2 分鐘 · 0 額度）</span>
          </div>
          <div class="pl-7 space-y-2">
            ${metricItems.length ? `
              <div class="flex flex-wrap gap-1.5 text-[11px]">
                ${metricItems.map(txt => `<span class="px-2 py-0.5 rounded-md" style="background:var(--card);color:var(--fg-soft);">${C().escapeHtml(txt)}</span>`).join('')}
              </div>
            ` : `<div class="text-[11px]" style="color:var(--muted);">本週尚無練習紀錄，完成任一模組後將自動統計。</div>`}
            ${focusNote ? `<div class="text-[11px]" style="color:var(--success);">${focusNote}</div>` : ''}
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="DTWeekend.syncWeekendPacks()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-medium whitespace-nowrap"
                style="background:var(--card);color:var(--accent-hover);border:1px solid var(--border);">🔄 檢查新教材包</button>
              <button type="button" onclick="DTWeekend.exportAndCompleteBackup()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                style="background:var(--card);color:var(--fg);border:1px solid var(--border-strong);">📦 匯出本週備份 JSON</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return {
    open,
    close,
    render,
    renderIfOpen,
    toggleStep,
    resetWeek,
    startVocabClear,
    openChunkSrsClear,
    startWeeklyWriting,
    openLongPack,
    syncWeekendPacks,
    exportAndCompleteBackup
  };
})();
