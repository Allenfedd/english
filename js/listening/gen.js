/* ============================================================================
   DTListening Sub-module: gen — Pack Normalization & AI Listening Generation
   ============================================================================ */
window.__DTListeningModules = window.__DTListeningModules || {};
window.__DTListeningModules.gen = (ctx) => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;

  let isGenerating = false;
  let genError = null;
  let genAbortCtrl = null;
  let genTimerInt = null;
  let genElapsedSec = 0;

  function getGenState() {
    return { isGenerating, genError, genElapsedSec };
  }

  function normalizeListeningPack(data) {
    if (!data || typeof data !== 'object') return data;
    if (!data.track) {
      if (data.examType === 'toeic_sets' || (Array.isArray(data.toeic_questions) && data.toeic_questions.length && !data.ielts_notes?.bullets?.length)) {
        data.track = 'TOEIC';
      } else if (data.examType === 'ielts_long' || data.examType === 'ielts_monologue' || data.ielts_notes?.bullets?.length) {
        data.track = 'IELTS';
      } else {
        data.track = 'CASUAL';
      }
    }
    if (Array.isArray(data.segments)) {
      data.segments = data.segments.map(seg => {
        if (!seg || typeof seg !== 'object') return seg;
        const out = { ...seg };
        if (!out.text && typeof out.en === 'string') out.text = out.en;
        if (!out.cloze_template && Array.isArray(out.cloze_words) && out.cloze_words.length && C().buildClozeFromWords) {
          out.cloze_template = C().buildClozeFromWords(out.text, out.cloze_words);
        }
        if (out.part5_quiz && Array.isArray(out.part5_quiz.options) && C().resolveQuestionAnswerIndex) {
          const aIdx = C().resolveQuestionAnswerIndex(out.part5_quiz);
          if (aIdx >= 0 && out.part5_quiz.options[aIdx]) {
            out.part5_quiz.answerIndex = aIdx;
            out.part5_quiz.answer = out.part5_quiz.options[aIdx];
          }
        }
        return out;
      });
    }
    if ((!Array.isArray(data.toeic_questions) || !data.toeic_questions.length) && Array.isArray(data.questions) && data.questions.length) {
      data.toeic_questions = data.questions.map((q, idx) => ({
        q_id: q?.q_id || q?.id || `Q${idx + 1}`,
        question: q?.question || q?.prompt || '',
        options: Array.isArray(q?.options) ? q.options : [],
        answerIndex: typeof q?.answerIndex === 'number' ? q.answerIndex : 0,
        answer: q?.answer,
        answer_seg_id: q?.answer_seg_id || 's1'
      }));
    }
    if (Array.isArray(data.toeic_questions) && C().resolveQuestionAnswerIndex) {
      data.toeic_questions = data.toeic_questions.map(q => {
        if (!q || typeof q !== 'object') return q;
        const aIdx = C().resolveQuestionAnswerIndex(q);
        if (aIdx >= 0 && Array.isArray(q.options) && q.options[aIdx]) {
          return { ...q, answerIndex: aIdx, answer: q.options[aIdx] };
        }
        return q;
      });
    }
    if (Array.isArray(data.xray_highlights)) {
      data.xray_highlights = data.xray_highlights.map(xh => {
        if (!xh || typeof xh !== 'object') return xh;
        return { ...xh, note_zh: String(xh.note_zh || '').trim() };
      });
    }
    const hList = C().normalizeHighlights ? C().normalizeHighlights(data) : [];
    if (hList.length && (!Array.isArray(data.curated_picks) || !data.curated_picks.length)) {
      const curated = hList.filter(h => h.roles.includes('curated'));
      if (curated.length) {
        data.curated_picks = curated.map(h => ({
          target_vault: h.grammar_node_id ? 'grammar' : (h.expr.includes(' ') ? 'idiom' : 'word'),
          expr: h.expr, zh: h.zh, casual_alt: h.casual_alt, reason_badge: h.reason_badge || '🔗 黃金搭配詞',
          tag: h.tag, grammar_node_id: h.grammar_node_id, example_en: h.example_en, why_used_zh: h.why_used_zh || h.zh,
          is_regional_slang: h.is_regional_slang, region_badge: h.region_badge,
          roles: h.roles, is_blocker: Array.isArray(h.roles) && h.roles.includes('blocker')
        }));
      }
    }
    return data;
  }

  function cancelGeneration() {
    if (genAbortCtrl) { genAbortCtrl.abort(); genAbortCtrl = null; }
    if (genTimerInt) { clearInterval(genTimerInt); genTimerInt = null; }
    isGenerating = false;
    genElapsedSec = 0;
    C().dismissActiveGen?.();
    ctx.render();
  }

  async function generateExamListening(extSignalOrOpts = null) {
    const isFromMission = Boolean(extSignalOrOpts && typeof extSignalOrOpts === 'object' && extSignalOrOpts.fromMission);
    const extSignal = (extSignalOrOpts && typeof extSignalOrOpts.aborted === 'boolean') ? extSignalOrOpts : (extSignalOrOpts?.signal || null);
    if (!isFromMission) C().clearActiveGrammarMission?.();

    const { examTrack, examLevel, casualLength, topicPref, customKeyword } = ctx.getSetupOpts();
    if (!C().getApiKey()) {
      genError = new Error('NO_API_KEY');
      ctx.render();
      return { ok: false, error: genError };
    }
    if (isGenerating) return { ok: false, busy: true };
    if (C().canStartGen && !C().canStartGen()) return { ok: false, busy: true };

    genError = null;
    isGenerating = true;
    genElapsedSec = 0;
    const genId = C().startActiveGen?.({
      module: 'listening',
      label: `${examLevel} 精聽`,
      retryFn: () => generateExamListening()
    }) || null;
    genAbortCtrl = new AbortController();
    const onExtAbort = () => cancelGeneration();
    if (extSignal) {
      if (extSignal.aborted) { cancelGeneration(); return { ok: false, aborted: true }; }
      extSignal.addEventListener('abort', onExtAbort, { once: true });
    }
    genTimerInt = setInterval(() => {
      genElapsedSec++;
      const msgEl = document.getElementById('listen-gen-wait-text');
      if (msgEl) msgEl.textContent = C().getWaitingStageText(genElapsedSec, 'listening');
      const secEl = document.getElementById('listen-gen-elapsed');
      if (secEl) secEl.textContent = `${genElapsedSec}s`;
    }, 1000);
    ctx.render();

    try {
      const casualSpec = casualLength === 'short'
        ? '2-3 short lively segments (~35-45 words each, ~30s total) with 3 dictation blanks'
        : casualLength === 'long'
          ? '5-6 engaging podcast segments (~60-75 words each, ~2 min total) with 5 dictation blanks'
          : '4 natural podcast/cafe segments (~45-55 words each, ~60s total) with 4 dictation blanks';

      const useNews = topicPref === 'news';
      const effTopic = String(customKeyword || C().getDiversityOptions?.('listening')?.customTopic || '').trim();
      const isA2Plus = examLevel === 'A2+';
      const formatRule = isA2Plus
        ? 'Format: A2+ warm-up clear dialogue (exactly 3 short segments, ~25-35 words each). Keep sentences short and clear with NO obscure slang. Use a single standard accent (en-US or en-GB) for both speakers. Output 2 clear multiple-choice questions inside "toeic_questions" (4 options each, 0-based "answerIndex") and set "ielts_notes" to {"topic_heading":"","bullets":[]}.'
        : (examTrack === 'TOEIC'
          ? 'Format: TOEIC Part 3 dialogue (3-4 segments, ~55-75 words each) with 3 challenging MC questions testing paraphrase & trap reversal.'
          : examTrack === 'IELTS'
            ? 'Format: IELTS Section 3 academic discussion (4-5 segments, ~65-85 words each) with bullet-note completion (4 blanks, 1-word answers, with IELTS distractor/self-correction traps).'
            : `Format: Authentic native speaker ${effTopic || useNews ? 'real-world conversation or podcast strictly fitting the topic' : 'Casual Podcast / Daily Cafe Chat'} (${casualSpec}). 100% natural spoken English with contractions and phrasal verbs. Put key spoken chunks into ielts_notes.bullets blanks and linking/idiom tips in xray_highlights.`);

      const personalBlock = C().buildPersonalizationBlock('listening', topicPref, effTopic, useNews);
      const div = C().buildDiversityDirective
        ? C().buildDiversityDirective('listening', {
            useNews, level: examLevel, customTopic: effTopic,
            suppressRegionalSlang: isA2Plus,
            examSafeOnly: examTrack === 'TOEIC' || examTrack === 'IELTS' || isA2Plus || examLevel === 'B1',
            domainHint: examTrack === 'TOEIC' ? 'workplace' : (examTrack === 'IELTS' ? 'culture' : '')
          })
        : { promptBlock: '', pickedSeed: { locales: ['en-GB', 'en-AU'] } };
      const grammarNodesRef = (C().GRAMMAR_MASTER_NODES || []).map(n => `${n.id}:${n.title}`).join(' | ');

      const prompt = `Generate a realistic ${examTrack} listening practice pack (${examLevel} level).
${C().getAccentPromptInstruction()}
${personalBlock}
${formatRule}
${div.promptBlock}
CRITICAL: Keep both speakers' ages, roles, and relationship 100% consistent throughout all segments.
SCENE CARD RULE: Fill "_scene_card" FIRST, then write "segments" naturally following that relationship, friction_or_goal, and vibe.
CRITICAL: Every "exact_quote" in xray_highlights MUST appear VERBATIM inside its seg_id text!
CRITICAL: In each segment, "cloze_words" MUST contain 2-3 exact 1-to-3-word substrings copied VERBATIM from that segment's "text". Do NOT output "cloze_template" or "meta_tags".
CRITICAL: For "toeic_questions" and "part5_quiz", output "answerIndex" (0-based integer).
Valid grammar node IDs: ${grammarNodesRef}
Return ONLY pure JSON:
{
  "_scene_card": {"relationship":"","friction_or_goal":"","vibe":""},
  "title": "",
  "track": "${examTrack}",
  "level": "${examLevel}",
  "register_tone": "",
  "grammar_ids": ["<valid_node_id>"],
  "speakers": {"A":{"name":"","accent":"","accent_label":""},"B":{"name":"","accent":"","accent_label":""}},
  "segments": [{"seg_id":"s1","speaker":"A","text":"","zh":"","cloze_words":[""],"pronunciation_breakdown":"","portable_pattern":{"grammar_tag":"","grammar_node_id":"","formula":"","why_used_zh":"","anti_literal_tip_zh":"","portable_examples":[{"scene":"職場","en":"","zh":""},{"scene":"日常","en":"","zh":""}]},"part5_quiz":{"question":"","options":["A","B","C","D"],"answerIndex":0,"tip":""}}],
  "highlights": [{"expr":"","lemma":"","pos":"","zh":"","collocation":"","casual_alt":"","reason_badge":"","grammar_node_id":"","why_used_zh":"","roles":["glossary","curated"]}],
  "toeic_questions": [{"q_id":"Q1","question":"","options":["A","B","C","D"],"answerIndex":0,"answer_seg_id":"s2"}],
  "ielts_notes": {"topic_heading":"","bullets":[{"b_id":"B1","prefix":"","blank_answer":"","accepted_variants":[""],"suffix":"","answer_seg_id":"s2"}]},
  "xray_highlights": [{"seg_id":"s2","type":"signpost|trap|paraphrase","exact_quote":"","note_zh":""}],
  "real_life_uses": [{"phrase":"","meaning_zh":"","tone_tag":"","plain_alt":"","prompt_en":"","prompt_zh":"","reply_en":"","reply_zh":""}],
  "connected_speech": [{"phrase":"","sound_hint":"","tip_zh":""}],
  "turning_points": [{"signal":"","explanation_zh":""}]
}
Note: "real_life_uses" MUST contain 2-3 high-utility expressions from the dialogue.`;

      let listenSearchPrompt = '';
      if (useNews) {
        const recent7 = (C().getRecentHistory?.('listening') || []).slice(0, 7).map(x => x.title).filter(Boolean);
        const dedupLine = recent7.length ? `\nDEDUP: Avoid repeating similar topics from: ${recent7.join(' | ')}.` : '';
        const topicLine = effTopic
          ? `HIGHEST PRIORITY USER TOPIC: "${effTopic}". Search recent real-world news (last 7-14 days) specifically about this topic.`
          : `Search recent real-world English news (last 7-14 days) on tech, workplace trends, lifestyle, or culture suitable for a ${examTrack} (${examLevel}) conversation.`;
        listenSearchPrompt = `${topicLine}${dedupLine}\nSummarize 5-7 concise, verified facts (date, outlet, key event, concrete numbers) as plain text bullet points. Do NOT return JSON.`;
      }

      const res = await C().callGeminiJSON(prompt, {
        thinkingLevel: 'medium',
        maxOutputTokens: examTrack === 'IELTS' ? 16384 : 12288,
        useGoogleSearch: useNews,
        searchPromptOverride: listenSearchPrompt || undefined,
        signal: genAbortCtrl.signal
      });
      if (!res || !Array.isArray(res.segments) || !res.segments.length) throw new Error('音訊段落格式異常，請重試');
      const normLoc = (l) => (V().normalizeLocale ? V().normalizeLocale(l) : (l || 'en-US'));
      if (res.speakers?.A) res.speakers.A.accent = normLoc(res.speakers.A.accent || div.pickedSeed?.locales?.[0]);
      if (res.speakers?.B) res.speakers.B.accent = normLoc(res.speakers.B.accent || div.pickedSeed?.locales?.[1]);
      res._scene_brief = div.pickedSeed?.briefZh || '';
      res.meta_tags = {
        accent_pair: div.pickedSeed?.accentPair?.id || 'gb_au',
        voice_locales: [res.speakers?.A?.accent || 'en-GB', res.speakers?.B?.accent || 'en-AU'],
        persona_dynamic: div.pickedSeed?.persona || '',
        topic: res.title || '',
        topic_angle: div.pickedSeed?.topic || '',
        setting_city: div.pickedSeed?.settingCity || '',
        conflict_type: div.pickedSeed?.conflict || '',
        vibe: div.pickedSeed?.vibe || '',
        characters: [res.speakers?.A?.name, res.speakers?.B?.name].filter(Boolean),
        regional_idioms: div.pickedSeed?.regionalCandidates || []
      };
      if (!Array.isArray(res.grammar_ids)) res.grammar_ids = [];
      normalizeListeningPack(res);
      C().recordGenHistory?.('listening', { ...res.meta_tags, grammar_ids: res.grammar_ids });
      if (res._groundingSources) { res.sources = res._groundingSources; delete res._groundingSources; }

      genError = null;
      isGenerating = false;
      if (genTimerInt) { clearInterval(genTimerInt); genTimerInt = null; }
      genAbortCtrl = null;
      if (extSignal) extSignal.removeEventListener('abort', onExtAbort);
      const stillOnLanding = C().getState().activeTab === 'listening' && (!ctx.getPack() || ctx.getStage() === 0);
      if (stillOnLanding) {
        ctx.loadPack(res);
        C().dismissActiveGen?.();
      } else {
        const savedId = C().pushRecentHistory('listening', res);
        C().completeActiveGen?.(genId, savedId);
        ctx.render();
      }
      return { ok: true };
    } catch (e) {
      if (genTimerInt) { clearInterval(genTimerInt); genTimerInt = null; }
      const wasAborted = e?.aborted || genAbortCtrl?.signal?.aborted || extSignal?.aborted;
      genAbortCtrl = null;
      if (extSignal) extSignal.removeEventListener('abort', onExtAbort);
      isGenerating = false;
      genElapsedSec = 0;
      genError = wasAborted ? null : e;
      if (wasAborted) {
        C().dismissActiveGen?.();
        C().showToast('已取消 AI 出題');
      } else {
        C().failActiveGen?.(genId, C().mapApiError?.(e)?.title || e.message);
      }
      ctx.render();
      return { ok: false, aborted: Boolean(wasAborted), error: genError };
    }
  }

  function isNoteAnswerCorrect(bullet, userVal) {
    const u = C().normalizeKey(userVal);
    if (!u) return false;
    const allAccepted = new Set([C().normalizeKey(bullet.blank_answer), ...(bullet.accepted_variants || []).map(v => C().normalizeKey(v))]);
    return allAccepted.has(u) || allAccepted.has(u + 's') || (u.endsWith('s') && allAccepted.has(u.slice(0, -1)));
  }

  function gradeLongBlankAnswer(userAns, q) {
    const norm = (s) => String(s || '').toLowerCase().replace(/['’`]/g, "'").replace(/[^a-z0-9\s'-]/g, ' ').replace(/\s+/g, ' ').trim();
    const u = norm(userAns);
    if (!u) return false;
    return [q?.answerText, ...(Array.isArray(q?.acceptedVariants) ? q.acceptedVariants : [])].map(norm).filter(Boolean).includes(u);
  }

  function parseSmartCloze(seg) {
    let tpl = String(seg?.cloze_template || '').trim();
    if (!tpl || !/\{\{[^}]+\}\}/.test(tpl)) {
      tpl = String(seg?.text || '');
      const fallbackPatterns = [
        /\b(going to|want to|kind of|sort of|should have|would have|could have|might have)\b/i,
        /\b(a|the|to|of|have|for|with|in|on)\b/i, /\b(a|the|to|of|have|for|with|in|on)\b/i
      ];
      let count = 0;
      for (const re of fallbackPatterns) {
        if (count >= 3) break;
        const m = tpl.match(re);
        if (m && !tpl.includes(`{{${m[0]}}}`)) { tpl = tpl.replace(re, `{{${m[0]}}}`); count++; }
      }
      if (count === 0) {
        const wm = tpl.match(/\b([a-zA-Z]{3,})\b/);
        if (wm) tpl = tpl.replace(/\b([a-zA-Z]{3,})\b/, `{{$1}}`);
      }
    }
    const parts = [], blanks = [], re = /\{\{([^}]+)\}\}/g;
    let last = 0, m;
    while ((m = re.exec(tpl)) !== null) {
      if (m.index > last) parts.push({ type: 'text', text: tpl.slice(last, m.index) });
      const expected = m[1].trim();
      parts.push({ type: 'blank', idx: blanks.length, expected });
      blanks.push(expected);
      last = m.index + m[0].length;
    }
    if (last < tpl.length) parts.push({ type: 'text', text: tpl.slice(last) });
    return { parts, blanks };
  }

  function checkSmartCloze(segId) {
    const pack = ctx.getPack();
    const st = ctx.state;
    const seg = (pack?.segments || []).find(s => s.seg_id === segId);
    if (!seg) return;
    const parsed = parseSmartCloze(seg);
    const inputs = st.clozeInputs[segId] || [];
    const norm = (s) => String(s || '').toLowerCase().replace(/['’]ve\b/g, ' have').replace(/gonna\b/g, 'going to').replace(/wanna\b/g, 'want to').replace(/kinda\b/g, 'kind of').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    let hit = 0;
    const blanks = parsed.blanks.map((expected, i) => {
      const user = String(inputs[i] || '').trim();
      const ok = norm(user) !== '' && norm(user) === norm(expected);
      if (ok) hit++;
      return { expected, user, ok };
    });
    st.clozeResults[segId] = { checked: true, hit, total: blanks.length, blanks };
    C().recordDictationDiff?.(Math.max(0, blanks.length - hit), blanks.length);
    ctx.render();
  }

  function checkDictation() {
    const st = ctx.state;
    const segs = ctx.getPack()?.segments || [];
    const seg = segs[Math.min(st.dictationSegIdx, Math.max(0, segs.length - 1))];
    if (!seg) return;
    const FUNC = new Set(['a','an','the','to','of','in','on','at','for','with','by','is','are','was','were','have','has','had','will','would','can','could','that','which','if','but','and','or']);
    const norm = w => String(w || '').toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '');
    const userBag = String(st.dictationInput || '').split(/\s+/).map(norm).filter(Boolean);
    let totalFunc = 0, missedFunc = 0;
    const html = String(seg.text || '').split(/\s+/).filter(Boolean).map(raw => {
      const w = norm(raw);
      if (FUNC.has(w)) totalFunc++;
      const pos = userBag.indexOf(w);
      if (pos !== -1) { userBag.splice(pos, 1); return `<span style="color:var(--success);">${C().escapeHtml(raw)}</span>`; }
      if (FUNC.has(w)) missedFunc++;
      return `<span class="px-1 rounded font-semibold underline" style="background:var(--error-bg);color:var(--error);">${C().escapeHtml(raw)}</span>`;
    }).join(' ');
    st.dictationResult = { missedFunc, totalFunc, html };
    C().recordDictationDiff?.(missedFunc, totalFunc);
    ctx.render();
  }

  function saveSegmentToSRS(segId, silent = false) {
    const pack = ctx.getPack();
    if (!pack) return false;
    const seg = (pack.segments || []).find(s => s.seg_id === segId);
    if (!seg) return false;
    const s = C().getState();
    const norm = C().normalizeKey(seg.text);
    const existingIdx = (s.words || []).findIndex(w => w.type === 'sentence_fix' && w.normKey === norm);
    if (!silent && existingIdx >= 0) {
      s.words.splice(existingIdx, 1); C().saveState(); C().renderGlobalMetrics?.();
      C().showToast('已取消收藏此句'); ctx.render(); return false;
    }
    const spk = (pack.speakers || {})[seg.speaker] || { accent: 'en-US' };
    const cast = spk.casting || {};
    const pace = ctx.getPaceSpec();
    const hls = (pack.xray_highlights || []).filter(h => h.seg_id === segId);
    const tipParts = [];
    if (hls.length) tipParts.push(hls.map(h => h.note_zh).filter(Boolean).join(' ｜ '));
    if (String(seg.pronunciation_breakdown || '').trim()) tipParts.push(`聽感：${String(seg.pronunciation_breakdown).trim()}`);
    const isTeacher = hls.some(h => h.type === 'paraphrase' || h.type === 'trap');
    C().addSentenceFix({
      subtype: isTeacher ? 'teacher' : 'listening', natural: seg.text,
      tip: tipParts.length ? tipParts.join(' ／ ') : `來自精聽《${pack.title}》`,
      track: pack.track === 'TOEIC' ? 'TOEIC' : 'IELTS', level: pack.level || 'B2', register: '精聽',
      voiceMeta: { voiceName: cast.voiceName || 'Kore', accent: cast.accent || spk.accent || 'en-US', stylePrompt: cast.styleBase ? `${cast.styleBase}, ${pace.styleHint}` : pace.styleHint }
    });
    if (!silent) { C().showToast('🎧 已收入複習池（含原口音設定，可在詞庫盲聽）'); ctx.render(); }
    return true;
  }

  function speakRealLifePair(idx) {
    const u = ctx.getPack()?.real_life_uses?.[idx];
    if (!u) return;
    V().playQueue([
      { text: u.prompt_en, useGeminiTTS: false, speakerIndex: 0, accent: 'en-US', rate: 0.96, pauseAfterMs: 450 },
      { text: u.reply_en, useGeminiTTS: false, speakerIndex: 1, accent: 'en-GB', rate: 0.96 }
    ]);
  }

  function saveRealLifeToSRS(idx) {
    const pack = ctx.getPack();
    const u = pack?.real_life_uses?.[idx];
    if (!u) return;
    const raw = {
      word: u.phrase, pos: 'phrase', level: pack?.level || 'B2', track: pack?.track === 'TOEIC' ? 'TOEIC' : 'IELTS',
      register: '生活接話', zhDef: u.meaning_zh || '實用生活表達', enDef: u.prompt_en || '', collocation: u.phrase,
      context_sentence: u.prompt_en || u.reply_en || '', exampleEn: u.reply_en || '', exampleZh: u.reply_zh || ''
    };
    const payload = C().normalizeVocabPayload ? C().normalizeVocabPayload(raw, 'listening') : raw;
    const res = C().addWordsWithDedup([payload], C().getState().dayNumber, { source: 'listening' });
    C().showToast(res.merged?.length ? `✨ 已將「${u.phrase}」併入實戰收藏（保留原進度）` : `已將「${u.phrase}」與生活例句收入實戰收藏`);
  }

  function saveAllTeacherPicks() {
    const pack = ctx.getPack();
    if (!pack) return;
    const teacherSegIds = new Set((pack.xray_highlights || []).filter(h => h.type === 'paraphrase' || h.type === 'trap').map(h => h.seg_id));
    let cnt = 0;
    (pack.segments || []).forEach(seg => { if (teacherSegIds.has(seg.seg_id) && saveSegmentToSRS(seg.seg_id, true)) cnt++; });
    C().showToast(`✨ 已一鍵收藏 ${cnt} 句重點到複習池！`);
    ctx.render();
  }

  function saveSegVocabToIdiomVault(segId, vIdx) {
    const pack = ctx.getPack();
    const seg = (pack?.segments || []).find(s => s.seg_id === segId);
    const v = seg?.segment_vocab?.[vIdx];
    if (!v || !C().addIdiomVaultItem) return;
    const res = C().addIdiomVaultItem({ ...v, portable_examples: seg.portable_pattern?.portable_examples || [], source: `精聽 · ${pack?.title || ''}` });
    C().showToast(res.added ? `✨ 已將「${v.word}」收藏至口語語塊庫！` : '此語塊已在口語語塊庫中');
    ctx.render();
  }

  function savePatternToGrammarVault(segId) {
    const pack = ctx.getPack();
    const seg = (pack?.segments || []).find(s => s.seg_id === segId);
    const pat = seg?.portable_pattern;
    if (!pat || !C().addGrammarVaultItem) return;
    const res = C().addGrammarVaultItem({
      tag: pat.grammar_tag, formula: pat.formula || '', original_sentence: seg.text || '',
      why_used_zh: pat.why_used_zh || '', anti_literal_tip_zh: pat.anti_literal_tip_zh || '',
      portable_examples: pat.portable_examples || [], source: `精聽 · ${pack?.title || ''}`
    });
    C().showToast(res.added ? '🧩 已收藏至「文法句型」庫！' : '此句型已在文法句型庫中');
    ctx.render();
  }

  return {
    getGenState,
    normalizeListeningPack,
    cancelGeneration,
    generateExamListening,
    isNoteAnswerCorrect,
    gradeLongBlankAnswer,
    parseSmartCloze,
    checkSmartCloze,
    checkDictation,
    saveSegmentToSRS,
    speakRealLifePair,
    saveRealLifeToSRS,
    saveAllTeacherPicks,
    saveSegVocabToIdiomVault,
    savePatternToGrammarVault
  };
};
