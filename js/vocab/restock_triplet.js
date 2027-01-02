/* ============================================================================
   Dual-Track English OS — Vocab Triplet Dialogue Weaver & AI/Manual Restock
   ============================================================================ */
window.__DTVocabModules = window.__DTVocabModules || {};

window.__DTVocabModules.restockTriplet = function createVocabRestockTriplet(ctx) {
  const { C, st } = ctx;

  function getTripletCandidates() {
    const s = C().getState();
    const list = (s.words || []).filter(w => w.type !== 'sentence_fix' && w.word);
    return [
      ...list.filter(w => ctx.normStatus(w.status) === 'review'),
      ...list.filter(w => ctx.normStatus(w.status) === 'unreviewed'),
      ...list.filter(w => ctx.normStatus(w.status) === 'mastered')
    ];
  }

  function ensureTripletWords(forceReroll = false) {
    const pool = getTripletCandidates();
    if (!pool.length) {
      st.tripletWords = [];
      return;
    }
    if (!forceReroll && st.tripletWords.length >= Math.min(3, pool.length)) return;
    const head = pool.slice(0, Math.min(pool.length, 24));
    for (let i = head.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [head[i], head[j]] = [head[j], head[i]];
    }
    st.tripletWords = head.slice(0, Math.min(3, head.length)).map(w => ({
      id: w.id,
      word: w.word,
      zhDef: w.zhDef || '',
      collocation: w.collocation || ''
    }));
  }

  function rerollTriplet() {
    st.tripletResult = null;
    st.tripletError = '';
    ensureTripletWords(true);
    ctx.render();
  }

  async function generateTripletDialogue() {
    ensureTripletWords(false);
    if (!st.tripletWords.length) {
      C().showToast('請先在精讀／精聽／短劇收藏至少 1 個單字或語塊');
      return;
    }
    if (!C().getApiKey?.()) {
      st.tripletError = '尚未設定 Gemini API Key（請點擊右上角 ☰ 設定）。';
      ctx.render();
      return;
    }
    st.tripletLoading = true;
    st.tripletError = '';
    st.tripletResult = null;
    ctx.render();
    try {
      const targetList = st.tripletWords.map(w => w.word).join(', ');
      const prompt = [
        `Create a natural, vivid 2-line everyday English mini-dialogue (Speaker A and Speaker B) that weaves ALL of these target words/chunks naturally: ${targetList}.`,
        'Return strict JSON with keys:',
        '{ "scene_zh": "10-20字台灣繁中場景", "lines": [{ "speaker": "A", "en": "...", "zh": "自然台灣繁中" }, { "speaker": "B", "en": "...", "zh": "自然台灣繁中" }], "tip_zh": "一句台灣繁中點出搭配記憶鉤子" }'
      ].join('\n');
      const data = await C().callGeminiJSON(prompt, {
        temperature: 0.85,
        coachProfile: 'feedback'
      });
      if (!data || !Array.isArray(data.lines) || !data.lines.length) {
        throw new Error('回傳格式不完整，請再試一次。');
      }
      st.tripletResult = data;
    } catch (err) {
      st.tripletError = String(err?.message || err || '生成失敗');
    } finally {
      st.tripletLoading = false;
      ctx.render();
    }
  }

  function renderTripletCard() {
    ensureTripletWords(false);
    const chips = st.tripletWords.length
      ? st.tripletWords.map(w => `<span class="px-2.5 py-1 rounded-full text-xs font-semibold font-en" style="background:var(--accent-soft);color:var(--accent-hover);" title="${C().escapeAttr(w.zhDef)}">${C().escapeHtml(w.word)}</span>`).join('')
      : `<span class="text-xs" style="color:var(--muted);">目前尚無收藏字彙，先在精讀／精聽／短劇收藏幾個字吧。</span>`;
    const bodyHtml = st.tripletLoading
      ? `<div class="text-xs py-3" style="color:var(--muted);">正在將 3 個詞編織進同一個情境對話…</div>`
      : st.tripletError
        ? `<div class="text-xs p-2.5 rounded-xl" style="background:var(--error-bg, rgba(244,63,94,0.12));color:var(--coral);">${C().escapeHtml(st.tripletError)}</div>`
        : st.tripletResult
          ? `<div class="space-y-2 pt-2 border-t border-white/[0.06]">
              ${st.tripletResult.scene_zh ? `<div class="text-[11px] font-semibold" style="color:var(--accent-hover);">場景：${C().escapeHtml(st.tripletResult.scene_zh)}</div>` : ''}
              ${st.tripletResult.lines.map(ln => `
                <div class="p-2.5 rounded-xl flex items-start justify-between gap-2" style="background:var(--elevated);">
                  <div class="space-y-0.5 min-w-0">
                    <div class="font-en text-[13px] font-medium leading-snug" style="color:var(--fg);"><strong>${C().escapeHtml(ln.speaker || '')}:</strong> ${C().escapeHtml(ln.en || '')}</div>
                    <div class="font-zh text-xs" style="color:var(--muted);">${C().escapeHtml(ln.zh || '')}</div>
                  </div>
                  ${ln.en ? `<button type="button" onclick="DTVoice.speak('${C().escapeAttr(ln.en)}', {rate:0.95})" class="btn-press p-1.5 rounded-lg shrink-0" style="color:var(--accent);" aria-label="朗讀">${C().icon('volume', 'w-3.5 h-3.5')}</button>` : ''}
                </div>
              `).join('')}
              ${st.tripletResult.tip_zh ? `<div class="font-zh text-xs" style="color:var(--warning);">💡 ${C().escapeHtml(st.tripletResult.tip_zh)}</div>` : ''}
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
            <button type="button" onclick="DTVocab.generateTripletDialogue()" ${st.tripletLoading || !st.tripletWords.length ? 'disabled' : ''} class="btn-press h-8 px-3 rounded-xl text-xs font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">${st.tripletLoading ? '生成中…' : '生成 2 輪對話'}</button>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5">${chips}</div>
        ${bodyHtml}
      </section>
    `;
  }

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
    if (!st.pendingRestockPreview || !Array.isArray(st.pendingRestockPreview.addItems)) return;
    const s = C().getState();
    const res = C().addWordsWithDedup(st.pendingRestockPreview.addItems, s.dayNumber, { source: 'vocab_daily' });
    const skipped = st.pendingRestockPreview.dupCount + res.duplicates.length;
    const kind = st.pendingRestockPreview.kind;
    st.pendingRestockPreview = null;
    if (kind === 'manual') {
      const ta = document.getElementById('manual-json-input');
      if (ta) ta.value = '';
    }
    C().showToast(`📥 已寫入 ${res.added.length} 個新字（略過重複 ${skipped} 字）`);
    ctx.render();
    if (window.DTSpeaking) window.DTSpeaking.render();
  }

  function cancelRestockPreview() {
    st.pendingRestockPreview = null;
    ctx.render();
  }

  function toggleNormKeysBaseline() {
    st.showNormKeysBaseline = !st.showNormKeysBaseline;
    ctx.render();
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

  function setRestockTopic(v) { st.restockTopic = String(v || ''); }

  function cancelRestock() {
    if (st.restockAbortCtrl) {
      st.restockAbortCtrl.abort();
      st.restockAbortCtrl = null;
    }
    st.isRestocking = false;
    ctx.render();
  }

  function dismissBackupTip() {
    C().dismissBackupReminder?.();
    ctx.render();
  }

  async function restockFromGemini() {
    if (st.isRestocking) return;
    if (!C().getApiKey()) {
      st.restockError = new Error('NO_API_KEY');
      ctx.render();
      return;
    }
    const topicInp = document.getElementById('vocab-restock-topic');
    if (topicInp) st.restockTopic = topicInp.value.trim();

    st.restockError = null;
    st.isRestocking = true;
    st.restockAbortCtrl = new AbortController();
    ctx.render();

    const s = C().getState();
    const tier = Number(s.difficultyTier || 1);
    const userLvl = tier >= 3 ? 'B2' : (tier === 2 ? 'B1' : 'A2+');
    const existingSample = s.words.filter(w => w.type !== 'sentence_fix').slice(0, 120).map(w => w.word).join(', ');
    const trackBias = s.dayMode === 'toeic' ? 'mostly TOEIC business/workplace' : 'mostly IELTS/everyday practical';
    const mixSpec = userLvl === 'A2+'
      ? 'Difficulty mix: 15 A2+/B1 high-frequency everyday words/phrasal verbs, 8 B1 practical words, 2 B2 stretch words.'
      : (userLvl === 'B2' || userLvl === 'C1')
        ? 'Difficulty mix (40/40/20): 10 B1 practical words/phrasal verbs, 10 B2 high-frequency words, 5 C1 precise words.'
        : 'Difficulty mix (70/20/10): 17 B1 practical words/phrasal verbs, 5 B2 high-frequency words, 3 C1 precise words.';
    const topicLine = st.restockTopic ? `Focus specifically on vocabulary used in this domain/topic: "${st.restockTopic}".` : '';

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
      "level": "A2+ | B1 | B2 | C1",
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
      const data = await C().callGeminiJSON(prompt, {
        thinkingLevel: 'low',
        coachProfile: 'feedback',
        maxOutputTokens: 8192,
        signal: st.restockAbortCtrl.signal
      });
      const wasAborted = st.restockAbortCtrl?.signal?.aborted;
      st.restockAbortCtrl = null;
      st.isRestocking = false;
      if (wasAborted) { ctx.render(); return; }
      const rawArr = Array.isArray(data) ? data : (data.words || []);
      st.pendingRestockPreview = buildDedupPreview(rawArr, 'ai');
      st.restockError = null;
      C().showToast(`AI 生成 ${st.pendingRestockPreview.total} 字：可新增 ${st.pendingRestockPreview.addItems.length} 字，請確認寫入`);
    } catch (e) {
      const wasAborted = e?.aborted || st.restockAbortCtrl?.signal?.aborted;
      st.restockAbortCtrl = null;
      st.isRestocking = false;
      if (wasAborted) C().showToast('已取消 AI 補貨');
      else st.restockError = e;
    } finally {
      ctx.render();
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
      st.pendingRestockPreview = buildDedupPreview(rawArr, 'manual');
      ctx.render();
    } catch (e) {
      C().showToast('JSON 格式錯誤，請確認括號與引號');
    }
  }

  return {
    ensureTripletWords,
    rerollTriplet,
    generateTripletDialogue,
    renderTripletCard,
    buildDedupPreview,
    confirmRestockPreview,
    cancelRestockPreview,
    toggleNormKeysBaseline,
    copyAllNormKeys,
    setRestockTopic,
    cancelRestock,
    dismissBackupTip,
    restockFromGemini,
    importManualJson
  };
};
