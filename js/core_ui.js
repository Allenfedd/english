/* ============================================================================
   DTCore Sub-module: ui — Shared Icons, Font Scale, Toast, Cards & Metrics
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};
window.__DTCoreModules.ui = (deps) => {
  const {
    FONT_SCALE_STORAGE,
    safeStorageGet,
    safeStorageSet,
    getState,
    normalizeWordStatus,
    getDailyCounts,
    calcStreak,
    getDaysUntilExam,
    getDueCounts,
    getAverageWPM,
    getLearningDashboardStats,
    normalizeVocabItem,
    getWordCacheItem,
    escapeHtml,
    escapeAttr
  } = deps;

  function renderVocabCard(rawItem, opts = {}) {
    const item = normalizeVocabItem(rawItem);
    if (!item) return '';
    const compact = Boolean(opts.compact);
    const showSpeak = opts.showSpeak !== false;
    const phonetic = rawItem.phonetic ? `<span class="font-mono text-[11px]" style="color:var(--muted);">${escapeHtml(rawItem.phonetic)}</span>` : '';
    const enDef = rawItem.en_def || rawItem.enDef || '';
    const extraHtml = opts.extraHtml || '';

    return `
      <div class="${compact ? 'p-3 rounded-xl' : 'space-y-3'} text-xs" style="${compact ? 'background:var(--card);border:1px solid rgba(255,255,255,0.08);' : ''}">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-baseline gap-2">
              <span class="font-en ${compact ? 'text-sm' : 'text-xl'} font-bold leading-snug break-words" style="color:var(--fg);">${escapeHtml(item.word)}</span>
              ${item.lemma && item.lemma.toLowerCase() !== item.word.toLowerCase() ? `<span class="font-en text-[11px]" style="color:var(--muted);">(${escapeHtml(item.lemma)})</span>` : ''}
              ${phonetic}
            </div>
            <div class="flex items-center gap-1.5">
              ${item.level ? `<span class="cefr-badge whitespace-nowrap" style="color:var(--accent);">${escapeHtml(item.level)}</span>` : ''}
              ${item.pos ? `<span class="font-mono text-[11px] whitespace-nowrap" style="color:var(--muted);">${escapeHtml(item.pos)}</span>` : ''}
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${showSpeak ? `<button type="button" onclick="DTVoice.speak('${escapeAttr(item.word)}')" class="btn-press v5-elevated px-2.5 py-1 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1" style="color:var(--accent);">${icon('volume', 'w-3.5 h-3.5')}<span>發音</span></button>` : ''}
            ${opts.headerRightHtml || ''}
          </div>
        </div>
        ${item.zh_def ? `<div class="font-zh ${compact ? 'text-xs' : 'text-base'} font-semibold" style="color:var(--fg);">${escapeHtml(item.zh_def)}</div>` : ''}
        ${enDef ? `<div class="font-en text-xs leading-relaxed" style="color:var(--muted);">${escapeHtml(enDef)}</div>` : ''}
        ${item.register_contrast ? (() => {
          const engMatch = item.register_contrast.match(/[A-Za-z][A-Za-z\s'/-]{1,45}/g);
          const speakPhrase = engMatch ? engMatch[0].split('/')[0].trim() : '';
          return `
            <div class="px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2" style="background:var(--elevated);color:var(--sage);">
              <div>💬 語感與口語平替：<span class="font-medium">${escapeHtml(item.register_contrast)}</span></div>
              ${speakPhrase ? `<button type="button" onclick="DTVoice.speak('${escapeAttr(speakPhrase)}')" class="btn-press px-1.5 py-0.5 rounded shrink-0 inline-flex items-center" style="background:var(--card);color:var(--accent);" title="唸出平替說法" aria-label="唸出平替說法">${icon('volume', 'w-3 h-3')}</button>` : ''}
            </div>
          `;
        })() : ''}
        ${item.collocation_chunk ? `
          <div class="text-xs" style="color:var(--muted);">
            搭配語塊：<span class="font-en font-medium" style="color:var(--fg);">${escapeHtml(item.collocation_chunk)}</span>
          </div>
        ` : ''}
        ${extraHtml}
      </div>
    `;
  }

  function renderGrammarPatternCard(rawItem, opts = {}) {
    if (!rawItem || typeof rawItem !== 'object') return '';
    const tag = String(rawItem.grammar_tag || rawItem.tag || '').trim();
    const formula = String(rawItem.formula || rawItem.pattern || '').trim();
    const whyUsed = String(rawItem.why_used_zh || '').trim();
    const antiLiteral = String(rawItem.anti_literal_tip_zh || rawItem.grammar_tip_zh || '').trim();
    const examples = Array.isArray(rawItem.portable_examples) && rawItem.portable_examples.length
      ? rawItem.portable_examples
      : (Array.isArray(rawItem.real_life_examples) ? rawItem.real_life_examples : (Array.isArray(rawItem.examples) ? rawItem.examples : []));

    return `
      <div class="p-3 rounded-xl space-y-2 text-xs border border-white/[0.08]" style="background:var(--card);">
        ${(tag || formula || opts.headerRightHtml) ? `
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <div class="flex flex-wrap items-center gap-1.5 min-w-0">
              ${tag ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">${escapeHtml(tag)}</span>` : ''}
              ${formula ? `<span class="font-en font-semibold" style="color:var(--fg);">${escapeHtml(formula)}</span>` : ''}
            </div>
            ${opts.headerRightHtml || ''}
          </div>
        ` : ''}
        ${rawItem.basic_version ? `<div class="font-en text-[11px]" style="color:var(--muted);">Lv.1 基礎句：${escapeHtml(rawItem.basic_version)}</div>` : ''}
        ${whyUsed ? `<div class="font-zh" style="color:var(--fg-soft);">🎯 <strong>語氣與功能：</strong>${escapeHtml(whyUsed)}</div>` : ''}
        ${antiLiteral ? `<div class="font-zh" style="color:var(--warning);">🛡️ <strong>防直譯提醒：</strong>${escapeHtml(antiLiteral)}</div>` : ''}
        ${examples.length ? `
          <div class="space-y-1.5 pt-1 border-t border-white/[0.06]">
            ${examples.map(ex => {
              const sc = String(ex.scene || '實用');
              const scBadge = sc.includes('職') ? '💼 職場' : (sc.includes('日') ? '💬 日常' : sc);
              return `
                <div class="space-y-0.5">
                  <div class="flex items-start justify-between gap-2">
                    <div class="font-en" style="color:var(--fg);"><span class="text-[11px] mr-1" style="color:var(--accent-hover);">[${escapeHtml(scBadge)}]</span>${escapeHtml(ex.en || '')}</div>
                    ${ex.en ? `
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="DTVoice.speak('${escapeAttr(ex.en)}')" class="btn-press px-1.5 py-0.5 rounded" style="color:var(--accent);" title="朗讀" aria-label="朗讀">${icon('volume', 'w-3 h-3')}</button>
                        <button type="button" onclick="DTCore.shadowCheckSentence(this, '${escapeAttr(ex.en)}')" class="btn-press px-1.5 py-0.5 rounded text-[10.5px] font-semibold" style="background:var(--elevated);color:var(--fg-soft);" title="零成本語音跟讀檢核">🎙️ 跟讀</button>
                      </div>
                    ` : ''}
                  </div>
                  ${ex.zh ? `<div class="font-zh text-[11px]" style="color:var(--muted);">${escapeHtml(ex.zh)}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
        ${opts.extraHtml || ''}
      </div>
    `;
  }

  /* ---- Shared SVG Icons & Unified API Error / Waiting Helpers ---- */
  function icon(name, cls = 'w-4 h-4') {
    const attrs = `class="${cls} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
    const map = {
      play: `<svg ${attrs}><polygon points="6 3 20 12 6 21 6 3"/></svg>`,
      pause: `<svg ${attrs}><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`,
      reset: `<svg ${attrs}><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
      shuffle: `<svg ${attrs}><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`,
      refresh: `<svg ${attrs}><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>`,
      chevronDown: `<svg ${attrs}><polyline points="6 9 12 15 18 9"/></svg>`,
      chevronUp: `<svg ${attrs}><polyline points="18 15 12 9 6 15"/></svg>`,
      eye: `<svg ${attrs}><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
      eyeOff: `<svg ${attrs}><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`,
      sparkles: `<svg ${attrs}><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>`,
      history: `<svg ${attrs}><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>`,
      key: `<svg ${attrs}><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>`,
      trash: `<svg ${attrs}><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
      star: `<svg ${attrs}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
      starFilled: `<svg class="${cls} shrink-0" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
      close: `<svg ${attrs}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
      alert: `<svg ${attrs}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
      check: `<svg ${attrs}><polyline points="20 6 9 17 4 12"/></svg>`,
      volume: `<svg ${attrs}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
      mic: `<svg ${attrs}><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`
    };
    return map[name] || '';
  }

  /* ---- Shared UI Helpers ---- */
  function getFontScale() {
    return safeStorageGet(FONT_SCALE_STORAGE) === 'large' ? 'large' : 'normal';
  }

  function setFontScale(scale) {
    const valid = scale === 'large' ? 'large' : 'normal';
    document.documentElement.dataset.fontScale = valid;
    document.documentElement.style.fontSize = '';
    safeStorageSet(FONT_SCALE_STORAGE, valid);
    ['normal', 'large'].forEach(sc => {
      const b = document.getElementById('fs-' + sc);
      if (b) {
        b.style.background = valid === sc ? 'var(--accent)' : 'transparent';
        b.style.color = valid === sc ? 'var(--accent-fg)' : 'var(--muted)';
      }
    });
  }

  function hideToast() {
    clearTimeout(window._dtToast);
    const el = document.getElementById('toast');
    if (el) el.classList.add('hidden');
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(window._dtToast);
    window._dtToast = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function renderGlobalMetrics() {
    const s = getState();
    const elStreak = document.getElementById('metric-streak');
    const elCdLabel = document.getElementById('metric-countdown-label');
    const elCd = document.getElementById('metric-countdown');
    const elAct = document.getElementById('metric-activity-text');

    if (elStreak) elStreak.textContent = calcStreak();
    const cd = getDaysUntilExam();
    if (elCdLabel) elCdLabel.textContent = `距 ${cd.label}`;
    if (elCd) elCd.textContent = cd.days;

    const learnedAll = s.words.filter(w => normalizeWordStatus(w.status) === 'mastered').length;
    const totalVocab = Math.min(8000, s.baseVocab + learnedAll);
    const avgWpm = getAverageWPM();

    if (elAct) {
      if (avgWpm > 0) {
        elAct.innerHTML = `均速 <strong class="tabular-nums font-bold" style="color:var(--fg);">${avgWpm}</strong> WPM`;
      } else {
        elAct.innerHTML = `詞彙 <strong class="tabular-nums font-bold" style="color:var(--fg);">${totalVocab.toLocaleString()}</strong>`;
      }
    }

    const dm = document.getElementById('drawer-mastered');
    if (dm) dm.textContent = totalVocab.toLocaleString();
  }

  return {
    renderVocabCard,
    renderGrammarPatternCard,
    icon,
    getFontScale,
    setFontScale,
    hideToast,
    showToast,
    renderGlobalMetrics
  };
};
