/* ============================================================================
   DTReading Sub-module: lookup — 4-Layer Word Lookup & 0-Token System Reader
   ============================================================================ */
window.__DTReadingModules = window.__DTReadingModules || {};
window.__DTReadingModules.lookup = (ctx) => {
  const C = () => window.DTCore;
  const D = () => window.DTData;

  let ttsReaderActive = false;
  let ttsReaderPaused = false;
  let ttsReaderIdx = -1;
  let ttsReaderRate = 1.0;
  let ttsReaderTimer = null;
  let ttsReaderEpoch = 0;
  let ttsReaderVoice = null;
  let activeReaderUtterance = null; // Retain GC reference so Chrome/Safari fires onend reliably

  function stopSystemReader() {
    ttsReaderEpoch += 1;
    if (ttsReaderTimer) { clearTimeout(ttsReaderTimer); ttsReaderTimer = null; }
    ttsReaderActive = false;
    ttsReaderPaused = false;
    ttsReaderIdx = -1;
    ttsReaderVoice = null;
    activeReaderUtterance = null;
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
  }

  function getReaderState() {
    return { ttsReaderActive, ttsReaderPaused, ttsReaderIdx, ttsReaderRate };
  }

  /* ---- 4-Layer Funnel Tap-to-Lookup (Glossary -> Cache/Pool -> Free Dict -> On-Demand AI) ---- */
  let currentLookupItem = null;
  let currentLookupCtx = '';
  let isEnhancingLookup = false;
  let lookupReqSeq = 0; // Prevents slow dict/AI replies from overwriting a newer lookup

  function getLookupState() {
    return { currentLookupItem, currentLookupCtx, isEnhancingLookup };
  }

  async function lookupWord(word, contextSnippet = '') {
    const modal = document.getElementById('modal-lookup');
    const body = document.getElementById('lookup-body');
    if (!modal || !body) return;
    modal.classList.remove('hidden');
    const reqId = ++lookupReqSeq;
    currentLookupCtx = String(contextSnippet || '');
    isEnhancingLookup = false;

    const cleanRaw = String(word || '').trim();
    const low = cleanRaw.toLowerCase();
    const lemma = C().lemmatizeWord ? C().lemmatizeWord(cleanRaw) : low;

    // Layer 1: Pre-bundled vocab_glossary
    const glossary = Array.isArray(ctx.getArticle()?.vocab_glossary) ? ctx.getArticle().vocab_glossary : [];
    const glossHit = glossary.find(g => {
      const gw = String(g.word || '').toLowerCase();
      const gl = String(g.lemma || '').toLowerCase();
      return gw === low || gl === low || (lemma && (gw === lemma || gl === lemma));
    });
    if (glossHit) {
      C().setWordCacheItem?.(glossHit);
      renderLookupBody({ ...glossHit, sourceLayer: '預包詞表 (0 額度)' });
      return;
    }

    // Layer 1b: Pre-bundled key_blockers & sentences[].glosses
    const blockerHit = (Array.isArray(ctx.getArticle()?.key_blockers) ? ctx.getArticle().key_blockers : []).find(b => {
      const bt = String(b.t || b.term || '').toLowerCase();
      return bt === low || (lemma && bt === lemma);
    });
    if (blockerHit) {
      renderLookupBody({
        word: blockerHit.t || blockerHit.term || cleanRaw,
        lemma: lemma || low,
        pos: blockerHit.pos || 'vocab',
        level: ctx.getArticle()?.level || 'A2+',
        zh_def: blockerHit.zh || '',
        sourceLayer: '通關關鍵字 (0 額度)'
      });
      return;
    }
    let sentGlossHit = null;
    (Array.isArray(ctx.getArticle()?.sentences) ? ctx.getArticle().sentences : []).some(s => {
      const hit = (Array.isArray(s.glosses) ? s.glosses : []).find(g => {
        const gt = String(g.t || '').toLowerCase();
        const gl = String(g.l || '').toLowerCase();
        return gt === low || (gl && gl === low) || (lemma && (gt === lemma || gl === lemma));
      });
      if (hit) { sentGlossHit = hit; return true; }
      return false;
    });
    if (sentGlossHit) {
      renderLookupBody({
        word: sentGlossHit.t || cleanRaw,
        lemma: sentGlossHit.l || lemma || low,
        pos: sentGlossHit.pos || 'vocab',
        level: ctx.getArticle()?.level || 'A2+',
        zh_def: sentGlossHit.zh || '',
        sourceLayer: '句內註解 (0 額度)'
      });
      return;
    }

    // Layer 1c: Character / proper name check
    const chars = Array.isArray(ctx.getArticle()?.meta_tags?.characters) ? ctx.getArticle().meta_tags.characters : [];
    const isCharName = chars.some(c => String(c || '').toLowerCase().split(/\s+/).includes(low));
    if (isCharName) {
      renderLookupBody({
        word: cleanRaw,
        lemma: low,
        pos: 'n. (人名)',
        level: ctx.getArticle()?.level || 'A2+',
        zh_def: '故事角色名稱（專有名詞，不需背誦）',
        sourceLayer: '角色專有名詞 (0 額度)'
      });
      return;
    }

    // Layer 2: Cross-article dt_word_cache & local vocab pool
    const cached = C().getWordCacheItem?.(cleanRaw);
    if (cached) {
      renderLookupBody({ ...cached, sourceLayer: '跨篇快取 (0 額度)' });
      return;
    }

    const key = C().normalizeKey(cleanRaw);
    const s = C().getState();
    const existing = s.words.find(w => w.type !== 'sentence_fix' && (w.normKey === key || (lemma && w.normKey === C().normalizeKey(lemma))))
      || D().RESERVE_POOL.find(w => C().normalizeKey(w.word) === key || (lemma && C().normalizeKey(w.word) === C().normalizeKey(lemma)));

    if (existing) {
      renderLookupBody({
        word: existing.word,
        lemma: lemma || existing.word.toLowerCase(),
        pos: existing.pos,
        level: existing.level,
        zh_def: existing.zhDef,
        en_def: existing.enDef,
        register_contrast: existing.register_contrast || '',
        collocation_chunk: existing.collocation || '',
        sourceLayer: '本地詞庫 (0 額度)'
      });
      return;
    }

    // Layer 3: Free public dictionary API fallback
    body.innerHTML = `<div class="py-4 text-center text-xs" style="color:var(--muted);">查詢免費字典「${C().escapeHtml(cleanRaw)}」中...</div>`;
    const tryDict = async (q) => {
      const resp = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(q)}`);
      if (!resp.ok) return null;
      const arr = await resp.json();
      const entry = Array.isArray(arr) ? arr[0] : null;
      if (!entry) return null;
      const phonetic = entry.phonetic || (entry.phonetics || []).find(p => p.text)?.text || '';
      const meaning = (entry.meanings || [])[0] || {};
      const defObj = (meaning.definitions || [])[0] || {};
      return {
        word: entry.word || cleanRaw,
        lemma: lemma || cleanRaw.toLowerCase(),
        phonetic,
        pos: meaning.partOfSpeech || '',
        level: 'B2',
        zh_def: '',
        en_def: defObj.definition || '',
        register_contrast: '',
        collocation_chunk: '',
        needsAIEnhance: true,
        sourceLayer: '免費字典 (0 Token)'
      };
    };

    try {
      let dictItem = await tryDict(low);
      if (reqId !== lookupReqSeq) return;
      if (!dictItem && lemma && lemma !== low) dictItem = await tryDict(lemma);
      if (reqId !== lookupReqSeq) return;
      if (dictItem) {
        renderLookupBody(dictItem);
        return;
      }
    } catch (e) {}

    if (reqId !== lookupReqSeq) return;
    renderLookupBody({
      word: cleanRaw,
      lemma: lemma || cleanRaw.toLowerCase(),
      pos: 'vocab',
      level: 'B2',
      zh_def: '',
      isOfflineFallback: true,
      needsAIEnhance: Boolean(C().getApiKey()),
      en_def: currentLookupCtx ? currentLookupCtx.slice(0, 90) + (currentLookupCtx.length > 90 ? '...' : '') : '',
      collocation_chunk: ''
    });
  }

  async function enhanceLookupWithAI() {
    if (isEnhancingLookup || !currentLookupItem) return;
    if (!C().getApiKey()) {
      C().showToast('請先在設定中輸入 Gemini API Key');
      return;
    }
    const reqId = lookupReqSeq;
    const baseItem = currentLookupItem;
    isEnhancingLookup = true;
    renderLookupBody(baseItem);
    try {
      const res = await C().callGeminiJSON(
        `Word: ${JSON.stringify(baseItem.word)}. Context: ${JSON.stringify(currentLookupCtx.slice(0, 140))}. Choose the meaning that fits this exact context. Return JSON ONLY: {"zh_def":"精簡台灣繁中釋義(15字內)","casual_alt":"日常口語平替(依詞性，如 huge / pricey / look into / call off)"}`,
        { skipGlobalCoach: true, thinkingBudget: 0, maxOutputTokens: 320 }
      );
      if (reqId !== lookupReqSeq) return;
      const updated = {
        ...baseItem,
        zh_def: res?.zh_def || baseItem.zh_def || '',
        register_contrast: res?.casual_alt ? `日常口語常說 ${res.casual_alt}` : (baseItem.register_contrast || ''),
        needsAIEnhance: false,
        isOfflineFallback: false,
        sourceLayer: 'AI 語境補全 (已快取)'
      };
      C().setWordCacheItem?.(updated);
      isEnhancingLookup = false;
      renderLookupBody(updated);
    } catch (e) {
      if (reqId !== lookupReqSeq) return;
      isEnhancingLookup = false;
      C().showToast('補查失敗：' + (C().mapApiError?.(e)?.title || e.message));
      renderLookupBody(baseItem);
    }
  }

  function renderLookupBody(item) {
    currentLookupItem = item;
    const body = document.getElementById('lookup-body');
    if (!body) return;
    const extraHtml = `
      ${item.sourceLayer ? `<div class="text-[10.5px]" style="color:var(--muted);">來源：${C().escapeHtml(item.sourceLayer)}</div>` : ''}
      ${item.isOfflineFallback && !item.zh_def ? `
        <div class="v5-elevated p-2.5 space-y-1.5 text-xs">
          <div style="color:var(--muted);">可選填簡短中文筆記後加入詞庫：</div>
          <input id="lookup-offline-zh" type="text" placeholder="選填：輸入簡短中文釋義"
            class="w-full rounded-xl px-3 py-2 text-xs outline-none" style="background:var(--card);color:var(--fg);" />
        </div>
      ` : ''}
      ${item.needsAIEnhance ? `
        <button onclick="DTReading.enhanceLookupWithAI()" ${isEnhancingLookup ? 'disabled' : ''}
          class="btn-press w-full py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
          style="background:var(--accent-soft);color:var(--accent-hover);">
          ${isEnhancingLookup ? '✨ 正在補查語境與口語平替...' : '✨ AI 語境與口語平替'}
        </button>
      ` : ''}
      <button onclick="DTReading.addLookupUnified()" class="btn-press w-full py-2.5 rounded-xl text-xs font-semibold"
        style="background: var(--accent); color: var(--accent-fg);">
        + 收藏至詞庫（自動歸類${(String(item.pos || '').toLowerCase().includes('idiom') || String(item.pos || '').toLowerCase().includes('phr') || String(item.word || '').trim().includes(' ')) ? '口語語塊' : '單字片語'}）
      </button>
    `;
    body.innerHTML = C().renderVocabCard
      ? C().renderVocabCard(item, { extraHtml })
      : `<div class="space-y-3"><div class="font-en text-xl font-bold">${C().escapeHtml(item.word)}</div>${extraHtml}</div>`;
  }

  function _resolveLookupZh() {
    const existing = currentLookupItem?.zh_def || currentLookupItem?.zhDef || '';
    if (existing) return existing;
    return (document.getElementById('lookup-offline-zh')?.value || '').trim();
  }

  function addLookupUnified() {
    if (!currentLookupItem) return;
    const pos = String(currentLookupItem.pos || '').toLowerCase();
    const isPhrase = pos.includes('idiom') || pos.includes('phr') || pos.includes('chunk') || String(currentLookupItem.word || '').trim().includes(' ');
    if (isPhrase && C().addIdiomVaultItem) {
      saveLookupToIdiomVault();
      document.getElementById('modal-lookup')?.classList.add('hidden');
    } else {
      addLookupToVocab();
    }
  }

  function addLookupToVocab() {
    if (!currentLookupItem) return;
    const finalZhDef = _resolveLookupZh() || '（待補釋義）';
    const payload = C().normalizeVocabPayload ? C().normalizeVocabPayload({
      ...currentLookupItem,
      zhDef: finalZhDef,
      context_sentence: currentLookupCtx || '',
      exampleEn: currentLookupCtx || '',
      track: ctx.getArticle()?.track === 'TOEIC' ? 'TOEIC' : 'IELTS',
      register: '通用'
    }, 'reading') : {
      word: currentLookupItem.word,
      pos: currentLookupItem.pos || 'vocab',
      level: currentLookupItem.level || 'B2',
      zhDef: finalZhDef,
      enDef: currentLookupItem.en_def || currentLookupItem.enDef || '',
      collocation: currentLookupItem.collocation_chunk || currentLookupItem.collocation || '',
      register_contrast: currentLookupItem.register_contrast || '',
      context_sentence: currentLookupCtx || '',
      exampleEn: currentLookupCtx || '',
      track: ctx.getArticle()?.track === 'TOEIC' ? 'TOEIC' : 'IELTS',
      register: '通用'
    };
    const res = C().addWordsWithDedup([payload], C().getState().dayNumber, { source: 'reading' });
    C().showToast(
      res.added.length
        ? `已加入「${currentLookupItem.word}」到實戰收藏！`
        : (res.merged?.length ? `✨ 已將「${currentLookupItem.word}」標記為實戰收藏（保留原進度）` : '詞庫裡已經有這個字囉')
    );
    document.getElementById('modal-lookup')?.classList.add('hidden');
  }

  function saveLookupToIdiomVault() {
    if (!currentLookupItem || !C().addIdiomVaultItem) return;
    const finalZh = _resolveLookupZh();
    const res = C().addIdiomVaultItem({
      word: currentLookupItem.word,
      lemma: currentLookupItem.lemma,
      pos: currentLookupItem.pos || 'phr.',
      level: currentLookupItem.level || ctx.getArticle()?.level || 'B2',
      zh_def: finalZh,
      register_contrast: currentLookupItem.register_contrast || '',
      collocation_chunk: currentLookupItem.collocation_chunk || currentLookupItem.collocation || '',
      source: `精讀 · ${ctx.getArticle()?.title || ''}`
    });
    C().showToast(res.added ? `✨ 已將「${currentLookupItem.word}」收藏至口語語塊庫！` : '此語塊已在口語語塊庫中');
    renderLookupBody(finalZh ? { ...currentLookupItem, zh_def: finalZh } : currentLookupItem);
  }

  function pickEnglishSystemVoice() {
    if (typeof window === 'undefined' || !window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    const targetLang = (ctx.getArticle()?.meta_tags?.voice_locales?.[0] || 'en-US').toLowerCase();
    const noisyRe = /espeak|festival|mbrola|eloquence|albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|junior|kathy|organ|princess|ralph|trinoids|whisper|zarvox|fred|superstar|wobble/i;
    const cleanEn = voices.filter(v => /^en[-_]/i.test(v.lang) && !noisyRe.test(v.name));
    return cleanEn.find(v => v.lang.toLowerCase().startsWith(targetLang))
      || cleanEn.find(v => /samantha|daniel|karen|alex|google/i.test(v.name))
      || cleanEn[0]
      || voices.find(v => /^en/i.test(v.lang))
      || null;
  }

  function speakSentenceAt(idx) {
    if (!ttsReaderActive || !ctx.getArticle()?.sentences?.length) return;
    if (idx >= ctx.getArticle().sentences.length) {
      stopSystemReader();
      ctx.render();
      return;
    }
    const myEpoch = ++ttsReaderEpoch;
    const s = ctx.getArticle().sentences[idx];
    const text = (s.chunks || []).join(' ').trim();
    if (!text) {
      speakSentenceAt(idx + 1);
      return;
    }
    ttsReaderIdx = idx;
    ctx.render();
    setTimeout(() => {
      document.getElementById(`rd-sent-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 30);

    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      stopSystemReader();
      C().showToast('此瀏覽器不支援系統語音朗讀');
      ctx.render();
      return;
    }
    try { synth.cancel(); } catch (e) {}
    const utter = new SpeechSynthesisUtterance(text);
    activeReaderUtterance = utter;
    if (!ttsReaderVoice) ttsReaderVoice = pickEnglishSystemVoice();
    if (ttsReaderVoice) {
      utter.voice = ttsReaderVoice;
      utter.lang = ttsReaderVoice.lang;
    } else {
      utter.lang = ctx.getArticle()?.meta_tags?.voice_locales?.[0] || 'en-US';
    }
    utter.rate = ttsReaderRate;
    utter.onend = () => {
      if (myEpoch !== ttsReaderEpoch || !ttsReaderActive || ttsReaderPaused) return;
      ttsReaderTimer = setTimeout(() => {
        if (myEpoch === ttsReaderEpoch && ttsReaderActive && !ttsReaderPaused) speakSentenceAt(idx + 1);
      }, 360);
    };
    utter.onerror = () => {
      if (myEpoch !== ttsReaderEpoch || !ttsReaderActive) return;
      stopSystemReader();
      ctx.render();
    };
    synth.speak(utter);
  }

  function toggleSystemReader() {
    if (ttsReaderActive) {
      stopSystemReader();
      ctx.render();
      return;
    }
    if (!ctx.getArticle()?.sentences?.length) return;
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      C().showToast('此瀏覽器不支援系統語音朗讀');
      return;
    }
    ttsReaderActive = true;
    ttsReaderPaused = false;
    ttsReaderVoice = pickEnglishSystemVoice();
    const synth = window.speechSynthesis;
    if (!ttsReaderVoice && typeof synth.addEventListener === 'function') {
      const onVoices = () => {
        if (!ttsReaderVoice) ttsReaderVoice = pickEnglishSystemVoice();
      };
      synth.addEventListener('voiceschanged', onVoices, { once: true });
    }
    speakSentenceAt(0);
  }

  function toggleSystemReaderPause() {
    if (!ttsReaderActive || !window.speechSynthesis) return;
    if (ttsReaderPaused) {
      ttsReaderPaused = false;
      speakSentenceAt(Math.max(0, ttsReaderIdx));
    } else {
      ttsReaderPaused = true;
      ttsReaderEpoch += 1;
      activeReaderUtterance = null;
      if (ttsReaderTimer) { clearTimeout(ttsReaderTimer); ttsReaderTimer = null; }
      try { window.speechSynthesis.cancel(); } catch (e) {}
      ctx.render();
    }
  }

  function setSystemReaderRate(r) {
    ttsReaderRate = Number(r) === 0.85 ? 0.85 : 1.0;
    if (ttsReaderActive && !ttsReaderPaused && ttsReaderIdx >= 0) {
      speakSentenceAt(ttsReaderIdx);
    } else {
      ctx.render();
    }
  }

  return {
    stopSystemReader,
    getReaderState,
    getLookupState,
    lookupWord,
    enhanceLookupWithAI,
    renderLookupBody,
    addLookupUnified,
    addLookupToVocab,
    saveLookupToIdiomVault,
    pickEnglishSystemVoice,
    speakSentenceAt,
    toggleSystemReader,
    toggleSystemReaderPause,
    setSystemReaderRate
  };
};
