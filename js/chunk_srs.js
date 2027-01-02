/* ============================================================================
   英語實戰 v6.1+ — 語塊與句型間隔複習引擎 (DTChunkSRS / dt_chunk_srs)
   3 題型 (chunk_cloze / pattern_make / error_fix) · SM-2 + Ease-Hell 防護 · 常忘卡
   ============================================================================ */
window.DTChunkSRS = (() => {
  const C = () => window.DTCore;

  let sessionQueue = [];
  let sessionIdx = 0;
  let cardStartTs = 0;
  let lastResult = null; // { card, input, grade, autoGrade, elapsedMs, aiFeedback }
  let showSuspended = false;

  function stemToken(tok) {
    const t = String(tok || '').toLowerCase();
    if (t.length <= 3) return t;
    if (t.endsWith('ies') && t.length > 4) return t.slice(0, -3) + 'y';
    if (t.endsWith('ing') && t.length > 5) return t.slice(0, -3);
    if (t.endsWith('ed') && t.length > 4) return t.slice(0, -2);
    if (t.endsWith('es') && t.length > 4) return t.slice(0, -2);
    if (t.endsWith('s') && !t.endsWith('ss') && t.length > 3) return t.slice(0, -1);
    return t;
  }

  function normalizeChunkKey(str) {
    const clean = String(str || '')
      .toLowerCase()
      .replace(/['’`]/g, "'")
      .replace(/[^a-z0-9\s']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return '';
    return clean.split(' ').map(stemToken).join(' ');
  }

  function makeCardId(normKey) {
    const slug = String(normKey || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'item';
    return `CK-${slug}`;
  }

  function normalizeAnswer(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/['’`]/g, "'")
      .replace(/[^a-z0-9\s']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    const s = String(a || '');
    const t = String(b || '');
    const m = s.length;
    const n = t.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = s[i - 1] === t[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  }

  function makeFirstLetterHint(answer) {
    return String(answer || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map(w => w.length <= 1 ? w : `${w[0]}${'_'.repeat(Math.min(5, w.length - 1))}`)
      .join(' ');
  }

  function gradeTypingAnswer(userInput, targetAnswer, acceptList = [], elapsedMs = 5000) {
    const rawUser = String(userInput || '').trim();
    const rawTarget = String(targetAnswer || '').trim();
    if (!rawUser) return 1;
    const normUser = normalizeAnswer(rawUser);
    const targets = [rawTarget, ...(Array.isArray(acceptList) ? acceptList : [])].filter(Boolean);
    const normTargets = targets.map(normalizeAnswer);

    if (normTargets.includes(normUser)) {
      return elapsedMs < 4000 ? 4 : 3;
    }

    for (const nt of normTargets) {
      if (levenshtein(normUser, nt) <= 1) return 2;
    }
    return 1;
  }

  function addDaysStr(dateStr, days) {
    const d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function applySm2Schedule(card, grade, opts = {}) {
    const today = opts.today || (C()?.getTodayStr ? C().getTodayStr() : new Date().toISOString().slice(0, 10));
    const g = Math.max(1, Math.min(4, Number(grade) || 1));
    const sched = Object.assign({
      state: 'new',
      reps: 0,
      interval: 0,
      ease: 2.5,
      lapses: 0,
      consecutiveGood: 0,
      due: today,
      last_review: null
    }, card.sched || {});

    if (sched.state === 'new' || sched.state === 'learning') {
      if (g === 1) {
        sched.state = 'learning';
        sched.interval = 1;
        sched.lapses = Number(sched.lapses || 0) + 1;
        sched.consecutiveGood = 0;
      } else if (sched.reps === 0) {
        if (g === 4 && Number(opts.elapsedMs || 0) > 0 && Number(opts.elapsedMs) < 3500) {
          // Instant graduation for already-known cards aced quickly
          sched.state = 'review';
          sched.reps = 1;
          sched.interval = 4;
          sched.consecutiveGood = 1;
        } else {
          sched.state = 'learning';
          sched.reps = 1;
          sched.interval = g === 4 ? 4 : 1;
          sched.consecutiveGood = g >= 3 ? 1 : 0;
        }
      } else {
        sched.state = 'review';
        sched.reps = Number(sched.reps || 0) + 1;
        sched.interval = g === 4 ? 5 : 3;
        sched.consecutiveGood = g >= 3 ? Number(sched.consecutiveGood || 0) + 1 : 0;
      }
    } else {
      // review state
      if (g === 1) {
        sched.lapses = Number(sched.lapses || 0) + 1;
        sched.interval = 1;
        sched.ease = Math.max(1.4, Number((Number(sched.ease || 2.5) - 0.2).toFixed(2)));
        sched.consecutiveGood = 0;
      } else if (g === 2) {
        sched.interval = Math.max(1, Math.ceil(Math.max(1, Number(sched.interval || 1)) * 1.2));
        sched.ease = Math.max(1.4, Number((Number(sched.ease || 2.5) - 0.15).toFixed(2)));
        sched.consecutiveGood = 0;
        sched.reps = Number(sched.reps || 0) + 1;
      } else if (g === 3) {
        sched.consecutiveGood = Number(sched.consecutiveGood || 0) + 1;
        if (sched.consecutiveGood >= 2 && Number(sched.ease || 2.5) < 2.5) {
          sched.ease = Math.min(2.5, Number((Number(sched.ease || 2.5) + 0.12).toFixed(2)));
        }
        sched.interval = Math.max(1, Math.ceil(Math.max(1, Number(sched.interval || 1)) * Number(sched.ease || 2.5)));
        sched.reps = Number(sched.reps || 0) + 1;
      } else {
        sched.consecutiveGood = Number(sched.consecutiveGood || 0) + 1;
        sched.ease = Number((Number(sched.ease || 2.5) + 0.15).toFixed(2));
        sched.interval = Math.max(1, Math.ceil(Math.max(1, Number(sched.interval || 1)) * Number(sched.ease || 2.5) * 1.3));
        sched.reps = Number(sched.reps || 0) + 1;
      }
    }

    sched.interval = Math.min(120, Math.max(1, sched.interval));
    let jitterDays = 0;
    if (!opts.noJitter && sched.interval >= 4) {
      const span = Math.max(1, Math.round(sched.interval * 0.1));
      jitterDays = Math.floor(Math.random() * (span * 2 + 1)) - span;
    }
    const finalDays = Math.min(120, Math.max(1, sched.interval + jitterDays));
    sched.due = addDaysStr(today, finalDays);
    sched.last_review = today;

    let becameLeech = false;
    if (sched.lapses >= 4 && sched.state !== 'suspended') {
      sched.state = 'suspended';
      becameLeech = true;
    }

    card.sched = sched;
    if (!Array.isArray(card.history)) card.history = [];
    card.history.push({ d: today, g, ms: Number(opts.elapsedMs || 0) });
    if (card.history.length > 50) card.history = card.history.slice(-50);

    if (becameLeech && C()?.recordErrorLogEntry) {
      C().recordErrorLogEntry({
        kind: card.type === 'error_fix' ? 'grammar' : 'collocation',
        grammar_id: card.grammar_id || null,
        wrong_en: card.wrong_en || card.answer_en || card.norm_key,
        correct_en: card.answer_en || card.correct_en || '',
        origin: { date: today, module: 'chunk_srs_leech', ref: card.id }
      });
    }

    return { card, becameLeech };
  }

  function addCard(input) {
    const store = C().getChunkSrsStore();
    const today = C().getTodayStr();
    const rawKeySource = input.norm_key || input.answer_en || input.correct_en || input.chunk || input.formula || '';
    const normKey = normalizeChunkKey(rawKeySource);
    if (!normKey) return { added: false, reason: 'empty' };
    const id = makeCardId(normKey);
    const existing = store.cards.find(c => c.id === id || c.norm_key === normKey);
    if (existing) {
      return { added: false, duplicate: true, card: existing };
    }
    const type = ['chunk_cloze', 'pattern_make', 'error_fix'].includes(input.type) ? input.type : 'chunk_cloze';
    const answerEn = String(input.answer_en || input.correct_en || input.chunk || '').trim();
    const card = {
      id,
      norm_key: normKey,
      type,
      front_zh: String(input.front_zh || input.zh || '').trim(),
      cloze_en: String(input.cloze_en || '').trim(),
      hint: String(input.hint || makeFirstLetterHint(answerEn)).trim(),
      formula: String(input.formula || '').trim(),
      wrong_en: String(input.wrong_en || '').trim(),
      answer_en: answerEn,
      accept: Array.isArray(input.accept) ? input.accept : [],
      grammar_id: input.grammar_id || null,
      source: input.source || 'manual',
      createdAt: today,
      sched: {
        state: 'new',
        reps: 0,
        interval: 0,
        ease: 2.5,
        lapses: 0,
        consecutiveGood: 0,
        due: today,
        last_review: null
      },
      history: []
    };
    store.cards.unshift(card);
    C().saveChunkSrsStore(store);
    return { added: true, card };
  }

  function getDueQueue(todayStr) {
    const store = C().getChunkSrsStore();
    const today = todayStr || C().getTodayStr();
    const maxNew = Number(store.settings?.new_per_day ?? 8);
    const maxRev = Number(store.settings?.max_reviews_per_day ?? 30);

    // Track real daily quota already consumed today
    let doneNewToday = 0;
    let doneRevToday = 0;
    (store.cards || []).forEach(c => {
      const hist = Array.isArray(c?.history) ? c.history : [];
      if (!hist.length) return;
      if (hist[0]?.d === today) doneNewToday++;
      else if (hist.some(h => h?.d === today)) doneRevToday++;
    });
    const remainingNew = Math.max(0, maxNew - doneNewToday);
    const remainingRev = Math.max(0, maxRev - doneRevToday);

    const active = store.cards.filter(c => c?.sched?.state !== 'suspended');
    const overdueReviews = active
      .filter(c => c.sched?.state !== 'new' && String(c.sched?.due || '') <= today)
      .sort((a, b) => String(a.sched?.due || '').localeCompare(String(b.sched?.due || '')));

    const backlogPausedNew = overdueReviews.length > 100;
    const newCards = backlogPausedNew
      ? []
      : active.filter(c => c.sched?.state === 'new').slice(0, remainingNew);

    const reviews = overdueReviews.slice(0, remainingRev);
    const suspendedCount = store.cards.filter(c => c?.sched?.state === 'suspended').length;
    return {
      queue: [...reviews, ...newCards],
      dueReviewCount: overdueReviews.length,
      newCount: newCards.length,
      doneNewToday,
      doneRevToday,
      remainingNew,
      remainingRev,
      backlogPausedNew,
      suspendedCount,
      totalCards: store.cards.length
    };
  }

  function reviewCard(cardId, grade, opts = {}) {
    const store = C().getChunkSrsStore();
    const card = store.cards.find(c => c.id === cardId);
    if (!card) return null;
    const res = applySm2Schedule(card, grade, opts);
    C().saveChunkSrsStore(store);
    return res;
  }

  function unsuspendCard(cardId) {
    const store = C().getChunkSrsStore();
    const card = store.cards.find(c => c.id === cardId);
    if (!card) return false;
    card.sched.state = 'learning';
    card.sched.lapses = 0;
    card.sched.interval = 1;
    card.sched.due = C().getTodayStr();
    C().saveChunkSrsStore(store);
    return true;
  }

  function importFromVaults() {
    let addedCount = 0;
    try {
      const idioms = C().getIdiomVault ? C().getIdiomVault() : [];
      idioms.forEach(it => {
        if (!it?.word) return;
        const ex = String(it.example_en || '').trim();
        const cloze = ex && ex.toLowerCase().includes(it.word.toLowerCase())
          ? ex.replace(new RegExp(C().escapeRegex(it.word), 'i'), '___')
          : `Use "${it.word}" in context: ___`;
        const r = addCard({
          type: 'chunk_cloze',
          front_zh: it.zh_def || it.word,
          cloze_en: cloze,
          answer_en: it.word,
          source: 'idiom_vault'
        });
        if (r.added) addedCount++;
      });
    } catch (e) {}

    try {
      const grammars = C().getGrammarVault ? C().getGrammarVault() : [];
      grammars.forEach(g => {
        if (!g?.formula && !g?.pattern) return;
        const r = addCard({
          type: 'pattern_make',
          front_zh: g.zh_summary || g.title || '用此句型造一個職場或日常句子',
          formula: g.formula || g.pattern,
          answer_en: g.example_en || g.formula || g.pattern,
          grammar_id: g.grammar_node_id || null,
          source: 'grammar_vault'
        });
        if (r.added) addedCount++;
      });
    } catch (e) {}

    try {
      const fixes = (C().getState().words || []).filter(w => w.type === 'sentence_fix');
      fixes.forEach(fx => {
        if (!fx.word || !fx.exampleEn) return;
        const r = addCard({
          type: 'error_fix',
          front_zh: fx.zhDef || '修正以下句子',
          wrong_en: fx.word,
          answer_en: fx.exampleEn,
          source: 'sentence_fix'
        });
        if (r.added) addedCount++;
      });
    } catch (e) {}

    if (C().showToast) C().showToast(addedCount > 0 ? `已從現有收藏庫匯入 ${addedCount} 張間隔複習卡` : '所有現有收藏都已在間隔複習庫中');
    if (window.DTVocab?.render) window.DTVocab.render();
    return addedCount;
  }

  function startSession() {
    const info = getDueQueue();
    sessionQueue = info.queue;
    sessionIdx = 0;
    lastResult = null;
    cardStartTs = Date.now();
    if (window.DTVocab?.render) window.DTVocab.render();
  }

  const FORMULA_PLACEHOLDERS = new Set(['s', 'v', 'o', 'n', 'adj', 'adv', 'pp', 'p.p.', 'ving', 'v-ing', 'ved', 'v-ed', 'sb', 'sth', 'clause', 'noun', 'verb', 'np', 'vp', 'a', 'b']);

  function gradePatternAnswer(userInput, formula) {
    const normUser = normalizeAnswer(userInput);
    const words = normUser.split(' ').filter(Boolean);
    if (words.length < 4) return 1;
    const anchors = String(formula || '')
      .toLowerCase()
      .split(/[\s+/()[\],~…]+/)
      .map(t => t.replace(/[^a-z']/g, ''))
      .filter(t => t.length >= 2 && !FORMULA_PLACEHOLDERS.has(t));
    if (!anchors.length) return words.length >= 5 ? 3 : 2;
    const hitAny = anchors.some(a => normUser.includes(a));
    if (hitAny && words.length >= 5) return 3;
    if (words.length >= 5) return 2;
    return 1;
  }

  function submitCurrentAnswer() {
    const card = sessionQueue[sessionIdx];
    if (!card) return;
    const inp = document.getElementById('chunk-srs-input');
    const userVal = inp ? inp.value.trim() : '';
    const elapsedMs = Math.max(100, Date.now() - cardStartTs);
    // Snapshot schedule BEFORE reviewCard() so overrideLastGrade can cleanly roll back
    const storeBefore = C().getChunkSrsStore();
    const liveCard = storeBefore.cards.find(c => c.id === card.id) || card;
    const prevSched = JSON.parse(JSON.stringify(liveCard.sched || {}));

    let grade = 3;
    if (card.type === 'pattern_make') {
      grade = gradePatternAnswer(userVal, card.formula);
    } else {
      grade = gradeTypingAnswer(userVal, card.answer_en, card.accept, elapsedMs);
    }
    const res = reviewCard(card.id, grade, { elapsedMs });
    lastResult = {
      card: res?.card || card,
      prevSched,
      input: userVal,
      grade,
      autoGrade: grade,
      elapsedMs,
      aiFeedback: null,
      becameLeech: Boolean(res?.becameLeech)
    };
    if (window.DTVocab?.render) window.DTVocab.render();
  }

  let isCheckingPattern = false;

  async function checkPatternWithAI() {
    if (isCheckingPattern || !lastResult?.card || !lastResult.input) return;
    if (!C().getApiKey?.()) {
      C().showToast?.('請先於設定填入 Gemini API Key');
      return;
    }
    isCheckingPattern = true;
    try {
      const prompt = `Check if this Taiwanese learner's sentence accurately uses the pattern "${lastResult.card.formula}". Reply in 50–110 Traditional Chinese chars (Taiwan 1v1 tutor tone). ZERO generic praise; either diagnose the Chinglish/grammar slip ("「原片段」改為「正確說法」：點出盲點") or confirm ("✓ 句型到位！母語者更順的延伸說法：...").
Sentence: "${lastResult.input}"
Output JSON: { "feedback_zh": "..." }`;
      const res = await C().callGeminiJSON(prompt, {
        coachProfile: 'min',
        preferredModel: 'gemini-3.5-flash-lite',
        temperature: 0.2,
        thinkingBudget: 0,
        maxOutputTokens: 512
      });
      C().recordAiCall?.('general');
      if (lastResult) {
        lastResult.aiFeedback = String(res?.feedback_zh || '').trim().slice(0, 140) || '✓ 檢查完成';
      }
      if (window.DTVocab?.render) window.DTVocab.render();
    } catch (e) {
      C().showToast?.('AI 句型快檢失敗，請稍後再試');
    } finally {
      isCheckingPattern = false;
    }
  }

  function rollbackLeechErrorLog(cardId) {
    if (!cardId || !C()?.getErrorLog || !C()?.saveErrorLog) return;
    const log = C().getErrorLog();
    const entries = Array.isArray(log?.entries) ? log.entries : [];
    const idx = entries.findIndex(e => e?.origin?.module === 'chunk_srs_leech' && e?.origin?.ref === cardId);
    if (idx < 0) return;
    const target = entries[idx];
    const nextCount = Number(target.miss_count || 1) - 1;
    if (nextCount <= 0) entries.splice(idx, 1);
    else target.miss_count = nextCount;
    log.entries = entries;
    C().saveErrorLog(log);
  }

  function overrideLastGrade(newGrade) {
    if (!lastResult?.card) return;
    const store = C().getChunkSrsStore();
    const card = store.cards.find(c => c.id === lastResult.card.id);
    if (!card) return;
    const wasLeech = Boolean(lastResult.becameLeech);
    if (lastResult.prevSched) {
      card.sched = JSON.parse(JSON.stringify(lastResult.prevSched));
    }
    if (Array.isArray(card.history) && card.history.length) card.history.pop();
    const res = applySm2Schedule(card, newGrade, { elapsedMs: lastResult.elapsedMs });
    C().saveChunkSrsStore(store);
    if (wasLeech && !res.becameLeech && Number(newGrade) >= 2) {
      rollbackLeechErrorLog(card.id);
    }
    lastResult.grade = newGrade;
    lastResult.card = res.card;
    lastResult.becameLeech = res.becameLeech;
    if (C().showToast) C().showToast(`已改判為評分 ${newGrade}`);
    if (window.DTVocab?.render) window.DTVocab.render();
  }

  function nextCard() {
    sessionIdx++;
    lastResult = null;
    cardStartTs = Date.now();
    if (window.DTVocab?.render) window.DTVocab.render();
  }

  function toggleSuspendedList() {
    showSuspended = !showSuspended;
    if (window.DTVocab?.render) window.DTVocab.render();
  }

  function renderTab() {
    const info = getDueQueue();
    const store = C().getChunkSrsStore();
    const suspendedCards = store.cards.filter(c => c?.sched?.state === 'suspended');
    const activeCard = sessionQueue[sessionIdx] || null;

    return `
      <div class="space-y-4">
        <div class="v5-card p-4 sm:p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-base font-bold" style="color:var(--fg);">🧠 間隔複習（語塊與句型）</h3>
              <p class="text-xs" style="color:var(--muted);">今日待複習 ${info.dueReviewCount} 張 · 新卡配額 ${info.newCount} 張 · 總庫存 ${info.totalCards} 張</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button onclick="DTChunkSRS.importFromVaults()" class="btn-press px-3 py-1.5 rounded-xl text-xs font-semibold" style="background:var(--elevated);color:var(--accent-hover);">⚡ 從現有收藏一鍵匯入</button>
              ${info.suspendedCount > 0 ? `
                <button onclick="DTChunkSRS.toggleSuspendedList()" class="btn-press px-3 py-1.5 rounded-xl text-xs font-semibold" style="background:var(--warning-bg);color:var(--warning);">⚠️ 常忘卡 (${info.suspendedCount})</button>
              ` : ''}
            </div>
          </div>
          ${info.backlogPausedNew ? `
            <div class="p-3 rounded-xl text-xs font-zh" style="background:var(--warning-bg);color:var(--warning);">
              📌 到期積壓超過 100 張，已自動暫停新增新卡，請先清完積壓再繼續進新卡。
            </div>
          ` : ''}
        </div>

        ${showSuspended && suspendedCards.length ? `
          <div class="v5-card p-4 space-y-2">
            <div class="text-xs font-bold" style="color:var(--warning);">⚠️ 常忘卡清單（lapses ≥ 4 已自動暫停並寫入錯誤日誌）</div>
            ${suspendedCards.map(sc => `
              <div class="p-2.5 rounded-xl flex items-center justify-between gap-2 text-xs" style="background:var(--elevated);">
                <div class="min-w-0">
                  <div class="font-en font-semibold" style="color:var(--fg);">${C().escapeHtml(sc.answer_en || sc.norm_key)}</div>
                  <div class="font-zh text-[11px]" style="color:var(--muted);">${C().escapeHtml(sc.front_zh || '')}</div>
                </div>
                <button onclick="DTChunkSRS.unsuspendCard('${C().escapeAttr(sc.id)}');DTVocab.render();" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0" style="background:var(--accent-soft);color:var(--accent-hover);">重新啟用</button>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${activeCard ? `
          <div class="v5-card p-5 space-y-4">
            <div class="flex items-center justify-between text-xs" style="color:var(--muted);">
              <span>${activeCard.type === 'chunk_cloze' ? '🔤 語塊填空' : (activeCard.type === 'error_fix' ? '🛠️ 改錯實戰卡' : '📐 句型造句')}</span>
              <span class="tabular-nums">${sessionIdx + 1} / ${sessionQueue.length}</span>
            </div>
            <div class="space-y-2">
              <div class="font-zh text-sm font-semibold" style="color:var(--fg);">${C().escapeHtml(activeCard.front_zh || '')}</div>
              ${activeCard.type === 'chunk_cloze' ? `
                <div class="p-3 rounded-xl font-en text-sm leading-relaxed" style="background:var(--elevated);color:var(--fg-soft);">${C().escapeHtml(activeCard.cloze_en || '')}</div>
                ${(Number(activeCard.sched?.reps || 0) < 2 && activeCard.hint) ? `
                  <div class="text-xs font-mono" style="color:var(--accent-hover);">提示：${C().escapeHtml(activeCard.hint)}</div>
                ` : `<div class="text-[11px]" style="color:var(--muted);">✨ 已複習 ≥ 2 次，首字母提示已自動褪去</div>`}
              ` : ''}
              ${activeCard.type === 'error_fix' ? `
                <div class="p-3 rounded-xl font-en text-sm" style="background:rgba(248,113,113,0.1);color:var(--danger);">✗ ${C().escapeHtml(activeCard.wrong_en || '')}</div>
              ` : ''}
              ${activeCard.type === 'pattern_make' ? `
                <div class="p-3 rounded-xl font-mono text-xs" style="background:var(--elevated);color:var(--accent-hover);">${C().escapeHtml(activeCard.formula || '')}</div>
              ` : ''}
            </div>

            ${!lastResult ? `
              <div class="space-y-2.5">
                <input id="chunk-srs-input" type="text" autocomplete="off" spellcheck="false" placeholder="輸入你的英文答案..."
                  onkeydown="if(event.key==='Enter') DTChunkSRS.submitCurrentAnswer()"
                  class="w-full rounded-xl px-3.5 py-2.5 text-sm font-en outline-none" style="background:var(--elevated);color:var(--fg);border:1px solid var(--border);" />
                <button onclick="DTChunkSRS.submitCurrentAnswer()" class="btn-press w-full py-2.5 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">提交並自動判分</button>
              </div>
            ` : `
              <div class="p-4 rounded-xl space-y-3" style="background:var(--elevated);">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-bold" style="color:${lastResult.grade >= 3 ? 'var(--ok)' : (lastResult.grade === 2 ? 'var(--warning)' : 'var(--danger)')};">
                    自動判分：${['', '1 重來', '2 困難', '3 良好', '4 簡單'][lastResult.grade]}
                  </span>
                  <span style="color:var(--muted);">下次複習：${C().escapeHtml(lastResult.card.sched?.due || '')}</span>
                </div>
                <div class="text-xs space-y-1">
                  <div style="color:var(--muted);">你的作答：<span class="font-en" style="color:var(--fg);">${C().escapeHtml(lastResult.input || '(未填寫)')}</span></div>
                  <div style="color:var(--ok);">參考答案：<span class="font-en font-semibold">${C().escapeHtml(lastResult.card.answer_en || '')}</span></div>
                </div>
                ${lastResult.becameLeech ? `<div class="text-xs font-semibold" style="color:var(--warning);">⚠️ 此卡已達 4 次失誤，已標為常忘卡並寫入錯誤日誌供下次產包換情境重教。</div>` : ''}
                ${lastResult.card.type === 'pattern_make' ? `
                  <div class="space-y-1.5">
                    ${lastResult.aiFeedback
                      ? `<div class="p-2.5 rounded-lg text-xs font-zh" style="background:var(--card);color:var(--accent-hover);">🤖 ${C().escapeHtml(lastResult.aiFeedback)}</div>`
                      : `<button type="button" onclick="DTChunkSRS.checkPatternWithAI()" class="btn-press px-3 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">🤖 AI 句型快檢（≤40字）</button>`}
                  </div>
                ` : ''}
                <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div class="flex items-center gap-1.5 text-[11px]">
                    <span style="color:var(--muted);">手動改判：</span>
                    ${[1, 2, 3, 4].map(g => `<button onclick="DTChunkSRS.overrideLastGrade(${g})" class="px-2 py-1 rounded-lg font-semibold" style="background:${lastResult.grade === g ? 'var(--accent)' : 'var(--card)'};color:${lastResult.grade === g ? 'var(--accent-fg)' : 'var(--fg)'};">${g}</button>`).join('')}
                  </div>
                  <button onclick="DTChunkSRS.nextCard()" class="btn-press px-4 py-1.5 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">下一張 →</button>
                </div>
              </div>
            `}
          </div>
        ` : `
          <div class="v5-card p-6 text-center space-y-3">
            ${info.queue.length > 0 ? `
              <p class="text-sm font-zh" style="color:var(--fg);">準備好清空今天的 <strong>${info.queue.length}</strong> 張語塊／句型卡了嗎？</p>
              <button onclick="DTChunkSRS.startSession()" class="btn-press px-5 py-2.5 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">開始間隔複習 (${info.queue.length} 張)</button>
            ` : `
              <p class="text-sm font-zh" style="color:var(--muted);">🎉 目前沒有到期的間隔複習卡！可點上方「一鍵匯入」或從精讀／泛聽泛讀加入新語塊。</p>
            `}
          </div>
        `}
      </div>
    `;
  }

  return {
    normalizeChunkKey,
    makeCardId,
    levenshtein,
    makeFirstLetterHint,
    gradeTypingAnswer,
    gradePatternAnswer,
    applySm2Schedule,
    addCard,
    getDueQueue,
    reviewCard,
    unsuspendCard,
    importFromVaults,
    startSession,
    submitCurrentAnswer,
    checkPatternWithAI,
    overrideLastGrade,
    nextCard,
    toggleSuspendedList,
    renderTab
  };
})();
