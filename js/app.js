/* ============================================================================
   英語實戰 v7.0 — Main App Shell Controller (Tabs, Drawer, Sync, Backup, ESC)
   Extracted from index.html; delegates handout modal to window.DTHandoutReader.
   ============================================================================ */
window.DTApp = (() => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;
  const H = () => window.DTHandoutReader;
  const TABS = ['today', 'listening', 'reading', 'vocab'];

  function stopAllModulesAudio() {
    V()?.stopAll?.();
    V()?.stopMic?.();
    V()?.stopGeminiMic?.();
    if (window.DTListening?.clearAllTimers) window.DTListening.clearAllTimers();
    if (window.DTDrama?.stopPlayback) window.DTDrama.stopPlayback();
    if (window.DTReading?.stopSystemReader) window.DTReading.stopSystemReader();
    if (window.DTSpeaking?.stopTimers) window.DTSpeaking.stopTimers();
  }

  function switchTab(tab) {
    if (!TABS.includes(tab)) tab = 'today';
    C().hideToast?.();
    stopAllModulesAudio();
    const s = C().getState();
    s.activeTab = tab;
    C().saveState();

    TABS.forEach(t => {
      const sec = document.getElementById('view-' + t);
      if (sec) sec.classList.toggle('hidden', t !== tab);

      const dn = document.getElementById('dnav-' + t);
      if (dn) {
        dn.style.background = t === tab ? 'var(--accent-soft)' : 'transparent';
        dn.style.color = t === tab ? 'var(--accent-hover)' : 'var(--muted)';
      }
      const mn = document.getElementById('mnav-' + t);
      if (mn) {
        mn.style.background = t === tab ? 'var(--accent-soft)' : 'transparent';
        mn.style.color = t === tab ? 'var(--accent)' : 'var(--muted)';
      }
    });

    if (tab === 'today') window.DTSpeaking?.render?.();
    else if (tab === 'listening') window.DTListening?.render?.();
    else if (tab === 'reading') window.DTReading?.render?.();
    else if (tab === 'vocab') window.DTVocab?.render?.();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function syncDrawerUI() {
    const s = C().getState();
    const key = C().getApiKey();
    const badge = document.getElementById('api-key-badge');
    const keyInp = document.getElementById('drawer-api-key');
    if (badge) {
      badge.textContent = key ? '已連線' : '未設定';
      badge.style.color = key ? 'var(--sage)' : 'var(--muted)';
    }
    if (keyInp) keyInp.value = key;

    // Compact AI & TTS daily quota summary row
    const quotaEl = document.getElementById('drawer-ai-quota-summary');
    if (quotaEl && C().getAiQuotaStats) {
      const q = C().getAiQuotaStats();
      const tts = C().getTtsQuotaStats ? C().getTtsQuotaStats() : { models: {} };
      const ttsOk = Object.values(tts.models || {}).reduce((acc, m) => acc + Number(m?.ok || 0), 0);
      quotaEl.textContent = `本月 AI 呼叫 ${q.totalCalls || 0} 次 · 今日寫作 ${q.writingCallsToday || 0}/${q.dailyWritingLimit || 2} 次 · 今日 TTS ${ttsOk} 次`;
    }

    const st = C().getStorageStats();
    const stTxt = document.getElementById('storage-usage-text');
    const stBar = document.getElementById('storage-usage-bar');
    const stBrk = document.getElementById('storage-breakdown');
    if (stTxt) stTxt.textContent = `${st.totalKB} KB / 5,120 KB (${st.pctOf5MB}%)`;
    if (stBar) {
      stBar.style.width = Math.max(2, st.pctOf5MB) + '%';
      stBar.style.background = st.pctOf5MB > 75 ? 'var(--coral)' : 'var(--accent)';
    }
    if (stBrk) {
      stBrk.textContent = `詞庫共 ${st.totalItems} 筆 · 已學會單字 ${st.archivedWords} 字 · 已完成錯句 ${st.archivedFixes} 句 · 查字快取 ${st.lookupCount} 筆`;
    }

    const loadedPacks = C().getLoadedPackIds ? C().getLoadedPackIds() : [];
    const packsCountEl = document.getElementById('sync-packs-count');
    if (packsCountEl) packsCountEl.textContent = String(loadedPacks.length);

    const tierSel = document.getElementById('drawer-difficulty-tier');
    if (tierSel) tierSel.value = String([1, 2, 3].includes(Number(s.difficultyTier)) ? Number(s.difficultyTier) : 1);
    const hideChk = document.getElementById('drawer-hide-score');
    if (hideChk && C().getHideEstimatedScore) hideChk.checked = Boolean(C().getHideEstimatedScore());

    const gCfg = C().getGistConfig ? C().getGistConfig() : { gistId: '', token: '', lastSync: '' };
    const gIdEl = document.getElementById('gist-sync-id');
    const gTokEl = document.getElementById('gist-sync-token');
    const gBadge = document.getElementById('sync-status-badge');
    const gLast = document.getElementById('sync-gist-last-time');
    if (gIdEl) gIdEl.value = gCfg.gistId || '';
    if (gTokEl) gTokEl.value = gCfg.token || '';
    if (gBadge) {
      const ready = Boolean(gCfg.gistId && gCfg.token);
      gBadge.textContent = ready ? 'Gist 已設定' : (loadedPacks.length ? `已載入 ${loadedPacks.length} 包` : '僅本機');
      gBadge.style.color = ready ? 'var(--sage)' : 'var(--muted)';
    }
    if (gLast) gLast.textContent = gCfg.lastSync ? new Date(gCfg.lastSync).toLocaleString() : '尚未同步';

    const bkEl = document.getElementById('backup-last-time');
    if (bkEl) {
      const bkRaw = s.lastBackupTime || s.lastBackupAt;
      if (!bkRaw) bkEl.textContent = '尚未備份';
      else if (bkRaw.includes('T')) { try { bkEl.textContent = new Date(bkRaw).toLocaleString(); } catch (e) { bkEl.textContent = bkRaw; } }
      else bkEl.textContent = bkRaw;
    }
  }

  function refreshActiveView() {
    const tab = C().getState()?.activeTab || 'today';
    if (tab === 'today') window.DTSpeaking?.render?.();
    else if (tab === 'listening') window.DTListening?.render?.();
    else if (tab === 'reading') window.DTReading?.render?.();
    else if (tab === 'vocab') window.DTVocab?.render?.();
    syncDrawerUI();
  }

  function openDrawer() {
    C().hideToast?.();
    if (window.DTReading?.stopSystemReader) window.DTReading.stopSystemReader();
    const el = document.getElementById('modal-drawer');
    if (el) { el.classList.remove('hidden'); el.style.display = 'flex'; }
    try { syncDrawerUI(); } catch (e) { console.error('syncDrawerUI error:', e); }
  }

  function closeDrawer() {
    C().hideToast?.();
    const el = document.getElementById('modal-drawer');
    if (el) { el.classList.add('hidden'); el.style.display = ''; }
  }

  function saveApiKeyFromDrawer() {
    const val = (document.getElementById('drawer-api-key')?.value || '').trim();
    C().saveApiKey(val);
    syncDrawerUI();
    if (val) {
      C().showToast('✅ Gemini API Key 已儲存，正在測試連線...');
      testGeminiConnection();
    } else {
      const stEl = document.getElementById('api-conn-status');
      if (stEl) stEl.textContent = '已清除 API Key';
      C().showToast('已清除 API Key');
    }
  }

  async function testGeminiConnection() {
    const stEl = document.getElementById('api-conn-status');
    if (!C().getApiKey()) return C().showToast('請先輸入並儲存 Gemini API Key');
    if (stEl) stEl.textContent = '測試連線中...';
    try {
      const res = await C().callGeminiJSON('Return JSON {"ok": true, "greeting": "Hey there, ready to crush it!"}', { thinkingLevel: 'low' });
      if (stEl) stEl.textContent = `✅ ${C().getSelectedModel()} 連線正常`;
      C().showToast(`${C().getSelectedModel()} 連線成功！${res.greeting || ''}`);
      syncDrawerUI();
    } catch (e) {
      if (stEl) stEl.textContent = `⚠️ 連線失敗：${e.message}`;
      C().showToast('連線失敗：' + e.message);
    }
  }

  let _transcribeBusy = false;
  async function testTranscribe1() {
    if (_transcribeBusy) return;
    if (!C().getApiKey()) return C().showToast('請先輸入並儲存 Gemini API Key');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      return C().showToast('此瀏覽器不支援 MediaRecorder 錄音');
    }
    const btn = document.getElementById('btn-test-transcribe');
    const outEl = document.getElementById('transcribe-test-result');
    _transcribeBusy = true;
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : (MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '');
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
      const donePromise = new Promise((resolve) => { recorder.onstop = () => resolve(); });
      if (btn) { btn.disabled = true; btn.textContent = '🔴 錄音中（請唸句子，4 秒自動送出）...'; }
      recorder.start();
      await new Promise(r => setTimeout(r, 4000));
      if (recorder.state !== 'inactive') recorder.stop();
      await donePromise;
      stream.getTracks().forEach(t => t.stop());
      stream = null;

      if (btn) btn.textContent = '⏳ Transcribe 1 辨識中...';
      const blob = new Blob(chunks, { type: mimeType || recorder.mimeType || 'audio/mp4' });
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => { const str = String(reader.result || ''); resolve(str.includes(',') ? str.split(',')[1] : str); };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      const transcript = await C().transcribeAudioWithGemini(base64, blob.type || 'audio/mp4');
      if (outEl) {
        outEl.classList.remove('hidden');
        outEl.textContent = transcript ? `逐字結果：${transcript}` : '（未偵測到語音或回傳為空）';
      }
      syncDrawerUI();
    } catch (e) {
      C().showToast('Transcribe 1 測試失敗：' + (e.message || e));
    } finally {
      if (stream) stream.getTracks().forEach(t => t.stop());
      _transcribeBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = '🎙️ Transcribe 1 漏字照妖鏡測試（錄 4 秒）'; }
    }
  }

  function cleanAllCachesAndArchives() {
    const res = C().cleanupLegacyAndCache();
    const wordsCount = C().pruneArchivedWords();
    const fixesCount = C().pruneArchivedFixes();
    syncDrawerUI();
    if (window.DTVocab) window.DTVocab.render();
    C().showToast(`已清理 ${res.clearedLookup} 筆查字快取、${wordsCount} 個熟字與 ${fixesCount} 筆歸檔錯句`);
  }

  let pendingImportMode = 'overwrite';
  function triggerImportBackup(mode = 'overwrite') {
    pendingImportMode = mode === 'merge' ? 'merge' : 'overwrite';
    const inp = document.getElementById('import-backup-input');
    if (inp) inp.click();
  }

  function importBackupJson(event) {
    const file = event?.target?.files?.[0];
    if (!file) return;
    const mode = pendingImportMode;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('不是有效的英語實戰備份檔');
        if (mode !== 'merge' && !Array.isArray(parsed.words)) throw new Error('不是有效的英語實戰備份檔');
        const wordCount = Array.isArray(parsed.words) ? parsed.words.filter(w => w && w.type !== 'sentence_fix').length : 0;
        const readingCount = Array.isArray(parsed.recentHistory?.reading) ? parsed.recentHistory.reading.length : 0;
        const listenCount = Array.isArray(parsed.recentHistory?.listening) ? parsed.recentHistory.listening.length : 0;
        const dramaCount = Array.isArray(parsed.recentHistory?.drama) ? parsed.recentHistory.drama.length : 0;
        const speakCount = Array.isArray(parsed.recentHistory?.speaking) ? parsed.recentHistory.speaking.length : 0;
        const expStr = parsed._exportedAt ? new Date(parsed._exportedAt).toLocaleString() : (parsed.lastBackupAt || '增量匯入檔');

        if (mode === 'merge') {
          if (!confirm(`合併匯入預覽：\n• 來源時間：${expStr}\n• 單字：${wordCount} 個｜精讀：${readingCount} 篇｜精聽：${listenCount} 篇｜微短劇：${dramaCount} 集｜口說：${speakCount} 筆\n\n確定要「合併匯入」嗎？（將保留目前所有學習進度、統計與設定，僅新增不重複內容）`)) return;
          const res = await C().mergeBackupPayload(parsed);
          syncDrawerUI();
          window.DTVocab?.render?.(); window.DTReading?.render?.(); window.DTListening?.render?.(); window.DTDrama?.render?.(); window.DTSpeaking?.render?.();
          C().showToast(`已合併：單字 +${res.words}、精讀 +${res.reading}、精聽 +${res.listening}、微短劇 +${res.drama}、口說 +${res.speaking}`);
          return;
        }
        if (!confirm(`備份預覽：\n• 匯出時間：${expStr}\n• 單字數：${wordCount} 個\n• 精讀篇數：${readingCount} 篇\n\n確定要匯入並覆蓋目前本機進度嗎？`)) return;
        parsed.lastBackupAt = C().getTodayStr();
        parsed.lastBackupTime = new Date().toISOString();
        await C().restoreBackupPayload(parsed, { awaitBlobs: true, clearMissingConfig: true });
        C().reloadStateFromStorage();
        C().showToast('備份匯入成功，即將重新載入');
        setTimeout(() => location.reload(), 400);
      } catch (e) {
        C().showToast('匯入失敗：' + (e.message || '檔案格式錯誤'));
      } finally {
        pendingImportMode = 'overwrite';
        if (event.target) event.target.value = '';
      }
    };
    reader.readAsText(file);
  }

  async function exportBackupJson(opts = {}) {
    const lightweight = Boolean(opts?.lightweight);
    const payload = await C().buildBackupPayload({ lightweight });
    const data = JSON.stringify(payload, null, 2);
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const suffix = lightweight ? 'light' : 'full';
    const fname = `dual-track-backup-${suffix}-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;
    const wordCount = Array.isArray(payload.words) ? payload.words.filter(w => w && w.type !== 'sentence_fix').length : 0;
    const readingCount = Array.isArray(payload.recentHistory?.reading) ? payload.recentHistory.reading.length : 0;
    const kb = Math.max(1, Math.round(new TextEncoder().encode(data).length / 1024));

    const blob = new Blob([data], { type: 'application/json' });
    let shared = false;
    if (typeof File !== 'undefined' && navigator.canShare) {
      try {
        const shareFile = new File([blob], fname, { type: 'application/json' });
        if (navigator.canShare({ files: [shareFile] })) {
          await navigator.share({ files: [shareFile], title: '英語實戰備份' });
          shared = true;
        }
      } catch (err) {
        if (err && err.name === 'AbortError') { syncDrawerUI(); return; }
      }
    }
    if (!shared) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = fname; a.click();
      URL.revokeObjectURL(url);
    }
    syncDrawerUI();
    if (window.DTVocab?.render) window.DTVocab.render();
    C().markWeekendStep?.('backup', true);
    C().showToast(`已匯出${lightweight ? '輕量進度' : '完整封存'}備份（${wordCount} 個單字 · ${readingCount} 篇精讀 · ${kb} KB）`);
  }

  async function resetAllData() {
    if (!confirm('確定要清空所有學習資料並重新拉取教材庫嗎？\n（會保留 API Key、Gist 設定、偏好與離線語音快取）')) return;
    if (!confirm('最後確認：此動作無法復原，建議先匯出學習備份。仍要繼續清空嗎？')) return;
    if (C().resetAllLearningData) await C().resetAllLearningData();
    else ['dual_track_english_os_v6', 'dt_loaded_packs'].forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    location.reload();
  }

  async function clearOfflineAudioCache() {
    await V()?.clearAudioCache?.();
    C().showToast('已清空本機離線 AI 語音快取');
  }

  async function checkStaticPacksNow() {
    const res = await C().syncStaticPacks?.({ silent: false });
    syncDrawerUI();
    if (res && res.addedPacks > 0) refreshActiveView();
    else if (res && !res.error) C().showToast('目前已經是最新教材包');
  }

  async function saveAndSyncGist() {
    const gistId = (document.getElementById('gist-sync-id')?.value || '').trim();
    const token = (document.getElementById('gist-sync-token')?.value || '').trim();
    C().saveGistConfig?.({ gistId, token });
    if (!gistId || !token) { syncDrawerUI(); C().showToast('已清除或儲存空白 Gist 設定'); return; }
    const res = await C().syncWithGist?.({ silent: false, force: true });
    syncDrawerUI();
    if (res && res.ok) refreshActiveView();
  }

  async function runBackgroundSync() {
    try {
      const packRes = await C().syncStaticPacks?.({ silent: false });
      const gistRes = await C().syncWithGist?.({ silent: true });
      if ((packRes && packRes.addedPacks > 0) || (gistRes && gistRes.ok)) {
        syncDrawerUI();
        refreshActiveView();
      }
    } catch (e) { console.error('background sync error:', e); }
  }

  function handleGlobalEscape(ev) {
    if (ev.key !== 'Escape') return;
    const checks = [
      ['modal-lookup', () => document.getElementById('modal-lookup')?.classList.add('hidden')],
      ['modal-custom-scenario', () => document.getElementById('modal-custom-scenario')?.classList.add('hidden')],
      ['modal-handout', () => H()?.closeHandouts?.()],
      ['modal-drawer', () => closeDrawer()],
      ['modal-drama', () => window.DTDrama?.closeModal?.()],
      ['modal-grammar', () => window.DTGrammar?.close?.()],
      ['modal-weekend', () => window.DTWeekend?.close?.()],
      ['modal-strategy', () => window.DTStrategy?.close?.()],
      ['modal-writing', () => window.DTWriting?.close?.()],
      ['modal-extensive', () => window.DTExtensive?.close?.()],
      ['modal-chunk-srs', () => window.DTChunkSrs?.close?.()]
    ];
    for (const [id, closeFn] of checks) {
      const el = document.getElementById(id);
      if (el && !el.classList.contains('hidden')) { closeFn(); return; }
    }
  }

  function init() {
    const s = C().loadState();
    try { C().setFontScale?.(C().getFontScale?.() || 'normal'); } catch (e) {}
    C().renderGlobalMetrics();
    try { syncDrawerUI(); } catch (e) { console.error('init syncDrawerUI error:', e); }
    switchTab(s.activeTab || 'today');
    runBackgroundSync();
    document.addEventListener('keydown', handleGlobalEscape);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return {
    switchTab,
    openDrawer,
    closeDrawer,
    openHandouts: (...a) => H()?.openHandouts?.(...a),
    openHandoutItem: (...a) => H()?.openHandoutItem?.(...a),
    showHandoutList: (...a) => H()?.showHandoutList?.(...a),
    toggleHandoutSidebar: (...a) => H()?.toggleHandoutSidebar?.(...a),
    toggleHandoutWide: (...a) => H()?.toggleHandoutWide?.(...a),
    closeHandouts: (...a) => H()?.closeHandouts?.(...a),
    saveApiKeyFromDrawer,
    testGeminiConnection,
    testTranscribe1,
    cleanAllCachesAndArchives,
    clearOfflineAudioCache,
    checkStaticPacksNow,
    saveAndSyncGist,
    exportBackupJson,
    triggerImportBackup,
    importBackupJson,
    resetAllData,
    refreshActiveView
  };
})();
