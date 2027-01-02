/* ============================================================================
   DTVoice Submodule: Session-Guarded Audio Context, Playback & Speech Queue
   ============================================================================ */
window.__DTVoiceModules = window.__DTVoiceModules || {};
window.__DTVoiceModules.player = function createVoicePlayer(_deps) {
  const {
    pickVoiceForAccent,
    buildGeminiTTSCacheKey,
    splitSpeakChunks,
    isGeminiTTSEnabled,
    memCacheGet,
    synthesizeGeminiTTS,
    getStopMic,
    hasActiveMic
  } = _deps;

  let iOSUnlocked = false;
  let queueTimers = [];
  let queueIntervals = [];
  let queueCancelled = false;
  let queuePaused = false;
  let pendingQueueNext = null;
  let audioCtx = null;
  let activeSource = null;
  let activeHtmlAudio = null;
  let activeAudioUrl = '';
  let activeAudioPaused = false;
  let activeUtterance = null;
  let lastSynthCancelTs = 0;
  let lastSpokenVoiceLabel = '尚未播放';

  // Monotonic token invalidated on every stopAll() or new top-level playback to prevent audio overlap
  let _playSessionId = 0;

  function ensureAudioContext() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (audioCtx && audioCtx.state === 'closed') audioCtx = null;
    if (!audioCtx) {
      try { audioCtx = new AC(); } catch (e) { return null; }
    }
    return audioCtx;
  }

  async function resumeOrRecreateAudioContext() {
    let ctx = ensureAudioContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      try { await ctx.resume(); } catch (e) {}
    }
    if (ctx.state === 'interrupted' || ctx.state === 'closed') {
      try { await ctx.close(); } catch (e) {}
      audioCtx = null;
      ctx = ensureAudioContext();
      if (ctx && ctx.state === 'suspended') {
        try { await ctx.resume(); } catch (e) {}
      }
    }
    return ctx;
  }

  function unlockIOSAudio() {
    if (iOSUnlocked) return;
    iOSUnlocked = true;
    if (typeof document !== 'undefined') {
      document.removeEventListener('touchstart', unlockIOSAudio);
      document.removeEventListener('click', unlockIOSAudio);
    }
    if ('speechSynthesis' in window) {
      try {
        const silent = new SpeechSynthesisUtterance('');
        silent.volume = 0;
        window.speechSynthesis.speak(silent);
      } catch (e) {}
    }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('touchstart', unlockIOSAudio, { passive: true });
    document.addEventListener('click', unlockIOSAudio, { passive: true });
  }

  function updateVoiceDiagUI(label) {
    lastSpokenVoiceLabel = label;
    const el = document.getElementById('voice-diag-label');
    if (el) el.textContent = label;
  }

  function getLastVoiceLabel() {
    return lastSpokenVoiceLabel;
  }

  function clearQueueTimers() {
    queueTimers.forEach(t => clearTimeout(t));
    queueTimers = [];
    queueIntervals.forEach(t => clearInterval(t));
    queueIntervals = [];
  }

  function isAudioBusy() {
    return Boolean(
      (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) ||
      activeSource ||
      (activeHtmlAudio && !activeHtmlAudio.paused)
    );
  }

  function stopActiveAudio() {
    activeAudioPaused = false;
    if (activeHtmlAudio) {
      try {
        activeHtmlAudio.onended = null;
        activeHtmlAudio.onerror = null;
        activeHtmlAudio.pause();
      } catch (e) {}
      activeHtmlAudio = null;
    }
    if (activeAudioUrl) {
      const oldUrl = activeAudioUrl;
      activeAudioUrl = '';
      setTimeout(() => { try { URL.revokeObjectURL(oldUrl); } catch (e) {} }, 1200);
    }
    if (activeSource) {
      try {
        activeSource.onended = null;
        activeSource.stop();
        activeSource.disconnect();
      } catch (e) {}
      activeSource = null;
    }
    if (audioCtx && (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted')) {
      try { audioCtx.resume(); } catch (e) {}
    }
  }

  function stopAll() {
    _playSessionId++;
    queueCancelled = true;
    queuePaused = false;
    pendingQueueNext = null;
    activeUtterance = null;
    clearQueueTimers();
    stopActiveAudio();
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        lastSynthCancelTs = Date.now();
      } catch (e) {}
    }
  }

  function beginSession() {
    stopAll();
    queueCancelled = false;
    return _playSessionId;
  }

  function pauseCurrent() {
    queuePaused = true;
    if (activeHtmlAudio && !activeHtmlAudio.paused) {
      try {
        activeHtmlAudio.pause();
        activeAudioPaused = true;
        return true;
      } catch (e) {}
    }
    if (activeSource && audioCtx && audioCtx.state === 'running') {
      try {
        audioCtx.suspend();
        activeAudioPaused = true;
        return true;
      } catch (e) {}
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.pause(); return true; } catch (e) {}
    }
    return true;
  }

  function resumeCurrent() {
    queuePaused = false;
    if (pendingQueueNext) {
      const fn = pendingQueueNext;
      pendingQueueNext = null;
      fn();
      return true;
    }
    if (activeHtmlAudio && activeAudioPaused) {
      try {
        activeHtmlAudio.play();
        activeAudioPaused = false;
        return true;
      } catch (e) {}
    }
    if (activeSource && audioCtx && activeAudioPaused) {
      try {
        audioCtx.resume();
        activeAudioPaused = false;
        return true;
      } catch (e) {}
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.resume(); return true; } catch (e) {}
    }
    return false;
  }

  async function playWavEntry(entry, opts = {}) {
    const sid = opts._sessionId ?? _playSessionId;
    stopActiveAudio();
    if (queueCancelled || sid !== _playSessionId) return;

    if (entry.wavBuf && typeof Audio !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
      try {
        const blob = new Blob([entry.wavBuf], { type: 'audio/wav' });
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.playsInline = true;
        audio.preload = 'auto';
        audio.playbackRate = opts.playbackRate || 1.0;
        try {
          audio.preservesPitch = true;
          audio.webkitPreservesPitch = true;
        } catch (e) {}
        activeHtmlAudio = audio;
        activeAudioUrl = url;
        activeAudioPaused = false;

        let settled = false;
        const cleanup = () => {
          if (activeHtmlAudio === audio) {
            activeHtmlAudio = null;
            activeAudioPaused = false;
          }
          if (activeAudioUrl === url) {
            activeAudioUrl = '';
            setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 1200);
          }
        };
        audio.onended = () => {
          if (settled) return;
          settled = true;
          cleanup();
          if (sid === _playSessionId && !queueCancelled && opts.onEnd) opts.onEnd();
        };
        audio.onerror = () => {
          if (settled) return;
          settled = true;
          cleanup();
          if (sid !== _playSessionId || queueCancelled) return;
          if (opts.onError) opts.onError();
          else if (opts.onEnd) opts.onEnd();
        };

        await audio.play();
        if (sid !== _playSessionId || queueCancelled) {
          stopActiveAudio();
          return;
        }
        return;
      } catch (e) {
        stopActiveAudio();
        if (sid !== _playSessionId || queueCancelled) return;
        if (e && e.name === 'NotAllowedError') {
          window.DTCore?.showToast?.('⚠️ 瀏覽器阻擋自動播放，請再點一次播放鍵收聽');
          if (opts.onBlocked) { opts.onBlocked(); return; }
        }
      }
    }

    const ctx = await resumeOrRecreateAudioContext();
    if (sid !== _playSessionId || queueCancelled) return;
    if (!ctx) {
      if (opts.onError) opts.onError();
      return;
    }
    try {
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
        window.DTCore?.showToast?.('⚠️ 瀏覽器阻擋自動播放，請再點一次播放鍵收聽');
        if (opts.onBlocked) { opts.onBlocked(); return; }
      }
      if (!entry.audioBuf && entry.wavBuf) {
        entry.audioBuf = await ctx.decodeAudioData(entry.wavBuf.slice(0));
      }
      if (!entry.audioBuf || queueCancelled || sid !== _playSessionId) return;
      const src = ctx.createBufferSource();
      src.buffer = entry.audioBuf;
      src.playbackRate.value = opts.playbackRate || 1.0;
      src.connect(ctx.destination);
      activeSource = src;
      activeAudioPaused = false;
      src.onended = () => {
        if (activeSource === src) {
          activeSource = null;
          activeAudioPaused = false;
        }
        if (sid === _playSessionId && !queueCancelled && opts.onEnd) opts.onEnd();
      };
      src.start(0);
    } catch (e) {
      if (activeSource) activeSource = null;
      if (sid !== _playSessionId || queueCancelled) return;
      if (opts.onError) opts.onError();
      else if (opts.onEnd) opts.onEnd();
    }
  }

  function speakWebSpeech(text, opts = {}) {
    if (!('speechSynthesis' in window)) {
      window.DTCore?.showToast?.('此瀏覽器不支援語音朗讀');
      if (opts.onEnd) opts.onEnd();
      return;
    }
    const hadMic = Boolean(typeof hasActiveMic === 'function' && hasActiveMic());
    if (hadMic && typeof getStopMic === 'function') getStopMic()?.();

    let cancelledNow = false;
    let sid = opts._sessionId;
    if (!opts.keepQueue) {
      if (isAudioBusy()) {
        stopAll();
        cancelledNow = true;
      } else {
        _playSessionId++;
        clearQueueTimers();
      }
      queueCancelled = false;
      sid = _playSessionId;
    } else if (sid == null) {
      sid = _playSessionId;
    }

    const chunks = splitSpeakChunks(text, 240);
    if (!chunks.length) {
      if (sid === _playSessionId && !queueCancelled && opts.onEnd) opts.onEnd();
      return;
    }

    const speakChunksSequentially = () => {
      if (sid !== _playSessionId || queueCancelled) return;
      let cIdx = 0;
      const playChunk = (skipVoice = false) => {
        if (sid !== _playSessionId || queueCancelled) return;
        if (cIdx >= chunks.length) {
          activeUtterance = null;
          if (opts.onEnd) opts.onEnd();
          return;
        }
        const u = new SpeechSynthesisUtterance(chunks[cIdx]);
        activeUtterance = u; // Prevent browser GC from dropping onend
        const resolved = skipVoice
          ? { voice: null, pitch: 1.0 }
          : (opts._resolvedVoice ? { voice: opts._resolvedVoice, pitch: 1.0 } : pickVoiceForAccent(opts.accent || 'en-US', opts.speakerIndex || 0, opts.gender || null));
        if (resolved.voice) {
          u.voice = resolved.voice;
          u.lang = resolved.voice.lang;
          updateVoiceDiagUI(`${resolved.voice.name} (${resolved.voice.lang})`);
        } else {
          u.lang = opts.accent || 'en-US';
          updateVoiceDiagUI(`系統預設 (${u.lang})`);
        }
        u.volume = 1.0;
        u.rate = opts.rate || 1.0;
        u.pitch = 1.0;
        u.onend = () => {
          if (sid !== _playSessionId || queueCancelled) return;
          cIdx++;
          playChunk(false);
        };
        u.onerror = (ev) => {
          if (sid !== _playSessionId || queueCancelled) return;
          const errCode = ev && ev.error ? ev.error : '';
          if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
            activeUtterance = null;
            if (opts.onBlocked) opts.onBlocked(errCode);
            return;
          }
          if (resolved.voice && !skipVoice) {
            playChunk(true);
            return;
          }
          cIdx++;
          playChunk(false);
        };
        try {
          if (window.speechSynthesis.paused) window.speechSynthesis.resume();
          window.speechSynthesis.speak(u);
        } catch (e) {
          cIdx++;
          playChunk(false);
        }
      };
      playChunk(false);
    };

    const sinceCancel = Date.now() - lastSynthCancelTs;
    const cancelDelay = cancelledNow || sinceCancel < 120 ? Math.max(90, 120 - sinceCancel) : 0;
    const delayMs = hadMic ? 180 : cancelDelay;
    if (delayMs > 0) {
      const t = setTimeout(speakChunksSequentially, delayMs);
      queueTimers.push(t);
    } else {
      speakChunksSequentially();
    }
  }

  function speak(text, opts = {}) {
    unlockIOSAudio();
    if (opts.useGeminiTTS && isGeminiTTSEnabled(opts.module)) {
      let sid = opts._sessionId;
      if (!opts.keepQueue) {
        sid = beginSession();
      } else if (sid == null) {
        sid = _playSessionId;
      }
      const key = buildGeminiTTSCacheKey(text, opts);
      const cached = memCacheGet(key);
      if (cached) {
        updateVoiceDiagUI(`${cached.model} · ${opts.voiceName || 'Kore'} (${opts.accent || 'en-US'})`);
        playWavEntry(cached, {
          _sessionId: sid,
          playbackRate: opts.playbackRate || 1.0,
          onEnd: () => { if (sid === _playSessionId && !queueCancelled && opts.onEnd) opts.onEnd(); },
          onError: () => { if (sid === _playSessionId && !queueCancelled) speakWebSpeech(text, { ...opts, keepQueue: true, _sessionId: sid }); }
        });
        return;
      }
      synthesizeGeminiTTS(text, opts).then((res) => {
        if (sid !== _playSessionId || queueCancelled) return;
        if (res && (res.audioBuf || res.wavBuf)) {
          updateVoiceDiagUI(`${res.model} · ${opts.voiceName || 'Kore'} (${opts.accent || 'en-US'})`);
          playWavEntry(res, {
            _sessionId: sid,
            playbackRate: opts.playbackRate || 1.0,
            onEnd: () => { if (sid === _playSessionId && !queueCancelled && opts.onEnd) opts.onEnd(); },
            onError: () => { if (sid === _playSessionId && !queueCancelled) speakWebSpeech(text, { ...opts, keepQueue: true, _sessionId: sid }); }
          });
        } else {
          speakWebSpeech(text, { ...opts, keepQueue: true, _sessionId: sid });
        }
      });
      return;
    }
    speakWebSpeech(text, opts);
  }

  function playQueue(items, callbacks = {}) {
    const wasBusy = isAudioBusy();
    if (wasBusy) {
      stopAll();
    } else {
      _playSessionId++;
      clearQueueTimers();
    }
    const sid = _playSessionId;
    if (!items || !items.length) {
      if (callbacks.onComplete) callbacks.onComplete();
      return;
    }
    queueCancelled = false;
    let idx = 0;

    const speakerVoiceMap = new Map();
    const usedQueueVoices = new Set();
    items.forEach((it) => {
      const spkIdx = it.speakerIndex || 0;
      if (!speakerVoiceMap.has(spkIdx)) {
        const picked = pickVoiceForAccent(it.accent || 'en-US', spkIdx, it.gender || null, usedQueueVoices);
        if (picked?.voice) usedQueueVoices.add(picked.voice.name);
        speakerVoiceMap.set(spkIdx, picked?.voice || null);
      }
    });

    function runNext() {
      if (sid !== _playSessionId || queueCancelled) return;
      if (idx >= items.length) {
        if (callbacks.onComplete) callbacks.onComplete();
        return;
      }
      const item = items[idx];
      const curIdx = idx;
      if (callbacks.onItemStart) callbacks.onItemStart(curIdx, item);

      const nextItem = items[idx + 1];
      if (nextItem && nextItem.useGeminiTTS && isGeminiTTSEnabled(nextItem.module)) {
        synthesizeGeminiTTS(nextItem.text, nextItem);
      }

      speak(item.text, {
        keepQueue: true,
        _sessionId: sid,
        module: item.module,
        useGeminiTTS: !!item.useGeminiTTS && isGeminiTTSEnabled(item.module),
        voiceName: item.voiceName,
        stylePrompt: item.stylePrompt,
        playbackRate: item.playbackRate,
        accent: item.accent || 'en-US',
        speakerIndex: item.speakerIndex || 0,
        gender: item.gender || null,
        _resolvedVoice: speakerVoiceMap.get(item.speakerIndex || 0) || null,
        rate: item.rate || callbacks.rate || 0.98,
        onBlocked: callbacks.onBlocked,
        onEnd: () => {
          if (sid !== _playSessionId || queueCancelled) return;
          if (callbacks.onItemEnd) callbacks.onItemEnd(curIdx, item);
          idx++;
          const pauseMs = typeof item.pauseAfterMs === 'number' ? item.pauseAfterMs : (callbacks.pauseMs ?? 600);
          if (idx < items.length) {
            const t = setTimeout(() => {
              if (sid !== _playSessionId || queueCancelled) return;
              if (queuePaused) {
                pendingQueueNext = runNext;
                return;
              }
              runNext();
            }, pauseMs);
            queueTimers.push(t);
          } else {
            if (callbacks.onComplete) callbacks.onComplete();
          }
        }
      });
    }

    const first = items[0];
    if (first && first.useGeminiTTS && isGeminiTTSEnabled(first.module)) {
      if (callbacks.onPreparing) callbacks.onPreparing();
      synthesizeGeminiTTS(first.text, first).then(() => {
        if (sid !== _playSessionId || queueCancelled) return;
        if (callbacks.onReady) callbacks.onReady();
        runNext();
      });
      return;
    }

    const sinceCancel = Date.now() - lastSynthCancelTs;
    if (wasBusy || sinceCancel < 120) {
      const startTimer = setTimeout(runNext, Math.max(90, 120 - sinceCancel));
      queueTimers.push(startTimer);
    } else {
      runNext();
    }
  }

  return {
    ensureAudioContext,
    resumeOrRecreateAudioContext,
    unlockIOSAudio,
    updateVoiceDiagUI,
    getLastVoiceLabel,
    stopActiveAudio,
    stopAll,
    beginSession,
    pauseCurrent,
    resumeCurrent,
    playWavEntry,
    speakWebSpeech,
    speak,
    playQueue,
    getPlaySessionId: () => _playSessionId,
    isCancelled: () => queueCancelled,
    isPaused: () => queuePaused,
    trackInterval: (id) => { queueIntervals.push(id); },
    getActiveHtmlAudio: () => activeHtmlAudio,
    setActiveSource: (src) => { activeSource = src; activeAudioPaused = false; },
    getActiveSource: () => activeSource
  };
};
