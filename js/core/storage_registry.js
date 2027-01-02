/* ============================================================================
   Core Sub-Module: Declarative 23-Key Storage Registry, IDB Adapter & V6->V7 Migration
   Registers on window.__DTCoreModules.storage
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};

window.__DTCoreModules.storage = function createCoreStorage() {
  const STORAGE_KEY = 'dual_track_english_os_v6';
  const API_KEY_STORAGE = 'dual_track_gemini_api_key';
  const FONT_SCALE_STORAGE = 'dual_track_font_scale_v6';
  const LOADED_PACKS_KEY = 'dt_loaded_packs';
  const GIST_ID_KEY = 'dt_gist_sync_id';
  const GIST_TOKEN_KEY = 'dt_gist_sync_token';
  const GIST_LAST_SYNC_KEY = 'dt_gist_last_sync';
  const GIST_SYNC_FILENAME = 'dt_sync_state.json';
  const ERROR_LOG_KEY = 'dt_error_log';
  const CHUNK_SRS_KEY = 'dt_chunk_srs';
  const CHUNK_SRS_OVERFLOW_KEY = 'dt_chunk_srs_overflow';
  const INPUT_LOG_KEY = 'dt_input_log';
  const OUTPUT_LOG_KEY = 'dt_output_log';
  const GRAMMAR_VAULT_KEY = 'dt_grammar_vault';
  const IDIOM_VAULT_KEY = 'dt_idiom_vault';
  const GRAMMAR_MAP_STATE_KEY = 'dt_grammar_map_state';
  const GEN_HISTORY_KEY = 'dt_gen_history';
  const WORD_CACHE_KEY = 'dt_word_cache';
  const AI_QUOTA_KEY = 'dt_ai_quota_v1';
  const STRATEGY_KEY = 'dt_exam_strategy_v1';
  const RECENT_SPK_MISSIONS_KEY = 'dt_recent_speaking_missions';
  const S3_STARTERS_KEY = 'dt_s3_recent_starters';
  const HIDE_EST_SCORE_KEY = 'dt_hide_estimated_score';
  const SCAFFOLD_PREF_KEY = 'dt_reading_scaffold_mode_v1';

  // Declarative 23-key + 2-IDB storage manifest (single source of truth for backup, merge, reset, audit)
  const STORAGE_REGISTRY = Object.freeze({
    localStorage: Object.freeze([
      { key: STORAGE_KEY, category: 'state', personal: true, backup: true, clearOnReset: true },
      { key: API_KEY_STORAGE, category: 'credential', personal: false, backup: false, clearOnReset: false },
      { key: FONT_SCALE_STORAGE, category: 'pref', personal: false, backup: false, clearOnReset: false },
      { key: LOADED_PACKS_KEY, category: 'pack_index', personal: true, backup: false, clearOnReset: true },
      { key: GIST_ID_KEY, category: 'credential', personal: false, backup: false, clearOnReset: false },
      { key: GIST_TOKEN_KEY, category: 'credential', personal: false, backup: false, clearOnReset: false },
      { key: GIST_LAST_SYNC_KEY, category: 'sync_meta', personal: false, backup: false, clearOnReset: true },
      { key: ERROR_LOG_KEY, category: 'vault', personal: true, backup: true, clearOnReset: true },
      { key: CHUNK_SRS_KEY, category: 'vault', personal: true, backup: true, clearOnReset: true },
      { key: CHUNK_SRS_OVERFLOW_KEY, category: 'vault_idb_overflow', personal: true, backup: true, clearOnReset: true },
      { key: INPUT_LOG_KEY, category: 'vault', personal: true, backup: true, clearOnReset: true },
      { key: OUTPUT_LOG_KEY, category: 'vault', personal: true, backup: true, clearOnReset: true },
      { key: GRAMMAR_VAULT_KEY, category: 'vault', personal: true, backup: true, clearOnReset: true },
      { key: IDIOM_VAULT_KEY, category: 'vault', personal: true, backup: true, clearOnReset: true },
      { key: GRAMMAR_MAP_STATE_KEY, category: 'vault', personal: true, backup: true, clearOnReset: true },
      { key: GEN_HISTORY_KEY, category: 'vault', personal: true, backup: true, clearOnReset: true },
      { key: WORD_CACHE_KEY, category: 'cache', personal: false, backup: false, clearOnReset: true },
      { key: AI_QUOTA_KEY, category: 'quota', personal: false, backup: false, clearOnReset: true },
      { key: STRATEGY_KEY, category: 'vault', personal: true, backup: true, clearOnReset: true },
      { key: RECENT_SPK_MISSIONS_KEY, category: 'history_meta', personal: true, backup: false, clearOnReset: true },
      { key: S3_STARTERS_KEY, category: 'history_meta', personal: true, backup: false, clearOnReset: true },
      { key: HIDE_EST_SCORE_KEY, category: 'pref', personal: false, backup: false, clearOnReset: false },
      { key: SCAFFOLD_PREF_KEY, category: 'pref', personal: false, backup: false, clearOnReset: false }
    ]),
    idbDatabases: Object.freeze([
      { name: 'dt_english_data_v1', store: 'kv_blobs', prefixes: ['hist_reading_', 'hist_listening_', 'hist_drama_', 'hist_speaking_', 'hist_grammar_drills_', 'dt_chunk_srs_overflow', 'exam_note_'] },
      { name: 'dt_english_audio_cache_v1', store: 'clips', prefixes: ['tts_'] }
    ])
  });

  function lsGet(key, fallback = null) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) { return fallback; }
  }

  function lsSet(key, val) {
    try {
      localStorage.setItem(key, String(val));
      return true;
    } catch (e) { return false; }
  }

  function lsRemove(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch (e) { return false; }
  }

  function lsGetJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (e) { return fallback; }
  }

  function lsSetJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) { return false; }
  }

  /* ---- IndexedDB Adapter (dt_english_data_v1) with retry-on-failure & awaited delete ---- */
  const DATA_IDB_NAME = 'dt_english_data_v1';
  const DATA_IDB_STORE = 'kv_blobs';
  const DATA_LS_FALLBACK_PREFIX = 'dt_blob_fb_';
  let dataIdbPromise = null;
  const _blobMemCache = new Map();

  function openDataDB() {
    if (dataIdbPromise) return dataIdbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    dataIdbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DATA_IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(DATA_IDB_STORE)) {
            db.createObjectStore(DATA_IDB_STORE);
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          // Clear cached handle if browser unexpectedly closes IDB (Safari/iOS tab background)
          db.onclose = () => { dataIdbPromise = null; };
          resolve(db);
        };
        req.onerror = () => {
          dataIdbPromise = null; // Allow future retry instead of caching permanent null
          resolve(null);
        };
        req.onblocked = () => {
          dataIdbPromise = null;
          resolve(null);
        };
      } catch (e) {
        dataIdbPromise = null;
        resolve(null);
      }
    });
    return dataIdbPromise;
  }

  const storageAdapter = {
    getBlobSync(key) {
      if (!key) return null;
      if (_blobMemCache.has(key)) return _blobMemCache.get(key);
      try {
        const raw = localStorage.getItem(DATA_LS_FALLBACK_PREFIX + key);
        if (raw) {
          const parsed = JSON.parse(raw);
          _blobMemCache.set(key, parsed);
          return parsed;
        }
      } catch (e) {}
      return null;
    },
    async getBlob(key) {
      if (!key) return null;
      if (_blobMemCache.has(key)) return _blobMemCache.get(key);
      const db = await openDataDB();
      if (db) {
        const hit = await new Promise((resolve) => {
          try {
            const tx = db.transaction(DATA_IDB_STORE, 'readonly');
            const req = tx.objectStore(DATA_IDB_STORE).get(key);
            req.onsuccess = () => resolve(req.result ?? null);
            req.onerror = () => resolve(null);
          } catch (e) { resolve(null); }
        });
        if (hit !== null) {
          _blobMemCache.set(key, hit);
          return hit;
        }
      }
      return storageAdapter.getBlobSync(key);
    },
    async setBlob(key, val) {
      if (!key) return false;
      _blobMemCache.set(key, val);
      const db = await openDataDB();
      if (db) {
        const ok = await new Promise((resolve) => {
          try {
            const tx = db.transaction(DATA_IDB_STORE, 'readwrite');
            tx.objectStore(DATA_IDB_STORE).put(val, key);
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
          } catch (e) { resolve(false); }
        });
        if (ok) return true;
      }
      try {
        localStorage.setItem(DATA_LS_FALLBACK_PREFIX + key, JSON.stringify(val));
        return true;
      } catch (e) { return false; }
    },
    async deleteBlob(key) {
      if (!key) return false;
      _blobMemCache.delete(key);
      const db = await openDataDB();
      if (db) {
        await new Promise((resolve) => {
          try {
            const tx = db.transaction(DATA_IDB_STORE, 'readwrite');
            tx.objectStore(DATA_IDB_STORE).delete(key);
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
          } catch (e) { resolve(false); }
        });
      }
      try { localStorage.removeItem(DATA_LS_FALLBACK_PREFIX + key); } catch (e) {}
      return true;
    },
    async clearAllBlobs() {
      _blobMemCache.clear();
      const db = await openDataDB();
      if (db) {
        await new Promise((resolve) => {
          try {
            const tx = db.transaction(DATA_IDB_STORE, 'readwrite');
            tx.objectStore(DATA_IDB_STORE).clear();
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
          } catch (e) { resolve(false); }
        });
      }
      try {
        const toRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(DATA_LS_FALLBACK_PREFIX)) toRemove.push(k);
        }
        toRemove.forEach(k => localStorage.removeItem(k));
      } catch (e) {}
    }
  };

  function isQuotaExceeded(err) {
    return Boolean(
      err && (
        err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014
      )
    );
  }

  /**
   * Idempotent V6 -> V7 boot migration:
   * Moves heavy inline recentHistory payloads across ALL 4 modules (reading, listening, drama, speaking)
   * into IndexedDB while preserving lightweight metadata in localStorage.
   */
  function offloadHeavyHistoryToIDB(targetState) {
    if (!targetState || !targetState.recentHistory) return false;
    let moved = false;
    ['reading', 'listening', 'drama', 'speaking'].forEach((kind) => {
      const list = targetState.recentHistory[kind];
      if (!Array.isArray(list)) return;
      list.forEach((rec) => {
        if (rec && rec.data && !rec.idbKey) {
          const idbKey = `hist_${kind}_${rec.id}`;
          storageAdapter.setBlob(idbKey, rec.data);
          rec.idbKey = idbKey;
          delete rec.data;
          moved = true;
        }
      });
    });
    return moved;
  }

  function migrateLocalStateV6ToV7(targetState) {
    if (!targetState || typeof targetState !== 'object') return false;
    let changed = false;
    if (offloadHeavyHistoryToIDB(targetState)) changed = true;
    if ((targetState._storageSchemaVer || 6) < 7) {
      targetState._storageSchemaVer = 7;
      changed = true;
    }
    return changed;
  }

  return {
    STORAGE_KEY,
    API_KEY_STORAGE,
    FONT_SCALE_STORAGE,
    LOADED_PACKS_KEY,
    GIST_ID_KEY,
    GIST_TOKEN_KEY,
    GIST_LAST_SYNC_KEY,
    GIST_SYNC_FILENAME,
    ERROR_LOG_KEY,
    CHUNK_SRS_KEY,
    CHUNK_SRS_OVERFLOW_KEY,
    INPUT_LOG_KEY,
    OUTPUT_LOG_KEY,
    GRAMMAR_VAULT_KEY,
    IDIOM_VAULT_KEY,
    GRAMMAR_MAP_STATE_KEY,
    GEN_HISTORY_KEY,
    WORD_CACHE_KEY,
    AI_QUOTA_KEY,
    STRATEGY_KEY,
    RECENT_SPK_MISSIONS_KEY,
    S3_STARTERS_KEY,
    HIDE_EST_SCORE_KEY,
    STORAGE_REGISTRY,
    lsGet,
    lsSet,
    lsRemove,
    lsGetJson,
    lsSetJson,
    openDataDB,
    storageAdapter,
    isQuotaExceeded,
    offloadHeavyHistoryToIDB,
    migrateLocalStateV6ToV7
  };
};
