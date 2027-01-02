/* ============================================================================
   DTVoice Submodule: Multi-Speaker Playback, Segment Slicing & Mic/STT
   ============================================================================ */
window.__DTVoiceModules = window.__DTVoiceModules || {};
window.__DTVoiceModules.multiMic = function createVoiceMultiMic(_deps) {
  const {
    buildGeminiTTSCacheKey,
    getMultiSpeakerCacheKey,
    computeTurnBounds,
    findNearestSilenceSec,
    sliceWavByWeightedSegments,
    isGeminiTTSEnabled,
    getLastTtsError,
    getCachedAudioEntry,
    synthesizeMultiSpeakerTTS,
    player
  } = _deps;

  function playMultiSpeakerDialogue(dialogueSpec, callbacks = {}) {
    const sid = player.beginSession();
    const mod = dialogueSpec?.module;
    const fallbackItems = callbacks.fallbackItems || [];

    if (callbacks.forceSystem || !dialogueSpec || !isGeminiTTSEnabled(mod) || (dialogueSpec.speakers || []).length !== 2 || (dialogueSpec.turns || []).length < 2) {
      const sysItems = callbacks.forceSystem
        ? fallbackItems.map(it => ({ ...it, useGeminiTTS: false }))
        : fallbackItems;
      player.playQueue(sysItems, callbacks);
      return;
    }

    if (callbacks.onPreparing) callbacks.onPreparing();
    synthesizeMultiSpeakerTTS(dialogueSpec, { signal: callbacks.signal, timeoutMs: callbacks.timeoutMs }).then((entry) => {
      if (sid !== player.getPlaySessionId() || player.isCancelled()) return;
      if (entry && (entry.audioBuf || entry.wavBuf)) {
        const spkNames = dialogueSpec.speakers.map(s => s.voiceName).join(' × ');
        player.updateVoiceDiagUI(`${entry.model} · 雙人合併 (${spkNames})`);
        const rate = dialogueSpec.playbackRate || 1.0;
        if (callbacks.onReady) callbacks.onReady(entry);

        let progTimer = null;
        const turns = dialogueSpec.turns || [];
        const turnBounds = computeTurnBounds(turns);
        let lastTurnIdx = -1;

        const wavDurSec = (entry.wavBuf && entry.wavBuf.byteLength > 44)
          ? (entry.wavBuf.byteLength - 44) / (24000 * 2)
          : 0;
        const estTotalMs = ((entry.audioBuf?.duration || wavDurSec || turns.length * 3.5) / rate) * 1000;

        if ((callbacks.onProgress || callbacks.onItemStart) && estTotalMs > 0) {
          let elapsedMs = 0;
          let lastTick = Date.now();
          if (callbacks.onItemStart && turns.length) {
            lastTurnIdx = 0;
            callbacks.onItemStart(0, { turnIdx: 0 });
          }
          progTimer = setInterval(() => {
            if (sid !== player.getPlaySessionId() || player.isCancelled()) { clearInterval(progTimer); return; }
            const now = Date.now();
            if (!player.isPaused()) elapsedMs += (now - lastTick);
            lastTick = now;
            let frac = Math.min(0.99, elapsedMs / Math.max(1, estTotalMs));
            const htmlAudio = player.getActiveHtmlAudio();
            if (htmlAudio && htmlAudio.duration > 0 && !isNaN(htmlAudio.duration)) {
              frac = Math.min(0.99, htmlAudio.currentTime / htmlAudio.duration);
            }
            if (callbacks.onProgress) callbacks.onProgress(Math.min(99, Math.round(frac * 100)));
            if (callbacks.onItemStart && turns.length) {
              const found = turnBounds.findIndex(b => frac >= b.start && frac < b.end);
              const tIdx = found >= 0 ? found : turns.length - 1;
              if (tIdx !== lastTurnIdx) {
                lastTurnIdx = tIdx;
                callbacks.onItemStart(tIdx, { turnIdx: tIdx });
              }
            }
          }, 250);
          player.trackInterval(progTimer);
        }

        const clearProg = () => { if (progTimer) { clearInterval(progTimer); progTimer = null; } };
        player.playWavEntry(entry, {
          _sessionId: sid,
          playbackRate: rate,
          onBlocked: () => {
            clearProg();
            if (sid === player.getPlaySessionId() && callbacks.onBlocked) callbacks.onBlocked();
          },
          onEnd: () => {
            clearProg();
            if (sid !== player.getPlaySessionId() || player.isCancelled()) return;
            if (callbacks.onProgress) callbacks.onProgress(100);
            if (callbacks.onComplete) callbacks.onComplete();
          },
          onError: () => {
            clearProg();
            if (sid === player.getPlaySessionId() && !player.isCancelled()) {
              player.playQueue(fallbackItems.map(it => ({ ...it, useGeminiTTS: false })), callbacks);
            }
          }
        });
      } else {
        if (callbacks.onSynthesisError) {
          callbacks.onSynthesisError(getLastTtsError() || '真人音檔生成失敗');
        } else {
          player.playQueue(fallbackItems.map(it => ({ ...it, useGeminiTTS: false })), callbacks);
        }
      }
    });
  }

  async function playMultiSpeakerSegment(dialogueSpec, segIdx, opts = {}) {
    player.unlockIOSAudio();
    const sid = player.beginSession();
    const parsedSpec = getMultiSpeakerCacheKey(dialogueSpec);
    if (!parsedSpec || segIdx < 0 || segIdx >= parsedSpec.turns.length) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    const { key, turns } = parsedSpec;
    const entry = await getCachedAudioEntry(key);
    if (sid !== player.getPlaySessionId() || player.isCancelled()) return false;
    if (!entry || (!entry.audioBuf && !entry.wavBuf)) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }

    if (entry.wavBuf && entry.wavBuf.byteLength > 44) {
      try {
        const segWav = sliceWavByWeightedSegments(entry.wavBuf, turns, segIdx);
        if (segWav) {
          player.updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${turns.length}`);
          await player.playWavEntry({ wavBuf: segWav, model: entry.model }, {
            _sessionId: sid,
            playbackRate: opts.playbackRate || 1.0,
            onEnd: () => { if (sid === player.getPlaySessionId() && !player.isCancelled() && opts.onEnd) opts.onEnd(); },
            onBlocked: () => { if (sid === player.getPlaySessionId() && !player.isCancelled() && opts.onFallback) opts.onFallback(); },
            onError: () => { if (sid === player.getPlaySessionId() && !player.isCancelled() && opts.onFallback) opts.onFallback(); }
          });
          return true;
        }
      } catch (e) {}
    }

    const ctx = player.ensureAudioContext();
    if (!ctx || sid !== player.getPlaySessionId() || player.isCancelled()) {
      if (sid === player.getPlaySessionId() && !player.isCancelled() && opts.onFallback) opts.onFallback();
      return false;
    }
    try {
      if (ctx.state === 'suspended') await ctx.resume();
      if (!entry.audioBuf && entry.wavBuf) {
        entry.audioBuf = await ctx.decodeAudioData(entry.wavBuf.slice(0));
      }
      if (!entry.audioBuf || sid !== player.getPlaySessionId() || player.isCancelled()) {
        if (sid === player.getPlaySessionId() && !player.isCancelled() && opts.onFallback) opts.onFallback();
        return false;
      }
      const bounds = computeTurnBounds(turns);
      const b = bounds[segIdx];
      const dur = entry.audioBuf.duration;
      const rawStart = segIdx === 0 ? 0 : findNearestSilenceSec(entry.audioBuf, b.start * dur, 1.2);
      const startSec = Math.max(0, Math.min(Math.max(0, dur - 0.5), rawStart));
      const endSec = segIdx === turns.length - 1 ? dur : findNearestSilenceSec(entry.audioBuf, b.end * dur, 1.2);
      const playDur = Math.max(0.5, endSec - startSec);

      const src = ctx.createBufferSource();
      src.buffer = entry.audioBuf;
      src.playbackRate.value = opts.playbackRate || 1.0;
      src.connect(ctx.destination);
      player.setActiveSource(src);
      player.updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${turns.length}`);
      src.onended = () => {
        if (player.getActiveSource() === src) player.setActiveSource(null);
        if (sid === player.getPlaySessionId() && !player.isCancelled() && opts.onEnd) opts.onEnd();
      };
      src.start(0, startSec, playDur);
      return true;
    } catch (e) {
      if (player.getActiveSource()) player.setActiveSource(null);
      if (sid === player.getPlaySessionId() && !player.isCancelled() && opts.onFallback) opts.onFallback();
      return false;
    }
  }

  async function playCachedSegment(fullText, segments, segIdx, opts = {}) {
    player.unlockIOSAudio();
    const sid = player.beginSession();
    const cleanFull = String(fullText || '').trim();
    const segs = Array.isArray(segments) ? segments : [];
    if (!cleanFull || segIdx < 0 || segIdx >= segs.length) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    const key = buildGeminiTTSCacheKey(cleanFull, opts);
    const entry = await getCachedAudioEntry(key);
    if (sid !== player.getPlaySessionId() || player.isCancelled()) return false;
    if (!entry || !entry.wavBuf || entry.wavBuf.byteLength <= 44) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    try {
      const segWav = sliceWavByWeightedSegments(entry.wavBuf, segs, segIdx);
      if (segWav) {
        player.updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${segs.length}`);
        await player.playWavEntry({ wavBuf: segWav, model: entry.model }, {
          _sessionId: sid,
          playbackRate: opts.playbackRate || 1.0,
          onEnd: () => { if (sid === player.getPlaySessionId() && !player.isCancelled() && opts.onEnd) opts.onEnd(); },
          onBlocked: () => { if (sid === player.getPlaySessionId() && !player.isCancelled() && opts.onFallback) opts.onFallback(); },
          onError: () => { if (sid === player.getPlaySessionId() && !player.isCancelled() && opts.onFallback) opts.onFallback(); }
        });
        return true;
      }
    } catch (e) {}
    if (sid === player.getPlaySessionId() && !player.isCancelled() && opts.onFallback) opts.onFallback();
    return false;
  }

  /* ---- WebSpeech Mic & Gemini Transcribe 1 (Cancel-Race Safe) ---- */
  let activeRecognition = null;
  let activeMediaRec = null;
  let activeMediaStream = null;
  let activeMediaChunks = [];
  let activeMediaTimer = null;
  let _micSessionId = 0;

  function hasActiveMic() {
    return Boolean(activeRecognition);
  }

  function stopMic() {
    if (activeRecognition) {
      try { activeRecognition.stop(); } catch (e) {}
      activeRecognition = null;
    }
  }

  function startMic(opts = {}) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      window.DTCore?.showToast?.('瀏覽器不支援網頁麥克風，可直接用手機鍵盤語音輸入或打字');
      if (opts.onUnavailable) opts.onUnavailable();
      return;
    }
    player.stopAll();
    stopMic();
    const rec = new SR();
    rec.lang = opts.lang || 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    activeRecognition = rec;
    if (opts.onStart) opts.onStart();
    rec.onspeechstart = () => { if (opts.onSpeechStart) opts.onSpeechStart(); };
    rec.onresult = (e) => {
      const res0 = e.results?.[0]?.[0];
      const transcript = res0?.transcript || '';
      const confidence = typeof res0?.confidence === 'number' ? res0.confidence : null;
      if (opts.onResult) opts.onResult(transcript, confidence);
    };
    rec.onerror = () => {
      window.DTCore?.showToast?.('未辨識到語音，可再試一次或直接打字');
      if (opts.onError) opts.onError();
    };
    rec.onend = () => {
      activeRecognition = null;
      if (opts.onEnd) opts.onEnd();
    };
    try { rec.start(); } catch (e) { if (opts.onError) opts.onError(); }
  }

  function _blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => {
        const res = String(fr.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      fr.onerror = () => reject(new Error('音訊讀取失敗'));
      fr.readAsDataURL(blob);
    });
  }

  async function transcribeWithGemini(audioBlob, opts = {}) {
    const C = window.DTCore;
    if (!C?.getApiKey?.()) throw new Error('尚未設定 Gemini API Key');
    if (!audioBlob || audioBlob.size < 256) throw new Error('錄音時間過短，請再試一次');
    const rawMime = String(audioBlob.type || 'audio/webm').split(';')[0].trim() || 'audio/webm';
    const base64 = await _blobToBase64(audioBlob);
    const text = await C.transcribeAudioWithGemini(base64, rawMime, { expectedEn: opts.expectedEn });
    return { text, model: 'gemini-transcribe-1' };
  }

  function stopGeminiMic() {
    _micSessionId++;
    if (activeMediaTimer) { clearTimeout(activeMediaTimer); activeMediaTimer = null; }
    if (activeMediaRec && activeMediaRec.state === 'recording') {
      try { activeMediaRec.stop(); } catch (e) {}
    }
    if (activeMediaStream) {
      try { activeMediaStream.getTracks().forEach(t => t.stop()); } catch (e) {}
      activeMediaStream = null;
    }
  }

  async function startGeminiMic(opts = {}) {
    const C = window.DTCore;
    const hasKey = Boolean(C?.getApiKey?.());
    const canRecord = Boolean(navigator?.mediaDevices?.getUserMedia && window.MediaRecorder);
    if (!hasKey || !canRecord || opts.forceWebSpeech) {
      startMic(opts);
      return;
    }
    stopGeminiMic();
    stopMic();
    const myMicId = ++_micSessionId;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Release stream immediately if stopGeminiMic() or another recording superseded this request
      if (myMicId !== _micSessionId) {
        try { stream.getTracks().forEach(t => t.stop()); } catch (e) {}
        return;
      }
      activeMediaStream = stream;
      const mimeTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const pickedMime = mimeTypes.find(m => MediaRecorder.isTypeSupported?.(m)) || '';
      const mr = pickedMime ? new MediaRecorder(stream, { mimeType: pickedMime }) : new MediaRecorder(stream);
      activeMediaRec = mr;
      activeMediaChunks = [];
      mr.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) activeMediaChunks.push(ev.data); };
      mr.onstart = () => { if (opts.onStart) opts.onStart(); };
      mr.onerror = () => {
        stopGeminiMic();
        if (opts.fallbackToWebSpeech) startMic(opts);
        else if (opts.onError) opts.onError();
      };
      mr.onstop = async () => {
        const chunks = activeMediaChunks;
        activeMediaChunks = [];
        activeMediaRec = null;
        if (activeMediaStream) {
          try { activeMediaStream.getTracks().forEach(t => t.stop()); } catch (e) {}
          activeMediaStream = null;
        }
        if (activeMediaTimer) { clearTimeout(activeMediaTimer); activeMediaTimer = null; }
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        if (opts.onTranscribing) opts.onTranscribing();
        try {
          const res = await transcribeWithGemini(blob, { expectedEn: opts.expectedEn });
          if (opts.onResult) opts.onResult(res.text, { engine: 'gemini-transcribe-1' });
        } catch (err) {
          if (opts.fallbackToWebSpeech && (window.SpeechRecognition || window.webkitSpeechRecognition)) {
            window.DTCore?.showToast?.('Gemini 聽寫暫時失敗，已降級為瀏覽器語音辨識');
            startMic(opts);
            return;
          }
          if (opts.onError) opts.onError(err);
        }
        if (opts.onEnd) opts.onEnd();
      };
      mr.start();
      const maxMs = typeof opts.maxMs === 'number' && opts.maxMs > 0 ? opts.maxMs : 12000;
      activeMediaTimer = setTimeout(() => {
        if (myMicId === _micSessionId) stopGeminiMic();
      }, maxMs);
    } catch (e) {
      stopGeminiMic();
      startMic(opts);
    }
  }

  return {
    playMultiSpeakerDialogue,
    playMultiSpeakerSegment,
    playCachedSegment,
    hasActiveMic,
    startMic,
    stopMic,
    transcribeWithGemini,
    startGeminiMic,
    stopGeminiMic
  };
};
