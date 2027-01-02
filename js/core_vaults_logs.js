/* ============================================================================
   DTCore Sub-module: vaultsLogs — Dual Vaults, Shadowing & v6.1+ Logs / Quota
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};
window.__DTCoreModules.vaultsLogs = (deps) => {
  const {
    ERROR_LOG_KEY,
    CHUNK_SRS_KEY,
    INPUT_LOG_KEY,
    OUTPUT_LOG_KEY,
    getState,
    saveState,
    getTodayStr,
    normalizeKey,
    normalizeVocabPayload,
    addDays,
    pickRandom,
    safeStorageGet,
    safeStorageSet,
    showToast,
    incrementSpoken,
    getGrammarNodeById,
    isValidGrammarId,
    resolveGrammarIdFromTagOrText,
    calcKeywordOverlap,
    setGrammarNodeBlindspot,
    storageAdapter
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

  /* ============================================================================
     v6.1+ Storage Base (D1 / D2): dt_error_log, dt_chunk_srs, dt_input_log, dt_output_log
     ============================================================================ */
  function safeReadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) { return fallback; }
  }

  function safeWriteJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) { return false; }
  }

  function getErrorLog() {
    const data = safeReadJson(ERROR_LOG_KEY, { schemaVersion: 1, entries: [] });
    if (!Array.isArray(data.entries)) data.entries = [];
    return { schemaVersion: 1, entries: data.entries };
  }

  function saveErrorLog(log) {
    const clean = { schemaVersion: 1, entries: Array.isArray(log?.entries) ? log.entries : [] };
    return safeWriteJson(ERROR_LOG_KEY, clean);
  }

  function recordErrorLogEntry(input) {
    if (!input || !String(input.wrong_en || '').trim()) return null;
    const log = getErrorLog();
    const today = getTodayStr();
    const rawGid = String(input.grammar_id || input.grammar_tag || '').trim();
    const resolvedGid = rawGid
      ? (isValidGrammarId(rawGid.toUpperCase()) ? rawGid.toUpperCase() : resolveGrammarIdFromTagOrText(rawGid, input.wrong_en || ''))
      : resolveGrammarIdFromTagOrText('', input.wrong_en || '');
    const nk = normalizeKey(input.normKey || `${resolvedGid || 'GEN'} ${input.wrong_en}`);
    let existing = log.entries.find(e => (input.e_id && e.e_id === input.e_id) || e.normKey === nk);
    if (existing) {
      existing.miss_count = Number(existing.miss_count || 0) + 1;
      existing.hit_streak = 0;
      existing.last_seen = today;
      existing.status = 'active';
      existing.recheck_after = null;
      if (input.correct_en) existing.correct_en = String(input.correct_en).trim();
      if (resolvedGid) existing.grammar_id = resolvedGid;
      saveErrorLog(log);
      return existing;
    }
    const entry = {
      e_id: input.e_id || `E-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      kind: ['grammar', 'word', 'collocation', 'strategy'].includes(input.kind) ? input.kind : 'grammar',
      grammar_id: resolvedGid || null,
      trap_type: input.trap_type ? String(input.trap_type).trim() : null,
      q_type: input.q_type ? String(input.q_type).trim() : null,
      normKey: nk,
      wrong_en: String(input.wrong_en || '').trim(),
      correct_en: String(input.correct_en || '').trim(),
      origin: {
        date: input.origin?.date || today,
        module: input.origin?.module || 'grammar',
        ref: input.origin?.ref || ''
      },
      miss_count: Math.max(1, Number(input.miss_count || 1)),
      hit_streak: 0,
      last_seen: today,
      status: 'active',
      recheck_after: null
    };
    log.entries.unshift(entry);
    saveErrorLog(log);
    return entry;
  }

  function recordErrorLogHit(idOrKey, isCorrect) {
    const log = getErrorLog();
    const today = getTodayStr();
    const targetKey = normalizeKey(idOrKey);
    const entry = log.entries.find(e => e.e_id === idOrKey || e.normKey === targetKey);
    if (!entry) return null;
    entry.last_seen = today;
    if (isCorrect) {
      entry.hit_streak = Number(entry.hit_streak || 0) + 1;
      if (entry.hit_streak >= 3) {
        entry.status = 'mastered';
        entry.recheck_after = addDays(today, 30);
      }
    } else {
      entry.miss_count = Number(entry.miss_count || 0) + 1;
      entry.hit_streak = 0;
      entry.status = 'active';
      entry.recheck_after = null;
    }
    saveErrorLog(log);
    return entry;
  }

  let _chunkSrsOverflowCache = null;

  function _dedupChunkCards(head, overflow) {
    const out = [];
    const seen = new Set();
    for (const c of [...(Array.isArray(head) ? head : []), ...(Array.isArray(overflow) ? overflow : [])]) {
      if (!c || typeof c !== 'object') continue;
      const k = String(c.id || `${c.cloze_en || ''}::${c.answer_en || ''}`).trim();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(c);
    }
    return out;
  }

  function getChunkSrsStore() {
    const data = safeReadJson(CHUNK_SRS_KEY, {
      schemaVersion: 1,
      settings: { new_per_day: 8, max_reviews_per_day: 30 },
      cards: []
    });
    if (!data.settings || typeof data.settings !== 'object') {
      data.settings = { new_per_day: 8, max_reviews_per_day: 30 };
    }
    if (!Array.isArray(data.cards)) data.cards = [];
    const offloaded = Boolean(data.offloaded);
    const cards = (offloaded && Array.isArray(_chunkSrsOverflowCache) && _chunkSrsOverflowCache.length)
      ? _dedupChunkCards(data.cards, _chunkSrsOverflowCache)
      : data.cards;
    return { schemaVersion: 1, settings: data.settings, cards, offloaded };
  }

  async function loadFullChunkSrsStore() {
    const base = getChunkSrsStore();
    if (!base.offloaded) return base;
    let overflow = _chunkSrsOverflowCache;
    if (!Array.isArray(overflow)) {
      try {
        const blob = await storageAdapter.getBlob('dt_chunk_srs_overflow');
        overflow = Array.isArray(blob) ? blob : [];
        _chunkSrsOverflowCache = overflow;
      } catch (e) {
        overflow = [];
      }
    }
    return {
      schemaVersion: 1,
      settings: base.settings,
      cards: _dedupChunkCards(base.cards, overflow),
      offloaded: base.offloaded
    };
  }

  function saveChunkSrsStore(store) {
    const cards = Array.isArray(store?.cards) ? store.cards : [];
    const settings = store?.settings || { new_per_day: 8, max_reviews_per_day: 30 };
    if (cards.length > 2000) {
      const head = cards.slice(0, 2000);
      const overflow = cards.slice(2000);
      _chunkSrsOverflowCache = overflow;
      try { storageAdapter.setBlob('dt_chunk_srs_overflow', overflow); } catch (e) {}
      return safeWriteJson(CHUNK_SRS_KEY, { schemaVersion: 1, settings, cards: head, offloaded: true });
    }
    _chunkSrsOverflowCache = [];
    try { storageAdapter.deleteBlob?.('dt_chunk_srs_overflow'); } catch (e) {}
    return safeWriteJson(CHUNK_SRS_KEY, { schemaVersion: 1, settings, cards, offloaded: false });
  }

  function getInputLog() {
    const data = safeReadJson(INPUT_LOG_KEY, { schemaVersion: 1, entries: [] });
    if (!Array.isArray(data.entries)) data.entries = [];
    return { schemaVersion: 1, entries: data.entries };
  }

  function saveInputLog(log) {
    const clean = { schemaVersion: 1, entries: Array.isArray(log?.entries) ? log.entries : [] };
    return safeWriteJson(INPUT_LOG_KEY, clean);
  }

  function addInputLogEntry(entry) {
    const log = getInputLog();
    const item = {
      id: entry?.id || `in_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      date: entry?.date || getTodayStr(),
      source_id: entry?.source_id || 'custom',
      source_name: entry?.source_name || '',
      url: entry?.url || '',
      type: entry?.type || 'listening',
      accent: entry?.accent || 'mixed',
      level: entry?.level || 'B2',
      minutes: Math.max(1, Number(entry?.minutes || 10)),
      felt_difficulty: ['easy', 'just_right', 'hard'].includes(entry?.felt_difficulty) ? entry.felt_difficulty : 'just_right',
      topic_tags: Array.isArray(entry?.topic_tags) ? entry.topic_tags : [],
      summary_en: String(entry?.summary_en || '').trim(),
      summary_feedback: entry?.summary_feedback || null,
      chunks: Array.isArray(entry?.chunks) ? entry.chunks.slice(0, 2) : []
    };
    log.entries.unshift(item);
    saveInputLog(log);
    return item;
  }

  function getOutputLog() {
    const data = safeReadJson(OUTPUT_LOG_KEY, { schemaVersion: 1, entries: [] });
    if (!Array.isArray(data.entries)) data.entries = [];
    return { schemaVersion: 1, entries: data.entries };
  }

  function saveOutputLog(log) {
    const clean = { schemaVersion: 1, entries: Array.isArray(log?.entries) ? log.entries : [] };
    return safeWriteJson(OUTPUT_LOG_KEY, clean);
  }

  function addOutputLogEntry(entry) {
    const log = getOutputLog();
    const item = {
      id: entry?.id || `out_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      date: entry?.date || getTodayStr(),
      ...entry
    };
    log.entries.unshift(item);
    saveOutputLog(log);
    return item;
  }

  function mergeErrorLogData(localLog, incomingLog) {
    const base = { schemaVersion: 1, entries: Array.isArray(localLog?.entries) ? JSON.parse(JSON.stringify(localLog.entries)) : [] };
    const inc = Array.isArray(incomingLog?.entries) ? incomingLog.entries : [];
    const byKey = new Map();
    base.entries.forEach((e, i) => {
      if (e?.e_id) byKey.set(e.e_id, i);
      if (e?.normKey) byKey.set(`nk:${e.normKey}`, i);
    });
    let added = 0;
    inc.forEach(item => {
      if (!item || typeof item !== 'object') return;
      const idx = (item.e_id && byKey.has(item.e_id))
        ? byKey.get(item.e_id)
        : (item.normKey && byKey.has(`nk:${item.normKey}`) ? byKey.get(`nk:${item.normKey}`) : -1);
      if (idx === -1) {
        const copy = JSON.parse(JSON.stringify(item));
        const ni = base.entries.length;
        base.entries.push(copy);
        if (copy.e_id) byKey.set(copy.e_id, ni);
        if (copy.normKey) byKey.set(`nk:${copy.normKey}`, ni);
        added++;
      } else {
        const cur = base.entries[idx];
        cur.miss_count = Math.max(Number(cur.miss_count || 0), Number(item.miss_count || 0));
        if (String(item.last_seen || '') > String(cur.last_seen || '')) {
          cur.last_seen = item.last_seen;
          cur.hit_streak = Number(item.hit_streak || 0);
          cur.status = item.status || cur.status;
          cur.recheck_after = item.recheck_after ?? cur.recheck_after;
        }
      }
    });
    return { data: base, added };
  }

  function mergeChunkSrsData(localStore, incomingStore, schedOnly = false) {
    const base = {
      schemaVersion: 1,
      settings: localStore?.settings || incomingStore?.settings || { new_per_day: 8, max_reviews_per_day: 30 },
      cards: Array.isArray(localStore?.cards) ? JSON.parse(JSON.stringify(localStore.cards)) : []
    };
    const incCards = Array.isArray(incomingStore?.cards) ? incomingStore.cards : [];
    const byId = new Map(base.cards.map((c, i) => [c?.id, i]));
    const lastHistDate = (c) => {
      const h = Array.isArray(c?.history) ? c.history : [];
      if (h.length) return String(h[h.length - 1]?.d || '');
      return String(c?.sched?.last_review || c?.updatedAt || '');
    };
    let added = 0;
    incCards.forEach(ic => {
      if (!ic || !ic.id) return;
      if (!byId.has(ic.id)) {
        if (!schedOnly) {
          byId.set(ic.id, base.cards.length);
          base.cards.push(JSON.parse(JSON.stringify(ic)));
          added++;
        }
      } else {
        const cur = base.cards[byId.get(ic.id)];
        const incD = lastHistDate(ic);
        const curD = lastHistDate(cur);
        if (ic.sched && (!cur.sched || incD > curD)) {
          cur.sched = JSON.parse(JSON.stringify(ic.sched));
        }
        if (Array.isArray(ic.history) && ic.history.length) {
          const hist = Array.isArray(cur.history) ? cur.history : [];
          const seen = new Set(hist.map(h => `${h.d}|${h.g}|${h.ms || 0}`));
          ic.history.forEach(h => {
            const sig = `${h.d}|${h.g}|${h.ms || 0}`;
            if (!seen.has(sig)) {
              hist.push(JSON.parse(JSON.stringify(h)));
              seen.add(sig);
            }
          });
          hist.sort((a, b) => String(a.d || '').localeCompare(String(b.d || '')));
          cur.history = hist;
        }
      }
    });
    return { data: base, added };
  }

  function mergeByIdLog(localLog, incomingLog) {
    const base = { schemaVersion: 1, entries: Array.isArray(localLog?.entries) ? JSON.parse(JSON.stringify(localLog.entries)) : [] };
    const inc = Array.isArray(incomingLog?.entries) ? incomingLog.entries : [];
    const seen = new Set(base.entries.map(e => e?.id).filter(Boolean));
    let added = 0;
    inc.forEach(item => {
      if (!item || !item.id || seen.has(item.id)) return;
      base.entries.push(JSON.parse(JSON.stringify(item)));
      seen.add(item.id);
      added++;
    });
    base.entries.sort((a, b) => String(b?.date || '').localeCompare(String(a?.date || '')));
    return { data: base, added };
  }

  function getAiQuotaStats() {
    const s = getState();
    const today = getTodayStr();
    const month = today.slice(0, 7);
    if (!s.aiQuotaStats || typeof s.aiQuotaStats !== 'object') {
      s.aiQuotaStats = { month, totalCalls: 0, date: today, writingCallsToday: 0, dailyWritingLimit: 2 };
    }
    if (s.aiQuotaStats.month !== month) {
      s.aiQuotaStats.month = month;
      s.aiQuotaStats.totalCalls = 0;
    }
    if (s.aiQuotaStats.date !== today) {
      s.aiQuotaStats.date = today;
      s.aiQuotaStats.writingCallsToday = 0;
    }
    if (!Number.isFinite(Number(s.aiQuotaStats.dailyWritingLimit)) || Number(s.aiQuotaStats.dailyWritingLimit) < 1) {
      s.aiQuotaStats.dailyWritingLimit = 2;
    }
    return s.aiQuotaStats;
  }

  function recordAiCall(kind = 'general') {
    const q = getAiQuotaStats();
    q.totalCalls = Number(q.totalCalls || 0) + 1;
    if (kind === 'writing') {
      q.writingCallsToday = Number(q.writingCallsToday || 0) + 1;
    }
    saveState();
    return q;
  }

  function canRunWritingReview() {
    const q = getAiQuotaStats();
    const used = Number(q.writingCallsToday || 0);
    const limit = Number(q.dailyWritingLimit || 2);
    return { allowed: used < limit, used, limit };
  }

  function setDailyWritingLimit(n) {
    const q = getAiQuotaStats();
    q.dailyWritingLimit = Math.max(1, Math.min(20, Number(n) || 2));
    saveState();
    return q.dailyWritingLimit;
  }

  function getHideEstimatedScore() {
    return Boolean(getState().hideEstimatedScore);
  }

  function setHideEstimatedScore(flag) {
    const s = getState();
    s.hideEstimatedScore = Boolean(flag);
    saveState();
    return s.hideEstimatedScore;
  }

  return {
    GRAMMAR_VAULT_TAGS,
    IDIOM_VAULT_TAGS,
    inferGrammarVaultTag,
    inferIdiomVaultTag,
    getGrammarVault,
    hasGrammarVaultItem,
    addGrammarVaultItem,
    reviewGrammarVaultItem,
    removeGrammarVaultItem,
    pickFamiliarGrammarItem,
    getIdiomVault,
    hasIdiomVaultItem,
    addIdiomVaultItem,
    reviewIdiomVaultItem,
    removeIdiomVaultItem,
    pickDueIdiomItems,
    pickFamiliarIdiomItem,
    shadowCheckSentence,
    safeReadJson,
    safeWriteJson,
    getErrorLog,
    saveErrorLog,
    recordErrorLogEntry,
    recordErrorLogHit,
    getChunkSrsStore,
    loadFullChunkSrsStore,
    saveChunkSrsStore,
    getInputLog,
    saveInputLog,
    addInputLogEntry,
    getOutputLog,
    saveOutputLog,
    addOutputLogEntry,
    mergeErrorLogData,
    mergeChunkSrsData,
    mergeByIdLog,
    getAiQuotaStats,
    recordAiCall,
    canRunWritingReview,
    setDailyWritingLimit,
    getHideEstimatedScore,
    setHideEstimatedScore
  };
};
