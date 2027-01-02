/* ============================================================================
   Dual-Track English OS v6 — Module 3: Exam Long Listening Endurance Mode (精聽)
   Features:
   - Supports TOEIC Part 3-4 (3 MC Qs) & IELTS Sec 3-4 (4-5 Bullet Note Blanks)
   - Stage 1: Forced Pre-Read Countdown (15s TOEIC / 25s IELTS + Skip) with clickable stem highlights
   - Stage 2: One-Take Segmented Playback (NO pause/replay, "第 X / Y 段" progress, ❓ Blind Accent,
              Early Submit, + 10s post-audio buffer countdown before auto-submit)
   - Stage 3: Signpost & Trap X-Ray Review (reveals real accents, per-segment 🔊 replay,
              3-color toggleable highlights: 🚧 Signpost / ⚠️ Trap / 🔄 Paraphrase + fallback cards)
   ============================================================================ */
window.DTListening = (() => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;
  const D = () => window.DTData;

  let setupMode = null; // 'quick' | 'ai' (auto-defaults based on API key on first render)
  let examTrack = 'TOEIC'; // 'TOEIC' | 'IELTS' | 'CASUAL'
  let examLevel = 'A2+';
  let casualLength = 'medium'; // 'short' (~30s) | 'medium' (~60s) | 'long' (~2m)
  let topicPref = 'auto'; // 'auto' | 'news' | 'tech_biz' | 'psych_life' | 'society_trend' | 'travel_culture'
  let customKeyword = '';
  let practicePauseMode = false; // false = exam one-take (allows 1 emergency pause on IELTS), true = practice mode (free pause)
  let pack = null; // current listening test JSON
  let stage = 0; // 0=setup, 1=pre-read countdown, 2=one-take playback, 3=X-ray review

  // Stage 1 state
  let preCountdown = 15;
  let preTotalSec = 15;
  let preTimerInt = null;
  let highlightedStems = {}; // { "q1_3": true }

  // Stage 2 state
  let currentSegIdx = 0;
  let totalSegs = 0;
  let userAnswers = {}; // q_id or b_id -> value
  let postBufferSec = 0;
  let postBufferInt = null;
  let isPaused = false;
  let pauseUsedCount = 0;

  // Stage 3 X-ray toggles & audio sync
  let showSignpost = true;
  let showTrap = true;
  let showParaphrase = true;
  let playingSegId = null;
  let part5MicroQuizState = {}; // segId -> { picked, correct }

  // P0/P1: Recall-first & diagnostic ladder + dictation + Stage 1 predictions
  let stage1Predictions = {}; // tag -> boolean
  let revealedSegs = new Set();
  let zhRevealedSegs = new Set();
  let segLastRate = {}; // seg_id -> number (e.g. 1.0, 0.8)
  let segDiagDone = {}; // seg_id -> 'understood' | 'revealed'
  let realLifeRevealed = new Set();
  let dictationSegIdx = 0;
  let dictationInput = '';
  let dictationResult = null; // { targetTokens, missedFunc, totalFunc, accuracyPct, html }
  let clozeInputs = {}; // { [seg_id]: string[] }
  let clozeResults = {}; // { [seg_id]: { checked, blanks: [{ expected, user, ok }] } }
  let expandedInsights = new Set(); // seg_ids with 3-dimension accordion expanded
  let selectedSegVocab = {}; // { [seg_id]: number } active vocab pill index
  let openSegMenuId = null; // overflow menu per segment
  let stage3SubTab = 'segments'; // 'segments' | 'dictation' | 'reallife'

  // On-demand Gemini TTS track upgrade state (0-quota system voice by default)
  let useGeminiAudio = false;
  let isGeminiCached = false;
  let isUpgradingAudio = false;
  let ttsError = null;
  let ttsAbortCtrl = null;
  let ttsTimerInt = null;
  let ttsElapsedSec = 0;

  // AI content generation state
  let isGenerating = false;
  let genError = null;
  let genAbortCtrl = null;
  let genTimerInt = null;
  let genElapsedSec = 0;

  function buildDialogueSpec(targetPack) {
    const p = targetPack || pack;
    if (!p) return null;
    const speakers = p.speakers || {};
    const speakerKeys = Object.keys(speakers);
    if (speakerKeys.length !== 2 || (p.segments || []).length < 2) return null;
    const pace = getPaceSpec();
    const msSpeakers = speakerKeys.map((k, idx) => {
      const spk = speakers[k] || {};
      const cast = spk.casting || {};
      return {
        alias: k,
        voiceName: cast.voiceName || (idx % 2 === 0 ? 'Kore' : 'Puck'),
        accent: cast.accent || spk.accent || 'en-US',
        style: cast.styleBase ? `${cast.styleBase}, ${pace.styleHint}` : pace.styleHint
      };
    });
    const msTurns = p.segments.map(seg => ({
      speaker: seg.speaker,
      text: seg.text
    }));
    return {
      module: 'listening',
      speakers: msSpeakers,
      turns: msTurns,
      playbackRate: pace.rate
    };
  }

  function getPaceSpec() {
    const pace = C().getState().listeningPace || 'normal';
    const curLvl = pack?.level || examLevel;
    if (pace === 'slow' || (curLvl === 'A2+' && pace === 'normal')) {
      return { id: 'slow', label: '清晰偏慢', rate: 0.88, styleHint: 'overall slow and clear speed' };
    }
    if (pace === 'fast') return { id: 'fast', label: '實戰微快', rate: 1.09, styleHint: 'overall fast native speed' };
    return { id: 'normal', label: '自然常速', rate: 0.98, styleHint: 'overall natural speed' };
  }

  function assignSmartCasting(data, forceReroll = false) {
    const strategy = 'ai_random';
    const track = ['TOEIC', 'IELTS', 'CASUAL'].includes(data.track) ? data.track : 'TOEIC';
    const speakers = data.speakers || {};
    const keys = Object.keys(speakers);
    const usedNationalities = new Set();
    const usedRoles = new Set();
    const usedVoices = new Set();

    keys.forEach((k, idx) => {
      const spk = speakers[k];
      if (spk.casting && !forceReroll) {
        spk.casting = V().sanitizePersona(spk.casting, track);
        if (spk.casting.nationalityId) usedNationalities.add(spk.casting.nationalityId);
        if (spk.casting.role) usedRoles.add(spk.casting.role);
        if (spk.casting.voiceName) usedVoices.add(spk.casting.voiceName);
        return;
      }

      const personaParts = String(data._scene_card?.relationship || data.meta_tags?.persona_dynamic || '').split(/\s+vs\.?\s+/i);
      const speakerHint = spk.role || spk.age || personaParts[idx] || '';

      spk.casting = V().rollSequentialPersona({
        strategy,
        track,
        preferredAccent: spk.accent,
        speakerName: spk.name,
        speakerIndex: idx,
        age: spk.age,
        personaHint: speakerHint,
        forceReroll,
        usedNationalities,
        usedRoles,
        usedVoices
      });
    });
  }

  function clearAllTimers() {
    _examLong.stopPlayback();
    if (preTimerInt) { clearInterval(preTimerInt); preTimerInt = null; }
    if (postBufferInt) { clearInterval(postBufferInt); postBufferInt = null; }
    isPaused = false;
    playingSegId = null;
    V().stopAll();
  }


  function isMcQuestionPack(p) {
    if (!p || typeof p !== 'object') return false;
    if (p.track === 'TOEIC') return true;
    const hasMc = Array.isArray(p.toeic_questions) && p.toeic_questions.length > 0;
    const hasBullets = Array.isArray(p.ielts_notes?.bullets) && p.ielts_notes.bullets.length > 0;
    if (p.level === 'A2+' && hasMc) return true;
    return hasMc && !hasBullets;
  }

  function normalizeListeningPack(data) {
    if (!data || typeof data !== 'object') return data;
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
        return { ...xh, note_zh: String(xh.note_zh || xh.tip_zh || '').trim() };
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

  function loadPack(data, skipHistory = false, existingRecId = null) {
    V().unlockAudio?.();
    clearAllTimers();
    _examLong.stopPlayback();
    if (data && !data._examLong && Array.isArray(data.sets) && (data.examType === 'toeic_sets' || data.examType === 'ielts_long' || data.examType === 'ielts_monologue')) {
      data._examLong = true;
    }
    if (data?._examLong) {
      _examLong.assignExamLongVoices(data);
      const _pushedRecId = !skipHistory ? C().pushRecentHistory('listening', data) : existingRecId;
      pack = data;
      stage = 1;
      userAnswers = {};
      _examLong.initForPack(_pushedRecId);
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    normalizeListeningPack(data);
    assignSmartCasting(data);
    if (!skipHistory) _examLong.setExamLongRecId(C().pushRecentHistory('listening', data));
    if (Array.isArray(data?.segments)) {
      const segVocabs = data.segments.flatMap(s => Array.isArray(s.segment_vocab) ? s.segment_vocab : []);
      if (segVocabs.length) C().cacheVocabGlossary?.(segVocabs);
    }
    pack = data;
    stage = 1;
    highlightedStems = {};
    userAnswers = {};
    clozeInputs = {};
    clozeResults = {};
    expandedInsights = new Set();
    selectedSegVocab = {};
    currentSegIdx = 0;
    totalSegs = (data.segments || []).length;
    postBufferSec = 0;
    isPaused = false;
    pauseUsedCount = 0;
    useGeminiAudio = false;
    isGeminiCached = false;
    isUpgradingAudio = false;

    const spec = buildDialogueSpec(data);
    if (spec && V().hasCachedMultiSpeaker) {
      V().hasCachedMultiSpeaker(spec).then((hit) => {
        if (hit && pack === data) {
          isGeminiCached = true;
          useGeminiAudio = true;
          C().markRecentAudioCached?.('listening', data.title);
          if (stage === 1 || stage === 2 || stage === 3) render();
        }
      });
    }

    preTotalSec = data.track === 'IELTS' ? 25 : (data.track === 'CASUAL' ? 12 : 15);
    preCountdown = preTotalSec;
    render();
    preTimerInt = setInterval(() => {
      preCountdown--;
      const el = document.getElementById('pre-read-sec');
      const bar = document.getElementById('pre-read-bar');
      if (el) el.textContent = preCountdown;
      if (bar) bar.style.width = Math.max(0, Math.round((preCountdown / Math.max(1, preTotalSec)) * 100)) + '%';
      if (preCountdown <= 0) {
        clearInterval(preTimerInt);
        preTimerInt = null;
        startStage2Playback();
      }
    }, 1000);
  }

  function scrollToHistory() {
    const el = document.getElementById('listen-history-section');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function cancelGeneration() {
    if (genAbortCtrl) {
      genAbortCtrl.abort();
      genAbortCtrl = null;
    }
    if (genTimerInt) {
      clearInterval(genTimerInt);
      genTimerInt = null;
    }
    isGenerating = false;
    genElapsedSec = 0;
    C().dismissActiveGen?.();
    render();
  }

  async function generateExamListening(extSignalOrOpts = null) {
    const isFromMission = Boolean(extSignalOrOpts && typeof extSignalOrOpts === 'object' && extSignalOrOpts.fromMission);
    const extSignal = (extSignalOrOpts && typeof extSignalOrOpts.aborted === 'boolean') ? extSignalOrOpts : (extSignalOrOpts?.signal || null);
    if (!isFromMission) {
      C().clearActiveGrammarMission?.();
    }
    if (!C().getApiKey()) {
      genError = new Error('NO_API_KEY');
      render();
      return { ok: false, error: genError };
    }
    if (isGenerating) return { ok: false, busy: true };
    if (C().canStartGen && !C().canStartGen()) return { ok: false, busy: true };
    genError = null;
    isGenerating = true;
    genElapsedSec = 0;
    const genId = C().startActiveGen ? C().startActiveGen({
      module: 'listening',
      label: `${examLevel} 精聽`,
      retryFn: () => generateExamListening()
    }) : null;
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
    render();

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
        ? 'Format: A2+ warm-up clear dialogue (exactly 3 short segments, ~25-35 words each). Keep sentences short and clear with NO obscure slang, but still sound like real adults (allow brief hesitations or gentle self-corrections, not robotic Q&A). Use a single standard accent (en-US or en-GB) for both speakers. Output 2 clear, intuitive multiple-choice questions inside "toeic_questions" (2 items, 4 options each, 0-based "answerIndex") testing direct comprehension without tricky paraphrase traps, and set "ielts_notes" to {"topic_heading":"","bullets":[]}.'
        : (examTrack === 'TOEIC'
          ? 'Format: TOEIC Part 3 dialogue (3-4 segments, ~55-75 words each) with 3 challenging MC questions testing paraphrase & trap reversal (wrong options must reference details mentioned in the audio that were corrected or rejected).'
          : examTrack === 'IELTS'
            ? 'Format: IELTS Section 3 academic discussion (4-5 segments, ~65-85 words each) with bullet-note completion (4 blanks, 1-word answers, with classic IELTS distractor/self-correction traps).'
            : `Format: Authentic native speaker ${effTopic || useNews ? 'real-world conversation or podcast strictly fitting the topic (do NOT force a cafe setting)' : 'Casual Podcast / Daily Cafe Chat'} (${casualSpec}). ANTI-TEXTBOOK IRON RULE: 100% real spoken English with natural contractions and phrasal verbs appropriate to each speaker's assigned accent and register (never mix region-specific slang across accents). Match the register (casual, workplace-neutral, or formal) naturally to the topic and the speakers' relationship. Convey naturalness through word choice, pacing, and direct reactions to each other—do not pad lines with repetitive filler openers. ZERO textbook phrases like Furthermore/Moreover/How are you? I'm fine. Put the key spoken phrasal verbs / linked chunks into ielts_notes.bullets blanks, and put linking/idiom/nuance tips in xray_highlights (use type "trap" for linking reductions, "signpost" for spoken transitions, "paraphrase" for native idioms).`);

      const personalBlock = C().buildPersonalizationBlock('listening', topicPref, effTopic, useNews);

      const div = C().buildDiversityDirective
        ? C().buildDiversityDirective('listening', {
            useNews,
            level: examLevel,
            customTopic: effTopic,
            suppressRegionalSlang: examLevel === 'A2+',
            examSafeOnly: examTrack === 'TOEIC' || examTrack === 'IELTS' || examLevel === 'A2+' || examLevel === 'B1',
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
SCENE CARD RULE: Fill "_scene_card" FIRST, then write "segments" following that relationship, friction_or_goal, and vibe. Use "_scene_card" only to anchor the opening tone—do NOT over-dramatize or force every line to act out the card; keep everyday/workplace pacing natural with room to breathe.
CRITICAL: Every "exact_quote" in xray_highlights MUST appear VERBATIM inside its seg_id text!
CRITICAL: In each segment, "cloze_words" MUST contain 2-3 exact 1-to-3-word substrings copied VERBATIM from that segment's "text" (for linking/weak-form dictation). Do NOT output "cloze_template" or "meta_tags".
CRITICAL: For "toeic_questions" and "part5_quiz", output "answerIndex" (0-based integer into "options").
Valid grammar node IDs for "grammar_ids" and "grammar_node_id": ${grammarNodesRef}
Return ONLY pure JSON:
{
  "_scene_card": {
    "relationship": "<concise relationship between speakers>",
    "friction_or_goal": "<concise immediate small issue or info exchange>",
    "vibe": "<concise overall mood>"
  },
  "title": "",
  "track": "${examTrack}",
  "level": "${examLevel}",
  "register_tone": "<concise setting & tone label in Traditional Chinese>",
  "grammar_ids": ["<valid_node_id>"],
  "speakers": {"A":{"name":"<speaker A name>","accent":"<locale>","accent_label":"<flag + region>"},"B":{"name":"<speaker B name>","accent":"<locale>","accent_label":"<flag + region>"}},
  "segments": [
    {
      "seg_id":"s1",
      "speaker":"A",
      "text":"",
      "zh":"<natural everyday Taiwanese Mandarin translation>",
      "cloze_words":["<exact 1-3 word phrase>", "<exact 1-3 word phrase>"],
      "pronunciation_breakdown":"🎧 <60-110 Traditional Chinese chars covering linking/reduction + speaker accent>",
      "portable_pattern":{
        "grammar_tag":"#句型標籤",
        "grammar_node_id":"<valid_node_id>",
        "formula":"<core spoken skeleton formula>",
        "why_used_zh":"<60-120 Traditional Chinese chars: Chinglish trap -> native boundary -> alternative>",
        "anti_literal_tip_zh":"<60-120 Traditional Chinese chars: Chinglish vs native phrasing>",
        "portable_examples":[
          {"scene":"職場","en":"<reusable workplace example>","zh":"<natural Traditional Chinese>"},
          {"scene":"日常","en":"<reusable everyday example>","zh":"<natural Traditional Chinese>"}
        ]
      },
      "part5_quiz":{
        "question":"Optional TOEIC Part 5 4-choice sentence testing this segment's grammar",
        "options":["optA","optB","optC","optD"],
        "answerIndex":0,
        "tip":"<under 25 Traditional Chinese chars>"
      }
    }
  ],
  "highlights": [
    {
      "expr": "<high-value word or spoken phrase from the audio>",
      "lemma": "<base form>",
      "pos": "<pos>",
      "zh": "<concise Taiwanese Mandarin meaning>",
      "collocation": "<natural collocation>",
      "casual_alt": "<everyday casual alternative>",
      "reason_badge": "✨ 替換平庸詞|🔗 黃金搭配詞|💬 母語口頭禪|📐 句型升級公式",
      "grammar_node_id": "<valid_node_id>",
      "why_used_zh": "<60-120 Traditional Chinese chars: Chinglish trap -> native boundary -> alternative>",
      "roles": ["glossary", "curated"]
    }
  ],
  "toeic_questions": [{"q_id":"Q1","question":"","options":["A","B","C","D"],"answerIndex":0,"answer_seg_id":"s2"}],
  "ielts_notes": {"topic_heading":"","bullets":[{"b_id":"B1","prefix":"","blank_answer":"","accepted_variants":[""],"suffix":"","answer_seg_id":"s2"}]},
  "xray_highlights": [{"seg_id":"s2","type":"signpost|trap|paraphrase","exact_quote":"exact quote","note_zh":"<concise Traditional Chinese explanation>"}],
  "real_life_uses": [
    {
      "phrase": "<practical idiom/collocation from the audio>",
      "meaning_zh": "<3-8 Traditional Chinese chars>",
      "tone_tag": "<concise tone tag>",
      "plain_alt": "<plain everyday alternative>",
      "prompt_en": "Short everyday/workplace A line",
      "prompt_zh": "繁中翻譯",
      "reply_en": "Natural B reply using the exact phrase",
      "reply_zh": "繁中翻譯"
    }
  ],
  "connected_speech": [{"phrase":"<linked phrase>","sound_hint":"<IPA or sound hint>","tip_zh":"<Traditional Chinese tip>"}],
  "turning_points": [{"signal":"<turning signal>","explanation_zh":"<Traditional Chinese explanation>"}]
}
Note: "real_life_uses" MUST contain 2-3 high-utility expressions from the dialogue with a 2-line everyday mini-dialogue showing how a native speaker actually replies with it.`;
      const customListenTopic = effTopic;
      let listenSearchPrompt = '';
      if (useNews) {
        const recent7 = (C().getRecentHistory ? C().getRecentHistory('listening') : []).slice(0, 7).map(x => x.title).filter(Boolean);
        const dedupLine = recent7.length ? `\nDEDUP: Avoid repeating similar topics from: ${recent7.join(' | ')}.` : '';
        const topicLine = customListenTopic
          ? `HIGHEST PRIORITY USER TOPIC: "${customListenTopic}". Search recent real-world news (last 7-14 days) specifically about this topic.`
          : `Search recent real-world English news (last 7-14 days) on tech, workplace trends, lifestyle, or culture suitable for a ${examTrack} (${examLevel}) conversation.`;
        listenSearchPrompt = `${topicLine}${dedupLine}
Summarize 5-7 concise, verified facts (each with date, outlet/source name, key event, and concrete numbers) as plain text bullet points. Do NOT return JSON.`;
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
      if (res._groundingSources) {
        res.sources = res._groundingSources;
        delete res._groundingSources;
      }
      genError = null;
      isGenerating = false;
      if (genTimerInt) { clearInterval(genTimerInt); genTimerInt = null; }
      genAbortCtrl = null;
      if (extSignal) extSignal.removeEventListener('abort', onExtAbort);
      const stillOnListenLanding = C().getState().activeTab === 'listening' && (!pack || stage === 0);
      if (stillOnListenLanding) {
        loadPack(res);
        C().dismissActiveGen?.();
      } else {
        const savedId = C().pushRecentHistory('listening', res);
        C().completeActiveGen?.(genId, savedId);
        render();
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
      render();
      return { ok: false, aborted: Boolean(wasAborted), error: genError };
    }
  }

  function hasPreparedToday() {
    return Boolean(pack) || C().hasTodayHistory('listening');
  }

  async function prepareForToday(extSignal = null) {
    if (hasPreparedToday()) return { ok: true, skipped: true };
    examTrack = C().pickBalancedTrack('listening', ['TOEIC', 'IELTS', 'CASUAL']) || 'TOEIC';
    topicPref = 'auto';
    customKeyword = '';
    return await generateExamListening(extSignal);
  }

  function startStage2Playback(forceGemini) {
    if (typeof forceGemini === 'boolean') useGeminiAudio = forceGemini;
    clearAllTimers();
    stage = 2;
    currentSegIdx = 0;
    postBufferSec = 0;
    isPaused = false;
    render();

    const speakers = pack.speakers || {};
    const speakerKeys = Object.keys(speakers);
    const pace = getPaceSpec();
    const useGemini = Boolean(useGeminiAudio && V().isGeminiTTSEnabled('listening'));

    const items = pack.segments.map((seg) => {
      const spk = speakers[seg.speaker] || { accent: 'en-US' };
      const spkIdx = Math.max(0, speakerKeys.indexOf(seg.speaker));
      const cast = spk.casting || {};
      const combinedRate = Math.max(0.75, Math.min(1.25, pace.rate + (cast.rateDelta || 0)));
      return {
        module: 'listening',
        text: seg.text,
        accent: cast.accent || spk.accent || 'en-US',
        speakerIndex: spkIdx,
        gender: cast.gender || (V().inferGenderFromName ? V().inferGenderFromName(spk.name, spkIdx) : null),
        rate: combinedRate,
        playbackRate: combinedRate,
        pauseAfterMs: 550,
        useGeminiTTS: useGemini,
        voiceName: cast.voiceName || (spkIdx % 2 === 0 ? 'Kore' : 'Puck'),
        stylePrompt: cast.styleBase ? `${cast.styleBase}, ${pace.styleHint}` : pace.styleHint
      };
    });

    const callbacks = {
      pauseMs: 550,
      forceSystem: !useGemini,
      fallbackItems: items,
      onPreparing: () => {
        const txt = document.getElementById('listen-seg-progress');
        if (txt) txt.textContent = '✨ AI 雙人合併配音生成中（僅 1 次額度）...';
      },
      onReady: () => {
        isGeminiCached = true;
        C().markRecentAudioCached?.('listening', pack.title);
        currentSegIdx = Math.max(1, currentSegIdx);
        const txt = document.getElementById('listen-seg-progress');
        if (txt) txt.textContent = speakerKeys.length === 2 && useGemini ? '播放中：✨ Gemini 真人雙人音檔' : `播放中：第 1 / ${totalSegs} 段`;
      },
      onProgress: (pct) => {
        const bar = document.getElementById('listen-seg-bar');
        if (bar) bar.style.width = Math.max(4, pct) + '%';
      },
      onBlocked: () => {
        const txt = document.getElementById('listen-seg-progress');
        if (txt) txt.textContent = '⚠️ 瀏覽器阻擋自動播放，請點「沒聲音點此」';
        C().showToast('瀏覽器阻擋自動播放，請點擊「沒聲音點此」啟動語音');
      },
      onItemStart: (idx) => {
        currentSegIdx = idx + 1;
        const txt = document.getElementById('listen-seg-progress');
        const bar = document.getElementById('listen-seg-bar');
        if (txt) txt.textContent = `播放中：第 ${currentSegIdx} / ${totalSegs} 段`;
        if (bar) bar.style.width = Math.round((currentSegIdx / totalSegs) * 100) + '%';
      },
      onComplete: () => {
        if (stage !== 2) return;
        // 10-second post-audio buffer before auto-submit!
        postBufferSec = 10;
        const statusEl = document.getElementById('listen-seg-progress');
        if (statusEl) statusEl.textContent = `播畢 · ${postBufferSec} 秒後自動交卷`;
        postBufferInt = setInterval(() => {
          postBufferSec--;
          const el = document.getElementById('listen-seg-progress');
          if (el) el.textContent = `播畢 · ${postBufferSec} 秒後自動交卷`;
          if (postBufferSec <= 0) {
            clearInterval(postBufferInt);
            postBufferInt = null;
            submitStage2();
          }
        }, 1000);
      }
    };

    if (useGemini && speakerKeys.length === 2 && pack.segments.length >= 2 && V().playMultiSpeakerDialogue) {
      const spec = buildDialogueSpec(pack);
      ttsError = '';
      V().playMultiSpeakerDialogue(spec, {
        ...callbacks,
        timeoutMs: 25000,
        onSynthesisError: (errMsg) => {
          ttsError = errMsg || '真人語音合成失敗，請重試或改用系統語音';
          useGeminiAudio = false;
          render();
        }
      });
    } else {
      V().playQueue(items, callbacks);
    }
  }

  function cancelTtsUpgrade() {
    if (ttsAbortCtrl) {
      ttsAbortCtrl.abort();
      ttsAbortCtrl = null;
    }
    if (ttsTimerInt) {
      clearInterval(ttsTimerInt);
      ttsTimerInt = null;
    }
    isUpgradingAudio = false;
    ttsElapsedSec = 0;
    render();
  }

  async function upgradeToGeminiAudio() {
    V().unlockAudio?.();
    if (!pack || isUpgradingAudio) return;
    if (!V().isGeminiTTSEnabled('listening')) {
      ttsError = new Error(!C().getApiKey() ? 'NO_API_KEY' : '429 quota exceeded');
      render();
      return;
    }
    const spec = buildDialogueSpec(pack);
    if (!spec) {
      ttsError = new Error('此篇對話格式不支援雙人合併升級');
      render();
      return;
    }
    ttsError = null;
    isUpgradingAudio = true;
    ttsElapsedSec = 0;
    ttsAbortCtrl = new AbortController();
    ttsTimerInt = setInterval(() => {
      ttsElapsedSec++;
      const btn = document.getElementById('btn-listen-tts-upgrade');
      if (btn) btn.textContent = `生成真人音軌中... ${ttsElapsedSec}s`;
    }, 1000);
    render();
    try {
      const entry = await V().upgradeMultiSpeakerAudio(spec, { signal: ttsAbortCtrl.signal });
      if (ttsTimerInt) { clearInterval(ttsTimerInt); ttsTimerInt = null; }
      const wasAborted = ttsAbortCtrl?.signal?.aborted;
      ttsAbortCtrl = null;
      if (entry && (entry.audioBuf || entry.wavBuf)) {
        isGeminiCached = true;
        useGeminiAudio = true;
        isUpgradingAudio = false;
        ttsError = null;
        C().markRecentAudioCached?.('listening', pack.title);
        C().showToast('已升級為 Gemini 真人雙人音軌（可點播放或重播切換）');
        render();
      } else {
        isUpgradingAudio = false;
        if (!wasAborted) {
          ttsError = new Error(V().getLastTtsError?.() || '真人音軌生成未成功');
        }
        render();
      }
    } catch (e) {
      if (ttsTimerInt) { clearInterval(ttsTimerInt); ttsTimerInt = null; }
      const wasAborted = e?.aborted || ttsAbortCtrl?.signal?.aborted;
      ttsAbortCtrl = null;
      isUpgradingAudio = false;
      if (!wasAborted) ttsError = e;
      render();
    }
  }

  function togglePauseStage2() {
    if (stage !== 2) return;
    if (!isPaused) {
      if (!practicePauseMode && pauseUsedCount >= 1) {
        C().showToast('實戰模式僅提供 1 次緩衝暫停');
        return;
      }
      if (V().pauseCurrent()) {
        isPaused = true;
        pauseUsedCount++;
        render();
        C().showToast('已暫停，準備好再按繼續');
      }
    } else {
      if (V().resumeCurrent()) {
        isPaused = false;
        render();
      }
    }
  }

  function submitStage2() {
    clearAllTimers();
    stage = 3;
    const s = C().getState();
    const qCount = isMcQuestionPack(pack) ? (pack.toeic_questions?.length || 3) : (pack.ielts_notes?.bullets?.length || 4);
    s.examDrillCount += qCount;
    if (currentSegIdx >= 1 || Object.keys(userAnswers).length > 0) {
      C().markDailyTaskDone('listening');
    }
    C().saveState();
    C().renderGlobalMetrics();
    render();
  }

  function backToSetup() {
    clearAllTimers();
    pack = null;
    stage = 0;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function isNoteAnswerCorrect(bullet, userVal) {
    const u = C().normalizeKey(userVal);
    if (!u) return false;
    const base = C().normalizeKey(bullet.blank_answer);
    const variants = (bullet.accepted_variants || []).map(v => C().normalizeKey(v));
    const allAccepted = new Set([base, ...variants]);
    if (allAccepted.has(u)) return true;
    // Singular / plural tolerance
    if (allAccepted.has(u + 's') || (u.endsWith('s') && allAccepted.has(u.slice(0, -1)))) return true;
    return false;
  }

  function replaySegment(segId, customRate) {
    if (!pack) return;
    if (playingSegId === segId && !customRate) {
      playingSegId = null;
      V().stopAll();
      updateReplaySegmentUI();
      return;
    }
    const segIdx = (pack.segments || []).findIndex(s => s.seg_id === segId);
    const seg = segIdx >= 0 ? pack.segments[segIdx] : null;
    if (!seg) return;
    const speakers = pack.speakers || {};
    const speakerKeys = Object.keys(speakers);
    const spk = speakers[seg.speaker] || { accent: 'en-US' };
    const spkIdx = Math.max(0, speakerKeys.indexOf(seg.speaker));
    const cast = spk.casting || {};
    const pace = getPaceSpec();

    const targetRate = typeof customRate === 'number' ? customRate : pace.rate;
    const combinedRate = Math.max(0.65, Math.min(1.3, targetRate + (cast.rateDelta || 0)));
    playingSegId = segId;
    updateReplaySegmentUI();

    const finishReplay = () => {
      if (playingSegId === segId) {
        playingSegId = null;
        updateReplaySegmentUI();
      }
    };
    const playFallbackSystem = () => {
      V().speak(seg.text, {
        module: 'listening',
        useGeminiTTS: false,
        accent: cast.accent || spk.accent,
        speakerIndex: spkIdx,
        gender: cast.gender || (V().inferGenderFromName ? V().inferGenderFromName(spk.name, spkIdx) : null),
        rate: combinedRate,
        onEnd: finishReplay
      });
    };

    const msSpec = (isGeminiCached || useGeminiAudio) ? buildDialogueSpec(pack) : null;
    if (msSpec && V().playMultiSpeakerSegment) {
      V().playMultiSpeakerSegment(msSpec, segIdx, {
        playbackRate: targetRate,
        onEnd: finishReplay,
        onFallback: playFallbackSystem
      });
      return;
    }
    playFallbackSystem();
  }

  function saveSegmentToSRS(segId, silent = false) {
    if (!pack) return false;
    const seg = (pack.segments || []).find(s => s.seg_id === segId);
    if (!seg) return false;
    const s = C().getState();
    const norm = C().normalizeKey(seg.text);
    const existingIdx = (s.words || []).findIndex(w => w.type === 'sentence_fix' && w.normKey === norm);
    if (!silent && existingIdx >= 0) {
      s.words.splice(existingIdx, 1);
      C().saveState();
      C().renderGlobalMetrics?.();
      C().showToast('已取消收藏此句');
      render();
      return false;
    }
    const speakers = pack.speakers || {};
    const spk = speakers[seg.speaker] || { accent: 'en-US' };
    const cast = spk.casting || {};
    const pace = getPaceSpec();
    const hls = (pack.xray_highlights || []).filter(h => h.seg_id === segId);
    const tipParts = [];
    if (hls.length) tipParts.push(hls.map(h => h.note_zh).filter(Boolean).join(' ｜ '));
    const pron = String(seg.pronunciation_breakdown || '').trim();
    if (pron) tipParts.push(`聽感：${pron}`);
    const tipText = tipParts.length ? tipParts.join(' ／ ') : `來自精聽《${pack.title}》`;
    const isTeacher = hls.some(h => h.type === 'paraphrase' || h.type === 'trap');

    C().addSentenceFix({
      subtype: isTeacher ? 'teacher' : 'listening',
      natural: seg.text,
      tip: tipText,
      track: pack.track === 'TOEIC' ? 'TOEIC' : 'IELTS',
      level: pack.level || 'B2',
      register: '精聽',
      voiceMeta: {
        voiceName: cast.voiceName || 'Kore',
        accent: cast.accent || spk.accent || 'en-US',
        stylePrompt: cast.styleBase ? `${cast.styleBase}, ${pace.styleHint}` : pace.styleHint
      }
    });
    if (!silent) {
      C().showToast('🎧 已收入複習池（含原口音設定，可在詞庫盲聽）');
      render();
    }
    return true;
  }

  function speakRealLifePair(idx) {
    const u = pack?.real_life_uses?.[idx];
    if (!u) return;
    V().playQueue([
      { text: u.prompt_en, useGeminiTTS: false, speakerIndex: 0, accent: 'en-US', rate: 0.96, pauseAfterMs: 450 },
      { text: u.reply_en, useGeminiTTS: false, speakerIndex: 1, accent: 'en-GB', rate: 0.96 }
    ]);
  }

  function saveRealLifeToSRS(idx) {
    const u = pack?.real_life_uses?.[idx];
    if (!u) return;
    const payload = C().normalizeVocabPayload ? C().normalizeVocabPayload({
      word: u.phrase,
      pos: 'phrase',
      level: pack?.level || 'B2',
      track: pack?.track === 'TOEIC' ? 'TOEIC' : 'IELTS',
      register: '生活接話',
      zhDef: u.meaning_zh || '實用生活表達',
      enDef: u.prompt_en || '',
      collocation: u.phrase,
      context_sentence: u.prompt_en || u.reply_en || '',
      exampleEn: u.reply_en || '',
      exampleZh: u.reply_zh || ''
    }, 'listening') : {
      word: u.phrase,
      pos: 'phrase',
      level: pack?.level || 'B2',
      track: pack?.track === 'TOEIC' ? 'TOEIC' : 'IELTS',
      register: '生活接話',
      zhDef: u.meaning_zh || '實用生活表達',
      enDef: u.prompt_en || '',
      collocation: u.phrase,
      context_sentence: u.prompt_en || u.reply_en || '',
      exampleEn: u.reply_en || '',
      exampleZh: u.reply_zh || ''
    };
    const res = C().addWordsWithDedup([payload], C().getState().dayNumber, { source: 'listening' });
    C().showToast(res.merged?.length ? `✨ 已將「${u.phrase}」併入實戰收藏（保留原進度）` : `已將「${u.phrase}」與生活例句收入實戰收藏`);
  }

  function saveAllTeacherPicks() {
    if (!pack) return;
    const teacherSegIds = new Set(
      (pack.xray_highlights || []).filter(h => h.type === 'paraphrase' || h.type === 'trap').map(h => h.seg_id)
    );
    let cnt = 0;
    (pack.segments || []).forEach(seg => {
      if (teacherSegIds.has(seg.seg_id) && saveSegmentToSRS(seg.seg_id, true)) cnt++;
    });
    C().showToast(`✨ 已一鍵收藏 ${cnt} 句重點到複習池！`);
    render();
  }

  async function loadRecent(id) {
    const list = C().getRecentHistory('listening');
    const rec = list.find(x => x.id === id);
    if (!rec) return;
    const rawData = C().loadRecentHistoryData ? await C().loadRecentHistoryData('listening', id) : rec.data;
    if (!rawData) {
      C().showToast('無法讀取此紀錄內容（可能已被清理）');
      return;
    }
    loadPack(JSON.parse(JSON.stringify(rawData)), true, id);
    C().showToast(`🕒 已載入重溫：${rec.title}`);
  }

  function togglePinRecent(id) {
    const pinned = C().togglePinRecentHistory('listening', id);
    C().showToast(pinned ? '⭐ 已置頂精聽紀錄' : '已取消置頂');
    render();
  }

  function deleteRecent(id) {
    if (C().deleteRecentHistory('listening', id)) {
      render();
      C().showToast('🗑️ 已刪除該筆精聽紀錄');
    }
  }

  function rerollCasting() {
    if (!pack) return;
    assignSmartCasting(pack, true);
    loadPack(pack, true);
    C().showToast('🎲 已重新隨機配對國籍、年齡、身分、語速與咬字清晰度！');
  }

  function restartPack() {
    if (!pack) return;
    loadPack(pack, true);
    C().showToast('🔄 已重設本篇聽力，重新預讀並重聽一鏡到底');
  }
  function setSetupMode(m) { setupMode = m; render(); }
  function setTrack(t) { examTrack = t; render(); }
  function setLevel(l) { examLevel = l; render(); }
  function setCasualLength(len) { casualLength = len; render(); }
  function setTopicPref(p) { topicPref = p; render(); }
  function setCustomKeyword(kw) { customKeyword = kw; }
  function setPace(p) {
    const s = C().getState();
    s.listeningPace = p;
    C().saveState();
    render();
  }
  function togglePracticeMode() { practicePauseMode = !practicePauseMode; render(); }
  function toggleStemWord(k) { highlightedStems[k] = !highlightedStems[k]; render(); }
  function setAns(id, val) { userAnswers[id] = val; if (isMcQuestionPack(pack)) render(); }
  function toggleHl(t) {
    if (t === 'signpost') showSignpost = !showSignpost;
    if (t === 'trap') showTrap = !showTrap;
    if (t === 'paraphrase') showParaphrase = !showParaphrase;
    render();
  }

  function togglePrediction(tag) {
    stage1Predictions[tag] = !stage1Predictions[tag];
    render();
  }

  function toggleSegMenu(segId) {
    openSegMenuId = openSegMenuId === segId ? null : segId;
    render();
  }

  function cycleSegRate(segId) {
    const order = [1.0, 0.8, 1.15];
    const cur = segLastRate[segId] || 1.0;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    segLastRate[segId] = next;
    render();
  }

  function playSegRate(segId, rate) {
    if (playingSegId === segId) {
      replaySegment(segId);
      return;
    }
    segLastRate[segId] = rate;
    render();
    replaySegment(segId, rate);
  }

  function markSegUnderstood(segId) {
    const rate = segLastRate[segId] || 1.0;
    if (rate < 0.95) {
      C().recordErrorStat?.('weak_form');
    } else {
      C().recordErrorStat?.('paraphrase');
    }
    segDiagDone[segId] = 'understood';
    revealedSegs.add(segId);
    C().showToast(rate < 0.95 ? '已標記：弱讀/連音造成卡關，慢速後聽懂' : '已標記：1.0x 原速聽懂 ✓');
    render();
  }

  function revealSegment(segId, collapse) {
    if (collapse) {
      revealedSegs.delete(segId);
      zhRevealedSegs.delete(segId);
      render();
      return;
    }
    if (!segDiagDone[segId]) {
      const hls = (pack?.xray_highlights || []).filter(h => h.seg_id === segId);
      const errType = hls.some(h => h.type === 'trap') ? 'trap' : (segLastRate[segId] && segLastRate[segId] < 0.95 ? 'vocab' : 'weak_form');
      C().recordErrorStat?.(errType);
      segDiagDone[segId] = 'revealed';
    }
    revealedSegs.add(segId);
    render();
  }

  function toggleSegZh(segId) {
    if (zhRevealedSegs.has(segId)) {
      zhRevealedSegs.delete(segId);
    } else {
      zhRevealedSegs.add(segId);
    }
    render();
  }

  function toggleAllSegs() {
    const segs = pack?.segments || [];
    if (revealedSegs.size >= segs.length) {
      revealedSegs.clear();
      zhRevealedSegs.clear();
    } else {
      segs.forEach(s => revealedSegs.add(s.seg_id));
    }
    render();
  }

  function revealRealLife(idx) {
    realLifeRevealed.add(idx);
    render();
  }

  function setDictationSeg(idx) {
    dictationSegIdx = idx;
    dictationResult = null;
    render();
  }

  function setDictationInput(val) {
    dictationInput = val;
  }

  function toggleSegInsight(segId) {
    if (expandedInsights.has(segId)) {
      expandedInsights.delete(segId);
    } else {
      expandedInsights.add(segId);
    }
    render();
  }

  function selectSegVocab(segId, idx) {
    selectedSegVocab[segId] = idx;
    expandedInsights.add(segId);
    render();
  }

  function saveSegVocabToIdiomVault(segId, vIdx) {
    const seg = (pack?.segments || []).find(s => s.seg_id === segId);
    const v = seg?.segment_vocab?.[vIdx];
    if (!v || !C().addIdiomVaultItem) return;
    const res = C().addIdiomVaultItem({
      ...v,
      portable_examples: seg.portable_pattern?.portable_examples || [],
      source: `精聽 · ${pack?.title || ''}`
    });
    C().showToast(res.added ? `✨ 已將「${v.word}」收藏至口語語塊庫！` : '此語塊已在口語語塊庫中');
    render();
  }

  function savePatternToGrammarVault(segId) {
    const seg = (pack?.segments || []).find(s => s.seg_id === segId);
    const pat = seg?.portable_pattern;
    if (!pat || !C().addGrammarVaultItem) return;
    const res = C().addGrammarVaultItem({
      tag: pat.grammar_tag,
      formula: pat.formula || '',
      original_sentence: seg.text || '',
      why_used_zh: pat.why_used_zh || '',
      anti_literal_tip_zh: pat.anti_literal_tip_zh || '',
      portable_examples: pat.portable_examples || [],
      source: `精聽 · ${pack?.title || ''}`
    });
    C().showToast(res.added ? '🧩 已收藏至「文法句型」庫！' : '此句型已在文法句型庫中');
    render();
  }

  function parseSmartCloze(seg) {
    const rawText = String(seg?.text || '');
    let tpl = String(seg?.cloze_template || '').trim();
    if (!tpl || !/\{\{[^}]+\}\}/.test(tpl)) {
      // Deterministic fallback for legacy/static packs without cloze_template
      tpl = rawText;
      const fallbackPatterns = [
        /\b(going to|want to|kind of|sort of|should have|would have|could have|might have)\b/i,
        /\b(a|the|to|of|have|for|with|in|on)\b/i,
        /\b(a|the|to|of|have|for|with|in|on)\b/i
      ];
      let count = 0;
      for (const re of fallbackPatterns) {
        if (count >= 3) break;
        const m = tpl.match(re);
        if (m && !tpl.includes(`{{${m[0]}}}`)) {
          tpl = tpl.replace(re, `{{${m[0]}}}`);
          count++;
        }
      }
      if (count === 0) {
        const wordMatch = tpl.match(/\b([a-zA-Z]{3,})\b/);
        if (wordMatch) {
          tpl = tpl.replace(/\b([a-zA-Z]{3,})\b/, `{{$1}}`);
        }
      }
    }
    const parts = [];
    const blanks = [];
    const re = /\{\{([^}]+)\}\}/g;
    let last = 0;
    let m;
    while ((m = re.exec(tpl)) !== null) {
      if (m.index > last) {
        parts.push({ type: 'text', text: tpl.slice(last, m.index) });
      }
      const expected = m[1].trim();
      const idx = blanks.length;
      blanks.push(expected);
      parts.push({ type: 'blank', idx, expected });
      last = m.index + m[0].length;
    }
    if (last < tpl.length) {
      parts.push({ type: 'text', text: tpl.slice(last) });
    }
    return { parts, blanks };
  }

  function setClozeInput(segId, idx, val) {
    if (!clozeInputs[segId]) clozeInputs[segId] = [];
    clozeInputs[segId][idx] = val;
  }

  function checkSmartCloze(segId) {
    const seg = (pack?.segments || []).find(s => s.seg_id === segId);
    if (!seg) return;
    const parsed = parseSmartCloze(seg);
    const inputs = clozeInputs[segId] || [];
    const norm = (s) => String(s || '')
      .toLowerCase()
      .replace(/['’]ve\b/g, ' have')
      .replace(/gonna\b/g, 'going to')
      .replace(/wanna\b/g, 'want to')
      .replace(/kinda\b/g, 'kind of')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    let hit = 0;
    const blanks = parsed.blanks.map((expected, i) => {
      const user = String(inputs[i] || '').trim();
      const ok = norm(user) !== '' && norm(user) === norm(expected);
      if (ok) hit++;
      return { expected, user, ok };
    });
    const missed = Math.max(0, blanks.length - hit);
    clozeResults[segId] = { checked: true, hit, total: blanks.length, blanks };
    C().recordDictationDiff?.(missed, blanks.length);
    render();
  }

  function setStage3SubTab(tab) {
    stage3SubTab = tab || 'segments';
    render();
  }

  function checkDictation() {
    const segs = pack?.segments || [];
    const safeIdx = Math.min(dictationSegIdx, Math.max(0, segs.length - 1));
    const seg = segs[safeIdx];
    if (!seg) return;
    const FUNC = new Set(['a','an','the','to','of','in','on','at','for','with','by','is','are','was','were','have','has','had','will','would','can','could','that','which','if','but','and','or']);
    const norm = w => String(w || '').toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '');
    const targetWords = String(seg.text || '').split(/\s+/).filter(Boolean);
    const userWords = String(dictationInput || '').split(/\s+/).map(norm).filter(Boolean);
    const userBag = [...userWords];
    let totalFunc = 0;
    let missedFunc = 0;
    const html = targetWords.map(raw => {
      const w = norm(raw);
      const isFunc = FUNC.has(w);
      if (isFunc) totalFunc += 1;
      const pos = userBag.indexOf(w);
      if (pos !== -1) {
        userBag.splice(pos, 1);
        return `<span style="color:var(--success);">${C().escapeHtml(raw)}</span>`;
      }
      if (isFunc) missedFunc += 1;
      return `<span class="px-1 rounded font-semibold underline" style="background:var(--error-bg);color:var(--error);">${C().escapeHtml(raw)}</span>`;
    }).join(' ');
    dictationResult = { missedFunc, totalFunc, html };
    C().recordDictationDiff?.(missedFunc, totalFunc);
    render();
  }

  function clearGrammarMission() {
    C().clearActiveGrammarMission?.();
    render();
  }

  function answerPart5MicroQuiz(segId, picked, ans, nodeId) {
    const correct = picked === ans;
    part5MicroQuizState[segId] = { picked, correct };
    if (nodeId) {
      if (correct) C().recordGrammarNodeInput?.(nodeId, 1);
      else C().setGrammarNodeBlindspot?.(nodeId, true);
    }
    render();
  }

  function gradeLongBlankAnswer(userAns, q) {
    const norm = (s) => String(s || '')
      .toLowerCase()
      .replace(/['’`]/g, "'")
      .replace(/[^a-z0-9\s'-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const u = norm(userAns);
    if (!u) return false;
    const pool = [q?.answerText, ...(Array.isArray(q?.acceptedVariants) ? q.acceptedVariants : [])]
      .map(norm)
      .filter(Boolean);
    return pool.includes(u);
  }


  /* ---- Strangler Facade Sub-Module Wiring (window.__DTListeningModules.*) ---- */
  const _LM = window.__DTListeningModules || {};
  let _examLong = null;
  let _renderMod = null;

  const _ctx = {
    getPack: () => pack,
    getUserAnswers: () => userAnswers,
    getUseGeminiAudio: () => useGeminiAudio,
    setUseGeminiAudio: (v) => { useGeminiAudio = Boolean(v); },
    getIsGeminiCached: () => isGeminiCached,
    setIsGeminiCached: (v) => { isGeminiCached = Boolean(v); },
    setStage: (v) => { stage = v; },
    setSetupMode: (v) => { setupMode = v; },
    setStage3SubTab: (v) => { stage3SubTab = v; },
    clearAllTimers,
    getPaceSpec,
    gradeLongBlankAnswer,
    backToSetup: (...a) => backToSetup(...a),
    render: (...a) => _renderMod.render(...a),
    renderExamLong: (...a) => _examLong.renderExamLong(...a),
    getRemainingTtsCount: () => _renderMod.getRemainingTtsCount(),
    helpers: {
      isNoteAnswerCorrect,
      isMcQuestionPack,
      getPaceSpec,
      parseSmartCloze
    },
    getRenderState: () => ({
      setupMode, examTrack, examLevel, casualLength, topicPref, customKeyword,
      practicePauseMode, pack, stage, preCountdown, preTotalSec,
      highlightedStems, currentSegIdx, totalSegs, userAnswers, postBufferSec,
      isPaused, pauseUsedCount, showSignpost, showTrap, showParaphrase,
      playingSegId, part5MicroQuizState, stage1Predictions, revealedSegs,
      zhRevealedSegs, segLastRate, segDiagDone, realLifeRevealed,
      dictationSegIdx, dictationInput, dictationResult, clozeInputs,
      clozeResults, expandedInsights, selectedSegVocab, openSegMenuId,
      stage3SubTab, useGeminiAudio, isGeminiCached, isUpgradingAudio,
      ttsError, ttsElapsedSec, isGenerating, genError, genElapsedSec
    })
  };

  _examLong = _LM.examLong(_ctx);
  _renderMod = _LM.render(_ctx);

  const render = () => _renderMod.render();
  const updateReplaySegmentUI = () => _renderMod.updateReplaySegmentUI();
  const {
    startExamLongPlay, togglePauseExamLong, setExamLongAns, submitExamLongQuiz,
    playExamLongSegment, toggleExamLongGist, setExamLongMobileTab,
    setExamLongTranscriptSet, scrollToExamLongNote, toggleExamLongTranscript,
    saveExamLongLineToVocab, explainExamLongSentence, clearExamLongNote,
    finishExamLongListening, toggleExamLongFlag, setExamLongAttribution
  } = _examLong;


  return {
    gradeLongBlankAnswer,
    clearGrammarMission,
    answerPart5MicroQuiz,
    render,
    clearAllTimers,
    setSetupMode,
    setTrack,
    setLevel,
    setCasualLength,
    setTopicPref,
    setCustomKeyword,
    setPace,
    togglePracticeMode,
    togglePauseStage2,
    generateExamListening,
    hasPreparedToday,
    prepareForToday,
    cancelGeneration,
    scrollToHistory,
    loadRecent,
    togglePinRecent,
    deleteRecent,
    saveSegmentToSRS,
    speakRealLifePair,
    saveRealLifeToSRS,
    saveAllTeacherPicks,
    rerollCasting,
    restartPack,
    upgradeToGeminiAudio,
    cancelTtsUpgrade,
    startStage2Playback,
    submitStage2,
    backToSetup,
    toggleStemWord,
    setAns,
    toggleHl,
    togglePrediction,
    playSegRate,
    cycleSegRate,
    toggleSegMenu,
    markSegUnderstood,
    revealSegment,
    toggleSegZh,
    toggleAllSegs,
    revealRealLife,
    setDictationSeg,
    setDictationInput,
    setStage3SubTab,
    toggleSegInsight,
    selectSegVocab,
    saveSegVocabToIdiomVault,
    savePatternToGrammarVault,
    setClozeInput,
    checkSmartCloze,
    checkDictation,
    replaySegment,
    startExamLongPlay,
    togglePauseExamLong,
    setExamLongAns,
    submitExamLongQuiz,
    playExamLongSegment,
    toggleExamLongGist,
    setExamLongMobileTab,
    setExamLongTranscriptSet,
    scrollToExamLongNote,
    toggleExamLongTranscript,
    saveExamLongLineToVocab,
    explainExamLongSentence,
    clearExamLongNote,
    finishExamLongListening,
    toggleExamLongFlag,
    setExamLongAttribution
  };
})();
