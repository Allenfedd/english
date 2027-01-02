/* ============================================================================
   DTVoice Submodule: Persistent IDB Audio Cache, Unified Gemini TTS & Upgrade Controller
   ============================================================================ */
window.__DTVoiceModules = window.__DTVoiceModules || {};
window.__DTVoiceModules.ttsCache = function createVoiceTtsCache(_deps) {
  const {
    accentToStylePrompt,
    buildGeminiTTSCacheKey,
    getMultiSpeakerCacheKey,
    ensureWavArrayBuffer,
    getEnsureAudioContext,
    getUpdateVoiceDiagUI
  } = _deps;

  const TTS_MODELS = [
    'gemini-3.8-flash-tts',
    'gemini-3.8-flash-lite-tts',
    'gemini-3.1-flash-tts-preview',
    'gemini-2.5-flash-preview-tts'
  ];

  const IDB_NAME = 'dt_english_audio_cache_v1';
  const IDB_STORE = 'clips';
  const MEM_LRU_MAX = 60;
  const IDB_LRU_MAX = 80;

  let idbPromise = null;
  let preferredTtsModel = null;
  let geminiTtsCooldownUntil = 0;
  let lastTtsErrorNotified = false;
  let lastTtsError = '';

  const geminiAudioCache = new Map();
  const geminiInflight = new Map();

  function memCacheGet(key) {
    if (!geminiAudioCache.has(key)) return null;
    const val = geminiAudioCache.get(key);
    // Refresh LRU order
    geminiAudioCache.delete(key);
    geminiAudioCache.set(key, val);
    return val;
  }

  function memCacheSet(key, val) {
    if (geminiAudioCache.has(key)) geminiAudioCache.delete(key);
    geminiAudioCache.set(key, val);
    while (geminiAudioCache.size > MEM_LRU_MAX) {
      const oldest = geminiAudioCache.keys().next().value;
      if (oldest === undefined) break;
      geminiAudioCache.delete(oldest);
    }
  }

  // Reset idbPromise on failure/close so transient IndexedDB errors can self-recover
  function openAudioDB() {
    if (idbPromise) return idbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    const pending = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onclose = () => { if (idbPromise === pending) idbPromise = null; };
          db.onversionchange = () => {
            try { db.close(); } catch (e) {}
            if (idbPromise === pending) idbPromise = null;
          };
          resolve(db);
        };
        req.onerror = () => {
          if (idbPromise === pending) idbPromise = null;
          resolve(null);
        };
        req.onblocked = () => {
          if (idbPromise === pending) idbPromise = null;
          resolve(null);
        };
      } catch (e) {
        if (idbPromise === pending) idbPromise = null;
        resolve(null);
      }
    });
    idbPromise = pending;
    return pending;
  }

  async function idbGetAudio(key) {
    try {
      const db = await openAudioDB();
      if (!db) return null;
      return await new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const req = tx.objectStore(IDB_STORE).get(key);
          req.onsuccess = () => {
            const val = req.result || null;
            if (val && val.wavBuf && val.wavBuf.byteLength > 44) resolve(val);
            else resolve(null);
          };
          req.onerror = () => resolve(null);
        } catch (e) { resolve(null); }
      });
    } catch (e) { return null; }
  }

  function _pruneIdbAudioLru(db) {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.openCursor();
      const rows = [];
      req.onsuccess = () => {
        const cur = req.result;
        if (cur) {
          rows.push({ key: cur.key, savedAt: Number(cur.value?.savedAt || 0) });
          cur.continue();
          return;
        }
        if (rows.length <= IDB_LRU_MAX) return;
        rows.sort((a, b) => a.savedAt - b.savedAt);
        const dropCount = rows.length - IDB_LRU_MAX;
        for (let i = 0; i < dropCount; i++) {
          try { store.delete(rows[i].key); } catch (e) {}
        }
      };
    } catch (e) {}
  }

  async function idbPutAudio(key, val) {
    try {
      if (!val || !val.wavBuf || val.wavBuf.byteLength <= 44) return false;
      const db = await openAudioDB();
      if (!db) return false;
      const saved = await new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(val, key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
          tx.onabort = () => resolve(false);
        } catch (e) { resolve(false); }
      });
      if (saved) _pruneIdbAudioLru(db);
      return saved;
    } catch (e) { return false; }
  }

  async function clearAudioCache() {
    geminiAudioCache.clear();
    try {
      const db = await openAudioDB();
      if (!db) return;
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
    } catch (e) {}
  }

  async function getCachedAudioEntry(key) {
    const hit = memCacheGet(key);
    if (hit) return hit;
    const idbHit = await idbGetAudio(key);
    if (idbHit && idbHit.wavBuf) {
      const entry = { wavBuf: idbHit.wavBuf, audioBuf: null, model: (idbHit.model || 'cached') + ' (快取)' };
      memCacheSet(key, entry);
      return entry;
    }
    return null;
  }

  function isGeminiTTSEnabled() {
    const C = window.DTCore;
    if (!C) return false;
    return Boolean(C.getApiKey() && Date.now() >= geminiTtsCooldownUntil);
  }

  function getRemainingTtsCount() {
    const C = window.DTCore;
    if (!C) return 0;
    const limit = C.getState()?.ttsTierLimit || 15;
    const stats = C.getTtsQuotaStats?.()?.models || {};
    return TTS_MODELS.reduce((sum, id) => {
      const rec = stats[id];
      if (rec?.exhausted) return sum;
      return sum + Math.max(0, limit - (rec?.ok || 0));
    }, 0);
  }

  function getLastTtsError() {
    return lastTtsError;
  }

  function clearTtsCooldown() {
    geminiTtsCooldownUntil = 0;
    lastTtsErrorNotified = false;
    lastTtsError = '';
  }

  // Unified 4-model Gemini TTS fallback runner shared by single-speaker and multi-speaker synthesis
  async function _runGeminiTtsAttempts({ key, attempts, forceRefresh = false, signal = null, timeoutMs = 0, notifyToast = false }) {
    const C = window.DTCore;
    const apiKey = C?.getApiKey?.();
    if (!apiKey) {
      lastTtsError = '尚未設定 Gemini API Key';
      return null;
    }
    if (!forceRefresh) {
      const mem = memCacheGet(key);
      if (mem) return mem;
      if (geminiInflight.has(key)) return geminiInflight.get(key);
    }

    const updateDiag = (msg) => {
      const fn = typeof getUpdateVoiceDiagUI === 'function' ? getUpdateVoiceDiagUI() : null;
      if (fn) fn(msg);
    };

    const task = (async () => {
      const idbHit = forceRefresh ? null : await idbGetAudio(key);
      if (idbHit && idbHit.wavBuf) {
        let audioBuf = null;
        const ctx = typeof getEnsureAudioContext === 'function' ? getEnsureAudioContext()?.() : null;
        if (ctx) {
          try { audioBuf = await ctx.decodeAudioData(idbHit.wavBuf.slice(0)); } catch (e) {}
        }
        const entry = { wavBuf: idbHit.wavBuf, audioBuf, model: (idbHit.model || 'cached') + ' (快取)' };
        memCacheSet(key, entry);
        lastTtsError = '';
        return entry;
      }

      const ordered = attempts.slice();
      if (preferredTtsModel) {
        ordered.sort((a, b) => (a.model === preferredTtsModel ? -1 : (b.model === preferredTtsModel ? 1 : 0)));
      }
      const quotaStats = C?.getTtsQuotaStats?.();
      const activeAttempts = quotaStats?.models
        ? ordered.filter(a => !quotaStats.models[a.model]?.exhausted)
        : ordered;

      const runOne = async (att) => {
        const ac = new AbortController();
        let timedOut = false;
        const timer = timeoutMs > 0 ? setTimeout(() => { timedOut = true; ac.abort(); }, timeoutMs) : null;
        const onExtAbort = () => ac.abort();
        if (signal) {
          if (signal.aborted) {
            if (timer) clearTimeout(timer);
            const abErr = new Error('已取消生成真人音檔');
            abErr.aborted = true;
            throw abErr;
          }
          signal.addEventListener('abort', onExtAbort, { once: true });
        }
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${att.model}:generateContent?key=${encodeURIComponent(apiKey)}`;
          return await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(att.body),
            signal: ac.signal
          });
        } catch (fetchErr) {
          if (signal?.aborted) {
            const abErr = new Error('已取消生成真人音檔');
            abErr.aborted = true;
            throw abErr;
          }
          if (timedOut || fetchErr?.name === 'AbortError') {
            throw new Error(timeoutMs > 0 ? `連線逾時（超過 ${Math.round(timeoutMs / 1000)} 秒）` : '連線逾時，請重試');
          }
          throw new Error('網路連線中斷');
        } finally {
          if (timer) clearTimeout(timer);
          if (signal) signal.removeEventListener('abort', onExtAbort);
        }
      };

      let lastErr = '';
      let saw429 = false;
      for (const att of activeAttempts) {
        if (signal?.aborted) {
          lastErr = '已取消生成真人音檔';
          break;
        }
        try {
          let res = await runOne(att);
          if (res.status === 503 && !signal?.aborted) {
            await new Promise(r => setTimeout(r, 1200));
            if (!signal?.aborted) res = await runOne(att);
          }
          if (!res.ok) {
            if (res.status === 429) {
              saw429 = true;
              C?.recordTtsUsage?.(att.model, '429');
            }
            lastErr = `${att.model} HTTP ${res.status}`;
            continue;
          }
          const data = await res.json();
          const parts = data?.candidates?.[0]?.content?.parts || [];
          const audioPart = parts.find(p => p.inlineData && p.inlineData.data);
          if (audioPart) {
            preferredTtsModel = att.model;
            lastTtsError = '';
            C?.recordTtsUsage?.(att.model, 'ok');
            const wavBuf = ensureWavArrayBuffer(audioPart.inlineData.data, audioPart.inlineData.mimeType || '');
            let audioBuf = null;
            const ctx = typeof getEnsureAudioContext === 'function' ? getEnsureAudioContext()?.() : null;
            if (ctx) {
              try { audioBuf = await ctx.decodeAudioData(wavBuf.slice(0)); } catch (e) {}
            }
            const entry = { wavBuf, audioBuf, model: att.model };
            memCacheSet(key, entry);
            await idbPutAudio(key, { wavBuf, model: att.model, savedAt: Date.now() });
            return entry;
          }
          lastErr = `${att.model} 無音訊輸出`;
        } catch (e) {
          lastErr = e.message || '網路異常';
          if (e.aborted) break;
        }
      }

      if (!activeAttempts.length) {
        saw429 = true;
        lastErr = '今日所有 TTS 模型皆已達 429 上限';
      }
      if (saw429) geminiTtsCooldownUntil = Date.now() + 5 * 60 * 1000;
      lastTtsError = lastErr || '真人音檔生成失敗';

      if (lastErr) {
        updateDiag(saw429 ? 'Gemini TTS 配額已滿 (429)，改用系統語音' : `Gemini TTS 退回系統語音 (${lastErr})`);
        if (notifyToast && !lastTtsErrorNotified) {
          lastTtsErrorNotified = true;
          window.DTCore?.showToast?.(
            saw429
              ? 'Gemini TTS 配額已用盡（429），已自動切換為系統語音朗讀'
              : `Gemini TTS 暫時無法使用（${lastErr}），已改用系統語音`
          );
        }
      }
      return null;
    })();

    geminiInflight.set(key, task);
    try {
      return await task;
    } finally {
      geminiInflight.delete(key);
    }
  }

  async function synthesizeGeminiTTS(text, opts = {}) {
    if (Date.now() < geminiTtsCooldownUntil) return null;
    const cleanText = String(text || '').trim();
    if (!cleanText) return null;
    const key = buildGeminiTTSCacheKey(cleanText, opts);
    const voiceName = opts.voiceName || 'Kore';
    const styleHint = opts.stylePrompt ? `${opts.stylePrompt}` : '';
    const promptText = styleHint ? `Say in a ${styleHint} tone: ${cleanText}` : cleanText;

    const body38 = {
      contents: [{ role: 'user', parts: [styleHint ? { text: cleanText, speechMetadata: { style: styleHint } } : { text: cleanText }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { languageCode: opts.accent || 'en-US', voiceConfig: { prebuiltVoiceConfig: { voiceName } } }
      }
    };
    const bodyPreview = {
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } }
      }
    };

    return _runGeminiTtsAttempts({
      key,
      attempts: [
        { model: 'gemini-3.8-flash-tts', body: body38 },
        { model: 'gemini-3.8-flash-lite-tts', body: body38 },
        { model: 'gemini-3.1-flash-tts-preview', body: bodyPreview },
        { model: 'gemini-2.5-flash-preview-tts', body: bodyPreview }
      ],
      forceRefresh: Boolean(opts.forceRefresh),
      signal: opts.signal || null,
      timeoutMs: typeof opts.timeoutMs === 'number' ? opts.timeoutMs : 0,
      notifyToast: true
    });
  }

  async function synthesizeMultiSpeakerTTS(dialogueSpec = {}, ttsOpts = {}) {
    if (Date.now() < geminiTtsCooldownUntil) {
      lastTtsError = 'Gemini TTS 429 冷卻中（請稍候或至設定重置）';
      return null;
    }
    const parsedSpec = getMultiSpeakerCacheKey(dialogueSpec);
    if (!parsedSpec) {
      lastTtsError = '對話格式不支援雙人合成';
      return null;
    }
    const { key, speakers, turns } = parsedSpec;

    const speakerVoiceConfigs = speakers.map(sp => ({
      speaker: sp.alias,
      voiceConfig: { prebuiltVoiceConfig: { voiceName: sp.voiceName || 'Kore' } }
    }));
    const spkStyleMap = {};
    speakers.forEach(sp => { spkStyleMap[sp.alias] = sp.style || accentToStylePrompt(sp.accent); });

    const parts38 = turns.map(t => {
      const baseSt = spkStyleMap[t.speaker] || '';
      const st = t.style ? (baseSt ? `${baseSt}; ${t.style}` : t.style) : baseSt;
      return st
        ? { text: String(t.text).trim(), speechMetadata: { speaker: t.speaker, style: st } }
        : { text: String(t.text).trim(), speechMetadata: { speaker: t.speaker } };
    });
    const speakerDirectionLines = speakers.map(sp => `${sp.alias}: ${spkStyleMap[sp.alias]}`).join('\n');
    const scriptText = `Speaker voice & accent directions:\n${speakerDirectionLines}\n\nTTS the following conversation between ${speakers[0].alias} and ${speakers[1].alias}:\n` +
      turns.map(t => `${t.speaker}: ${String(t.text).trim()}`).join('\n');

    const body38 = {
      contents: [{ role: 'user', parts: parts38 }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { multiSpeakerVoiceConfig: { speakerVoiceConfigs } } }
    };
    const bodyPreview = {
      contents: [{ parts: [{ text: scriptText }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { multiSpeakerVoiceConfig: { speakerVoiceConfigs } } }
    };

    return _runGeminiTtsAttempts({
      key,
      attempts: [
        { model: 'gemini-3.8-flash-tts', body: body38 },
        { model: 'gemini-3.8-flash-lite-tts', body: body38 },
        { model: 'gemini-3.1-flash-tts-preview', body: bodyPreview },
        { model: 'gemini-2.5-flash-preview-tts', body: bodyPreview }
      ],
      forceRefresh: Boolean(ttsOpts.forceRefresh),
      signal: ttsOpts.signal || null,
      timeoutMs: typeof ttsOpts.timeoutMs === 'number' && ttsOpts.timeoutMs > 0 ? ttsOpts.timeoutMs : 0,
      notifyToast: false
    });
  }

  async function hasCachedMultiSpeaker(dialogueSpec = {}) {
    const parsed = getMultiSpeakerCacheKey(dialogueSpec);
    const key = parsed?.key || '';
    if (!key) return false;
    if (geminiAudioCache.has(key)) return true;
    const hit = await idbGetAudio(key);
    return Boolean(hit && hit.wavBuf);
  }

  async function upgradeMultiSpeakerAudio(dialogueSpec = {}, ttsOpts = {}) {
    if (!dialogueSpec || (dialogueSpec.speakers || []).length !== 2 || (dialogueSpec.turns || []).length < 2) {
      lastTtsError = '對話格式不支援雙人合成';
      return null;
    }
    if (!isGeminiTTSEnabled(dialogueSpec.module)) {
      lastTtsError = !window.DTCore?.getApiKey?.() ? '尚未設定 Gemini API Key' : 'Gemini TTS 目前冷卻中，請稍候或至設定重置';
      return null;
    }
    return synthesizeMultiSpeakerTTS(dialogueSpec, ttsOpts);
  }

  // Shared Gemini TTS upgrade controller for Listening & Drama (eliminates duplicated polling/abort logic)
  function createTtsUpgradeController(cfg = {}) {
    let upgrading = false;
    let elapsedSec = 0;
    let timer = null;
    let abortCtrl = null;
    let runToken = 0;

    function _clearTimer() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    function reset() {
      runToken++;
      _clearTimer();
      if (abortCtrl) {
        try { abortCtrl.abort(); } catch (e) {}
        abortCtrl = null;
      }
      upgrading = false;
      elapsedSec = 0;
    }

    function cancel(notify = true) {
      if (!upgrading) return false;
      reset();
      if (notify && typeof cfg.onCancel === 'function') cfg.onCancel();
      return true;
    }

    async function start(opts = {}) {
      if (upgrading) return null;
      const spec = typeof cfg.getSpec === 'function' ? cfg.getSpec() : null;
      if (!spec) {
        if (typeof cfg.onUnavailable === 'function') cfg.onUnavailable('目前無可合成的對話腳本');
        return null;
      }
      const token = ++runToken;
      upgrading = true;
      elapsedSec = 0;
      abortCtrl = new AbortController();
      if (typeof cfg.onStart === 'function') cfg.onStart();
      _clearTimer();
      timer = setInterval(() => {
        if (token !== runToken) { _clearTimer(); return; }
        elapsedSec++;
        if (typeof cfg.onTick === 'function') cfg.onTick(elapsedSec);
      }, 1000);

      try {
        const res = await upgradeMultiSpeakerAudio(spec, {
          forceRefresh: Boolean(opts.forceRefresh),
          signal: abortCtrl.signal,
          timeoutMs: opts.timeoutMs || cfg.timeoutMs || 95000
        });
        if (token !== runToken) return null;
        _clearTimer();
        upgrading = false;
        abortCtrl = null;
        if (res && (res.wavBuf || res.audioBuf)) {
          if (typeof cfg.onSuccess === 'function') cfg.onSuccess(res, spec);
          return res;
        }
        const err = getLastTtsError() || '真人音檔生成失敗';
        if (typeof cfg.onError === 'function') cfg.onError(err);
        return null;
      } catch (e) {
        if (token !== runToken) return null;
        _clearTimer();
        upgrading = false;
        abortCtrl = null;
        if (typeof cfg.onError === 'function') cfg.onError(e?.message || '真人音檔生成失敗');
        return null;
      }
    }

    return {
      isUpgrading: () => upgrading,
      getElapsedSec: () => elapsedSec,
      start,
      cancel,
      reset
    };
  }

  return {
    TTS_MODELS,
    openAudioDB,
    idbGetAudio,
    idbPutAudio,
    memCacheGet,
    memCacheSet,
    getCachedAudioEntry,
    clearAudioCache,
    isGeminiTTSEnabled,
    getRemainingTtsCount,
    getLastTtsError,
    clearTtsCooldown,
    synthesizeGeminiTTS,
    synthesizeMultiSpeakerTTS,
    hasCachedMultiSpeaker,
    upgradeMultiSpeakerAudio,
    createTtsUpgradeController
  };
};
