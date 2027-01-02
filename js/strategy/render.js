/* ============================================================================
   Dual-Track English OS — Exam Strategy Modal Renderer (#modal-strategy)
   ============================================================================ */
window.__DTStrategyModules = window.__DTStrategyModules || {};

window.__DTStrategyModules.render = function createStrategyRender(ctx) {
  const { esc, st, getCards, getCardById, getStore, pickWeeklyCard, getTrapLabel, getDashboardStats } = ctx;

  function renderCardTab() {
    const cards = getCards();
    if (!cards.length) {
      return '<div class="text-sm p-6 text-center" style="color:var(--muted);">策略卡資料載入中，請稍候…</div>';
    }
    const weekly = pickWeeklyCard();
    const card = getCardById(st.viewingCardId) || weekly || cards[0];
    const store = getStore();
    const prog = store.progress[card.id] || { status: 'unseen' };
    const isPinned = store.prefs.pinnedCardId === card.id;
    const isWeekly = weekly && weekly.id === card.id;

    const statusBadge = prog.status === 'mastered'
      ? '<span class="px-2 py-0.5 text-[11px] font-bold rounded-full" style="background:rgba(52,211,153,0.18);color:var(--success);">已熟練</span>'
      : prog.status === 'learning'
        ? '<span class="px-2 py-0.5 text-[11px] font-bold rounded-full" style="background:rgba(251,191,36,0.18);color:var(--warning);">演練中</span>'
        : '<span class="px-2 py-0.5 text-[11px] font-bold rounded-full" style="background:var(--card);color:var(--muted);">未讀</span>';

    const cardOptions = cards.map(c => {
      const mark = store.progress[c.id]?.status === 'mastered' ? '✓ ' : (c.id === weekly?.id ? '★ ' : '');
      return `<option value="${esc(c.id)}" ${c.id === card.id ? 'selected' : ''}>${mark}[${esc(c.id)}] ${esc(c.exam)} · ${esc(c.title_zh)}</option>`;
    }).join('');

    const stepsHtml = (card.steps_zh || []).map(step =>
      `<li class="text-xs sm:text-sm leading-relaxed" style="color:var(--fg-soft);">${esc(step)}</li>`
    ).join('');

    const treeHtml = Array.isArray(card.decision_tree) && card.decision_tree.length
      ? `<div class="mt-3 border rounded-xl overflow-hidden" style="border-color:var(--border);background:var(--card);">
           <button type="button" onclick="window.DTStrategy.toggleDecisionTree()"
             class="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold transition"
             style="color:var(--accent-hover);">
             <span>🌳 考場秒判流程樹 (${card.decision_tree.length} 步)</span>
             <span>${st.treeOpen ? '收合 ▲' : '展開 ▼'}</span>
           </button>
           ${st.treeOpen ? `<div class="px-3.5 pb-3 space-y-2 border-t pt-2.5" style="border-color:var(--border);">
             ${card.decision_tree.map((node, i) => `
               <div class="rounded-lg p-2.5 border text-xs" style="background:var(--elevated);border-color:var(--border);">
                 <div class="font-bold" style="color:var(--fg);">Q${i + 1}. ${esc(node.q)}</div>
                 <div class="mt-1.5 flex flex-wrap gap-2">
                   <span class="px-2 py-0.5 rounded font-semibold" style="background:rgba(52,211,153,0.16);color:var(--success);">YES → ${esc(node.yes)}</span>
                   <span class="px-2 py-0.5 rounded font-semibold" style="background:rgba(244,63,94,0.16);color:#fda4af;">NO → ${esc(node.no)}</span>
                 </div>
               </div>
             `).join('')}
           </div>` : ''}
         </div>`
      : '';

    const trapsHtml = (card.traps || []).map(t => `
      <div class="p-3 rounded-xl border space-y-1.5" style="background:rgba(244,63,94,0.08);border-color:rgba(244,63,94,0.28);">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-bold px-2 py-0.5 rounded-full" style="background:rgba(244,63,94,0.22);color:#fda4af;">${esc(getTrapLabel(t.trap_type))}</span>
          <span class="text-[11px] font-bold" style="color:#fda4af;">正解：${esc(t.answer)}</span>
        </div>
        <div class="text-xs font-en" style="color:var(--fg-soft);"><span class="font-bold" style="color:var(--muted);">原文：</span>${esc(t.example_text)}</div>
        <div class="text-xs font-en font-medium" style="color:var(--fg);"><span class="font-bold" style="color:var(--muted);">題目：</span>${esc(t.example_statement)}</div>
        <div class="text-xs pt-1.5 border-t" style="border-color:rgba(244,63,94,0.2);color:var(--fg-soft);">💡 ${esc(t.how_to_spot_zh)}</div>
      </div>
    `).join('');

    const we = card.worked_example || {};
    const statementsHtml = (we.statements || []).map((stmt, idx) => {
      const revealed = st.revealedExamples.has(idx);
      return `
        <div class="p-3 rounded-xl border space-y-1.5" style="background:var(--card);border-color:var(--border);">
          <div class="flex items-start justify-between gap-2">
            <div class="text-xs sm:text-sm font-en font-semibold" style="color:var(--fg);">${idx + 1}. ${esc(stmt.text)}</div>
            ${!revealed
              ? `<button type="button" onclick="window.DTStrategy.revealExample(${idx})"
                   class="btn-press shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold"
                   style="background:var(--accent);color:var(--accent-fg);">揭曉解析</button>`
              : `<span class="shrink-0 px-2 py-0.5 rounded-full text-xs font-bold" style="background:rgba(52,211,153,0.18);color:var(--success);">${esc(stmt.answer)}</span>`
            }
          </div>
          ${revealed ? `
            <div class="pt-1.5 border-t space-y-1 text-xs" style="border-color:var(--border);">
              ${stmt.evidence_quote ? `<div class="font-en italic" style="color:var(--accent-hover);">📌 證據："${esc(stmt.evidence_quote)}"</div>` : '<div class="italic" style="color:var(--muted);">📌 原文無對應佐證</div>'}
              <div style="color:var(--fg-soft);">🧠 ${esc(stmt.reasoning_zh)}</div>
            </div>
          ` : `<div class="text-[11px]" style="color:var(--muted);">先自己判斷答案，再點「揭曉解析」對照考場推理。</div>`}
        </div>
      `;
    }).join('');

    return `
      <div class="space-y-4">
        <div class="v5-elevated flex flex-wrap items-center gap-2 p-3 rounded-xl border" style="border-color:var(--border);">
          <select aria-label="目標考試" onchange="window.DTStrategy.changeTargetExam(this.value)"
            class="text-xs font-semibold rounded-lg px-2.5 py-2 outline-none border"
            style="background:var(--card);color:var(--fg);border-color:var(--border);">
            <option value="both" ${store.prefs.targetExam === 'both' ? 'selected' : ''}>TOEIC＋IELTS</option>
            <option value="TOEIC" ${store.prefs.targetExam === 'TOEIC' ? 'selected' : ''}>僅 TOEIC</option>
            <option value="IELTS" ${store.prefs.targetExam === 'IELTS' ? 'selected' : ''}>僅 IELTS</option>
          </select>
          <select aria-label="選擇策略卡" onchange="window.DTStrategy.selectCard(this.value)"
            class="flex-1 min-w-[180px] text-xs sm:text-sm font-semibold rounded-lg px-2.5 py-2 outline-none border"
            style="background:var(--card);color:var(--fg);border-color:var(--border);">
            ${cardOptions}
          </select>
          <button type="button" onclick="window.DTStrategy.togglePinCard('${esc(card.id)}')"
            class="btn-press px-3 py-2 rounded-lg text-xs font-bold border"
            style="${isPinned
              ? 'background:rgba(251,191,36,0.22);color:var(--warning);border-color:rgba(251,191,36,0.5);'
              : 'background:var(--card);color:var(--fg-soft);border-color:var(--border);'}">
            ${isPinned ? '📌 已鎖定' : '📌 設為焦點'}
          </button>
        </div>

        <div class="p-4 rounded-2xl border space-y-2" style="background:linear-gradient(135deg, rgba(139,92,246,0.22), rgba(99,102,241,0.1));border-color:rgba(167,139,250,0.4);">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2 py-0.5 text-[11px] font-bold rounded-full font-mono" style="background:var(--accent-soft);color:var(--accent-hover);">${esc(card.id)}</span>
            <span class="px-2 py-0.5 text-[11px] font-bold rounded-full" style="background:var(--card);color:var(--fg-soft);">${esc(card.exam)} · ${esc(card.section.toUpperCase())}</span>
            ${isWeekly ? '<span class="px-2 py-0.5 text-[11px] font-bold rounded-full" style="background:rgba(251,191,36,0.22);color:var(--warning);">★ 本週主攻</span>' : ''}
            ${statusBadge}
            <span class="ml-auto text-xs font-semibold tabular-nums" style="color:var(--fg-soft);">⏱ 每題預算 ${Number(card.time_budget_sec || 60)} 秒</span>
          </div>
          <h3 class="text-base sm:text-lg font-bold tracking-tight" style="color:var(--fg);">${esc(card.title_zh)}</h3>
          <p class="text-xs sm:text-sm leading-relaxed rounded-xl px-3 py-2 border" style="background:var(--card);border-color:var(--border);color:var(--fg);">
            🎯 <span class="font-semibold" style="color:var(--accent-hover);">核心口訣：</span>${esc(card.core_rule_zh)}
          </p>
        </div>

        <div class="v5-elevated p-4 rounded-2xl border" style="border-color:var(--border);">
          <h4 class="text-xs font-bold uppercase tracking-wider mb-2" style="color:var(--muted);">考場執行步驟 (Step-by-Step)</h4>
          <ul class="space-y-1.5">${stepsHtml}</ul>
          ${treeHtml}
        </div>

        <div class="space-y-2">
          <h4 class="text-xs font-bold uppercase tracking-wider" style="color:var(--muted);">常見誘答陷阱 (${(card.traps || []).length})</h4>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${trapsHtml}</div>
        </div>

        <div class="v5-elevated p-4 rounded-2xl border space-y-3" style="border-color:var(--border);">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-bold uppercase tracking-wider" style="color:var(--fg-soft);">🔍 拆解範例（先遮答案自行判斷）</h4>
            <span class="text-[11px]" style="color:var(--muted);">100% 自製模擬短文</span>
          </div>
          <div class="p-3 rounded-xl border text-xs sm:text-sm font-en leading-relaxed whitespace-pre-line" style="background:var(--card);border-color:var(--border);color:var(--fg-soft);">${esc(we.passage || '')}</div>
          <div class="space-y-2">${statementsHtml}</div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border" style="background:rgba(52,211,153,0.1);border-color:rgba(52,211,153,0.32);">
          <div class="text-xs space-y-0.5" style="color:var(--fg-soft);">
            <div class="font-bold" style="color:var(--success);">考前自檢清單：</div>
            ${(card.self_check_zh || []).map(q => `<div>☐ ${esc(q)}</div>`).join('')}
          </div>
          <button type="button" onclick="window.DTStrategy.completeCardStudy('${esc(card.id)}')"
            class="btn-press px-4 py-2 rounded-xl text-xs sm:text-sm font-bold"
            style="background:var(--success);color:#0b1116;">
            ✅ 完成讀卡與拆解
          </button>
        </div>
      </div>
    `;
  }

  function renderStatsTab() {
    const stats = getDashboardStats();
    const cellStyle = (acc) => {
      if (acc === null) return 'background:var(--card);color:var(--muted);';
      if (acc >= 85) return 'background:rgba(52,211,153,0.2);color:var(--success);font-weight:700;';
      if (acc >= 65) return 'background:rgba(251,191,36,0.2);color:var(--warning);font-weight:700;';
      return 'background:rgba(244,63,94,0.22);color:#fda4af;font-weight:700;';
    };

    const heatmapHtml = stats.heatmapRows.length
      ? `<div class="overflow-x-auto">
           <table class="w-full text-xs border-collapse">
             <thead>
               <tr class="border-b" style="color:var(--muted);border-color:var(--border);">
                 <th class="text-left py-2 pr-2 font-bold">題型</th>
                 ${stats.buckets.map(b => `<th class="py-2 px-1 text-center font-bold">${esc(b)}</th>`).join('')}
               </tr>
             </thead>
             <tbody class="divide-y" style="border-color:var(--border);">
               ${stats.heatmapRows.map(r => `
                 <tr>
                   <td class="py-2 pr-2 font-bold whitespace-nowrap" style="color:var(--fg);">${esc(r.qType)} <span class="text-[10px]" style="color:var(--muted);">${esc(r.exam)}</span></td>
                   ${r.cells.map(c => `
                     <td class="py-1.5 px-1 text-center">
                       <div class="rounded-lg py-1 px-1.5 tabular-nums" style="${cellStyle(c.acc)}">
                         ${c.acc !== null ? `${c.acc}%` : '—'}
                         ${c.timeoutRate > 0 ? `<div class="text-[9px]" style="color:#fda4af;">⏱${c.timeoutRate}%</div>` : ''}
                       </div>
                     </td>
                   `).join('')}
                 </tr>
               `).join('')}
             </tbody>
           </table>
         </div>`
      : '<div class="text-xs py-4 text-center" style="color:var(--muted);">尚無限時演練紀錄。完成一次週末挑戰或週間策略快練後，這裡會自動呈現近 4 週熱力圖。</div>';

    const trapsHtml = stats.topTraps.length
      ? stats.topTraps.map((t, idx) => {
          const isOpen = st.expandedTrap === t.trapType;
          return `
            <div class="border rounded-xl overflow-hidden" style="border-color:rgba(244,63,94,0.3);background:rgba(244,63,94,0.06);">
              <button type="button" onclick="window.DTStrategy.toggleTrapExpand('${esc(t.trapType)}')"
                class="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold"
                style="color:var(--fg);">
                <span>#${idx + 1} ${esc(t.labelZh)} <span class="font-mono font-normal" style="color:var(--muted);">(${esc(t.trapType)})</span></span>
                <span class="px-2 py-0.5 rounded-full text-[11px]" style="background:rgba(244,63,94,0.25);color:#fda4af;">${t.count} 次 ${isOpen ? '▲' : '▼'}</span>
              </button>
              ${isOpen ? `<div class="px-3.5 pb-3 pt-2 border-t space-y-1.5" style="border-color:rgba(244,63,94,0.2);background:var(--card);">
                ${t.examples.map(ex => `
                  <div class="text-xs p-2 rounded-lg border" style="background:var(--elevated);border-color:var(--border);">
                    <div class="text-[10px]" style="color:var(--muted);">${esc(ex.date)} · ${esc(ex.cardId)} · ${esc(ex.qType)}</div>
                    ${ex.question ? `<div class="font-en font-medium mt-0.5" style="color:var(--fg);">${esc(ex.question)}</div>` : ''}
                    ${ex.correctAnswer ? `<div class="mt-0.5" style="color:var(--success);">正解：${esc(ex.correctAnswer)}</div>` : ''}
                  </div>
                `).join('')}
              </div>` : ''}
            </div>
          `;
        }).join('')
      : '<div class="text-xs py-3 text-center" style="color:var(--muted);">近 60 天尚無踩雷紀錄，保持敏銳度！</div>';

    const pacingHtml = stats.pacing.length
      ? stats.pacing.map(p => {
          const pct = Math.min(140, Math.round(p.ratio * 100));
          const barColor = p.ratio > 1 ? '#f43f5e' : p.ratio >= 0.75 ? '#f59e0b' : '#34d399';
          return `
            <div class="space-y-1">
              <div class="flex justify-between text-xs">
                <span class="font-bold" style="color:var(--fg-soft);">${esc(p.qType)} (${esc(p.exam)})</span>
                <span class="font-mono tabular-nums" style="color:${p.ratio > 1 ? '#fda4af' : 'var(--muted)'};">${p.avgSec}s / ${p.budgetSec}s (${pct}%)</span>
              </div>
              <div class="h-2 rounded-full overflow-hidden" style="background:var(--card);">
                <div class="h-full rounded-full" style="width:${Math.min(100, pct)}%;background:${barColor};"></div>
              </div>
            </div>
          `;
        }).join('')
      : '<div class="text-xs py-2 text-center" style="color:var(--muted);">尚無配速數據。</div>';

    return `
      <div class="space-y-4">
        <div class="grid grid-cols-2 gap-2.5 text-center">
          <div class="v5-elevated p-3 rounded-xl border" style="border-color:var(--border);">
            <div class="text-lg font-extrabold tabular-nums" style="color:var(--accent-hover);">${stats.totalDrills}</div>
            <div class="text-[11px] font-semibold" style="color:var(--muted);">累計演練次數</div>
          </div>
          <div class="v5-elevated p-3 rounded-xl border" style="border-color:var(--border);">
            <div class="text-lg font-extrabold tabular-nums" style="color:var(--success);">${stats.masteredCount} / ${getCards().length || 20}</div>
            <div class="text-[11px] font-semibold" style="color:var(--muted);">已熟練策略卡</div>
          </div>
        </div>

        <div class="v5-elevated p-4 rounded-2xl border space-y-2" style="border-color:var(--border);">
          <h4 class="text-xs font-bold uppercase tracking-wider" style="color:var(--muted);">📊 題型近 4 週熱力圖（角落標示超時比例）</h4>
          ${heatmapHtml}
        </div>

        <div class="v5-elevated p-4 rounded-2xl border space-y-2.5" style="border-color:var(--border);">
          <h4 class="text-xs font-bold uppercase tracking-wider" style="color:var(--muted);">🚨 最常中招陷阱 Top 3（點擊展開錯題）</h4>
          ${trapsHtml}
        </div>

        <div class="v5-elevated p-4 rounded-2xl border space-y-2.5" style="border-color:var(--border);">
          <h4 class="text-xs font-bold uppercase tracking-wider" style="color:var(--muted);">⏱ 各題型平均配速 vs 考場預算</h4>
          ${pacingHtml}
        </div>
      </div>
    `;
  }

  function render() {
    const body = document.getElementById('strategy-modal-body');
    const tabsEl = document.getElementById('strategy-modal-tabs');
    if (!body || !tabsEl) return;

    const tabs = [
      { id: 'card', label: '📖 本週策略卡' },
      { id: 'stats', label: '📊 陷阱與熱力圖' }
    ];
    tabsEl.innerHTML = tabs.map(t => `
      <button type="button" onclick="window.DTStrategy.switchTab('${t.id}')"
        class="btn-press flex-1 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition"
        style="${st.activeTab === t.id
          ? 'background:var(--accent);color:var(--accent-fg);'
          : 'background:var(--elevated);color:var(--muted);'}">
        ${t.label}
      </button>
    `).join('');

    body.innerHTML = st.activeTab === 'card' ? renderCardTab() : renderStatsTab();
  }

  return { renderCardTab, renderStatsTab, render };
};
