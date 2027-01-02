/* ============================================================================
   Core Sub-Module: Static Pack Sliding Sync, Lazy Older Pack Loader & Generator State
   Registers on window.__DTCoreModules.syncPacks
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};

window.__DTCoreModules.syncPacks = (deps) => {
  const {
    LOADED_PACKS_KEY,
    GRAMMAR_MAP_STATE_KEY,
    getState,
    saveState,
    getTodayStr,
    addDays,
    normalizeKey,
    getErrorLog,
    getChunkSrsStore,
    getInputLog,
    mergeBackupPayload,
    showToast
  } = deps;

  const DEFAULT_AUTO_SYNC_WINDOW_DAYS = 21;

  function getLoadedPackIds() {
    try {
      const raw = localStorage.getItem(LOADED_PACKS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function saveLoadedPackIds(ids) {
    try { localStorage.setItem(LOADED_PACKS_KEY, JSON.stringify(Array.from(new Set(ids)))); } catch (e) {}
  }

  async function listAvailableStaticPacks() {
    try {
      const resp = await fetch(`./data/manifest.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) return [];
      const manifest = await resp.json();
      const loaded = new Set(getLoadedPackIds());
      return (Array.isArray(manifest?.packs) ? manifest.packs : [])
        .filter(p => p && p.id && p.file)
        .map(p => ({ ...p, loaded: loaded.has(p.id) }))
        .sort((a, b) => String(b.date || b.id).localeCompare(String(a.date || a.id)));
    } catch (e) { return []; }
  }

  async function fetchPackOnDemand(packOrId) {
    const manifestPacks = await listAvailableStaticPacks();
    const target = typeof packOrId === 'string'
      ? manifestPacks.find(p => p.id === packOrId || p.file === packOrId)
      : packOrId;
    if (!target || !target.file) return { ok: false, error: '找不到指定教材包' };
    try {
      const pResp = await fetch(`./data/packs/${encodeURIComponent(target.file)}?t=${Date.now()}`, { cache: 'no-store' });
      if (!pResp.ok) return { ok: false, error: `HTTP ${pResp.status}` };
      const payload = await pResp.json();
      if (!payload || payload._backupFormat !== 'dt_english_os_v6') return { ok: false, error: '教材包格式不符' };
      const added = await mergeBackupPayload(payload);
      const loaded = new Set(getLoadedPackIds());
      if (target.id) loaded.add(target.id);
      saveLoadedPackIds(Array.from(loaded));
      if (typeof showToast === 'function') showToast(`已按需載入教材：${target.date || target.id}`);
      return { ok: true, id: target.id, added };
    } catch (e) {
      return { ok: false, error: e?.message || '載入失敗' };
    }
  }

  /**
   * Sliding-window static pack sync:
   * By default auto-imports only unseen packs within the recent 21 days (from manifest newest date)
   * so long-term growth to 365+ packs never freezes fresh browser boot.
   * Older packs remain available via listAvailableStaticPacks() + fetchPackOnDemand().
   * Pass opts.all = true or opts.windowDays = 0 to sync every unseen pack.
   */
  async function syncStaticPacks(opts = {}) {
    const silent = Boolean(opts.silent);
    const windowDays = opts.all ? 0 : (typeof opts.windowDays === 'number' ? opts.windowDays : DEFAULT_AUTO_SYNC_WINDOW_DAYS);
    const result = { addedPacks: 0, deferredOlderPacks: 0, words: 0, reading: 0, listening: 0, drama: 0, error: null };
    try {
      const resp = await fetch(`./data/manifest.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) return result;
      const manifest = await resp.json();
      const packs = Array.isArray(manifest?.packs) ? manifest.packs : [];
      if (!packs.length) return result;

      const loaded = new Set(getLoadedPackIds());
      let cutoffDate = '';
      if (windowDays > 0) {
        const dated = packs.map(p => String(p?.date || '').slice(0, 10)).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
        const anchorDate = dated.length ? dated[dated.length - 1] : getTodayStr();
        cutoffDate = addDays(anchorDate, -windowDays);
      }

      const allUnseen = packs
        .filter(p => p && p.id && p.file && !loaded.has(p.id))
        .sort((a, b) => String(a.date || a.id).localeCompare(String(b.date || b.id)));

      const unseen = cutoffDate
        ? allUnseen.filter(p => {
            const d = String(p.date || '').slice(0, 10);
            return !/^\d{4}-\d{2}-\d{2}$/.test(d) || d >= cutoffDate;
          })
        : allUnseen;
      result.deferredOlderPacks = allUnseen.length - unseen.length;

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

    const daysSince = (dStr) => {
      if (!dStr) return 0;
      const ms = Date.parse(today + 'T12:00:00Z') - Date.parse(String(dStr).slice(0, 10) + 'T12:00:00Z');
      return Math.max(0, Math.floor(ms / 86400000));
    };
    const rawErrors = (getErrorLog().entries || []).filter(e => {
      if (!e || !e.wrong_en) return false;
      if (e.status === 'active') return true;
      return e.status === 'mastered' && e.recheck_after && String(e.recheck_after) <= today;
    }).map(e => ({
      e,
      weight: (e.status === 'active' ? 3.0 : 0) + Number(e.miss_count || 1) * 2.0 + Math.min(14, daysSince(e.last_seen)) * 0.25 - Number(e.hit_streak || 0) * 1.2
    })).sort((a, b) => b.weight - a.weight);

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

    const cutoff3 = addDays(today, 3);
    const dueChunks = (getChunkSrsStore().cards || [])
      .filter(c => c && c.sched?.state !== 'suspended' && String(c.sched?.due || '') <= cutoff3)
      .sort((a, b) => Number(a.sched?.ease ?? 2.5) - Number(b.sched?.ease ?? 2.5))
      .slice(0, 6)
      .map(c => c.norm_key || c.answer_en)
      .filter(Boolean);

    const cutoff7 = addDays(today, -7);
    const tagFreq = new Map();
    (getInputLog().entries || []).forEach(e => {
      if (!e || String(e.date || '') < cutoff7) return;
      (e.topic_tags || []).forEach(t => {
        const clean = String(t || '').trim().toLowerCase();
        if (clean) tagFreq.set(clean, (tagFreq.get(clean) || 0) + 1);
      });
    });
    const inputThemes = Array.from(tagFreq.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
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
    while (JSON.stringify(payload).length >= 2800 && payload.extraNormKeys.length > 30) {
      payload.extraNormKeys = payload.extraNormKeys.slice(Math.floor(payload.extraNormKeys.length / 2));
    }
    if (JSON.stringify(payload).length >= 2800 && payload.extraNormKeys.length > 0) payload.extraNormKeys = [];
    while (JSON.stringify(payload).length >= 2800 && payload.targetErrors.length > 2) payload.targetErrors.pop();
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

  return {
    getLoadedPackIds,
    saveLoadedPackIds,
    listAvailableStaticPacks,
    fetchPackOnDemand,
    syncStaticPacks,
    buildCompactGeneratorState,
    setDifficultyTier,
    copyGeneratorStateCode
  };
};
