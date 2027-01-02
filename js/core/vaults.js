/* ============================================================================
   Core Sub-Module: Dual Vaults (Grammar + Idiom) & Shadowing Check
   Registers on window.__DTCoreModules.vaults
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};
window.__DTCoreModules.vaults = (deps) => {
  const {
    getTodayStr, normalizeKey, normalizeVocabPayload, addDays, pickRandom,
    showToast, incrementSpoken, isValidGrammarId, calcKeywordOverlap, setGrammarNodeBlindspot,
    addWordsWithDedup, addSentenceFix, escapeRegex
  } = deps;
  const getActiveV = () => window.DTVoice;

  /* ---- Dual Vaults (dt_grammar_vault + dt_idiom_vault) & Zero-Cost Shadowing ---- */
  const GRAMMAR_VAULT_KEY = 'dt_grammar_vault';
  const IDIOM_VAULT_KEY = 'dt_idiom_vault';

  const GRAMMAR_VAULT_TAGS = [
    '#轉折與對比',
    '#因果與條件假設',
    '#分詞與名詞化精簡',
    '#語氣與情態分寸',
    '#時態與完成式時間軸',
    '#強調與平行結構'
  ];

  const IDIOM_VAULT_TAGS = [
    '#高頻動詞片語',
    '#立場與接話反應',
    '#習慣用語與比喻',
    '#程度與狀態形容語塊',
    '#介係詞固定搭配'
  ];

  function inferGrammarVaultTag(rawTag, text = '') {
    const t = String(rawTag || '').trim();
    if (GRAMMAR_VAULT_TAGS.includes(t)) return t;
    const all = `${t} ${text}`.toLowerCase();
    if (/轉折|對比|讓步|while|although|though|despite|whereas|however/.test(all)) return '#轉折與對比';
    if (/因果|條件|假設|if |were |had |unless|because|since |due to|result/.test(all)) return '#因果與條件假設';
    if (/分詞|名詞化|v-ing|p\.p\.|having |關係|which|who/.test(all)) return '#分詞與名詞化精簡';
    if (/語氣|情態|禮貌|委婉|would|could|might|should|to be fair/.test(all)) return '#語氣與情態分寸';
    if (/時態|完成|have |had |will have|since|for the past|by the time/.test(all)) return '#時態與完成式時間軸';
    if (/強調|平行|倒裝|not only|neither|what |it is .* that/.test(all)) return '#強調與平行結構';
    return '#轉折與對比';
  }

  function inferIdiomVaultTag(rawTag, text = '', pos = '') {
    const t = String(rawTag || '').trim();
    if (IDIOM_VAULT_TAGS.includes(t)) return t;
    const all = `${t} ${text} ${pos}`.toLowerCase();
    if (/phr\.?\s*v|up|out|off|down|on|away|back|over|pan out|cater|dump|bail|figure|catch|throw|track|come down/.test(all)) return '#高頻動詞片語';
    if (/反應|立場|接話|to be fair|honestly|no way|good catch|i reckon|take you up/.test(all)) return '#立場與接話反應';
    if (/idiom|比喻|慣用|double-edged|toll|runaround|nightmare|trade-off|elephant/.test(all)) return '#習慣用語與比喻';
    if (/adj|程度|狀態|knackered|swamped|hefty|unscrupulous|wrecked|exhausted|pricey/.test(all)) return '#程度與狀態形容語塊';
    if (/介係詞|搭配|in |at |on |for |with |by |from |to /.test(all)) return '#介係詞固定搭配';
    return '#高頻動詞片語';
  }

  function loadVault(storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveVault(storageKey, list) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(list));
    } catch (e) {}
  }

  function getGrammarVault() {
    return loadVault(GRAMMAR_VAULT_KEY);
  }

  function hasGrammarVaultItem(keyText, altFormula = '') {
    const nk = normalizeKey(keyText);
    const nf = normalizeKey(altFormula);
    if (!nk && !nf) return false;
    return getGrammarVault().some(x => {
      const xo = normalizeKey(x.original_sentence);
      const xf = normalizeKey(x.formula);
      return (nk && (xo === nk || xf === nk)) || (nf && (xo === nf || xf === nf));
    });
  }

  const SRS_INTERVALS = [1, 3, 7, 14, 30];

  function addGrammarVaultItem(raw) {
    if (!raw || typeof raw !== 'object') return { added: false };
    const list = getGrammarVault();
    const orig = String(raw.original_sentence || '').trim();
    const form = String(raw.formula || raw.pattern || '').trim();
    const nk = normalizeKey(orig || form);
    const nf = normalizeKey(form);
    if (!nk && !nf) return { added: false };
    if (list.some(x => {
      const xo = normalizeKey(x.original_sentence);
      const xf = normalizeKey(x.formula);
      return (nk && (xo === nk || xf === nk)) || (nf && xf === nf);
    })) {
      return { added: false, duplicate: true };
    }
    const today = getTodayStr();
    const rawNodeId = String(raw.grammar_node_id || raw.grammarNodeId || '').trim().toUpperCase();
    const validNodeId = isValidGrammarId(rawNodeId) ? rawNodeId : '';
    const item = {
      id: 'gv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      tag: inferGrammarVaultTag(raw.tag || raw.grammar_tag, `${raw.formula || ''} ${raw.original_sentence || ''}`),
      grammar_node_id: validNodeId,
      formula: String(raw.formula || raw.pattern || '').trim(),
      original_sentence: String(raw.original_sentence || '').trim(),
      basic_version: String(raw.basic_version || raw.core_trunk_en || '').trim(),
      why_used_zh: String(raw.why_used_zh || raw.grammar_tip_zh || '').trim(),
      anti_literal_tip_zh: String(raw.anti_literal_tip_zh || raw.grammar_tip_zh || '').trim(),
      portable_examples: Array.isArray(raw.portable_examples) && raw.portable_examples.length
        ? raw.portable_examples
        : (Array.isArray(raw.real_life_examples) ? raw.real_life_examples : (Array.isArray(raw.examples) ? raw.examples : [])),
      source: String(raw.source || '精讀').trim(),
      srsBox: 0,
      nextReview: addDays(today, 1),
      createdAt: today,
      updatedAt: Date.now()
    };
    list.unshift(item);
    saveVault(GRAMMAR_VAULT_KEY, list);
    return { added: true, item };
  }

  function reviewGrammarVaultItem(id, passed) {
    const list = getGrammarVault();
    const item = list.find(x => x.id === id);
    if (!item) return null;
    const today = getTodayStr();
    if (passed) {
      item.srsBox = Math.min(4, (item.srsBox || 0) + 1);
      item.nextReview = addDays(today, SRS_INTERVALS[item.srsBox] || 7);
    } else {
      item.srsBox = 0;
      item.nextReview = today;
    }
    item.updatedAt = Date.now();
    saveVault(GRAMMAR_VAULT_KEY, list);
    return item;
  }

  function removeGrammarVaultItem(id) {
    const list = getGrammarVault().filter(x => x.id !== id);
    saveVault(GRAMMAR_VAULT_KEY, list);
  }

  function pickFamiliarGrammarItem() {
    const list = getGrammarVault();
    if (!list.length) return null;
    const today = getTodayStr();
    const due = list.filter(x => !x.nextReview || x.nextReview <= today);
    return pickRandom(due.length ? due : list, 1)[0] || null;
  }

  function getIdiomVault() {
    return loadVault(IDIOM_VAULT_KEY);
  }

  function hasIdiomVaultItem(phrase) {
    const nk = normalizeKey(phrase);
    if (!nk) return false;
    return getIdiomVault().some(x => normalizeKey(x.word || x.phrase) === nk);
  }

  function addIdiomVaultItem(raw) {
    const norm = normalizeVocabPayload(raw, '精讀');
    if (!norm) return { added: false };
    const word = norm.word;
    const nk = norm.normKey;
    const list = getIdiomVault();
    if (list.some(x => normalizeKey(x.word || x.phrase) === nk)) {
      return { added: false, duplicate: true };
    }
    const today = getTodayStr();
    const item = {
      id: 'iv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      word,
      lemma: norm.lemma,
      pos: String(raw.pos || 'phr.').trim(),
      level: norm.level,
      tag: inferIdiomVaultTag(raw.tag, `${word} ${norm.zh_def || ''}`, raw.pos || ''),
      zh_def: norm.zh_def,
      register_contrast: norm.register_contrast,
      collocation_chunk: norm.collocation_chunk,
      anti_literal_tip_zh: String(raw.anti_literal_tip_zh || '').trim(),
      portable_examples: Array.isArray(raw.portable_examples) ? raw.portable_examples : [],
      source: String(raw.source || '精讀').trim(),
      srsBox: 0,
      nextReview: addDays(today, 1),
      createdAt: today,
      updatedAt: Date.now()
    };
    list.unshift(item);
    saveVault(IDIOM_VAULT_KEY, list);
    return { added: true, item };
  }

  function reviewIdiomVaultItem(id, passed) {
    const list = getIdiomVault();
    const item = list.find(x => x.id === id);
    if (!item) return null;
    const today = getTodayStr();
    if (passed) {
      item.srsBox = Math.min(4, (item.srsBox || 0) + 1);
      item.nextReview = addDays(today, SRS_INTERVALS[item.srsBox] || 7);
    } else {
      item.srsBox = 0;
      item.nextReview = today;
    }
    item.updatedAt = Date.now();
    saveVault(IDIOM_VAULT_KEY, list);
    return item;
  }

  function removeIdiomVaultItem(id) {
    const list = getIdiomVault().filter(x => x.id !== id);
    saveVault(IDIOM_VAULT_KEY, list);
  }

  function pickDueIdiomItems(count = 2) {
    const list = getIdiomVault();
    if (!list.length) return [];
    const today = getTodayStr();
    const due = list.filter(x => !x.nextReview || x.nextReview <= today);
    const pool = due.length >= count ? due : [...due, ...list.filter(x => !due.includes(x))];
    return pickRandom(pool, Math.min(count, pool.length));
  }

  function pickFamiliarIdiomItem() {
    const items = pickDueIdiomItems(1);
    return items[0] || null;
  }

  function shadowCheckSentence(btnEl, targetEn, opts = {}) {
    const target = String(targetEn || '').trim();
    const V = window.DTVoice;
    if (!target || (!V?.startGeminiMic && !V?.startMic)) {
      showToast('瀏覽器不支援語音辨識');
      return;
    }
    if (btnEl) {
      btnEl.textContent = '🔴 聆聽...';
      btnEl.style.color = 'var(--error)';
    }
    const micStarter = V.startGeminiMic || V.startMic;
    micStarter({
      expectedEn: target,
      maxMs: 10000,
      onStart: () => {
        if (btnEl) btnEl.textContent = '🔴 請跟讀...';
      },
      onTranscribing: () => {
        if (btnEl) {
          btnEl.textContent = '⏳ 比對中...';
          btnEl.style.color = 'var(--accent-hover)';
        }
      },
      onResult: (transcript, meta) => {
        const diff = V.diffTranscript ? V.diffTranscript(target, transcript) : null;
        const score = diff ? diff.score : calcKeywordOverlap(transcript, target);
        if (btnEl?.parentElement) {
          let mirrorEl = btnEl.parentElement.parentElement?.querySelector('.dt-shadow-mirror');
          if (!mirrorEl && btnEl.parentElement.parentElement) {
            mirrorEl = document.createElement('div');
            mirrorEl.className = 'dt-shadow-mirror mt-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-en leading-relaxed';
            mirrorEl.style.cssText = 'background:var(--card);border:1px solid var(--border);';
            btnEl.parentElement.parentElement.appendChild(mirrorEl);
          }
          if (mirrorEl && diff) {
            const engTag = meta?.engine === 'gemini-transcribe-1' ? 'Transcribe 1' : '系統辨識';
            mirrorEl.innerHTML = `<span class="text-[10px] mr-1.5" style="color:var(--muted);">🪞 ${engTag} (${Math.round(score * 100)}%):</span>${diff.html}`;
          }
        }
        if (score >= 0.55) {
          incrementSpoken(1);
          if (btnEl) {
            btnEl.textContent = '✓ 跟讀通過';
            btnEl.style.background = 'var(--success-bg)';
            btnEl.style.color = 'var(--success)';
          }
          showToast(`🎙️ 跟讀通過（吻合 ${Math.round(score * 100)}%，開口 +1）`);
        } else {
          if (opts.nodeId) setGrammarNodeBlindspot(opts.nodeId, true);
          if (btnEl) {
            btnEl.textContent = '🎙️ 再試一次';
            btnEl.style.color = 'var(--warning)';
          }
          showToast(`辨識到：「${String(transcript).slice(0, 36)}」紅字為漏唸／模糊處`);
        }
      },
      onError: () => {
        if (btnEl) {
          btnEl.textContent = '🎙️ 跟讀';
          btnEl.style.color = 'var(--fg-soft)';
        }
      },
      onEnd: () => {
        if (btnEl && (btnEl.textContent.includes('聆聽') || btnEl.textContent.includes('請跟讀') || btnEl.textContent.includes('比對中'))) {
          btnEl.textContent = '🎙️ 跟讀';
          btnEl.style.color = 'var(--fg-soft)';
        }
      }
    });
  }

  // Unified collection entry point across words, sentence fixes, grammar/idiom vaults, and ChunkSRS
  function collectToVault(target, payload = {}) {
    if (!payload || typeof payload !== 'object') return { added: false, reason: 'invalid_payload' };
    if (target === 'word') return addWordsWithDedup([payload], payload.source || 'manual');
    if (target === 'sentence') return addSentenceFix(payload);
    if (target === 'grammar') return addGrammarVaultItem(payload);
    if (target === 'idiom') return addIdiomVaultItem(payload);
    if (target === 'chunk_srs') {
      const srs = window.DTChunkSRS;
      if (!srs?.addCard) return { added: false, reason: 'srs_unavailable' };
      const answerEn = String(payload.answer_en || payload.correct_en || payload.chunk || '').trim();
      const frontZh = String(payload.front_zh || payload.prompt_zh || payload.zh || '').trim() || '重點表達記憶卡';
      let clozeEn = String(payload.cloze_en || '').trim();
      if (!clozeEn) {
        const ctx = String(payload.context_sentence || '').trim();
        if (ctx && answerEn) {
          const rx = new RegExp(escapeRegex(answerEn), 'i');
          clozeEn = rx.test(ctx) ? ctx.replace(rx, '_____') : `${ctx} (_____)`;
        } else {
          clozeEn = '_____';
        }
      }
      return srs.addCard({ ...payload, front_zh: frontZh, cloze_en: clozeEn, answer_en: answerEn });
    }
    return { added: false, reason: 'unknown_target' };
  }

  return {
    GRAMMAR_VAULT_TAGS, IDIOM_VAULT_TAGS, inferGrammarVaultTag, inferIdiomVaultTag,
    getGrammarVault, hasGrammarVaultItem, addGrammarVaultItem, reviewGrammarVaultItem,
    removeGrammarVaultItem, pickFamiliarGrammarItem,
    getIdiomVault, hasIdiomVaultItem, addIdiomVaultItem, reviewIdiomVaultItem,
    removeIdiomVaultItem, pickDueIdiomItems, pickFamiliarIdiomItem, shadowCheckSentence,
    collectToVault
  };
};
