/* ============================================================================
   英語實戰 v6.1+ — 泛聽泛讀中心 (DTInput / dt_input_log)
   30 秒快登 · 分級免費來源 · 選用輕量摘要檢查 · 近 10 筆難度自動導航 · 季 25h 儀表
   ============================================================================ */
window.DTInput = (() => {
  const C = () => window.DTCore;
  let sourcesCache = null;
  let levelFilter = 'ALL';
  let typeFilter = 'ALL';
  let activeSubTab = 'log'; // 'log' | 'sources' | 'dashboard'
  let aiChecking = false;

  async function loadSources() {
    if (Array.isArray(sourcesCache)) return sourcesCache;
    try {
      const resp = await fetch('./data/input_sources.json');
      if (resp.ok) {
        const json = await resp.json();
        if (Array.isArray(json?.sources)) {
          sourcesCache = json.sources;
          return sourcesCache;
        }
      }
    } catch (e) {}
    return [];
  }

  function getDifficultyAdvice(entries) {
    const recent = (Array.isArray(entries) ? entries : []).slice(0, 10);
    if (recent.length < 5) return null;
    const hardCount = recent.filter(e => e.felt_difficulty === 'hard').length;
    const easyCount = recent.filter(e => e.felt_difficulty === 'easy').length;
    if (hardCount > 5) {
      return {
        direction: 'down',
        tone: 'warning',
        text: `📉 近 ${recent.length} 筆有 ${hardCount} 筆體感偏難，建議暫時降一級來源（維持 95% 可理解度效果最好）。`
      };
    }
    if (easyCount >= 7) {
      return {
        direction: 'up',
        tone: 'ok',
        text: `📈 近 ${recent.length} 筆有 ${easyCount} 筆體感輕鬆，已經可以往上一級來源挑戰囉！`
      };
    }
    return null;
  }

  function getStats(todayStr) {
    const log = C().getInputLog();
    const entries = log.entries || [];
    const today = todayStr || C().getTodayStr();
    const days7 = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today + 'T12:00:00');
      d.setDate(d.getDate() - i);
      days7.push(d.toISOString().slice(0, 10));
    }
    const dayMins = Object.fromEntries(days7.map(d => [d, 0]));
    const cutoff90 = (() => {
      const d = new Date(today + 'T12:00:00');
      d.setDate(d.getDate() - 90);
      return d.toISOString().slice(0, 10);
    })();

    let weekMinutes = 0;
    let quarterMinutes = 0;
    let listenMins = 0;
    let readMins = 0;
    const accentCounts = {};
    const dateSet = new Set();

    entries.forEach(e => {
      if (!e || !e.date) return;
      const m = Number(e.minutes || 0);
      dateSet.add(e.date);
      if (e.date in dayMins) {
        dayMins[e.date] += m;
        weekMinutes += m;
      }
      if (e.date >= cutoff90) {
        quarterMinutes += m;
        if (e.type === 'reading') readMins += m;
        else listenMins += m;
        const acc = e.accent || 'mixed';
        accentCounts[acc] = (accentCounts[acc] || 0) + m;
      }
    });

    // Streak calculation
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const d = new Date(today + 'T12:00:00');
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().slice(0, 10);
      if (dateSet.has(ds)) streak++;
      else if (i > 0) break;
    }

    return {
      entries,
      days7,
      dayMins,
      weekMinutes,
      quarterMinutes,
      quarterTarget: 1500, // 25h
      quarterPct: Math.min(100, Math.round((quarterMinutes / 1500) * 100)),
      listenMins,
      readMins,
      accentCounts,
      streak,
      advice: getDifficultyAdvice(entries)
    };
  }

  async function checkSummaryWithAI(summaryText, contextLabel = '') {
    const txt = String(summaryText || '').trim();
    if (!txt) return null;
    if (!C().getApiKey || !C().getApiKey()) {
      if (C().showToast) C().showToast('請先於設定填入 Gemini API Key 才能使用選用摘要檢查');
      return null;
    }
    const ctxLine = contextLabel ? `Source/Topic: ${contextLabel}\n` : '';
    const prompt = `You are a high-precision 1-on-1 English phrasing tutor for Taiwanese learners.
${ctxLine}Learner's 1-sentence summary: "${txt}"
RULES:
- Reply in 50–110 Traditional Chinese characters (Taiwan usage).
- ZERO generic praise or filler (never say 「寫得很好」「不錯喔」「很清楚」).
- If there is any grammar/Chinglish/collocation upgrade, output: 「原句片段」改為「更道地說法」（點出中式盲點與語感差異）
- Only if completely natural already, output: ✓ 道地自然！母語者同情境也常換說：<1 natural native paraphrase>（語氣亮點）
Output STRICT JSON: { "feedback_zh": "..." }`;
    const res = await C().callGeminiJSON(prompt, {
      coachProfile: 'min',
      preferredModel: 'gemini-3.5-flash-lite',
      temperature: 0.2,
      thinkingBudget: 0,
      maxOutputTokens: 512
    });
    C().recordAiCall?.('general');
    return String(res?.feedback_zh || '').trim().slice(0, 140) || null;
  }

  async function submitQuickLog(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const srcSel = document.getElementById('inp-source');
    const customUrl = document.getElementById('inp-url')?.value?.trim() || '';
    const customType = document.getElementById('inp-custom-type')?.value || 'listening';
    const minutes = Math.max(1, Number(document.getElementById('inp-minutes')?.value || 10));
    const felt = document.getElementById('inp-felt')?.value || 'just_right';
    const summaryEn = document.getElementById('inp-summary')?.value?.trim() || '';
    const chunk1 = document.getElementById('inp-chunk-1')?.value?.trim() || '';
    const chunk2 = document.getElementById('inp-chunk-2')?.value?.trim() || '';
    const tagsRaw = document.getElementById('inp-tags')?.value?.trim() || '';
    const wantAiCheck = Boolean(document.getElementById('inp-ai-check')?.checked);

    const sources = await loadSources();
    const srcObj = sources.find(s => s.id === srcSel?.value) || null;
    const chunks = [chunk1, chunk2].filter(Boolean);
    const topicTags = tagsRaw ? tagsRaw.split(/[,，、\s]+/).filter(Boolean).slice(0, 4) : (srcObj?.track || []);

    let summaryFeedback = null;
    if (wantAiCheck && summaryEn) {
      aiChecking = true;
      render();
      try {
        const ctxLabel = [srcObj?.name, topicTags.join(', ')].filter(Boolean).join(' · ');
        summaryFeedback = await checkSummaryWithAI(summaryEn, ctxLabel);
      } catch (e) {
        if (C().showToast) C().showToast('摘要檢查失敗，已先儲存本筆紀錄');
      } finally {
        aiChecking = false;
      }
    }

    const saved = C().addInputLogEntry({
      source_id: srcObj?.id || 'custom',
      source_name: srcObj?.name || (customUrl ? '自訂連結' : '泛聽泛讀'),
      url: customUrl || srcObj?.url || '',
      type: srcObj?.type || (customType === 'reading' ? 'reading' : 'listening'),
      accent: srcObj?.accent || 'mixed',
      level: srcObj?.level || 'B2',
      minutes,
      felt_difficulty: felt,
      topic_tags: topicTags,
      summary_en: summaryEn,
      summary_feedback: summaryFeedback,
      chunks
    });

    // Directly send extracted chunks into DTChunkSRS
    let srsAdded = 0;
    if (window.DTChunkSRS && chunks.length) {
      chunks.forEach(ch => {
        const res = window.DTChunkSRS.addCard({
          type: 'chunk_cloze',
          front_zh: `泛聽泛讀摘錄（${saved.source_name}）`,
          cloze_en: summaryEn && summaryEn.toLowerCase().includes(ch.toLowerCase())
            ? summaryEn.replace(new RegExp(C().escapeRegex(ch), 'i'), '___')
            : `From ${saved.source_name}: ___`,
          answer_en: ch,
          source: `extensive_${saved.source_id}`
        });
        if (res.added) srsAdded++;
      });
    }

    if (C().showToast) {
      C().showToast(`已登錄 ${minutes} 分鐘泛聽泛讀${srsAdded ? `，並加入 ${srsAdded} 張間隔複習卡` : ''}`);
    }
    activeSubTab = 'dashboard';
    render();
  }

  function setSubTab(tab) {
    activeSubTab = tab;
    render();
  }

  function setFilters(lvl, tp) {
    if (lvl !== undefined) levelFilter = lvl;
    if (tp !== undefined) typeFilter = tp;
    render();
  }

  async function open(tab = 'log') {
    activeSubTab = tab;
    await loadSources();
    const modal = document.getElementById('modal-input');
    if (modal) modal.classList.remove('hidden');
    render();
  }

  function close() {
    const modal = document.getElementById('modal-input');
    if (modal) modal.classList.add('hidden');
  }

  function render() {
    const root = document.getElementById('modal-input-body');
    if (!root) return;
    const stats = getStats();
    const sources = Array.isArray(sourcesCache) ? sourcesCache : [];

    const tabsHtml = `
      <div class="grid grid-cols-3 gap-1 p-1 rounded-xl border border-white/[0.06]" style="background:var(--elevated);">
        ${[
          { id: 'log', label: '⚡ 30 秒快登' },
          { id: 'sources', label: `📚 免費來源 (${sources.length})` },
          { id: 'dashboard', label: `📊 週報 (${stats.weekMinutes}m)` }
        ].map(t => `
          <button type="button" onclick="DTInput.setSubTab('${t.id}')" class="btn-press py-2 rounded-lg text-xs font-semibold"
            style="${activeSubTab === t.id ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">${t.label}</button>
        `).join('')}
      </div>
    `;

    const adviceHtml = stats.advice ? `
      <div class="p-3 rounded-xl text-xs font-zh" style="background:${stats.advice.tone === 'warning' ? 'var(--warning-bg)' : 'var(--success-bg)'};color:${stats.advice.tone === 'warning' ? 'var(--warning)' : 'var(--ok)'};">
        ${C().escapeHtml(stats.advice.text)}
      </div>
    ` : '';

    let bodyHtml = '';
    if (activeSubTab === 'log') {
      bodyHtml = `
        <form onsubmit="DTInput.submitQuickLog(event)" class="space-y-3 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label class="space-y-1">
              <span style="color:var(--muted);">選擇分級來源</span>
              <select id="inp-source" class="w-full rounded-xl px-3 py-2 outline-none" style="background:var(--elevated);color:var(--fg);">
                <option value="custom">自訂網址／Podcast／文章</option>
                ${sources.map(s => `<option value="${C().escapeAttr(s.id)}">[${C().escapeHtml(s.level)}] ${C().escapeHtml(s.name)} (${s.type === 'reading' ? '讀' : '聽'})</option>`).join('')}
              </select>
            </label>
            <label class="space-y-1">
              <span style="color:var(--muted);">自貼連結（選填，不抓原文全文）</span>
              <div class="flex gap-1.5">
                <input id="inp-url" type="url" placeholder="https://..." class="flex-1 min-w-0 rounded-xl px-3 py-2 outline-none" style="background:var(--elevated);color:var(--fg);" />
                <select id="inp-custom-type" aria-label="自訂來源類型" class="rounded-xl px-2.5 py-2 outline-none shrink-0" style="background:var(--elevated);color:var(--fg);">
                  <option value="listening">🎧 聽</option>
                  <option value="reading">📖 讀</option>
                </select>
              </div>
            </label>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <label class="space-y-1">
              <span style="color:var(--muted);">分鐘數</span>
              <input id="inp-minutes" type="number" min="1" max="180" value="15" class="w-full rounded-xl px-3 py-2 outline-none tabular-nums" style="background:var(--elevated);color:var(--fg);" />
            </label>
            <label class="space-y-1">
              <span style="color:var(--muted);">體感難度</span>
              <select id="inp-felt" class="w-full rounded-xl px-3 py-2 outline-none" style="background:var(--elevated);color:var(--fg);">
                <option value="easy">太簡單</option>
                <option value="just_right" selected>剛好（約 95% 懂）</option>
                <option value="hard">偏難</option>
              </select>
            </label>
            <label class="space-y-1 col-span-2 sm:col-span-1">
              <span style="color:var(--muted);">主題標籤（逗號分隔）</span>
              <input id="inp-tags" type="text" placeholder="economy, ai, transit" class="w-full rounded-xl px-3 py-2 outline-none" style="background:var(--elevated);color:var(--fg);" />
            </label>
          </div>

          <label class="block space-y-1">
            <span style="color:var(--muted);">1 句英文摘要（選填）</span>
            <textarea id="inp-summary" rows="2" placeholder="One-sentence takeaway in your own words..." class="w-full rounded-xl p-3 font-en outline-none" style="background:var(--elevated);color:var(--fg);"></textarea>
          </label>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input id="inp-chunk-1" type="text" placeholder="摘錄語塊 1（直接加入間隔複習）" class="rounded-xl px-3 py-2 font-en outline-none" style="background:var(--elevated);color:var(--fg);" />
            <input id="inp-chunk-2" type="text" placeholder="摘錄語塊 2（選填）" class="rounded-xl px-3 py-2 font-en outline-none" style="background:var(--elevated);color:var(--fg);" />
          </div>

          <label class="flex items-center gap-2 cursor-pointer" style="color:var(--muted);">
            <input id="inp-ai-check" type="checkbox" class="accent-purple-400" />
            <span>送出時順便用輕量模型檢查 1 句摘要（預設關閉，省額度）</span>
          </label>

          <button type="submit" ${aiChecking ? 'disabled' : ''} class="btn-press w-full py-2.5 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">
            ${aiChecking ? 'AI 輕量檢查中...' : '✓ 完成登錄（30 秒閉環）'}
          </button>
        </form>
      `;
    } else if (activeSubTab === 'sources') {
      const filtered = sources.filter(s => {
        if (levelFilter !== 'ALL' && !String(s.level).includes(levelFilter)) return false;
        if (typeFilter !== 'ALL' && s.type !== typeFilter) return false;
        return true;
      });
      bodyHtml = `
        <div class="space-y-3">
          <div class="flex flex-wrap gap-1.5 text-[11px]">
            ${['ALL', 'B1', 'B2', 'C1'].map(lv => `
              <button type="button" onclick="DTInput.setFilters('${lv}', undefined)" class="px-2.5 py-1 rounded-full font-semibold"
                style="${levelFilter === lv ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--elevated);color:var(--muted);'}">${lv === 'ALL' ? '全難度' : lv}</button>
            `).join('')}
            <span class="opacity-30 mx-1">|</span>
            ${[['ALL', '聽+讀'], ['listening', '🎧 泛聽'], ['reading', '📖 泛讀']].map(([tp, lb]) => `
              <button type="button" onclick="DTInput.setFilters(undefined, '${tp}')" class="px-2.5 py-1 rounded-full font-semibold"
                style="${typeFilter === tp ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--elevated);color:var(--muted);'}">${lb}</button>
            `).join('')}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${filtered.map(s => `
              <a href="${C().escapeAttr(s.url)}" target="_blank" rel="noopener" class="block p-3 rounded-xl border border-white/[0.06] hover:border-purple-400/40 transition-colors space-y-1" style="background:var(--elevated);">
                <div class="flex items-center justify-between gap-2">
                  <strong class="text-xs font-en" style="color:var(--fg);">${C().escapeHtml(s.name)}</strong>
                  <span class="px-1.5 py-0.5 rounded text-[10px] font-mono" style="background:var(--card);color:var(--accent-hover);">${C().escapeHtml(s.level)}</span>
                </div>
                <div class="text-[11px]" style="color:var(--muted);">${s.type === 'reading' ? '📖 泛讀' : '🎧 泛聽'} · ${C().escapeHtml(s.accent)} · 約 ${s.minutes} 分鐘</div>
                <div class="text-[11px] font-zh" style="color:var(--fg-soft);">${C().escapeHtml(s.why_zh)}</div>
              </a>
            `).join('')}
          </div>
        </div>
      `;
    } else {
      const maxDay = Math.max(15, ...Object.values(stats.dayMins));
      const totalLR = Math.max(1, stats.listenMins + stats.readMins);
      const listenPct = Math.round((stats.listenMins / totalLR) * 100);
      bodyHtml = `
        <div class="space-y-4 text-xs">
          <div class="grid grid-cols-3 gap-2">
            <div class="p-3 rounded-xl text-center" style="background:var(--elevated);">
              <div class="text-lg font-bold tabular-nums" style="color:var(--accent-hover);">${stats.weekMinutes}m</div>
              <div style="color:var(--muted);">近 7 天累積</div>
            </div>
            <div class="p-3 rounded-xl text-center" style="background:var(--elevated);">
              <div class="text-lg font-bold tabular-nums" style="color:var(--ok);">${stats.streak} 天</div>
              <div style="color:var(--muted);">連續輸入</div>
            </div>
            <div class="p-3 rounded-xl text-center" style="background:var(--elevated);">
              <div class="text-lg font-bold tabular-nums" style="color:var(--fg);">${listenPct}% / ${100 - listenPct}%</div>
              <div style="color:var(--muted);">泛聽 / 泛讀</div>
            </div>
          </div>

          <div class="p-3.5 rounded-xl space-y-2" style="background:var(--elevated);">
            <div class="flex items-center justify-between">
              <span class="font-semibold" style="color:var(--fg);">🎯 本季 25 小時（1,500 分鐘）目標</span>
              <span class="tabular-nums font-mono" style="color:var(--accent-hover);">${stats.quarterMinutes} / 1,500m (${stats.quarterPct}%)</span>
            </div>
            <div class="h-2.5 rounded-full overflow-hidden" style="background:var(--card);">
              <div class="h-full rounded-full" style="width:${stats.quarterPct}%;background:var(--accent);"></div>
            </div>
          </div>

          <div class="p-3.5 rounded-xl space-y-2" style="background:var(--elevated);">
            <div class="font-semibold" style="color:var(--fg);">近 7 天每日分鐘</div>
            <div class="grid grid-cols-7 gap-1.5 items-end h-20 pt-2">
              ${stats.days7.map(d => {
                const m = stats.dayMins[d] || 0;
                const hPct = Math.max(8, Math.round((m / maxDay) * 100));
                return `
                  <div class="flex flex-col items-center gap-1 h-full justify-end">
                    <div class="text-[10px] tabular-nums" style="color:var(--muted);">${m || ''}</div>
                    <div class="w-full rounded-t-md" style="height:${hPct}%;background:${m > 0 ? 'var(--accent)' : 'var(--card)'};"></div>
                    <div class="text-[10px] font-mono" style="color:var(--muted);">${d.slice(8)}</div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          ${stats.entries.length ? `
            <div class="space-y-2">
              <div class="font-semibold" style="color:var(--muted);">最近紀錄</div>
              ${stats.entries.slice(0, 6).map(e => `
                <div class="p-3 rounded-xl space-y-1" style="background:var(--elevated);">
                  <div class="flex items-center justify-between">
                    <strong style="color:var(--fg);">${C().escapeHtml(e.source_name || e.source_id)}</strong>
                    <span class="tabular-nums" style="color:var(--muted);">${e.date} · ${e.minutes}m</span>
                  </div>
                  ${e.summary_en ? `<div class="font-en" style="color:var(--fg-soft);">${C().escapeHtml(e.summary_en)}</div>` : ''}
                  ${e.summary_feedback ? `<div class="font-zh text-[11px]" style="color:var(--accent-hover);">💡 ${C().escapeHtml(e.summary_feedback)}</div>` : ''}
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `;
    }

    root.innerHTML = `<div class="space-y-4">${tabsHtml}${adviceHtml}${bodyHtml}</div>`;
  }

  return {
    loadSources,
    getDifficultyAdvice,
    getStats,
    submitQuickLog,
    setSubTab,
    setFilters,
    open,
    close,
    render
  };
})();
