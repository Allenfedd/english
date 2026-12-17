/* ============================================================================
   Dual-Track English OS v6 — GitHub Contents API Cross-Device Sync Engine
   ============================================================================ */
window.DTSync = (() => {
  const SYNC_CFG_KEY = 'dt_github_sync_cfg_v1';
  const THIRTY_DAYS_MS = 30 * 86400000;

  let _debounceTimer = null;
  let _scheduledAt = 0;
  let _isSyncing = false;
  let _lastCheckTs = 0;
  let _statusText = '未同步';
  let _lastError = '';

  const C = () => window.DTCore;

  function loadSyncConfig() {
    const def = {
      repo: 'Allenfedd/english-sync-data',
      path: 'sync.json',
      pat: '',
      autoSync: true,
      lastSha: '',
      lastSyncAt: 0,
      lastSizeBytes: 0,
      dirty: false
    };
    try {
      const raw = localStorage.getItem(SYNC_CFG_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return def;
      return {
        ...def,
        ...parsed,
        repo: parsed.repo || def.repo,
        path: parsed.path || def.path
      };
    } catch (e) {
      return def;
    }
  }

  function saveSyncConfig(patch) {
    const next = { ...loadSyncConfig(), ...patch };
    try { localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(next)); } catch (e) {}
    return next;
  }

  function notifyUI() {
    if (window.DTApp && typeof window.DTApp.syncSyncUI === 'function') {
      window.DTApp.syncSyncUI();
    }
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const clean = String(b64 || '').replace(/[\r\n\s]/g, '');
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function buildApiUrl(cfg) {
    const repo = String(cfg.repo || '').trim().replace(/^\/+|\/+$/g, '');
    const path = String(cfg.path || 'sync.json').trim().replace(/^\/+/, '') || 'sync.json';
    return `https://api.github.com/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
  }

  async function githubGet(cfg) {
    const url = buildApiUrl(cfg);
    const resp = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${cfg.pat.trim()}`
      }
    });
    if (resp.status === 404) {
      return { exists: false, sha: '', payload: null };
    }
    if (!resp.ok) {
      let msg = `GitHub GET HTTP ${resp.status}`;
      try { const j = await resp.json(); if (j?.message) msg = j.message; } catch (e) {}
      throw new Error(msg);
    }
    const json = await resp.json();
    const text = base64ToUtf8(json.content || '');
    const payload = JSON.parse(text);
    return { exists: true, sha: json.sha || '', payload };
  }

  async function githubPut(cfg, jsonStr, sha = '', keepalive = false) {
    const url = buildApiUrl(cfg);
    const body = {
      message: `chore(sync): update ${cfg.path || 'sync.json'} (${new Date().toISOString()})`,
      content: utf8ToBase64(jsonStr)
    };
    if (sha) body.sha = sha;
    const resp = await fetch(url, {
      method: 'PUT',
      keepalive: Boolean(keepalive),
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${cfg.pat.trim()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
    if (resp.status === 409) {
      const err = new Error('CONFLICT_409');
      err.status = 409;
      throw err;
    }
    if (!resp.ok) {
      let msg = `GitHub PUT HTTP ${resp.status}`;
      try { const j = await resp.json(); if (j?.message) msg = j.message; } catch (e) {}
      throw new Error(msg);
    }
    const res = await resp.json();
    return res?.content?.sha || '';
  }

  function mergeTombstones(tA, tB) {
    const now = Date.now();
    const out = { words: {}, history: {}, vaults: {} };
    ['words', 'history', 'vaults'].forEach((cat) => {
      const mA = tA?.[cat] || {};
      const mB = tB?.[cat] || {};
      const keys = new Set([...Object.keys(mA), ...Object.keys(mB)]);
      keys.forEach((k) => {
        const ts = Math.max(Number(mA[k]) || 0, Number(mB[k]) || 0);
        if (ts > 0 && now - ts <= THIRTY_DAYS_MS) {
          out[cat][k] = ts;
        }
      });
    });
    return out;
  }

  function extractRecTs(rec) {
    const m = String(rec?.id || '').match(/_(\d{10,})$/);
    if (m) return Number(m[1]);
    if (rec?.savedAt) {
      const t = Date.parse(rec.savedAt + 'T12:00:00');
      if (!Number.isNaN(t)) return t;
    }
    return 0;
  }

  function mergeWords(wA = [], wB = [], tombWords = {}) {
    const map = new Map();
    const put = (w) => {
      if (!w || !w.normKey) return;
      const nk = w.normKey;
      const ts = Number(w.updatedAt) || 0;
      const tombTs = Number(tombWords[nk]) || 0;
      if (tombTs > ts) return;
      const prev = map.get(nk);
      if (!prev) {
        map.set(nk, JSON.parse(JSON.stringify(w)));
        return;
      }
      const prevTs = Number(prev.updatedAt) || 0;
      const pickNew = ts > prevTs || (ts === prevTs && (w.srsBox || 0) > (prev.srsBox || 0));
      const base = JSON.parse(JSON.stringify(pickNew ? w : prev));
      const other = pickNew ? prev : w;
      const revMap = new Map();
      [...(other.reviews || []), ...(base.reviews || [])].forEach((r) => {
        if (!r) return;
        revMap.set(`${r.date}|${r.mode}|${r.ok}`, r);
      });
      base.reviews = Array.from(revMap.values()).slice(-10);
      map.set(nk, base);
    };
    wA.forEach(put);
    wB.forEach(put);
    return Array.from(map.values());
  }

  function mergeGrammarMap(gA = {}, gB = {}) {
    const out = {};
    const keys = new Set([...Object.keys(gA || {}), ...Object.keys(gB || {})]);
    const rank = { unseen: 0, concept: 1, input: 2, output: 3 };
    keys.forEach((k) => {
      const a = gA?.[k];
      const b = gB?.[k];
      if (!a) { out[k] = { ...b }; return; }
      if (!b) { out[k] = { ...a }; return; }
      const ta = Number(a.lastPracticed) || 0;
      const tb = Number(b.lastPracticed) || 0;
      const newer = tb > ta ? b : a;
      const older = tb > ta ? a : b;
      const st = (rank[newer.status] || 0) >= (rank[older.status] || 0) ? newer.status : older.status;
      out[k] = {
        status: st,
        inputCount: Math.max(Number(a.inputCount) || 0, Number(b.inputCount) || 0),
        outputCount: Math.max(Number(a.outputCount) || 0, Number(b.outputCount) || 0),
        blindspot: Boolean(newer.blindspot),
        lastPracticed: Math.max(ta, tb)
      };
    });
    return out;
  }

  function mergeVaultList(listA = [], listB = [], prefix, tombVaults = {}) {
    const norm = (s) => C().normalizeKey(s);
    const keyOf = (x) => prefix === 'gv_'
      ? prefix + norm(x.original_sentence || x.formula || x.id)
      : prefix + norm(x.word || x.phrase || x.id);
    const map = new Map();
    const put = (x) => {
      if (!x) return;
      const k = keyOf(x);
      const ts = Number(x.updatedAt) || 0;
      const tombTs = Number(tombVaults[k]) || 0;
      if (tombTs > ts) return;
      const prev = map.get(k);
      if (!prev) {
        map.set(k, JSON.parse(JSON.stringify(x)));
        return;
      }
      const prevTs = Number(prev.updatedAt) || 0;
      if (ts > prevTs || (ts === prevTs && (x.srsBox || 0) > (prev.srsBox || 0))) {
        map.set(k, JSON.parse(JSON.stringify(x)));
      }
    };
    listA.forEach(put);
    listB.forEach(put);
    return Array.from(map.values());
  }

  function mergePayloads(localFull, remote, opts = {}) {
    if (!remote || typeof remote !== 'object') return JSON.parse(JSON.stringify(localFull));
    const applyCaps = Boolean(opts.applyCaps);
    const tomb = mergeTombstones(localFull._tombstones, remote._tombstones);

    const localPrefsTs = Number(localFull._prefsUpdatedAt) || 0;
    const remotePrefsTs = Number(remote._prefsUpdatedAt) || 0;
    const useRemotePrefs = remotePrefsTs > localPrefsTs;
    const prefSrc = useRemotePrefs ? remote : localFull;

    const merged = JSON.parse(JSON.stringify(localFull));
    merged._tombstones = tomb;
    merged._prefsUpdatedAt = Math.max(localPrefsTs, remotePrefsTs);
    merged._coachConfig = useRemotePrefs ? (remote._coachConfig ?? null) : (localFull._coachConfig ?? null);

    ['targetExamDate', 'dayMode', 'accentStrategy', 'lockedVoiceName', 'listeningPace', 'ttsEngine', 'ttsTierLimit', 'ttsAllowModules']
      .forEach((k) => { if (prefSrc[k] !== undefined) merged[k] = JSON.parse(JSON.stringify(prefSrc[k])); });

    merged.words = mergeWords(localFull.words, remote.words, tomb.words);
    merged.activeDates = Array.from(new Set([...(localFull.activeDates || []), ...(remote.activeDates || [])])).sort();
    merged.wpmHistory = Array.from(new Set([...(localFull.wpmHistory || []), ...(remote.wpmHistory || [])])).slice(-30);

    // todayDone
    const tdA = localFull.todayDone || {};
    const tdB = remote.todayDone || {};
    if (tdA.date && tdA.date === tdB.date) {
      merged.todayDone = {
        date: tdA.date,
        listening: Boolean(tdA.listening || tdB.listening),
        reading: Boolean(tdA.reading || tdB.reading),
        vocab: Boolean(tdA.vocab || tdB.vocab),
        quiz: Boolean(tdA.quiz || tdB.quiz),
        drama: Boolean(tdA.drama || tdB.drama)
      };
    } else {
      merged.todayDone = (tdB.date || '') > (tdA.date || '') ? { ...tdB } : { ...tdA };
    }

    // dailyCounts
    const dcA = localFull.dailyCounts || {};
    const dcB = remote.dailyCounts || {};
    if (dcA.date && dcA.date === dcB.date) {
      merged.dailyCounts = {
        date: dcA.date,
        newSaved: Math.max(Number(dcA.newSaved) || 0, Number(dcB.newSaved) || 0),
        reviewed: Math.max(Number(dcA.reviewed) || 0, Number(dcB.reviewed) || 0)
      };
    } else {
      merged.dailyCounts = (dcB.date || '') > (dcA.date || '') ? { ...dcB } : { ...dcA };
    }

    // ttsQuotaStats
    const tqA = localFull.ttsQuotaStats || { datePT: '', models: {} };
    const tqB = remote.ttsQuotaStats || { datePT: '', models: {} };
    if (tqA.datePT && tqA.datePT === tqB.datePT) {
      const mOut = {};
      const mKeys = new Set([...Object.keys(tqA.models || {}), ...Object.keys(tqB.models || {})]);
      mKeys.forEach((m) => {
        const ma = tqA.models?.[m] || {};
        const mb = tqB.models?.[m] || {};
        mOut[m] = {
          ok: Math.max(Number(ma.ok) || 0, Number(mb.ok) || 0),
          r429: Math.max(Number(ma.r429) || 0, Number(mb.r429) || 0),
          exhausted: Boolean(ma.exhausted || mb.exhausted)
        };
      });
      merged.ttsQuotaStats = { datePT: tqA.datePT, models: mOut };
    } else {
      merged.ttsQuotaStats = (tqB.datePT || '') > (tqA.datePT || '') ? JSON.parse(JSON.stringify(tqB)) : JSON.parse(JSON.stringify(tqA));
    }

    // recentHistory + _idbBlobs
    const limits = window.DTConfig?.get('API_TUNING.sync.maxSyncedHistory') || { reading: 12, listening: 6, drama: 6, speaking: 8 };
    const mergedBlobs = { ...(remote._idbBlobs || {}), ...(localFull._idbBlobs || {}) };
    const finalBlobs = {};
    merged.recentHistory = { listening: [], reading: [], speaking: [], drama: [] };
    ['reading', 'listening', 'drama', 'speaking'].forEach((kind) => {
      const hMap = new Map();
      const addRec = (r) => {
        if (!r || !r.id) return;
        const ts = extractRecTs(r);
        if ((Number(tomb.history[r.id]) || 0) > ts) return;
        const prev = hMap.get(r.id);
        if (!prev || (!prev.pinned && r.pinned) || (!prev.data && r.data)) {
          hMap.set(r.id, JSON.parse(JSON.stringify(r)));
        }
      };
      (localFull.recentHistory?.[kind] || []).forEach(addRec);
      (remote.recentHistory?.[kind] || []).forEach(addRec);
      const sorted = Array.from(hMap.values()).sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return extractRecTs(b) - extractRecTs(a);
      });
      let kept = sorted;
      if (applyCaps) {
        const pinned = sorted.filter(x => x.pinned);
        const unpinned = sorted.filter(x => !x.pinned);
        const cap = Number(limits[kind]) || 8;
        kept = [...pinned, ...unpinned.slice(0, Math.max(0, cap - pinned.length))];
      }
      merged.recentHistory[kind] = kept;
      kept.forEach((r) => {
        if (r.idbKey && mergedBlobs[r.idbKey] != null) {
          finalBlobs[r.idbKey] = mergedBlobs[r.idbKey];
        }
      });
    });
    merged._idbBlobs = finalBlobs;

    // _vaults
    const vA = localFull._vaults || {};
    const vB = remote._vaults || {};
    const ghOut = {};
    ['reading', 'listening', 'drama'].forEach((mod) => {
      const arr = [...(vA.dt_gen_history?.[mod] || []), ...(vB.dt_gen_history?.[mod] || [])];
      const seen = new Set();
      ghOut[mod] = arr.filter((x) => {
        const k = JSON.stringify(x);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      }).slice(0, 20);
    });
    merged._vaults = {
      dt_idiom_vault: mergeVaultList(vA.dt_idiom_vault, vB.dt_idiom_vault, 'iv_', tomb.vaults),
      dt_grammar_vault: mergeVaultList(vA.dt_grammar_vault, vB.dt_grammar_vault, 'gv_', tomb.vaults),
      dt_grammar_map_state: mergeGrammarMap(vA.dt_grammar_map_state, vB.dt_grammar_map_state),
      dt_gen_history: ghOut
    };

    if (applyCaps) merged.lookupCache = {};
    return merged;
  }

  function scheduleSync(tier = 'minor') {
    const cfg = loadSyncConfig();
    if (!cfg.autoSync || !cfg.repo || !cfg.pat) return;
    const syncCfg = window.DTConfig?.get('API_TUNING.sync') || {};
    const delay = tier === 'milestone'
      ? (Number(syncCfg.milestoneDebounceMs) || 5000)
      : (Number(syncCfg.minorDebounceMs) || 60000);
    const targetAt = Date.now() + delay;
    if (_debounceTimer && _scheduledAt > 0 && _scheduledAt <= targetAt) {
      return; // Keep earlier deadline
    }
    if (_debounceTimer) clearTimeout(_debounceTimer);
    _scheduledAt = targetAt;
    _debounceTimer = setTimeout(() => {
      _debounceTimer = null;
      _scheduledAt = 0;
      syncNow({ silent: true });
    }, delay);
  }

  function markDirty(tier = 'minor') {
    const cfg = saveSyncConfig({ dirty: true });
    if (cfg.autoSync && cfg.repo && cfg.pat) {
      scheduleSync(tier);
    }
    notifyUI();
  }

  function isBlankLocalDevice(localFull) {
    if (!localFull || typeof localFull !== 'object') return true;
    const hasDates = Array.isArray(localFull.activeDates) && localFull.activeDates.length > 0;
    const hasHist = ['reading', 'listening', 'drama', 'speaking']
      .some(k => Array.isArray(localFull.recentHistory?.[k]) && localFull.recentHistory[k].length > 0);
    const hasWordUpdates = Array.isArray(localFull.words) && localFull.words.some(w => (w.updatedAt || 0) > 0);
    const hasPrefs = (Number(localFull._prefsUpdatedAt) || 0) > 0;
    return !hasDates && !hasHist && !hasWordUpdates && !hasPrefs;
  }

  async function syncNow(opts = {}) {
    const cfg = loadSyncConfig();
    if (!cfg.repo || !cfg.pat) {
      if (!opts.silent) C().showToast('請先貼上 GitHub PAT');
      return { ok: false };
    }
    if (_isSyncing) return { ok: false, busy: true };
    _isSyncing = true;
    _lastError = '';
    _statusText = '同步中...';
    notifyUI();

    try {
      const localFull = await C().buildBackupPayload({ syncMode: false });
      const remoteInfo = await githubGet(cfg);
      _lastCheckTs = Date.now();

      // Blank new device + existing cloud data -> adopt cloud directly without pushing
      if (remoteInfo.exists && isBlankLocalDevice(localFull)) {
        await C().restoreBackupPayload(remoteInfo.payload, { awaitBlobs: true, clearMissingConfig: true });
        C().reloadStateFromStorage();
        const bytes = new TextEncoder().encode(JSON.stringify(remoteInfo.payload)).length;
        saveSyncConfig({ dirty: false, lastSha: remoteInfo.sha, lastSyncAt: Date.now(), lastSizeBytes: bytes });
        _statusText = '已同步（已載入雲端）';
        if (!opts.silent) C().showToast(`☁️ 已自動從雲端載入你的學習進度（${Math.round(bytes / 1024)} KB）`);
        return { ok: true, bytes };
      }

      // Merge for local writeback (preserves full local history)
      const mergedLocal = remoteInfo.exists
        ? mergePayloads(localFull, remoteInfo.payload, { applyCaps: false })
        : localFull;

      if (remoteInfo.exists) {
        await C().restoreBackupPayload(mergedLocal, { awaitBlobs: true, clearMissingConfig: true });
        C().reloadStateFromStorage();
      }

      // Build capped payload for GitHub push
      const localForPush = await C().buildBackupPayload({ syncMode: true });
      const pushObj = remoteInfo.exists
        ? mergePayloads(localForPush, remoteInfo.payload, { applyCaps: true })
        : localForPush;
      const pushStr = JSON.stringify(pushObj);
      const pushBytes = new TextEncoder().encode(pushStr).length;
      const warnBytes = window.DTConfig?.get('API_TUNING.sync.warnBytes', 800 * 1024) || (800 * 1024);

      const remoteStr = remoteInfo.payload ? JSON.stringify(remoteInfo.payload) : '';
      let newSha = remoteInfo.sha || '';
      if (!remoteInfo.exists || pushStr !== remoteStr) {
        try {
          newSha = await githubPut(cfg, pushStr, remoteInfo.exists ? remoteInfo.sha : '');
        } catch (putErr) {
          if (putErr?.status === 409) {
            const retryRemote = await githubGet(cfg);
            const retryMergedLocal = retryRemote.exists
              ? mergePayloads(mergedLocal, retryRemote.payload, { applyCaps: false })
              : mergedLocal;
            await C().restoreBackupPayload(retryMergedLocal, { awaitBlobs: true, clearMissingConfig: true });
            C().reloadStateFromStorage();
            const retryPush = retryRemote.exists
              ? mergePayloads(localForPush, retryRemote.payload, { applyCaps: true })
              : localForPush;
            newSha = await githubPut(cfg, JSON.stringify(retryPush), retryRemote.sha || '');
          } else {
            throw putErr;
          }
        }
      }

      saveSyncConfig({
        dirty: false,
        lastSha: newSha,
        lastSyncAt: Date.now(),
        lastSizeBytes: pushBytes
      });
      _statusText = pushBytes > warnBytes ? '已同步（體積偏大）' : '已同步';
      if (pushBytes > warnBytes && !opts.silent) {
        C().showToast(`⚠️ sync.json 已達 ${Math.round(pushBytes / 1024)} KB，建議清理部分置頂舊文`);
      } else if (!opts.silent) {
        C().showToast(`☁️ 同步完成（${Math.round(pushBytes / 1024)} KB）`);
      }
      return { ok: true, bytes: pushBytes };
    } catch (e) {
      _lastError = e.message || '同步失敗';
      _statusText = '同步失敗';
      if (!opts.silent) C().showToast('☁️ 同步失敗：' + _lastError);
      return { ok: false, error: _lastError };
    } finally {
      _isSyncing = false;
      notifyUI();
    }
  }

  async function pullOverwriteLocal() {
    const cfg = loadSyncConfig();
    if (!cfg.repo || !cfg.pat) return C().showToast('請先填寫 GitHub Repo 與 PAT');
    if (_isSyncing) return;
    _isSyncing = true;
    _statusText = '從雲端覆蓋中...';
    notifyUI();
    try {
      const remoteInfo = await githubGet(cfg);
      if (!remoteInfo.exists || !remoteInfo.payload) {
        throw new Error('雲端尚無 sync.json');
      }
      await C().restoreBackupPayload(remoteInfo.payload, { awaitBlobs: true, clearMissingConfig: true });
      C().reloadStateFromStorage();
      saveSyncConfig({ dirty: false, lastSha: remoteInfo.sha, lastSyncAt: Date.now() });
      _statusText = '已從雲端覆蓋';
      C().showToast('☁️ 已從雲端覆蓋本機資料');
    } catch (e) {
      _lastError = e.message;
      _statusText = '覆蓋失敗';
      C().showToast('覆蓋失敗：' + e.message);
    } finally {
      _isSyncing = false;
      notifyUI();
    }
  }

  async function pushOverwriteRemote() {
    const cfg = loadSyncConfig();
    if (!cfg.repo || !cfg.pat) return C().showToast('請先填寫 GitHub Repo 與 PAT');
    if (_isSyncing) return;
    _isSyncing = true;
    _statusText = '覆蓋雲端中...';
    notifyUI();
    try {
      const remoteInfo = await githubGet(cfg);
      const localPush = await C().buildBackupPayload({ syncMode: true });
      const pushStr = JSON.stringify(localPush);
      const pushBytes = new TextEncoder().encode(pushStr).length;
      const newSha = await githubPut(cfg, pushStr, remoteInfo.exists ? remoteInfo.sha : '');
      saveSyncConfig({ dirty: false, lastSha: newSha, lastSyncAt: Date.now(), lastSizeBytes: pushBytes });
      _statusText = '已覆蓋雲端';
      C().showToast(`☁️ 已用本機覆蓋雲端（${Math.round(pushBytes / 1024)} KB）`);
    } catch (e) {
      _lastError = e.message;
      _statusText = '上傳失敗';
      C().showToast('上傳失敗：' + e.message);
    } finally {
      _isSyncing = false;
      notifyUI();
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      const cfg = loadSyncConfig();
      if (!cfg.autoSync || !cfg.repo || !cfg.pat) return;
      if (document.visibilityState === 'visible') {
        if (!_isSyncing && (cfg.dirty || Date.now() - _lastCheckTs > 30000)) {
          syncNow({ silent: true });
        }
      } else if (document.visibilityState === 'hidden' && cfg.dirty && !_isSyncing) {
        C().buildBackupPayload({ syncMode: true }).then((obj) => {
          const str = JSON.stringify(obj);
          const bytes = new TextEncoder().encode(str).length;
          if (bytes <= 60 * 1024 && cfg.lastSha) {
            githubPut(cfg, str, cfg.lastSha, true)
              .then((sha) => saveSyncConfig({ dirty: false, lastSha: sha, lastSyncAt: Date.now(), lastSizeBytes: bytes }))
              .catch(() => {});
          }
        }).catch(() => {});
      }
    });
  }

  return {
    getConfig: loadSyncConfig,
    saveConfig: saveSyncConfig,
    getStatus: () => ({ statusText: _statusText, lastError: _lastError, isSyncing: _isSyncing, ...loadSyncConfig() }),
    markDirty,
    syncNow,
    pullOverwriteLocal,
    pushOverwriteRemote
  };
})();
