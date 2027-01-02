/* ============================================================================
   DTExamLongShared — Shared Weekend Exam-Long Helpers (Reading & Listening)
   Unifies breakdown formatting, attribution->SRS collection, IDB-cached
   single-sentence AI explanation, and shared feedback/note-box renderers.
   ============================================================================ */
window.DTExamLongShared = (() => {
  const C = () => window.DTCore;

  function formatBreakdownToNote(bd, fallbackZh = '') {
    if (!bd) return null;
    if (typeof bd === 'string') {
      const text = bd.trim();
      if (!text) return null;
      return {
        zh: String(fallbackZh || '').trim(),
        key_vocab: '',
        grammar_tip: text
      };
    }
    if (typeof bd !== 'object') return null;
    const kp = Array.isArray(bd.keyPoints)
      ? bd.keyPoints.filter(Boolean).join('；')
      : (bd.key_vocab || bd.grammar || '');
    return {
      zh: bd.zh || String(fallbackZh || '').trim(),
      key_vocab: kp,
      grammar_tip: bd.structure || bd.grammar_tip || bd.tip || ''
    };
  }

  function scrollToNoteElement(elId = 'exam-long-note-box', block = 'nearest') {
    setTimeout(() => {
      const el = document.getElementById(elId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block });
    }, 50);
  }

  function normalizeSentenceKey(sentence) {
    const core = C();
    const norm = core?.normalizeKey
      ? core.normalizeKey(sentence)
      : String(sentence || '').toLowerCase().trim();
    return norm.slice(0, 80);
  }

  // Ensures attribution='vocab' always creates a populated ChunkSRS card (never blank front_zh / cloze_en)
  function handleVocabAttribution(q, opts = {}) {
    if (!q) return { added: false, reason: 'no_question' };
    const phrase = String(
      opts.phrase
      || q.paraphrase_pair?.option_phrase
      || q.paraphrase_pair?.text_quote
      || q.answerText
      || q.evidenceQuote
      || (Array.isArray(q.options) && typeof q.answerIndex === 'number' ? q.options[q.answerIndex] : '')
      || ''
    ).trim().slice(0, 80);
    if (!phrase) return { added: false, reason: 'empty_phrase' };

    const frontZh = String(
      opts.frontZh
      || q.explanationZh
      || (q.paraphrase_pair?.text_quote ? `同義替換：${q.paraphrase_pair.text_quote}` : '')
      || opts.defaultFrontZh
      || '長篇測驗錯題關鍵表達'
    ).trim().slice(0, 140);

    const contextSentence = String(opts.contextSentence || q.evidenceQuote || q.prompt || '').trim();
    const core = C();
    const res = core?.collectToVault
      ? core.collectToVault('chunk_srs', {
          type: 'chunk_cloze',
          front_zh: frontZh,
          answer_en: phrase,
          context_sentence: contextSentence,
          grammar_id: q.grammar_id || null,
          source: 'strategy_drill'
        })
      : (window.DTChunkSRS?.addCard
          ? window.DTChunkSRS.addCard({
              type: 'chunk_cloze',
              front_zh: frontZh,
              cloze_en: contextSentence && contextSentence.toLowerCase().includes(phrase.toLowerCase())
                ? contextSentence.replace(new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '_____')
                : '_____',
              answer_en: phrase,
              grammar_id: q.grammar_id || null,
              source: 'strategy_drill'
            })
          : { added: false });

    if (res?.added) {
      core?.showToast?.(opts.toast || '✅ 已將關鍵表達加入語塊卡候選清單');
    } else if (res?.duplicate) {
      core?.showToast?.('ℹ️ 此關鍵表達已在語塊卡清單中');
    }
    return res;
  }

  // Shared IDB-cached single-sentence AI breakdown used by both Reading and Listening ExamLong
  async function explainSentenceWithCache({
    container,
    moduleKey,
    recId,
    sentence,
    level = 'A2+',
    mode = 'reading',
    onUpdate
  }) {
    const sent = String(sentence || '').trim();
    const core = C();
    if (!sent || !container || !core) return null;
    if (!container._sentenceNotes) container._sentenceNotes = {};
    const key = normalizeSentenceKey(sent);

    if (container._sentenceNotes[key]) {
      const note = { key, sentence: sent, loading: false, fromCache: true, data: container._sentenceNotes[key] };
      if (typeof onUpdate === 'function') onUpdate(note);
      return note;
    }

    if (!core.getApiKey?.()) {
      core.showToast?.('請先設定 Gemini API Key 才能使用單句深度拆解');
      return null;
    }

    const loadingNote = { key, sentence: sent, loading: true, fromCache: false, data: null };
    if (typeof onUpdate === 'function') onUpdate(loadingNote);

    try {
      const isListening = mode === 'listening';
      const prompt = isListening
        ? `Explain this spoken English line concisely for a Taiwanese learner (${level}):
<spoken_line>
${sent}
</spoken_line>
Return ONLY pure JSON:
{"zh":"自然流暢繁中翻譯","key_vocab":"1-2個核心字詞或連音提示","grammar_tip":"1句點出語氣或考點重點（40字內）"}`
        : `Explain this English sentence concisely for a Taiwanese learner (${level}):
<sentence>
${sent}
</sentence>
Return ONLY pure JSON:
{"zh":"自然流暢繁中翻譯","key_vocab":"1-2個核心字詞與簡短釋義","grammar_tip":"1句點出句構或考點重點（40字內）"}`;

      const res = await core.callGeminiJSON(prompt, {
        thinkingLevel: 'low',
        maxOutputTokens: 2048,
        coachProfile: 'min'
      });
      container._sentenceNotes[key] = res;
      if (recId && core.saveIdbHistoryPatch) {
        await core.saveIdbHistoryPatch(moduleKey, recId, container);
      }
      const doneNote = { key, sentence: sent, loading: false, fromCache: false, data: res };
      if (typeof onUpdate === 'function') onUpdate(doneNote);
      return doneNote;
    } catch (e) {
      if (typeof onUpdate === 'function') onUpdate(null);
      core.showToast?.('單句解析失敗：' + (core.mapApiError?.(e)?.title || e.message));
      return null;
    }
  }

  function renderSentenceNoteBox(note, clearExpr) {
    if (!note) return '';
    const core = C();
    const esc = core?.escapeHtml || (s => String(s || ''));
    return `
      <div id="exam-long-note-box" class="p-3.5 rounded-2xl space-y-1.5 border text-xs" style="background:var(--elevated);border-color:rgba(167,139,250,0.45);box-shadow:0 4px 16px rgba(0,0,0,0.22);">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="font-bold" style="color:var(--accent-hover);">💡 單句深度拆解</span>
            ${note.fromCache ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-medium" style="background:rgba(52,211,153,0.16);color:#6ee7b7;">已快取 · 0 額度</span>` : ''}
          </div>
          <button type="button" onclick="${clearExpr}" class="btn-press px-2 py-0.5 rounded-lg text-[11px]" style="background:var(--card);color:var(--muted);">✕ 關閉</button>
        </div>
        <div class="font-en italic" style="color:var(--fg);">"${esc(note.sentence)}"</div>
        ${note.loading ? `<div style="color:var(--muted);">解析中...</div>` : `
          <div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${esc(note.data?.zh || '')}</div>
          ${note.data?.key_vocab ? `<div class="font-zh" style="color:var(--warning);">🔑 ${esc(note.data.key_vocab)}</div>` : ''}
          ${note.data?.grammar_tip ? `<div class="font-zh" style="color:var(--muted);">📐 ${esc(note.data.grammar_tip)}</div>` : ''}
        `}
      </div>
    `;
  }

  function renderQuestionFeedback({ q, isCorrect, curAttr = '', attrBtns = [], attrHandlerFn = '', extraHtml = '' }) {
    const core = C();
    const esc = core?.escapeHtml || (s => String(s || ''));
    const escAttr = core?.escapeAttr || esc;
    const trapLabel = q?.trap_type ? (window.DTStrategy?.getTrapLabel?.(q.trap_type) || q.trap_type) : '';
    const qIdAttr = escAttr(String(q?.id ?? ''));
    return `
      <div class="pt-2 border-t border-white/[0.06] space-y-1.5">
        ${trapLabel ? `<div class="flex flex-wrap items-center gap-1.5"><span class="px-2 py-0.5 rounded text-[10.5px] font-bold" style="background:rgba(244,63,94,0.16);color:#fda4af;">🎯 陷阱：${esc(trapLabel)}</span>${q.strategy_card_id ? `<button type="button" onclick="window.DTStrategy?.open('card','${escAttr(q.strategy_card_id)}')" class="px-2 py-0.5 rounded text-[10.5px] font-mono underline" style="background:var(--accent-soft);color:var(--accent-hover);">${esc(q.strategy_card_id)}</button>` : ''}</div>` : ''}
        <div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${esc(q?.explanationZh || '')}</div>
        ${q?.ng_reason_zh ? `<div class="font-zh text-[11px]" style="color:#fcd34d;">❓ NG 判定理由：${esc(q.ng_reason_zh)}</div>` : ''}
        ${q?.paraphrase_pair?.text_quote ? `<div class="font-en text-[11px]" style="color:var(--accent-hover);">🔁 同義替換："${esc(q.paraphrase_pair.text_quote)}" → "${esc(q.paraphrase_pair.option_phrase || '')}"</div>` : ''}
        ${Array.isArray(q?.distractor_rationale) && q.distractor_rationale.length ? `
          <div class="p-2 rounded-lg space-y-1 text-[11px]" style="background:var(--card);">
            <div class="font-bold" style="color:var(--muted);">🧲 誘答選項拆解：</div>
            ${q.distractor_rationale.map(dr => `<div class="font-zh" style="color:var(--fg-soft);">• 選項 ${Number(dr.option_idx) + 1}：${esc(dr.why_tempting_zh || '')}</div>`).join('')}
          </div>
        ` : ''}
        ${!isCorrect && attrBtns.length ? `
          <div class="p-2 rounded-lg space-y-1.5" style="background:rgba(244,63,94,0.08);border:1px solid rgba(244,63,94,0.25);">
            <div class="text-[11px] font-bold" style="color:#fda4af;">1 秒錯題歸因${curAttr ? '（已記錄 ✓）' : '（點選寫入策略追蹤）'}：</div>
            <div class="flex flex-wrap gap-1.5">
              ${attrBtns.map(([ak, albl]) => `
                <button type="button" onclick="${attrHandlerFn}('${qIdAttr}', '${ak}')"
                  class="px-2 py-1 rounded-lg text-[11px] font-semibold transition"
                  style="${curAttr === ak ? 'background:#e11d48;color:#fff;' : 'background:var(--card);color:var(--fg-soft);border:1px solid var(--border);'}">
                  ${esc(albl)}
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}
        ${extraHtml || ''}
      </div>
    `;
  }

  function renderMobileTabs({ activeTab, leftTab, rightTab, leftLabel, rightLabel, handlerFn }) {
    return `
      <div class="lg:hidden grid grid-cols-2 gap-1 p-1 rounded-xl border border-white/[0.06]" style="background:var(--elevated);">
        <button type="button" onclick="${handlerFn}('${leftTab}')"
          class="btn-press py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
          style="${activeTab === leftTab ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,0.25);' : 'color:var(--muted);'}">
          ${leftLabel}
        </button>
        <button type="button" onclick="${handlerFn}('${rightTab}')"
          class="btn-press py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
          style="${activeTab === rightTab ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,0.25);' : 'color:var(--muted);'}">
          ${rightLabel}
        </button>
      </div>
    `;
  }

  return {
    formatBreakdownToNote,
    scrollToNoteElement,
    normalizeSentenceKey,
    handleVocabAttribution,
    explainSentenceWithCache,
    renderSentenceNoteBox,
    renderQuestionFeedback,
    renderMobileTabs
  };
})();
