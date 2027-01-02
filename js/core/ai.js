/* ============================================================================
   Core Sub-Module: Gemini JSON Engine, Transcription & Fallback Badge
   Fixes: central recordAiCall, array JSON fallback, separate Stage 2 Search deadline,
          non-blocking DTLinguisticGuard check on AI outputs.
   Registers on window.__DTCoreModules.ai
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};

window.__DTCoreModules.ai = (deps) => {
  const {
    MODELS,
    escapeHtml,
    showToast,
    recordAiCall,
    getApiKey,
    getSelectedModel,
    buildCoachSystemInstruction
  } = deps;

  function extractJsonBlock(cleaned) {
    const objIdx = cleaned.indexOf('{');
    const arrIdx = cleaned.indexOf('[');
    if (arrIdx !== -1 && (objIdx === -1 || arrIdx < objIdx)) {
      const m = cleaned.match(/\[[\s\S]*\]/);
      if (m) return m[0];
    }
    const mObj = cleaned.match(/\{[\s\S]*\}/);
    if (mObj) return mObj[0];
    const mArr = cleaned.match(/\[[\s\S]*\]/);
    return mArr ? mArr[0] : null;
  }

  function parseGeminiJsonText(rawText, targetModel, finishReason, usageMeta) {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch (e) {
      const block = extractJsonBlock(cleaned);
      if (!block) {
        console.warn('[callGeminiJSON ParseError]', { model: targetModel, finishReason, usageMetadata: usageMeta, error: e.message });
        throw new Error(`AI 回傳 JSON 語法損壞（finishReason=${finishReason}），請重試`);
      }
      const candidate = block
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]+/g, ' ');
      try {
        return JSON.parse(candidate);
      } catch (e2) {
        try {
          const noRawNewlines = candidate.replace(/"(?:\\.|[^"\\])*"/g, m => m.replace(/\r?\n/g, '\\n'));
          return JSON.parse(noRawNewlines);
        } catch (e3) {
          console.warn('[callGeminiJSON ParseError]', { model: targetModel, finishReason, usageMetadata: usageMeta, error: e3.message });
          throw new Error(`AI 回傳 JSON 語法損壞（finishReason=${finishReason}），請重試`);
        }
      }
    }
  }

  async function callGeminiJSON(promptText, opts = {}) {
    if (typeof promptText !== 'string' || !promptText.trim()) {
      throw new TypeError('callGeminiJSON expects a non-empty string promptText as the first argument');
    }
    const key = getApiKey();
    if (!key) throw new Error('NO_API_KEY');
    const primaryModel = getSelectedModel();
    const modelChain = opts.noFallback
      ? [primaryModel]
      : [primaryModel, ...MODELS.map(m => m.id).filter(id => id !== primaryModel)];
    const desiredLevel = opts.thinkingLevel || 'low';
    const timeoutMs = typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0 ? opts.timeoutMs : 60000;

    const runRequest = async (targetModel, withSearch, reqTimeoutMs, customPrompt = promptText, plainTextMode = false) => {
      const generationConfig = (withSearch || plainTextMode) ? {} : { responseMimeType: 'application/json' };
      if (typeof opts.temperature === 'number' && Number.isFinite(opts.temperature)) {
        generationConfig.temperature = opts.temperature;
      }
      if (plainTextMode) generationConfig.maxOutputTokens = 1200;
      else if (typeof opts.maxOutputTokens === 'number' && opts.maxOutputTokens > 0) generationConfig.maxOutputTokens = opts.maxOutputTokens;

      if (typeof opts.thinkingBudget === 'number') {
        generationConfig.thinkingConfig = { thinkingBudget: opts.thinkingBudget };
      } else if (targetModel === 'gemini-4-hydrogen' || targetModel === 'gemini-3.8-flash') {
        const safeLevel = (desiredLevel === 'minimal' || desiredLevel === 'MINIMAL') ? 'low' : desiredLevel;
        generationConfig.thinkingConfig = { thinkingLevel: plainTextMode ? 'low' : safeLevel };
      } else if (targetModel === 'gemini-3.5-flash-lite') {
        generationConfig.thinkingConfig = { thinkingLevel: 'low' };
      }

      const body = { contents: [{ parts: [{ text: customPrompt }] }], generationConfig };
      if (withSearch) body.tools = [{ google_search: {} }];
      const sysInstr = (opts.skipGlobalCoach || plainTextMode)
        ? (plainTextMode ? '' : opts.systemInstruction)
        : buildCoachSystemInstruction(opts.systemInstruction || '', opts.coachProfile || 'full');
      if (sysInstr) body.systemInstruction = { parts: [{ text: sysInstr }] };

      const ac = new AbortController();
      let timedOut = false;
      const timer = reqTimeoutMs > 0 ? setTimeout(() => { timedOut = true; ac.abort(); }, reqTimeoutMs) : null;
      const onExternalAbort = () => ac.abort();
      if (opts.signal) {
        if (opts.signal.aborted) {
          if (timer) clearTimeout(timer);
          const abErr = new Error('已取消生成');
          abErr.aborted = true;
          throw abErr;
        }
        opts.signal.addEventListener('abort', onExternalAbort, { once: true });
      }

      let resp;
      try {
        resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(key)}`,
          { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal }
        );
      } catch (fetchErr) {
        if (opts.signal?.aborted) { const abErr = new Error('已取消生成'); abErr.aborted = true; throw abErr; }
        if (timedOut || fetchErr?.name === 'AbortError') {
          const toErr = new Error(reqTimeoutMs > 0 ? `連線逾時（超過 ${Math.round(reqTimeoutMs / 1000)} 秒未回應）` : '連線逾時，請稍後再試');
          toErr.isTimeout = true;
          throw toErr;
        }
        const netErr = new Error('網路連線中斷，請檢查網路後重試');
        netErr.isNetwork = true;
        throw netErr;
      } finally {
        if (timer) clearTimeout(timer);
        if (opts.signal) opts.signal.removeEventListener('abort', onExternalAbort);
      }

      if (!resp.ok) {
        let detail = 'HTTP ' + resp.status;
        try { const errJson = await resp.json(); detail = errJson.error?.message || detail; } catch (e) {}
        const err = new Error(detail);
        err.status = resp.status;
        throw err;
      }

      const data = await resp.json();
      const cand = data.candidates?.[0];
      const finishReason = cand?.finishReason || 'UNKNOWN';
      const usageMeta = data.usageMetadata || null;
      const rawText = (cand?.content?.parts?.map(p => p.text || '').join('') || '').trim();

      if (finishReason === 'MAX_TOKENS') {
        console.warn('[callGeminiJSON MAX_TOKENS]', { model: targetModel, finishReason, usageMetadata: usageMeta });
        const outTok = (usageMeta?.candidatesTokenCount || 0) + (usageMeta?.thoughtsTokenCount || 0);
        throw new Error(`AI 輸出過長被截斷（MAX_TOKENS，output=${outTok}），請重試或調低思考深度`);
      }

      const extractSources = () => (cand?.groundingMetadata?.groundingChunks || [])
        .filter(c => c.web && c.web.uri).slice(0, 2)
        .map(c => ({ title: c.web.title || '相關新聞報導', uri: c.web.uri }));

      if (plainTextMode) return { text: rawText, sources: extractSources(), usageMetadata: usageMeta, finishReason };

      const parsed = parseGeminiJsonText(rawText, targetModel, finishReason, usageMeta);
      if (withSearch && parsed && typeof parsed === 'object') {
        const sources = extractSources();
        if (sources.length) parsed._groundingSources = sources;
      }
      return parsed;
    };

    const runWithFallback = async (withSearch, overridePrompt = promptText, plainTextMode = false, stageDeadline = 0) => {
      const dl = stageDeadline || (timeoutMs ? Date.now() + timeoutMs : 0);
      let lastErr = null;
      for (let i = 0; i < modelChain.length; i++) {
        const targetModel = modelChain[i];
        const rem = dl > 0 ? Math.max(8000, dl - Date.now()) : 0;
        if (dl > 0 && Date.now() >= dl && i > 0) break;
        if (opts.signal?.aborted) { const abErr = new Error('已取消生成'); abErr.aborted = true; throw abErr; }
        try {
          const result = await runRequest(targetModel, withSearch, rem, overridePrompt, plainTextMode);
          const isFallback = targetModel !== primaryModel;
          if (result && typeof result === 'object') {
            if (Array.isArray(result)) {
              Object.defineProperty(result, '_usedModel', { value: targetModel, enumerable: false, configurable: true });
              Object.defineProperty(result, '_isFallbackModel', { value: isFallback, enumerable: false, configurable: true });
            } else {
              result._usedModel = targetModel;
              result._isFallbackModel = isFallback;
            }
          }
          if (!plainTextMode && !opts.skipQuotaRecord && typeof recordAiCall === 'function') {
            try { recordAiCall(opts.quotaKind || 'general'); } catch (e) {}
          }
          if (!plainTextMode && result && typeof result === 'object' && !Array.isArray(result) && window.DTLinguisticGuard?.inspectAiPayload) {
            try {
              const gRes = window.DTLinguisticGuard.inspectAiPayload(result);
              if (!gRes.ok || gRes.warnings.length) {
                Object.defineProperty(result, '_guardReport', { value: gRes, enumerable: false, configurable: true });
              }
            } catch (e) {}
          }
          if (i > 0) showToast(`主力額度已滿或忙碌，已自動切換 ${targetModel} 生成`);
          return result;
        } catch (err) {
          lastErr = err;
          if (err?.aborted || opts.signal?.aborted || err?.isTimeout) throw err;
          const msg = String(err?.message || '').toLowerCase();
          const isQuotaOrBusy = err?.status === 429 || err?.status === 503 || /429|quota|resource_exhausted|rate limit|high demand|overloaded|unavailable/.test(msg);
          if (isQuotaOrBusy && i < modelChain.length - 1) {
            if (opts.onRetry) opts.onRetry(targetModel);
            continue;
          }
          throw err;
        }
      }
      throw lastErr || new Error('生成失敗，請重試');
    };

    if (opts.useGoogleSearch) {
      let groundSources = [], groundedFacts = '';
      try {
        const searchPrompt = opts.searchPromptOverride
          ? String(opts.searchPromptOverride)
          : `Search recent real-world news (last 7-14 days) relevant to this request and summarize 5-7 concise, verified facts (each with date, outlet/source name, key event, and concrete numbers) as plain text bullet points. Do NOT return JSON.\n\nContext:\n${String(promptText).slice(0, 700)}`;
        const stage1 = await runWithFallback(true, searchPrompt, true, Date.now() + Math.min(timeoutMs, 35000));
        if (stage1?.text) groundedFacts = stage1.text;
        if (Array.isArray(stage1?.sources)) groundSources = stage1.sources;
      } catch (e) {
        if (e?.aborted) throw e;
      }
      const stage2Prompt = groundedFacts
        ? `[VERIFIED RECENT NEWS FACTS - USE ONLY THESE FOR REAL-WORLD NEWS DETAILS; DO NOT INVENT UNVERIFIED DATES OR EVENTS]\n${groundedFacts}\n\n${promptText}`
        : promptText;
      // Grant Stage 2 a fresh full deadline so Stage 1 search latency never starves JSON synthesis
      const parsed = await runWithFallback(false, stage2Prompt, false, Date.now() + timeoutMs);
      if (parsed && typeof parsed === 'object' && groundSources.length) parsed._groundingSources = groundSources;
      return parsed;
    }
    return await runWithFallback(false, promptText, false, Date.now() + timeoutMs);
  }

  async function transcribeAudioWithGemini(base64Audio, mimeType = 'audio/mp4', opts = {}) {
    const key = getApiKey();
    if (!key) throw new Error('NO_API_KEY');
    if (!base64Audio) throw new Error('NO_AUDIO');
    const hint = opts.expectedEn ? ` Expected context (do NOT hallucinate missing words): "${opts.expectedEn}".` : '';
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-transcribe-1:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { inline_data: { mime_type: mimeType, data: base64Audio } },
              { text: `Transcribe the spoken English verbatim.${hint} Preserve omitted endings (-ed, -s), omitted prepositions, or grammatical slips exactly as pronounced; do NOT auto-correct or hallucinate missing words. Output plain text only.` }
            ]
          }],
          generationConfig: { temperature: 0, maxOutputTokens: 160 }
        })
      }
    );
    if (!resp.ok) {
      let detail = `HTTP ${resp.status}`;
      try { const err = await resp.json(); detail = err.error?.message || detail; } catch (e) {}
      throw new Error(detail);
    }
    const json = await resp.json();
    if (typeof recordAiCall === 'function') {
      try { recordAiCall('general'); } catch (e) {}
    }
    const parts = json?.candidates?.[0]?.content?.parts;
    return Array.isArray(parts) ? parts.map(p => (p && typeof p.text === 'string' ? p.text : '')).join('').trim() : '';
  }

  function renderFallbackBadge(data) {
    if (!data || data._isFallbackModel !== true) return '';
    return `<span class="px-2 py-0.5 rounded-full text-[10.5px] font-medium whitespace-nowrap" style="background:rgba(251,191,36,0.12);color:var(--warning);border:1px solid rgba(251,191,36,0.28);">⚡ 備援模型 (${escapeHtml(data._usedModel || '備援模型')})</span>`;
  }

  return { callGeminiJSON, transcribeAudioWithGemini, renderFallbackBadge };
};
