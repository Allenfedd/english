/* ============================================================================
   Dual-Track English OS — Weekend / Deep Mode (4-Step Checklist + Exam Long)
   ============================================================================ */
window.DTWeekend = (() => {
  const C = () => window.DTCore;

  let listenType = 'toeic_sets'; // 'toeic_sets' | 'ielts_long'
  let listenLevel = (window.DTConfig && window.DTConfig.get('UI_PREFS.defaultReadingLevel', 'A2+')) || 'A2+';
  let readType = 'toeic_multi'; // 'toeic_multi' | 'ielts_long'
  let readLevel = (window.DTConfig && window.DTConfig.get('UI_PREFS.defaultReadingLevel', 'A2+')) || 'A2+';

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

  function setListenType(t) { listenType = t; render(); }
  function setListenLevel(l) { listenLevel = l; render(); }
  function setReadType(t) { readType = t; render(); }
  function setReadLevel(l) { readLevel = l; render(); }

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

  function prepLongListening() {
    C().touchWeekendStart();
    window.DTListening?.generateExamLong?.({ examType: listenType, level: listenLevel, openOnFinish: false });
  }

  function startLongListening() {
    C().touchWeekendStart();
    close();
    window.DTApp?.switchTab('listening');
    window.DTListening?.generateExamLong?.({ examType: listenType, level: listenLevel, openOnFinish: true });
  }

  function prepLongReading() {
    C().touchWeekendStart();
    window.DTReading?.generateExamLong?.({ examType: readType, level: readLevel, openOnFinish: false });
  }

  function startLongReading() {
    C().touchWeekendStart();
    close();
    window.DTApp?.switchTab('reading');
    window.DTReading?.generateExamLong?.({ examType: readType, level: readLevel, openOnFinish: true });
  }

  function openRecentLong(kind) {
    const list = (C().getRecentHistory?.(kind) || []).filter(r => r._examLong);
    if (!list.length) return;
    close();
    window.DTApp?.switchTab(kind);
    if (kind === 'reading') window.DTReading?.loadRecent?.(list[0].id);
    else window.DTListening?.loadRecent?.(list[0].id);
  }

  async function exportAndCompleteBackup() {
    C().touchWeekendStart();
    await window.DTApp?.exportBackupJson?.();
    C().markWeekendStep('backup', true);
  }

  function render() {
    const body = document.getElementById('weekend-modal-body');
    if (!body) return;
    const wk = C().getWeekendState();
    const steps = wk.steps || {};
    const doneCount = Object.values(steps).filter(Boolean).length;
    const dueReal = C().getDueBreakdown ? (C().getDueBreakdown().real.active ?? C().getDueBreakdown().real.due) : 0;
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

    const lvPills = ['A2+', 'B1', 'B2'];

    body.innerHTML = `
      <div class="space-y-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div style="color:var(--fg-soft);">
            完成 <strong class="tabular-nums" style="color:var(--accent-hover);">${doneCount} / 4</strong> 步 · 可隨時暫停接續
          </div>
          <div class="flex items-center gap-2">
            ${blindNode ? `
              <button type="button" onclick="DTWeekend.close();DTGrammar.open('map','${C().escapeAttr(blindNode.id)}')" class="btn-press text-[11px] font-semibold hover:underline" style="color:#fda4af;">
                順手補 1 個文法紅點 (${C().escapeHtml(blindNode.id)}) →
              </button>
            ` : ''}
            <button type="button" onclick="DTWeekend.resetWeek()" class="btn-press text-[11px]" style="color:var(--muted);">重置本週</button>
          </div>
        </div>

        <!-- Step 1: Weekly Vocab Clear -->
        <div class="v5-elevated p-4 space-y-2.5 border" style="border-color:${steps.review ? 'rgba(52,211,153,0.4)' : 'var(--border)'};">
          <div class="flex items-start justify-between gap-2">
            <div class="space-y-0.5">
              <div class="text-xs font-bold flex items-center gap-2" style="color:${steps.review ? 'var(--success)' : 'var(--fg)'};">
                <button type="button" onclick="DTWeekend.toggleStep('review')" class="w-5 h-5 rounded-md border inline-flex items-center justify-center text-[11px]"
                  style="${steps.review ? 'background:var(--success);border-color:var(--success);color:#fff;' : 'border-color:var(--border-strong);color:transparent;'}">✓</button>
                <span>步驟 1｜本週清倉（約 5 分鐘 · 0 Token）</span>
              </div>
              <div class="text-[11px] pl-7" style="color:var(--muted);">
                ${dueReal > 0 ? `實戰收藏目前有 ${dueReal} 筆待複習（本輪上限 15 張）` : '實戰收藏目前全數已學會 ✓'}
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 pl-7">
            <button type="button" onclick="DTWeekend.startVocabClear()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
              style="background:var(--accent);color:var(--accent-fg);">
              ${dueReal > 0 ? '開始清倉複習' : '標記完成 ✓'}
            </button>
            <button type="button" onclick="DTWeekend.prepLongListening()" class="btn-press h-9 px-3 rounded-xl text-[11px] font-medium whitespace-nowrap"
              style="background:var(--card);color:var(--accent-hover);border:1px solid var(--border);">⏳ 先背景準備長篇聽力</button>
          </div>
        </div>

        <!-- Step 2: Long Listening -->
        <div class="v5-elevated p-4 space-y-2.5 border" style="border-color:${steps.longListening ? 'rgba(52,211,153,0.4)' : 'var(--border)'};">
          <div class="text-xs font-bold flex items-center gap-2" style="color:${steps.longListening ? 'var(--success)' : 'var(--fg)'};">
            <button type="button" onclick="DTWeekend.toggleStep('longListening')" class="w-5 h-5 rounded-md border inline-flex items-center justify-center text-[11px]"
              style="${steps.longListening ? 'background:var(--success);border-color:var(--success);color:#fff;' : 'border-color:var(--border-strong);color:transparent;'}">✓</button>
            <span>步驟 2｜長篇聽力連播實戰（約 12–15 分鐘）</span>
          </div>
          <div class="pl-7 space-y-2">
            <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button type="button" onclick="DTWeekend.setListenType('toeic_sets')" class="btn-press px-2.5 py-1 rounded-lg font-semibold"
                style="${listenType === 'toeic_sets' ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--card);color:var(--muted);'}">TOEIC 職場組題</button>
              <button type="button" onclick="DTWeekend.setListenType('ielts_long')" class="btn-press px-2.5 py-1 rounded-lg font-semibold"
                style="${listenType === 'ielts_long' ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--card);color:var(--muted);'}">IELTS 討論與獨白</button>
              <span class="mx-0.5 opacity-30">|</span>
              ${lvPills.map(lv => `
                <button type="button" onclick="DTWeekend.setListenLevel('${lv}')" class="btn-press px-2 py-1 rounded-lg font-mono font-semibold"
                  style="${listenLevel === lv ? 'background:var(--card);color:var(--fg);border:1px solid var(--border-strong);' : 'color:var(--muted);'}">${lv}</button>
              `).join('')}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="DTWeekend.startLongListening()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                style="background:var(--accent);color:var(--accent-fg);">開始長篇聽力</button>
              ${recentLongListen.length ? `
                <button type="button" onclick="DTWeekend.openRecentLong('listening')" class="btn-press h-9 px-3 rounded-xl text-[11px] font-medium whitespace-nowrap"
                  style="background:var(--card);color:var(--fg-soft);">重溫歷史長篇 (${recentLongListen.length})</button>
              ` : ''}
            </div>
          </div>
        </div>

        <!-- Step 3: Long Reading -->
        <div class="v5-elevated p-4 space-y-2.5 border" style="border-color:${steps.longReading ? 'rgba(52,211,153,0.4)' : 'var(--border)'};">
          <div class="text-xs font-bold flex items-center gap-2" style="color:${steps.longReading ? 'var(--success)' : 'var(--fg)'};">
            <button type="button" onclick="DTWeekend.toggleStep('longReading')" class="w-5 h-5 rounded-md border inline-flex items-center justify-center text-[11px]"
              style="${steps.longReading ? 'background:var(--success);border-color:var(--success);color:#fff;' : 'border-color:var(--border-strong);color:transparent;'}">✓</button>
            <span>步驟 3｜長篇閱讀實戰（約 12–15 分鐘）</span>
          </div>
          <div class="pl-7 space-y-2">
            <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button type="button" onclick="DTWeekend.setReadType('toeic_multi')" class="btn-press px-2.5 py-1 rounded-lg font-semibold"
                style="${readType === 'toeic_multi' ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--card);color:var(--muted);'}">TOEIC 跨篇交叉閱讀</button>
              <button type="button" onclick="DTWeekend.setReadType('ielts_long')" class="btn-press px-2.5 py-1 rounded-lg font-semibold"
                style="${readType === 'ielts_long' ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--card);color:var(--muted);'}">IELTS 長文與 T/F/NG</button>
              <span class="mx-0.5 opacity-30">|</span>
              ${lvPills.map(lv => `
                <button type="button" onclick="DTWeekend.setReadLevel('${lv}')" class="btn-press px-2 py-1 rounded-lg font-mono font-semibold"
                  style="${readLevel === lv ? 'background:var(--card);color:var(--fg);border:1px solid var(--border-strong);' : 'color:var(--muted);'}">${lv}</button>
              `).join('')}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="DTWeekend.startLongReading()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                style="background:var(--accent);color:var(--accent-fg);">開始長篇閱讀</button>
              <button type="button" onclick="DTWeekend.prepLongReading()" class="btn-press h-9 px-3 rounded-xl text-[11px] font-medium whitespace-nowrap"
                style="background:var(--card);color:var(--accent-hover);border:1px solid var(--border);">⏳ 背景準備</button>
              ${recentLongRead.length ? `
                <button type="button" onclick="DTWeekend.openRecentLong('reading')" class="btn-press h-9 px-3 rounded-xl text-[11px] font-medium whitespace-nowrap"
                  style="background:var(--card);color:var(--fg-soft);">重溫歷史長篇 (${recentLongRead.length})</button>
              ` : ''}
            </div>
          </div>
        </div>

        <!-- Step 4: Weekly Summary & Backup -->
        <div class="v5-elevated p-4 space-y-2.5 border" style="border-color:${steps.backup ? 'rgba(52,211,153,0.4)' : 'var(--border)'};">
          <div class="text-xs font-bold flex items-center gap-2" style="color:${steps.backup ? 'var(--success)' : 'var(--fg)'};">
            <button type="button" onclick="DTWeekend.toggleStep('backup')" class="w-5 h-5 rounded-md border inline-flex items-center justify-center text-[11px]"
              style="${steps.backup ? 'background:var(--success);border-color:var(--success);color:#fff;' : 'border-color:var(--border-strong);color:transparent;'}">✓</button>
            <span>步驟 4｜本週小結 ＋ 一鍵備份（約 2 分鐘 · 0 Token）</span>
          </div>
          <div class="pl-7 space-y-2">
            ${metricItems.length ? `
              <div class="flex flex-wrap gap-1.5 text-[11px]">
                ${metricItems.map(txt => `<span class="px-2 py-0.5 rounded-md" style="background:var(--card);color:var(--fg-soft);">${C().escapeHtml(txt)}</span>`).join('')}
              </div>
            ` : `<div class="text-[11px]" style="color:var(--muted);">本週尚無練習紀錄，完成任一模組後將自動統計。</div>`}
            ${rep.focusMins ? `<div class="text-[11px]" style="color:var(--success);">⏱ 本次深度專注約 ${rep.focusMins} 分鐘</div>` : ''}
            <button type="button" onclick="DTWeekend.exportAndCompleteBackup()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
              style="background:var(--card);color:var(--fg);border:1px solid var(--border-strong);">📦 匯出本週備份 JSON</button>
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
    setListenType,
    setListenLevel,
    setReadType,
    setReadLevel,
    toggleStep,
    resetWeek,
    startVocabClear,
    prepLongListening,
    startLongListening,
    prepLongReading,
    startLongReading,
    openRecentLong,
    exportAndCompleteBackup
  };
})();
