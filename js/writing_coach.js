/* ============================================================================
   英語實戰 v6.1+ — 寫作批改中心 (DTWriting / dt_output_log)
   3 階階梯 (10m PEEL / 20m T1&Email / 40m T2) · 官方 IELTS Rubric · 前端防幻覺 · 3 篇校準
   ============================================================================ */
window.DTWriting = (() => {
  const C = () => window.DTCore;
  let promptsData = null;
  let selectedTierId = '10m_peel';
  let selectedPromptId = 'peel_1';
  let boundGrammarId = '';
  let draftText = '';
  let timerSec = 600;
  let timerRunning = false;
  let timerInt = null;
  let isGrading = false;
  let lastFeedback = null;
  let calibrationResult = null;
  let calibrationRunning = false;

  const RUBRIC_CORE = `Official IELTS Writing Band Anchors (5.0 - 8.5, 0.5 increments):
- TR/TA (Task Response/Achievement):
  * 5.0: partial/repetitive; unclear stance or missing key part.
  * 6.0: addresses all parts; relevant ideas but uneven development or occasional logical leaps.
  * 6.5: clear position throughout; solid main ideas though one point lacks depth or concrete support.
  * 7.0: clear, well-supported position across all parts with concrete examples and minimal over-generalization.
  * 8.0: fully developed, nuanced, tightly focused, zero tangents.
- CC (Coherence & Cohesion):
  * 5.0: mechanical/repetitive linkers; weak paragraphing.
  * 6.0: clear paragraphing and progression, but some formulaic/faulty cohesion or referencing.
  * 7.0: smooth logical progression, clear central topic per paragraph, natural referencing & substitution.
  * 8.0: seamless, effortless cohesion and subtle topic transitions.
- LR (Lexical Resource):
  * 5.0: basic repetitive vocabulary; noticeable spelling/word-formation errors.
  * 6.0: adequate range; attempts less common lexis with occasional collocation/register slips.
  * 7.0: natural collocations, accurate style/register, rare minor word-choice slips.
  * 8.0: precise, idiomatic, sophisticated lexical control with very rare slips.
- GRA (Grammatical Range & Accuracy):
  * 5.0: mostly simple sentences; frequent S-V/tense/article errors that cause strain.
  * 6.0: mix of simple and complex sentences; noticeable errors (comma splices, prepositions, clauses) that rarely impede meaning.
  * 7.0: frequent error-free complex structures; good control of punctuation and grammar with only occasional minor slips.
  * 8.0: wide range of structures; majority error-free with rare, non-systematic slips.

HARD RULES:
1. QUOTE FIDELITY: Every "evidence" and "wrong_en" MUST copy 4–15 contiguous raw words VERBATIM from the learner's essay, preserving the learner's exact typos and punctuation. NEVER insert "..." ellipsis or "[sic]", and NEVER silently fix a typo inside "wrong_en".
2. Provide at most 2 concise notes per paragraph in "paragraph_notes".
3. Provide at most 5 high-impact items in "top_fixes" (prioritize recurring/meaning-impeding errors).
4. Compute "overall_band_range" tightly anchored to the average of the 4 sub-bands (rounded to nearest 0.5; range width <= 0.5).`;

  const TASK_DIM_SPECS = {
    '10m_peel': `TASK TYPE: 10-minute Single PEEL Paragraph Drill.
- Evaluate Topic Sentence (Point), Explanation, concrete Example, and Link/Wrap-up.
- UPGRADE RULE: In "upgraded_paragraph", upgrade ONLY 1–2 weak sentences inside the paragraph by +1 band (keep the learner's other sentences intact; NEVER rewrite the entire single paragraph from scratch).`,
    '20m_ielts_t1': `TASK TYPE: IELTS Academic Task 1 (Data / Chart Report).
- Evaluate clear Overview, accurate key-feature comparisons, and data grouping.
- STRICT: Penalize personal opinions, recommendations, or outside speculation not shown in the data.
- UPGRADE RULE: Upgrade ONLY ONE key body paragraph (or the overview) by +1 band using objective reporting language.`,
    '20m_toeic_email': `TASK TYPE: TOEIC Business Email / Workplace Response.
- Evaluate clarity, polite workplace register, and whether EVERY requested action item/constraint is addressed.
- STRICT: Do NOT expect academic IELTS essay phrasing ("In conclusion, it is undeniable..."); reward crisp, actionable workplace English.
- UPGRADE RULE: Upgrade ONLY ONE key body paragraph (2–3 sentences) for sharper professional tone and clarity.`,
    '40m_essay': `TASK TYPE: IELTS Writing Task 2 Full Essay (target >= 250 words).
- Apply full official IELTS Task 2 TR/CC/LR/GRA standards (penalize under-length < 250 words in TR).
- UPGRADE RULE: In "upgraded_paragraph", upgrade ONLY ONE key body paragraph by +1 band while preserving the learner's original argument (do NOT rewrite the whole essay).`
  };

  const OFFICIAL_RUBRIC_SPEC = `${RUBRIC_CORE}\n\n${TASK_DIM_SPECS['40m_essay']}`;

  function resolveTaskType(tierId, promptId) {
    if (tierId === '10m_peel') return '10m_peel';
    if (tierId === '20m_practical') {
      return String(promptId || '').startsWith('prac_ielts_t1') ? '20m_ielts_t1' : '20m_toeic_email';
    }
    return '40m_essay';
  }

  const CONTRACTION_MAP = [
    [/\bdon't\b/g, 'do not'], [/\bdoesn't\b/g, 'does not'], [/\bdidn't\b/g, 'did not'],
    [/\bcan't\b/g, 'cannot'], [/\bwon't\b/g, 'will not'], [/\bisn't\b/g, 'is not'],
    [/\baren't\b/g, 'are not'], [/\bwasn't\b/g, 'was not'], [/\bweren't\b/g, 'were not'],
    [/\bhaven't\b/g, 'have not'], [/\bhasn't\b/g, 'has not'], [/\bhadn't\b/g, 'had not'],
    [/\bit's\b/g, 'it is'], [/\bthat's\b/g, 'that is'], [/\bthere's\b/g, 'there is'],
    [/\bthey're\b/g, 'they are'], [/\bwe're\b/g, 'we are'], [/\byou're\b/g, 'you are'],
    [/\bi'm\b/g, 'i am'], [/\bi've\b/g, 'i have'], [/\bi'll\b/g, 'i will']
  ];

  function normForSubstr(str) {
    let s = String(str || '')
      .toLowerCase()
      .replace(/['’`]/g, "'");
    for (const [re, rep] of CONTRACTION_MAP) s = s.replace(re, rep);
    return s
      .replace(/[^a-z0-9\s']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = new Array(n + 1);
    let curr = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      [prev, curr] = [curr, prev];
    }
    return prev[n];
  }

  function matchQuoteInEssay(essayText, rawQuote, allowTypoSnap = false) {
    const raw = String(rawQuote || '').trim();
    if (!raw) return { grounded: false, matchedText: '' };

    // Handle ellipsis-segmented quotes (e.g. "phrase A ... phrase B")
    if (/(?:\.{3}|…)/.test(raw)) {
      const segs = raw.split(/(?:\.{3}|…)+/).map(s => normForSubstr(s)).filter(s => s.length >= 4);
      if (!segs.length) return { grounded: false, matchedText: '' };
      const normEssay = normForSubstr(essayText);
      let cursor = 0;
      for (const seg of segs) {
        const pos = normEssay.indexOf(seg, cursor);
        if (pos === -1) return { grounded: false, matchedText: '' };
        cursor = pos + seg.length;
      }
      return { grounded: true, matchedText: raw };
    }

    const nq = normForSubstr(raw);
    const qWords = nq.split(' ').filter(Boolean);
    // Block trivial single short words (e.g. "the", "and", "is")
    if (!nq || (qWords.length < 2 && nq.length < 6)) {
      return { grounded: false, matchedText: '' };
    }

    const normEssay = normForSubstr(essayText);
    if (normEssay.includes(nq)) {
      return { grounded: true, matchedText: raw };
    }

    // Typo-snap sliding window for wrong_en (in case AI accidentally corrected a typo in wrong_en)
    if (allowTypoSnap && qWords.length >= 2) {
      const rawTokens = String(essayText || '').match(/[A-Za-z0-9'’-]+/g) || [];
      const maxDist = Math.max(1, Math.floor(nq.length * 0.12));
      const minW = Math.max(1, qWords.length - 1);
      const maxW = qWords.length + 1;
      let bestDist = Infinity;
      let bestSpan = '';
      for (let wLen = minW; wLen <= maxW; wLen++) {
        for (let i = 0; i <= rawTokens.length - wLen; i++) {
          const spanRaw = rawTokens.slice(i, i + wLen).join(' ');
          const spanNorm = normForSubstr(spanRaw);
          if (Math.abs(spanNorm.length - nq.length) > maxDist + 2) continue;
          const d = levenshtein(nq, spanNorm);
          if (d < bestDist) {
            bestDist = d;
            bestSpan = spanRaw;
          }
        }
      }
      if (bestDist <= maxDist && bestSpan) {
        return { grounded: true, matchedText: bestSpan, snapped: true };
      }
    }

    return { grounded: false, matchedText: '' };
  }

  function reconcileBandRange(feedback) {
    if (!feedback?.bands || typeof feedback.bands !== 'object') return;
    const vals = ['tr_ta', 'cc', 'lr', 'gra']
      .map(k => Number(feedback.bands[k]?.band))
      .filter(v => Number.isFinite(v) && v >= 1 && v <= 9);
    if (vals.length < 4) return;
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    const rounded = Math.round(avg * 2) / 2;
    const range = Array.isArray(feedback.overall_band_range) && feedback.overall_band_range.length >= 2
      ? [Number(feedback.overall_band_range[0]), Number(feedback.overall_band_range[1])]
      : [rounded, rounded];
    let lo = Math.min(range[0], range[1]);
    let hi = Math.max(range[0], range[1]);
    const mid = (lo + hi) / 2;
    if (!Number.isFinite(mid) || Math.abs(mid - rounded) > 0.5) {
      feedback.overall_band_range = [Math.max(1, rounded - 0.5), Math.min(9, rounded)];
      return;
    }
    if (hi - lo > 0.5) {
      const snapMid = Math.round(mid * 2) / 2;
      lo = Math.max(1, snapMid - 0.5);
      hi = Math.min(9, snapMid);
    }
    feedback.overall_band_range = [lo, hi];
  }

  function verifyAntiHallucination(essayText, feedback) {
    const copy = JSON.parse(JSON.stringify(feedback || {}));
    let ungroundedCount = 0;

    if (copy.bands && typeof copy.bands === 'object') {
      for (const dim of ['tr_ta', 'cc', 'lr', 'gra']) {
        const b = copy.bands[dim];
        if (!b || typeof b !== 'object') continue;
        const m = matchQuoteInEssay(essayText, b.evidence, false);
        b._grounded = m.grounded;
        if (!m.grounded) ungroundedCount++;
      }
    }

    if (Array.isArray(copy.paragraph_notes)) {
      copy.paragraph_notes = copy.paragraph_notes
        .filter(pn => pn && typeof pn === 'object')
        .map((pn, idx) => ({
          p_idx: Number.isInteger(Number(pn.p_idx)) ? Number(pn.p_idx) : idx,
          notes_zh: (Array.isArray(pn.notes_zh) ? pn.notes_zh : (typeof pn.note_zh === 'string' ? [pn.note_zh] : []))
            .map(s => String(s || '').trim())
            .filter(Boolean)
            .slice(0, 2)
        }))
        .filter(pn => pn.notes_zh.length > 0);
    } else {
      copy.paragraph_notes = [];
    }

    if (Array.isArray(copy.top_fixes)) {
      copy.top_fixes = copy.top_fixes.slice(0, 5).map(fx => {
        const m = matchQuoteInEssay(essayText, fx?.wrong_en, true);
        if (!m.grounded) ungroundedCount++;
        return {
          ...fx,
          _grounded: m.grounded,
          _snapped_wrong_en: m.snapped ? m.matchedText : undefined
        };
      });
    }

    reconcileBandRange(copy);
    copy._ungroundedCount = ungroundedCount;
    return copy;
  }

  function getMovingAverage8() {
    const entries = (C().getOutputLog().entries || []).filter(e => e && String(e.mode || '').startsWith('writing') && Array.isArray(e.overall_band_range));
    const recent = entries.slice(0, 8);
    if (!recent.length) return null;
    const sum = recent.reduce((acc, e) => acc + ((Number(e.overall_band_range[0]) + Number(e.overall_band_range[1])) / 2), 0);
    return { count: recent.length, avg: Number((sum / recent.length).toFixed(2)) };
  }

  async function loadPrompts() {
    if (promptsData) return promptsData;
    try {
      const resp = await fetch('./data/writing_prompts.json');
      if (resp.ok) {
        promptsData = await resp.json();
        return promptsData;
      }
    } catch (e) {}
    promptsData = { tiers: [] };
    return promptsData;
  }

  function getSelectedTierAndPrompt() {
    const tiers = promptsData?.tiers || [];
    const tier = tiers.find(t => t.id === selectedTierId) || tiers[0] || { id: '10m_peel', label: '10 分鐘單段精寫', minutes: 10, min_words: 90, prompts: [] };
    const prompt = (tier.prompts || []).find(p => p.id === selectedPromptId) || (tier.prompts || [])[0] || { id: 'custom', title: '自由寫作', prompt_en: 'Write an English paragraph or essay.' };
    return { tier, prompt };
  }

  function selectTier(tierId) {
    selectedTierId = tierId;
    const { tier } = getSelectedTierAndPrompt();
    selectedPromptId = tier.prompts?.[0]?.id || '';
    stopTimer();
    timerSec = (tier.minutes || 10) * 60;
    lastFeedback = null;
    render();
  }

  function selectPrompt(promptId) {
    selectedPromptId = promptId;
    lastFeedback = null;
    render();
  }

  function setBoundGrammar(gid) {
    boundGrammarId = gid;
  }

  function setDraft(val) {
    draftText = val;
    const wcEl = document.getElementById('wt-word-count');
    if (wcEl) wcEl.textContent = String(countWords(val));
  }

  function countWords(txt) {
    return String(txt || '').trim().split(/\s+/).filter(Boolean).length;
  }

  function toggleTimer() {
    if (timerRunning) {
      stopTimer();
    } else {
      timerRunning = true;
      timerInt = setInterval(() => {
        if (timerSec > 0) timerSec--;
        else stopTimer();
        const el = document.getElementById('wt-timer-display');
        if (el) el.textContent = formatSec(timerSec);
      }, 1000);
    }
    render();
  }

  function stopTimer() {
    timerRunning = false;
    if (timerInt) { clearInterval(timerInt); timerInt = null; }
  }

  function formatSec(s) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  async function gradeEssayWithAI(promptEn, essayText, extraDirective = '', taskType = '40m_essay', targetBoundGid = '') {
    const taskSpec = TASK_DIM_SPECS[taskType] || TASK_DIM_SPECS['40m_essay'];
    const boundSchemaLine = targetBoundGid
      ? `\n  "bound_grammar_check": { "node_id": "${targetBoundGid}", "applied": true, "comment_zh": "60-100字檢核：指出學習者哪一句成功（或誤用／漏用）該指定文法節點並給出精準示範" },`
      : '';
    const prompt = `${RUBRIC_CORE}

1v1 TUTOR FEEDBACK RULES (MANDATORY — ZERO GENERIC PRAISE/FILLER):
- NEVER write hollow comments like "建議增加詞彙多樣性", "注意文法準確度", or "論點可以更深入".
- In "bands.*.fix_zh" and "top_fixes[].why_zh" (60–120 Traditional Chinese chars each), diagnose:
  ① 台灣學習者中式直譯／母語干擾根因 -> ② 官方評分扣分點或語域邊界 -> ③ 具體替換動作.
  - ❌ Hollow: "despite 後面不能接子句，文法有誤，建議改用 although。"
  - ✅ 1v1 Tutor: "受中文『雖然…』影響把 despite 當連接詞直上子句（GRA 6.0 高頻硬傷）；despite 是介係詞只能接名詞片語（如 despite the zero-fare policy），保留完整子句則須換成 although。"
- In "upgraded_paragraph.diff_summary_zh" (60–120 chars), name the exact 2–3 lexical/syntactic upgrades made (e.g. nominalization, concession clause, specific collocation) rather than vague praise.

${taskSpec}

Task Prompt:
${promptEn}
${extraDirective ? `\nAdditional Focus: ${extraDirective}` : ''}

Learner Essay (${countWords(essayText)} words):
"""
${essayText}
"""

Grammar ID guide for top_fixes[].grammar_id: use G01-G27 for syntax structures, or M01 (articles/countability), M02 (pronoun reference / one-that-other), M03 (preposition meaning / transitivity / to+V-ing).

Output STRICT JSON matching this schema:
{
  "overall_band_range": [6.0, 6.5],
  "bands": {
    "tr_ta": { "band": 6.5, "evidence": "4-15 verbatim raw words from essay", "fix_zh": "60-120字1v1家教診斷與具體升級法" },
    "cc":    { "band": 6.0, "evidence": "4-15 verbatim raw words from essay", "fix_zh": "60-120字1v1家教診斷與具體升級法" },
    "lr":    { "band": 6.5, "evidence": "4-15 verbatim raw words from essay", "fix_zh": "60-120字1v1家教診斷與具體升級法" },
    "gra":   { "band": 6.0, "evidence": "4-15 verbatim raw words from essay", "fix_zh": "60-120字1v1家教診斷與具體升級法" }
  },${boundSchemaLine}
  "paragraph_notes": [{ "p_idx": 0, "notes_zh": ["針對該段論點／銜接／中式用詞的具體眉批"] }],
  "top_fixes": [
    { "grammar_id": "G11", "kind": "grammar", "wrong_en": "4-15 verbatim raw words preserving typos", "correct_en": "minimal fix", "why_zh": "60-120字：中式盲點根因＋語法邊界＋修正原理" }
  ],
  "upgraded_paragraph": {
    "p_idx": 0,
    "target_band_note": "升級 +1 band 示範（保留原論點）",
    "upgraded_en": "...",
    "diff_summary_zh": "60-120字具體點出升級了哪2-3個句構與搭配詞"
  },
  "upgraded_chunks": [
    { "chunk": "collocation or pattern", "zh": "自然繁中", "example_en": "Complete natural sentence containing the exact chunk" }
  ]
}`;

    const raw = await C().callGeminiJSON(prompt, {
      coachProfile: 'feedback',
      temperature: 0.25,
      maxOutputTokens: 4096
    });
    return verifyAntiHallucination(essayText, raw);
  }

  async function submitEssay() {
    const text = String(draftText || '').trim();
    if (countWords(text) < 25) {
      C().showToast?.('請至少寫 25 字以上再送出批改');
      return;
    }
    if (!C().getApiKey?.()) {
      C().showToast?.('請先於設定抽屜填入 Gemini API Key');
      return;
    }
    const quotaCheck = C().canRunWritingReview ? C().canRunWritingReview() : { allowed: true };
    if (!quotaCheck.allowed) {
      C().showToast?.(`今日寫作批改已達上限（${quotaCheck.used}/${quotaCheck.limit} 篇），可於設定抽屜調整上限或先保留草稿`);
      return;
    }

    stopTimer();
    isGrading = true;
    render();
    try {
      const { tier, prompt } = getSelectedTierAndPrompt();
      const taskType = resolveTaskType(tier.id, prompt.id);
      const activeBound = tier.id === '10m_peel' && boundGrammarId ? boundGrammarId : '';
      const extra = activeBound ? `Check whether the learner accurately applied grammar node ${activeBound}, and report in "bound_grammar_check".` : '';
      const verified = await gradeEssayWithAI(prompt.prompt_en, text, extra, taskType, activeBound);
      C().recordAiCall?.('writing');
      lastFeedback = verified;

      if (activeBound && verified?.bound_grammar_check?.applied === true) {
        C().recordGrammarNodeOutput?.(activeBound, 1);
      }

      // Save to dt_output_log
      C().addOutputLogEntry?.({
        mode: `writing_${tier.id}`,
        prompt_id: prompt.id,
        prompt_title: prompt.title,
        word_count: countWords(text),
        essay: text,
        overall_band_range: verified.overall_band_range || null,
        bands: verified.bands || null,
        bound_grammar_check: verified.bound_grammar_check || null,
        paragraph_notes: verified.paragraph_notes || [],
        top_fixes: verified.top_fixes || [],
        upgraded_paragraph: verified.upgraded_paragraph || null
      });

      // Write grounded top_fixes to dt_error_log (using snapped learner span when available)
      (verified.top_fixes || []).forEach(fx => {
        if (fx._grounded && (fx._snapped_wrong_en || fx.wrong_en) && fx.correct_en) {
          const rawGid = String(fx.grammar_id || '').trim().toUpperCase();
          const validGid = rawGid && (C().isValidGrammarId ? C().isValidGrammarId(rawGid) : true) ? rawGid : null;
          C().recordErrorLogEntry?.({
            kind: fx.kind || 'grammar',
            grammar_id: validGid,
            wrong_en: fx._snapped_wrong_en || fx.wrong_en,
            correct_en: fx.correct_en,
            origin: { module: 'writing', ref: prompt.id }
          });
        }
      });

      C().markWeekendStep?.('writing', true);
      C().showToast?.('寫作批改完成！已寫入產出紀錄與錯誤日誌');
    } catch (e) {
      C().showToast?.(`寫作批改失敗：${e?.message || '請稍後再試'}`);
    } finally {
      isGrading = false;
      render();
    }
  }

  function addUpgradedChunkToSRS(idx) {
    const ch = lastFeedback?.upgraded_chunks?.[idx];
    if (!ch || !window.DTChunkSRS) return;
    const exEn = String(ch.example_en || '').trim();
    const chunkText = String(ch.chunk || '').trim();
    const clozeEn = exEn && chunkText && exEn.toLowerCase().includes(chunkText.toLowerCase())
      ? exEn.replace(new RegExp(C().escapeRegex(chunkText), 'i'), '___')
      : (exEn ? `${exEn} (Target chunk: ___)` : `Use "${ch.zh || 'this upgraded phrase'}" in a formal sentence: ___`);
    const res = window.DTChunkSRS.addCard({
      type: 'chunk_cloze',
      front_zh: ch.zh || '寫作升級語塊',
      cloze_en: clozeEn,
      answer_en: chunkText,
      source: 'writing_upgrade'
    });
    C().showToast?.(res.added ? `已加入間隔複習：${ch.chunk}` : '此語塊已在間隔複習庫中');
  }

  async function runCalibration() {
    if (!C().getApiKey?.()) {
      C().showToast?.('請先設定 Gemini API Key 再跑寫作校準');
      return null;
    }
    calibrationRunning = true;
    calibrationResult = null;
    render();
    try {
      const resp = await fetch('./data/calibration/essays.json');
      const data = await resp.json();
      const maxDev = Number(data.maxAllowedDeviation || 0.5);
      const rows = [];
      for (const item of (data.essays || [])) {
        const calTaskType = resolveTaskType(item.tier || item.taskType || '40m_essay', item.prompt_id || item.id);
        const fb = await gradeEssayWithAI(item.prompt, item.essay, '', calTaskType);
        const range = Array.isArray(fb.overall_band_range) ? fb.overall_band_range : [0, 0];
        const mid = (Number(range[0]) + Number(range[1])) / 2;
        const dev = Math.abs(mid - Number(item.expected_band));
        rows.push({
          id: item.id,
          expected: item.expected_band,
          predicted: mid,
          range,
          deviation: Number(dev.toFixed(2)),
          pass: dev <= maxDev
        });
      }
      calibrationResult = {
        passedAll: rows.every(r => r.pass),
        rows
      };
      C().showToast?.(calibrationResult.passedAll ? '🎯 3 篇寫作評分校準全數通過（偏差 ≤ 0.5）' : '⚠️ 部分校準樣本偏差超過 0.5 分');
      return calibrationResult;
    } catch (e) {
      C().showToast?.(`校準失敗：${e?.message || '錯誤'}`);
      return null;
    } finally {
      calibrationRunning = false;
      render();
    }
  }

  async function open(tierId) {
    await loadPrompts();
    if (tierId) {
      selectedTierId = tierId;
      const { tier } = getSelectedTierAndPrompt();
      selectedPromptId = tier.prompts?.[0]?.id || '';
      timerSec = (tier.minutes || 10) * 60;
    }
    const modal = document.getElementById('modal-writing');
    if (modal) modal.classList.remove('hidden');
    render();
  }

  function close() {
    stopTimer();
    const modal = document.getElementById('modal-writing');
    if (modal) modal.classList.add('hidden');
  }

  function render() {
    const root = document.getElementById('modal-writing-body');
    if (!root) return;
    const tiers = promptsData?.tiers || [];
    const { tier, prompt } = getSelectedTierAndPrompt();
    const hideScore = C().getHideEstimatedScore ? C().getHideEstimatedScore() : false;
    const ma8 = getMovingAverage8();
    const quota = C().canRunWritingReview ? C().canRunWritingReview() : { used: 0, limit: 2 };
    const wc = countWords(draftText);

    root.innerHTML = `
      <div class="space-y-4 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1.5">
            ${tiers.map(t => `
              <button type="button" onclick="DTWriting.selectTier('${C().escapeAttr(t.id)}')" class="btn-press px-3 py-1.5 rounded-xl font-semibold"
                style="${selectedTierId === t.id ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--elevated);color:var(--muted);'}">${C().escapeHtml(t.label)}</button>
            `).join('')}
          </div>
          <div class="flex items-center gap-2 text-[11px]" style="color:var(--muted);">
            ${(!hideScore && ma8) ? `<span>近 ${ma8.count} 次均分 <strong style="color:var(--accent-hover);">${ma8.avg}</strong></span>` : ''}
            <span>今日批改 ${quota.used}/${quota.limit}</span>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select onchange="DTWriting.selectPrompt(this.value)" class="rounded-xl px-3 py-2 outline-none" style="background:var(--elevated);color:var(--fg);">
            ${(tier.prompts || []).map(p => `<option value="${C().escapeAttr(p.id)}" ${p.id === prompt.id ? 'selected' : ''}>${C().escapeHtml(p.title)}</option>`).join('')}
          </select>
          ${tier.id === '10m_peel' ? `
            <select onchange="DTWriting.setBoundGrammar(this.value)" class="rounded-xl px-3 py-2 outline-none" style="background:var(--elevated);color:var(--fg);">
              <option value="">（選填）綁定目標文法節點 G / M</option>
              <optgroup label="句法加分骨架（G01–G${String((C().GRAMMAR_MASTER_NODES || []).length || 27).padStart(2, '0')}）">
                ${(C().GRAMMAR_MASTER_NODES || []).map(n => `<option value="${n.id}" ${boundGrammarId === n.id ? 'selected' : ''}>${n.id} · ${C().escapeHtml(n.title)}</option>`).join('')}
              </optgroup>
              ${(C().MICRO_TRAP_NODES || []).length ? `
                <optgroup label="防扣分微觀地雷（M01–M03）">
                  ${(C().MICRO_TRAP_NODES || []).map(n => `<option value="${n.id}" ${boundGrammarId === n.id ? 'selected' : ''}>${n.id} · ${C().escapeHtml(n.title)}</option>`).join('')}
                </optgroup>
              ` : ''}
            </select>
          ` : `
            <div class="rounded-xl px-3 py-2 flex items-center justify-between" style="background:var(--elevated);color:var(--muted);">
              <span>建議字數 ≥ ${tier.min_words} 字</span>
              <span class="font-mono" id="wt-timer-display">${formatSec(timerSec)}</span>
            </div>
          `}
        </div>

        <div class="p-3.5 rounded-xl font-en whitespace-pre-line leading-relaxed" style="background:var(--elevated);color:var(--fg-soft);">
          ${C().escapeHtml(prompt.prompt_en || '')}
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span style="color:var(--muted);">純文字無干擾編輯區（已關閉拼字檢查 <code class="font-mono">spellcheck="false"</code>）</span>
            <div class="flex items-center gap-2">
              <span style="color:${wc >= (tier.min_words || 90) ? 'var(--ok)' : 'var(--muted)'};">字數：<strong id="wt-word-count" class="tabular-nums">${wc}</strong> / ${tier.min_words || 90}+</span>
              <button type="button" onclick="DTWriting.toggleTimer()" class="px-2.5 py-1 rounded-lg font-mono" style="background:var(--elevated);color:var(--accent-hover);">
                ${timerRunning ? '⏸ ' : '⏱ '}${formatSec(timerSec)}
              </button>
            </div>
          </div>
          ${selectedTierId === '40m_essay' ? `
            <details class="rounded-xl p-3 text-xs border" style="background:var(--elevated);border-color:rgba(129,140,248,0.35);">
              <summary class="cursor-pointer font-bold flex items-center justify-between select-none" style="color:var(--accent-hover);">
                <span>🧭 I-W-01 考前 5 分鐘規劃清單（先寫骨架再動筆）</span>
                <span class="text-[10px] font-normal" style="color:var(--muted);">展開／收合</span>
              </summary>
              <div class="mt-2 space-y-1.5" style="color:var(--fg-soft);">
                <div>☐ ① 確認題型（Agree/Disagree、Discuss both、Problem/Solution）並決定明確立場句。</div>
                <div>☐ ② 列出 Body 1 &amp; Body 2 的各 1 個核心論點（每段只講 1 件事）。</div>
                <div>☐ ③ 為每個論點補上 1 個「原因 (Why)」＋ 1 個「具體例子 (Example)」。</div>
                <div>☐ ④ 預留最後 3 分鐘專查主詞動詞一致、時態、冠詞與拼字。</div>
                ${window.DTStrategy ? `<button type="button" onclick="DTWriting.close();DTStrategy.open('card','I-W-01')" class="mt-1 text-[11px] font-semibold underline" style="color:var(--accent-hover);">開啟完整 I-W-01 策略卡 →</button>` : ''}
              </div>
            </details>
          ` : ''}
          <textarea rows="8" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off"
            oninput="DTWriting.setDraft(this.value)"
            placeholder="在此作答（不會出現瀏覽器紅線提示，模擬真實考試手感）..."
            class="w-full rounded-xl p-3.5 text-sm font-reading leading-relaxed outline-none border"
            style="background:var(--card);color:var(--fg);border-color:var(--border);">${C().escapeHtml(draftText)}</textarea>
          <button type="button" onclick="DTWriting.submitEssay()" ${isGrading ? 'disabled' : ''} class="btn-press w-full py-2.5 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">
            ${isGrading ? 'AI 依官方 IELTS Rubric 批改與防幻覺驗證中...' : '送出批改（1 次 AI 額度）'}
          </button>
        </div>

        ${lastFeedback ? `
          <div class="space-y-3 pt-2 border-t border-white/[0.08]">
            ${!hideScore && Array.isArray(lastFeedback.overall_band_range) ? `
              <div class="p-3.5 rounded-xl flex items-center justify-between" style="background:var(--elevated);">
                <span class="font-bold" style="color:var(--fg);">預估分數區間</span>
                <span class="text-lg font-bold font-mono" style="color:var(--accent-hover);">Band ${lastFeedback.overall_band_range[0]} – ${lastFeedback.overall_band_range[1]}</span>
              </div>
            ` : `<div class="p-2.5 rounded-xl text-[11px]" style="background:var(--elevated);color:var(--muted);">🙈 已開啟隱藏預估分數模式，專注看下方最該改的修正點。</div>`}

            ${lastFeedback.bound_grammar_check?.node_id ? `
              <div class="p-3 rounded-xl space-y-1 border" style="background:var(--elevated);border-color:${lastFeedback.bound_grammar_check.applied ? 'rgba(52,211,153,0.35)' : 'rgba(251,191,36,0.35)'};">
                <div class="flex items-center justify-between gap-2">
                  <strong style="color:${lastFeedback.bound_grammar_check.applied ? 'var(--ok)' : 'var(--warning)'};">
                    ${lastFeedback.bound_grammar_check.applied ? '🎯 指定文法節點已成功輸出內化' : '⚠️ 指定文法節點尚未精準到位'} · [${C().escapeHtml(lastFeedback.bound_grammar_check.node_id)}]
                  </strong>
                </div>
                ${lastFeedback.bound_grammar_check.comment_zh ? `<div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(lastFeedback.bound_grammar_check.comment_zh)}</div>` : ''}
              </div>
            ` : ''}

            ${lastFeedback.bands ? `
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${[['tr_ta', 'TR/TA 任務回應'], ['cc', 'CC 連貫銜接'], ['lr', 'LR 詞彙資源'], ['gra', 'GRA 文法多樣準確']].map(([k, lbl]) => {
                  const b = lastFeedback.bands[k];
                  if (!b) return '';
                  const dimStyle = b._grounded === false ? 'opacity:0.55;border:1px dashed var(--border);' : '';
                  return `
                    <div class="p-3 rounded-xl space-y-1" style="background:var(--elevated);${dimStyle}">
                      <div class="flex items-center justify-between">
                        <strong style="color:var(--fg);">${lbl}</strong>
                        ${!hideScore ? `<span class="font-mono font-bold" style="color:var(--accent-hover);">${b.band}</span>` : ''}
                      </div>
                      <div class="font-en text-[11px] italic" style="color:var(--muted);">"${C().escapeHtml(b.evidence || '')}"</div>
                      ${b._grounded === false ? `<div class="text-[10.5px]" style="color:var(--warning);">⚠️ 未對應原文逐字片段，不列入計分參考</div>` : ''}
                      <div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(b.fix_zh || '')}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}

            ${Array.isArray(lastFeedback.paragraph_notes) && lastFeedback.paragraph_notes.length ? `
              <div class="p-3.5 rounded-xl space-y-2" style="background:var(--elevated);">
                <div class="font-bold" style="color:var(--accent-hover);">📝 1v1 家教逐段眉批（Paragraph Notes）</div>
                <div class="space-y-1.5">
                  ${lastFeedback.paragraph_notes.map(pn => `
                    <div class="p-2.5 rounded-lg space-y-1" style="background:var(--card);">
                      <div class="text-[11px] font-semibold" style="color:var(--accent);">第 ${(Number(pn.p_idx) || 0) + 1} 段</div>
                      ${(pn.notes_zh || []).map(nt => `<div class="font-zh leading-relaxed" style="color:var(--fg-soft);">• ${C().escapeHtml(nt)}</div>`).join('')}
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            ${Array.isArray(lastFeedback.top_fixes) && lastFeedback.top_fixes.length ? `
              <div class="p-3.5 rounded-xl space-y-2" style="background:var(--elevated);">
                <div class="font-bold" style="color:var(--warning);">🛠️ 最該優先改的修正點（Top Fixes）</div>
                ${lastFeedback.top_fixes.map(fx => `
                  <div class="p-2.5 rounded-lg space-y-0.5" style="background:var(--card);${fx._grounded === false ? 'opacity:0.55;' : ''}">
                    <div class="font-en" style="color:var(--danger);">✗ ${C().escapeHtml(fx.wrong_en)}</div>
                    <div class="font-en" style="color:var(--ok);">✓ ${C().escapeHtml(fx.correct_en)}</div>
                    <div class="font-zh text-[11px] leading-relaxed" style="color:var(--muted);">${fx.grammar_id ? `[${C().escapeHtml(fx.grammar_id)}] ` : ''}${C().escapeHtml(fx.why_zh || '')}</div>
                    ${fx._grounded === false ? `<div class="text-[10.5px]" style="color:var(--warning);">⚠️ 未對應原文逐字片段，不列入計分參考</div>` : ''}
                  </div>
                `).join('')}
              </div>
            ` : ''}

            ${lastFeedback.upgraded_paragraph?.upgraded_en ? `
              <div class="p-3.5 rounded-xl space-y-1.5 border border-purple-400/25" style="background:var(--elevated);">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="font-bold" style="color:var(--accent-hover);">✨ 第 ${(Number(lastFeedback.upgraded_paragraph.p_idx) || 0) + 1} 段 · +1 Band 升級示範</div>
                  ${lastFeedback.upgraded_paragraph.target_band_note ? `<span class="text-[10.5px] px-2 py-0.5 rounded-full" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(lastFeedback.upgraded_paragraph.target_band_note)}</span>` : ''}
                </div>
                <div class="font-en leading-relaxed" style="color:var(--fg);">${C().escapeHtml(lastFeedback.upgraded_paragraph.upgraded_en)}</div>
                ${lastFeedback.upgraded_paragraph.diff_summary_zh ? `<div class="font-zh text-[11px] leading-relaxed" style="color:var(--muted);">${C().escapeHtml(lastFeedback.upgraded_paragraph.diff_summary_zh)}</div>` : ''}
              </div>
            ` : ''}

            ${Array.isArray(lastFeedback.upgraded_chunks) && lastFeedback.upgraded_chunks.length ? `
              <div class="p-3.5 rounded-xl space-y-2" style="background:var(--elevated);">
                <div class="font-bold" style="color:var(--fg);">📌 推薦加入間隔複習的升級語塊</div>
                <div class="flex flex-wrap gap-1.5">
                  ${lastFeedback.upgraded_chunks.map((ch, ci) => `
                    <button type="button" onclick="DTWriting.addUpgradedChunkToSRS(${ci})" class="btn-press px-2.5 py-1.5 rounded-lg font-en text-[11.5px]" style="background:var(--accent-soft);color:var(--accent-hover);">+ ${C().escapeHtml(ch.chunk)}（${C().escapeHtml(ch.zh || '')}）</button>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        ` : ''}

        ${calibrationResult ? `
          <div class="p-3.5 rounded-xl space-y-1.5 border" style="background:var(--elevated);border-color:${calibrationResult.passedAll ? 'var(--ok)' : 'var(--warning)'};">
            <div class="font-bold">🎯 校準測試結果：${calibrationResult.passedAll ? '全數通過 (≤ 0.5)' : '需微調'}</div>
            ${calibrationResult.rows.map(r => `<div class="font-mono text-[11px]">${r.id}: 基準 ${r.expected} vs 估計 ${r.predicted}（偏差 ${r.deviation}）${r.pass ? '✓' : '✗'}</div>`).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  return {
    OFFICIAL_RUBRIC_SPEC,
    RUBRIC_CORE,
    TASK_DIM_SPECS,
    resolveTaskType,
    matchQuoteInEssay,
    verifyAntiHallucination,
    getMovingAverage8,
    loadPrompts,
    selectTier,
    selectPrompt,
    setBoundGrammar,
    setDraft,
    toggleTimer,
    submitEssay,
    addUpgradedChunkToSRS,
    runCalibration,
    open,
    close,
    render
  };
})();
