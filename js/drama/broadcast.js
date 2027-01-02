/* ============================================================================
   Dual-Track English OS — Drama Broadcast Playback & Gemini TTS Upgrade
   ============================================================================ */
window.__DTDramaModules = window.__DTDramaModules || {};

window.__DTDramaModules.broadcast = function createDramaBroadcast(ctx) {
  const { C, V, st } = ctx;
  let _ttsUpgradeCtrl = null;

  function getTtsUpgradeCtrl() {
    if (!_ttsUpgradeCtrl && V()?.createTtsUpgradeController) {
      _ttsUpgradeCtrl = V().createTtsUpgradeController({
        getSpec: () => buildDramaMultiSpec(0.98),
        onStart: () => {
          st.dramaTtsError = null;
          st.isUpgradingAudio = true;
          st.dramaTtsElapsed = 0;
          ctx.render();
        },
        onTick: (sec) => {
          st.dramaTtsElapsed = sec;
          const lbl = document.getElementById('drama-tts-upgrade-label');
          if (lbl) lbl.textContent = `生成真人廣播中 ${sec}s`;
        },
        onSuccess: () => {
          st.isGeminiCached = true;
          st.useGeminiAudio = true;
          st.isUpgradingAudio = false;
          st.dramaTtsElapsed = 0;
          st.dramaTtsError = null;
          C().markRecentAudioCached?.('drama', st.episode?.episode_title);
          C().showToast('已升級為 Gemini 真人雙人廣播（重播 0 額度）');
          playSinglePass();
        },
        onError: (err) => {
          st.isUpgradingAudio = false;
          st.dramaTtsElapsed = 0;
          st.dramaTtsError = err instanceof Error ? err : new Error(String(err || '真人音軌生成失敗'));
          ctx.render();
        },
        onUnavailable: (msg) => {
          st.isUpgradingAudio = false;
          st.dramaTtsElapsed = 0;
          st.dramaTtsError = new Error(msg || '此集劇本不支援雙人合併升級');
          ctx.render();
        },
        onCancel: (silent) => {
          st.isUpgradingAudio = false;
          st.dramaTtsElapsed = 0;
          if (!silent) ctx.render();
        }
      });
    }
    return _ttsUpgradeCtrl;
  }

  function clearActingTimer() {
    if (st.actingTimer) {
      clearTimeout(st.actingTimer);
      st.actingTimer = null;
    }
  }

  function stopPlayback() {
    clearActingTimer();
    st.isPlaying = false;
    st.isPaused = false;
    st.playMode = '';
    st.playProgressPct = 0;
    st.playLineCounter = '';
    st.playRoundLabel = '';
    st.activeTurnIdx = -1;
    V().stopAll?.();
    V().stopMic?.();
    V().stopGeminiMic?.();
  }

  function togglePausePlayback() {
    if (!st.isPlaying) return;
    if (!st.isPaused) {
      V().pauseCurrent();
      st.isPaused = true;
    } else {
      V().resumeCurrent();
      st.isPaused = false;
    }
    ctx.render();
  }

  function resetPlayback() {
    stopPlayback();
    ctx.render();
  }

  function speakerIndexOf(spkKey) {
    return spkKey === 'B' ? 1 : 0;
  }

  function accentOf(spkKey) {
    return st.episode?.speakers?.[spkKey]?.accent || (spkKey === 'B' ? 'en-GB' : 'en-US');
  }

  function highlightBroadcastLine(turnIdx, roundText, progressPct = null, lineCounter = '') {
    st.activeTurnIdx = turnIdx;
    st.playRoundLabel = roundText || '';
    if (progressPct !== null) st.playProgressPct = progressPct;
    if (lineCounter) st.playLineCounter = lineCounter;
    const statusEl = document.getElementById('drama-broadcast-status');
    if (statusEl) statusEl.textContent = st.playRoundLabel;
    const counterEl = document.getElementById('drama-player-counter');
    if (counterEl && st.playLineCounter) counterEl.textContent = st.playLineCounter;
    const modeEl = document.getElementById('drama-player-mode');
    if (modeEl && st.playRoundLabel) modeEl.textContent = st.playRoundLabel;
    const progEl = document.getElementById('drama-player-progress');
    if (progEl && progressPct !== null) progEl.style.width = `${Math.max(4, Math.min(100, progressPct))}%`;
    document.querySelectorAll('.drama-line-card').forEach(el => {
      const idx = parseInt(el.dataset.idx, 10);
      if (idx === turnIdx) {
        el.style.background = 'var(--accent-soft)';
        el.style.outline = '1.5px solid var(--accent)';
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else {
        el.style.background = 'var(--elevated)';
        el.style.outline = 'none';
      }
    });
  }

  function dramaVoiceOpts(spkKey, emotionZh = '', rate = 0.98) {
    const ep = st.episode;
    const accent = accentOf(spkKey);
    const spkIdx = speakerIndexOf(spkKey);
    const spkObj = ep?.speakers?.[spkKey] || {};
    const spkName = spkObj.name || spkKey;
    const explicitGender = spkObj.gender === 'M' || spkObj.gender === 'F' ? spkObj.gender : null;
    const gender = explicitGender || (V().inferGenderFromName ? V().inferGenderFromName(spkName, spkIdx) : (spkIdx % 2 === 0 ? 'M' : 'F'));
    if (ep) {
      if (!ep._routedVoices) ep._routedVoices = {};
      if (!ep._routedVoices[spkKey]) {
        const used = new Set(Object.values(ep._routedVoices));
        const vObj = V().routeVoiceName ? V().routeVoiceName({ gender, ageId: 'adult', texture: spkIdx % 2 === 0 ? 'warm' : 'bright', exclude: used }) : { name: gender === 'F' ? 'Kore' : 'Puck' };
        ep._routedVoices[spkKey] = vObj.name;
      }
    }
    const voiceName = ep?._routedVoices?.[spkKey] || (gender === 'F' ? 'Kore' : 'Puck');
    const accentPrompt = V().accentToStylePrompt ? V().accentToStylePrompt(accent) : '';
    const stylePrompt = emotionZh
      ? `${accentPrompt ? accentPrompt + ', ' : ''}lively 30-year-old sitcom dialogue with natural connected speech, expressive delivery (${emotionZh})`
      : `${accentPrompt ? accentPrompt + ', ' : ''}lively 30-year-old sitcom dialogue with natural connected speech, expressive and natural`;
    return {
      module: 'drama',
      useGeminiTTS: Boolean(st.useGeminiAudio && V().isGeminiTTSEnabled('drama')),
      voiceName,
      gender,
      stylePrompt,
      playbackRate: rate,
      accent,
      speakerIndex: spkIdx,
      rate
    };
  }

  function buildDramaMultiSpec(rate = 0.98) {
    const ep = st.episode;
    const spkKeys = Object.keys(ep?.speakers || {});
    if (spkKeys.length !== 2 || !(ep?.dialogue?.length >= 2)) return null;
    const speakers = spkKeys.map(k => {
      const opts = dramaVoiceOpts(k, '', rate);
      return { alias: k, voiceName: opts.voiceName, accent: opts.accent, style: opts.stylePrompt };
    });
    const turns = ep.dialogue.map(line => ({
      speaker: line.speaker,
      text: line.en,
      style: line.emotion_zh ? `expressive delivery (${line.emotion_zh})` : ''
    }));
    return { module: 'drama', speakers, turns, playbackRate: rate };
  }

  function checkDramaAudioCache() {
    getTtsUpgradeCtrl()?.reset?.();
    st.useGeminiAudio = false;
    st.isGeminiCached = false;
    st.isUpgradingAudio = false;
    st.dramaTtsElapsed = 0;
    st.dramaTtsError = null;
    const epSnap = st.episode;
    const spec = buildDramaMultiSpec(0.98);
    if (spec && V().hasCachedMultiSpeaker) {
      V().hasCachedMultiSpeaker(spec).then((hit) => {
        if (hit && st.episode === epSnap) {
          st.isGeminiCached = true;
          st.useGeminiAudio = true;
          C().markRecentAudioCached?.('drama', st.episode.episode_title);
          ctx.render();
        }
      });
    }
  }

  function cancelTtsUpgrade(silent = false) {
    const ctrl = getTtsUpgradeCtrl();
    if (ctrl) ctrl.cancel(!silent);
    st.isUpgradingAudio = false;
    st.dramaTtsElapsed = 0;
    if (!silent) ctx.render();
  }

  async function upgradeToGeminiAudio() {
    V().unlockAudio?.();
    if (!st.episode || st.isUpgradingAudio) return;
    if (!C().getApiKey()) {
      st.dramaTtsError = new Error('NO_API_KEY');
      ctx.render();
      return;
    }
    if (!V().isGeminiTTSEnabled('drama')) {
      st.dramaTtsError = new Error('429 quota exceeded');
      ctx.render();
      return;
    }
    const ctrl = getTtsUpgradeCtrl();
    if (ctrl) {
      await ctrl.start({ module: 'drama' });
      return;
    }
    st.dramaTtsError = new Error('語音升級模組尚未就緒');
    ctx.render();
  }

  function playSinglePass() {
    V().unlockAudio?.();
    const ep = st.episode;
    if (!ep?.dialogue?.length) return;
    stopPlayback();
    st.isPlaying = true;
    st.isPaused = false;
    st.playMode = 'single';
    st.playProgressPct = Math.round((1 / ep.dialogue.length) * 100);
    st.playLineCounter = `第 1 / ${ep.dialogue.length} 句`;
    const queue = ep.dialogue.map((line, idx) => ({
      text: line.en,
      ...dramaVoiceOpts(line.speaker, line.emotion_zh, 0.98),
      pauseAfterMs: 600,
      turnIdx: idx,
      lineCounter: `第 ${idx + 1} / ${ep.dialogue.length} 句`,
      roundText: '單次播放 · 播放中'
    }));
    const msSpec = buildDramaMultiSpec(0.98);
    if (st.useGeminiAudio && msSpec && V().isGeminiTTSEnabled('drama') && V().playMultiSpeakerDialogue) {
      st.playRoundLabel = '單次播放 · 真人音質';
      ctx.render();
      V().playMultiSpeakerDialogue(msSpec, {
        fallbackItems: queue,
        onReady: () => {
          st.isGeminiCached = true;
          st.playRoundLabel = '單次播放 · 真人音質';
          const lbl = document.getElementById('drama-player-mode');
          if (lbl) lbl.textContent = st.playRoundLabel;
        },
        onBlocked: () => {
          st.isPlaying = false;
          st.isPaused = false;
          st.playRoundLabel = '瀏覽器阻擋自動播放，請再點一次播放';
          ctx.render();
        },
        onItemStart: (qIdx, item) => {
          const totalLines = ep.dialogue.length;
          const tIdx = item?.turnIdx ?? qIdx;
          const cnt = item?.lineCounter || `第 ${tIdx + 1} / ${totalLines} 句`;
          const rTxt = item?.roundText || '單次播放 · 真人音質';
          const pct = item?.lineCounter ? Math.round(((qIdx + 1) / queue.length) * 100) : Math.round(((tIdx + 1) / totalLines) * 100);
          highlightBroadcastLine(tIdx, rTxt, pct, cnt);
        },
        onComplete: () => {
          st.isPlaying = false;
          st.isPaused = false;
          st.playMode = '';
          st.playProgressPct = 0;
          st.activeTurnIdx = -1;
          st.playRoundLabel = '播放完畢';
          C().markDailyTaskDone('drama');
          ctx.render();
        }
      });
      return;
    }

    st.playRoundLabel = '單次播放 · 播放中';
    ctx.render();
    V().playQueue(queue, {
      onItemStart: (qIdx, item) => highlightBroadcastLine(item.turnIdx, item.roundText, Math.round(((qIdx + 1) / queue.length) * 100), item.lineCounter),
      onComplete: () => {
        st.isPlaying = false;
        st.isPaused = false;
        st.playMode = '';
        st.playProgressPct = 0;
        st.activeTurnIdx = -1;
        st.playRoundLabel = '播放完畢';
        C().markDailyTaskDone('drama');
        ctx.render();
      }
    });
  }

  function playCommute3Rounds() {
    const ep = st.episode;
    if (!ep?.dialogue?.length) return;
    stopPlayback();
    st.isPlaying = true;
    st.isPaused = false;
    st.playMode = 'commute';
    const totalLines = ep.dialogue.length;
    st.playLineCounter = `第 1 / ${totalLines} 句`;
    const queue = [];

    ep.dialogue.forEach((line, idx) => {
      queue.push({
        text: line.en,
        ...dramaVoiceOpts(line.speaker, line.emotion_zh, 0.85),
        pauseAfterMs: 1500,
        turnIdx: idx,
        lineCounter: `第 ${idx + 1} / ${totalLines} 句`,
        roundText: '通勤三輪洗腦 · 第 1/3 輪 (0.85x)'
      });
    });

    ep.dialogue.forEach((line, idx) => {
      queue.push({
        text: line.en,
        ...dramaVoiceOpts(line.speaker, line.emotion_zh, 1.05),
        pauseAfterMs: 600,
        turnIdx: idx,
        lineCounter: `第 ${idx + 1} / ${totalLines} 句`,
        roundText: '通勤三輪洗腦 · 第 2/3 輪 (1.05x)'
      });
    });

    // Round 3: Pimsleur Q&A 3-second pause-and-speak loop (shared by both Gemini & system paths)
    const targetLines = ep.dialogue
      .map((line, idx) => ({ line, idx }))
      .filter(({ line }) => (line.used_target_words && line.used_target_words.length > 0) || line.speaker === 'B');
    const r3Lines = targetLines.length ? targetLines : ep.dialogue.map((line, idx) => ({ line, idx }));
    const r3Queue = [];
    r3Lines.forEach(({ line, idx }) => {
      const prevLine = idx > 0 ? ep.dialogue[idx - 1] : null;
      if (prevLine) {
        r3Queue.push({
          text: prevLine.en,
          ...dramaVoiceOpts(prevLine.speaker, prevLine.emotion_zh, 0.98),
          pauseAfterMs: 3200,
          turnIdx: idx - 1,
          lineCounter: `第 ${idx} / ${totalLines} 句`,
          roundText: '第 3/3 輪 · 停頓 3 秒輪你接話 (Pimsleur)'
        });
      }
      r3Queue.push({
        text: line.en,
        ...dramaVoiceOpts(line.speaker, line.emotion_zh, 0.98),
        pauseAfterMs: 1200,
        turnIdx: idx,
        lineCounter: `第 ${idx + 1} / ${totalLines} 句`,
        roundText: '第 3/3 輪 · 示範核對'
      });
    });
    queue.push(...r3Queue);

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: ep.episode_title || ep.title || '單字微短劇通勤循環',
          artist: '英語實戰',
          album: 'Pimsleur 3-Round Commute Loop'
        });
        navigator.mediaSession.setActionHandler('play', () => { if (st.isPaused) togglePausePlayback(); });
        navigator.mediaSession.setActionHandler('pause', () => { if (!st.isPaused) togglePausePlayback(); });
        navigator.mediaSession.setActionHandler('stop', () => { stopPlayback(); });
      } catch (e) {}
    }

    const finishCommute = () => {
      st.isPlaying = false;
      st.isPaused = false;
      st.playMode = '';
      st.playProgressPct = 0;
      st.activeTurnIdx = -1;
      st.playRoundLabel = '三輪通勤洗腦循環完成';
      C().markDailyTaskDone('drama');
      C().showToast('三輪洗腦循環完成');
      ctx.render();
    };

    st.playProgressPct = Math.round((1 / queue.length) * 100);
    const msSlow = buildDramaMultiSpec(0.85);
    const msFast = buildDramaMultiSpec(1.05);
    if (st.useGeminiAudio && msSlow && msFast && V().isGeminiTTSEnabled('drama') && V().playMultiSpeakerDialogue) {
      st.playRoundLabel = '通勤三輪洗腦 · 播放中';
      ctx.render();
      V().playMultiSpeakerDialogue(msSlow, {
        fallbackItems: queue,
        onReady: () => {
          st.isGeminiCached = true;
          st.playRoundLabel = '通勤三輪洗腦 · 第 1/3 輪 (0.85x)';
          const lbl = document.getElementById('drama-player-mode');
          if (lbl) lbl.textContent = st.playRoundLabel;
        },
        onItemStart: (qIdx, item) => {
          const tIdx = item?.turnIdx ?? qIdx;
          const cnt = item?.lineCounter || `第 ${tIdx + 1} / ${totalLines} 句`;
          const rTxt = item?.roundText || '通勤三輪洗腦 · 第 1/3 輪 (0.85x)';
          const pct = item?.lineCounter ? Math.round(((qIdx + 1) / queue.length) * 100) : Math.round(((tIdx + 1) / totalLines) * 35);
          highlightBroadcastLine(tIdx, rTxt, pct, cnt);
        },
        onComplete: () => {
          if (!st.isPlaying) return;
          V().playMultiSpeakerDialogue(msFast, {
            fallbackItems: [],
            onReady: () => {
              st.playRoundLabel = '通勤三輪洗腦 · 第 2/3 輪 (1.05x)';
              const lbl = document.getElementById('drama-player-mode');
              if (lbl) lbl.textContent = st.playRoundLabel;
            },
            onItemStart: (qIdx, item) => {
              const tIdx = item?.turnIdx ?? qIdx;
              highlightBroadcastLine(tIdx, '通勤三輪洗腦 · 第 2/3 輪 (1.05x)', 35 + Math.round(((tIdx + 1) / totalLines) * 35), `第 ${tIdx + 1} / ${totalLines} 句`);
            },
            onComplete: () => {
              if (!st.isPlaying) return;
              if (!r3Queue.length) { finishCommute(); return; }
              const r3SysQueue = r3Queue.map(item => ({ ...item, useGeminiTTS: false }));
              V().playQueue(r3SysQueue, {
                onItemStart: (qIdx, item) => highlightBroadcastLine(
                  item.turnIdx,
                  item.roundText,
                  70 + Math.round(((qIdx + 1) / r3SysQueue.length) * 30),
                  item.lineCounter
                ),
                onComplete: finishCommute
              });
            }
          });
        }
      });
      return;
    }

    st.playRoundLabel = '通勤三輪洗腦 · 第 1/3 輪 (0.85x)';
    ctx.render();
    V().playQueue(queue, {
      onItemStart: (qIdx, item) => highlightBroadcastLine(item.turnIdx, item.roundText, Math.round(((qIdx + 1) / queue.length) * 100), item.lineCounter),
      onComplete: finishCommute
    });
  }

  function speakLine(idx) {
    const line = st.episode?.dialogue?.[idx];
    if (!line) return;
    stopPlayback();
    const fallbackSys = () => V().speak(line.en, { ...dramaVoiceOpts(line.speaker, line.emotion_zh, 0.96), useGeminiTTS: false });
    const msSpec = (st.isGeminiCached || st.useGeminiAudio) ? buildDramaMultiSpec(0.98) : null;
    if (msSpec && V().playMultiSpeakerSegment) {
      V().playMultiSpeakerSegment(msSpec, idx, { playbackRate: 0.98, onFallback: fallbackSys });
      return;
    }
    fallbackSys();
  }

  function speakText(text, speaker = 'B') {
    if (!text) return;
    V().speak(text, { ...dramaVoiceOpts(speaker, '', 0.96), useGeminiTTS: false });
  }

  return {
    clearActingTimer,
    stopPlayback,
    togglePausePlayback,
    resetPlayback,
    accentOf,
    checkDramaAudioCache,
    highlightBroadcastLine,
    dramaVoiceOpts,
    buildDramaMultiSpec,
    upgradeToGeminiAudio,
    cancelTtsUpgrade,
    playSinglePass,
    playCommute3Rounds,
    speakLine,
    speakText
  };
};
