/* ============================================================================
   Dual-Track English OS v6 — DTVoice Thin Facade
   Composes js/voice/{persona, tts_cache, player, multi_mic}.js into window.DTVoice.
   ============================================================================ */
window.DTVoice = (() => {
  const mods = window.__DTVoiceModules || {};
  const persona = mods.persona();
  let playerRef = null;
  let multiMicRef = null;

  const ttsCache = mods.ttsCache({
    accentToStylePrompt: persona.accentToStylePrompt,
    buildGeminiTTSCacheKey: persona.buildGeminiTTSCacheKey,
    getMultiSpeakerCacheKey: persona.getMultiSpeakerCacheKey,
    ensureWavArrayBuffer: persona.ensureWavArrayBuffer,
    getEnsureAudioContext: () => playerRef?.ensureAudioContext,
    getUpdateVoiceDiagUI: () => playerRef?.updateVoiceDiagUI
  });

  const player = mods.player({
    pickVoiceForAccent: persona.pickVoiceForAccent,
    buildGeminiTTSCacheKey: persona.buildGeminiTTSCacheKey,
    splitSpeakChunks: persona.splitSpeakChunks,
    isGeminiTTSEnabled: ttsCache.isGeminiTTSEnabled,
    memCacheGet: ttsCache.memCacheGet,
    synthesizeGeminiTTS: ttsCache.synthesizeGeminiTTS,
    getStopMic: () => multiMicRef?.stopMic,
    hasActiveMic: () => Boolean(multiMicRef?.hasActiveMic?.())
  });
  playerRef = player;

  const multiMic = mods.multiMic({
    buildGeminiTTSCacheKey: persona.buildGeminiTTSCacheKey,
    getMultiSpeakerCacheKey: persona.getMultiSpeakerCacheKey,
    computeTurnBounds: persona.computeTurnBounds,
    findNearestSilenceSec: persona.findNearestSilenceSec,
    sliceWavByWeightedSegments: persona.sliceWavByWeightedSegments,
    isGeminiTTSEnabled: ttsCache.isGeminiTTSEnabled,
    getLastTtsError: ttsCache.getLastTtsError,
    getCachedAudioEntry: ttsCache.getCachedAudioEntry,
    synthesizeMultiSpeakerTTS: ttsCache.synthesizeMultiSpeakerTTS,
    player
  });
  multiMicRef = multiMic;

  return {
    TTS_MODELS: ttsCache.TTS_MODELS,
    GEMINI_VOICES: persona.GEMINI_VOICES,
    inferGenderFromName: persona.inferGenderFromName,
    routeVoiceName: persona.routeVoiceName,
    sanitizePersona: persona.sanitizePersona,
    rollSequentialPersona: persona.rollSequentialPersona,
    accentToStylePrompt: persona.accentToStylePrompt,
    normalizeLocale: persona.normalizeLocale,
    refreshVoices: persona.refreshVoices,
    pickVoiceForAccent: persona.pickVoiceForAccent,
    getMultiSpeakerCacheKey: persona.getMultiSpeakerCacheKey,
    getLastVoiceLabel: player.getLastVoiceLabel,
    getLastTtsError: ttsCache.getLastTtsError,
    isGeminiTTSEnabled: ttsCache.isGeminiTTSEnabled,
    getRemainingTtsCount: ttsCache.getRemainingTtsCount,
    clearTtsCooldown: ttsCache.clearTtsCooldown,
    clearAudioCache: ttsCache.clearAudioCache,
    hasCachedMultiSpeaker: ttsCache.hasCachedMultiSpeaker,
    upgradeMultiSpeakerAudio: ttsCache.upgradeMultiSpeakerAudio,
    createTtsUpgradeController: ttsCache.createTtsUpgradeController,
    unlockAudio: player.unlockIOSAudio,
    pauseCurrent: player.pauseCurrent,
    resumeCurrent: player.resumeCurrent,
    speak: player.speak,
    synthesizeGeminiTTS: ttsCache.synthesizeGeminiTTS,
    playQueue: player.playQueue,
    playMultiSpeakerDialogue: multiMic.playMultiSpeakerDialogue,
    playMultiSpeakerSegment: multiMic.playMultiSpeakerSegment,
    playCachedSegment: multiMic.playCachedSegment,
    stopAll: player.stopAll,
    startMic: multiMic.startMic,
    stopMic: multiMic.stopMic,
    transcribeWithGemini: multiMic.transcribeWithGemini,
    startGeminiMic: multiMic.startGeminiMic,
    stopGeminiMic: multiMic.stopGeminiMic,
    diffTranscript: persona.diffTranscript,
    getPlaySessionId: player.getPlaySessionId
  };
})();
