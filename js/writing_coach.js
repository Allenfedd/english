/* ============================================================================
   英語實戰 v6.1+ — 寫作批改中心 (DTWriting / dt_output_log)
   3 階階梯 (10m PEEL / 20m T1&Email / 40m T2) · 官方 IELTS Rubric · 前端防幻覺 · 3 篇校準
   ============================================================================ */
window.DTWriting = (() => {
  const C = () => window.DTCore;
  let promptsData = null;
  let selectedTierId = '10m_peel';
  let selectedPromptId = 'peel_1';
  let boundGrammarId = '';
  let draftText = '';
  let timerSec = 600;
  let timerRunning = false;
  let timerInt = null;
  let isGrading = false;
  let lastFeedback = null;
  let calibrationResult = null;
  let calibrationRunning = false;

  const OFFICIAL_RUBRIC_SPEC = `Official IELTS Writing Band Anchors (5.0 - 8.5):
- TR/TA (Task Response/Achievement): 5.0 partial/repetitive | 6.0 addresses all parts with occasional leaps | 7.0 clear position with concrete support | 8.0 fully developed, nuanced, zero tangents.
- CC (Coherence & Cohesion): 5.0 mechanical/abrupt links | 6.0 clear topic sentences but formulaic linkers | 7.0 smooth logical progression & natural referencing | 8.0 seamless cohesion.
- LR (Lexical Resource): 5.0 basic repetitive vocabulary | 6.0 attempts less common lexis with collocation slips | 7.0 natural collocations & accurate register | 8.0 precise, idiomatic, subtle tone control.
- GRA (Grammatical Range & Accuracy): 5.0 mostly simple sentences with basic errors | 6.0 mix of simple/complex with non-impeding errors | 7.0 frequent error-free complex structures | 8.0 wide range with rare slips.
HARD RULES:
1. Every "evidence" and "wrong_en" MUST be an EXACT verbatim substring copied from the learner's essay. Never fabricate quotes.
2. Provide at most 2 concise notes per paragraph in "paragraph_notes".
3. Provide at most 5 high-impact items in "top_fixes".
4. In "upgraded_paragraph", upgrade ONLY ONE key paragraph by +1 band while keeping the learner's original argument (do NOT rewrite the whole essay).`;

  function normForSubstr(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/['’`]/g, "'")
      .replace(/[^a-z0-9\s']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function verifyAntiHallucination(essayText, feedback) {
    const normEssay = normForSubstr(essayText);
    const copy = JSON.parse(JSON.stringify(feedback || {}));
    let ungroundedCount = 0;

    if (copy.bands && typeof copy.bands === 'object') {
      for (const dim of ['tr_ta', 'cc', 'lr', 'gra']) {
        const b = copy.bands[dim];
        if (!b || typeof b !== 'object') continue;
        const ne = normForSubstr(b.evidence);
        const grounded = Boolean(ne && ne.length >= 3 && normEssay.includes(ne));
        b._grounded = grounded;
        if (!grounded) ungroundedCount++;
      }
    }

    if (Array.isArray(copy.top_fixes)) {
      copy.top_fixes = copy.top_fixes.slice(0, 5).map(fx => {
        const nw = normForSubstr(fx?.wrong_en);
        const grounded = Boolean(nw && nw.length >= 3 && normEssay.includes(nw));
        if (!grounded) ungroundedCount++;
        return { ...fx, _grounded: grounded };
      });
    }

    copy._ungroundedCount = ungroundedCount;
    return copy;
  }

  function getMovingAverage8() {
    const entries = (C().getOutputLog().entries || []).filter(e => e && String(e.mode || '').startsWith('writing') && Array.isArray(e.overall_band_range));
    const recent = entries.slice(0, 8);
    if (!recent.length) return null;
    const sum = recent.reduce((acc, e) => acc + ((Number(e.overall_band_range[0]) + Number(e.overall_band_range[1])) / 2), 0);
    return { count: recent.length, avg: Number((sum / recent.length).toFixed(2)) };
  }

  async function loadPrompts() {
    if (promptsData) return promptsData;
    try {
      const resp = await fetch('./data/writing_prompts.json');
      if (resp.ok) {
        promptsData = await resp.json();
        return promptsData;
      }
    } catch (e) {}
    promptsData = { tiers: [] };
    return promptsData;
  }

  function getSelectedTierAndPrompt() {
    const tiers = promptsData?.tiers || [];
    const tier = tiers.find(t => t.id === selectedTierId) || tiers[0] || { id: '10m_peel', label: '10 分鐘單段精寫', minutes: 10, min_words: 90, prompts: [] };
    const prompt = (tier.prompts || []).find(p => p.id === selectedPromptId) || (tier.prompts || [])[0] || { id: 'custom', title: '自由寫作', prompt_en: 'Write an English paragraph or essay.' };
    return { tier, prompt };
  }

  function selectTier(tierId) {
    selectedTierId = tierId;
    const { tier } = getSelectedTierAndPrompt();
    selectedPromptId = tier.prompts?.[0]?.id || '';
    stopTimer();
    timerSec = (tier.minutes || 10) * 60;
    lastFeedback = null;
    render();
  }

  function selectPrompt(promptId) {
    selectedPromptId = promptId;
    lastFeedback = null;
    render();
  }

  function setBoundGrammar(gid) {
    boundGrammarId = gid;
  }

  function setDraft(val) {
    draftText = val;
    const wcEl = document.getElementById('wt-word-count');
    if (wcEl) wcEl.textContent = String(countWords(val));
  }

  function countWords(txt) {
    return String(txt || '').trim().split(/\s+/).filter(Boolean).length;
  }

  function toggleTimer() {
    if (timerRunning) {
      stopTimer();
    } else {
      timerRunning = true;
      timerInt = setInterval(() => {
        if (timerSec > 0) timerSec--;
        else stopTimer();
        const el = document.getElementById('wt-timer-display');
        if (el) el.textContent = formatSec(timerSec);
      }, 1000);
    }
    render();
  }

  function stopTimer() {
    timerRunning = false;
    if (timerInt) { clearInterval(timerInt); timerInt = null; }
  }

  function formatSec(s) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  async function gradeEssayWithAI(promptEn, essayText, extraDirective = '') {
    const prompt = `${OFFICIAL_RUBRIC_SPEC}

Task Prompt:
${promptEn}
${extraDirective ? `\nAdditional Focus: ${extraDirective}` : ''}

Learner Essay:
"""
${essayText}
"""

Output STRICT JSON matching this schema:
{
  "overall_band_range": [6.0, 6.5],
  "bands": {
    "tr_ta": { "band": 6.5, "evidence": "exact quote from essay", "fix_zh": "40字內建議" },
    "cc":    { "band": 6.0, "evidence": "exact quote from essay", "fix_zh": "40字內建議" },
    "lr":    { "band": 6.5, "evidence": "exact quote from essay", "fix_zh": "40字內建議" },
    "gra":   { "band": 6.0, "evidence": "exact quote from essay", "fix_zh": "40字內建議" }
  },
  "paragraph_notes": [{ "p_idx": 0, "notes_zh": ["簡評1"] }],
  "top_fixes": [
    { "grammar_id": "G11", "kind": "grammar", "wrong_en": "exact quote from essay", "correct_en": "minimal fix", "why_zh": "40字內原因" }
  ],
  "upgraded_paragraph": {
    "p_idx": 0,
    "target_band_note": "升級 +1 band 示範（保留原論點）",
    "upgraded_en": "...",
    "diff_summary_zh": "..."
  },
  "upgraded_chunks": [
    { "chunk": "collocation or pattern", "zh": "自然繁中", "example_en": "..." }
  ]
}`;

    const raw = await C().callGeminiJSON(prompt, {
      coachProfile: 'feedback',
      temperature: 0.25,
      maxOutputTokens: 4096
    });
    return verifyAntiHallucination(essayText, raw);
  }

  async function submitEssay() {
    const text = String(draftText || '').trim();
    if (countWords(text) < 25) {
      C().showToast?.('請至少寫 25 字以上再送出批改');
      return;
    }
    if (!C().getApiKey?.()) {
      C().showToast?.('請先於設定抽屜填入 Gemini API Key');
      return;
    }
    const quotaCheck = C().canRunWritingReview ? C().canRunWritingReview() : { allowed: true };
    if (!quotaCheck.allowed) {
      C().showToast?.(`今日寫作批改已達上限（${quotaCheck.used}/${quotaCheck.limit} 篇），可於設定抽屜調整上限或先保留草稿`);
      return;
    }

    stopTimer();
    isGrading = true;
    render();
    try {
      const { tier, prompt } = getSelectedTierAndPrompt();
      const extra = boundGrammarId ? `Check whether the learner accurately applied grammar node ${boundGrammarId}.` : '';
      const verified = await gradeEssayWithAI(prompt.prompt_en, text, extra);
      C().recordAiCall?.('writing');
      lastFeedback = verified;

      // Save to dt_output_log
      C().addOutputLogEntry?.({
        mode: `writing_${tier.id}`,
        prompt_id: prompt.id,
        prompt_title: prompt.title,
        word_count: countWords(text),
        essay: text,
        overall_band_range: verified.overall_band_range || null,
        bands: verified.bands || null,
        top_fixes: verified.top_fixes || [],
        upgraded_paragraph: verified.upgraded_paragraph || null
      });

      // Write grounded top_fixes to dt_error_log
      (verified.top_fixes || []).forEach(fx => {
        if (fx._grounded && fx.wrong_en && fx.correct_en) {
          C().recordErrorLogEntry?.({
            kind: fx.kind || 'grammar',
            grammar_id: fx.grammar_id || null,
            wrong_en: fx.wrong_en,
            correct_en: fx.correct_en,
            origin: { module: 'writing', ref: prompt.id }
          });
        }
      });

      C().showToast?.('寫作批改完成！已寫入產出紀錄與錯誤日誌');
    } catch (e) {
      C().showToast?.(`寫作批改失敗：${e?.message || '請稍後再試'}`);
    } finally {
      isGrading = false;
      render();
    }
  }

  function addUpgradedChunkToSRS(idx) {
    const ch = lastFeedback?.upgraded_chunks?.[idx];
    if (!ch || !window.DTChunkSRS) return;
    const res = window.DTChunkSRS.addCard({
      type: 'chunk_cloze',
      front_zh: ch.zh || '寫作升級語塊',
      cloze_en: ch.example_en && ch.example_en.toLowerCase().includes(ch.chunk.toLowerCase())
        ? ch.example_en.replace(new RegExp(C().escapeRegex(ch.chunk), 'i'), '___')
        : `Writing upgrade: ___`,
      answer_en: ch.chunk,
      source: 'writing_upgrade'
    });
    C().showToast?.(res.added ? `已加入間隔複習：${ch.chunk}` : '此語塊已在間隔複習庫中');
  }

  async function runCalibration() {
    if (!C().getApiKey?.()) {
      C().showToast?.('請先設定 Gemini API Key 再跑寫作校準');
      return null;
    }
    calibrationRunning = true;
    calibrationResult = null;
    render();
    try {
      const resp = await fetch('./data/calibration/essays.json');
      const data = await resp.json();
      const maxDev = Number(data.maxAllowedDeviation || 0.5);
      const rows = [];
      for (const item of (data.essays || [])) {
        const fb = await gradeEssayWithAI(item.prompt, item.essay);
        const range = Array.isArray(fb.overall_band_range) ? fb.overall_band_range : [0, 0];
        const mid = (Number(range[0]) + Number(range[1])) / 2;
        const dev = Math.abs(mid - Number(item.expected_band));
        rows.push({
          id: item.id,
          expected: item.expected_band,
          predicted: mid,
          range,
          deviation: Number(dev.toFixed(2)),
          pass: dev <= maxDev
        });
      }
      calibrationResult = {
        passedAll: rows.every(r => r.pass),
        rows
      };
      C().showToast?.(calibrationResult.passedAll ? '🎯 3 篇寫作評分校準全數通過（偏差 ≤ 0.5）' : '⚠️ 部分校準樣本偏差超過 0.5 分');
      return calibrationResult;
    } catch (e) {
      C().showToast?.(`校準失敗：${e?.message || '錯誤'}`);
      return null;
    } finally {
      calibrationRunning = false;
      render();
    }
  }

  async function open(tierId) {
    await loadPrompts();
    if (tierId) {
      selectedTierId = tierId;
      const { tier } = getSelectedTierAndPrompt();
      selectedPromptId = tier.prompts?.[0]?.id || '';
      timerSec = (tier.minutes || 10) * 60;
    }
    const modal = document.getElementById('modal-writing');
    if (modal) modal.classList.remove('hidden');
    render();
  }

  function close() {
    stopTimer();
    const modal = document.getElementById('modal-writing');
    if (modal) modal.classList.add('hidden');
  }

  function render() {
    const root = document.getElementById('modal-writing-body');
    if (!root) return;
    const tiers = promptsData?.tiers || [];
    const { tier, prompt } = getSelectedTierAndPrompt();
    const hideScore = C().getHideEstimatedScore ? C().getHideEstimatedScore() : false;
    const ma8 = getMovingAverage8();
    const quota = C().canRunWritingReview ? C().canRunWritingReview() : { used: 0, limit: 2 };
    const wc = countWords(draftText);

    root.innerHTML = `
      <div class="space-y-4 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1.5">
            ${tiers.map(t => `
              <button type="button" onclick="DTWriting.selectTier('${C().escapeAttr(t.id)}')" class="btn-press px-3 py-1.5 rounded-xl font-semibold"
                style="${selectedTierId === t.id ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--elevated);color:var(--muted);'}">${C().escapeHtml(t.label)}</button>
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
              <option value="">（選填）綁定目標文法節點 G01–G24</option>
              ${(C().GRAMMAR_MASTER_NODES || []).map(n => `<option value="${n.id}" ${boundGrammarId === n.id ? 'selected' : ''}>${n.id} · ${C().escapeHtml(n.title)}</option>`).join('')}
            </select>
          ` : `
            <div class="rounded-xl px-3 py-2 flex items-center justify-between" style="background:var(--elevated);color:var(--muted);">
              <span>建議字數 ≥ ${tier.min_words} 字</span>
              <span class="font-mono" id="wt-timer-display">${formatSec(timerSec)}</span>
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
                ${timerRunning ? '⏸ ' : '⏱ '}${formatSec(timerSec)}
              </button>
            </div>
          </div>
          <textarea rows="8" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off"
            oninput="DTWriting.setDraft(this.value)"
            placeholder="在此作答（不會出現瀏覽器紅線提示，模擬真實考試手感）..."
            class="w-full rounded-xl p-3.5 text-sm font-reading leading-relaxed outline-none border"
            style="background:var(--card);color:var(--fg);border-color:var(--border);">${C().escapeHtml(draftText)}</textarea>
          <button type="button" onclick="DTWriting.submitEssay()" ${isGrading ? 'disabled' : ''} class="btn-press w-full py-2.5 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">
            ${isGrading ? 'AI 依官方 IELTS Rubric 批改與防幻覺驗證中...' : '送出批改（1 次 AI 額度）'}
          </button>
        </div>

        ${lastFeedback ? `
          <div class="space-y-3 pt-2 border-t border-white/[0.08]">
            ${!hideScore && Array.isArray(lastFeedback.overall_band_range) ? `
              <div class="p-3.5 rounded-xl flex items-center justify-between" style="background:var(--elevated);">
                <span class="font-bold" style="color:var(--fg);">預估分數區間</span>
                <span class="text-lg font-bold font-mono" style="color:var(--accent-hover);">Band ${lastFeedback.overall_band_range[0]} – ${lastFeedback.overall_band_range[1]}</span>
              </div>
            ` : `<div class="p-2.5 rounded-xl text-[11px]" style="background:var(--elevated);color:var(--muted);">🙈 已開啟隱藏預估分數模式，專注看下方最該改的修正點。</div>`}

            ${lastFeedback.bands ? `
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${[['tr_ta', 'TR/TA 任務回應'], ['cc', 'CC 連貫銜接'], ['lr', 'LR 詞彙資源'], ['gra', 'GRA 文法多樣準確']].map(([k, lbl]) => {
                  const b = lastFeedback.bands[k];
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
                      <div class="font-zh" style="color:var(--fg-soft);">${C().escapeHtml(b.fix_zh || '')}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}

            ${Array.isArray(lastFeedback.top_fixes) && lastFeedback.top_fixes.length ? `
              <div class="p-3.5 rounded-xl space-y-2" style="background:var(--elevated);">
                <div class="font-bold" style="color:var(--warning);">🛠️ 最該優先改的修正點（Top Fixes）</div>
                ${lastFeedback.top_fixes.map(fx => `
                  <div class="p-2.5 rounded-lg space-y-0.5" style="background:var(--card);${fx._grounded === false ? 'opacity:0.55;' : ''}">
                    <div class="font-en" style="color:var(--danger);">✗ ${C().escapeHtml(fx.wrong_en)}</div>
                    <div class="font-en" style="color:var(--ok);">✓ ${C().escapeHtml(fx.correct_en)}</div>
                    <div class="font-zh text-[11px]" style="color:var(--muted);">${fx.grammar_id ? `[${C().escapeHtml(fx.grammar_id)}] ` : ''}${C().escapeHtml(fx.why_zh || '')}</div>
                    ${fx._grounded === false ? `<div class="text-[10.5px]" style="color:var(--warning);">⚠️ 未對應原文逐字片段，不列入計分參考</div>` : ''}
                  </div>
                `).join('')}
              </div>
            ` : ''}

            ${lastFeedback.upgraded_paragraph?.upgraded_en ? `
              <div class="p-3.5 rounded-xl space-y-1.5 border border-purple-400/25" style="background:var(--elevated);">
                <div class="font-bold" style="color:var(--accent-hover);">✨ 單段 +1 Band 升級示範（保留原論點）</div>
                <div class="font-en leading-relaxed" style="color:var(--fg);">${C().escapeHtml(lastFeedback.upgraded_paragraph.upgraded_en)}</div>
                ${lastFeedback.upgraded_paragraph.diff_summary_zh ? `<div class="font-zh text-[11px]" style="color:var(--muted);">${C().escapeHtml(lastFeedback.upgraded_paragraph.diff_summary_zh)}</div>` : ''}
              </div>
            ` : ''}

            ${Array.isArray(lastFeedback.upgraded_chunks) && lastFeedback.upgraded_chunks.length ? `
              <div class="p-3.5 rounded-xl space-y-2" style="background:var(--elevated);">
                <div class="font-bold" style="color:var(--fg);">📌 推薦加入間隔複習的升級語塊</div>
                <div class="flex flex-wrap gap-1.5">
                  ${lastFeedback.upgraded_chunks.map((ch, ci) => `
                    <button type="button" onclick="DTWriting.addUpgradedChunkToSRS(${ci})" class="btn-press px-2.5 py-1.5 rounded-lg font-en text-[11.5px]" style="background:var(--accent-soft);color:var(--accent-hover);">+ ${C().escapeHtml(ch.chunk)}（${C().escapeHtml(ch.zh || '')}）</button>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        ` : ''}

        ${calibrationResult ? `
          <div class="p-3.5 rounded-xl space-y-1.5 border" style="background:var(--elevated);border-color:${calibrationResult.passedAll ? 'var(--ok)' : 'var(--warning)'};">
            <div class="font-bold">🎯 校準測試結果：${calibrationResult.passedAll ? '全數通過 (≤ 0.5)' : '需微調'}</div>
            ${calibrationResult.rows.map(r => `<div class="font-mono text-[11px]">${r.id}: 基準 ${r.expected} vs 估計 ${r.predicted}（偏差 ${r.deviation}）${r.pass ? '✓' : '✗'}</div>`).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  return {
    OFFICIAL_RUBRIC_SPEC,
    verifyAntiHallucination,
    getMovingAverage8,
    loadPrompts,
    selectTier,
    selectPrompt,
    setBoundGrammar,
    setDraft,
    toggleTimer,
    submitEssay,
    addUpgradedChunkToSRS,
    runCalibration,
    open,
    close,
    render
  };
})();
