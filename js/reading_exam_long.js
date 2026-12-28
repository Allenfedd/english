/* ============================================================================
   DTReading Sub-module: examLong — Weekend Long-Passage Reading Mode
   ============================================================================ */
window.__DTReadingModules = window.__DTReadingModules || {};
window.__DTReadingModules.examLong = (ctx) => {
  const C = () => window.DTCore;
  const formatBreakdownToNote = (bd) => window.DTExamLongShared.formatBreakdownToNote(bd);

  // Owned ExamLong UI state (reset on loadArticle via resetState)
  let examLongPassageIdx = 0;
  let examLongDrawerOpen = false;
  let examLongMobileTab = 'passage'; // 'passage' | 'questions'
  let examLongShowAllPassages = false;
  let examLongHighlightQuote = '';
  let examLongSentenceNote = null;
  let examLongOpenGists = new Set();
  let examLongRecId = null;
  let examLongFlagged = new Set();
  let examLongAttributions = {};
  let examLongQSec = {};
  let examLongLastAnsSec = 0;
  let examLongRuleSummary = '';
  let examLongDrillSessionId = null;
  let strategyFlashAnswers = {};
  let strategyFlashSubmitted = false;

  function initForArticle(recId) {
    examLongPassageIdx = 0;
    examLongDrawerOpen = false;
    examLongMobileTab = 'passage';
    examLongShowAllPassages = false;
    examLongHighlightQuote = '';
    examLongSentenceNote = null;
    examLongOpenGists = new Set();
    examLongRecId = recId || null;
    examLongFlagged = new Set();
    examLongAttributions = {};
    examLongQSec = {};
    examLongLastAnsSec = 0;
    examLongRuleSummary = '';
    examLongDrillSessionId = null;
    strategyFlashAnswers = {};
    strategyFlashSubmitted = false;
  }

  function getExamLongState() {
    return {
      examLongPassageIdx,
      examLongDrawerOpen,
      examLongMobileTab,
      examLongShowAllPassages,
      examLongHighlightQuote,
      examLongSentenceNote,
      examLongOpenGists,
      examLongRecId,
      examLongFlagged,
      examLongAttributions,
      examLongQSec,
      examLongLastAnsSec,
      examLongRuleSummary,
      examLongDrillSessionId,
      strategyFlashAnswers,
      strategyFlashSubmitted
    };
  }

  function setExamLongRecId(id) { examLongRecId = id || null; }

  /* ---- Exam Long Reading Mode (Read-Only from Imported Packs) ---- */
  function setExamLongPassage(idx) {
    examLongPassageIdx = idx;
    examLongShowAllPassages = false;
    ctx.render();
  }

  function toggleExamLongDrawer() {
    examLongDrawerOpen = !examLongDrawerOpen;
    ctx.render();
  }

  function getExamLongLimitSec() {
    const qs = ctx.getArticle()?.questions || [];
    if (Number(ctx.getArticle()?.time_limit_min) > 0) return Math.round(Number(ctx.getArticle().time_limit_min) * 60);
    const sumBudget = qs.reduce((s, q) => s + (Number(q?.time_budget_sec) || 0), 0);
    if (sumBudget > 0) return sumBudget;
    return Math.max(480, qs.length * 75);
  }

  function toggleExamLongFlag(qId) {
    if (ctx.getQuizSubmitted()) return;
    const key = String(qId);
    if (examLongFlagged.has(key)) examLongFlagged.delete(key);
    else examLongFlagged.add(key);
    ctx.render();
  }

  function setExamLongAns(qId, optIdx) {
    if (ctx.getQuizSubmitted()) return;
    ctx.getUserAnswers()[qId] = optIdx;
    examLongQSec[qId] = Math.max(1, ctx.getElapsedSec() - examLongLastAnsSec);
    examLongLastAnsSec = ctx.getElapsedSec();
    ctx.render();
  }

  function buildReadingDrillPayload() {
    const qs = ctx.getArticle()?.questions || [];
    const totalLimitSec = getExamLongLimitSec();
    const defaultBudget = qs.length ? Math.round(totalLimitSec / qs.length) : 60;
    const cardId = qs.find(q => q?.strategy_card_id)?.strategy_card_id
      || ctx.getArticle()?.strategy_card_id
      || window.DTStrategy?.pickWeeklyCard?.()?.id
      || (ctx.getArticle()?.examType === 'ielts_long' ? 'I-R-01' : 'T-P7-01');
    const items = qs.map(q => {
      const picked = ctx.getUserAnswers()[q.id];
      const correct = picked === q.answerIndex;
      const budget = Number(q.time_budget_sec) || defaultBudget;
      const sec = Number(examLongQSec[q.id] || Math.round(ctx.getElapsedSec() / Math.max(1, qs.length)));
      const opts = Array.isArray(q.options) && q.options.length ? q.options : (q.type === 'tfng' ? ['True', 'False', 'Not Given'] : []);
      return {
        q_id: String(q.id || ''),
        correct,
        sec,
        flagged: examLongFlagged.has(String(q.id)),
        overBudget: sec > budget,
        trap_type: q.trap_type || null,
        attribution: examLongAttributions[q.id] || null,
        question: q.prompt || '',
        userAnswer: picked !== undefined ? (opts[picked] || String(picked)) : '(未作答)',
        correctAnswer: opts[q.answerIndex] || ''
      };
    });
    return {
      id: examLongDrillSessionId || (examLongDrillSessionId = `DRL-R-${Date.now().toString(36)}`),
      cardId,
      qType: qs.find(q => q?.type)?.type || ctx.getArticle()?.examType || 'reading_long',
      source: 'weekend_drill',
      totalQ: qs.length,
      correctQ: items.filter(i => i.correct).length,
      budgetSec: defaultBudget,
      items
    };
  }

  function setExamLongAttribution(qId, attr) {
    examLongAttributions[qId] = attr;
    const q = (ctx.getArticle()?.questions || []).find(item => String(item.id) === String(qId));
    if (attr === 'vocab' && q && window.DTChunkSRS?.addCard) {
      const phrase = q.paraphrase_pair?.option_phrase || q.paraphrase_pair?.text_quote || q.evidenceQuote || '';
      if (phrase) {
        window.DTChunkSRS.addCard({
          prompt_zh: q.explanationZh || '長篇閱讀策略錯題單字／片語',
          answer_en: String(phrase).slice(0, 80),
          source: 'strategy_drill'
        });
        C().showToast?.('✅ 已將關鍵片語加入語塊卡候選清單');
      }
    }
    if (window.DTStrategy?.recordDrillSession) {
      const res = window.DTStrategy.recordDrillSession(buildReadingDrillPayload());
      examLongRuleSummary = res?.summary || examLongRuleSummary;
    }
    ctx.render();
  }

  function setStrategyFlashAns(qId, optIdx) {
    if (strategyFlashSubmitted) return;
    strategyFlashAnswers[qId] = optIdx;
    ctx.render();
  }

  function submitStrategyFlash() {
    const sf = ctx.getArticle()?.strategy_flash;
    if (!sf || !Array.isArray(sf.items) || !sf.items.length) return;
    strategyFlashSubmitted = true;
    const items = sf.items.map(it => {
      const picked = strategyFlashAnswers[it.q_id];
      const correct = picked === it.answerIndex;
      return {
        q_id: String(it.q_id || ''),
        correct,
        sec: 30,
        flagged: false,
        overBudget: false,
        trap_type: it.trap_type || null,
        attribution: correct ? null : 'trap',
        question: it.stem || it.question || '',
        userAnswer: picked !== undefined ? (it.options?.[picked] || '') : '(未作答)',
        correctAnswer: it.options?.[it.answerIndex] || ''
      };
    });
    if (window.DTStrategy?.recordDrillSession) {
      window.DTStrategy.recordDrillSession({
        cardId: sf.strategy_card_id || window.DTStrategy.pickWeeklyCard?.()?.id || 'I-R-01',
        source: 'weekday_flash',
        totalQ: items.length,
        correctQ: items.filter(i => i.correct).length,
        budgetSec: 45,
        items
      });
    }
    C().touchStreakToday();
    ctx.render();
  }

  function submitExamLongQuiz(autoTimeout = false) {
    if (ctx.getQuizSubmitted()) return;
    ctx.stopReadTimer();
    const wc = ctx.getArticle()?.word_count || 300;
    const mins = Math.max(0.4, (ctx.getElapsedSec() || 60) / 60);
    const computedWpm = Math.round(wc / mins);
    ctx.setLastWPM(computedWpm);
    ctx.setQuizSubmitted(true);
    examLongDrawerOpen = true;
    const qs = ctx.getArticle()?.questions || [];
    const correct = qs.filter(q => ctx.getUserAnswers()[q.id] === q.answerIndex).length;
    const accPct = qs.length ? Math.round((correct / qs.length) * 100) : 100;
    if (computedWpm > 0) C().recordEffectiveWpm?.(computedWpm, accPct);
    if (autoTimeout) C().showToast?.('⏱ 時間到，系統已自動交卷！');
    // W3: write wrong answers with grammar_id into grammarStats and dt_error_log
    qs.forEach(q => {
      if (ctx.getUserAnswers()[q.id] !== q.answerIndex) {
        if (q.grammar_id) {
          const s = C().getState();
          if (!s.grammarStats) s.grammarStats = {};
          const prev = s.grammarStats[q.grammar_id] || { correct: 0, wrong: 0, lastPracticed: '' };
          prev.wrong = Number(prev.wrong || 0) + 1;
          prev.lastPracticed = C().getTodayStr();
          s.grammarStats[q.grammar_id] = prev;
          C().saveState();
          C().setGrammarNodeBlindspot?.(q.grammar_id, true);
        }
        if (q.evidenceQuote && C().recordErrorLogEntry) {
          C().recordErrorLogEntry({
            kind: q.grammar_id ? 'grammar' : 'collocation',
            grammar_id: q.grammar_id || null,
            wrong_en: q.question || q.prompt || q.id || 'long_reading_miss',
            correct_en: q.evidenceQuote,
            origin: { module: 'weekend_long_reading', ref: q.id || '' }
          });
        }
      }
    });
    if (window.DTStrategy?.recordDrillSession) {
      const res = window.DTStrategy.recordDrillSession(buildReadingDrillPayload());
      examLongRuleSummary = res?.summary || '';
    }
    C().touchStreakToday();
    ctx.render();
  }

  function setExamLongMobileTab(tab) {
    examLongMobileTab = tab === 'questions' ? 'questions' : 'passage';
    ctx.render();
  }

  function toggleExamLongAllPassages() {
    examLongShowAllPassages = !examLongShowAllPassages;
    ctx.render();
  }

  function scrollToExamLongNote() {
    setTimeout(() => {
      const el = document.getElementById('exam-long-note-box');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 40);
  }

  function locateExamLongEvidence(pIdx, quote, multiRefs) {
    if (Array.isArray(multiRefs) && multiRefs.length >= 2) {
      // W3: cross-document simultaneous highlight
      examLongShowAllPassages = true;
      examLongPassageIdx = Number(multiRefs[0]?.passageIndex) || 0;
      examLongHighlightQuote = String(multiRefs[0]?.quote || quote || '').trim();
    } else {
      examLongPassageIdx = Number(pIdx) || 0;
      examLongHighlightQuote = String(quote || '').trim();
    }
    examLongMobileTab = 'passage';
    ctx.render();
    setTimeout(() => {
      const el = document.querySelector('.exam-long-evidence');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  }

  function toggleExamLongGist(pIdx) {
    if (examLongOpenGists.has(pIdx)) examLongOpenGists.delete(pIdx);
    else examLongOpenGists.add(pIdx);
    ctx.render();
  }

  function showExamLongKeySentence(ksIdx) {
    const ks = (ctx.getArticle()?.keySentences || [])[ksIdx];
    if (!ks) return;
    if (typeof ks.passageIndex === 'number') {
      examLongPassageIdx = ks.passageIndex;
    } else if (ks.sentence && Array.isArray(ctx.getArticle()?.passages)) {
      const hit = ctx.getArticle().passages.findIndex(p => (p.paragraphs || []).some(para => String(para || '').includes(ks.sentence)));
      if (hit >= 0) examLongPassageIdx = hit;
    }
    examLongHighlightQuote = String(ks.sentence || '').trim();
    examLongSentenceNote = {
      key: 'ks_' + ksIdx,
      sentence: ks.sentence || '',
      loading: false,
      fromCache: true,
      data: formatBreakdownToNote(ks)
    };
    ctx.render();
    scrollToExamLongNote();
  }

  function showExamLongBreakdown(qIdx) {
    const q = (ctx.getArticle()?.questions || [])[qIdx];
    if (!q) return;
    const bd = formatBreakdownToNote(q.evidenceBreakdown, q.explanationZh || '');
    if (bd && (bd.zh || bd.key_vocab || bd.grammar_tip)) {
      examLongSentenceNote = {
        key: 'q_' + qIdx,
        sentence: q.evidenceQuote || '',
        loading: false,
        fromCache: true,
        data: bd
      };
      ctx.render();
      scrollToExamLongNote();
      return;
    }
    if (q.evidenceQuote) {
      explainExamLongSentence(q.evidenceQuote);
      scrollToExamLongNote();
    }
  }

  async function explainExamLongSentence(sentence) {
    const sent = String(sentence || '').trim();
    if (!sent || !ctx.getArticle()) return;
    if (!ctx.getArticle()._sentenceNotes) ctx.getArticle()._sentenceNotes = {};
    const norm = (str) => C().normalizeKey ? C().normalizeKey(str) : String(str || '').toLowerCase().trim();
    const sentNorm = norm(sent);
    const key = sentNorm.slice(0, 80);

    // 1. Check pre-generated questions[].evidenceBreakdown first (0 API!)
    const matchedQ = (ctx.getArticle().questions || []).find(q => {
      if (!q?.evidenceQuote || !q?.evidenceBreakdown) return false;
      const qNorm = norm(q.evidenceQuote);
      return qNorm === sentNorm || sentNorm.includes(qNorm) || qNorm.includes(sentNorm);
    });
    if (matchedQ) {
      const bd = formatBreakdownToNote(matchedQ.evidenceBreakdown, matchedQ.explanationZh || '');
      if (bd && (bd.zh || bd.key_vocab || bd.grammar_tip)) {
        examLongSentenceNote = { key, sentence: sent, loading: false, fromCache: true, data: bd };
        ctx.render();
        return;
      }
    }

    // 2. Check IndexedDB cached _sentenceNotes (0 API!)
    if (ctx.getArticle()._sentenceNotes[key]) {
      examLongSentenceNote = { key, sentence: sent, loading: false, fromCache: true, data: ctx.getArticle()._sentenceNotes[key] };
      ctx.render();
      return;
    }
    if (!C().getApiKey()) {
      C().showToast('請先設定 Gemini API Key 才能使用單句深度拆解');
      return;
    }
    examLongSentenceNote = { key, sentence: sent, loading: true, data: null };
    ctx.render();
    try {
      const prompt = `Explain this English sentence concisely for a Taiwanese learner (${ctx.getArticle().level || 'A2+'}):
<sentence>
${sent}
</sentence>
Return ONLY pure JSON:
{"zh":"自然流暢繁中翻譯","key_vocab":"1-2個核心字詞與簡短釋義","grammar_tip":"1句點出句構或考點重點（40字內）"}`;
      const res = await C().callGeminiJSON(prompt, {
        thinkingLevel: 'low',
        maxOutputTokens: 2048,
        coachProfile: 'min'
      });
      ctx.getArticle()._sentenceNotes[key] = res;
      if (examLongRecId) {
        await C().saveIdbHistoryPatch?.('reading', examLongRecId, ctx.getArticle());
      }
      examLongSentenceNote = { key, sentence: sent, loading: false, data: res };
    } catch (e) {
      examLongSentenceNote = null;
      C().showToast('單句解析失敗：' + (C().mapApiError?.(e)?.title || e.message));
    }
    ctx.render();
  }

  function finishExamLongReading() {
    C().markWeekendStep?.('longReading', true);
    C().showToast('✓ 已完成長篇閱讀實戰');
    ctx.backToLanding();
  }

  function renderExamLong() {
    const passages = ctx.getArticle().passages || [];
    const curIdx = Math.min(examLongPassageIdx, Math.max(0, passages.length - 1));
    const curP = passages[curIdx] || { label: 'Passage 1', paragraphs: [] };
    const qs = ctx.getArticle().questions || [];
    const answeredCount = qs.filter(q => ctx.getUserAnswers()[q.id] !== undefined).length;
    const correctCount = qs.filter(q => ctx.getUserAnswers()[q.id] === q.answerIndex).length;

    const keySents = Array.isArray(ctx.getArticle().keySentences) ? ctx.getArticle().keySentences : [];
    const resolveKsPassageIdx = (ks) => {
      if (typeof ks?.passageIndex === 'number' && !Number.isNaN(ks.passageIndex)) return ks.passageIndex;
      const target = String(ks?.sentence || '').trim();
      if (target) {
        const hit = passages.findIndex(p => (p.paragraphs || []).some(para => String(para || '').includes(target)));
        if (hit >= 0) return hit;
      }
      return 0;
    };
    const keySentsWithIdx = keySents.map((ks, idx) => ({ ...ks, _idx: idx, _pIdx: resolveKsPassageIdx(ks) }));
    const curKeySents = keySentsWithIdx.filter(ks => ks._pIdx === curIdx);

    const decorateParagraph = (text) => {
      const raw = String(text || '');
      const tokenize = (str) => {
        if (!ctx.getQuizSubmitted()) return C().escapeHtml(str); // Exam simulation: lock dictionary before submit
        return str.split(/(\s+)/).map(tok => {
          if (/^\s+$/.test(tok)) return tok;
          const clean = tok.replace(/^[^a-zA-Z]+|[^a-zA-Z'-]+$/g, '');
          if (clean.length < 2) return C().escapeHtml(tok);
          return `<span onclick="DTReading.lookupWord('${C().escapeAttr(clean)}', '${C().escapeAttr(raw.slice(0, 200))}')" class="cursor-pointer hover:underline decoration-dotted underline-offset-4">${C().escapeHtml(tok)}</span>`;
        }).join('');
      };

      if (ctx.getQuizSubmitted() && examLongHighlightQuote && raw.includes(examLongHighlightQuote)) {
        const parts = raw.split(examLongHighlightQuote);
        return parts.map((pt, i) => i < parts.length - 1
          ? `${tokenize(pt)}<mark class="exam-long-evidence px-1 py-0.5 rounded font-medium" style="background:rgba(251,191,36,0.28);color:var(--fg);outline:1px solid rgba(251,191,36,0.5);">${tokenize(examLongHighlightQuote)}</mark>`
          : tokenize(pt)
        ).join('');
      }
      if (ctx.getQuizSubmitted() && curKeySents.length) {
        const hitKs = curKeySents.find(ks => ks.sentence && raw.includes(ks.sentence));
        if (hitKs) {
          const parts = raw.split(hitKs.sentence);
          return parts.map((pt, i) => i < parts.length - 1
            ? `${tokenize(pt)}<span onclick="DTReading.showExamLongKeySentence(${hitKs._idx})" class="cursor-pointer rounded px-1 py-0.5" style="background:rgba(167,139,250,0.14);border-bottom:1px dashed rgba(167,139,250,0.6);" title="點擊查看長難句拆解">${tokenize(hitKs.sentence)}</span>`
            : tokenize(pt)
          ).join('');
        }
      }
      return tokenize(raw);
    };

    const totalLimitSec = getExamLongLimitSec();
    const remainSec = Math.max(0, totalLimitSec - ctx.getElapsedSec());
    const avgBudgetSec = qs.length ? Math.round(totalLimitSec / qs.length) : 60;
    const curQElapsed = Math.max(0, ctx.getElapsedSec() - examLongLastAnsSec);
    const paceRatio = curQElapsed / Math.max(1, avgBudgetSec);
    const paceColor = paceRatio > 1 ? '#f43f5e' : (paceRatio >= 0.75 ? '#f59e0b' : '#10b981');
    const attrBtns = [
      ['trap', '中陷阱'],
      ['vocab', '單字不會'],
      ['misread', '看錯'],
      ['time', '超時'],
      ['guess', '純猜']
    ];

    const questionsHtml = `
      <div class="space-y-3">
        ${qs.map((q, qIdx) => {
          const picked = ctx.getUserAnswers()[q.id];
          const isOk = picked === q.answerIndex;
          const isFlagged = examLongFlagged.has(String(q.id));
          const opts = Array.isArray(q.options) && q.options.length ? q.options : (q.type === 'tfng' ? ['True', 'False', 'Not Given'] : []);
          const trapLabel = q.trap_type ? (window.DTStrategy?.getTrapLabel?.(q.trap_type) || q.trap_type) : '';
          const curAttr = examLongAttributions[q.id] || '';
          return `
            <div class="v5-elevated p-3.5 space-y-2.5 text-xs" style="${isFlagged && !ctx.getQuizSubmitted() ? 'border:1px solid rgba(245,158,11,0.6);' : ''}">
              <div class="flex items-start justify-between gap-2">
                <div class="font-en font-semibold text-[13px] leading-snug" style="color:var(--fg);">${qIdx + 1}. ${C().escapeHtml(q.prompt)}</div>
                <div class="shrink-0 flex items-center gap-1.5">
                  ${!ctx.getQuizSubmitted() ? `
                    <button type="button" onclick="DTReading.toggleExamLongFlag('${C().escapeAttr(String(q.id))}')"
                      class="px-2 py-0.5 rounded-lg text-[11px] font-semibold transition"
                      style="${isFlagged ? 'background:rgba(245,158,11,0.22);color:#fbbf24;' : 'background:var(--card);color:var(--muted);'}">
                      ${isFlagged ? '🚩 已標記' : '🏳️ 標記'}
                    </button>
                  ` : `<span class="font-bold" style="color:${isOk ? 'var(--success)' : 'var(--error)'};">${isOk ? '✓ 對' : '✕ 錯'}</span>`}
                </div>
              </div>
              <div class="space-y-1.5">
                ${opts.map((opt, oIdx) => {
                  let st = 'background:var(--card);color:var(--fg-soft);border:1px solid var(--border);';
                  if (ctx.getQuizSubmitted()) {
                    if (oIdx === q.answerIndex) st = 'background:var(--success-bg);color:var(--success);border:1px solid var(--success);font-weight:600;';
                    else if (picked === oIdx) st = 'background:var(--error-bg);color:var(--error);border:1px solid var(--error);';
                  } else if (picked === oIdx) {
                    st = 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);font-weight:600;';
                  }
                  return `
                    <button type="button" ${ctx.getQuizSubmitted() ? 'disabled' : ''} onclick="DTReading.setExamLongAns('${C().escapeAttr(String(q.id))}', ${oIdx})"
                      class="btn-press w-full text-left px-3 py-2 rounded-xl font-en text-xs transition" style="${st}">
                      ${C().escapeHtml(opt)}
                    </button>
                  `;
                }).join('')}
              </div>
              ${ctx.getQuizSubmitted() ? `
                <div class="pt-2 border-t border-white/[0.06] space-y-1.5">
                  ${trapLabel ? `<div class="flex flex-wrap items-center gap-1.5"><span class="px-2 py-0.5 rounded text-[10.5px] font-bold" style="background:rgba(244,63,94,0.16);color:#fda4af;">🎯 陷阱：${C().escapeHtml(trapLabel)}</span>${q.strategy_card_id ? `<button type="button" onclick="window.DTStrategy?.open('card','${C().escapeAttr(q.strategy_card_id)}')" class="px-2 py-0.5 rounded text-[10.5px] font-mono underline" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(q.strategy_card_id)}</button>` : ''}</div>` : ''}
                  <div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(q.explanationZh || '')}</div>
                  ${q.ng_reason_zh ? `<div class="font-zh text-[11px]" style="color:#fcd34d;">❓ NG 判定理由：${C().escapeHtml(q.ng_reason_zh)}</div>` : ''}
                  ${q.paraphrase_pair?.text_quote ? `<div class="font-en text-[11px]" style="color:var(--accent-hover);">🔁 同義替換："${C().escapeHtml(q.paraphrase_pair.text_quote)}" → "${C().escapeHtml(q.paraphrase_pair.option_phrase || '')}"</div>` : ''}
                  ${Array.isArray(q.distractor_rationale) && q.distractor_rationale.length ? `
                    <div class="p-2 rounded-lg space-y-1 text-[11px]" style="background:var(--card);">
                      <div class="font-bold" style="color:var(--muted);">🧲 誘答選項拆解：</div>
                      ${q.distractor_rationale.map(dr => `<div class="font-zh" style="color:var(--fg-soft);">• 選項 ${Number(dr.option_idx) + 1}：${C().escapeHtml(dr.why_tempting_zh || '')}</div>`).join('')}
                    </div>
                  ` : ''}
                  ${!isOk ? `
                    <div class="p-2 rounded-lg space-y-1.5" style="background:rgba(244,63,94,0.08);border:1px solid rgba(244,63,94,0.25);">
                      <div class="text-[11px] font-bold" style="color:#fda4af;">1 秒錯題歸因${curAttr ? '（已記錄 ✓）' : '（點選寫入策略追蹤）'}：</div>
                      <div class="flex flex-wrap gap-1.5">
                        ${attrBtns.map(([ak, albl]) => `
                          <button type="button" onclick="DTReading.setExamLongAttribution('${C().escapeAttr(String(q.id))}', '${ak}')"
                            class="px-2 py-1 rounded-lg text-[11px] font-semibold transition"
                            style="${curAttr === ak ? 'background:#e11d48;color:#fff;' : 'background:var(--card);color:var(--fg-soft);border:1px solid var(--border);'}">
                            ${albl}
                          </button>
                        `).join('')}
                      </div>
                    </div>
                  ` : ''}
                  ${(q.evidenceQuote || (Array.isArray(q.evidenceRefs) && q.evidenceRefs.length >= 2)) ? `
                    <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                      ${Array.isArray(q.evidenceRefs) && q.evidenceRefs.length >= 2 ? `
                        <button type="button" onclick="DTReading.locateExamLongEvidence(${Number(q.evidenceRefs[0]?.passageIndex) || 0}, '${C().escapeAttr(q.evidenceRefs[0]?.quote || q.evidenceQuote || '')}', ${C().escapeAttr(JSON.stringify(q.evidenceRefs))})"
                          class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">
                          🔍 跨篇雙證據定位 (${q.evidenceRefs.length} 處)
                        </button>
                      ` : `
                        <button type="button" onclick="DTReading.locateExamLongEvidence(${Number(q.evidencePassageIndex) || 0}, '${C().escapeAttr(q.evidenceQuote)}')"
                          class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">
                          🔍 定位原文證據
                        </button>
                      `}
                      <button type="button" onclick="DTReading.showExamLongBreakdown(${qIdx})"
                        class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--card);color:var(--fg-soft);border:1px solid var(--border);">
                        💡 深度拆解這句
                      </button>
                    </div>
                  ` : ''}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}

        ${!ctx.getQuizSubmitted() ? `
          <button type="button" onclick="DTReading.submitExamLongQuiz()"
            class="btn-press w-full py-3 rounded-2xl text-sm font-semibold"
            style="background:var(--accent);color:var(--accent-fg);">
            交卷對答案（已答 ${answeredCount} / ${qs.length}${examLongFlagged.size ? ` · 🚩${examLongFlagged.size}` : ''}）
          </button>
        ` : ''}
      </div>
    `;

    return `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button onclick="DTReading.backToLanding()" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold bg-white/[0.06]" style="color:var(--fg);">← 返回選單</button>
          <div class="flex items-center gap-2 text-xs">
            ${ctx.canExtendArticle() ? `<span class="px-2 py-1 rounded-full font-semibold" style="background:var(--warning-bg);color:var(--warning);">✨ 自訂主題</span>` : ''}
            <span class="px-2.5 py-1 rounded-full font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">📖 長篇閱讀 · ${C().escapeHtml(ctx.getArticle().level || 'B2')}</span>
            <span id="read-timer-clock" class="font-mono tabular-nums px-2 py-1 rounded-lg bg-white/[0.05]" style="color:${!ctx.getQuizSubmitted() && remainSec <= 60 ? '#fb7185' : 'var(--fg-soft)'};">${!ctx.getQuizSubmitted() ? `⏳ ${ctx.formatSec(remainSec)}` : ctx.formatSec(ctx.getElapsedSec())}</span>
          </div>
        </div>

        ${!ctx.getQuizSubmitted() ? `
          <div class="p-2.5 rounded-xl space-y-1.5 text-[11px] border" style="background:var(--elevated);border-color:var(--border);">
            <div class="flex items-center justify-between gap-2">
              <span style="color:var(--muted);">⏱ 單題配速條（預算 ${avgBudgetSec}s/題 · 考場模擬中已鎖定查字）</span>
              <span id="exam-long-pace-hint" class="font-semibold" style="color:${paceColor};">${paceRatio > 1 ? '⚠ 建議先猜並做記號跳過' : (paceRatio >= 0.75 ? '即將超時' : '節奏良好')}</span>
            </div>
            <div class="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
              <div id="exam-long-pacing-bar" class="h-full transition-all duration-300" style="width:${Math.min(100, Math.round(paceRatio * 100))}%;background:${paceColor};"></div>
            </div>
          </div>
        ` : ''}

        ${ctx.getQuizSubmitted() ? `
          <div class="p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-2.5" style="background:var(--success-bg);border:1px solid rgba(52,211,153,0.35);">
            <div class="space-y-0.5">
              <div class="text-sm font-bold" style="color:var(--success);">得分 ${correctCount} / ${qs.length} 題</div>
              ${ctx.getLastWPM() ? `<div class="text-[11px]" style="color:var(--fg-soft);">參考閱讀速度：${ctx.getLastWPM()} WPM</div>` : ''}
              ${examLongRuleSummary ? `<div class="text-[11.5px] font-zh font-medium" style="color:var(--fg);">🧭 ${C().escapeHtml(examLongRuleSummary)}</div>` : ''}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              ${ctx.canExtendArticle() ? (() => {
                const linkedD = ctx.findLinkedDramaRecord();
                const linkedS = ctx.findLinkedSpeakingRecord();
                const dramaBtn = linkedD
                  ? `<button type="button" onclick="DTReading.sendCollocationsToDrama()" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap" style="background:var(--elevated);color:var(--success);border:1px solid rgba(52,211,153,0.4);">🎬 開啟延伸微短劇</button>`
                  : `<button type="button" onclick="DTReading.sendCollocationsToDrama()" ${ctx.getCollsToDramaBusy() ? 'disabled' : ''} class="btn-press h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap disabled:opacity-50" style="background:var(--elevated);color:var(--accent-hover);border:1px solid var(--border);">${ctx.getCollsToDramaBusy() ? '🎬 生成中...' : '🎬 延伸微短劇'}</button>`;
                const spkBtn = linkedS
                  ? `<button type="button" onclick="DTReading.sendToSpeakingMission()" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap" style="background:var(--elevated);color:var(--success);border:1px solid rgba(52,211,153,0.4);">🗣️ 開啟延伸口說</button>`
                  : `<button type="button" onclick="DTReading.sendToSpeakingMission()" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap" style="background:var(--accent-soft);color:var(--accent-hover);border:1px solid rgba(167,139,250,0.4);">🗣️ 延伸口說</button>`;
                return dramaBtn + spkBtn;
              })() : ''}
              <button type="button" onclick="DTReading.finishExamLongReading()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                style="background:var(--success);color:#fff;">完成本次長篇閱讀 ✓</button>
            </div>
          </div>
        ` : ''}

        ${examLongSentenceNote ? `
          <div id="exam-long-note-box" class="p-3.5 rounded-2xl space-y-1.5 border text-xs fade-in" style="background:var(--elevated);border-color:rgba(167,139,250,0.45);box-shadow:0 4px 16px rgba(0,0,0,0.22);">
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold" style="color:var(--accent-hover);">💡 單句深度拆解</span>
              <button type="button" onclick="DTReading.clearExamLongNote()" class="btn-press px-2 py-0.5 rounded-lg text-[11px]" style="background:var(--card);color:var(--muted);">✕ 關閉</button>
            </div>
            <div class="font-en italic" style="color:var(--fg);">"${C().escapeHtml(examLongSentenceNote.sentence)}"</div>
            ${examLongSentenceNote.loading ? `<div style="color:var(--muted);">解析中...</div>` : `
              <div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(examLongSentenceNote.data?.zh || '')}</div>
              ${examLongSentenceNote.data?.key_vocab ? `<div class="font-zh" style="color:var(--warning);">🔑 ${C().escapeHtml(examLongSentenceNote.data.key_vocab)}</div>` : ''}
              ${examLongSentenceNote.data?.grammar_tip ? `<div class="font-zh" style="color:var(--muted);">📐 ${C().escapeHtml(examLongSentenceNote.data.grammar_tip)}</div>` : ''}
            `}
          </div>
        ` : ''}

        ${passages.length > 1 ? `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              ${passages.map((p, idx) => `
                <button type="button" onclick="DTReading.setExamLongPassage(${idx})" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
                  style="${!examLongShowAllPassages && curIdx === idx ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--elevated);color:var(--muted);'}">
                  📄 ${C().escapeHtml(p.label || `文件 ${idx + 1}`)}
                </button>
              `).join('')}
            </div>
            <button type="button" onclick="DTReading.toggleExamLongAllPassages()" class="btn-press h-8 px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
              style="${examLongShowAllPassages ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);'}">
              ${examLongShowAllPassages ? '收合為單篇切換' : `展開全部 ${passages.length} 份文件`}
            </button>
          </div>
        ` : ''}

        <!-- Mobile Segmented View Switcher (PC uses 2-column split below) -->
        <div class="lg:hidden grid grid-cols-2 gap-1 p-1 rounded-xl border border-white/[0.06]" style="background:var(--elevated);">
          <button type="button" onclick="DTReading.setExamLongMobileTab('passage')"
            class="btn-press py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
            style="${examLongMobileTab === 'passage' ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,0.25);' : 'color:var(--muted);'}">
            📖 原文與重點
          </button>
          <button type="button" onclick="DTReading.setExamLongMobileTab('questions')"
            class="btn-press py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
            style="${examLongMobileTab === 'questions' ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,0.25);' : 'color:var(--muted);'}">
            📝 ${ctx.getQuizSubmitted() ? `題目詳解 (${correctCount}/${qs.length})` : `題目作答 (${answeredCount}/${qs.length})`}
          </button>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div class="${examLongMobileTab === 'passage' ? 'block' : 'hidden'} lg:block lg:col-span-7 lg:sticky lg:top-4 space-y-4">
            ${(() => {
              const topGists = Array.isArray(ctx.getArticle().paragraphGistsZh) ? ctx.getArticle().paragraphGistsZh : [];
              const totalParas = passages.reduce((sum, p) => sum + ((p.paragraphs || []).length), 0);
              const useGlobalParaGist = topGists.length > 0 && topGists.length === totalParas;
              const useDocGist = topGists.length > 0 && !useGlobalParaGist && topGists.length === passages.length;
              const paraOffsets = [];
              let runOff = 0;
              passages.forEach(p => { paraOffsets.push(runOff); runOff += (p.paragraphs || []).length; });
              return (examLongShowAllPassages ? passages.map((p, idx) => ({ p, idx })) : [{ p: curP, idx: curIdx }]).map(({ p: itemP, idx: itemIdx }) => {
              const itemKeySents = keySentsWithIdx.filter(ks => ks._pIdx === itemIdx);
              const itemParas = itemP.paragraphs || [];
              return `
                <div class="v5-card p-5 sm:p-6 space-y-4">
                  <div class="space-y-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <div class="text-[11px] font-semibold" style="color:var(--muted);">${C().escapeHtml(itemP.label || '')}</div>
                      ${itemIdx === 0 ? (C().renderFallbackBadge?.(ctx.getArticle()) || '') : ''}
                    </div>
                    ${itemIdx === 0 || !examLongShowAllPassages ? `<h2 class="font-reading text-xl font-bold leading-snug" style="color:var(--fg);">${C().escapeHtml(ctx.getArticle().title)}</h2>` : ''}
                  </div>
                  <div class="space-y-4">
                    ${itemParas.map((para, pIdx) => {
                      const gist = (Array.isArray(itemP.paragraphGistsZh) && itemP.paragraphGistsZh[pIdx])
                        || (useGlobalParaGist ? topGists[paraOffsets[itemIdx] + pIdx] : '')
                        || (useDocGist && pIdx === itemParas.length - 1 ? topGists[itemIdx] : '')
                        || '';
                      const gistKey = `${itemIdx}_${pIdx}`;
                      const gistOpen = examLongOpenGists.has(gistKey);
                      return `
                        <div class="space-y-1.5">
                          <p class="font-reading text-[17.5px] leading-[1.78]" style="color:var(--fg-soft);">${decorateParagraph(para)}</p>
                          ${ctx.getQuizSubmitted() && gist ? `
                            <div>
                              <button type="button" onclick="DTReading.toggleExamLongGist('${gistKey}')"
                                class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                                style="background:${gistOpen ? 'var(--accent-soft)' : 'var(--elevated)'};color:var(--accent-hover);">
                                💡 ${gistOpen ? '收合本段大意' : '看本段大意'}
                              </button>
                            </div>
                            ${gistOpen ? `
                              <div class="p-2.5 rounded-xl font-zh text-xs leading-relaxed" style="background:var(--elevated);color:var(--fg-soft);border-left:2px solid var(--accent);">
                                ${C().escapeHtml(gist)}
                              </div>
                            ` : ''}
                          ` : ''}
                        </div>
                      `;
                    }).join('')}
                  </div>

                  ${ctx.getQuizSubmitted() && itemKeySents.length ? `
                    <div class="pt-3 border-t border-white/[0.06] space-y-2">
                      <div class="text-[11px] font-semibold" style="color:var(--accent-hover);">🔍 本篇重點長難句（點擊即看上方拆解 · 0 API）</div>
                      <div class="flex flex-wrap gap-1.5">
                        ${itemKeySents.map((ks, idx) => `
                          <button type="button" onclick="DTReading.showExamLongKeySentence(${ks._idx})"
                            class="btn-press px-2.5 py-1 rounded-lg text-xs font-medium"
                            style="${examLongSentenceNote?.key === 'ks_' + ks._idx ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);'}">
                            🔍 重點句 #${idx + 1}
                          </button>
                        `).join('')}
                      </div>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('');
            })()}
          </div>

          <div class="${examLongMobileTab === 'questions' ? 'block' : 'hidden'} lg:block lg:col-span-5 space-y-3">
            <div class="v5-card p-4 sm:p-5">
              ${questionsHtml}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function clearExamLongNote() {
    examLongSentenceNote = null;
    ctx.render();
  }

  return {
    initForArticle,
    getExamLongState,
    setExamLongRecId,
    setExamLongPassage,
    toggleExamLongDrawer,
    getExamLongLimitSec,
    toggleExamLongFlag,
    setExamLongAns,
    buildReadingDrillPayload,
    setExamLongAttribution,
    setStrategyFlashAns,
    submitStrategyFlash,
    submitExamLongQuiz,
    setExamLongMobileTab,
    toggleExamLongAllPassages,
    scrollToExamLongNote,
    locateExamLongEvidence,
    toggleExamLongGist,
    showExamLongKeySentence,
    showExamLongBreakdown,
    explainExamLongSentence,
    finishExamLongReading,
    renderExamLong,
    clearExamLongNote
  };
};
