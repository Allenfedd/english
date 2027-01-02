/* ============================================================================
   Core Sub-Module: Backup, Restore, Merge & GitHub Gist Sync
   Driven by STORAGE_REGISTRY; supports lightweight personal backup vs full archive;
   fixes Gist truncation clobber, parse-failure clobber, and saveState quota bypass.
   Registers on window.__DTCoreModules.syncBackup
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};

window.__DTCoreModules.syncBackup = (deps) => {
  const {
    STORAGE_KEY, GIST_ID_KEY, GIST_TOKEN_KEY, GIST_LAST_SYNC_KEY, GIST_SYNC_FILENAME,
    ERROR_LOG_KEY, CHUNK_SRS_KEY, INPUT_LOG_KEY, OUTPUT_LOG_KEY,
    GRAMMAR_VAULT_KEY, IDIOM_VAULT_KEY, GRAMMAR_MAP_STATE_KEY, GEN_HISTORY_KEY,
    STORAGE_REGISTRY,
    getState, saveState, getTodayStr, addDays, normalizeKey, stripLegacySrsFields,
    storageAdapter, getIsSyncingGist, setIsSyncingGist, getIsRestoringFromSync, setIsRestoringFromSync,
    isGistAutoSyncDue, stampChangedWordStatuses, recordGenHistory,
    getErrorLog, saveErrorLog, getChunkSrsStore, loadFullChunkSrsStore, saveChunkSrsStore,
    getInputLog, saveInputLog, getOutputLog, saveOutputLog,
    mergeErrorLogData, mergeChunkSrsData, mergeByIdLog, showToast
  } = deps;

  const readJsonKey = (k, fb) => {
    try { const raw = localStorage.getItem(k); return raw ? JSON.parse(raw) : fb; } catch (e) { return fb; }
  };
  const writeJsonKey = (k, val) => {
    try { localStorage.setItem(k, JSON.stringify(val)); return true; } catch (e) { return false; }
  };

  /**
   * Build backup payload.
   * opts.lightweight / opts.mode === 'lightweight': omits re-fetchable static pack IDB blobs (<300 KB).
   * Default (full archive) includes all IDB blobs + hist_grammar_drills_* + overflow SRS cards.
   */
  async function buildBackupPayload(opts = {}) {
    const syncMode = Boolean(opts.syncMode);
    const lightweight = Boolean(opts.lightweight || opts.mode === 'lightweight');
    const s = getState();
    const nowIso = new Date().toISOString();
    if (!syncMode) {
      s.lastBackupAt = getTodayStr();
      s.lastBackupTime = nowIso;
      saveState();
    }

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
    if (Array.isArray(stateCopy.words)) stateCopy.words = stateCopy.words.map(stripLegacySrsFields);

    const idbBlobs = {};
    if (!lightweight) {
      const allRecs = ['reading', 'listening', 'drama', 'speaking']
        .flatMap(k => Array.isArray(stateCopy.recentHistory?.[k]) ? stateCopy.recentHistory[k] : []);
      for (const rec of allRecs) {
        if (rec?.idbKey) {
          const val = await storageAdapter.getBlob(rec.idbKey);
          if (val !== null) idbBlobs[rec.idbKey] = val;
        }
      }
      for (const drillRec of (Array.isArray(stateCopy.grammarDrillsIndex) ? stateCopy.grammarDrillsIndex : [])) {
        if (drillRec?.idbKey && !idbBlobs[drillRec.idbKey]) {
          const val = await storageAdapter.getBlob(drillRec.idbKey);
          if (val !== null) idbBlobs[drillRec.idbKey] = val;
        }
      }
    }

    const fullChunkSrs = loadFullChunkSrsStore ? await loadFullChunkSrsStore() : getChunkSrsStore();
    return {
      _backupFormat: 'dt_english_os_v6',
      _backupMode: lightweight ? 'lightweight' : 'full',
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
      GEN_HISTORY_KEY, ERROR_LOG_KEY, CHUNK_SRS_KEY, INPUT_LOG_KEY, OUTPUT_LOG_KEY, 'dt_exam_strategy_v1'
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
      delete clone._vaults; delete clone._idbBlobs; delete clone._coachConfig;
      delete clone._backupFormat; delete clone._backupMode; delete clone._exportedAt;
      if (Array.isArray(clone.words)) clone.words = clone.words.map(stripLegacySrsFields);
      if (!clone.weekendState && vaults?.dt_weekend_state_v1 && typeof vaults.dt_weekend_state_v1 === 'object') {
        clone.weekendState = vaults.dt_weekend_state_v1;
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clone));
        if (vaults) {
          if (Array.isArray(vaults.dt_idiom_vault)) localStorage.setItem(IDIOM_VAULT_KEY, JSON.stringify(vaults.dt_idiom_vault));
          if (Array.isArray(vaults.dt_grammar_vault)) localStorage.setItem(GRAMMAR_VAULT_KEY, JSON.stringify(vaults.dt_grammar_vault));
          if (vaults.dt_grammar_map_state && typeof vaults.dt_grammar_map_state === 'object' && !Array.isArray(vaults.dt_grammar_map_state)) {
            localStorage.setItem(GRAMMAR_MAP_STATE_KEY, JSON.stringify(vaults.dt_grammar_map_state));
          }
          if (vaults.dt_gen_history && typeof vaults.dt_gen_history === 'object' && !Array.isArray(vaults.dt_gen_history)) {
            localStorage.setItem(GEN_HISTORY_KEY, JSON.stringify(vaults.dt_gen_history));
          }
          if (vaults.dt_error_log && typeof vaults.dt_error_log === 'object' && saveErrorLog(vaults.dt_error_log) === false) throw new Error('QuotaExceededError');
          if (vaults.dt_chunk_srs && typeof vaults.dt_chunk_srs === 'object' && saveChunkSrsStore(vaults.dt_chunk_srs) === false) throw new Error('QuotaExceededError');
          if (vaults.dt_input_log && typeof vaults.dt_input_log === 'object' && saveInputLog(vaults.dt_input_log) === false) throw new Error('QuotaExceededError');
          if (vaults.dt_output_log && typeof vaults.dt_output_log === 'object' && saveOutputLog(vaults.dt_output_log) === false) throw new Error('QuotaExceededError');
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
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('備份檔格式不正確');
    const s = getState();
    const added = {
      words: 0, reading: 0, listening: 0, drama: 0, speaking: 0,
      blobs: 0, customMission: 0, errorLog: 0, chunkSrs: 0, inputLog: 0, outputLog: 0,
      strategy: 0, grammarVault: 0, idiomVault: 0, grammarMap: 0, genHistory: 0
    };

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
            if (item._isCustom && !prev._isCustom) { prev._isCustom = true; if (item._customTopic && !prev._customTopic) prev._customTopic = String(item._customTopic).trim(); }
            if (item._isExtension && !prev._isExtension) prev._isExtension = true;
            if (item._sourceTitle && !prev._sourceTitle) prev._sourceTitle = String(item._sourceTitle).trim();
            if (item._sourceLabel && !prev._sourceLabel) prev._sourceLabel = String(item._sourceLabel).trim();
            continue;
          }
          const copy = JSON.parse(JSON.stringify(item));
          // Offload inline data from incoming pack into IDB so localStorage never bloats
          if (copy.data && !copy.idbKey) {
            const idbKey = `hist_${mod}_${copy.id}`;
            await storageAdapter.setBlob(idbKey, copy.data);
            copy.idbKey = idbKey;
            delete copy.data;
          }
          toPrepend.push(copy);
          existingById.set(item.id, copy);
          added[mod]++;
        }
        if (toPrepend.length) {
          s.recentHistory[mod].unshift(...toPrepend);
          for (const addedItem of toPrepend) {
            const payload = addedItem.data || (addedItem.idbKey ? storageAdapter.getBlobSync?.(addedItem.idbKey) : null) || {};
            const mt = payload.meta_tags || {};
            const chNames = Array.isArray(mt.characters) && mt.characters.length
              ? mt.characters
              : (payload.speakers ? Object.values(payload.speakers).map(sp => sp?.name).filter(Boolean) : []);
            recordGenHistory(mod, {
              accent_pair: mt.accent_pair || '',
              topic: mt.topic || addedItem.title || payload.title || payload.episode_title || '',
              persona_dynamic: mt.persona_dynamic || '',
              characters: chNames,
              regional_idioms: Array.isArray(mt.regional_idioms) ? mt.regional_idioms : [],
              vibe: mt.vibe || payload._scene_card?.vibe || '',
              grammar_ids: payload.grammar_ids || mt.grammar_ids || []
            });
          }
        }
      }
    }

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

    if (parsed.customMission && typeof parsed.customMission === 'object' && !Array.isArray(parsed.customMission) && !s.customMission) {
      s.customMission = JSON.parse(JSON.stringify(parsed.customMission));
      added.customMission = 1;
    }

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

    const vaults = parsed._vaults && typeof parsed._vaults === 'object' ? parsed._vaults : null;
    if (vaults) {
      if (Array.isArray(vaults.dt_grammar_vault) && vaults.dt_grammar_vault.length) {
        const list = Array.isArray(readJsonKey(GRAMMAR_VAULT_KEY, [])) ? readJsonKey(GRAMMAR_VAULT_KEY, []) : [];
        const keyOf = (it) => String(it?.id || `${it?.formula || it?.pattern || ''}::${it?.original_sentence || it?.example_en || ''}`).toLowerCase().trim();
        const seen = new Set(list.map(keyOf).filter(Boolean));
        for (const it of vaults.dt_grammar_vault) {
          const k = it && typeof it === 'object' ? keyOf(it) : '';
          if (k && !seen.has(k)) { list.unshift(JSON.parse(JSON.stringify(it))); seen.add(k); added.grammarVault++; }
        }
        writeJsonKey(GRAMMAR_VAULT_KEY, list);
      }
      if (Array.isArray(vaults.dt_idiom_vault) && vaults.dt_idiom_vault.length) {
        const list = Array.isArray(readJsonKey(IDIOM_VAULT_KEY, [])) ? readJsonKey(IDIOM_VAULT_KEY, []) : [];
        const keyOf = (it) => String(it?.id || it?.phrase || it?.expr || '').toLowerCase().trim();
        const seen = new Set(list.map(keyOf).filter(Boolean));
        for (const it of vaults.dt_idiom_vault) {
          const k = it && typeof it === 'object' ? keyOf(it) : '';
          if (k && !seen.has(k)) { list.unshift(JSON.parse(JSON.stringify(it))); seen.add(k); added.idiomVault++; }
        }
        writeJsonKey(IDIOM_VAULT_KEY, list);
      }
      if (vaults.dt_grammar_map_state && typeof vaults.dt_grammar_map_state === 'object' && !Array.isArray(vaults.dt_grammar_map_state)) {
        const curRaw = readJsonKey(GRAMMAR_MAP_STATE_KEY, {});
        const map = (curRaw && typeof curRaw === 'object' && !Array.isArray(curRaw)) ? curRaw : {};
        const rank = { unseen: 0, concept: 1, input: 2, output: 3 };
        for (const [nodeId, inc] of Object.entries(vaults.dt_grammar_map_state)) {
          if (!inc || typeof inc !== 'object') continue;
          const prev = map[nodeId];
          if (!prev || typeof prev !== 'object') { map[nodeId] = JSON.parse(JSON.stringify(inc)); added.grammarMap++; continue; }
          const nextStatus = (rank[inc.status] ?? 0) > (rank[prev.status] ?? 0) ? inc.status : prev.status;
          const nextInput = Math.max(Number(prev.inputCount || 0), Number(inc.inputCount || 0));
          const nextOutput = Math.max(Number(prev.outputCount || 0), Number(inc.outputCount || 0));
          const prevLast = String(prev.lastPracticed || ''), incLast = String(inc.lastPracticed || '');
          const nextLast = incLast > prevLast ? incLast : prevLast;
          if (nextStatus !== prev.status || nextInput !== prev.inputCount || nextOutput !== prev.outputCount || nextLast !== prevLast) added.grammarMap++;
          map[nodeId] = { ...prev, status: nextStatus, inputCount: nextInput, outputCount: nextOutput, lastPracticed: nextLast || null, blindspot: incLast > prevLast ? Boolean(inc.blindspot) : Boolean(prev.blindspot) };
        }
        writeJsonKey(GRAMMAR_MAP_STATE_KEY, map);
      }
      if (vaults.dt_gen_history && typeof vaults.dt_gen_history === 'object' && !Array.isArray(vaults.dt_gen_history)) {
        const curRaw = readJsonKey(GEN_HISTORY_KEY, {});
        const hist = (curRaw && typeof curRaw === 'object' && !Array.isArray(curRaw)) ? curRaw : {};
        for (const [mod, incList] of Object.entries(vaults.dt_gen_history)) {
          if (!Array.isArray(incList) || !incList.length) continue;
          const list = Array.isArray(hist[mod]) ? hist[mod] : [];
          const keyOf = (it) => `${String(it?.topic || '').toLowerCase().trim()}::${it?.ts || it?.date || ''}`;
          const seen = new Set(list.map(keyOf));
          for (const it of incList) {
            if (!it || typeof it !== 'object') continue;
            const k = keyOf(it);
            if (!seen.has(k)) { list.push(JSON.parse(JSON.stringify(it))); seen.add(k); added.genHistory++; }
          }
          list.sort((a, b) => Number(b?.ts || 0) - Number(a?.ts || 0));
          hist[mod] = list.slice(0, 60);
        }
        writeJsonKey(GEN_HISTORY_KEY, hist);
      }
      if (vaults.dt_error_log) { const r = mergeErrorLogData(getErrorLog(), vaults.dt_error_log); saveErrorLog(r.data); added.errorLog = r.added; }
      if (vaults.dt_chunk_srs) {
        const localFullSrs = loadFullChunkSrsStore ? await loadFullChunkSrsStore() : getChunkSrsStore();
        const r = mergeChunkSrsData(localFullSrs, vaults.dt_chunk_srs, false);
        saveChunkSrsStore(r.data);
        added.chunkSrs = r.added;
      }
      if (vaults.dt_input_log) { const r = mergeByIdLog(getInputLog(), vaults.dt_input_log); saveInputLog(r.data); added.inputLog = r.added; }
      if (vaults.dt_output_log) { const r = mergeByIdLog(getOutputLog(), vaults.dt_output_log); saveOutputLog(r.data); added.outputLog = r.added; }
      if (vaults.dt_exam_strategy_v1 && window.DTStrategy?.mergeStore) {
        const r = window.DTStrategy.mergeStore(window.DTStrategy.getStore(), vaults.dt_exam_strategy_v1);
        window.DTStrategy.saveStore(r.data);
        added.strategy = r.added;
      }
    }

    saveState();
    return added;
  }

  async function resetAllLearningData() {
    const keysToClear = (STORAGE_REGISTRY?.localStorage || [])
      .filter(entry => entry.clearOnReset)
      .map(entry => entry.key);
    keysToClear.forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    try { await storageAdapter.clearAllBlobs(); } catch (e) {}
  }

  /* ---- Secret Gist Lightweight State Sync ---- */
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
    const cutoff90 = addDays(getTodayStr(), -90);
    return {
      _schema: 'dt_sync_state_v1',
      updatedAt: new Date().toISOString(),
      wordsStatus,
      customWords: customWords.slice(-150),
      grammarMapState: readJsonKey(GRAMMAR_MAP_STATE_KEY, {}),
      grammarStats: s.grammarStats || {},
      genHistory: readJsonKey(GEN_HISTORY_KEY, {}),
      dt_error_log: { schemaVersion: 1, entries: (getErrorLog().entries || []).filter(e => e && e.status === 'active') },
      dt_input_log: { schemaVersion: 1, entries: (getInputLog().entries || []).filter(e => e && String(e.date || '') >= cutoff90) },
      dt_chunk_srs: { schemaVersion: 1, cards: (getChunkSrsStore().cards || []).map(c => ({ id: c.id, sched: c.sched })) },
      dt_exam_strategy_v1: window.DTStrategy?.buildSyncSnapshot ? window.DTStrategy.buildSyncSnapshot() : null
    };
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
        s.words.push(copy); existing.add(k); changed = true;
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
          w.status = rInfo.status; w.statusUpdatedAt = rInfo.updatedAt; changed = true;
        }
      });
    }

    if (remote.grammarMapState && typeof remote.grammarMapState === 'object') {
      const localMap = readJsonKey(GRAMMAR_MAP_STATE_KEY, {});
      let mapChanged = false;
      const rank = { unseen: 0, concept: 1, input: 2, output: 3 };
      Object.entries(remote.grammarMapState).forEach(([nid, rNode]) => {
        if (!rNode || typeof rNode !== 'object') return;
        const lNode = localMap[nid];
        if (!lNode) { localMap[nid] = rNode; mapChanged = true; }
        else {
          const merged = {
            status: (rank[rNode.status] || 0) > (rank[lNode.status] || 0) ? rNode.status : lNode.status,
            inputCount: Math.max(Number(lNode.inputCount || 0), Number(rNode.inputCount || 0)),
            outputCount: Math.max(Number(lNode.outputCount || 0), Number(rNode.outputCount || 0)),
            blindspot: Boolean(lNode.blindspot || rNode.blindspot)
          };
          if (JSON.stringify(merged) !== JSON.stringify(lNode)) { localMap[nid] = merged; mapChanged = true; }
        }
      });
      if (mapChanged) { writeJsonKey(GRAMMAR_MAP_STATE_KEY, localMap); changed = true; }
    }

    if (remote.grammarStats && typeof remote.grammarStats === 'object') {
      if (!s.grammarStats || typeof s.grammarStats !== 'object') s.grammarStats = {};
      Object.entries(remote.grammarStats).forEach(([tag, rStat]) => {
        if (!rStat || typeof rStat !== 'object') return;
        const lStat = s.grammarStats[tag] || {};
        const lCorrect = Number(lStat.correct ?? Math.max(0, Number(lStat.total || 0) - Number(lStat.wrong || 0)));
        const rCorrect = Number(rStat.correct ?? Math.max(0, Number(rStat.total || 0) - Number(rStat.wrong || 0)));
        const lWrong = Number(lStat.wrong || 0), rWrong = Number(rStat.wrong || 0);
        const merged = {
          correct: Math.max(lCorrect, rCorrect),
          wrong: Math.max(lWrong, rWrong),
          lastPracticed: String(rStat.lastPracticed || '') > String(lStat.lastPracticed || '') ? rStat.lastPracticed : (lStat.lastPracticed || rStat.lastPracticed || '')
        };
        if (!s.grammarStats[tag] || merged.correct !== lCorrect || merged.wrong !== lWrong || merged.lastPracticed !== (lStat.lastPracticed || '')) {
          s.grammarStats[tag] = merged; changed = true;
        }
      });
    }

    if (remote.genHistory && typeof remote.genHistory === 'object') {
      const localHist = readJsonKey(GEN_HISTORY_KEY, {});
      let histChanged = false;
      ['reading', 'listening', 'drama'].forEach(mod => {
        const rList = Array.isArray(remote.genHistory[mod]) ? remote.genHistory[mod] : [];
        if (!rList.length) return;
        const lList = Array.isArray(localHist[mod]) ? localHist[mod] : [];
        const seen = new Set(lList.map(x => `${x?.topic || ''}|${x?.savedAt || ''}`));
        rList.forEach(item => {
          const sig = `${item?.topic || ''}|${item?.savedAt || ''}`;
          if (item && !seen.has(sig)) { lList.push(item); seen.add(sig); histChanged = true; }
        });
        if (histChanged) { lList.sort((a, b) => String(b?.savedAt || '').localeCompare(String(a?.savedAt || ''))); localHist[mod] = lList.slice(0, 20); }
      });
      if (histChanged) { writeJsonKey(GEN_HISTORY_KEY, localHist); changed = true; }
    }

    if (remote.dt_error_log && typeof remote.dt_error_log === 'object') {
      const res = mergeErrorLogData(getErrorLog(), remote.dt_error_log);
      if (res.added > 0 || JSON.stringify(res.data) !== JSON.stringify(getErrorLog())) { saveErrorLog(res.data); changed = true; }
    }
    if (remote.dt_input_log && typeof remote.dt_input_log === 'object') {
      const res = mergeByIdLog(getInputLog(), remote.dt_input_log);
      if (res.added > 0) { saveInputLog(res.data); changed = true; }
    }
    if (remote.dt_chunk_srs && typeof remote.dt_chunk_srs === 'object') {
      const before = JSON.stringify(getChunkSrsStore());
      const res = mergeChunkSrsData(getChunkSrsStore(), remote.dt_chunk_srs, true);
      if (JSON.stringify(res.data) !== before) { saveChunkSrsStore(res.data); changed = true; }
    }
    if (remote.dt_exam_strategy_v1 && typeof remote.dt_exam_strategy_v1 === 'object' && window.DTStrategy?.mergeStore) {
      const res = window.DTStrategy.mergeStore(window.DTStrategy.getStore(), remote.dt_exam_strategy_v1);
      if (res.added > 0) { window.DTStrategy.saveStore(res.data); changed = true; }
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
      const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' };
      const getResp = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}?t=${Date.now()}`, { headers, cache: 'no-store' });
      if (!getResp.ok) throw new Error(`Gist 讀取失敗 (HTTP ${getResp.status})`);
      const gistData = await getResp.json();
      const fileObj = gistData?.files?.[GIST_SYNC_FILENAME];
      let remoteState = null;
      if (fileObj) {
        let rawContent = fileObj.content || '';
        if (fileObj.truncated) {
          if (!fileObj.raw_url) throw new Error('Gist 檔案遭截斷且無 raw_url，已中止同步避免覆蓋遠端資料');
          const rawResp = await fetch(fileObj.raw_url, { cache: 'no-store' });
          if (!rawResp.ok) throw new Error(`Gist 完整檔讀取失敗 (HTTP ${rawResp.status})，已中止同步避免覆蓋遠端資料`);
          rawContent = await rawResp.text();
        }
        if (rawContent.trim()) {
          try {
            remoteState = JSON.parse(rawContent);
          } catch (parseErr) {
            throw new Error('遠端 Gist JSON 損壞，已中止同步避免覆蓋遠端資料');
          }
        }
      }

      if (remoteState) {
        const merged = mergeSyncStateSnapshot(remoteState);
        if (merged) {
          const prevRestore = getIsRestoringFromSync();
          setIsRestoringFromSync(true);
          try { saveState(); } finally { setIsRestoringFromSync(prevRestore); }
        }
      }

      const nextSnapshot = buildSyncStateSnapshot();
      const patchResp = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ files: { [GIST_SYNC_FILENAME]: { content: JSON.stringify(nextSnapshot, null, 2) } } })
      });
      if (!patchResp.ok) throw new Error(`Gist 寫入失敗 (HTTP ${patchResp.status})`);

      const syncedAt = new Date().toISOString();
      try { localStorage.setItem(GIST_LAST_SYNC_KEY, syncedAt); } catch (e) {}
      if (!silent && typeof showToast === 'function') showToast('Gist 跨裝置進度同步完成');
      return { ok: true, syncedAt };
    } catch (e) {
      if (!silent && typeof showToast === 'function') showToast(e?.message || 'Gist 同步失敗');
      return { ok: false, error: e?.message || 'Gist 同步失敗' };
    } finally {
      setIsSyncingGist(false);
    }
  }

  return {
    buildBackupPayload, restoreBackupPayload, mergeBackupPayload, resetAllLearningData,
    getGistConfig, saveGistConfig, buildSyncStateSnapshot, mergeSyncStateSnapshot, syncWithGist
  };
};
