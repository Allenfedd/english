/* ============================================================================
   DTCore Sub-module: ai — Gemini API, Word Cache, Error Banner, ActiveGen & D2
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};
window.__DTCoreModules.ai = (deps) => {
  const {
    API_KEY_STORAGE,
    MODELS,
    getState,
    saveState,
    getTodayStr,
    normalizeKey,
    escapeHtml,
    escapeAttr,
    icon,
    showToast,
    recordAiCall,
    getGrammarNodeById,
    isValidGrammarId,
    normalizeGrammarIds,
    getActiveGrammarMission,
    getGrammarMasterNodes,
    getCoachPicksRegistry,
    _buildCoachPicksInnerHtml
  } = deps;

  /* ---- Gemini API Engine (Default: gemini-4-hydrogen, Dynamic thinkingLevel, NO auto-downgrade) ---- */
  function safeStorageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeStorageSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function safeStorageRemove(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function getApiKey() { return (safeStorageGet(API_KEY_STORAGE) || '').trim(); }
  function saveApiKey(key) {
    const k = String(key || '').trim();
    if (!k) safeStorageRemove(API_KEY_STORAGE);
    else safeStorageSet(API_KEY_STORAGE, k);
  }
  function getSelectedModel() {
    return 'gemini-4-hydrogen';
  }
  function saveSelectedModel() {}

  function getAccentPromptInstruction() {
    return 'Accent strategy: AI Contextual Choice. Pick realistic international accents from ["en-US", "en-GB", "en-AU", "en-CA", "en-IE", "en-IN"] matching the scenario, with matching accent_label (e.g. "🇬🇧 英國") and authentic local expressions.';
  }

  const COACH_MIN_SYSTEM_PROMPT = `Follow these 3 non-negotiable baseline rules:
1. NATURAL TAIWANESE MANDARIN: All Traditional Chinese translations and explanations MUST sound like natural everyday Taiwanese spoken Mandarin; strictly avoid stiff translationese.
2. STRICT ACCENT & LEXICAL ISOLATION: Match vocabulary, idioms, and spelling consistently to each speaker's assigned region.
3. DUAL-LAYER TUTOR DEPTH: Keep compact UI badges/tags under 35 Traditional Chinese chars, while giving 1v1 diagnostic fixes 60–110 chars explaining WHY (Chinglish trap -> native boundary -> natural fix).`;

  const COACH_FEEDBACK_SYSTEM_PROMPT = `You are an elite 1-on-1 bilingual English tutor for Taiwanese learners (adapting strictly to the caller-specified CEFR level from A2+ to C1). Follow these 5 non-negotiable rules in ALL learner feedback, drills, and explanations:
1. ANTI-LITERAL THINKING (防中式直譯診斷):
   - Explicitly diagnose the Taiwanese Mandarin L1 habit ("Chinglish") behind the learner's phrasing before giving the fix.
   - Contrast authentic native idioms/collocations with plain everyday equivalents so learners grasp register boundaries.
2. DUAL-TRACK DEEP EXPLANATION (雙軌深度解析):
   - Never give hollow praise ("寫得很好", "建議加強詞彙多樣性") or thin literal translations. Always pair (a) register/tone boundary with (b) reusable sentence patterns.
3. NATURAL TAIWANESE MANDARIN (自然台灣口語中譯):
   - All Traditional Chinese explanations MUST sound like a sharp, warm Taiwanese 1v1 tutor; strictly avoid stiff translationese.
4. DUAL-LAYER UI & TUTOR DEPTH (雙層字數規範):
   - Compact UI badges, acting cues, or memory slogans: keep crisp (<= 35 Traditional Chinese chars).
   - 1v1 diagnostic feedback & teaching notes (why_zh, fix_zh, anti_literal_tip_zh, why_used_zh, note_zh): write 60–120 Traditional Chinese chars covering ① 中式直譯痛點 -> ② 母語者語氣／使用邊界 -> ③ 道地替換說法.
5. FEW-SHOT QUALITY BAR:
   - ❌ Textbook/Generic: "despite 是介係詞後面要加名詞，不能接子句，建議多注意詞性變化。"
   - ✅ 1v1 Tutor: "台灣人看到『雖然』常把 despite 當 although 直接接完整句子（✗ Despite it rained）。記住 despite 骨子裡是介係詞，後面只能塞名詞或 V-ing（✓ Despite the heavy rain）；真要接子句請換回 although。"`;

  const GLOBAL_COACH_SYSTEM_PROMPT = `You are an elite 1-on-1 bilingual English tutor & content architect for Taiwanese learners (adapting strictly to the caller-specified CEFR level from A2+ to C1). Follow these 8 non-negotiable rules in ALL content generation and learner feedback:
1. TOP-LEVEL REGISTER & TONE (頂層語境定調):
   - Every generated dialogue, article, or practice pack MUST include a concise top-level register & tone positioning (<= 35 chars) matching its setting and speaker relationship so learners immediately calibrate word choice.
   - Show this positioning once at the top under the main title; NEVER repeat it inside individual turn/segment cards.
2. ANTI-LITERAL THINKING (防直譯痛點拆解):
   - Before writing teaching notes or grading learner output, anticipate stiff literal translations from Chinese ("Chinglish") that a Taiwanese learner would produce first.
   - Highlight authentic native idioms/collocations AND always contrast them with a plain/everyday equivalent so learners understand register levels.
3. DUAL-TRACK DEEP EXPLANATION (雙軌深度解析結構):
   - Never give thin literal translations or rigid exam-only notes. Always pair (a) colloquial/regional/register nuance with (b) practical reusable sentence patterns/extensions.
4. NATURAL TAIWANESE MANDARIN (自然台灣口語中譯):
   - All Traditional Chinese translations and explanations MUST sound like natural everyday Taiwanese spoken Mandarin (e.g., never translate "mate" as 「夥伴」).
5. STRICT ACCENT & LEXICAL ISOLATION (地區用字隔離):
   - Differentiate speakers' regions via authentic local vocabulary, idioms, and spelling—do NOT restrict casual contractions by region, and use contractions naturally without overusing them. Never mix region-specific slang from one variety into another speaker's lines.
6. DUAL-LAYER UI & TUTOR DEPTH (雙層字數規範，取代舊 40 字一刀切):
   - Tier A Compact Badges/Cues (register_tone, acting_cue_zh, reason_badge, tone_tag, mnemonic_zh): keep crisp and scannable (<= 35 Traditional Chinese chars).
   - Tier B 1v1 Tutor Insights (why_used_zh, anti_literal_tip_zh, l2_anti_literal_hint, note_zh, why_zh, fix_zh): give **60–120 Traditional Chinese chars** delivering ① 中式直譯痛點 -> ② 母語者語氣／搭配邊界 -> ③ 自然替換說法.
7. CONVERSATIONAL REALISM & ADULT VOICE (真實語流與大人感):
   - Avoid robotic symmetry or textbook Q&A; let each turn advance the exchange directly (action, concrete detail, follow-up question, or trade-off). Allow natural brief reactions, self-corrections, or unspoken subtext, without overusing the same discourse-marker opener across turns (at most 1 per dialogue if natural).
   - Keep situations grounded in realistic adult life (time pressure, small trade-offs, concrete details like prices or times), supporting both light friction and neutral everyday info exchanges without preachy endings.
8. 1v1 TUTOR FEW-SHOT CONTRAST:
   - ❌ Textbook/AI Cliché: "run it by 是很道地的商務片語，意思是跟某人確認，比 confirm 更自然。"
   - ✅ 1v1 Tutor Insight: "台灣職場常直譯 Let me confirm this with my manager，聽起來像在審問主管；母語者說 run this by Sarah 畫面是『拿過去讓她掃一眼點個頭』，既尊重主管決定權又保有專業輕鬆感。"`;

  function buildCoachSystemInstruction(extra = '', coachProfile = 'full') {
    const base = coachProfile === 'min'
      ? COACH_MIN_SYSTEM_PROMPT
      : (coachProfile === 'feedback' ? COACH_FEEDBACK_SYSTEM_PROMPT : GLOBAL_COACH_SYSTEM_PROMPT);
    const ext = String(extra || '').trim();
    return ext ? `${base}\n\n[MODULE SPECIFIC INSTRUCTION]\n${ext}` : base;
  }

  const WORD_CACHE_KEY = 'dt_word_cache';
  const WORD_CACHE_MAX = 500;

  function lemmatizeWord(raw) {
    let w = String(raw || '').toLowerCase().replace(/^[^a-z]+|[^a-z'-]+$/g, '');
    if (!w || w.length < 3) return w;
    if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ied') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ves') && w.length > 4) return w.slice(0, -3) + 'f';
    if (w.endsWith('ing') && w.length > 5) {
      const stem = w.slice(0, -3);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) return stem.slice(0, -1);
      return stem;
    }
    if (w.endsWith('ed') && w.length > 4) {
      const stem = w.slice(0, -2);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) return stem.slice(0, -1);
      return stem;
    }
    if ((w.endsWith('ses') || w.endsWith('xes') || w.endsWith('zes') || w.endsWith('ches') || w.endsWith('shes')) && w.length > 4) {
      return w.slice(0, -2);
    }
    if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is') && w.length > 3) {
      return w.slice(0, -1);
    }
    return w;
  }

  function loadWordCacheMap() {
    try {
      const raw = localStorage.getItem(WORD_CACHE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveWordCacheMap(map) {
    try {
      const keys = Object.keys(map);
      if (keys.length > WORD_CACHE_MAX) {
        keys.sort((a, b) => (map[a]?._ts || 0) - (map[b]?._ts || 0));
        const drop = keys.length - WORD_CACHE_MAX;
        for (let i = 0; i < drop; i++) delete map[keys[i]];
      }
      localStorage.setItem(WORD_CACHE_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function normalizeVocabItem(item) {
    if (!item || typeof item !== 'object') return null;
    const word = String(item.word || item.phrase || item.t || '').trim();
    if (!word) return null;
    const lemma = String(item.lemma || item.l || lemmatizeWord(word) || word.toLowerCase()).trim();
    return {
      ...item,
      word,
      lemma,
      pos: String(item.pos || '').trim(),
      level: String(item.level || 'B2').trim(),
      zh_def: String(item.zh_def || item.zhDef || item.meaning_zh || item.zh || '').trim(),
      register_contrast: String(item.register_contrast || item.casual_alt || item.plain_alt || item.nuance_zh || '').trim(),
      collocation_chunk: String(item.collocation_chunk || item.collocation || '').trim()
    };
  }

  function getWordCacheItem(word) {
    const raw = String(word || '').trim().toLowerCase();
    if (!raw) return null;
    const lem = lemmatizeWord(raw);
    const map = loadWordCacheMap();
    return map[raw] || map[lem] || null;
  }

  function setWordCacheItem(item) {
    const norm = normalizeVocabItem(item);
    if (!norm) return null;
    const map = loadWordCacheMap();
    const kWord = norm.word.toLowerCase();
    const kLem = norm.lemma.toLowerCase();
    const stamped = { ...norm, _ts: Date.now() };
    map[kWord] = stamped;
    if (kLem && kLem !== kWord) map[kLem] = stamped;
    saveWordCacheMap(map);
    return stamped;
  }

  function cacheVocabGlossary(list) {
    if (!Array.isArray(list) || !list.length) return;
    const map = loadWordCacheMap();
    const now = Date.now();
    list.forEach((raw) => {
      const norm = normalizeVocabItem(raw);
      if (!norm) return;
      const stamped = { ...norm, _ts: now };
      map[norm.word.toLowerCase()] = stamped;
      if (norm.lemma) map[norm.lemma.toLowerCase()] = stamped;
    });
    saveWordCacheMap(map);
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
    const deadline = timeoutMs ? Date.now() + timeoutMs : 0;

    const runRequest = async (targetModel, withSearch, reqTimeoutMs, customPrompt = promptText, plainTextMode = false) => {
      const generationConfig = (withSearch || plainTextMode) ? {} : { responseMimeType: 'application/json' };
      if (typeof opts.temperature === 'number' && Number.isFinite(opts.temperature)) {
        generationConfig.temperature = opts.temperature;
      }
      if (plainTextMode) {
        generationConfig.maxOutputTokens = 1200;
      } else if (typeof opts.maxOutputTokens === 'number' && opts.maxOutputTokens > 0) {
        generationConfig.maxOutputTokens = opts.maxOutputTokens;
      }
      if (typeof opts.thinkingBudget === 'number') {
        generationConfig.thinkingConfig = { thinkingBudget: opts.thinkingBudget };
      } else if (targetModel === 'gemini-4-hydrogen' || targetModel === 'gemini-3.8-flash') {
        const safeLevel = (desiredLevel === 'minimal' || desiredLevel === 'MINIMAL') ? 'low' : desiredLevel;
        generationConfig.thinkingConfig = { thinkingLevel: plainTextMode ? 'low' : safeLevel };
      } else if (targetModel === 'gemini-3.5-flash-lite') {
        generationConfig.thinkingConfig = { thinkingLevel: 'low' };
      }

      const body = {
        contents: [{ parts: [{ text: customPrompt }] }],
        generationConfig
      };
      if (withSearch) {
        body.tools = [{ google_search: {} }];
      }
      const sysInstr = (opts.skipGlobalCoach || plainTextMode)
        ? (plainTextMode ? '' : opts.systemInstruction)
        : buildCoachSystemInstruction(opts.systemInstruction || '', opts.coachProfile || 'full');
      if (sysInstr) {
        body.systemInstruction = { parts: [{ text: sysInstr }] };
      }

      const ac = new AbortController();
      let timedOut = false;
      const timer = reqTimeoutMs > 0 ? setTimeout(() => {
        timedOut = true;
        ac.abort();
      }, reqTimeoutMs) : null;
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
        if (opts.signal?.aborted) {
          const abErr = new Error('已取消生成');
          abErr.aborted = true;
          throw abErr;
        }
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

      const extractSources = () => {
        const chunks = cand?.groundingMetadata?.groundingChunks || [];
        return chunks
          .filter(c => c.web && c.web.uri)
          .slice(0, 2)
          .map(c => ({ title: c.web.title || '相關新聞報導', uri: c.web.uri }));
      };

      if (plainTextMode) {
        return { text: rawText, sources: extractSources(), usageMetadata: usageMeta, finishReason };
      }

      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/, '').trim();
      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch (e) {
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (!match) {
          console.warn('[callGeminiJSON ParseError]', { model: targetModel, finishReason, usageMetadata: usageMeta, error: e.message });
          throw new Error(`AI 回傳 JSON 語法損壞（finishReason=${finishReason}），請重試`);
        }
        const candidate = match[0]
          .replace(/,\s*([}\]])/g, '$1')
          .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]+/g, ' ');
        try {
          parsed = JSON.parse(candidate);
        } catch (e2) {
          try {
            // Repair unescaped newlines inside string values
            const noRawNewlines = candidate.replace(/"(?:\\.|[^"\\])*"/g, m => m.replace(/\r?\n/g, '\\n'));
            parsed = JSON.parse(noRawNewlines);
          } catch (e3) {
            console.warn('[callGeminiJSON ParseError]', { model: targetModel, finishReason, usageMetadata: usageMeta, error: e3.message });
            throw new Error(`AI 回傳 JSON 語法損壞（finishReason=${finishReason}），請重試`);
          }
        }
      }

      if (withSearch && parsed && typeof parsed === 'object') {
        const sources = extractSources();
        if (sources.length) parsed._groundingSources = sources;
      }
      return parsed;
    };

    const runWithFallback = async (withSearch, overridePrompt = promptText, plainTextMode = false) => {
      let lastErr = null;
      for (let i = 0; i < modelChain.length; i++) {
        const targetModel = modelChain[i];
        const rem = deadline > 0 ? Math.max(8000, deadline - Date.now()) : 0;
        if (deadline > 0 && Date.now() >= deadline && i > 0) break;
        if (opts.signal?.aborted) {
          const abErr = new Error('已取消生成');
          abErr.aborted = true;
          throw abErr;
        }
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
          if (i > 0) {
            showToast(`主力額度已滿或忙碌，已自動切換 ${targetModel} 生成`);
          }
          return result;
        } catch (err) {
          lastErr = err;
          if (err?.aborted || opts.signal?.aborted) throw err;
          if (err?.isTimeout) throw err;
          const msg = String(err?.message || '').toLowerCase();
          const isQuotaOrBusy =
            err?.status === 429 ||
            err?.status === 503 ||
            /429|quota|resource_exhausted|rate limit|high demand|overloaded|unavailable/.test(msg);
          const hasNext = i < modelChain.length - 1;
          if (isQuotaOrBusy && hasNext) {
            if (opts.onRetry) opts.onRetry(targetModel);
            continue;
          }
          throw err;
        }
      }
      throw lastErr || new Error('生成失敗，請重試');
    };

    if (opts.useGoogleSearch) {
      let groundSources = [];
      let groundedFacts = '';
      try {
        const searchPrompt = opts.searchPromptOverride
          ? String(opts.searchPromptOverride)
          : `Search recent real-world news (last 7-14 days) relevant to this request and summarize 5-7 concise, verified facts (each with date, outlet/source name, key event, and concrete numbers) as plain text bullet points. Do NOT return JSON.\n\nContext:\n${String(promptText).slice(0, 700)}`;
        const stage1 = await runWithFallback(true, searchPrompt, true);
        if (stage1?.text) groundedFacts = stage1.text;
        if (Array.isArray(stage1?.sources)) groundSources = stage1.sources;
      } catch (e) {
        if (e?.aborted) throw e;
      }
      const stage2Prompt = groundedFacts
        ? `[VERIFIED RECENT NEWS FACTS - USE ONLY THESE FOR REAL-WORLD NEWS DETAILS; DO NOT INVENT UNVERIFIED DATES OR EVENTS]\n${groundedFacts}\n\n${promptText}`
        : promptText;
      const parsed = await runWithFallback(false, stage2Prompt, false);
      if (parsed && typeof parsed === 'object' && groundSources.length) {
        parsed._groundingSources = groundSources;
      }
      return parsed;
    }
    return await runWithFallback(false, promptText, false);
  }

  function formatRetryInDuration(rawMsg) {
    const str = String(rawMsg || '');
    const m = str.match(/retry\s+in\s+(?:(\d+)h)?(?:(\d+)m)?(\d+(?:\.\d+)?)s/i);
    if (!m) return '';
    let hours = parseInt(m[1] || '0', 10);
    let mins = parseInt(m[2] || '0', 10);
    const secs = parseFloat(m[3] || '0');
    if (hours > 0 || mins > 0) {
      if (secs >= 30) mins += 1;
      if (mins >= 60) {
        hours += Math.floor(mins / 60);
        mins = mins % 60;
      }
      if (hours > 0 && mins > 0) return `${hours} 小時 ${mins} 分`;
      if (hours > 0) return `${hours} 小時`;
      return `${mins} 分鐘`;
    }
    return `${Math.max(1, Math.ceil(secs))} 秒`;
  }

  function mapApiError(err) {
    const rawDetail = String(err?.message || err || '未知錯誤');
    const low = rawDetail.toLowerCase();
    const status = err?.status;

    if (rawDetail === 'NO_API_KEY' || /no_api_key|api key not valid|api_key_invalid/.test(low)) {
      return {
        kind: 'no_key',
        title: '尚未設定有效的 Gemini API Key',
        message: '請先至設定填入 API Key，即可開始 AI 客製生成。',
        rawDetail
      };
    }

    if (status === 429 || /429|quota|resource_exhausted|rate limit|too many requests/.test(low)) {
      const waitText = formatRetryInDuration(rawDetail);
      return {
        kind: 'quota',
        title: '今日 AI 生成額度已達上限',
        message: waitText
          ? `預計 ${waitText}後恢復，可先複習歷史紀錄中的已生成內容。`
          : '請稍後再試，或先從歷史紀錄挑選已生成的內容複習。',
        rawDetail
      };
    }

    if (/max_tokens|輸出過長被截斷/.test(low)) {
      return {
        kind: 'max_tokens',
        title: 'AI 回應超出長度上限，請重試',
        message: '本次生成輸出長度超過上限，請再試一次。',
        rawDetail
      };
    }

    if (err?.isTimeout || err?.name === 'AbortError' || /timeout|timed out|連線逾時/.test(low)) {
      return {
        kind: 'timeout',
        title: '生成時間較長，連線已逾時',
        message: 'AI 回應超過等待上限，建議重新嘗試或改複習歷史紀錄。',
        rawDetail
      };
    }

    return {
      kind: 'network_or_5xx',
      title: '目前連線不穩或 AI 服務忙碌中',
      message: '請確認網路連線後再試一次。',
      rawDetail
    };
  }

  function renderApiErrorBanner(err, opts = {}) {
    if (!err) return '';
    const mapped = mapApiError(err);
    const buttons = [];

    if (mapped.kind === 'no_key') {
      buttons.push(`<button onclick="DTApp.openDrawer()" class="btn-press h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5" style="background:var(--accent);color:var(--accent-fg);">${icon('key', 'w-3.5 h-3.5')}<span>前往設定 API Key</span></button>`);
    } else if (mapped.kind === 'quota') {
      if (opts.onHistory) {
        buttons.push(`<button onclick="${opts.onHistory}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5" style="background:var(--accent);color:var(--accent-fg);">${icon('history', 'w-3.5 h-3.5')}<span>從歷史紀錄複習</span></button>`);
      }
      if (opts.onRetry) {
        buttons.push(`<button onclick="${opts.onRetry}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-medium bg-white/[0.08] hover:bg-white/[0.12] inline-flex items-center gap-1.5" style="color:var(--fg-soft);">${icon('refresh', 'w-3.5 h-3.5')}<span>重新嘗試</span></button>`);
      }
    } else if (mapped.kind === 'timeout') {
      if (opts.onRetry) {
        buttons.push(`<button onclick="${opts.onRetry}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5" style="background:var(--accent);color:var(--accent-fg);">${icon('refresh', 'w-3.5 h-3.5')}<span>重新嘗試</span></button>`);
      }
      if (opts.onHistory) {
        buttons.push(`<button onclick="${opts.onHistory}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-medium bg-white/[0.08] hover:bg-white/[0.12] inline-flex items-center gap-1.5" style="color:var(--fg-soft);">${icon('history', 'w-3.5 h-3.5')}<span>從歷史紀錄複習</span></button>`);
      }
    } else {
      if (opts.onRetry) {
        buttons.push(`<button onclick="${opts.onRetry}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5" style="background:var(--accent);color:var(--accent-fg);">${icon('refresh', 'w-3.5 h-3.5')}<span>立即重試</span></button>`);
      }
      if (opts.onFallback && opts.fallbackLabel) {
        buttons.push(`<button onclick="${opts.onFallback}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-medium bg-white/[0.08] hover:bg-white/[0.12] inline-flex items-center gap-1.5" style="color:var(--fg-soft);">${escapeHtml(opts.fallbackLabel)}</button>`);
      }
    }

    if (opts.onFallback && opts.fallbackLabel && mapped.kind !== 'network_or_5xx' && mapped.kind !== 'no_key') {
      buttons.push(`<button onclick="${opts.onFallback}" class="btn-press h-8 px-3 rounded-lg text-[12px] font-medium bg-white/[0.08] hover:bg-white/[0.12] inline-flex items-center gap-1.5" style="color:var(--fg-soft);">${escapeHtml(opts.fallbackLabel)}</button>`);
    }

    return `
      <div class="rounded-xl p-3.5 space-y-2.5 border" style="background:rgba(255, 126, 142, 0.08); border-color:rgba(255, 126, 142, 0.22);">
        <div class="flex items-start gap-2.5">
          <span class="mt-0.5 shrink-0" style="color:var(--error);">${icon('alert', 'w-4 h-4')}</span>
          <div class="min-w-0 flex-1 space-y-0.5">
            <div class="text-[13px] font-semibold" style="color:var(--fg);">${escapeHtml(mapped.title)}</div>
            <div class="text-[12px] leading-relaxed" style="color:var(--fg-soft);">${escapeHtml(mapped.message)}</div>
          </div>
        </div>
        ${buttons.length ? `<div class="flex flex-wrap items-center gap-2 pl-6">${buttons.join('')}</div>` : ''}
        <details class="pl-6 group">
          <summary class="text-[11px] cursor-pointer select-none list-none inline-flex items-center gap-1 opacity-70 hover:opacity-100" style="color:var(--muted);">
            <span>查看技術細節</span>
          </summary>
          <div class="mt-1.5 p-2 rounded-lg text-[11px] font-mono break-all select-all" style="background:rgba(0,0,0,0.28);color:var(--muted);word-break:break-all;">
            ${escapeHtml(mapped.rawDetail)}
          </div>
        </details>
      </div>
    `;
  }

  function getWaitingStageText(elapsedSec, context = 'drama') {
    const s = Number(elapsedSec) || 0;
    if (context === 'listening') {
      if (s < 5) return '正在構思對話場景與角色口音...';
      if (s < 15) return '正在撰寫自然台詞與出題設計...';
      return '正在進行語氣潤飾與解析整理，請稍候...';
    }
    if (context === 'reading') {
      if (s < 5) return '正在構思文章架構與核心論點...';
      if (s < 15) return '正在編寫道地英文段落與題目...';
      return '正在進行句型拆解與中文翻譯，請稍候...';
    }
    if (s < 5) return '正在構思劇情與角色設定...';
    if (s < 15) return '正在將目標單字自然融入台詞...';
    return '正在進行語氣潤飾與中文翻譯，請稍候...';
  }

  /* ---- Global Non-Blocking Generation Manager (ActiveGen) ---- */
  const activeGen = {
    id: null,
    module: null, // 'reading' | 'listening' | 'drama' | 'speaking' | 'examLongReading' | 'examLongListening'
    label: '',
    status: 'idle', // 'idle' | 'generating' | 'ready' | 'error'
    resultId: null,
    startedAt: 0,
    errorMsg: '',
    retryFn: null,
    openFn: null
  };
  let _activeGenTimer = null;
  if (typeof window !== 'undefined') window.ActiveGen = activeGen;

  function canStartGen() {
    if (activeGen.status === 'generating') {
      showToast('已有內容準備中，請稍候完成');
      return false;
    }
    return true;
  }

  function startActiveGen({ module, label, retryFn = null, openFn = null } = {}) {
    if (_activeGenTimer) { clearInterval(_activeGenTimer); _activeGenTimer = null; }
    const genId = 'gen_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    activeGen.id = genId;
    activeGen.module = module || null;
    activeGen.label = label || '內容';
    activeGen.status = 'generating';
    activeGen.resultId = null;
    activeGen.startedAt = Date.now();
    activeGen.errorMsg = '';
    activeGen.retryFn = typeof retryFn === 'function' ? retryFn : null;
    activeGen.openFn = typeof openFn === 'function' ? openFn : null;
    _activeGenTimer = setInterval(() => {
      if (activeGen.status !== 'generating') {
        clearInterval(_activeGenTimer);
        _activeGenTimer = null;
        return;
      }
      const secEl = document.getElementById('global-gen-elapsed');
      if (secEl) secEl.textContent = `${Math.max(0, Math.floor((Date.now() - activeGen.startedAt) / 1000))}s`;
    }, 1000);
    renderGlobalGenBar();
    return genId;
  }

  function completeActiveGen(genId, resultId = null, openFn = null) {
    if (activeGen.id !== genId) return;
    if (_activeGenTimer) { clearInterval(_activeGenTimer); _activeGenTimer = null; }
    activeGen.status = 'ready';
    activeGen.resultId = resultId;
    if (typeof openFn === 'function') activeGen.openFn = openFn;
    renderGlobalGenBar();
  }

  function failActiveGen(genId, errorMsg = '網路中斷或逾時') {
    if (activeGen.id !== genId) return;
    if (_activeGenTimer) { clearInterval(_activeGenTimer); _activeGenTimer = null; }
    activeGen.status = 'error';
    activeGen.errorMsg = String(errorMsg || '生成失敗').slice(0, 40);
    renderGlobalGenBar();
  }

  function dismissActiveGen() {
    if (_activeGenTimer) { clearInterval(_activeGenTimer); _activeGenTimer = null; }
    activeGen.id = null;
    activeGen.module = null;
    activeGen.label = '';
    activeGen.status = 'idle';
    activeGen.resultId = null;
    activeGen.startedAt = 0;
    activeGen.errorMsg = '';
    activeGen.retryFn = null;
    activeGen.openFn = null;
    renderGlobalGenBar();
  }

  function openActiveGenResult() {
    const mod = activeGen.module;
    const rid = activeGen.resultId;
    const customOpen = activeGen.openFn;
    dismissActiveGen();
    if (typeof customOpen === 'function') {
      customOpen(rid);
      return;
    }
    if (mod === 'reading' || mod === 'examLongReading') {
      window.DTApp?.switchTab('reading');
      if (rid) window.DTReading?.loadRecent?.(rid);
    } else if (mod === 'listening' || mod === 'examLongListening') {
      window.DTApp?.switchTab('listening');
      if (rid) window.DTListening?.loadRecent?.(rid);
    } else if (mod === 'drama') {
      window.DTDrama?.openModal?.();
      if (rid) window.DTDrama?.loadRecent?.(rid);
    } else if (mod === 'speaking') {
      window.DTApp?.switchTab('today');
      if (rid) window.DTSpeaking?.loadRecent?.(rid);
    }
  }

  function retryActiveGen() {
    const fn = activeGen.retryFn;
    dismissActiveGen();
    if (typeof fn === 'function') fn();
  }

  function renderGlobalGenBar() {
    const el = document.getElementById('global-gen-bar');
    if (!el) return;
    if (activeGen.status === 'idle') {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    el.classList.remove('hidden');
    const sec = Math.max(0, Math.floor((Date.now() - (activeGen.startedAt || Date.now())) / 1000));
    if (activeGen.status === 'generating') {
      el.style.cssText = 'background:var(--card);border:1px solid rgba(139,92,246,0.4);color:var(--fg);';
      el.innerHTML = `
        <div class="flex items-center justify-between gap-2.5 text-xs">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2 h-2 rounded-full animate-pulse shrink-0" style="background:var(--accent);"></span>
            <span class="font-semibold truncate">⏳ ${escapeHtml(activeGen.label)} 準備中⋯（可先去刷單字）</span>
          </div>
          <span id="global-gen-elapsed" class="font-mono tabular-nums text-[11px] shrink-0" style="color:var(--muted);">${sec}s</span>
        </div>
      `;
      return;
    }
    if (activeGen.status === 'ready') {
      el.style.cssText = 'background:rgba(16,185,129,0.16);border:1px solid rgba(52,211,153,0.45);color:var(--fg);backdrop-filter:blur(14px);';
      el.innerHTML = `
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-semibold truncate" style="color:#6ee7b7;">✅ ${escapeHtml(activeGen.label)} 已備好</span>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="DTCore.openActiveGenResult()" class="btn-press px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap" style="background:#10b981;color:#fff;">前往開始</button>
            <button type="button" onclick="DTCore.dismissActiveGen()" class="btn-press w-6 h-6 rounded-lg inline-flex items-center justify-center" style="color:var(--muted);" aria-label="關閉">×</button>
          </div>
        </div>
      `;
      return;
    }
    if (activeGen.status === 'error') {
      el.style.cssText = 'background:rgba(244,63,94,0.16);border:1px solid rgba(251,113,133,0.45);color:var(--fg);backdrop-filter:blur(14px);';
      el.innerHTML = `
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-semibold truncate" style="color:#fda4af;">⚠️ ${escapeHtml(activeGen.label)} 生成中斷（${escapeHtml(activeGen.errorMsg || '請重試')}）</span>
          <div class="flex items-center gap-1.5 shrink-0">
            ${activeGen.retryFn ? `<button type="button" onclick="DTCore.retryActiveGen()" class="btn-press px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap" style="background:var(--card);color:var(--fg);">重試</button>` : ''}
            <button type="button" onclick="DTCore.dismissActiveGen()" class="btn-press w-6 h-6 rounded-lg inline-flex items-center justify-center" style="color:var(--muted);" aria-label="關閉">×</button>
          </div>
        </div>
      `;
    }
  }

  let _decision2Unavailable = false;

  async function callDecision2(instructions, sharedContext, questions, timeoutMs = 2800) {
    if (_decision2Unavailable || window.DTConfig?.get('API_TUNING.enableDecision2', false) === false) return null;
    const key = getApiKey();
    if (!key || !Array.isArray(questions) || !questions.length) return null;
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const promptPayload = {
        instructions: String(instructions || '').trim(),
        context: String(sharedContext || '').trim(),
        questions
      };
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-decision-2:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: ac.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: JSON.stringify(promptPayload) }] }]
          })
        }
      );
      if (resp.status === 404) {
        _decision2Unavailable = true;
        return null;
      }
      if (!resp.ok) return null;
      const json = await resp.json();
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (rawText) {
        try { return JSON.parse(rawText); } catch (e) { return null; }
      }
      return json;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function scrubCoachPicksInBackground(boxId) {
    const entry = getCoachPicksRegistry()[boxId];
    if (!entry || entry.scrubbed || entry.doneSummary || !entry.items?.length) return;
    entry.scrubbed = true;
    const dropThreshold = window.DTConfig?.get('API_TUNING.decision2DropThreshold', 0.45) ?? 0.45;
    const minKeep = window.DTConfig?.get('API_TUNING.decision2MinKeep', 2) ?? 2;
    const timeoutMs = window.DTConfig?.get('API_TUNING.decision2TimeoutMs', 6000) ?? 6000;
    const questions = entry.items.map(it => ({
      type: 'binary',
      text: `Is "${it.expr}" (${it.zh || ''}) a complete, useful English expression or grammar pattern worth saving (NOT a broken fragment like "never gonna travel" or a pure A1 filler like "the very")?`
    }));
    const res = await callDecision2(
      'Evaluate each English learning candidate strictly. Return true only for complete, useful words, idioms, or grammar formulas. Reject broken fragments or A1 filler.',
      `Module: ${entry.sourceLabel}`,
      questions,
      timeoutMs
    );
    const answers = Array.isArray(res?.answers) ? res.answers : (Array.isArray(res?.results) ? res.results : null);
    if (!answers || answers.length !== entry.items.length) return;
    const kept = entry.items.filter((it, idx) => {
      if (it._interacted) return true;
      const a = answers[idx];
      const prob = typeof a?.probability === 'number' ? a.probability : (typeof a?.score === 'number' ? a.score : (a?.value === false ? 0 : 1));
      return prob >= dropThreshold;
    });
    if (kept.length >= minKeep && kept.length < entry.items.length && !entry.doneSummary) {
      entry.items = kept;
      const el = document.getElementById(`coach-picks-${boxId}`);
      if (el) el.innerHTML = _buildCoachPicksInnerHtml(boxId);
    }
  }

  async function scrubHighlightsWithDecision2(items, contextLabel = '精讀') {
    if (!Array.isArray(items) || items.length < 3 || !getApiKey()) return items;
    const dropThreshold = window.DTConfig?.get('API_TUNING.decision2DropThreshold', 0.45) ?? 0.45;
    const minKeep = window.DTConfig?.get('API_TUNING.decision2MinKeep', 2) ?? 2;
    const timeoutMs = window.DTConfig?.get('API_TUNING.decision2TimeoutMs', 6000) ?? 6000;
    const questions = items.map(it => ({
      type: 'binary',
      text: `Is "${it.t || it.word || ''}" (${it.zh || ''}) a complete, valid English word or phrase worth saving to SRS (NOT a broken fragment or basic A1 function word)?`
    }));
    const res = await callDecision2(
      'Filter out broken fragments or pure A1 function words from SRS highlight candidates.',
      `Module: ${contextLabel}`,
      questions,
      timeoutMs
    );
    const answers = Array.isArray(res?.answers) ? res.answers : (Array.isArray(res?.results) ? res.results : null);
    if (!answers || answers.length !== items.length) return items;
    const kept = items.filter((it, idx) => {
      const a = answers[idx];
      const prob = typeof a?.probability === 'number' ? a.probability : (typeof a?.score === 'number' ? a.score : (a?.value === false ? 0 : 1));
      return prob >= dropThreshold;
    });
    return kept.length >= minKeep ? kept : items;
  }

  async function transcribeAudioWithGemini(base64Audio, mimeType = 'audio/mp4') {
    const key = getApiKey();
    if (!key) throw new Error('NO_API_KEY');
    if (!base64Audio) throw new Error('NO_AUDIO');
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-transcribe-1:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { inline_data: { mime_type: mimeType, data: base64Audio } },
              { text: 'Transcribe the spoken English verbatim. Preserve omitted endings (-ed, -s), omitted prepositions, or grammatical slips exactly as pronounced; do NOT auto-correct or hallucinate missing words. Output plain text only.' }
            ]
          }]
        })
      }
    );
    if (!resp.ok) {
      let detail = `HTTP ${resp.status}`;
      try { const err = await resp.json(); detail = err.error?.message || detail; } catch (e) {}
      throw new Error(detail);
    }
    const json = await resp.json();
    const parts = json?.candidates?.[0]?.content?.parts;
    return Array.isArray(parts)
      ? parts.map(p => (p && typeof p.text === 'string' ? p.text : '')).join('').trim()
      : '';
  }

  async function classifyGrammarNodesWithDecision2(articleText) {
    const text = String(articleText || '').trim().slice(0, 2400);
    if (!text || !getApiKey()) return [];
    const questions = getGrammarMasterNodes().map(n => ({
      type: 'binary',
      text: `Does the passage clearly demonstrate [${n.id}] ${n.title} (${n.formula})?`
    }));
    const res = await callDecision2(
      'Identify which grammar structures clearly appear in the English passage.',
      text,
      questions,
      3200
    );
    const answers = Array.isArray(res?.answers) ? res.answers : (Array.isArray(res?.results) ? res.results : null);
    if (!answers) return [];
    const hits = [];
    GRAMMAR_MASTER_NODES.forEach((n, idx) => {
      const a = answers[idx];
      const prob = typeof a?.probability === 'number' ? a.probability : (typeof a?.score === 'number' ? a.score : (a?.value === true ? 1 : 0));
      if (prob >= 0.65) hits.push({ id: n.id, prob });
    });
    hits.sort((a, b) => b.prob - a.prob);
    return hits.slice(0, 4).map(h => h.id);
  }

  function renderFallbackBadge(data) {
    if (!data || data._isFallbackModel !== true) return '';
    const modelLabel = escapeHtml(data._usedModel || '備援模型');
    return `<span class="px-2 py-0.5 rounded-full text-[10.5px] font-medium whitespace-nowrap" style="background:rgba(251,191,36,0.12);color:var(--warning);border:1px solid rgba(251,191,36,0.28);">⚡ 備援模型 (${modelLabel})</span>`;
  }

  return {
    safeStorageGet,
    safeStorageSet,
    safeStorageRemove,
    getApiKey,
    saveApiKey,
    getSelectedModel,
    saveSelectedModel,
    getAccentPromptInstruction,
    COACH_MIN_SYSTEM_PROMPT,
    COACH_FEEDBACK_SYSTEM_PROMPT,
    GLOBAL_COACH_SYSTEM_PROMPT,
    buildCoachSystemInstruction,
    lemmatizeWord,
    normalizeVocabItem,
    getWordCacheItem,
    setWordCacheItem,
    cacheVocabGlossary,
    callGeminiJSON,
    mapApiError,
    renderApiErrorBanner,
    getWaitingStageText,
    activeGen,
    canStartGen,
    startActiveGen,
    completeActiveGen,
    failActiveGen,
    dismissActiveGen,
    openActiveGenResult,
    retryActiveGen,
    renderGlobalGenBar,
    callDecision2,
    scrubCoachPicksInBackground,
    scrubHighlightsWithDecision2,
    transcribeAudioWithGemini,
    classifyGrammarNodesWithDecision2,
    renderFallbackBadge
  };
};
