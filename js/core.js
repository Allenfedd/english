/* ============================================================================
   英語實戰 v7.0 (dt_english_os_v6) — Thin Core Composition Facade
   Composes window.DTCore from js/core/*.js submodules with zero circular init.
   ============================================================================ */
window.DTCore = (() => {
  const _M = window.__DTCoreModules || {};
  const MODELS = [
    { id: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen（預設：主力）' },
    { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash（備援｜2027 同價建議用 Hydrogen）' },
    { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite（極速回應）' }
  ];

  // Live lazy-proxy table so every submodule sees final bound methods regardless of instantiation order
  const _mods = {};
  const _storage = _M.storage();
  _mods.storage = _storage;

  const _deps = {
    ..._storage,
    MODELS,
    // State & vocab proxies
    getState: (...a) => _mods.stateVocab.getState(...a),
    setState: (...a) => _mods.stateVocab.setState(...a),
    saveState: (...a) => _mods.stateVocab.saveState(...a),
    buildInitialState: (...a) => _mods.stateVocab.buildInitialState(...a),
    loadState: (...a) => _mods.stateVocab.loadState(...a),
    reloadStateFromStorage: (...a) => _mods.stateVocab.reloadStateFromStorage(...a),
    getTodayStr: (...a) => _mods.stateVocab.getTodayStr(...a),
    getPacificDateKey: (...a) => _mods.stateVocab.getPacificDateKey(...a),
    normalizeKey: (...a) => _mods.stateVocab.normalizeKey(...a),
    normalizeVocabPayload: (...a) => _mods.stateVocab.normalizeVocabPayload(...a),
    normalizeWordStatus: (...a) => _mods.stateVocab.normalizeWordStatus(...a),
    stripLegacySrsFields: (...a) => _mods.stateVocab.stripLegacySrsFields(...a),
    inferGrammarTag: (...a) => _mods.stateVocab.inferGrammarTag(...a),
    makeWordRecord: (...a) => _mods.stateVocab.makeWordRecord(...a),
    makeSentenceFixRecord: (...a) => _mods.stateVocab.makeSentenceFixRecord(...a),
    addDays: (...a) => _mods.stateVocab.addDays(...a),
    calcStreak: (...a) => _mods.stateVocab.calcStreak(...a),
    getDailyCounts: (...a) => _mods.stateVocab.getDailyCounts(...a),
    getAverageWPM: (...a) => _mods.stateVocab.getAverageWPM(...a),
    getGrammarWeaknessStats: (...a) => _mods.stateVocab.getGrammarWeaknessStats(...a),
    incrementSpoken: (...a) => _mods.stateVocab.incrementSpoken(...a),
    addSentenceFix: (...a) => _mods.stateVocab.addSentenceFix(...a),
    addWordsWithDedup: (...a) => _mods.stateVocab.addWordsWithDedup(...a),
    stampChangedWordStatuses: (...a) => _mods.stateVocab.stampChangedWordStatuses(...a),
    isGistAutoSyncDue: (...a) => _mods.stateVocab.isGistAutoSyncDue(...a),
    getIsSyncingGist: (...a) => _mods.stateVocab.getIsSyncingGist(...a),
    setIsSyncingGist: (...a) => _mods.stateVocab.setIsSyncingGist(...a),
    getIsRestoringFromSync: (...a) => _mods.stateVocab.getIsRestoringFromSync(...a),
    setIsRestoringFromSync: (...a) => _mods.stateVocab.setIsRestoringFromSync(...a),
    // Metrics & utils proxies
    pickRandom: (...a) => _mods.metricsUtils.pickRandom(...a),
    escapeHtml: (...a) => _mods.metricsUtils.escapeHtml(...a),
    escapeAttr: (...a) => _mods.metricsUtils.escapeAttr(...a),
    escapeRegex: (...a) => _mods.metricsUtils.escapeRegex(...a),
    calcKeywordOverlap: (...a) => _mods.metricsUtils.calcKeywordOverlap(...a),
    getDueCounts: (...a) => _mods.metricsUtils.getDueCounts(...a),
    getLearningDashboardStats: (...a) => _mods.metricsUtils.getLearningDashboardStats(...a),
    getGrammarMasteryStats: (...a) => _mods.metricsUtils.getGrammarMasteryStats(...a),
    // History & weekend proxies
    getRecentHistory: (...a) => _mods.historyWeekend.getRecentHistory(...a),
    loadRecentHistoryData: (...a) => _mods.historyWeekend.loadRecentHistoryData(...a),
    saveIdbHistoryPatch: (...a) => _mods.historyWeekend.saveIdbHistoryPatch(...a),
    getWeekendState: (...a) => _mods.historyWeekend.getWeekendState(...a),
    // UI proxies
    icon: (...a) => _mods.ui.icon(...a),
    showToast: (...a) => _mods.ui.showToast(...a),
    hideToast: (...a) => _mods.ui.hideToast(...a),
    renderGlobalMetrics: (...a) => _mods.ui.renderGlobalMetrics(...a),
    // AI helpers & engine proxies
    safeStorageGet: (...a) => _mods.aiHelpers.safeStorageGet(...a),
    safeStorageSet: (...a) => _mods.aiHelpers.safeStorageSet(...a),
    safeStorageRemove: (...a) => _mods.aiHelpers.safeStorageRemove(...a),
    getApiKey: (...a) => _mods.aiHelpers.getApiKey(...a),
    getSelectedModel: (...a) => _mods.aiHelpers.getSelectedModel(...a),
    buildCoachSystemInstruction: (...a) => _mods.aiHelpers.buildCoachSystemInstruction(...a),
    lemmatizeWord: (...a) => _mods.aiHelpers.lemmatizeWord(...a),
    normalizeVocabItem: (...a) => _mods.aiHelpers.normalizeVocabItem(...a),
    getWordCacheItem: (...a) => _mods.aiHelpers.getWordCacheItem(...a),
    // Vaults & logs proxies
    getGrammarVault: (...a) => _mods.vaults.getGrammarVault(...a),
    getIdiomVault: (...a) => _mods.vaults.getIdiomVault(...a),
    hasGrammarVaultItem: (...a) => _mods.vaults.hasGrammarVaultItem(...a),
    hasIdiomVaultItem: (...a) => _mods.vaults.hasIdiomVaultItem(...a),
    addGrammarVaultItem: (...a) => _mods.vaults.addGrammarVaultItem(...a),
    addIdiomVaultItem: (...a) => _mods.vaults.addIdiomVaultItem(...a),
    pickFamiliarGrammarItem: (...a) => _mods.vaults.pickFamiliarGrammarItem(...a),
    pickFamiliarIdiomItem: (...a) => _mods.vaults.pickFamiliarIdiomItem(...a),
    safeReadJson: (...a) => _mods.logsQuota.safeReadJson(...a),
    safeWriteJson: (...a) => _mods.logsQuota.safeWriteJson(...a),
    getErrorLog: (...a) => _mods.logsQuota.getErrorLog(...a),
    saveErrorLog: (...a) => _mods.logsQuota.saveErrorLog(...a),
    getChunkSrsStore: (...a) => _mods.logsQuota.getChunkSrsStore(...a),
    loadFullChunkSrsStore: (...a) => _mods.logsQuota.loadFullChunkSrsStore(...a),
    saveChunkSrsStore: (...a) => _mods.logsQuota.saveChunkSrsStore(...a),
    getInputLog: (...a) => _mods.logsQuota.getInputLog(...a),
    saveInputLog: (...a) => _mods.logsQuota.saveInputLog(...a),
    getOutputLog: (...a) => _mods.logsQuota.getOutputLog(...a),
    saveOutputLog: (...a) => _mods.logsQuota.saveOutputLog(...a),
    mergeErrorLogData: (...a) => _mods.logsQuota.mergeErrorLogData(...a),
    mergeChunkSrsData: (...a) => _mods.logsQuota.mergeChunkSrsData(...a),
    mergeByIdLog: (...a) => _mods.logsQuota.mergeByIdLog(...a),
    recordAiCall: (...a) => _mods.logsQuota.recordAiCall(...a),
    // Grammar map, coach picks & diversity proxies
    getGrammarMasterNodes: () => _mods.grammarMap.GRAMMAR_MASTER_NODES,
    getGrammarNodeById: (...a) => _mods.grammarMap.getGrammarNodeById(...a),
    isValidGrammarId: (...a) => _mods.grammarMap.isValidGrammarId(...a),
    normalizeGrammarIds: (...a) => _mods.grammarMap.normalizeGrammarIds(...a),
    resolveGrammarIdFromTagOrText: (...a) => _mods.grammarMap.resolveGrammarIdFromTagOrText(...a),
    getGrammarMapState: (...a) => _mods.grammarMap.getGrammarMapState(...a),
    getGrammarMapSummary: (...a) => _mods.grammarMap.getGrammarMapSummary(...a),
    getActiveGrammarMission: (...a) => _mods.grammarMap.getActiveGrammarMission(...a),
    setGrammarNodeBlindspot: (...a) => _mods.grammarMap.setGrammarNodeBlindspot(...a),
    getCoachPicksRegistry: () => _mods.coachPicks._coachPicksRegistry,
    _buildCoachPicksInnerHtml: (...a) => _mods.coachPicks._buildCoachPicksInnerHtml(...a),
    getGenHistory: (...a) => _mods.diversity.getGenHistory(...a),
    recordGenHistory: (...a) => _mods.diversity.recordGenHistory(...a),
    // Sync proxies
    mergeBackupPayload: (...a) => _mods.syncBackup.mergeBackupPayload(...a),
    syncWithGist: (...a) => _mods.syncBackup.syncWithGist(...a)
  };

  _mods.stateVocab = _M.stateVocab(_deps);
  _mods.metricsUtils = _M.metricsUtils(_deps);
  _mods.historyWeekend = _M.historyWeekend(_deps);
  _mods.ui = _M.ui(_deps);
  _mods.aiHelpers = _M.aiHelpers(_deps);
  _mods.ai = _M.ai(_deps);
  _mods.vaults = _M.vaults(_deps);
  _mods.logsQuota = _M.logsQuota(_deps);
  _mods.grammarMap = _M.grammarMap(_deps);
  _mods.coachPicks = _M.coachPicks(_deps);
  _mods.diversity = _M.diversity(_deps);
  _mods.syncBackup = _M.syncBackup(_deps);
  _mods.syncPacks = _M.syncPacks(_deps);

  const api = {
    MODELS,
    STORAGE_REGISTRY: _storage.STORAGE_REGISTRY,
    storageAdapter: _storage.storageAdapter,
    migrateLocalStateV6ToV7: _storage.migrateLocalStateV6ToV7,
    ..._mods.stateVocab,
    ..._mods.metricsUtils,
    ..._mods.historyWeekend,
    ..._mods.ui,
    ..._mods.aiHelpers,
    ..._mods.ai,
    ..._mods.vaults,
    ..._mods.logsQuota,
    ..._mods.grammarMap,
    ..._mods.coachPicks,
    ..._mods.diversity,
    ..._mods.syncBackup,
    ..._mods.syncPacks
  };

  // Keep internal helper hooks non-public so export snapshot stays clean
  delete api.setState;
  delete api.stampChangedWordStatuses;
  delete api.isGistAutoSyncDue;
  delete api.scheduleGistPush;
  delete api.getIsSyncingGist;
  delete api.setIsSyncingGist;
  delete api.getIsRestoringFromSync;
  delete api.setIsRestoringFromSync;
  delete api.saveWeekendState;
  delete api.buildInitialState;
  delete api.normalizeWordStatus;
  delete api.stripLegacySrsFields;
  delete api.makeWordRecord;
  delete api.makeSentenceFixRecord;
  delete api.incrementDailyCount;
  delete api.safeStorageGet;
  delete api.safeStorageSet;
  delete api.safeStorageRemove;
  delete api.normalizeVocabItem;
  delete api.safeReadJson;
  delete api.safeWriteJson;
  delete api.mergeErrorLogData;
  delete api.mergeChunkSrsData;
  delete api.mergeByIdLog;
  delete api._coachPicksRegistry;
  delete api._buildCoachPicksInnerHtml;
  delete api.saveLoadedPackIds;
  delete api.getIsoWeekId;

  return api;
})();
