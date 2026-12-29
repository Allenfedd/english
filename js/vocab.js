/* ============================================================================
   Dual-Track English OS v6 — Review & Vocab Hub
   MJ English Typography, Sentence-Fix SRS, 5-Question Rapid Sprint & Restock
   ============================================================================ */
window.DTVocab = (() => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;

  let vaultTab = 'srs'; // 'srs' | 'words' | 'idiom' | 'grammar'
  let sourceTab = 'real'; // 'real' | 'daily' | 'all'
  let swipeRoundIds = null; // optional array of IDs when started via startSourceReview (max 12)
  let idiomTagFilter = 'ALL';
  let grammarVaultTagFilter = 'ALL';
  let grammarExamFilter = 'ALL'; // 'ALL' | 'TOEIC' | 'IELTS'
  let vocabFilter = 'active'; // active (review+unreviewed) | all | review | unreviewed | mastered | sentence_fix
  let lastMarkedUndo = null; // { id, word, prevStatus } | null
  let levelFilter = 'ALL'; // ALL | A2+ | B1 | B2 | C1
  let grammarTagFilter = 'ALL'; // ALL | #關係子句 | ...
  let searchQuery = '';
  let showSearchBar = false;
  let showFilterPanel = false;
  let perCardMask = {}; // id -> 'browse' | 'mask-zh' | 'mask-en'
  let expandedDetails = new Set();
  let openMenuCardId = null;
  let swipeIdx = 0;
  let swipeRevealed = false;
  let showRestockPanel = false;
  let restockTopic = '';
  let isRestocking = false;
  let restockAbortCtrl = null;
  let restockError = null;
  let pendingRestockPreview = null; // { kind: 'ai'|'manual', total, addItems, dupCount }
  let showNormKeysBaseline = false;

  // 3-Word Mini-Dialogue Weaver state
  let tripletWords = [];
  let tripletResult = null; // { scene_zh, lines: [{ speaker, en, zh }], tip_zh }
  let tripletLoading = false;
  let tripletError = '';

  function getTripletCandidates() {
    const s = C().getState();
    const list = (s.words || []).filter(w => w.type !== 'sentence_fix' && w.word);
    const prioritized = [
      ...list.filter(w => normStatus(w.status) === 'review'),
      ...list.filter(w => normStatus(w.status) === 'unreviewed'),
      ...list.filter(w => normStatus(w.status) === 'mastered')
    ];
    return prioritized;
  }

  function ensureTripletWords(forceReroll = false) {
    const pool = getTripletCandidates();
    if (!pool.length) {
      tripletWords = [];
      return;
    }
    if (!forceReroll && tripletWords.length >= Math.min(3, pool.length)) return;
    const shuffled = [...pool];
    // Prefer mixing top-priority review/unreviewed items
    const headSize = Math.min(shuffled.length, 24);
    const head = shuffled.slice(0, headSize);
    for (let i = head.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [head[i], head[j]] = [head[j], head[i]];
    }
    tripletWords = head.slice(0, Math.min(3, head.length)).map(w => ({
      id: w.id,
      word: w.word,
      zhDef: w.zhDef || '',
      collocation: w.collocation || ''
    }));
  }

  function rerollTriplet() {
    tripletResult = null;
    tripletError = '';
    ensureTripletWords(true);
    render();
  }

  async function generateTripletDialogue() {
    ensureTripletWords(false);
    if (!tripletWords.length) {
      C().showToast('請先在精讀／精聽／短劇收藏至少 1 個單字或語塊');
      return;
    }
    if (!C().getApiKey?.()) {
      tripletError = '尚未設定 Gemini API Key（請點擊右上角 ☰ 設定）。';
      render();
      return;
    }
    tripletLoading = true;
    tripletError = '';
    tripletResult = null;
    render();
    try {
      const targetList = tripletWords.map(w => w.word).join(', ');
      const prompt = [
        `Create a natural, vivid 2-line everyday English mini-dialogue (Speaker A and Speaker B) that weaves ALL of these target words/chunks naturally: ${targetList}.`,
        'Return strict JSON with keys:',
        '{ "scene_zh": "10-20字台灣繁中場景", "lines": [{ "speaker": "A", "en": "...", "zh": "自然台灣繁中" }, { "speaker": "B", "en": "...", "zh": "自然台灣繁中" }], "tip_zh": "一句台灣繁中點出搭配記憶鉤子" }'
      ].join('\n');
      const data = await C().callGeminiJSON({
        prompt,
        temperature: 0.85,
        systemInstruction: 'You are an expert Taiwanese bilingual English coach. Output strictly valid JSON only.'
      });
      if (!data || !Array.isArray(data.lines) || !data.lines.length) {
        throw new Error('回傳格式不完整，請再試一次。');
      }
      tripletResult = data;
    } catch (err) {
      tripletError = String(err?.message || err || '生成失敗');
    } finally {
      tripletLoading = false;
      render();
    }
  }

  function renderTripletCard() {
    ensureTripletWords(false);
    const chips = tripletWords.length
      ? tripletWords.map(w => `<span class="px-2.5 py-1 rounded-full text-xs font-semibold font-en" style="background:var(--accent-soft);color:var(--accent-hover);" title="${C().escapeAttr(w.zhDef)}">${C().escapeHtml(w.word)}</span>`).join('')
      : `<span class="text-xs" style="color:var(--muted);">目前尚無收藏字彙，先在精讀／精聽／短劇收藏幾個字吧。</span>`;
    const bodyHtml = tripletLoading
      ? `<div class="text-xs py-3" style="color:var(--muted);">正在將 3 個詞編織進同一個情境對話…</div>`
      : tripletError
        ? `<div class="text-xs p-2.5 rounded-xl" style="background:var(--error-bg, rgba(244,63,94,0.12));color:var(--coral);">${C().escapeHtml(tripletError)}</div>`
        : tripletResult
          ? `<div class="space-y-2 pt-2 border-t border-white/[0.06]">
              ${tripletResult.scene_zh ? `<div class="text-[11px] font-semibold" style="color:var(--accent-hover);">場景：${C().escapeHtml(tripletResult.scene_zh)}</div>` : ''}
              ${tripletResult.lines.map(ln => `
                <div class="p-2.5 rounded-xl flex items-start justify-between gap-2" style="background:var(--elevated);">
                  <div class="space-y-0.5 min-w-0">
                    <div class="font-en text-[13px] font-medium leading-snug" style="color:var(--fg);"><strong>${C().escapeHtml(ln.speaker || '')}:</strong> ${C().escapeHtml(ln.en || '')}</div>
                    <div class="font-zh text-xs" style="color:var(--muted);">${C().escapeHtml(ln.zh || '')}</div>
                  </div>
                  ${ln.en ? `<button type="button" onclick="DTVoice.speak('${C().escapeAttr(ln.en)}', {rate:0.95})" class="btn-press p-1.5 rounded-lg shrink-0" style="color:var(--accent);" aria-label="朗讀">${C().icon('volume', 'w-3.5 h-3.5')}</button>` : ''}
                </div>
              `).join('')}
              ${tripletResult.tip_zh ? `<div class="font-zh text-xs" style="color:var(--warning);">💡 ${C().escapeHtml(tripletResult.tip_zh)}</div>` : ''}
            </div>`
          : '';
    return `
      <section class="v5-card p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-bold" style="color:var(--fg);">🎬 3 詞串燒小對話</h3>
            <p class="text-[11px]" style="color:var(--muted);">把 3 個零散弱詞綁進同一個真實畫面，比死背單字表更容易記住</p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="DTVocab.rerollTriplet()" class="btn-press h-8 px-2.5 rounded-xl text-xs font-medium" style="background:var(--elevated);color:var(--fg);">換 3 個</button>
            <button type="button" onclick="DTVocab.generateTripletDialogue()" ${tripletLoading || !tripletWords.length ? 'disabled' : ''} class="btn-press h-8 px-3 rounded-xl text-xs font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">${tripletLoading ? '生成中…' : '生成 2 輪對話'}</button>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5">${chips}</div>
        ${bodyHtml}
      </section>
    `;
  }

  // Sprint-5 state
  let sprintItems = [];
  let sprintIdx = 0;
  let sprintRevealed = false;
  let sprintMaskMode = 'mask-zh';
  let sprintScore = 0;
  let sprintFixPassed = false;
  let sprintLastSpoken = '';
  let sprintPart5Answer = '';

  // Quiz state
  let quizMode = 'mc'; // mc | spell
  let quizItems = [];
  let quizIdx = 0;
  let quizScore = 0;
  let quizAnswered = false;
  let quizFeedback = '';

  function isRealSourceItem(item) {
    if (!item) return false;
    if (item.type === 'sentence_fix') return true;
    const srcs = Array.isArray(item.sources) && item.sources.length ? item.sources : ['legacy'];
    return srcs.some(x => x === 'reading' || x === 'listening' || x === 'drama' || x === 'legacy');
  }

  function isPureDailyItem(item) {
    if (!item || item.type === 'sentence_fix') return false;
    if (isRealSourceItem(item)) return false;
    const srcs = Array.isArray(item.sources) ? item.sources : [];
    return srcs.includes('vocab_daily');
  }

  function normStatus(st) {
    if (st === 'mastered' || st === 'learned' || st === 'archived') return 'mastered';
    if (st === 'review') return 'review';
    return 'unreviewed';
  }

  function getSourceCounts() {
    if (C().getDueBreakdown) return C().getDueBreakdown();
    const s = C().getState();
    const calc = (pred) => {
      const pool = (s.words || []).filter(pred);
      let review = 0, unreviewed = 0, mastered = 0;
      pool.forEach(w => {
        const st = normStatus(w.status);
        if (st === 'review') review++;
        else if (st === 'mastered') mastered++;
        else unreviewed++;
      });
      return { total: pool.length, review, unreviewed, mastered, active: review + unreviewed, due: review, fresh: unreviewed };
    };
    const real = calc(isRealSourceItem);
    const daily = calc(isPureDailyItem);
    const all = calc(() => true);
    return { totalDue: all.active, real, daily, all };
  }

  function getFilteredItems() {
    const s = C().getState();
    const q = searchQuery.trim().toLowerCase();

    return s.words.filter(item => {
      if (vocabFilter !== 'sentence_fix' && item.type === 'sentence_fix') return false;
      if (sourceTab === 'real' && !isRealSourceItem(item)) return false;
      if (sourceTab === 'daily' && !isPureDailyItem(item)) return false;

      const st = normStatus(item.status);
      if (vocabFilter === 'active') {
        if (st === 'mastered') return false;
      } else if (vocabFilter === 'review') {
        if (st !== 'review') return false;
      } else if (vocabFilter === 'unreviewed') {
        if (st !== 'unreviewed') return false;
      } else if (vocabFilter === 'mastered') {
        if (st !== 'mastered') return false;
      } else if (vocabFilter === 'sentence_fix') {
        if (item.type !== 'sentence_fix') return false;
      }

      if (levelFilter !== 'ALL' && item.level !== levelFilter) return false;
      if (grammarTagFilter !== 'ALL') {
        if (item.type !== 'sentence_fix') return false;
        const tag = item.grammarTag || C().inferGrammarTag(item.tip, item.original, item.natural);
        if (tag !== grammarTagFilter) return false;
      }

      if (q) {
        const hay = `${item.word} ${item.zhDef} ${item.collocation || ''} ${item.original || ''} ${item.natural || ''} ${item.grammarTag || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function setVocabView(v) {
    const s = C().getState();
    s.vocabView = v;
    if (v !== 'swipe') swipeRoundIds = null;
    swipeIdx = 0;
    swipeRevealed = false;
    C().saveState();
    render();
  }

  function setGlobalMask(m) {
    const s = C().getState();
    s.globalMask = m;
    perCardMask = {};
    C().saveState();
    render();
  }

  function cycleGlobalMask() {
    const order = ['browse', 'mask-zh', 'mask-en'];
    const s = C().getState();
    const next = order[(order.indexOf(s.globalMask || 'browse') + 1) % order.length];
    setGlobalMask(next);
  }

  function toggleSearchBar() {
    showSearchBar = !showSearchBar;
    if (!showSearchBar) searchQuery = '';
    render();
    if (showSearchBar) {
      setTimeout(() => document.getElementById('vocab-search-inp')?.focus(), 30);
    }
  }

  function togglePracticeMenu() {
    showPracticeMenu = !showPracticeMenu;
    render();
  }

  function toggleFilterPanel() {
    showFilterPanel = !showFilterPanel;
    render();
  }

  function setFilter(f) {
    vocabFilter = f;
    swipeIdx = 0;
    swipeRevealed = false;
    render();
  }

  function setLevelFilter(lv) {
    levelFilter = lv;
    swipeIdx = 0;
    swipeRevealed = false;
    render();
  }

  function setSearch(val) {
    searchQuery = val;
    render();
  }

  function cycleCardMask(id, mode) {
    const s = C().getState();
    const cur = perCardMask[id] || s.globalMask || 'browse';
    perCardMask[id] = cur === mode ? 'browse' : mode;
    if (perCardMask[id] === 'mask-en') {
      const item = s.words.find(w => w.id === id);
      if (item) V().speak(item.type === 'sentence_fix' ? item.natural : item.word, { rate: 0.94 });
    }
    render();
  }

  function toggleDetails(id) {
    if (expandedDetails.has(id)) expandedDetails.delete(id);
    else expandedDetails.add(id);
    render();
  }

  function toggleCardMenu(id) {
    openMenuCardId = (openMenuCardId === id ? null : id);
    render();
  }

  function markStatus(id, status) {
    openMenuCardId = null;
    const s = C().getState();
    const item = s.words.find(w => w.id === id);
    const curSt = normStatus(item?.status);
    const targetSt = normStatus(status);
    const nextSt = (curSt === targetSt) ? 'unreviewed' : targetSt;
    C().markItemStatus(id, nextSt);
    lastMarkedUndo = (nextSt === 'mastered' && item && vocabFilter === 'active')
      ? { id, word: item.word, prevStatus: curSt }
      : null;
    const dueAfter = C().getDueCounts();
    if (dueAfter.fixCount + dueAfter.wordCount === 0) {
      C().markDailyTaskDone('vocab');
    }
    const label = nextSt === 'mastered' ? '✓ 已標記為「已學會」' : nextSt === 'review' ? '↻ 已標記為「需複習」' : '↺ 已退回「未練習」';
    C().showToast(label);
    render();
    if (window.DTSpeaking) window.DTSpeaking.render();
  }

  function undoLastMark() {
    if (!lastMarkedUndo) return;
    const { id, word, prevStatus } = lastMarkedUndo;
    lastMarkedUndo = null;
    C().markItemStatus(id, prevStatus || 'unreviewed');
    C().showToast(`↺ 已復原「${word}」`);
    render();
    if (window.DTSpeaking) window.DTSpeaking.render();
  }

  function dismissUndoBanner() {
    lastMarkedUndo = null;
    render();
  }

  function swipeAction(id, status) {
    C().markItemStatus(id, status);
    swipeRevealed = false;
    if (Array.isArray(swipeRoundIds) && swipeRoundIds.length) {
      swipeRoundIds = swipeRoundIds.filter(x => x !== id);
      if (!swipeRoundIds.length) {
        swipeRoundIds = null;
        swipeIdx = 0;
        C().getState().vocabView = 'list';
        C().saveState();
        C().markWeekendStep?.('review', true);
        C().showToast('🎉 本輪卡片複習完成！');
      } else if (swipeIdx >= swipeRoundIds.length) {
        swipeIdx = 0;
      }
    } else {
      const list = getFilteredItems();
      if (list.length) swipeIdx = (swipeIdx + 1) % list.length;
      else swipeIdx = 0;
    }
    render();
    if (window.DTSpeaking) window.DTSpeaking.render();
  }

  function toggleSwipeReveal() {
    swipeRevealed = !swipeRevealed;
    render();
  }

  function nextSwipe() {
    const len = (Array.isArray(swipeRoundIds) && swipeRoundIds.length)
      ? swipeRoundIds.length
      : getFilteredItems().length;
    if (!len) return;
    swipeIdx = (swipeIdx + 1) % len;
    swipeRevealed = false;
    render();
  }

  function toggleRestockPanel() {
    showRestockPanel = !showRestockPanel;
    render();
  }

  function updateBaseVocab(val) {
    const num = Math.max(0, Math.min(7000, parseInt(val, 10) || 0));
    const s = C().getState();
    s.baseVocab = num;
    C().saveState();
    C().renderGlobalMetrics();
    render();
  }

  /* ---- Restock Engines (AI Gemini + Manual JSON Dedup with Preview) ---- */
  function buildDedupPreview(rawArr, kind) {
    const s = C().getState();
    const existingKeys = new Set(
      (s.words || []).filter(w => w.type !== 'sentence_fix').map(w => w.normKey || C().normalizeKey(w.word)).filter(Boolean)
    );
    const blocklist = window.DTData?.A1_A2_BLOCKLIST || new Set();
    const seenBatch = new Set();
    const normalized = C().normalizeVocabPayload
      ? rawArr.map(item => C().normalizeVocabPayload(item, 'vocab_daily')).filter(Boolean)
      : rawArr.filter(item => item && item.word);
    const addItems = [];
    let dupCount = 0;
    normalized.forEach(item => {
      const k = item.normKey || C().normalizeKey(item.word);
      if (!k || existingKeys.has(k) || seenBatch.has(k) || blocklist.has(k)) {
        dupCount++;
        return;
      }
      seenBatch.add(k);
      addItems.push(item);
    });
    return { kind, total: normalized.length, addItems, dupCount };
  }

  function confirmRestockPreview() {
    if (!pendingRestockPreview || !Array.isArray(pendingRestockPreview.addItems)) return;
    const s = C().getState();
    const res = C().addWordsWithDedup(pendingRestockPreview.addItems, s.dayNumber, { source: 'vocab_daily' });
    const skipped = pendingRestockPreview.dupCount + res.duplicates.length;
    const kind = pendingRestockPreview.kind;
    pendingRestockPreview = null;
    if (kind === 'manual') {
      const ta = document.getElementById('manual-json-input');
      if (ta) ta.value = '';
    }
    C().showToast(`📥 已寫入 ${res.added.length} 個新字（略過重複 ${skipped} 字）`);
    render();
    if (window.DTSpeaking) window.DTSpeaking.render();
  }

  function cancelRestockPreview() {
    pendingRestockPreview = null;
    render();
  }

  function toggleNormKeysBaseline() {
    showNormKeysBaseline = !showNormKeysBaseline;
    render();
  }

  async function copyAllNormKeys() {
    const s = C().getState();
    const keys = Array.from(new Set(
      (s.words || []).filter(w => w.type !== 'sentence_fix').map(w => w.normKey || C().normalizeKey(w.word)).filter(Boolean)
    )).sort();
    try {
      await navigator.clipboard.writeText(keys.join(', '));
      C().showToast(`已複製 ${keys.length} 個去重基準 normKey`);
    } catch (e) {
      C().showToast('請手動選取下方清單複製');
    }
  }

  function setRestockTopic(v) { restockTopic = String(v || ''); }

  function cancelRestock() {
    if (restockAbortCtrl) {
      restockAbortCtrl.abort();
      restockAbortCtrl = null;
    }
    isRestocking = false;
    render();
  }

  function dismissBackupTip() {
    C().dismissBackupReminder?.();
    render();
  }

  async function restockFromGemini() {
    if (isRestocking) return;
    if (!C().getApiKey()) {
      restockError = new Error('NO_API_KEY');
      render();
      return;
    }
    const topicInp = document.getElementById('vocab-restock-topic');
    if (topicInp) restockTopic = topicInp.value.trim();

    restockError = null;
    isRestocking = true;
    restockAbortCtrl = new AbortController();
    render();

    const s = C().getState();
    const userLvl = 'B1';
    const existingSample = s.words.filter(w => w.type !== 'sentence_fix').slice(0, 120).map(w => w.word).join(', ');
    const trackBias = s.dayMode === 'toeic' ? 'mostly TOEIC business/workplace' : 'mostly IELTS/everyday practical';
    const mixSpec = userLvl === 'A2+'
      ? 'Difficulty mix: 15 A2+/B1 high-frequency everyday words/phrasal verbs, 8 B1 practical words, 2 B2 stretch words.'
      : (userLvl === 'B2' || userLvl === 'C1' || userLvl === 'C1_PRO')
        ? 'Difficulty mix (40/40/20): 10 B1 practical words/phrasal verbs, 10 B2 high-frequency words, 5 C1 precise words.'
        : 'Difficulty mix (70/20/10): 17 B1 practical words/phrasal verbs, 5 B2 high-frequency words, 3 C1 precise words.';
    const topicLine = restockTopic ? `Focus specifically on vocabulary used in this domain/topic: "${restockTopic}".` : '';

    const prompt = `Generate exactly 25 practical high-value English vocabulary items for a Taiwanese learner at CEFR ${userLvl} (${trackBias}).
${topicLine}
${mixSpec}
NEVER include basic A1 words (apple, good, important, time, etc.) and DO NOT repeat any of these existing words:
${existingSample}

For spoken/colloquial items ("register": "口語"), make exampleEn sound like a real native speaker on Slack/Podcast (contractions, natural phrasing, zero textbook tone). STRUCTURAL OPENER RULE: Distribute sentence openings across the 25 examples (~10 direct subject/action, ~6 questions, ~5 time/conditional clauses, ~4 imperatives/short fragments)—vary openings naturally and use at most ONE discourse-marker opener across the entire batch. For formal items ("register": "正式"), keep crisp TOEIC/IELTS formality.

Return strict JSON ONLY:
{
  "words": [
    {
      "word": "string",
      "pos": "v. / n. / adj. / phr. v.",
      "level": "B1 | B2 | C1",
      "track": "TOEIC | IELTS",
      "register": "口語 | 正式 | 通用",
      "enDef": "short English definition",
      "zhDef": "簡潔繁中釋義",
      "collocation": "natural collocation",
      "synonyms": "simple ➔ intermediate ➔ advanced",
      "exampleEn": "natural sentence",
      "exampleZh": "自然繁中翻譯"
    }
  ]
}`;

    try {
      const data = await C().callGeminiJSON(prompt, { thinkingLevel: 'low', coachProfile: 'feedback', maxOutputTokens: 8192, signal: restockAbortCtrl.signal });
      const wasAborted = restockAbortCtrl?.signal?.aborted;
      restockAbortCtrl = null;
      isRestocking = false;
      if (wasAborted) { render(); return; }
      const rawArr = Array.isArray(data) ? data : (data.words || []);
      pendingRestockPreview = buildDedupPreview(rawArr, 'ai');
      restockError = null;
      C().showToast(`AI 生成 ${pendingRestockPreview.total} 字：可新增 ${pendingRestockPreview.addItems.length} 字，請確認寫入`);
    } catch (e) {
      const wasAborted = e?.aborted || restockAbortCtrl?.signal?.aborted;
      restockAbortCtrl = null;
      isRestocking = false;
      if (wasAborted) C().showToast('已取消 AI 補貨');
      else restockError = e;
    } finally {
      render();
    }
  }

  function importManualJson() {
    const ta = document.getElementById('manual-json-input');
    const raw = (ta?.value || '').trim();
    if (!raw) return C().showToast('請先貼上單字陣列或含 words 的 JSON');
    try {
      const parsed = JSON.parse(raw);
      const rawArr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.words) ? parsed.words : null);
      if (!rawArr) throw new Error('找不到 words 陣列');
      pendingRestockPreview = buildDedupPreview(rawArr, 'manual');
      render();
    } catch (e) {
      C().showToast('JSON 格式錯誤，請確認括號與引號');
    }
  }

  /* ---- ⚡ 5-Question Rapid Sprint Modal (Integrates Sentence Fixes + Review Words + TOEIC Part 5 Grammar!) ---- */
  function openSprint5Modal() {
    V().stopAll();
    const due = C().getDueCounts();
    const s = C().getState();
    const part5Bank = (window.DTData && window.DTData.TOEIC_PART5_BANK) || [];
    const part5Picks = C().pickRandom(part5Bank, Math.min(2, part5Bank.length)).map(p => ({ ...p, type: 'part5' }));

    // Priority: up to 2 sentence fixes -> due words -> unreviewed -> any, plus up to 2 TOEIC Part 5 grammar items
    const srsNeed = 5 - part5Picks.length;
    const fixes = C().pickRandom(due.dueFixes, Math.min(2, due.dueFixes.length));
    const dueWords = C().pickRandom(due.dueWords, Math.max(0, srsNeed - fixes.length));
    let srsPicked = [...fixes, ...dueWords];

    if (srsPicked.length < srsNeed) {
      const usedIds = new Set(srsPicked.map(x => x.id));
      const extra = C().pickRandom(s.words.filter(w => !usedIds.has(w.id)), srsNeed - srsPicked.length);
      srsPicked = [...srsPicked, ...extra];
    }

    sprintItems = [...srsPicked, ...part5Picks];
    sprintIdx = 0;
    sprintRevealed = false;
    sprintScore = 0;
    sprintFixPassed = false;
    sprintLastSpoken = '';
    sprintPart5Answer = '';

    const modal = document.getElementById('modal-sprint5');
    if (modal) modal.classList.remove('hidden');
    renderSprint5();
  }

  function closeSprint5Modal() {
    V().stopAll();
    V().stopMic();
    const modal = document.getElementById('modal-sprint5');
    if (modal) modal.classList.add('hidden');
    render();
    if (window.DTSpeaking) window.DTSpeaking.render();
  }

  function setSprintMask(m) {
    sprintMaskMode = m;
    const item = sprintItems[sprintIdx];
    if (m === 'mask-en' && item) V().speak(item.word, { rate: 0.94 });
    renderSprint5();
  }

  function revealSprint() {
    sprintRevealed = true;
    renderSprint5();
  }

  function pickSprintPart5(opt) {
    if (sprintPart5Answer) return;
    const item = sprintItems[sprintIdx];
    if (!item || item.type !== 'part5') return;
    sprintPart5Answer = opt;
    const ok = opt === item.answer;
    if (ok) sprintScore++;
    C().recordGrammarAttempt?.(item.grammarTag || '#詞性與語態', ok);
    C().touchStreakToday();
    renderSprint5();
  }

  function savePart5ToSRS() {
    const item = sprintItems[sprintIdx];
    if (!item || item.type !== 'part5') return;
    const nat = item.natural_sentence || item.question.replace('_______', item.answer);
    C().addSentenceFix({
      subtype: 'part5',
      grammarTag: item.grammarTag || '#詞性與語態',
      original: item.question,
      natural: nat,
      tip: item.tip_zh,
      track: 'TOEIC',
      level: 'B2',
      register: 'Part 5 文法'
    });
    window.DTChunkSRS?.addCard({
      type: 'error_fix',
      front_zh: item.tip_zh || 'Part 5 文法考點',
      wrong_en: item.question,
      answer_en: nat,
      source: 'vocab_part5'
    });
    C().showToast('📝 已加入間隔複習');
  }

  function sprintSpeakWordBonus() {
    const item = sprintItems[sprintIdx];
    if (!item) return;
    const btn = document.getElementById('btn-sprint-mic');
    V().startMic({
      onStart: () => { if (btn) btn.textContent = '🔴 聆聽中...'; },
      onResult: (transcript) => {
        sprintLastSpoken = transcript;
        if (item.type === 'sentence_fix') {
          const ratio = C().calcKeywordOverlap(transcript, item.natural);
          if (ratio >= 0.7) {
            sprintFixPassed = true;
            sprintRevealed = true;
            C().incrementSpoken(1);
            C().showToast(`✅ 修正重說過關 (${Math.round(ratio * 100)}%)！今日開口 +1`);
          } else {
            C().showToast(`辨識到「${transcript}」（吻合 ${Math.round(ratio * 100)}%），再試一次或偷看答案`);
          }
        } else {
          C().incrementSpoken(1);
          sprintRevealed = true;
          C().showToast(`🗣️ 唸出「${transcript}」！今日開口 +1`);
        }
        renderSprint5();
      },
      onEnd: () => { if (btn) btn.textContent = item.type === 'sentence_fix' ? '🎤 唸出自然修正版' : '🎤 唸出單字 (+1 開口)'; }
    });
  }

  function sprintCheckTypedFix() {
    const item = sprintItems[sprintIdx];
    const inp = document.getElementById('sprint-fix-input');
    const val = (inp?.value || '').trim();
    if (!item || !val) return;
    const ratio = C().calcKeywordOverlap(val, item.natural);
    if (ratio >= 0.7) {
      sprintFixPassed = true;
      sprintRevealed = true;
      sprintLastSpoken = val;
      C().incrementSpoken(1);
      C().showToast('✅ 修正句過關！今日開口 +1');
      renderSprint5();
    } else {
      C().showToast(`吻合度 ${Math.round(ratio * 100)}%，請照自然版本再打一次`);
    }
  }

  function answerSprint(knewIt) {
    const item = sprintItems[sprintIdx];
    if (item && item.type !== 'part5') {
      C().markItemStatus(item.id, knewIt ? 'learned' : 'review', { mode: sprintFixPassed ? 'output' : 'recognition' });
      if (knewIt) sprintScore++;
    }
    sprintIdx++;
    sprintRevealed = false;
    sprintFixPassed = false;
    sprintLastSpoken = '';
    sprintPart5Answer = '';
    if (sprintIdx >= sprintItems.length) {
      C().markDailyTaskDone('vocab');
    }
    renderSprint5();
  }

  function renderSprint5() {
    const body = document.getElementById('sprint5-body');
    if (!body) return;

    if (!sprintItems.length || sprintIdx >= sprintItems.length) {
      body.innerHTML = `
        <div class="text-center py-6 space-y-3">
          <div class="text-3xl">⚡</div>
          <h4 class="text-lg font-bold" style="color:var(--fg);">5 題碎片快測完成！</h4>
          <p class="text-sm font-serif-zh" style="color:var(--muted);">本輪答對／熟記 <strong style="color:var(--sage);">${sprintScore} / ${sprintItems.length}</strong> 題，複習排程與每日任務進度已更新。</p>
          <div class="flex justify-center gap-2 pt-2">
            <button onclick="DTVocab.openSprint5Modal()" class="btn-press px-4 py-2.5 rounded-xl text-xs font-semibold"
              style="background:var(--accent);color:var(--accent-fg);">再刷 5 題</button>
            <button onclick="DTVocab.closeSprint5Modal()" class="btn-press px-4 py-2.5 rounded-xl text-xs"
              style="background:var(--elevated);color:var(--fg);">完成關閉</button>
          </div>
        </div>
      `;
      return;
    }

    const item = sprintItems[sprintIdx];
    const progress = `${sprintIdx + 1} / ${sprintItems.length}`;

    if (item.type === 'part5') {
      const answered = !!sprintPart5Answer;
      const isCorrect = sprintPart5Answer === item.answer;
      body.innerHTML = `
        <div class="space-y-4">
          <div class="flex items-center justify-between text-xs">
            <span class="px-2.5 py-0.5 rounded-full font-semibold" style="background:var(--info-bg);color:var(--info);">⚡ TOEIC Part 5 秒殺文法 · ${C().escapeHtml(item.grammarTag)}</span>
            <span class="font-mono" style="color:var(--muted);">${progress}</span>
          </div>
          <div class="p-4 rounded-2xl font-en text-sm sm:text-base leading-relaxed font-medium" style="background:var(--elevated);color:var(--fg);">
            ${C().escapeHtml(item.question)}
          </div>
          <div class="grid grid-cols-2 gap-2">
            ${item.options.map(opt => {
              let style = 'background:var(--elevated);color:var(--fg);';
              if (answered) {
                if (opt === item.answer) style = 'background:var(--success-bg);color:var(--success);outline:1.5px solid var(--success);';
                else if (opt === sprintPart5Answer) style = 'background:var(--error-bg);color:var(--error);outline:1.5px solid var(--error);';
              }
              return `<button ${answered ? 'disabled' : ''} onclick="DTVocab.pickSprintPart5('${C().escapeAttr(opt)}')"
                class="btn-press py-2.5 px-3 rounded-xl font-en text-sm font-semibold text-center" style="${style}">${C().escapeHtml(opt)}</button>`;
            }).join('')}
          </div>
          ${answered ? `
            <div class="p-3.5 rounded-2xl space-y-2 text-xs" style="background:var(--elevated);">
              <div class="font-semibold" style="color:${isCorrect ? 'var(--success)' : 'var(--error)'};">${isCorrect ? '✅ 答對了！' : `❌ 正解是 ${C().escapeHtml(item.answer)}`}</div>
              <div style="color:var(--fg-soft);">${C().escapeHtml(item.tip_zh)}</div>
              <div class="flex items-center justify-between gap-2 pt-1">
                <button onclick="DTVocab.savePart5ToSRS()" class="btn-press px-3 py-1.5 rounded-lg font-semibold" style="background:var(--accent-soft);color:var(--accent);">+ 加入間隔複習</button>
                <button onclick="DTVocab.answerSprint(false)" class="btn-press px-4 py-1.5 rounded-lg font-semibold" style="background:var(--accent);color:var(--accent-fg);">下一題 →</button>
              </div>
            </div>
          ` : ''}
        </div>
      `;
      return;
    }

    const subtypeMeta = {
      speaking: { label: '🎯 口說錯句回流', bg: 'var(--accent-soft)', fg: 'var(--accent)' },
      listening: { label: '🎧 聽力盲點句', bg: 'var(--success-bg)', fg: 'var(--success)' },
      reading: { label: '📖 精讀長難句', bg: 'var(--info-bg)', fg: 'var(--info)' },
      teacher: { label: '✨ 語感亮點', bg: 'var(--warning-bg)', fg: 'var(--warning)' },
      part5: { label: '⚡ Part 5 文法考點', bg: 'var(--info-bg)', fg: 'var(--info)' }
    };

    if (item.type === 'sentence_fix') {
      const st = subtypeMeta[item.subtype] || subtypeMeta.speaking;
      body.innerHTML = `
        <div class="space-y-4">
          <div class="flex items-center justify-between text-xs">
            <span class="px-2.5 py-0.5 rounded-full font-semibold" style="background:${st.bg};color:${st.fg};">${st.label}</span>
            <span class="font-mono" style="color:var(--muted);">${progress}</span>
          </div>

          <div class="p-4 rounded-2xl space-y-2.5" style="background:var(--elevated);">
            <div class="text-xs font-serif-zh" style="color:var(--fg);">💡 提示：${C().escapeHtml(item.tip || item.zhDef)}</div>
            ${item.original ? `
              <div class="p-2.5 rounded-xl text-xs" style="background:var(--card);">
                <div class="text-[10px] mb-0.5" style="color:var(--coral);">${item.subtype === 'reading' ? '句型主幹：' : '你上次卡住的原句：'}</div>
                <div class="font-en ${item.subtype === 'reading' ? '' : 'line-through'}" style="color:var(--muted);">${C().escapeHtml(item.original)}</div>
              </div>
            ` : ''}
          </div>

          ${sprintRevealed || sprintFixPassed ? `
            <div class="p-4 rounded-2xl space-y-2" style="background:var(--success-bg);outline:1px solid var(--success);">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold" style="color:var(--sage);">🗣️ 原句／自然示範</span>
                <button onclick="DTVocab.speakSentenceFix('${C().escapeAttr(item.natural)}', 0.95, '${C().escapeAttr(item.id)}')" class="text-xs px-2 py-0.5 rounded-lg inline-flex items-center gap-1" style="background:var(--card);color:var(--fg);">${C().icon('volume', 'w-3 h-3')}<span>聽示範</span></button>
              </div>
              <p class="font-en text-sm font-semibold" style="color:var(--fg);">${C().escapeHtml(item.natural)}</p>
              ${item.formal ? `<p class="font-en text-xs pt-1" style="color:var(--muted);">✍️ 正式版：${C().escapeHtml(item.formal)}</p>` : ''}
            </div>
          ` : `
            <div class="text-center">
              <button onclick="DTVocab.revealSprint()" class="text-xs underline" style="color:var(--muted);">先偷看道地修正版本</button>
            </div>
          `}

          <button id="btn-sprint-mic" onclick="DTVocab.sprintSpeakWordBonus()" class="btn-press w-full py-3 rounded-xl text-xs font-bold"
            style="background:var(--accent);color:var(--accent-fg);">🎤 唸出自然修正版（達 70% 即過關）</button>

          <div class="flex gap-2">
            <input id="sprint-fix-input" type="text" placeholder="不方便開麥克風？直接輸入自然版本..." onkeydown="if(event.key==='Enter') DTVocab.sprintCheckTypedFix()"
              class="flex-1 rounded-xl px-3 py-2 text-xs font-en outline-none" style="background:var(--elevated);color:var(--fg);" />
            <button onclick="DTVocab.sprintCheckTypedFix()" class="btn-press px-3 py-2 rounded-xl text-xs font-semibold"
              style="background:var(--elevated);color:var(--accent);">驗證</button>
          </div>

          <div class="grid grid-cols-2 gap-2 pt-1">
            <button onclick="DTVocab.answerSprint(false)" class="btn-press py-2.5 rounded-xl text-xs font-semibold"
              style="background:var(--elevated);color:var(--coral);">明天再練</button>
            <button onclick="DTVocab.answerSprint(true)" class="btn-press py-2.5 rounded-xl text-xs font-semibold"
              style="background:var(--success-bg);color:var(--success);">已順口（1→3→7天）</button>
          </div>
        </div>
      `;
      return;
    }

    // Standard Vocabulary Sprint Card
    const hideEn = sprintMaskMode === 'mask-en' && !sprintRevealed;
    body.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center justify-between text-xs">
          <div class="flex gap-1">
            <button onclick="DTVocab.setSprintMask('mask-zh')" class="px-2.5 py-1 rounded-lg"
              style="background:${sprintMaskMode === 'mask-zh' ? 'var(--accent-soft)' : 'var(--elevated)'};color:${sprintMaskMode === 'mask-zh' ? 'var(--accent)' : 'var(--muted)'};">遮中文</button>
            <button onclick="DTVocab.setSprintMask('mask-en')" class="px-2.5 py-1 rounded-lg"
              style="background:${sprintMaskMode === 'mask-en' ? 'var(--accent-soft)' : 'var(--elevated)'};color:${sprintMaskMode === 'mask-en' ? 'var(--accent)' : 'var(--muted)'};">隱字聽音</button>
          </div>
          <span class="font-mono" style="color:var(--muted);">${progress}</span>
        </div>

        <div class="p-5 rounded-2xl text-center space-y-3" style="background:var(--elevated);">
          <div class="flex items-center justify-center gap-2">
            <span class="cefr-pill">${C().escapeHtml(item.level)}</span>
            <span class="text-[11px]" style="color:var(--muted);">${C().escapeHtml(item.track)} · ${C().escapeHtml(item.register)} · ${C().escapeHtml(item.pos)}</span>
          </div>

          ${hideEn ? `
            <button onclick="DTVoice.speak('${C().escapeAttr(item.word)}', {rate:0.92})" class="btn-press px-5 py-3 rounded-2xl text-sm font-semibold"
              style="background:var(--card);color:var(--accent);">${C().icon('volume', 'w-3.5 h-3.5')}<span>點擊聽發音辨義</span></button>
          ` : `
            <div class="flex items-center justify-center gap-2">
              <span class="font-en text-2xl font-bold" style="color:var(--fg);">${C().escapeHtml(item.word)}</span>
              <button onclick="DTVoice.speak('${C().escapeAttr(item.word)}', {rate:0.92})" class="p-1.5 rounded-lg inline-flex items-center" style="background:var(--card);color:var(--accent);" aria-label="播放發音">${C().icon('volume', 'w-3.5 h-3.5')}</button>
            </div>
          `}

          ${sprintRevealed ? `
            <div class="pt-3 border-t space-y-1.5 text-left" style="border-color:var(--card);">
              <div class="font-serif-zh text-base font-medium" style="color:var(--fg);">${C().escapeHtml(item.zhDef)}</div>
              <div class="text-xs font-en" style="color:var(--accent);">搭配：${C().escapeHtml(item.collocation)}</div>
              ${(item.context_sentence || item.exampleEn) ? `<div class="text-xs font-en leading-relaxed" style="color:var(--fg);">${item.context_sentence ? `<span class="text-[10px] px-1.5 py-0.5 rounded mr-1 font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">實戰原句</span>` : ''}${C().escapeHtml(item.context_sentence || item.exampleEn)}</div>` : ''}
              <div class="text-xs font-serif-zh" style="color:var(--muted);">${C().escapeHtml(item.exampleZh)}</div>
            </div>
          ` : `
            <button onclick="DTVocab.revealSprint()" class="btn-press w-full py-2.5 rounded-xl text-xs font-semibold"
              style="background:var(--card);color:var(--accent);">翻開中文與例句</button>
          `}
        </div>

        <button id="btn-sprint-mic" onclick="DTVocab.sprintSpeakWordBonus()" class="btn-press w-full py-2.5 rounded-xl text-xs font-medium"
          style="background:var(--elevated);color:var(--accent);">🎤 跟著唸一遍 (+1 今日開口)</button>

        <div class="grid grid-cols-2 gap-2">
          <button onclick="DTVocab.answerSprint(false)" class="btn-press py-2.5 rounded-xl text-xs font-semibold"
            style="background:var(--elevated);color:var(--coral);">不熟・需複習</button>
          <button onclick="DTVocab.answerSprint(true)" class="btn-press py-2.5 rounded-xl text-xs font-semibold"
            style="background:var(--success-bg);color:var(--success);">記住了 ✓</button>
        </div>
      </div>
    `;
  }

  /* ---- Quiz Modal (Multiple Choice + Cloze Spelling) ---- */
  function openQuizModal(mode = 'mc') {
    V().stopAll();
    quizMode = mode;
    const s = C().getState();
    const vocabOnly = s.words.filter(w => w.type !== 'sentence_fix');
    const reviewList = vocabOnly.filter(w => normStatus(w.status) === 'review');
    const unreviewedList = vocabOnly.filter(w => normStatus(w.status) === 'unreviewed');
    const priority = [...reviewList, ...unreviewedList];
    const pool = priority.length >= 5 ? priority : vocabOnly;
    quizItems = C().pickRandom(pool, Math.min(8, pool.length));
    quizIdx = 0;
    quizScore = 0;
    quizAnswered = false;
    quizFeedback = '';
    const modal = document.getElementById('modal-quiz');
    if (modal) modal.classList.remove('hidden');
    renderQuiz();
  }

  function closeQuizModal() {
    V().stopAll();
    const modal = document.getElementById('modal-quiz');
    if (modal) modal.classList.add('hidden');
    render();
    if (window.DTSpeaking) window.DTSpeaking.render();
  }

  function setQuizMode(m) {
    openQuizModal(m);
  }

  function pickQuizOption(optZh) {
    if (quizAnswered) return;
    const item = quizItems[quizIdx];
    const ok = optZh === item.zhDef;
    quizAnswered = true;
    if (ok) {
      quizScore++;
      C().markItemStatus(item.id, 'learned', { mode: 'recognition' });
      quizFeedback = `✅ 正確！${item.word} = ${item.zhDef}（認讀最高升至 Box 2）`;
    } else {
      C().markItemStatus(item.id, 'review', { mode: 'recognition' });
      quizFeedback = `❌ 正解是「${item.zhDef}」（已標記需複習）`;
    }
    V().speak(item.word, { rate: 0.94 });
    renderQuiz();
  }

  function submitQuizSpell() {
    if (quizAnswered) return;
    const item = quizItems[quizIdx];
    const inp = document.getElementById('quiz-spell-inp');
    const val = (inp?.value || '').trim();
    if (!val) return;
    const ok = C().normalizeKey(val) === C().normalizeKey(item.word);
    quizAnswered = true;
    if (ok) {
      quizScore++;
      C().markItemStatus(item.id, 'learned', { mode: 'output' });
      quizFeedback = `✅ 拼寫完全正確！（主動產出已記錄）`;
    } else {
      C().markItemStatus(item.id, 'review', { mode: 'output' });
      quizFeedback = `❌ 正確拼法是「${item.word}」（已標記需複習）`;
    }
    V().speak(item.word, { rate: 0.94 });
    renderQuiz();
  }

  function nextQuizQ() {
    quizIdx++;
    quizAnswered = false;
    quizFeedback = '';
    if (quizItems.length && quizIdx >= quizItems.length) {
      C().markDailyTaskDone('quiz');
    }
    renderQuiz();
  }

  function renderQuiz() {
    const body = document.getElementById('quiz-body');
    if (!body) return;
    const s = C().getState();
    const allVocab = s.words.filter(w => w.type !== 'sentence_fix');

    if (!quizItems.length || quizIdx >= quizItems.length) {
      body.innerHTML = `
        <div class="text-center py-6 space-y-3">
          <div class="text-3xl">🎯</div>
          <h4 class="text-lg font-bold" style="color:var(--fg);">測驗完成！</h4>
          <p class="text-sm font-serif-zh" style="color:var(--muted);">得分 <strong style="color:var(--sage);">${quizScore} / ${quizItems.length}</strong></p>
          <div class="flex justify-center gap-2 pt-2">
            <button onclick="DTVocab.openQuizModal('${quizMode}')" class="btn-press px-4 py-2.5 rounded-xl text-xs font-semibold"
              style="background:var(--accent);color:var(--accent-fg);">再測一輪</button>
            <button onclick="DTVocab.closeQuizModal()" class="btn-press px-4 py-2.5 rounded-xl text-xs"
              style="background:var(--elevated);color:var(--fg);">關閉</button>
          </div>
        </div>
      `;
      return;
    }

    const item = quizItems[quizIdx];
    const cloze = (item.exampleEn || '').replace(new RegExp(C().escapeRegex(item.word), 'ig'), '______');
    let optionsHtml = '';
    if (quizMode === 'mc') {
      const distractors = C().pickRandom(allVocab.filter(w => w.id !== item.id && w.zhDef !== item.zhDef), 3).map(w => w.zhDef);
      const opts = C().pickRandom([item.zhDef, ...distractors], 4);
      optionsHtml = `
        <div class="space-y-2">
          ${opts.map(o => `
            <button ${quizAnswered ? 'disabled' : ''} onclick="DTVocab.pickQuizOption('${C().escapeAttr(o)}')"
              class="btn-press w-full text-left px-4 py-3 rounded-xl text-sm font-serif-zh"
              style="background:var(--elevated);color:var(--fg);">${C().escapeHtml(o)}</button>
          `).join('')}
        </div>
      `;
    }

    body.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center justify-between text-xs">
          <div class="flex gap-1">
            <button onclick="DTVocab.setQuizMode('mc')" class="px-2.5 py-1 rounded-lg font-semibold"
              style="background:${quizMode === 'mc' ? 'var(--accent)' : 'var(--elevated)'};color:${quizMode === 'mc' ? 'var(--accent-fg)' : 'var(--muted)'};">選義測驗</button>
            <button onclick="DTVocab.setQuizMode('spell')" class="px-2.5 py-1 rounded-lg font-semibold"
              style="background:${quizMode === 'spell' ? 'var(--accent)' : 'var(--elevated)'};color:${quizMode === 'spell' ? 'var(--accent-fg)' : 'var(--muted)'};">克漏字拼寫</button>
          </div>
          <span class="font-mono" style="color:var(--muted);">${quizIdx + 1} / ${quizItems.length}</span>
        </div>

        <div class="p-4 rounded-2xl space-y-2" style="background:var(--elevated);">
          <div class="flex items-center justify-between">
            <span class="cefr-pill">${C().escapeHtml(item.level)} · ${C().escapeHtml(item.track)}</span>
            <button onclick="DTVoice.speak('${C().escapeAttr(item.word)}', {rate:0.92})" class="text-xs px-2 py-0.5 rounded-lg inline-flex items-center gap-1" style="background:var(--card);color:var(--accent);">${C().icon('volume', 'w-3 h-3')}<span>聽發音</span></button>
          </div>
          ${quizMode === 'mc' ? `
            <div class="font-en text-2xl font-bold pt-1" style="color:var(--fg);">${C().escapeHtml(item.word)}</div>
            <div class="text-xs font-en" style="color:var(--muted);">${C().escapeHtml(item.collocation)}</div>
          ` : `
            <div class="font-serif-zh text-sm font-semibold" style="color:var(--accent);">${C().escapeHtml(item.zhDef)}（提示：${C().escapeHtml(item.word[0])}...）</div>
            <div class="font-en text-sm leading-relaxed" style="color:var(--fg);">${C().escapeHtml(cloze || item.enDef)}</div>
          `}
        </div>

        ${quizMode === 'mc' ? optionsHtml : `
          <div class="flex gap-2">
            <input id="quiz-spell-inp" type="text" ${quizAnswered ? 'disabled' : ''} placeholder="輸入英文單字或片語..." onkeydown="if(event.key==='Enter') DTVocab.submitQuizSpell()"
              class="flex-1 rounded-xl px-3.5 py-2.5 text-sm font-en outline-none" style="background:var(--elevated);color:var(--fg);" />
            <button ${quizAnswered ? 'disabled' : ''} onclick="DTVocab.submitQuizSpell()" class="btn-press px-4 py-2.5 rounded-xl text-xs font-semibold"
              style="background:var(--accent);color:var(--accent-fg);">檢查</button>
          </div>
        `}

        ${quizAnswered ? `
          <div class="p-3 rounded-xl flex items-center justify-between gap-2 text-xs" style="background:var(--elevated);">
            <span style="color:var(--fg);">${C().escapeHtml(quizFeedback)}</span>
            <button onclick="DTVocab.nextQuizQ()" class="btn-press px-3.5 py-1.5 rounded-lg font-semibold shrink-0"
              style="background:var(--accent);color:var(--accent-fg);">下一題 →</button>
          </div>
        ` : ''}
      </div>
    `;
  }

  /* ---- Main Tab Render (#view-vocab) ---- */
  function renderCard(item) {
    const s = C().getState();
    const mask = perCardMask[item.id] || s.globalMask || 'browse';
    const isFix = item.type === 'sentence_fix';
    const detailsOpen = expandedDetails.has(item.id);
    const stNorm = normStatus(item.status);
    const statusBadge = stNorm === 'mastered'
      ? { txt: '已學會', col: 'var(--sage)' }
      : stNorm === 'review'
        ? { txt: '需複習', col: 'var(--coral)' }
        : { txt: '未練習', col: 'var(--muted)' };

    if (isFix) {
      const subtypeLabels = {
        speaking: { txt: '🎯 口說錯句', border: 'var(--accent)' },
        listening: { txt: '🎧 聽力盲點', border: 'var(--sage)' },
        reading: { txt: '📖 精讀難句', border: 'var(--info)' },
        teacher: { txt: '✨ 語感亮點', border: 'var(--warning)' },
        part5: { txt: '⚡ Part 5 文法', border: 'var(--info)' }
      };
      const st = subtypeLabels[item.subtype] || subtypeLabels.speaking;
      const gTag = item.grammarTag || C().inferGrammarTag(item.tip, item.original, item.natural);
      return `
        <article class="v5-card p-4 sm:p-5 space-y-3" style="border-left:3px solid ${st.border};">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-1.5">
              <span style="color:var(--muted);">${st.txt} · ${C().escapeHtml(item.track || 'IELTS')} · ${C().escapeHtml(item.level || 'B2')}</span>
              ${gTag ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--elevated);color:var(--accent);">${C().escapeHtml(gTag)}</span>` : ''}
            </div>
            <span class="text-[11px]" style="color:${statusBadge.col};">${statusBadge.txt}</span>
          </div>

          ${item.original ? `<div class="font-en text-xs ${item.subtype === 'reading' ? '' : 'line-through'}" style="color:var(--muted);">${item.subtype === 'reading' ? '' : '原句：'}${C().escapeHtml(item.original)}</div>` : ''}

          <div class="flex items-start justify-between gap-2">
            <div class="font-en text-base font-bold leading-snug" style="color:var(--fg);">${C().escapeHtml(item.natural)}</div>
            <button onclick="DTVocab.speakSentenceFix('${C().escapeAttr(item.natural)}', 0.94, '${C().escapeAttr(item.id)}')" class="btn-press p-2 rounded-xl text-sm shrink-0"
              style="background:var(--elevated);color:var(--accent);" aria-label="播放發音">${C().icon('volume', 'w-4 h-4')}</button>
          </div>

          ${item.formal ? `<div class="font-en text-xs" style="color:var(--muted);">正式寫作版：${C().escapeHtml(item.formal)}</div>` : ''}
          ${item.tip ? `<div class="font-zh text-xs" style="color:var(--muted);">${C().escapeHtml(item.tip)}</div>` : ''}
        </article>
      `;
    }

    const hideZh = mask === 'mask-zh';
    const hideEn = mask === 'mask-en';
    const menuOpen = openMenuCardId === item.id;

    return `
      <article class="v5-card p-4 sm:p-5 space-y-3 relative">
        <!-- Row 1: Unified neutral meta line + status + overflow menu -->
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs truncate" style="color:var(--muted);">
            ${C().escapeHtml(item.track)} · ${C().escapeHtml(item.level)} · ${C().escapeHtml(item.pos)}${item.register && item.register !== '通用' ? ' · ' + C().escapeHtml(item.register) : ''}
          </span>
          <div class="flex items-center gap-1.5 shrink-0">
            ${(item.isLeech || (item.lapses || 0) >= 3) ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--warning-bg);color:var(--warning);">🐢 頑固字×${item.lapses || 3}</span>` : ''}
            <button type="button" onclick="DTVocab.markStatus('${item.id}', 'review')"
              class="btn-press h-7 px-2 rounded-full text-[11px] font-medium border transition-colors whitespace-nowrap"
              style="${stNorm === 'review'
                ? 'background:var(--error-bg, rgba(244,63,94,0.14));border-color:var(--coral);color:var(--coral);'
                : 'background:transparent;border-color:var(--border);color:var(--muted);'}">
              ↻ 需複習
            </button>
            <button type="button" onclick="DTVocab.markStatus('${item.id}', 'mastered')"
              class="btn-press h-7 px-2 rounded-full text-[11px] font-medium border transition-colors whitespace-nowrap"
              style="${stNorm === 'mastered'
                ? 'background:var(--success-bg, rgba(52,211,153,0.14));border-color:var(--sage);color:var(--sage);'
                : 'background:transparent;border-color:var(--border);color:var(--muted);'}">
              ✓ 已學會
            </button>
          </div>
        </div>

        <!-- Row 2: Headword + speaker -->
        <div class="flex items-center justify-between gap-2">
          ${hideEn ? `
            <div class="flex items-center gap-2">
              <button onclick="DTVoice.speak('${C().escapeAttr(item.word)}', {rate:0.92})" class="btn-press px-3 py-1.5 rounded-xl text-xs font-semibold"
                style="background:var(--accent-soft);color:var(--accent);">${C().icon('volume', 'w-3.5 h-3.5')}<span>聽音辨字</span></button>
              <button onclick="DTVocab.cycleCardMask('${item.id}', 'mask-en')" class="text-xs underline" style="color:var(--muted);">看拼字</button>
            </div>
          ` : `
            <h3 class="font-en text-[22px] font-bold tracking-tight leading-snug" style="color:var(--fg);">${C().escapeHtml(item.word)}</h3>
            <button onclick="DTVoice.speak('${C().escapeAttr(item.word)}', {rate:0.92})" class="btn-press p-2 rounded-xl text-xs shrink-0"
              style="background:var(--elevated);color:var(--accent);" aria-label="發音">${C().icon('volume', 'w-4 h-4')}</button>
          `}
        </div>

        <!-- Row 3: Definition & example (or tap-to-reveal in self-test mode) -->
        ${hideZh ? `
          <button onclick="DTVocab.cycleCardMask('${item.id}', 'mask-zh')" class="w-full py-2.5 rounded-xl text-xs border"
            style="background:var(--elevated);border-color:var(--border);color:var(--muted);">已遮住中文與例句 · 點擊揭曉</button>
        ` : `
          <div class="space-y-2">
            <div class="font-zh text-[15px] font-medium leading-snug" style="color:var(--fg-soft);">${C().escapeHtml(item.zhDef)}</div>
            ${item.collocation ? `<div class="text-xs font-en" style="color:var(--muted);">搭配：<span style="color:var(--fg-soft);">${C().escapeHtml(item.collocation)}</span></div>` : ''}
              ${(() => {
                const exSent = item.context_sentence || item.exampleEn || '';
                const hasCtx = Boolean(item.context_sentence);
                const srcMap = { reading: '精讀', listening: '精聽', drama: '短劇', speaking: '口說' };
                const srcBadge = srcMap[item.sourceModule] || srcMap[item.source] || '';
                return exSent ? `
                  <div class="pt-2 border-t space-y-1" style="border-color:var(--border);">
                    <div class="flex items-start justify-between gap-2">
                      <p class="font-en text-[13.5px] leading-relaxed" style="color:var(--fg-soft);">
                        ${hasCtx ? `<span class="text-[10px] px-1.5 py-0.5 rounded mr-1 font-semibold align-middle" style="background:var(--accent-soft);color:var(--accent-hover);">實戰原句${srcBadge ? ' · ' + srcBadge : ''}</span>` : (srcBadge ? `<span class="text-[10px] px-1.5 py-0.5 rounded mr-1 font-semibold align-middle" style="background:var(--elevated);color:var(--muted);">${srcBadge}</span>` : '')}${C().escapeHtml(exSent)}
                      </p>
                      <button onclick="DTVoice.speak('${C().escapeAttr(exSent)}', {rate:0.95})" class="text-xs shrink-0 opacity-75 hover:opacity-100 inline-flex items-center" style="color:var(--muted);" aria-label="播放例句">${C().icon('volume', 'w-3.5 h-3.5')}</button>
                    </div>
                    ${item.exampleZh ? `<p class="font-zh text-xs" style="color:var(--muted);">${C().escapeHtml(item.exampleZh)}</p>` : ''}
                  </div>
                ` : '';
              })()}
          </div>
        `}

        <!-- Optional Details Toggle -->
        <div class="flex items-center justify-between text-[11px]">
          <button onclick="DTVocab.toggleDetails('${item.id}')" style="color:var(--muted);">
            ${detailsOpen ? '▴ 收合英解與同義替換' : '▾ 英解・同義替換'}
          </button>
        </div>

        ${detailsOpen ? `
          <div class="p-3 rounded-xl space-y-2 text-xs" style="background:var(--elevated);color:var(--muted);">
            <div><strong style="color:var(--fg);">EN:</strong> <span class="font-en">${C().escapeHtml(item.enDef)}</span></div>
            ${item.upgrade_from ? `<div><strong style="color:var(--accent-hover);">✨ 平庸講法升級：</strong> <span class="font-en line-through opacity-75">${C().escapeHtml(item.upgrade_from)}</span> → <strong class="font-en" style="color:var(--fg);">${C().escapeHtml(item.word)}</strong></div>` : ''}
            ${item.synonyms ? `<div><strong style="color:var(--fg);">同義替換:</strong> ${C().escapeHtml(Array.isArray(item.synonyms) ? item.synonyms.join(', ') : item.synonyms)}</div>` : ''}
            ${Array.isArray(item.confusables) && item.confusables.length ? `
              <div class="pt-1.5 border-t border-white/[0.06] space-y-1.5">
                <div class="font-semibold" style="color:var(--warning);">⚖️ 易混詞辨析</div>
                ${item.confusables.map(cf => `
                  <div class="p-2 rounded-lg space-y-0.5" style="background:var(--card);">
                    <div><strong class="font-en" style="color:var(--fg);">${C().escapeHtml(cf.word)}</strong> — <span class="font-zh">${C().escapeHtml(cf.diff_zh)}</span></div>
                    ${cf.wrong_en ? `<div class="font-en text-[11px]" style="color:var(--danger);">✗ ${C().escapeHtml(cf.wrong_en)}</div>` : ''}
                    ${cf.right_en ? `<div class="font-en text-[11px]" style="color:var(--ok);">✓ ${C().escapeHtml(cf.right_en)}</div>` : ''}
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}
      </article>
    `;
  }

  function renderSwipeDeck(items) {
    const s = C().getState();
    const deckItems = Array.isArray(swipeRoundIds) && swipeRoundIds.length
      ? swipeRoundIds.map(id => (s.words || []).find(w => w.id === id)).filter(Boolean)
      : items;
    if (!deckItems.length) {
      return `<div class="v5-card p-8 text-center text-sm font-zh" style="color:var(--muted);">這個篩選條件下沒有單字囉！</div>`;
    }
    const item = deckItems[swipeIdx % deckItems.length];
    const isFix = item.type === 'sentence_fix';
    const exSent = item.context_sentence || item.exampleEn || '';
    return `
      <div class="v5-card p-6 space-y-5 text-center">
        <div class="flex items-center justify-between text-xs" style="color:var(--muted);">
          <span>${C().escapeHtml(item.track || 'IELTS')} · ${C().escapeHtml(item.level || 'B2')} ${item.pos ? '· ' + C().escapeHtml(item.pos) : ''}</span>
          <span class="tabular-nums">${(swipeIdx % deckItems.length) + 1} / ${deckItems.length}</span>
        </div>

        <div class="py-6 space-y-3">
          ${isFix ? `<div class="text-xs font-semibold" style="color:var(--accent);">口說錯句回流</div>` : ''}
          <div class="font-en text-2xl sm:text-3xl font-bold leading-snug" style="color:var(--fg);">
            ${C().escapeHtml(isFix ? item.natural : item.word)}
          </div>
          <button onclick="${isFix ? `DTVocab.speakSentenceFix('${C().escapeAttr(item.natural)}', 0.94)` : `DTVoice.speak('${C().escapeAttr(item.word)}', {rate:0.93})`}"
            class="btn-press px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5" style="background:var(--elevated);color:var(--accent);">${C().icon('volume', 'w-3.5 h-3.5')}<span>播放發音</span></button>

          ${swipeRevealed ? `
            <div class="pt-4 space-y-2 text-left border-t" style="border-color:var(--border);">
              <div class="font-zh text-base font-medium" style="color:var(--fg);">${C().escapeHtml(item.zhDef || item.tip)}</div>
              ${item.collocation ? `<div class="text-xs font-en" style="color:var(--muted);">搭配：<span style="color:var(--fg-soft);">${C().escapeHtml(item.collocation)}</span></div>` : ''}
              ${exSent ? `<p class="font-en text-sm leading-relaxed" style="color:var(--fg-soft);">${item.context_sentence ? `<span class="text-[10px] px-1.5 py-0.5 rounded mr-1 font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">實戰原句</span>` : ''}${C().escapeHtml(exSent)}</p>` : ''}
              ${item.exampleZh ? `<p class="font-zh text-xs" style="color:var(--muted);">${C().escapeHtml(item.exampleZh)}</p>` : ''}
            </div>
          ` : `
            <div class="pt-2">
              <button onclick="DTVocab.toggleSwipeReveal()" class="btn-press px-5 py-2.5 rounded-2xl text-xs font-semibold"
                style="background:var(--elevated);color:var(--fg);">點擊翻面看中文與例句</button>
            </div>
          `}
        </div>

        <div class="space-y-2">
          <div class="grid grid-cols-3 gap-2">
            <button onclick="DTVocab.swipeAction('${item.id}', 'review')" class="btn-press py-3 rounded-2xl text-xs font-semibold"
              style="background:var(--error-bg);color:var(--error);">← 需複習</button>
            <button onclick="DTVocab.nextSwipe()" class="btn-press py-3 rounded-2xl text-xs"
              style="background:var(--elevated);color:var(--muted);">略過</button>
            <button onclick="DTVocab.swipeAction('${item.id}', 'mastered')" class="btn-press py-3 rounded-2xl text-xs font-semibold"
              style="background:var(--success-bg);color:var(--success);">已學會 →</button>
          </div>
        </div>
        <div class="hidden sm:flex items-center justify-center gap-3 pt-2 border-t text-[11px]" style="border-color:var(--border);color:var(--muted);">
          <span><kbd class="px-1.5 py-0.5 rounded border font-mono text-[10px]" style="border-color:var(--border-strong);">←</kbd> 需複習</span>
          <span><kbd class="px-1.5 py-0.5 rounded border font-mono text-[10px]" style="border-color:var(--border-strong);">Space</kbd> 翻面／發音</span>
          <span><kbd class="px-1.5 py-0.5 rounded border font-mono text-[10px]" style="border-color:var(--border-strong);">→</kbd> 已學會</span>
          <span><kbd class="px-1.5 py-0.5 rounded border font-mono text-[10px]" style="border-color:var(--border-strong);">↓</kbd> 略過</span>
        </div>
      </div>
    `;
  }

  function render() {
    const root = document.getElementById('view-vocab');
    if (!root) return;
    const s = C().getState();
    const due = getSourceCounts();
    const items = getFilteredItems();

    const masteredCount = s.words.filter(w => normStatus(w.status) === 'mastered').length;
    const totalVocab = Math.min(8000, s.baseVocab + masteredCount);
    const pct8k = Math.min(100, Math.round((totalVocab / 8000) * 100));
    const sourceScoped = s.words.filter(item => {
      if (sourceTab === 'real') return isRealSourceItem(item);
      if (sourceTab === 'daily') return isPureDailyItem(item);
      return true;
    });
    const scopedWordsOnly = sourceScoped.filter(w => w.type !== 'sentence_fix');
    const fixTotal = sourceScoped.filter(w => w.type === 'sentence_fix').length;
    const reviewTotal = scopedWordsOnly.filter(w => normStatus(w.status) === 'review').length;
    const unreviewedTotal = scopedWordsOnly.filter(w => normStatus(w.status) === 'unreviewed').length;
    const scopedMasteredTotal = scopedWordsOnly.filter(w => normStatus(w.status) === 'mastered').length;
    const isSwipe = s.vocabView === 'swipe';

    const filterChips = sourceTab === 'all'
      ? [
          { id: 'all', label: '全部', count: scopedWordsOnly.length },
          { id: 'active', label: '待學習', count: reviewTotal + unreviewedTotal },
          { id: 'review', label: '需複習', count: reviewTotal },
          { id: 'mastered', label: '已學會', count: scopedMasteredTotal },
          ...(fixTotal > 0 || vocabFilter === 'sentence_fix' ? [{ id: 'sentence_fix', label: '口說錯句', count: fixTotal }] : [])
        ]
      : [
          { id: 'active', label: '待學習', count: reviewTotal + unreviewedTotal },
          { id: 'review', label: '需複習', count: reviewTotal },
          { id: 'mastered', label: '已學會', count: scopedMasteredTotal }
        ];

    const wordOnlyList = (s.words || []).filter(w => w.type !== 'sentence_fix');
    const wordOnlyCount = wordOnlyList.length;
    const masteredWordCount = wordOnlyList.filter(w => normStatus(w.status) === 'mastered').length;
    const allNormKeys = Array.from(new Set(wordOnlyList.map(w => w.normKey || C().normalizeKey(w.word)).filter(Boolean))).sort();
    const sentenceFixesAll = (s.words || []).filter(w => w.type === 'sentence_fix');
    const idiomList = C().getIdiomVault ? C().getIdiomVault() : [];
    const grammarList = C().getGrammarVault ? C().getGrammarVault() : [];
    const grammarTotalCount = grammarList.length + sentenceFixesAll.length;

    const chunkDueInfo = window.DTChunkSRS?.getDueQueue ? window.DTChunkSRS.getDueQueue() : { queue: [] };
    const chunkDueCount = chunkDueInfo.queue.length;
    const vaultTabsHtml = `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-2xl border border-white/[0.06]" style="background:var(--elevated);">
        ${[
          { id: 'srs', label: `🧠 間隔複習 (${chunkDueCount})` },
          { id: 'words', label: `單字片語 (${wordOnlyCount})` },
          { id: 'idiom', label: `口語語塊 (${idiomList.length})` },
          { id: 'grammar', label: `文法句型 (${grammarTotalCount})` }
        ].map(tb => `
          <button onclick="DTVocab.setVaultTab('${tb.id}')" class="btn-press py-2.5 px-1.5 rounded-xl text-[11.5px] sm:text-[13px] font-semibold transition-colors whitespace-nowrap truncate"
            style="${vaultTab === tb.id ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 4px rgba(0,0,0,0.28);' : 'color:var(--muted);'}">
            ${tb.label}
          </button>
        `).join('')}
      </div>
    `;

    if (vaultTab === 'srs') {
      root.innerHTML = `
        <div class="space-y-4">
          ${vaultTabsHtml}
          ${window.DTChunkSRS?.renderTab ? window.DTChunkSRS.renderTab() : ''}
          ${renderTripletCard()}
        </div>
      `;
      return;
    }

    if (vaultTab === 'idiom') {
      const iTags = C().IDIOM_VAULT_TAGS || [];
      const qLow = searchQuery.trim().toLowerCase();
      const filtered = idiomList.filter(it => {
        if (idiomTagFilter !== 'ALL' && it.tag !== idiomTagFilter) return false;
        if (qLow && !`${it.word} ${it.zh_def} ${it.register_contrast} ${it.collocation_chunk}`.toLowerCase().includes(qLow)) return false;
        return true;
      });
      root.innerHTML = `
        <div class="space-y-3.5">
          ${vaultTabsHtml}
          <section class="v5-card p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-bold" style="color:var(--accent-hover);">💬 口語語塊（${filtered.length} 筆）</span>
              <input type="text" value="${C().escapeAttr(searchQuery)}" oninput="DTVocab.setSearch(this.value)" placeholder="搜尋片語、平替或中文..." class="dt-field h-8 px-3 text-xs outline-none w-48" />
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button onclick="DTVocab.setIdiomTagFilter('ALL')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-medium"
                style="${idiomTagFilter === 'ALL' ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--elevated);color:var(--muted);'}">全部</button>
              ${iTags.map(t => `
                <button onclick="DTVocab.setIdiomTagFilter('${C().escapeAttr(t)}')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-medium"
                  style="${idiomTagFilter === t ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--elevated);color:var(--muted);'}">${C().escapeHtml(t)}</button>
              `).join('')}
            </div>
          </section>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
            ${filtered.length ? filtered.map(it => {
              const exs = Array.isArray(it.portable_examples) ? it.portable_examples : [];
              const exHtml = `
                ${it.anti_literal_tip_zh ? `<div class="font-zh text-[11px]" style="color:var(--warning);">🛡️ ${C().escapeHtml(it.anti_literal_tip_zh)}</div>` : ''}
                ${exs.length ? `
                  <div class="space-y-1 pt-1 border-t border-white/[0.06]">
                    ${exs.map(ex => `
                      <div class="flex items-start justify-between gap-2 text-[11px]">
                        <span class="font-en" style="color:var(--fg-soft);">[${C().escapeHtml(ex.scene || '口語')}] ${C().escapeHtml(ex.en || '')}</span>
                        ${ex.en ? `
                          <div class="flex items-center gap-1 shrink-0">
                            <button type="button" onclick="DTVoice.speak('${C().escapeAttr(ex.en)}')" class="px-1.5 py-0.5 rounded" style="color:var(--accent);" aria-label="朗讀">${C().icon('volume', 'w-3 h-3')}</button>
                            <button type="button" onclick="DTCore.shadowCheckSentence(this, '${C().escapeAttr(ex.en)}')" class="px-1.5 py-0.5 rounded font-semibold" style="background:var(--elevated);color:var(--fg-soft);">🎙️ 跟讀</button>
                          </div>
                        ` : ''}
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
                <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06] text-[11px]">
                  <span style="color:var(--muted);">${it.status === 'mastered' ? '✓ 已熟練' : '🔄 待複習'}</span>
                  <div class="flex items-center gap-1.5">
                    <button onclick="DTVocab.reviewVaultItem('idiom','${C().escapeAttr(it.id)}',false)" class="px-2 py-0.5 rounded-lg" style="background:var(--elevated);color:var(--warning);">再複習</button>
                    <button onclick="DTVocab.reviewVaultItem('idiom','${C().escapeAttr(it.id)}',true)" class="px-2 py-0.5 rounded-lg font-semibold" style="background:var(--success-bg);color:var(--success);">✓ 熟練</button>
                    <button onclick="DTVocab.deleteVaultItem('idiom','${C().escapeAttr(it.id)}')" class="px-1.5 py-0.5 rounded-lg" style="color:var(--muted);">✕</button>
                  </div>
                </div>
              `;
              return `<div class="v5-card p-3.5">${C().renderVocabCard ? C().renderVocabCard(it, { compact: false, headerRightHtml: `<span class="px-2 py-0.5 rounded-full text-[10.5px]" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(it.tag || '')}</span>`, extraHtml: exHtml }) : C().escapeHtml(it.word)}</div>`;
            }).join('') : `
              <div class="v5-card p-8 text-center text-sm lg:col-span-2 space-y-3" style="color:var(--muted);">
                <div>尚未收藏口語語塊。在精讀搭配詞、精聽詞彙卡或微短劇點選「+ 收藏至口語語塊」即可累積！</div>
                <div class="flex flex-wrap items-center justify-center gap-2">
                  <button type="button" onclick="DTApp.switchTab('listening')" class="btn-press px-3.5 py-2 rounded-xl text-xs font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">🎧 前往精聽打撈語塊</button>
                  <button type="button" onclick="DTApp.switchTab('reading')" class="btn-press px-3.5 py-2 rounded-xl text-xs font-semibold" style="background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);">📖 前往精讀打撈語塊</button>
                </div>
              </div>
            `}
          </div>
        </div>
      `;
      return;
    }

    if (vaultTab === 'grammar') {
      const gTags = C().GRAMMAR_VAULT_TAGS || [];
      const qLow = searchQuery.trim().toLowerCase();
      const filtered = grammarList.filter(it => {
        if (grammarVaultTagFilter !== 'ALL' && it.tag !== grammarVaultTagFilter) return false;
        if (grammarExamFilter !== 'ALL') {
          const node = it.grammar_node_id ? C().getGrammarNode?.(it.grammar_node_id) : null;
          if (grammarExamFilter === 'TOEIC') {
            if (!(node ? node.isToeic : (it.source || '').includes('多益') || ['#轉折與對比', '#強調與平行結構', '#因果與條件假設'].includes(it.tag))) return false;
          } else if (grammarExamFilter === 'IELTS') {
            if (!(node ? node.isIelts : (it.source || '').includes('雅思') || ['#分詞與名詞化精簡', '#語氣與情態分寸', '#時態與完成式時間軸'].includes(it.tag))) return false;
          }
        }
        if (qLow && !`${it.formula} ${it.original_sentence} ${it.why_used_zh} ${it.anti_literal_tip_zh} ${it.grammar_node_id || ''}`.toLowerCase().includes(qLow)) return false;
        return true;
      });
      const filteredFixes = sentenceFixesAll.filter(w => {
        if (grammarVaultTagFilter !== 'ALL') {
          const gTag = w.grammarTag || C().inferGrammarTag?.(w.tip, w.original, w.natural);
          if (gTag !== grammarVaultTagFilter) return false;
        }
        if (grammarExamFilter !== 'ALL' && w.track && w.track !== grammarExamFilter) return false;
        if (qLow && !`${w.original || ''} ${w.natural || ''} ${w.tip || ''} ${w.grammarTag || ''}`.toLowerCase().includes(qLow)) return false;
        return true;
      });
      const totalShownGrammar = filtered.length + filteredFixes.length;
      root.innerHTML = `
        <div class="space-y-3.5">
          ${vaultTabsHtml}
          <section class="v5-card p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-3">
                <span class="text-xs font-bold" style="color:var(--accent-hover);">🧩 文法句型（${totalShownGrammar} 筆）</span>
                <button type="button" onclick="window.DTGrammar?.open('map')" class="btn-press text-[11px] font-semibold hover:underline" style="color:var(--muted);">🗺️ 查看 ${(C().GRAMMAR_MASTER_NODES || []).length || 27} 節點文法地圖 →</button>
              </div>
              <input type="text" value="${C().escapeAttr(searchQuery)}" oninput="DTVocab.setSearch(this.value)" placeholder="搜尋公式、原句或錯句..." class="dt-field h-8 px-3 text-xs outline-none w-48" />
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button onclick="DTVocab.setGrammarVaultTagFilter('ALL')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-medium"
                style="${grammarVaultTagFilter === 'ALL' ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--elevated);color:var(--muted);'}">全部</button>
              ${gTags.map(t => `
                <button onclick="DTVocab.setGrammarVaultTagFilter('${C().escapeAttr(t)}')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-medium"
                  style="${grammarVaultTagFilter === t ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--elevated);color:var(--muted);'}">${C().escapeHtml(t)}</button>
              `).join('')}
              <span class="mx-1 opacity-30">|</span>
              <button onclick="DTVocab.setGrammarExamFilter('${grammarExamFilter === 'TOEIC' ? 'ALL' : 'TOEIC'}')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-semibold"
                style="${grammarExamFilter === 'TOEIC' ? 'background:var(--info-bg);color:var(--info);border:1px solid var(--info);' : 'background:var(--elevated);color:var(--muted);'}">🎯 多益</button>
              <button onclick="DTVocab.setGrammarExamFilter('${grammarExamFilter === 'IELTS' ? 'ALL' : 'IELTS'}')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-semibold"
                style="${grammarExamFilter === 'IELTS' ? 'background:var(--success-bg);color:var(--success);border:1px solid var(--success);' : 'background:var(--elevated);color:var(--muted);'}">🏆 雅思</button>
            </div>
          </section>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
            ${totalShownGrammar ? `
              ${filtered.map(it => {
                const nodeBadge = it.grammar_node_id && C().renderGrammarNodeBadges
                  ? C().renderGrammarNodeBadges([it.grammar_node_id])
                  : '';
                const footHtml = `
                  <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06] text-[11px]">
                    <span style="color:var(--muted);">${it.status === 'mastered' ? '✓ 已熟練' : '🔄 待複習'}</span>
                    <div class="flex items-center gap-1.5">
                      <button onclick="DTVocab.reviewVaultItem('grammar','${C().escapeAttr(it.id)}',false)" class="px-2 py-0.5 rounded-lg" style="background:var(--elevated);color:var(--warning);">再複習</button>
                      <button onclick="DTVocab.reviewVaultItem('grammar','${C().escapeAttr(it.id)}',true)" class="px-2 py-0.5 rounded-lg font-semibold" style="background:var(--success-bg);color:var(--success);">✓ 熟練</button>
                      <button onclick="DTVocab.deleteVaultItem('grammar','${C().escapeAttr(it.id)}')" class="px-1.5 py-0.5 rounded-lg" style="color:var(--muted);">✕</button>
                    </div>
                  </div>
                `;
                return `<div class="v5-card p-3.5 space-y-2">${nodeBadge}${it.original_sentence ? `<div class="font-en text-xs italic opacity-85" style="color:var(--fg-soft);">"${C().escapeHtml(it.original_sentence)}"</div>` : ''}${C().renderGrammarPatternCard ? C().renderGrammarPatternCard(it, { extraHtml: footHtml }) : C().escapeHtml(it.formula)}</div>`;
              }).join('')}
              ${filteredFixes.map(renderCard).join('')}
            ` : `
              <div class="v5-card p-8 text-center text-sm lg:col-span-2 space-y-3" style="color:var(--muted);">
                <div>尚未收藏文法句型或錯句。在精讀「+ 收藏此長難句複習」、精聽或口說練習中即可累積！</div>
                <button type="button" onclick="window.DTGrammar?.open('map')" class="btn-press px-4 py-2 rounded-xl text-xs font-semibold text-white" style="background:var(--accent);">🗺️ 前往 ${(C().GRAMMAR_MASTER_NODES || []).length || 27} 節點文法總地圖開啟特訓</button>
              </div>
            `}
          </div>
        </div>
      `;
      return;
    }

    const defaultTabFilter = sourceTab === 'all' ? 'all' : 'active';
    const activeFilterCount = (vocabFilter !== defaultTabFilter ? 1 : 0) + (levelFilter !== 'ALL' ? 1 : 0) + (grammarTagFilter !== 'ALL' ? 1 : 0) + (searchQuery.trim() ? 1 : 0);

    root.innerHTML = `
      <div class="space-y-3">
        ${isSwipe ? `
          <div class="flex items-center justify-between gap-2">
            <button onclick="DTVocab.setVocabView('list')" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap"
              style="background:var(--elevated);color:var(--fg);border:1px solid var(--border);">
              ← 返回列表
            </button>
            <span class="text-xs font-medium tabular-nums" style="color:var(--muted);">滑卡複習模式</span>
          </div>
          <div class="max-w-xl mx-auto">${renderSwipeDeck(items)}</div>
        ` : `
          ${vaultTabsHtml}
          <section class="v5-card p-3.5 sm:p-4 space-y-3">
            <!-- Layer 2: Persistent Source Tabs (每日詞庫 | 實戰收藏 | 全部) -->
            ${(() => {
              const sc = due;
              const srcTabs = [
                { id: 'daily', label: '每日詞庫', count: sc.daily.active },
                { id: 'real', label: '實戰收藏', count: sc.real.active },
                { id: 'all', label: '全部', count: sc.all.total }
              ];
              const curScope = sc[sourceTab] || sc.all;
              const activeCount = curScope.active ?? (curScope.review + curScope.unreviewed);
              const primaryLabel = sourceTab === 'real'
                ? (activeCount > 0 ? `🔥 刷實戰收藏 (${activeCount})` : `🔥 刷實戰收藏 (0)`)
                : (activeCount > 0 ? `⚡ 開始複習 (${activeCount})` : `✓ 全數已學會`);
              const primaryDisabled = activeCount === 0;
              return `
                <div class="grid grid-cols-3 gap-1 p-1 rounded-xl border border-white/[0.06]" style="background:var(--elevated);">
                  ${srcTabs.map(tb => `
                    <button type="button" onclick="DTVocab.setSourceTab('${tb.id}')"
                      class="btn-press py-2 px-1.5 rounded-lg text-xs font-semibold whitespace-nowrap truncate transition-colors"
                      style="${sourceTab === tb.id ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,0.25);' : 'color:var(--muted);'}">
                      ${tb.label} <span class="tabular-nums opacity-75">(${tb.count})</span>
                    </button>
                  `).join('')}
                </div>

                <!-- Layer 3: Responsive Practice Action Bar -->
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-0.5">
                  <button type="button" onclick="DTVocab.startSourceReview('${sourceTab}')" ${primaryDisabled ? 'disabled' : ''}
                    class="btn-press w-full sm:w-auto h-9 px-4 rounded-xl text-xs font-semibold whitespace-nowrap ${primaryDisabled ? 'opacity-45 cursor-not-allowed' : ''}"
                    style="background:${primaryDisabled ? 'var(--elevated)' : 'var(--accent)'};color:${primaryDisabled ? 'var(--muted)' : 'var(--accent-fg)'};">
                    ${sourceTab === 'real'
                      ? (activeCount > 0 ? `🔥 刷實戰收藏 (${activeCount})` : `🔥 刷實戰收藏 (0)`)
                      : (activeCount > 0 ? `⚡ 滑卡複習 (${activeCount})` : `✓ 全數已學會`)}
                  </button>

                  <div class="grid grid-cols-2 sm:flex items-center gap-1.5 shrink-0">
                    <button onclick="DTVocab.openSprint5Modal()" class="btn-press h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap"
                      style="background:rgba(255,255,255,0.05);color:var(--accent-hover);">
                      ⚡ 5 題快測
                    </button>
                    <button onclick="DTVocab.openQuizModal('mc')" class="btn-press h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap"
                      style="background:rgba(255,255,255,0.05);color:var(--fg-soft);">
                      選義／拼寫
                    </button>
                  </div>
                </div>
              `;
            })()}

            <!-- Always-Expanded Search, Status & Difficulty Bar (PC horizontal / Mobile stacked) -->
            ${(() => {
              const gStats = C().getGrammarWeaknessStats ? C().getGrammarWeaknessStats() : [];
              const top3 = gStats.slice(0, 3);
              return `
                <div class="space-y-2.5 pt-2.5 border-t" style="border-color:var(--border);">
                  <div class="flex flex-col md:flex-row md:items-center gap-2">
                    <input id="vocab-search-inp" type="text" value="${C().escapeAttr(searchQuery)}" oninput="DTVocab.setSearch(this.value)"
                      placeholder="搜尋單字、搭配詞或中文釋義..." class="dt-field w-full md:flex-1 px-3 py-1.5 text-xs outline-none" />
                    <div class="flex items-center gap-1 overflow-x-auto shrink-0">
                      <span class="text-[11px] font-semibold mr-1 shrink-0" style="color:var(--muted);">難度</span>
                      ${['ALL', 'A2+', 'B1', 'B2', 'C1'].map(lv => `
                        <button onclick="DTVocab.setLevelFilter('${lv}')" class="btn-press h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                          style="background:${levelFilter === lv ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)'};color:${levelFilter === lv ? 'var(--fg)' : 'var(--muted)'};">${lv === 'ALL' ? '不限' : lv}</button>
                      `).join('')}
                    </div>
                  </div>

                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-[11px] font-semibold mr-0.5 shrink-0" style="color:var(--muted);">狀態</span>
                    ${filterChips.map(fc => `
                      <button onclick="DTVocab.setFilter('${fc.id}')" class="btn-press h-7 px-2.5 rounded-full text-xs font-medium whitespace-nowrap"
                        style="${vocabFilter === fc.id ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:rgba(255,255,255,0.05);color:var(--muted);'}">
                        ${fc.label}${fc.count !== null ? ` <span class="tabular-nums opacity-80">${fc.count}</span>` : ''}
                      </button>
                    `).join('')}
                  </div>

                  ${(top3.length || grammarTagFilter !== 'ALL') ? `
                    <div class="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                      <span class="font-semibold" style="color:var(--muted);">文法盲點：</span>
                      ${grammarTagFilter !== 'ALL' ? `
                        <button onclick="DTVocab.setGrammarTagFilter('ALL')" class="btn-press px-2 py-0.5 rounded-full border"
                          style="border-color:var(--border-strong);color:var(--muted);">✕ 清除</button>
                      ` : ''}
                      ${top3.map(st => `
                        <button onclick="DTVocab.setGrammarTagFilter('${C().escapeAttr(st.tag)}')" class="btn-press px-2 py-0.5 rounded-full font-medium border"
                          style="${grammarTagFilter === st.tag ? 'background:var(--accent-soft);border-color:var(--accent);color:var(--accent);' : 'background:var(--elevated);border-color:var(--border);color:var(--fg-soft);'}">
                          ${C().escapeHtml(st.tag)} <span class="tabular-nums opacity-75">(${st.count})</span>
                        </button>
                      `).join('')}
                    </div>
                  ` : ''}
                </div>
              `;
            })()}
          </section>

          ${lastMarkedUndo ? `
            <div class="v5-card px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs fade-in" style="border-color:rgba(16,185,129,0.35);background:rgba(16,185,129,0.08);">
              <span style="color:var(--fg-soft);">✓ 已將 <strong class="font-en" style="color:var(--fg);">${C().escapeHtml(lastMarkedUndo.word)}</strong> 移出待學清單（收進「已學會」）</span>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="DTVocab.undoLastMark()" class="btn-press px-2.5 py-1 rounded-lg font-semibold"
                  style="background:var(--accent-soft);color:var(--accent-hover);">復原</button>
                <button type="button" onclick="DTVocab.dismissUndoBanner()" class="px-1.5 py-1 rounded-lg" style="color:var(--muted);">✕</button>
              </div>
            </div>
          ` : ''}

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
            ${items.length ? items.map(renderCard).join('') : `
              <div class="v5-card p-8 text-center text-sm font-zh lg:col-span-2 space-y-2.5" style="color:var(--muted);">
                ${(vocabFilter === 'active' && scopedMasteredTotal > 0 && !searchQuery.trim() && levelFilter === 'ALL') ? `
                  <div>🎉 目前待學清單已清空！（本分頁已學會 ${scopedMasteredTotal} 個字）</div>
                  <button type="button" onclick="DTVocab.setFilter('mastered')" class="btn-press px-3 py-1.5 rounded-xl text-xs font-semibold"
                    style="background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);">
                    查看已學會 (${scopedMasteredTotal})
                  </button>
                ` : `
                  <div>目前沒有符合條件的項目，試著切換篩選器或補貨新字！</div>
                `}
              </div>
            `}
          </div>
        `}

        <!-- Collapsible 8,000-Word Roadmap & Restock Panel -->
        <section class="v5-card p-4 space-y-3">
          <button onclick="DTVocab.toggleRestockPanel()" class="w-full flex items-center justify-between text-xs font-semibold" style="color:var(--fg-soft);">
            <span>詞彙里程碑（${totalVocab.toLocaleString()} / 8,000）與詞庫補貨</span>
            <span style="color:var(--muted);">${showRestockPanel ? '▴ 收合' : '▾ 展開'}</span>
          </button>

          ${showRestockPanel ? `
            <div class="space-y-4 pt-2 border-t" style="border-color:var(--border);">
              <div class="space-y-1.5">
                <div class="h-1.5 rounded-full overflow-hidden" style="background:var(--elevated);">
                  <div class="h-full rounded-full transition-all" style="width:${pct8k}%;background:var(--accent);"></div>
                </div>
                <div class="flex justify-between text-[10px] tabular-nums" style="color:var(--muted);">
                  <span>0</span><span>2k (B1)</span><span>4k (B2)</span><span>6k (TOEIC 900)</span><span>8k (IELTS 8.0)</span>
                </div>
                <div class="flex flex-wrap items-center gap-2 text-xs pt-1">
                  <span style="color:var(--muted);">基底</span>
                  <input type="number" value="${s.baseVocab}" onchange="DTVocab.updateBaseVocab(this.value)"
                    class="w-20 rounded-lg px-2 py-1 text-xs tabular-nums outline-none" style="background:var(--elevated);color:var(--fg);" />
                  <span class="text-[11px]" style="color:var(--fg-soft);">+ 已學會 <strong class="tabular-nums">${masteredCount}</strong> = 目前估計詞彙量 <strong class="tabular-nums" style="color:var(--accent-hover);">${totalVocab.toLocaleString()}</strong></span>
                </div>
              </div>

              <div class="space-y-2.5">
                <input id="vocab-restock-topic" type="text" value="${C().escapeAttr(restockTopic)}" oninput="DTVocab.setRestockTopic(this.value)"
                  placeholder="指定 AI 補貨主題（選填，如：軟體業會議、旅遊飯店、財經新聞...）"
                  class="dt-field w-full px-3 text-xs outline-none" />
                ${restockError ? C().renderApiErrorBanner(restockError, { onRetry: 'DTVocab.restockFromGemini()' }) : ''}
                ${isRestocking ? `
                  <div class="rounded-xl p-3 flex items-center justify-between gap-2 border border-white/[0.08]" style="background:var(--elevated);">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="w-2 h-2 rounded-full animate-pulse shrink-0" style="background:var(--accent);"></span>
                      <span class="text-xs font-medium truncate" style="color:var(--fg);">正在生成 25 個單字並自動去重...</span>
                    </div>
                    <button onclick="DTVocab.cancelRestock()" class="btn-press h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-white/[0.06]" style="color:var(--fg-soft);">取消</button>
                  </div>
                ` : `
                  <button id="btn-ai-restock" onclick="DTVocab.restockFromGemini()" class="btn-press w-full py-2.5 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    style="background:var(--accent);color:var(--accent-fg);">${C().icon('sparkles', 'w-3.5 h-3.5')}<span>AI 線上補貨 (+25 字)</span></button>
                `}
              </div>

              <div class="space-y-2">
                <div class="text-xs font-medium" style="color:var(--muted);">手動 JSON 去重匯入（支援單字陣列或含 words 的標準增量包）</div>
                <textarea id="manual-json-input" rows="2" placeholder='貼上 [{"word":"...", "zhDef":"..."}] 或 {"words":[...]}'
                  class="w-full rounded-xl p-2.5 text-xs outline-none" style="background:var(--elevated);color:var(--fg);"></textarea>
                <button onclick="DTVocab.importManualJson()" class="btn-press px-3.5 py-1.5 rounded-xl text-xs font-semibold"
                  style="background:var(--elevated);color:var(--accent);">預覽去重摘要</button>
              </div>

              ${pendingRestockPreview ? `
                <div class="p-3 rounded-xl space-y-2 border fade-in" style="background:var(--elevated);border-color:var(--accent);">
                  <div class="text-xs font-semibold" style="color:var(--fg);">
                    ${pendingRestockPreview.kind === 'ai' ? 'AI 補貨去重預覽' : '手動匯入去重預覽'}：
                    共 <span class="tabular-nums">${pendingRestockPreview.total}</span> 字｜可新增 <span class="tabular-nums" style="color:var(--success);">${pendingRestockPreview.addItems.length}</span> 字｜重複略過 <span class="tabular-nums" style="color:var(--muted);">${pendingRestockPreview.dupCount}</span> 字
                  </div>
                  ${pendingRestockPreview.addItems.length ? `
                    <div class="text-[11px] font-en leading-relaxed" style="color:var(--fg-soft);">
                      ${pendingRestockPreview.addItems.slice(0, 12).map(x => C().escapeHtml(x.word)).join(', ')}${pendingRestockPreview.addItems.length > 12 ? ` ... 等 ${pendingRestockPreview.addItems.length} 字` : ''}
                    </div>
                  ` : ''}
                  <div class="flex items-center gap-2 pt-0.5">
                    <button onclick="DTVocab.confirmRestockPreview()" ${pendingRestockPreview.addItems.length === 0 ? 'disabled' : ''}
                      class="btn-press h-8 px-3 rounded-lg text-xs font-semibold ${pendingRestockPreview.addItems.length === 0 ? 'opacity-45 cursor-not-allowed' : ''}"
                      style="background:var(--accent);color:var(--accent-fg);">確認寫入</button>
                    <button onclick="DTVocab.cancelRestockPreview()" class="btn-press h-8 px-3 rounded-lg text-xs font-medium"
                      style="background:var(--card);color:var(--muted);">取消</button>
                  </div>
                </div>
              ` : ''}

              <div class="pt-2 border-t space-y-2" style="border-color:var(--border);">
                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]" style="color:var(--muted);">
                  <button type="button" onclick="DTVocab.toggleNormKeysBaseline()" class="hover:underline text-left">
                    目前去重基準：已收錄 <strong class="tabular-nums">${allNormKeys.length}</strong> 字（含已學會 <strong class="tabular-nums">${masteredWordCount}</strong> 字）${showNormKeysBaseline ? ' ▴' : ' ▾'}
                  </button>
                  <button type="button" onclick="DTVocab.copyAllNormKeys()" class="btn-press px-2 py-1 rounded-lg font-medium"
                    style="background:var(--elevated);color:var(--accent-hover);">複製全部 normKey</button>
                </div>
                ${showNormKeysBaseline ? `
                  <div class="p-2.5 rounded-xl text-[11px] font-en leading-relaxed max-h-32 overflow-y-auto select-all"
                    style="background:var(--elevated);color:var(--fg-soft);">
                    ${allNormKeys.map(k => C().escapeHtml(k)).join(', ')}
                  </div>
                ` : ''}
              </div>
            </div>
          ` : ''}
        </section>
      </div>
    `;
  }

  // Desktop keyboard shortcuts for Swipe Deck
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', (e) => {
      const tag = (e.target?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const viewVocab = document.getElementById('view-vocab');
      if (!viewVocab || viewVocab.classList.contains('hidden')) return;
      const anyModalOpen = ['modal-drawer', 'modal-custom-scenario', 'modal-lookup', 'modal-drama', 'modal-sprint5', 'modal-quiz']
        .some(id => !document.getElementById(id)?.classList.contains('hidden'));
      if (anyModalOpen) return;
      const s = C()?.getState?.();
      if (!s || s.vocabView !== 'swipe') return;
      const items = getFilteredItems();
      if (!items.length) return;
      const item = items[swipeIdx % items.length];
      if (!item) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        swipeAction(item.id, 'review');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        swipeAction(item.id, 'mastered');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        nextSwipe();
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (!swipeRevealed) toggleSwipeReveal();
        else V().speak(item.type === 'sentence_fix' ? item.natural : item.word, { rate: 0.93 });
      }
    });
  }

  function speakSentenceFix(text, rate = 0.95, itemId = '') {
    const item = itemId ? (C().getState().words || []).find(w => w.id === itemId) : null;
    const vm = item?.voiceMeta || null;
    V().speak(text, {
      module: 'vocab',
      useGeminiTTS: false,
      voiceName: vm?.voiceName || 'Kore',
      accent: vm?.accent || 'en-US',
      stylePrompt: vm?.stylePrompt || 'friendly 30-year-old native speaker demonstrating natural spoken English',
      playbackRate: rate,
      rate
    });
  }

  function setGrammarTagFilter(tag) {
    grammarTagFilter = (grammarTagFilter === tag && tag !== 'ALL') ? 'ALL' : tag;
    if (grammarTagFilter !== 'ALL' && vocabFilter !== 'sentence_fix' && vocabFilter !== 'all') {
      vocabFilter = 'sentence_fix';
    }
    render();
  }

  function setSourceTab(t) {
    sourceTab = ['real', 'daily', 'all'].includes(t) ? t : 'daily';
    if (vocabFilter !== 'sentence_fix') {
      vocabFilter = sourceTab === 'all' ? 'all' : 'active';
    }
    lastMarkedUndo = null;
    swipeRoundIds = null;
    swipeIdx = 0;
    swipeRevealed = false;
    render();
  }

  function startSourceReview(scope = 'daily') {
    const s = C().getState();
    const pred = scope === 'daily' ? isPureDailyItem : (scope === 'real' ? isRealSourceItem : () => true);
    const pool = (s.words || []).filter(pred);
    const reviewList = pool.filter(w => normStatus(w.status) === 'review');
    const newList = pool.filter(w => normStatus(w.status) === 'unreviewed');
    const picked = [...reviewList, ...newList].slice(0, 12);
    if (!picked.length) {
      C().showToast(scope === 'real' ? '實戰收藏目前全數已學會或尚無單字！' : '目前沒有需複習或未練習的單字');
      return;
    }
    sourceTab = ['daily', 'real', 'all'].includes(scope) ? scope : 'daily';
    vocabFilter = 'all';
    levelFilter = 'ALL';
    swipeRoundIds = picked.map(w => w.id);
    s.vocabView = 'swipe';
    swipeIdx = 0;
    swipeRevealed = false;
    C().saveState();
    render();
    const scopeLabel = scope === 'real' ? '實戰收藏' : (scope === 'daily' ? '每日詞庫' : '全部');
    C().showToast(`已載入 ${picked.length} 張${scopeLabel}卡片（優先需複習 → 未練習）`);
  }

  function setVaultTab(t) { vaultTab = t || 'words'; render(); }
  function setIdiomTagFilter(t) { idiomTagFilter = t || 'ALL'; render(); }
  function setGrammarVaultTagFilter(t) { grammarVaultTagFilter = t || 'ALL'; render(); }
  function setGrammarExamFilter(e) { grammarExamFilter = e || 'ALL'; render(); }
  function reviewVaultItem(kind, id, passed) {
    if (kind === 'idiom') C().reviewIdiomVaultItem?.(id, passed);
    else C().reviewGrammarVaultItem?.(id, passed);
    C().showToast(passed ? '✓ 已推進間隔複習排程' : '已排入今日重新複習');
    render();
  }
  function deleteVaultItem(kind, id) {
    if (kind === 'idiom') C().removeIdiomVaultItem?.(id);
    else C().removeGrammarVaultItem?.(id);
    C().showToast('已從詞庫移除');
    render();
  }

  return {
    render,
    setSourceTab,
    startSourceReview,
    setVaultTab,
    setIdiomTagFilter,
    setGrammarVaultTagFilter,
    setGrammarExamFilter,
    reviewVaultItem,
    deleteVaultItem,
    speakSentenceFix,
    setVocabView,
    setGlobalMask,
    cycleGlobalMask,
    toggleSearchBar,
    toggleFilterPanel,
    setFilter,
    setLevelFilter,
    setGrammarTagFilter,
    setSearch,
    cycleCardMask,
    toggleDetails,
    toggleCardMenu,
    markStatus,
    swipeAction,
    toggleSwipeReveal,
    nextSwipe,
    toggleRestockPanel,
    updateBaseVocab,
    restockFromGemini,
    confirmRestockPreview,
    cancelRestockPreview,
    toggleNormKeysBaseline,
    copyAllNormKeys,
    setRestockTopic,
    cancelRestock,
    dismissBackupTip,
    importManualJson,
    openSprint5Modal,
    closeSprint5Modal,
    setSprintMask,
    revealSprint,
    pickSprintPart5,
    savePart5ToSRS,
    sprintSpeakWordBonus,
    sprintCheckTypedFix,
    answerSprint,
    openQuizModal,
    closeQuizModal,
    rerollTriplet,
    generateTripletDialogue,
    setQuizMode,
    pickQuizOption,
    submitQuizSpell,
    nextQuizQ,
    undoLastMark,
    dismissUndoBanner
  };
})();
