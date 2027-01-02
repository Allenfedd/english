/* ============================================================================
   Dual-Track English OS — Writing Coach Modal Renderer (#modal-writing-body)
   ============================================================================ */
window.__DTWritingModules = window.__DTWritingModules || {};

window.__DTWritingModules.render = function createWritingRender(ctx) {
  const { C, getStateSnapshot, getSelectedTierAndPrompt, getMovingAverage8, countWords, formatSec } = ctx;

  function render() {
    const root = document.getElementById('modal-writing-body');
    if (!root) return;
    const snap = getStateSnapshot();
    const tiers = snap.promptsData?.tiers || [];
    const { tier, prompt } = getSelectedTierAndPrompt();
    const hideScore = C().getHideEstimatedScore ? C().getHideEstimatedScore() : false;
    const ma8 = getMovingAverage8();
    const quota = C().canRunWritingReview ? C().canRunWritingReview() : { used: 0, limit: 2 };
    const wc = countWords(snap.draftText);

    root.innerHTML = `
      <div class="space-y-4 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1.5">
            ${tiers.map(t => `
              <button type="button" onclick="DTWriting.selectTier('${C().escapeAttr(t.id)}')" class="btn-press px-3 py-1.5 rounded-xl font-semibold"
                style="${snap.selectedTierId === t.id ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--elevated);color:var(--muted);'}">${C().escapeHtml(t.label)}</button>
            `).join('')}
          </div>
          <div class="flex items-center gap-2 text-[11px]" style="color:var(--muted);">
            ${(!hideScore && ma8) ? `<span>近 ${ma8.count} 次均分 <strong style="color:var(--accent-hover);">${ma8.avg}</strong></span>` : ''}
            <span>今日批改 ${quota.used}/${quota.limit}</span>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select onchange="DTWriting.selectPrompt(this.value)" class="rounded-xl px-3 py-2 outline-none" style="background:var(--elevated);color:var(--fg);">
            ${(tier.prompts || []).map(p => `<option value="${C().escapeAttr(p.id)}" ${p.id === prompt.id ? 'selected' : ''}>${C().escapeHtml(p.title)}</option>`).join('')}
          </select>
          ${tier.id === '10m_peel' ? `
            <select onchange="DTWriting.setBoundGrammar(this.value)" class="rounded-xl px-3 py-2 outline-none" style="background:var(--elevated);color:var(--fg);">
              <option value="">（選填）綁定目標文法節點 G / M</option>
              <optgroup label="句法加分骨架（G01–G${String((C().GRAMMAR_MASTER_NODES || []).length || 27).padStart(2, '0')}）">
                ${(C().GRAMMAR_MASTER_NODES || []).map(n => `<option value="${n.id}" ${snap.boundGrammarId === n.id ? 'selected' : ''}>${n.id} · ${C().escapeHtml(n.title)}</option>`).join('')}
              </optgroup>
              ${(C().MICRO_TRAP_NODES || []).length ? `
                <optgroup label="防扣分微觀地雷（M01–M03）">
                  ${(C().MICRO_TRAP_NODES || []).map(n => `<option value="${n.id}" ${snap.boundGrammarId === n.id ? 'selected' : ''}>${n.id} · ${C().escapeHtml(n.title)}</option>`).join('')}
                </optgroup>
              ` : ''}
            </select>
          ` : `
            <div class="rounded-xl px-3 py-2 flex items-center justify-between" style="background:var(--elevated);color:var(--muted);">
              <span>建議字數 ≥ ${tier.min_words} 字</span>
              <span class="font-mono" id="wt-timer-display">${formatSec(snap.timerSec)}</span>
            </div>
          `}
        </div>

        <div class="p-3.5 rounded-xl font-en whitespace-pre-line leading-relaxed" style="background:var(--elevated);color:var(--fg-soft);">
          ${C().escapeHtml(prompt.prompt_en || '')}
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span style="color:var(--muted);">純文字無干擾編輯區（已關閉拼字檢查 <code class="font-mono">spellcheck="false"</code>）</span>
            <div class="flex items-center gap-2">
              <span style="color:${wc >= (tier.min_words || 90) ? 'var(--ok)' : 'var(--muted)'};">字數：<strong id="wt-word-count" class="tabular-nums">${wc}</strong> / ${tier.min_words || 90}+</span>
              <button type="button" onclick="DTWriting.toggleTimer()" class="px-2.5 py-1 rounded-lg font-mono" style="background:var(--elevated);color:var(--accent-hover);">
                ${snap.timerRunning ? '⏸ ' : '⏱ '}<span id="wt-timer-btn-text">${formatSec(snap.timerSec)}</span>
              </button>
            </div>
          </div>
          ${snap.selectedTierId === '40m_essay' ? `
            <details class="rounded-xl p-3 text-xs border" style="background:var(--elevated);border-color:rgba(129,140,248,0.35);">
              <summary class="cursor-pointer font-bold flex items-center justify-between select-none" style="color:var(--accent-hover);">
                <span>🧭 I-W-01 考前 5 分鐘規劃清單（先寫骨架再動筆）</span>
                <span class="text-[10px] font-normal" style="color:var(--muted);">展開／收合</span>
              </summary>
              <div class="mt-2 space-y-1.5" style="color:var(--fg-soft);">
                <div>☐ ① 確認題型（Agree/Disagree、Discuss both、Problem/Solution）並決定明確立場句。</div>
                <div>☐ ② 列出 Body 1 &amp; Body 2 的各 1 個核心論點（每段只講 1 件事）。</div>
                <div>☐ ③ 為每個論點補上 1 個「原因 (Why)」＋ 1 個「具體例子 (Example)」。</div>
                <div>☐ ④ 預留最後 3 分鐘專查主詞動詞一致、時態、冠詞與拼字。</div>
                ${window.DTStrategy ? `<button type="button" onclick="DTWriting.close();DTStrategy.open('card','I-W-01')" class="mt-1 text-[11px] font-semibold underline" style="color:var(--accent-hover);">開啟完整 I-W-01 策略卡 →</button>` : ''}
              </div>
            </details>
          ` : ''}
          <textarea rows="8" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off"
            oninput="DTWriting.setDraft(this.value)"
            placeholder="在此作答（不會出現瀏覽器紅線提示，模擬真實考試手感）..."
            class="w-full rounded-xl p-3.5 text-sm font-reading leading-relaxed outline-none border"
            style="background:var(--card);color:var(--fg);border-color:var(--border);">${C().escapeHtml(snap.draftText)}</textarea>
          <button type="button" onclick="DTWriting.submitEssay()" ${snap.isGrading ? 'disabled' : ''} class="btn-press w-full py-2.5 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">
            ${snap.isGrading ? 'AI 依官方 IELTS Rubric 批改與防幻覺驗證中...' : '送出批改（1 次 AI 額度）'}
          </button>
        </div>

        ${snap.lastFeedback ? `
          <div class="space-y-3 pt-2 border-t border-white/[0.08]">
            ${!hideScore && Array.isArray(snap.lastFeedback.overall_band_range) ? `
              <div class="p-3.5 rounded-xl flex items-center justify-between" style="background:var(--elevated);">
                <span class="font-bold" style="color:var(--fg);">預估分數區間</span>
                <span class="text-lg font-bold font-mono" style="color:var(--accent-hover);">Band ${snap.lastFeedback.overall_band_range[0]} – ${snap.lastFeedback.overall_band_range[1]}</span>
              </div>
            ` : `<div class="p-2.5 rounded-xl text-[11px]" style="background:var(--elevated);color:var(--muted);">🙈 已開啟隱藏預估分數模式，專注看下方最該改的修正點。</div>`}

            ${snap.lastFeedback.bound_grammar_check?.node_id ? `
              <div class="p-3 rounded-xl space-y-1 border" style="background:var(--elevated);border-color:${snap.lastFeedback.bound_grammar_check.applied ? 'rgba(52,211,153,0.35)' : 'rgba(251,191,36,0.35)'};">
                <div class="flex items-center justify-between gap-2">
                  <strong style="color:${snap.lastFeedback.bound_grammar_check.applied ? 'var(--ok)' : 'var(--warning)'};">
                    ${snap.lastFeedback.bound_grammar_check.applied ? '🎯 指定文法節點已成功輸出內化' : '⚠️ 指定文法節點尚未精準到位'} · [${C().escapeHtml(snap.lastFeedback.bound_grammar_check.node_id)}]
                  </strong>
                </div>
                ${snap.lastFeedback.bound_grammar_check.comment_zh ? `<div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(snap.lastFeedback.bound_grammar_check.comment_zh)}</div>` : ''}
              </div>
            ` : ''}

            ${snap.lastFeedback.bands ? `
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${[['tr_ta', 'TR/TA 任務回應'], ['cc', 'CC 連貫銜接'], ['lr', 'LR 詞彙資源'], ['gra', 'GRA 文法多樣準確']].map(([k, lbl]) => {
                  const b = snap.lastFeedback.bands[k];
                  if (!b) return '';
                  const dimStyle = b._grounded === false ? 'opacity:0.55;border:1px dashed var(--border);' : '';
                  return `
                    <div class="p-3 rounded-xl space-y-1" style="background:var(--elevated);${dimStyle}">
                      <div class="flex items-center justify-between">
                        <strong style="color:var(--fg);">${lbl}</strong>
                        ${!hideScore ? `<span class="font-mono font-bold" style="color:var(--accent-hover);">${b.band}</span>` : ''}
                      </div>
                      <div class="font-en text-[11px] italic" style="color:var(--muted);">"${C().escapeHtml(b.evidence || '')}"</div>
                      ${b._grounded === false ? `<div class="text-[10.5px]" style="color:var(--warning);">⚠️ 未對應原文逐字片段，不列入計分參考</div>` : ''}
                      <div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(b.fix_zh || '')}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}

            ${Array.isArray(snap.lastFeedback.paragraph_notes) && snap.lastFeedback.paragraph_notes.length ? `
              <div class="p-3.5 rounded-xl space-y-2" style="background:var(--elevated);">
                <div class="font-bold" style="color:var(--accent-hover);">📝 1v1 家教逐段眉批（Paragraph Notes）</div>
                <div class="space-y-1.5">
                  ${snap.lastFeedback.paragraph_notes.map(pn => `
                    <div class="p-2.5 rounded-lg space-y-1" style="background:var(--card);">
                      <div class="text-[11px] font-semibold" style="color:var(--accent);">第 ${(Number(pn.p_idx) || 0) + 1} 段</div>
                      ${(pn.notes_zh || []).map(nt => `<div class="font-zh leading-relaxed" style="color:var(--fg-soft);">• ${C().escapeHtml(nt)}</div>`).join('')}
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            ${Array.isArray(snap.lastFeedback.top_fixes) && snap.lastFeedback.top_fixes.length ? `
              <div class="p-3.5 rounded-xl space-y-2" style="background:var(--elevated);">
                <div class="font-bold" style="color:var(--warning);">🛠️ 最該優先改的修正點（Top Fixes）</div>
                ${snap.lastFeedback.top_fixes.map(fx => `
                  <div class="p-2.5 rounded-lg space-y-0.5" style="background:var(--card);${fx._grounded === false ? 'opacity:0.55;' : ''}">
                    <div class="font-en" style="color:var(--danger);">✗ ${C().escapeHtml(fx.wrong_en)}</div>
                    <div class="font-en" style="color:var(--ok);">✓ ${C().escapeHtml(fx.correct_en)}</div>
                    <div class="font-zh text-[11px] leading-relaxed" style="color:var(--muted);">${fx.grammar_id ? `[${C().escapeHtml(fx.grammar_id)}] ` : ''}${C().escapeHtml(fx.why_zh || '')}</div>
                    ${fx._grounded === false ? `<div class="text-[10.5px]" style="color:var(--warning);">⚠️ 未對應原文逐字片段，不列入計分參考</div>` : ''}
                  </div>
                `).join('')}
              </div>
            ` : ''}

            ${snap.lastFeedback.upgraded_paragraph?.upgraded_en ? `
              <div class="p-3.5 rounded-xl space-y-1.5 border border-purple-400/25" style="background:var(--elevated);">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="font-bold" style="color:var(--accent-hover);">✨ 第 ${(Number(snap.lastFeedback.upgraded_paragraph.p_idx) || 0) + 1} 段 · +1 Band 升級示範</div>
                  ${snap.lastFeedback.upgraded_paragraph.target_band_note ? `<span class="text-[10.5px] px-2 py-0.5 rounded-full" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(snap.lastFeedback.upgraded_paragraph.target_band_note)}</span>` : ''}
                </div>
                <div class="font-en leading-relaxed" style="color:var(--fg);">${C().escapeHtml(snap.lastFeedback.upgraded_paragraph.upgraded_en)}</div>
                ${snap.lastFeedback.upgraded_paragraph.diff_summary_zh ? `<div class="font-zh text-[11px] leading-relaxed" style="color:var(--muted);">${C().escapeHtml(snap.lastFeedback.upgraded_paragraph.diff_summary_zh)}</div>` : ''}
              </div>
            ` : ''}

            ${Array.isArray(snap.lastFeedback.upgraded_chunks) && snap.lastFeedback.upgraded_chunks.length ? `
              <div class="p-3.5 rounded-xl space-y-2" style="background:var(--elevated);">
                <div class="font-bold" style="color:var(--fg);">📌 推薦加入間隔複習的升級語塊</div>
                <div class="flex flex-wrap gap-1.5">
                  ${snap.lastFeedback.upgraded_chunks.map((ch, ci) => `
                    <button type="button" onclick="DTWriting.addUpgradedChunkToSRS(${ci})" class="btn-press px-2.5 py-1.5 rounded-lg font-en text-[11.5px]" style="background:var(--accent-soft);color:var(--accent-hover);">+ ${C().escapeHtml(ch.chunk)}（${C().escapeHtml(ch.zh || '')}）</button>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        ` : ''}

        ${snap.calibrationResult ? `
          <div class="p-3.5 rounded-xl space-y-1.5 border" style="background:var(--elevated);border-color:${snap.calibrationResult.passedAll ? 'var(--ok)' : 'var(--warning)'};">
            <div class="font-bold">🎯 校準測試結果：${snap.calibrationResult.passedAll ? '全數通過 (≤ 0.5)' : '需微調'}</div>
            ${snap.calibrationResult.rows.map(r => `<div class="font-mono text-[11px]">${r.id}: 基準 ${r.expected} vs 估計 ${r.predicted}（偏差 ${r.deviation}）${r.pass ? '✓' : '✗'}</div>`).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  return { render };
};
