/* ============================================================================
   DTCore Sub-module: sync — Backup / Restore / Merge, Static Packs & Gist Sync
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};
window.__DTCoreModules.sync = (deps) => {
  const {
    STORAGE_KEY,
    LOADED_PACKS_KEY,
    GIST_ID_KEY,
    GIST_TOKEN_KEY,
    GIST_LAST_SYNC_KEY,
    GIST_SYNC_FILENAME,
    ERROR_LOG_KEY,
    CHUNK_SRS_KEY,
    INPUT_LOG_KEY,
    OUTPUT_LOG_KEY,
    GRAMMAR_VAULT_KEY,
    IDIOM_VAULT_KEY,
    GRAMMAR_MAP_STATE_KEY,
    GEN_HISTORY_KEY,
    WORD_CACHE_KEY,
    getState,
    setState,
    saveState,
    buildInitialState,
    loadState,
    reloadStateFromStorage,
    getTodayStr,
    addDays,
    normalizeKey,
    normalizeWordStatus,
    stripLegacySrsFields,
    makeWordRecord,
    makeSentenceFixRecord,
    getDailyCounts,
    getLearningDashboardStats,
    getGrammarWeaknessStats,
    getGrammarMasteryStats,
    getGrammarMapState,
    getGrammarMapSummary,
    getGrammarNodeById,
    getActiveGrammarMission,
    getGrammarVault,
    getIdiomVault,
    getErrorLog,
    saveErrorLog,
    getChunkSrsStore,
    loadFullChunkSrsStore,
    saveChunkSrsStore,
    getInputLog,
    saveInputLog,
    getOutputLog,
    saveOutputLog,
    mergeErrorLogData,
    mergeChunkSrsData,
    mergeByIdLog,
    getGenHistory,
    recordGenHistory,
    getWordCacheItem,
    getLoadedPackIdsLocal,
    safeStorageGet,
    safeStorageSet,
    safeStorageRemove,
    loadRecentHistoryData,
    saveIdbHistoryPatch,
    offloadHeavyHistoryToIDB,
    openDataDB,
    storageAdapter,
    getIsSyncingGist,
    setIsSyncingGist,
    getIsRestoringFromSync,
    setIsRestoringFromSync,
    isGistAutoSyncDue,
    stampChangedWordStatuses,
    getWeekendState,
    renderGlobalMetrics,
    showToast
  } = deps;

  async function buildBackupPayload(opts = {}) {
    const syncMode = Boolean(opts.syncMode);
    const s = getState();
    const nowIso = new Date().toISOString();
    if (!syncMode) {
      s.lastBackupAt = getTodayStr();
      s.lastBackupTime = nowIso;
      saveState();
    }
    const readJsonKey = (k, fallback) => {
      try {
        const raw = localStorage.getItem(k);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    };

    const stateCopy = JSON.parse(JSON.stringify(s));
    stateCopy.lookupCache = {};
    if (syncMode) {
      const limits = window.DTConfig?.get('API_TUNING.sync.maxSyncedHistory') || { reading: 12, listening: 6, drama: 6, speaking: 8 };
      ['reading', 'listening', 'drama', 'speaking'].forEach((k) => {
        const list = Array.isArray(stateCopy.recentHistory?.[k]) ? stateCopy.recentHistory[k] : [];
        const pinned = list.filter(x => x.pinned);
        const unpinned = list.filter(x => !x.pinned);
        const cap = Number(limits[k]) || 8;
        stateCopy.recentHistory[k] = [...pinned, ...unpinned.slice(0, Math.max(0, cap - pinned.length))];
      });
    }

    if (Array.isArray(stateCopy.words)) {
      stateCopy.words = stateCopy.words.map(stripLegacySrsFields);
    }
    const idbBlobs = {};
    const allRecs = ['reading', 'listening', 'drama', 'speaking']
      .flatMap(k => Array.isArray(stateCopy.recentHistory?.[k]) ? stateCopy.recentHistory[k] : []);
    for (const rec of allRecs) {
      if (rec?.idbKey) {
        const val = await storageAdapter.getBlob(rec.idbKey);
        if (val !== null) idbBlobs[rec.idbKey] = val;
      }
    }
    const drillIndex = Array.isArray(stateCopy.grammarDrillsIndex) ? stateCopy.grammarDrillsIndex : [];
    for (const drillRec of drillIndex) {
      if (drillRec?.idbKey && !idbBlobs[drillRec.idbKey]) {
        const val = await storageAdapter.getBlob(drillRec.idbKey);
        if (val !== null) idbBlobs[drillRec.idbKey] = val;
      }
    }
    const fullChunkSrs = loadFullChunkSrsStore ? await loadFullChunkSrsStore() : getChunkSrsStore();
    return {
      _backupFormat: 'dt_english_os_v6',
      _exportedAt: nowIso,
      ...stateCopy,
      _vaults: {
        dt_idiom_vault: readJsonKey(IDIOM_VAULT_KEY, []),
        dt_grammar_vault: readJsonKey(GRAMMAR_VAULT_KEY, []),
        dt_grammar_map_state: readJsonKey(GRAMMAR_MAP_STATE_KEY, {}),
        dt_gen_history: readJsonKey(GEN_HISTORY_KEY, {}),
        dt_error_log: getErrorLog(),
        dt_chunk_srs: fullChunkSrs,
        dt_input_log: getInputLog(),
        dt_output_log: getOutputLog(),
        dt_exam_strategy_v1: window.DTStrategy?.getStore ? window.DTStrategy.getStore() : null
      },
      _idbBlobs: idbBlobs
    };
  }

  async function restoreBackupPayload(parsed, opts = {}) {
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.words)) {
      throw new Error('備份檔格式不正確');
    }
    const prevRestore = getIsRestoringFromSync();
    setIsRestoringFromSync(true);
    const snapshotKeys = [
      STORAGE_KEY, IDIOM_VAULT_KEY, GRAMMAR_VAULT_KEY, GRAMMAR_MAP_STATE_KEY,
      GEN_HISTORY_KEY, ERROR_LOG_KEY, CHUNK_SRS_KEY, INPUT_LOG_KEY, OUTPUT_LOG_KEY,
      'dt_exam_strategy_v1'
    ];
    const snapshot = new Map();
    for (const k of snapshotKeys) {
      try { snapshot.set(k, localStorage.getItem(k)); } catch (e) { snapshot.set(k, null); }
    }
    const rollback = () => {
      for (const [k, prevVal] of snapshot.entries()) {
        try {
          if (prevVal === null || prevVal === undefined) localStorage.removeItem(k);
          else localStorage.setItem(k, prevVal);
        } catch (e) {}
      }
    };
    try {
      const clone = JSON.parse(JSON.stringify(parsed));
      const vaults = clone._vaults && typeof clone._vaults === 'object' ? clone._vaults : null;
      const idbBlobs = clone._idbBlobs && typeof clone._idbBlobs === 'object' ? clone._idbBlobs : null;
      delete clone._vaults;
      delete clone._idbBlobs;
      delete clone._coachConfig;
      delete clone._backupFormat;
      delete clone._exportedAt;
      if (Array.isArray(clone.words)) {
        clone.words = clone.words.map(stripLegacySrsFields);
      }
      if (!clone.weekendState && vaults?.dt_weekend_state_v1 && typeof vaults.dt_weekend_state_v1 === 'object') {
        clone.weekendState = vaults.dt_weekend_state_v1;
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clone));
        if (vaults) {
          if (Array.isArray(vaults.dt_idiom_vault)) {
            localStorage.setItem(IDIOM_VAULT_KEY, JSON.stringify(vaults.dt_idiom_vault));
          }
          if (Array.isArray(vaults.dt_grammar_vault)) {
            localStorage.setItem(GRAMMAR_VAULT_KEY, JSON.stringify(vaults.dt_grammar_vault));
          }
          if (vaults.dt_grammar_map_state && typeof vaults.dt_grammar_map_state === 'object' && !Array.isArray(vaults.dt_grammar_map_state)) {
            localStorage.setItem(GRAMMAR_MAP_STATE_KEY, JSON.stringify(vaults.dt_grammar_map_state));
          }
          if (vaults.dt_gen_history && typeof vaults.dt_gen_history === 'object' && !Array.isArray(vaults.dt_gen_history)) {
            localStorage.setItem(GEN_HISTORY_KEY, JSON.stringify(vaults.dt_gen_history));
          }
          if (vaults.dt_error_log && typeof vaults.dt_error_log === 'object') {
            if (saveErrorLog(vaults.dt_error_log) === false) throw new Error('QuotaExceededError');
          }
          if (vaults.dt_chunk_srs && typeof vaults.dt_chunk_srs === 'object') {
            if (saveChunkSrsStore(vaults.dt_chunk_srs) === false) throw new Error('QuotaExceededError');
          }
          if (vaults.dt_input_log && typeof vaults.dt_input_log === 'object') {
            if (saveInputLog(vaults.dt_input_log) === false) throw new Error('QuotaExceededError');
          }
          if (vaults.dt_output_log && typeof vaults.dt_output_log === 'object') {
            if (saveOutputLog(vaults.dt_output_log) === false) throw new Error('QuotaExceededError');
          }
          if (vaults.dt_exam_strategy_v1 && typeof vaults.dt_exam_strategy_v1 === 'object' && window.DTStrategy?.saveStore) {
            window.DTStrategy.saveStore(vaults.dt_exam_strategy_v1);
          }
        }
      } catch (err) {
        rollback();
        const isQuota = err?.name === 'QuotaExceededError' || /quota/i.test(String(err?.message || ''));
        throw new Error(isQuota ? '還原失敗：瀏覽器儲存空間不足，已自動回滾原本進度。' : `還原失敗（已回滾）：${err?.message || err}`);
      }
      if (idbBlobs) {
        const tasks = Object.keys(idbBlobs).map(k => (idbBlobs[k] != null ? storageAdapter.setBlob(k, idbBlobs[k]) : Promise.resolve()));
        if (opts.awaitBlobs) await Promise.all(tasks);
      }
    } finally {
      setIsRestoringFromSync(prevRestore);
    }
  }

  async function mergeBackupPayload(parsed) {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('備份檔格式不正確');
    }
    const s = getState();
    const added = {
      words: 0, reading: 0, listening: 0, drama: 0, speaking: 0,
      blobs: 0, customMission: 0, errorLog: 0, chunkSrs: 0, inputLog: 0, outputLog: 0,
      strategy: 0, grammarVault: 0, idiomVault: 0, grammarMap: 0, genHistory: 0
    };

    // 1. Merge words (dedup by normKey or lowercased word; preserve existing progress)
    if (Array.isArray(parsed.words)) {
      if (!Array.isArray(s.words)) s.words = [];
      const getWordKey = (w) => String(w?.normKey || String(w?.word || '').toLowerCase().trim()).trim();
      const existingWordKeys = new Set(s.words.map(getWordKey).filter(Boolean));
      for (const w of parsed.words) {
        if (!w || typeof w !== 'object') continue;
        const key = getWordKey(w);
        if (!key || existingWordKeys.has(key)) continue;
        const copy = stripLegacySrsFields(JSON.parse(JSON.stringify(w)));
        if (!copy.normKey) copy.normKey = key;
        s.words.push(copy);
        existingWordKeys.add(key);
        added.words++;
      }
    }

    // 2. Merge recentHistory (reading, listening, drama, speaking; dedup by item.id)
    if (parsed.recentHistory && typeof parsed.recentHistory === 'object') {
      if (!s.recentHistory || typeof s.recentHistory !== 'object') s.recentHistory = {};
      for (const mod of ['reading', 'listening', 'drama', 'speaking']) {
        const incoming = parsed.recentHistory[mod];
        if (!Array.isArray(incoming) || !incoming.length) continue;
        if (!Array.isArray(s.recentHistory[mod])) s.recentHistory[mod] = [];
        const existingById = new Map(s.recentHistory[mod].filter(it => it?.id).map(it => [it.id, it]));
        const toPrepend = [];
        for (const item of incoming) {
          if (!item || typeof item !== 'object' || !item.id) continue;
          const prev = existingById.get(item.id);
          if (prev) {
            if (item._isCustom && !prev._isCustom) {
              prev._isCustom = true;
              if (item._customTopic && !prev._customTopic) prev._customTopic = String(item._customTopic).trim();
            }
            if (item._isExtension && !prev._isExtension) prev._isExtension = true;
            if (item._sourceTitle && !prev._sourceTitle) prev._sourceTitle = String(item._sourceTitle).trim();
            if (item._sourceLabel && !prev._sourceLabel) prev._sourceLabel = String(item._sourceLabel).trim();
            continue;
          }
          toPrepend.push(JSON.parse(JSON.stringify(item)));
          existingById.set(item.id, item);
          added[mod]++;
        }
        if (toPrepend.length) {
          s.recentHistory[mod].unshift(...toPrepend);
          for (const addedItem of toPrepend) {
            const mt = addedItem.data?.meta_tags || {};
            const chNames = Array.isArray(mt.characters) && mt.characters.length
              ? mt.characters
              : (addedItem.data?.speakers ? Object.values(addedItem.data.speakers).map(sp => sp?.name).filter(Boolean) : []);
            recordGenHistory(mod, {
              accent_pair: mt.accent_pair || '',
              topic: mt.topic || addedItem.title || addedItem.data?.title || addedItem.data?.episode_title || '',
              persona_dynamic: mt.persona_dynamic || '',
              characters: chNames,
              regional_idioms: Array.isArray(mt.regional_idioms) ? mt.regional_idioms : [],
              vibe: mt.vibe || addedItem.data?._scene_card?.vibe || '',
              grammar_ids: addedItem.data?.grammar_ids || mt.grammar_ids || []
            });
          }
        }
      }
    }

    // 3. Merge _idbBlobs (only write when key is missing or empty in local IndexedDB)
    if (parsed._idbBlobs && typeof parsed._idbBlobs === 'object' && !Array.isArray(parsed._idbBlobs)) {
      for (const [k, val] of Object.entries(parsed._idbBlobs)) {
        if (val === null || val === undefined || val === '') continue;
        const existing = await storageAdapter.getBlob(k);
        if (existing === null || existing === undefined || existing === '') {
          await storageAdapter.setBlob(k, JSON.parse(JSON.stringify(val)));
          added.blobs++;
        }
      }
    }

    // 4. Merge customMission (only populate if local customMission is empty)
    if (parsed.customMission && typeof parsed.customMission === 'object' && !Array.isArray(parsed.customMission)) {
      if (!s.customMission) {
        s.customMission = JSON.parse(JSON.stringify(parsed.customMission));
        added.customMission = 1;
      }
    }

    // 5. Merge grammarDrillsIndex (Phase 3 pack index)
    if (Array.isArray(parsed.grammarDrillsIndex) && parsed.grammarDrillsIndex.length) {
      if (!Array.isArray(s.grammarDrillsIndex)) s.grammarDrillsIndex = [];
      const seenPackIds = new Set(s.grammarDrillsIndex.map(x => x?.packId).filter(Boolean));
      parsed.grammarDrillsIndex.forEach(item => {
        if (item?.packId && !seenPackIds.has(item.packId)) {
          s.grammarDrillsIndex.unshift(JSON.parse(JSON.stringify(item)));
          seenPackIds.add(item.packId);
        }
      });
      s.grammarDrillsIndex = s.grammarDrillsIndex.slice(0, 30);
    }

    // 6. Merge all vault keys (dedup-only, never downgrade progress)
    const readJsonVault = (k, fb) => {
      try {
        const raw = localStorage.getItem(k);
        return raw ? JSON.parse(raw) : fb;
      } catch (e) { return fb; }
    };
    const writeJsonVault = (k, val) => {
      try { localStorage.setItem(k, JSON.stringify(val)); } catch (e) {}
    };
    const vaults = parsed._vaults && typeof parsed._vaults === 'object' ? parsed._vaults : null;
    if (vaults) {
      if (Array.isArray(vaults.dt_grammar_vault) && vaults.dt_grammar_vault.length) {
        const cur = readJsonVault(GRAMMAR_VAULT_KEY, []);
        const list = Array.isArray(cur) ? cur : [];
        const keyOf = (it) => String(it?.id || `${it?.formula || it?.pattern || ''}::${it?.original_sentence || it?.example_en || ''}`).toLowerCase().trim();
        const seen = new Set(list.map(keyOf).filter(Boolean));
        for (const it of vaults.dt_grammar_vault) {
          if (!it || typeof it !== 'object') continue;
          const k = keyOf(it);
          if (!k || seen.has(k)) continue;
          list.unshift(JSON.parse(JSON.stringify(it)));
          seen.add(k);
          added.grammarVault++;
        }
        writeJsonVault(GRAMMAR_VAULT_KEY, list);
      }
      if (Array.isArray(vaults.dt_idiom_vault) && vaults.dt_idiom_vault.length) {
        const cur = readJsonVault(IDIOM_VAULT_KEY, []);
        const list = Array.isArray(cur) ? cur : [];
        const keyOf = (it) => String(it?.id || it?.phrase || it?.expr || '').toLowerCase().trim();
        const seen = new Set(list.map(keyOf).filter(Boolean));
        for (const it of vaults.dt_idiom_vault) {
          if (!it || typeof it !== 'object') continue;
          const k = keyOf(it);
          if (!k || seen.has(k)) continue;
          list.unshift(JSON.parse(JSON.stringify(it)));
          seen.add(k);
          added.idiomVault++;
        }
        writeJsonVault(IDIOM_VAULT_KEY, list);
      }
      if (vaults.dt_grammar_map_state && typeof vaults.dt_grammar_map_state === 'object' && !Array.isArray(vaults.dt_grammar_map_state)) {
        const curRaw = readJsonVault(GRAMMAR_MAP_STATE_KEY, {});
        const map = (curRaw && typeof curRaw === 'object' && !Array.isArray(curRaw)) ? curRaw : {};
        const rank = { unseen: 0, concept: 1, input: 2, output: 3 };
        for (const [nodeId, inc] of Object.entries(vaults.dt_grammar_map_state)) {
          if (!inc || typeof inc !== 'object') continue;
          const prev = map[nodeId];
          if (!prev || typeof prev !== 'object') {
            map[nodeId] = JSON.parse(JSON.stringify(inc));
            added.grammarMap++;
            continue;
          }
          const prevRank = rank[prev.status] ?? 0;
          const incRank = rank[inc.status] ?? 0;
          const nextStatus = incRank > prevRank ? inc.status : prev.status;
          const nextInput = Math.max(Number(prev.inputCount || 0), Number(inc.inputCount || 0));
          const nextOutput = Math.max(Number(prev.outputCount || 0), Number(inc.outputCount || 0));
          const prevLast = String(prev.lastPracticed || '');
          const incLast = String(inc.lastPracticed || '');
          const nextLast = incLast > prevLast ? incLast : prevLast;
          const nextBlindspot = incLast > prevLast ? Boolean(inc.blindspot) : Boolean(prev.blindspot);
          if (nextStatus !== prev.status || nextInput !== prev.inputCount || nextOutput !== prev.outputCount || nextLast !== prevLast) {
            added.grammarMap++;
          }
          map[nodeId] = {
            ...prev,
            status: nextStatus,
            inputCount: nextInput,
            outputCount: nextOutput,
            lastPracticed: nextLast || null,
            blindspot: nextBlindspot
          };
        }
        writeJsonVault(GRAMMAR_MAP_STATE_KEY, map);
      }
      if (vaults.dt_gen_history && typeof vaults.dt_gen_history === 'object' && !Array.isArray(vaults.dt_gen_history)) {
        const curRaw = readJsonVault(GEN_HISTORY_KEY, {});
        const hist = (curRaw && typeof curRaw === 'object' && !Array.isArray(curRaw)) ? curRaw : {};
        for (const [mod, incList] of Object.entries(vaults.dt_gen_history)) {
          if (!Array.isArray(incList) || !incList.length) continue;
          const list = Array.isArray(hist[mod]) ? hist[mod] : [];
          const keyOf = (it) => `${String(it?.topic || '').toLowerCase().trim()}::${it?.ts || it?.date || ''}`;
          const seen = new Set(list.map(keyOf));
          for (const it of incList) {
            if (!it || typeof it !== 'object') continue;
            const k = keyOf(it);
            if (seen.has(k)) continue;
            list.push(JSON.parse(JSON.stringify(it)));
            seen.add(k);
            added.genHistory++;
          }
          list.sort((a, b) => Number(b?.ts || 0) - Number(a?.ts || 0));
          hist[mod] = list.slice(0, 60);
        }
        writeJsonVault(GEN_HISTORY_KEY, hist);
      }
      if (vaults.dt_error_log) {
        const res = mergeErrorLogData(getErrorLog(), vaults.dt_error_log);
        saveErrorLog(res.data);
        added.errorLog = res.added;
      }
      if (vaults.dt_chunk_srs) {
        const localFullSrs = loadFullChunkSrsStore ? await loadFullChunkSrsStore() : getChunkSrsStore();
        const res = mergeChunkSrsData(localFullSrs, vaults.dt_chunk_srs, false);
        saveChunkSrsStore(res.data);
        added.chunkSrs = res.added;
      }
      if (vaults.dt_input_log) {
        const res = mergeByIdLog(getInputLog(), vaults.dt_input_log);
        saveInputLog(res.data);
        added.inputLog = res.added;
      }
      if (vaults.dt_output_log) {
        const res = mergeByIdLog(getOutputLog(), vaults.dt_output_log);
        saveOutputLog(res.data);
        added.outputLog = res.added;
      }
      if (vaults.dt_exam_strategy_v1 && window.DTStrategy?.mergeStore) {
        const res = window.DTStrategy.mergeStore(window.DTStrategy.getStore(), vaults.dt_exam_strategy_v1);
        window.DTStrategy.saveStore(res.data);
        added.strategy = res.added;
      }
    }

    saveState();
    return added;
  }

  /* ============================================================================
     Option C: Static Pack Auto-Distribution (data/manifest.json + data/packs/)
     ============================================================================ */
  function getLoadedPackIds() {
    try {
      const raw = localStorage.getItem(LOADED_PACKS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function saveLoadedPackIds(ids) {
    try {
      localStorage.setItem(LOADED_PACKS_KEY, JSON.stringify(Array.from(new Set(ids))));
    } catch (e) {}
  }

  async function syncStaticPacks(opts = {}) {
    const silent = Boolean(opts.silent);
    const result = { addedPacks: 0, words: 0, reading: 0, listening: 0, drama: 0, error: null };
    try {
      const resp = await fetch(`./data/manifest.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) return result;
      const manifest = await resp.json();
      const packs = Array.isArray(manifest?.packs) ? manifest.packs : [];
      if (!packs.length) return result;

      const loaded = new Set(getLoadedPackIds());
      const unseen = packs
        .filter(p => p && p.id && p.file && !loaded.has(p.id))
        .sort((a, b) => String(a.date || a.id).localeCompare(String(b.date || b.id)));

      if (!unseen.length) return result;

      for (const pack of unseen) {
        const pResp = await fetch(`./data/packs/${encodeURIComponent(pack.file)}?t=${Date.now()}`, { cache: 'no-store' });
        if (!pResp.ok) continue;
        const payload = await pResp.json();
        if (!payload || payload._backupFormat !== 'dt_english_os_v6') continue;
        const added = await mergeBackupPayload(payload);
        loaded.add(pack.id);
        result.addedPacks++;
        result.words += added.words || 0;
        result.reading += added.reading || 0;
        result.listening += added.listening || 0;
        result.drama += added.drama || 0;
      }

      if (result.addedPacks > 0) {
        saveLoadedPackIds(Array.from(loaded));
        if (!silent && typeof showToast === 'function') {
          showToast(`已自動匯入 ${result.addedPacks} 份新教材（單字 +${result.words}）`);
        }
      }
      return result;
    } catch (e) {
      result.error = e?.message || 'Static pack sync failed';
      return result;
    }
  }

  async function resetAllLearningData() {
    const learningKeys = [
      STORAGE_KEY,
      LOADED_PACKS_KEY,
      GRAMMAR_VAULT_KEY,
      IDIOM_VAULT_KEY,
      GRAMMAR_MAP_STATE_KEY,
      GEN_HISTORY_KEY,
      WORD_CACHE_KEY,
      GIST_LAST_SYNC_KEY,
      ERROR_LOG_KEY,
      CHUNK_SRS_KEY,
      INPUT_LOG_KEY,
      OUTPUT_LOG_KEY,
      'dt_recent_speaking_missions',
      'dt_s3_recent_starters',
      'dt_exam_strategy_v1'
    ];
    try {
      learningKeys.forEach(k => {
        try { localStorage.removeItem(k); } catch (e) {}
      });
    } catch (e) {}
    try {
      await storageAdapter.clearAllBlobs();
    } catch (e) {}
  }

  /* ============================================================================
     Option B: Secret Gist Lightweight State Sync (Words, Grammar, Gen History)
     ============================================================================ */
  function getGistConfig() {
    try {
      return {
        gistId: (localStorage.getItem(GIST_ID_KEY) || '').trim(),
        token: (localStorage.getItem(GIST_TOKEN_KEY) || '').trim(),
        lastSync: localStorage.getItem(GIST_LAST_SYNC_KEY) || ''
      };
    } catch (e) { return { gistId: '', token: '', lastSync: '' }; }
  }

  function saveGistConfig({ gistId, token }) {
    try {
      if (gistId !== undefined) localStorage.setItem(GIST_ID_KEY, String(gistId || '').trim());
      if (token !== undefined) localStorage.setItem(GIST_TOKEN_KEY, String(token || '').trim());
    } catch (e) {}
  }

  function buildSyncStateSnapshot() {
    const s = getState();
    const wordsStatus = {};
    const customWords = [];
    if (Array.isArray(s.words)) {
      s.words.forEach(w => {
        if (!w || typeof w !== 'object') return;
        const k = normalizeKey(w.normKey || w.word || '');
        if (!k) return;
        const ts = w.statusUpdatedAt || w.addedDate || '';
        wordsStatus[k] = ts ? { status: w.status || 'unreviewed', updatedAt: ts } : { status: w.status || 'unreviewed' };
        if (w.type === 'sentence_fix' || (Array.isArray(w.sources) && w.sources.some(src => /lookup|manual|reading|listening|drama/i.test(src)))) {
          customWords.push(stripLegacySrsFields(JSON.parse(JSON.stringify(w))));
        }
      });
    }
    let grammarMapState = {};
    try { grammarMapState = JSON.parse(localStorage.getItem(GRAMMAR_MAP_STATE_KEY) || '{}') || {}; } catch (e) {}
    let genHistory = {};
    try {
      const parsed = JSON.parse(localStorage.getItem(GEN_HISTORY_KEY) || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) genHistory = parsed;
    } catch (e) {}
    const cutoff90 = addDays(getTodayStr(), -90);
    const activeErrors = (getErrorLog().entries || []).filter(e => e && e.status === 'active');
    const recentInputs = (getInputLog().entries || []).filter(e => e && String(e.date || '') >= cutoff90);
    const compactChunks = (getChunkSrsStore().cards || []).map(c => ({ id: c.id, sched: c.sched }));
    return {
      _schema: 'dt_sync_state_v1',
      updatedAt: new Date().toISOString(),
      wordsStatus,
      customWords: customWords.slice(-150),
      grammarMapState,
      grammarStats: s.grammarStats || {},
      genHistory,
      dt_error_log: { schemaVersion: 1, entries: activeErrors },
      dt_input_log: { schemaVersion: 1, entries: recentInputs },
      dt_chunk_srs: { schemaVersion: 1, cards: compactChunks },
      dt_exam_strategy_v1: window.DTStrategy?.buildSyncSnapshot ? window.DTStrategy.buildSyncSnapshot() : null
    };
  }

  function buildCompactGeneratorState() {
    const s = getState();
    const today = getTodayStr();
    let grammarMapState = {};
    try { grammarMapState = JSON.parse(localStorage.getItem(GRAMMAR_MAP_STATE_KEY) || '{}') || {}; } catch (e) {}
    const extraKeys = new Set();
    if (Array.isArray(s.words)) {
      s.words.forEach(w => {
        if (!w || typeof w !== 'object' || w.type === 'sentence_fix') return;
        const isManualOrCustom = Array.isArray(w.sources) && w.sources.some(src => /lookup|manual|reading|listening|drama|vocab_ai/i.test(src));
        if (!isManualOrCustom) return;
        const k = normalizeKey(w.normKey || w.word || '');
        if (k) extraKeys.add(k);
      });
    }

    // D3.1: targetErrors — active or due 30-day recheck, weighted, root-cause clustered (max 1 per grammar_id), top 4, <= 140 chars
    const daysSince = (dStr) => {
      if (!dStr) return 0;
      const ms = Date.parse(today + 'T12:00:00Z') - Date.parse(String(dStr).slice(0, 10) + 'T12:00:00Z');
      return Math.max(0, Math.floor(ms / 86400000));
    };
    const rawErrors = (getErrorLog().entries || []).filter(e => {
      if (!e || !e.wrong_en) return false;
      if (e.status === 'active') return true;
      if (e.status === 'mastered' && e.recheck_after && String(e.recheck_after) <= today) return true;
      return false;
    }).map(e => {
      const ageBonus = Math.min(14, daysSince(e.last_seen)) * 0.25;
      const weight = (e.status === 'active' ? 3.0 : 0)
        + Number(e.miss_count || 1) * 2.0
        + ageBonus
        - Number(e.hit_streak || 0) * 1.2;
      return { e, weight };
    }).sort((a, b) => b.weight - a.weight);

    const pickedByGid = new Set();
    const targetErrors = [];
    let masteredPicked = 0;
    for (const { e } of rawErrors) {
      if (e.status === 'mastered' && masteredPicked >= 1) continue;
      const gidKey = e.grammar_id || `NO_GID_${e.e_id}`;
      if (pickedByGid.has(gidKey)) continue;
      pickedByGid.add(gidKey);
      if (e.status === 'mastered') masteredPicked++;
      targetErrors.push({
        e_id: e.e_id,
        kind: e.kind || 'grammar',
        grammar_id: e.grammar_id || null,
        wrong_en: String(e.wrong_en || '').slice(0, 140),
        correct_en: String(e.correct_en || '').slice(0, 140),
        miss_count: Number(e.miss_count || 1)
      });
      if (targetErrors.length >= 4) break;
    }

    // D3.2: dueChunks — due within next 3 days, non-suspended, lowest ease first, top 6
    const cutoff3 = addDays(today, 3);
    const dueChunks = (getChunkSrsStore().cards || [])
      .filter(c => c && c.sched?.state !== 'suspended' && String(c.sched?.due || '') <= cutoff3)
      .sort((a, b) => Number(a.sched?.ease ?? 2.5) - Number(b.sched?.ease ?? 2.5))
      .slice(0, 6)
      .map(c => c.norm_key || c.answer_en)
      .filter(Boolean);

    // D3.3: inputThemes — top 3 topic_tags from last 7 days dt_input_log
    const cutoff7 = addDays(today, -7);
    const tagFreq = new Map();
    (getInputLog().entries || []).forEach(e => {
      if (!e || String(e.date || '') < cutoff7) return;
      (e.topic_tags || []).forEach(t => {
        const clean = String(t || '').trim().toLowerCase();
        if (clean) tagFreq.set(clean, (tagFreq.get(clean) || 0) + 1);
      });
    });
    const inputThemes = Array.from(tagFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([t]) => t);

    // D3.4: difficultyTier (1 | 2 | 3)
    const difficultyTier = [1, 2, 3].includes(Number(s.difficultyTier)) ? Number(s.difficultyTier) : 1;

    const payload = {
      _schema: 'dt_gen_state_v1',
      exportedAt: new Date().toISOString(),
      difficultyTier,
      grammarMapState,
      grammarStats: s.grammarStats || {},
      extraNormKeys: Array.from(extraKeys).slice(-120),
      targetErrors,
      dueChunks,
      inputThemes,
      strategyWeek: window.DTStrategy?.getWeeklyStateCodeFragment ? window.DTStrategy.getWeeklyStateCodeFragment(today) : null
    };

    // Enforce hard < 2.8 KB (2800 bytes) budget with priority-preserving trimming order:
    // 1. Compact grammarMapState (drop unseen && !blindspot) & grammarStats (top 10 with wrong > 0) FIRST
    if (JSON.stringify(payload).length >= 2800) {
      const compactMap = {};
      Object.entries(payload.grammarMapState || {}).forEach(([k, v]) => {
        if (v && (v.status !== 'unseen' || v.blindspot)) compactMap[k] = v;
      });
      payload.grammarMapState = compactMap;

      const compactStats = {};
      Object.entries(payload.grammarStats || {})
        .filter(([, st]) => st && Number(st.wrong || 0) > 0)
        .sort((a, b) => Number(b[1].wrong || 0) - Number(a[1].wrong || 0))
        .slice(0, 10)
        .forEach(([k, st]) => { compactStats[k] = st; });
      payload.grammarStats = compactStats;
    }
    // 2. Halve extraNormKeys (preserving >= 30 if possible, then emptying if still over)
    while (JSON.stringify(payload).length >= 2800 && payload.extraNormKeys.length > 30) {
      payload.extraNormKeys = payload.extraNormKeys.slice(Math.floor(payload.extraNormKeys.length / 2));
    }
    if (JSON.stringify(payload).length >= 2800 && payload.extraNormKeys.length > 0) {
      payload.extraNormKeys = [];
    }
    // 3. Only trim targetErrors last (never drop below 2)
    while (JSON.stringify(payload).length >= 2800 && payload.targetErrors.length > 2) {
      payload.targetErrors.pop();
    }

    return payload;
  }

  function setDifficultyTier(tier) {
    const s = getState();
    const t = [1, 2, 3].includes(Number(tier)) ? Number(tier) : 1;
    s.difficultyTier = t;
    saveState();
    return t;
  }

  async function copyGeneratorStateCode() {
    const txt = JSON.stringify(buildCompactGeneratorState());
    try {
      await navigator.clipboard.writeText(txt);
      if (typeof showToast === 'function') showToast(`已複製產包狀態碼（${(txt.length / 1024).toFixed(1)} KB）`);
      return { ok: true, size: txt.length };
    } catch (e) {
      window.prompt('請手動複製以下產包狀態碼：', txt);
      return { ok: false };
    }
  }

  function mergeSyncStateSnapshot(remote) {
    if (!remote || typeof remote !== 'object') return false;
    const s = getState();
    let changed = false;

    if (Array.isArray(remote.customWords) && remote.customWords.length) {
      if (!Array.isArray(s.words)) s.words = [];
      const existing = new Set(s.words.map(w => normalizeKey(w?.normKey || w?.word || '')).filter(Boolean));
      remote.customWords.forEach(rw => {
        const k = normalizeKey(rw?.normKey || rw?.word || '');
        if (!k || existing.has(k)) return;
        const copy = stripLegacySrsFields(JSON.parse(JSON.stringify(rw)));
        if (!copy.normKey) copy.normKey = k;
        s.words.push(copy);
        existing.add(k);
        changed = true;
      });
    }

    if (remote.wordsStatus && typeof remote.wordsStatus === 'object' && Array.isArray(s.words)) {
      s.words.forEach(w => {
        const k = normalizeKey(w?.normKey || w?.word || '');
        const rInfo = k ? remote.wordsStatus[k] : null;
        if (!rInfo || !rInfo.status) return;
        const localTime = Date.parse(w.statusUpdatedAt || w.addedDate || '1970-01-01T00:00:00.000Z') || 0;
        const remoteTime = Date.parse(rInfo.updatedAt || '1970-01-01T00:00:00.000Z') || 0;
        if (remoteTime > localTime && w.status !== rInfo.status) {
          w.status = rInfo.status;
          w.statusUpdatedAt = rInfo.updatedAt;
          changed = true;
        }
      });
    }

    if (remote.grammarMapState && typeof remote.grammarMapState === 'object') {
      let localMap = {};
      try { localMap = JSON.parse(localStorage.getItem(GRAMMAR_MAP_STATE_KEY) || '{}') || {}; } catch (e) {}
      let mapChanged = false;
      const rank = { unseen: 0, concept: 1, input: 2, output: 3 };
      Object.entries(remote.grammarMapState).forEach(([nid, rNode]) => {
        if (!rNode || typeof rNode !== 'object') return;
        const lNode = localMap[nid];
        if (!lNode) {
          localMap[nid] = rNode;
          mapChanged = true;
        } else {
          const merged = {
            status: (rank[rNode.status] || 0) > (rank[lNode.status] || 0) ? rNode.status : lNode.status,
            inputCount: Math.max(Number(lNode.inputCount || 0), Number(rNode.inputCount || 0)),
            outputCount: Math.max(Number(lNode.outputCount || 0), Number(rNode.outputCount || 0)),
            blindspot: Boolean(lNode.blindspot || rNode.blindspot)
          };
          if (JSON.stringify(merged) !== JSON.stringify(lNode)) {
            localMap[nid] = merged;
            mapChanged = true;
          }
        }
      });
      if (mapChanged) {
        try { localStorage.setItem(GRAMMAR_MAP_STATE_KEY, JSON.stringify(localMap)); } catch (e) {}
        changed = true;
      }
    }

    // Bug 1 fix: merge { correct, wrong, lastPracticed } properly (backwards-compatible with legacy total)
    if (remote.grammarStats && typeof remote.grammarStats === 'object') {
      if (!s.grammarStats || typeof s.grammarStats !== 'object') s.grammarStats = {};
      Object.entries(remote.grammarStats).forEach(([tag, rStat]) => {
        if (!rStat || typeof rStat !== 'object') return;
        const lStat = s.grammarStats[tag] || {};
        const lCorrect = Number(lStat.correct ?? Math.max(0, Number(lStat.total || 0) - Number(lStat.wrong || 0)));
        const rCorrect = Number(rStat.correct ?? Math.max(0, Number(rStat.total || 0) - Number(rStat.wrong || 0)));
        const lWrong = Number(lStat.wrong || 0);
        const rWrong = Number(rStat.wrong || 0);
        const nextCorrect = Math.max(lCorrect, rCorrect);
        const nextWrong = Math.max(lWrong, rWrong);
        const nextLast = String(rStat.lastPracticed || '') > String(lStat.lastPracticed || '')
          ? rStat.lastPracticed
          : (lStat.lastPracticed || rStat.lastPracticed || '');
        const merged = {
          correct: nextCorrect,
          wrong: nextWrong,
          lastPracticed: nextLast
        };
        if (
          !s.grammarStats[tag] ||
          merged.correct !== lCorrect ||
          merged.wrong !== lWrong ||
          merged.lastPracticed !== (lStat.lastPracticed || '')
        ) {
          s.grammarStats[tag] = merged;
          changed = true;
        }
      });
    }

    if (remote.genHistory && typeof remote.genHistory === 'object') {
      let localHist = {};
      try { localHist = JSON.parse(localStorage.getItem(GEN_HISTORY_KEY) || '{}') || {}; } catch (e) {}
      let histChanged = false;
      ['reading', 'listening', 'drama'].forEach(mod => {
        const rList = Array.isArray(remote.genHistory[mod]) ? remote.genHistory[mod] : [];
        if (!rList.length) return;
        const lList = Array.isArray(localHist[mod]) ? localHist[mod] : [];
        const seen = new Set(lList.map(x => `${x?.topic || ''}|${x?.savedAt || ''}`));
        rList.forEach(item => {
          const sig = `${item?.topic || ''}|${item?.savedAt || ''}`;
          if (item && !seen.has(sig)) {
            lList.push(item);
            seen.add(sig);
            histChanged = true;
          }
        });
        if (histChanged) {
          lList.sort((a, b) => String(b?.savedAt || '').localeCompare(String(a?.savedAt || '')));
          localHist[mod] = lList.slice(0, 20);
        }
      });
      if (histChanged) {
        try { localStorage.setItem(GEN_HISTORY_KEY, JSON.stringify(localHist)); } catch (e) {}
        changed = true;
      }
    }

    if (remote.dt_error_log && typeof remote.dt_error_log === 'object') {
      const res = mergeErrorLogData(getErrorLog(), remote.dt_error_log);
      if (res.added > 0 || JSON.stringify(res.data) !== JSON.stringify(getErrorLog())) {
        saveErrorLog(res.data);
        changed = true;
      }
    }

    if (remote.dt_input_log && typeof remote.dt_input_log === 'object') {
      const res = mergeByIdLog(getInputLog(), remote.dt_input_log);
      if (res.added > 0) {
        saveInputLog(res.data);
        changed = true;
      }
    }

    if (remote.dt_chunk_srs && typeof remote.dt_chunk_srs === 'object') {
      const before = JSON.stringify(getChunkSrsStore());
      const res = mergeChunkSrsData(getChunkSrsStore(), remote.dt_chunk_srs, true);
      if (JSON.stringify(res.data) !== before) {
        saveChunkSrsStore(res.data);
        changed = true;
      }
    }

    if (remote.dt_exam_strategy_v1 && typeof remote.dt_exam_strategy_v1 === 'object' && window.DTStrategy?.mergeStore) {
      const res = window.DTStrategy.mergeStore(window.DTStrategy.getStore(), remote.dt_exam_strategy_v1);
      if (res.added > 0) {
        window.DTStrategy.saveStore(res.data);
        changed = true;
      }
    }

    return changed;
  }

  async function syncWithGist(opts = {}) {
    const silent = Boolean(opts.silent);
    const force = Boolean(opts.force);
    const { gistId, token } = getGistConfig();
    if (!gistId || !token) return { skipped: true };
    if (getIsSyncingGist()) return { skipped: true };
    if (!force && !isGistAutoSyncDue()) return { skipped: true, reason: 'cooldown' };

    setIsSyncingGist(true);
    try {
      const headers = {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github+json'
      };
      const getResp = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}?t=${Date.now()}`, {
        headers,
        cache: 'no-store'
      });
      if (!getResp.ok) {
        throw new Error(`Gist 讀取失敗 (HTTP ${getResp.status})`);
      }
      const gistData = await getResp.json();
      const fileObj = gistData?.files?.[GIST_SYNC_FILENAME];
      let remoteState = null;
      if (fileObj) {
        let rawContent = fileObj.content || '';
        if (fileObj.truncated && fileObj.raw_url) {
          const rawResp = await fetch(fileObj.raw_url, { cache: 'no-store' });
          if (rawResp.ok) rawContent = await rawResp.text();
        }
        try {
          if (rawContent.trim()) remoteState = JSON.parse(rawContent);
        } catch (e) {}
      }

      if (remoteState) {
        const merged = mergeSyncStateSnapshot(remoteState);
        if (merged) {
          stampChangedWordStatuses();
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(getState())); } catch (e) {}
        }
      }

      const nextSnapshot = buildSyncStateSnapshot();
      const patchResp = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: {
            [GIST_SYNC_FILENAME]: {
              content: JSON.stringify(nextSnapshot, null, 2)
            }
          }
        })
      });
      if (!patchResp.ok) {
        throw new Error(`Gist 寫入失敗 (HTTP ${patchResp.status})`);
      }

      const syncedAt = new Date().toISOString();
      try { localStorage.setItem(GIST_LAST_SYNC_KEY, syncedAt); } catch (e) {}
      if (!silent && typeof showToast === 'function') {
        showToast('Gist 跨裝置進度同步完成');
      }
      return { ok: true, syncedAt };
    } catch (e) {
      if (!silent && typeof showToast === 'function') {
        showToast(e?.message || 'Gist 同步失敗');
      }
      return { ok: false, error: e?.message || 'Gist 同步失敗' };
    } finally {
      setIsSyncingGist(false);
    }
  }


  return {
    buildBackupPayload,
    restoreBackupPayload,
    mergeBackupPayload,
    getLoadedPackIds,
    syncStaticPacks,
    resetAllLearningData,
    getGistConfig,
    saveGistConfig,
    buildSyncStateSnapshot,
    buildCompactGeneratorState,
    setDifficultyTier,
    copyGeneratorStateCode,
    mergeSyncStateSnapshot,
    syncWithGist
  };
};
