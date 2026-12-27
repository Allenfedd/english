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
    examLongPlaySeq++;
    examLongPlaying = false;
    examLongPaused = false;
    if (preTimerInt) { clearInterval(preTimerInt); preTimerInt = null; }
    if (postBufferInt) { clearInterval(postBufferInt); postBufferInt = null; }
    isPaused = false;
    playingSegId = null;
    V().stopAll();
  }

  let examLongRecId = null;
  let examLongSetIdx = 0;
  let examLongSegIdx = 0;
  let examLongPlaying = false;
  let examLongPaused = false;
  let examLongSubmitted = false;
  let examLongTranscriptOpen = false;
  let examLongMobileTab = 'questions'; // 'questions' | 'transcript'
  let examLongTranscriptSetIdx = 0;
  let examLongSentenceNote = null;
  let examLongOpenGists = new Set();
  let examLongPlaySeq = 0;
  let examLongFlagged = new Set();
  let examLongAttributions = {};
  let examLongRuleSummary = '';
  let examLongDrillSessionId = null;

  function assignExamLongVoices(data) {
    if (!data || !Array.isArray(data.sets)) return;
    const track = data.examType === 'toeic_sets' ? 'TOEIC' : 'IELTS';
    const userStrat = 'ai_random';
    const baseAccent = data.accent === 'GB' ? 'en-GB' : 'en-US';
    data.sets.forEach(set => {
      if (!Array.isArray(set.speakers) || !set.speakers.length) {
        set.speakers = [{ id: 'A', name: 'Speaker A', accent: baseAccent }];
      }
      const usedNationalities = new Set();
      const usedRoles = new Set();
      const usedVoices = new Set();
      set.speakers.forEach((spk, idx) => {
        if (spk.voiceName && spk.casting) {
          if (spk.casting.nationalityId) usedNationalities.add(spk.casting.nationalityId);
          if (spk.casting.role) usedRoles.add(spk.casting.role);
          usedVoices.add(spk.voiceName);
          return;
        }
        const mixedAccents = ['en-US', 'en-GB', 'en-AU'];
        const prefAccent = data.accent === 'mixed'
          ? (spk.accent || mixedAccents[idx % mixedAccents.length])
          : baseAccent;
        const strat = data.accent === 'mixed' ? (userStrat === 'locked_single' ? 'exam_pool' : userStrat) : 'exam_pool';
        const cast = V().rollSequentialPersona({
          strategy: strat,
          track,
          preferredAccent: prefAccent,
          speakerName: spk.name || spk.id,
          speakerIndex: idx,
          age: spk.age,
          personaHint: spk.role || set.scene_note || '',
          usedNationalities,
          usedRoles,
          usedVoices
        });
        spk.casting = cast;
        spk.voiceName = cast.voiceName;
        spk.accent = data.accent === 'mixed' ? cast.accent : baseAccent;
        spk.gender = cast.gender;
        spk.stylePrompt = cast.styleBase;
      });
    });
  }

  function buildExamLongSetBlocks(set, baseRate) {
    if (!set) return [];
    const spkList = Array.isArray(set.speakers) ? set.speakers : [];
    const segs = Array.isArray(set.segments) ? set.segments : [];
    if (!segs.length) return [];
    const pace = getPaceSpec();
    const rate = Number(baseRate) || pace.rate || 0.92;

    const findSpeakerObj = (segSpk) => {
      const idx = Math.max(0, spkList.findIndex(sp => sp.id === segSpk || sp.name === segSpk));
      const spk = spkList[idx] || spkList[0] || {};
      const cast = spk.casting || {};
      return {
        alias: spk.id || spk.name || String(segSpk || (idx === 0 ? 'A' : 'B')),
        voiceName: spk.voiceName || cast.voiceName || (idx % 2 === 0 ? 'Kore' : 'Puck'),
        accent: spk.accent || cast.accent || 'en-US',
        style: spk.stylePrompt || cast.styleBase || pace.styleHint
      };
    };

    const blocks = [];
    let curSegs = [];
    let curStart = 0;
    let curKeys = [];

    const flush = (endIdx) => {
      if (!curSegs.length) return;
      const spec = (curKeys.length === 2 && curSegs.length >= 2)
        ? {
            module: 'listening',
            speakers: curKeys.map(k => findSpeakerObj(k)),
            turns: curSegs.map(s => ({ speaker: s.speaker, text: s.text })),
            playbackRate: rate
          }
        : null;
      blocks.push({
        segStartIdx: curStart,
        segEndIdx: endIdx,
        segments: curSegs,
        speakerKeys: curKeys,
        spec
      });
    };

    segs.forEach((seg, idx) => {
      const spkKey = String(seg.speaker || 'A');
      if (!curKeys.includes(spkKey) && curKeys.length >= 2) {
        flush(idx - 1);
        curSegs = [seg];
        curStart = idx;
        curKeys = [spkKey];
      } else {
        curSegs.push(seg);
        if (!curKeys.includes(spkKey)) curKeys.push(spkKey);
      }
    });
    flush(segs.length - 1);
    return blocks;
  }

  function buildExamLongSetSpec(set, baseRate) {
    const blocks = buildExamLongSetBlocks(set, baseRate);
    return blocks.length === 1 ? blocks[0].spec : null;
  }

  function getExamLongSpeakOpts(set, seg, baseRate, allowGemini = useGeminiAudio) {
    const spkList = Array.isArray(set?.speakers) ? set.speakers : [];
    const spkIdx = Math.max(0, spkList.findIndex(sp => sp.id === seg?.speaker || sp.name === seg?.speaker));
    const spk = spkList[spkIdx] || spkList[0] || {};
    const cast = spk.casting || {};
    const useGem = Boolean(allowGemini && V().isGeminiTTSEnabled?.('listening'));
    return {
      module: 'listening',
      useGeminiTTS: useGem,
      voiceName: spk.voiceName || cast.voiceName || (spkIdx % 2 === 0 ? 'Kore' : 'Puck'),
      accent: spk.accent || cast.accent || (pack?.accent === 'GB' ? 'en-GB' : 'en-US'),
      gender: spk.gender || cast.gender || (V().inferGenderFromName ? V().inferGenderFromName(spk.name, spkIdx) : null),
      speakerIndex: spkIdx,
      stylePrompt: spk.stylePrompt || cast.styleBase || '',
      rate: baseRate,
      playbackRate: baseRate
    };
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
          is_regional_slang: h.is_regional_slang, region_badge: h.region_badge
        }));
      }
    }
    return data;
  }

  function loadPack(data, skipHistory = false) {
    V().unlockAudio?.();
    clearAllTimers();
    examLongPlaySeq++;
    if (data && !data._examLong && Array.isArray(data.sets) && (data.examType === 'toeic_sets' || data.examType === 'ielts_long' || data.examType === 'ielts_monologue')) {
      data._examLong = true;
    }
    if (data?._examLong) {
      assignExamLongVoices(data);
      if (!skipHistory) examLongRecId = C().pushRecentHistory('listening', data);
      pack = data;
      stage = 1;
      userAnswers = {};
      examLongSetIdx = 0;
      examLongSegIdx = 0;
      examLongPlaying = false;
      examLongPaused = false;
      examLongSubmitted = false;
      examLongTranscriptOpen = false;
      examLongMobileTab = 'questions';
      examLongTranscriptSetIdx = 0;
      examLongSentenceNote = null;
      examLongOpenGists = new Set();
      examLongFlagged = new Set();
      examLongAttributions = {};
      examLongRuleSummary = '';
      examLongDrillSessionId = null;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    normalizeListeningPack(data);
    assignSmartCasting(data);
    if (!skipHistory) examLongRecId = C().pushRecentHistory('listening', data);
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

  /* ---- Exam Long Listening Mode (Read-Only from Imported Packs) ---- */
  function startExamLongPlay(fromSet = examLongSetIdx, fromSeg = examLongSegIdx, forceGemini) {
    if (!pack?._examLong) return;
    if (typeof forceGemini === 'boolean') useGeminiAudio = forceGemini;
    V().unlockAudio?.();
    const sets = pack.sets || [];
    if (!sets.length) return;
    examLongPlaySeq++;
    const seq = examLongPlaySeq;
    examLongPlaying = true;
    examLongPaused = false;
    examLongSetIdx = fromSet;
    examLongSegIdx = fromSeg;
    render();

    const baseRate = Number(pack.baseRate) || 0.92;
    const useGemini = Boolean(useGeminiAudio && V().isGeminiTTSEnabled?.('listening'));

    const prefetchBlock = (sIdx, bIdx) => {
      if (!useGemini) return;
      const setObj = sets[sIdx];
      if (!setObj) return;
      const blocks = buildExamLongSetBlocks(setObj, baseRate);
      let targetSet = setObj;
      let targetBlock = blocks[bIdx];
      if (!targetBlock && sIdx + 1 < sets.length) {
        targetSet = sets[sIdx + 1];
        targetBlock = buildExamLongSetBlocks(targetSet, baseRate)[0];
      }
      if (!targetBlock) return;
      if (targetBlock.spec && V().upgradeMultiSpeakerAudio) {
        V().upgradeMultiSpeakerAudio(targetBlock.spec);
      } else if (targetBlock.segments?.length && V().synthesizeGeminiTTS) {
        const combined = targetBlock.segments.map(s => s.text).join(' ');
        V().synthesizeGeminiTTS(combined, getExamLongSpeakOpts(targetSet, targetBlock.segments[0], baseRate, true));
      }
    };

    const playSetSystem = (sIdx, gIdx) => {
      if (seq !== examLongPlaySeq || !pack?._examLong) return;
      if (sIdx >= sets.length) {
        examLongPlaying = false;
        examLongPaused = false;
        C().showToast('🎧 全部連播完成！請確認答案後交卷');
        render();
        return;
      }
      const curSet = sets[sIdx];
      const segs = curSet.segments || [];
      if (gIdx >= segs.length) {
        const nextSet = sIdx + 1;
        if (nextSet < sets.length) {
          examLongSetIdx = nextSet;
          examLongSegIdx = 0;
          C().showToast(`第 ${nextSet + 1} 組開始`);
          render();
          setTimeout(() => playSet(nextSet, 0), 1800);
        } else {
          playSet(nextSet, 0);
        }
        return;
      }
      examLongSetIdx = sIdx;
      examLongSegIdx = gIdx;
      render();
      const seg = segs[gIdx];
      const curOpts = getExamLongSpeakOpts(curSet, seg, baseRate, false);
      V().speak(seg.text, {
        ...curOpts,
        onEnd: () => {
          if (seq !== examLongPlaySeq) return;
          setTimeout(() => playSetSystem(sIdx, gIdx + 1), 350);
        }
      });
    };

    const playBlock = (sIdx, bIdx) => {
      if (seq !== examLongPlaySeq || !pack?._examLong) return;
      if (sIdx >= sets.length) {
        examLongPlaying = false;
        examLongPaused = false;
        C().showToast('🎧 全部連播完成！請確認答案後交卷');
        render();
        return;
      }
      const curSet = sets[sIdx];
      const blocks = buildExamLongSetBlocks(curSet, baseRate);
      if (bIdx >= blocks.length) {
        const nextSet = sIdx + 1;
        if (nextSet < sets.length) {
          examLongSetIdx = nextSet;
          examLongSegIdx = 0;
          C().showToast(`第 ${nextSet + 1} 組開始`);
          render();
          setTimeout(() => playSet(nextSet, 0), 1800);
        } else {
          playBlock(nextSet, 0);
        }
        return;
      }

      const blk = blocks[bIdx];
      examLongSetIdx = sIdx;
      examLongSegIdx = blk.segStartIdx;
      render();

      const advanceBlock = () => {
        if (seq !== examLongPlaySeq) return;
        if (bIdx + 1 < blocks.length) {
          setTimeout(() => playBlock(sIdx, bIdx + 1), 300);
        } else {
          playBlock(sIdx, bIdx + 1);
        }
      };

      if (blk.spec && V().playMultiSpeakerDialogue) {
        const fallbackItems = blk.segments.map(seg => ({
          ...getExamLongSpeakOpts(curSet, seg, baseRate, false),
          text: seg.text,
          pauseAfterMs: 350
        }));
        V().playMultiSpeakerDialogue(blk.spec, {
          pauseMs: 350,
          fallbackItems,
          onPreparing: () => {
            const el = document.getElementById('exam-long-status');
            if (el) el.textContent = `✨ 第 ${sIdx + 1} 組 AI 真人配音準備中...`;
          },
          onReady: () => {
            if (seq !== examLongPlaySeq) return;
            isGeminiCached = true;
            const el = document.getElementById('exam-long-status');
            if (el) el.textContent = `播放中：✨ ${curSet.contextLabel || `Set ${sIdx + 1}`}`;
            prefetchBlock(sIdx, bIdx + 1);
          },
          onComplete: advanceBlock
        });
        return;
      }

      const combinedText = blk.segments.map(s => s.text).join(' ');
      const monoOpts = getExamLongSpeakOpts(curSet, blk.segments[0], baseRate, true);
      prefetchBlock(sIdx, bIdx + 1);
      V().speak(combinedText, {
        ...monoOpts,
        onEnd: advanceBlock
      });
    };

    const playSet = (sIdx, gIdx = 0) => {
      if (seq !== examLongPlaySeq || !pack?._examLong) return;
      if (sIdx >= sets.length) {
        examLongPlaying = false;
        examLongPaused = false;
        C().showToast('🎧 全部連播完成！請確認答案後交卷');
        render();
        return;
      }
      const curSet = sets[sIdx];
      const segs = curSet.segments || [];
      if (!segs.length) {
        playSet(sIdx + 1, 0);
        return;
      }
      if (useGemini) {
        const blocks = buildExamLongSetBlocks(curSet, baseRate);
        const startBlkIdx = Math.max(0, blocks.findIndex(b => gIdx >= b.segStartIdx && gIdx <= b.segEndIdx));
        playBlock(sIdx, startBlkIdx);
        return;
      }
      playSetSystem(sIdx, gIdx);
    };

    playSet(fromSet, fromSeg);
  }

  function togglePauseExamLong() {
    if (examLongPlaying) {
      examLongPlaySeq++;
      V().stopAll();
      examLongPlaying = false;
      examLongPaused = true;
      render();
    } else {
      startExamLongPlay(examLongSetIdx, examLongSegIdx);
    }
  }

  function toggleExamLongFlag(qId) {
    if (examLongSubmitted) return;
    const key = String(qId);
    if (examLongFlagged.has(key)) examLongFlagged.delete(key);
    else examLongFlagged.add(key);
    render();
  }

  function buildListeningDrillPayload() {
    const sets = pack?.sets || [];
    const allQs = sets.flatMap(st => st.questions || []);
    const cardId = allQs.find(q => q?.strategy_card_id)?.strategy_card_id
      || pack?.strategy_card_id
      || window.DTStrategy?.pickWeeklyCard?.()?.id
      || (pack?.examType === 'toeic_sets' ? 'T-P34-01' : 'I-L-01');
    const items = allQs.map(q => {
      const correct = q.type === 'blank' ? gradeLongBlankAnswer(userAnswers[q.id], q) : userAnswers[q.id] === q.answerIndex;
      return {
        q_id: String(q.id || ''),
        correct,
        sec: Number(q.time_budget_sec || 40),
        flagged: examLongFlagged.has(String(q.id)),
        overBudget: false,
        trap_type: q.trap_type || null,
        attribution: examLongAttributions[q.id] || null,
        question: q.prompt || '',
        userAnswer: q.type === 'blank' ? String(userAnswers[q.id] || '') : (userAnswers[q.id] !== undefined ? (q.options?.[userAnswers[q.id]] || '') : '(未作答)'),
        correctAnswer: q.type === 'blank' ? String(q.answerText || '') : (q.options?.[q.answerIndex] || '')
      };
    });
    return {
      id: examLongDrillSessionId || (examLongDrillSessionId = `DRL-L-${Date.now().toString(36)}`),
      cardId,
      qType: allQs.find(q => q?.type)?.type || pack?.examType || 'listening_long',
      source: 'weekend_drill',
      totalQ: allQs.length,
      correctQ: items.filter(i => i.correct).length,
      budgetSec: 40,
      items
    };
  }

  function setExamLongAttribution(qId, attr) {
    examLongAttributions[qId] = attr;
    const allQs = (pack?.sets || []).flatMap(st => st.questions || []);
    const q = allQs.find(item => String(item.id) === String(qId));
    if (attr === 'vocab' && q && window.DTChunkSRS?.addCard) {
      const phrase = q.paraphrase_pair?.option_phrase || q.answerText || q.options?.[q.answerIndex] || '';
      if (phrase) {
        window.DTChunkSRS.addCard({
          prompt_zh: q.explanationZh || '長篇聽力錯題關鍵詞',
          answer_en: String(phrase).slice(0, 80),
          source: 'strategy_drill'
        });
        C().showToast?.('✅ 已將關鍵詞加入語塊卡候選清單');
      }
    }
    if (window.DTStrategy?.recordDrillSession) {
      const res = window.DTStrategy.recordDrillSession(buildListeningDrillPayload());
      examLongRuleSummary = res?.summary || examLongRuleSummary;
    }
    render();
  }

  function setExamLongAns(qId, val) {
    if (examLongSubmitted) return;
    userAnswers[qId] = val;
    if (typeof val === 'number') render();
  }

  function submitExamLongQuiz() {
    examLongPlaySeq++;
    V().stopAll();
    examLongPlaying = false;
    examLongPaused = false;
    examLongSubmitted = true;
    if (window.DTStrategy?.recordDrillSession) {
      const res = window.DTStrategy.recordDrillSession(buildListeningDrillPayload());
      examLongRuleSummary = res?.summary || '';
    }
    C().touchStreakToday();
    render();
  }

  function playExamLongSegment(sIdx, gIdx) {
    if (!pack?._examLong) return;
    const set = (pack.sets || [])[sIdx];
    const seg = set?.segments?.[gIdx];
    if (!seg) return;
    examLongPlaySeq++;
    V().stopAll();
    examLongPlaying = false;
    const baseRate = Number(pack.baseRate) || 0.92;
    const useGem = Boolean(useGeminiAudio && V().isGeminiTTSEnabled?.('listening'));
    if (useGem) {
      const blocks = buildExamLongSetBlocks(set, baseRate);
      const hitBlk = blocks.find(b => gIdx >= b.segStartIdx && gIdx <= b.segEndIdx);
      if (hitBlk?.spec && V().playMultiSpeakerSegment) {
        const localTurnIdx = gIdx - hitBlk.segStartIdx;
        V().playMultiSpeakerSegment(hitBlk.spec, localTurnIdx, {
          playbackRate: baseRate,
          onFallback: () => V().speak(seg.text, getExamLongSpeakOpts(set, seg, baseRate, false))
        });
        return;
      }
      if (hitBlk?.segments?.length && V().playCachedSegment) {
        const localTurnIdx = gIdx - hitBlk.segStartIdx;
        const combinedText = hitBlk.segments.map(s => s.text).join(' ');
        const monoOpts = getExamLongSpeakOpts(set, hitBlk.segments[0], baseRate, true);
        V().playCachedSegment(combinedText, hitBlk.segments, localTurnIdx, {
          ...monoOpts,
          playbackRate: baseRate,
          onFallback: () => V().speak(seg.text, getExamLongSpeakOpts(set, seg, baseRate, true))
        });
        return;
      }
      V().speak(seg.text, getExamLongSpeakOpts(set, seg, baseRate, true));
      return;
    }
    V().speak(seg.text, getExamLongSpeakOpts(set, seg, baseRate, false));
  }

  function toggleExamLongGist(sIdx) {
    if (examLongOpenGists.has(sIdx)) examLongOpenGists.delete(sIdx);
    else examLongOpenGists.add(sIdx);
    render();
  }

  function formatBreakdownToNote(bd, fallbackZh = '') {
    if (!bd) return null;
    if (typeof bd === 'string') {
      const text = bd.trim();
      if (!text) return null;
      return {
        zh: String(fallbackZh || '').trim(),
        key_vocab: '',
        grammar_tip: text
      };
    }
    if (typeof bd !== 'object') return null;
    const kp = Array.isArray(bd.keyPoints) ? bd.keyPoints.filter(Boolean).join('；') : (bd.key_vocab || bd.grammar || '');
    return {
      zh: bd.zh || String(fallbackZh || '').trim(),
      key_vocab: kp,
      grammar_tip: bd.structure || bd.grammar_tip || bd.tip || ''
    };
  }

  function scrollToExamLongNote() {
    setTimeout(() => {
      const el = document.getElementById('exam-long-note-box');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 40);
  }

  function setExamLongMobileTab(tab) {
    examLongMobileTab = tab === 'transcript' ? 'transcript' : 'questions';
    render();
  }

  function setExamLongTranscriptSet(idx) {
    examLongTranscriptSetIdx = Math.max(0, Number(idx) || 0);
    render();
  }

  function showExamLongBreakdown(sIdx, qIdx) {
    const set = (pack?.sets || [])[sIdx];
    const q = (set?.questions || [])[qIdx];
    if (!q) return;
    const segIdx = Number(q.evidenceSegmentIndex) || 0;
    const segText = set?.segments?.[segIdx]?.text || q.prompt || '';
    const bd = formatBreakdownToNote(q.evidenceBreakdown, q.explanationZh || '');
    if (bd && (bd.zh || bd.key_vocab || bd.grammar_tip)) {
      examLongSentenceNote = { key: `s${sIdx}_q${qIdx}`, sentence: segText, loading: false, data: bd };
      render();
      scrollToExamLongNote();
      return;
    }
    if (segText) {
      explainExamLongSentence(segText, sIdx, segIdx);
      scrollToExamLongNote();
    }
  }

  function toggleExamLongTranscript() {
    examLongTranscriptOpen = !examLongTranscriptOpen;
    render();
  }

  function saveExamLongLineToVocab(sIdx, gIdx) {
    const seg = pack?.sets?.[sIdx]?.segments?.[gIdx];
    if (!seg) return;
    const res = C().addSentenceFix({
      subtype: 'listening',
      natural: seg.text,
      tip: `長篇聽力精選句（${pack.title || ''}）`,
      track: 'TOEIC',
      level: pack.level || 'A2+',
      register: '口說'
    });
    if (res?.record) {
      res.record.sources = ['listening'];
      res.record.context_sentence = seg.text;
      C().saveState();
    }
    C().showToast('✓ 已收藏此句至詞庫（來源：精聽）');
    render();
  }

  async function explainExamLongSentence(sentence, sIdx = null, gIdx = null) {
    const sent = String(sentence || '').trim();
    if (!sent || !pack) return;
    if (!pack._sentenceNotes) pack._sentenceNotes = {};
    const norm = (str) => C().normalizeKey ? C().normalizeKey(str) : String(str || '').toLowerCase().trim();
    const sentNorm = norm(sent);
    const key = sentNorm.slice(0, 80);

    // 1. Check pre-generated set-level and top-level notes first (0 API!)
    const segObj = (sIdx !== null && gIdx !== null) ? pack.sets?.[sIdx]?.segments?.[gIdx] : null;
    const segId = segObj?.seg_id || null;
    const segZh = String(segObj?.zh || '').trim();
    if (sIdx !== null && gIdx !== null) {
      const matchedQ = (pack.sets?.[sIdx]?.questions || []).find(q => Number(q.evidenceSegmentIndex) === Number(gIdx) && q.evidenceBreakdown);
      const matchedKs = (pack.sets?.[sIdx]?.keySentences || []).find(ks => Number(ks.segIndex) === Number(gIdx));
      const bd = formatBreakdownToNote(matchedQ?.evidenceBreakdown || matchedKs, matchedQ?.explanationZh || segZh);
      if (bd && (bd.zh || bd.key_vocab || bd.grammar_tip)) {
        examLongSentenceNote = { key, sentence: sent, loading: false, fromCache: true, data: bd };
        render();
        return;
      }
    }

    // 1b. Check top-level weekend pack.keySentences, xray_highlights & connected_speech (0 API!)
    const topKeySentences = Array.isArray(pack.keySentences) ? pack.keySentences : [];
    const matchedTopKs = topKeySentences.filter(ks => {
      const ksNorm = norm(ks?.sentence || '');
      return ksNorm && (ksNorm === sentNorm || sentNorm.includes(ksNorm) || ksNorm.includes(sentNorm));
    });
    const topXrays = Array.isArray(pack.xray_highlights) ? pack.xray_highlights : [];
    const matchedXrays = topXrays.filter(xh => {
      if (segId && xh?.seg_id && String(xh.seg_id) === String(segId)) return true;
      const qNorm = norm(xh?.exact_quote || '');
      return qNorm && sentNorm.includes(qNorm);
    });
    const topSpeech = Array.isArray(pack.connected_speech) ? pack.connected_speech : [];
    const matchedSpeech = topSpeech.filter(cs => {
      const pNorm = norm(cs?.phrase || '');
      return pNorm && sentNorm.includes(pNorm);
    });
    if (matchedTopKs.length || matchedXrays.length || matchedSpeech.length) {
      const vocabParts = [];
      matchedXrays.forEach(xh => {
        if (xh.exact_quote) vocabParts.push(xh.exact_quote);
      });
      matchedSpeech.forEach(cs => {
        const hint = cs.sound_hint ? ` ${cs.sound_hint}` : '';
        if (cs.phrase) vocabParts.push(`連音 ${cs.phrase}${hint}`);
      });
      const tipParts = [];
      matchedTopKs.forEach(ks => {
        const line = [ks.grammar, ks.tip].filter(Boolean).join(' — ');
        if (line) tipParts.push(line);
      });
      matchedXrays.forEach(xh => {
        const note = String(xh.note_zh || xh.tip_zh || '').trim();
        if (note) tipParts.push(note);
      });
      matchedSpeech.forEach(cs => {
        const note = String(cs.tip_zh || '').trim();
        if (note) tipParts.push(note);
      });
      examLongSentenceNote = {
        key,
        sentence: sent,
        loading: false,
        fromCache: true,
        data: {
          zh: segZh || String(matchedTopKs[0]?.zh || '').trim(),
          key_vocab: vocabParts.join('；'),
          grammar_tip: tipParts.join(' / ')
        }
      };
      render();
      return;
    }

    // 2. Check IndexedDB cached _sentenceNotes (0 API!)
    if (pack._sentenceNotes[key]) {
      examLongSentenceNote = { key, sentence: sent, loading: false, fromCache: true, data: pack._sentenceNotes[key] };
      render();
      return;
    }
    if (!C().getApiKey()) {
      C().showToast('請先設定 Gemini API Key 才能使用單句深度拆解');
      return;
    }
    examLongSentenceNote = { key, sentence: sent, loading: true, data: null };
    render();
    try {
      const prompt = `Explain this spoken English line concisely for a Taiwanese learner (${pack.level || 'A2+'}):
<spoken_line>
${sent}
</spoken_line>
Return ONLY pure JSON:
{"zh":"自然流暢繁中翻譯","key_vocab":"1-2個核心字詞或連音提示","grammar_tip":"1句點出語氣或考點重點（40字內）"}`;
      const res = await C().callGeminiJSON(prompt, {
        thinkingLevel: 'low',
        maxOutputTokens: 2048,
        coachProfile: 'min'
      });
      pack._sentenceNotes[key] = res;
      if (examLongRecId) {
        await C().saveIdbHistoryPatch?.('listening', examLongRecId, pack);
      }
      examLongSentenceNote = { key, sentence: sent, loading: false, data: res };
    } catch (e) {
      examLongSentenceNote = null;
      C().showToast('單句解析失敗：' + (C().mapApiError?.(e)?.title || e.message));
    }
    render();
  }

  function finishExamLongListening() {
    C().markWeekendStep?.('longListening', true);
    C().showToast('✓ 已完成長篇聽力實戰');
    backToSetup();
  }

  function renderExamLong() {
    const sets = pack.sets || [];
    const curSet = sets[Math.min(examLongSetIdx, Math.max(0, sets.length - 1))] || { segments: [], questions: [] };
    const tSetIdx = Math.min(examLongTranscriptSetIdx, Math.max(0, sets.length - 1));
    const curTSet = sets[tSetIdx] || { segments: [], questions: [] };
    const allQs = sets.flatMap((st, sIdx) => (st.questions || []).map(q => ({ ...q, _sIdx: sIdx })));
    const answeredCount = allQs.filter(q => q.type === 'blank' ? String(userAnswers[q.id] || '').trim().length > 0 : userAnswers[q.id] !== undefined).length;
    const isQCorrect = (q) => {
      if (q.type === 'blank') {
        return gradeLongBlankAnswer(userAnswers[q.id], q);
      }
      return userAnswers[q.id] === q.answerIndex;
    };
    const correctCount = allQs.filter(isQCorrect).length;

    const transcriptPanelHtml = !examLongSubmitted ? `
      <div class="v5-card p-5 sm:p-6 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="font-en text-lg font-bold leading-snug" style="color:var(--fg);">${C().escapeHtml(pack.title || '長篇聽力實戰')}</div>
          ${C().renderFallbackBadge?.(pack) || ''}
        </div>
        <div class="p-4 rounded-2xl space-y-2 text-xs" style="background:var(--elevated);color:var(--fg-soft);">
          <div class="font-semibold" style="color:var(--accent-hover);">🎧 專注盲聽作答中（共 ${sets.length} 組音檔）</div>
          <p class="leading-relaxed" style="color:var(--muted);">點擊上方「開始播放」後會連續播放全部題組，建議邊聽邊在右側直接選答；交卷後此區將自動解鎖完整逐字稿、組別大意與單句深度拆解。</p>
        </div>
        ${sets.length > 1 ? `
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            ${sets.map((st, sIdx) => `
              <div class="p-2.5 rounded-xl text-xs border" style="background:${sIdx === examLongSetIdx && examLongPlaying ? 'var(--accent-soft)' : 'var(--elevated)'};border-color:${sIdx === examLongSetIdx && examLongPlaying ? 'var(--accent)' : 'var(--border)'};">
                <div class="font-semibold truncate" style="color:${sIdx === examLongSetIdx && examLongPlaying ? 'var(--accent-hover)' : 'var(--fg-soft)'};">${C().escapeHtml(st.contextLabel || `Set ${sIdx + 1}`)}</div>
                <div class="text-[11px] mt-0.5" style="color:var(--muted);">${(st.questions || []).length} 題 ${sIdx === examLongSetIdx && examLongPlaying ? '· ● 播放中' : ''}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    ` : `
      <div class="v5-card p-5 sm:p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="space-y-0.5 min-w-0">
            <div class="text-[11px] font-semibold" style="color:var(--muted);">${C().escapeHtml(curTSet.contextLabel || `Set ${tSetIdx + 1}`)}</div>
            <h2 class="font-en text-lg font-bold leading-snug" style="color:var(--fg);">${C().escapeHtml(pack.title || '長篇聽力實戰')}</h2>
          </div>
          ${C().renderFallbackBadge?.(pack) || ''}
        </div>

        ${sets.length > 1 ? `
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            ${sets.map((st, sIdx) => `
              <button type="button" onclick="DTListening.setExamLongTranscriptSet(${sIdx})" class="btn-press h-8 px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
                style="${tSetIdx === sIdx ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--elevated);color:var(--muted);'}">
                🎧 ${C().escapeHtml(st.contextLabel || `Set ${sIdx + 1}`)}
              </button>
            `).join('')}
          </div>
        ` : ''}

        ${curTSet.setGistZh ? (() => {
          const gistOpen = examLongOpenGists.has(tSetIdx);
          return `
            <div class="space-y-1.5">
              <button type="button" onclick="DTListening.toggleExamLongGist(${tSetIdx})"
                class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                style="background:${gistOpen ? 'var(--accent-soft)' : 'var(--elevated)'};color:var(--accent-hover);">
                💡 ${gistOpen ? '收合本組大意' : '看本組大意'}
              </button>
              ${gistOpen ? `
                <div class="p-2.5 rounded-xl font-zh text-xs leading-relaxed" style="background:var(--elevated);color:var(--fg-soft);border-left:2px solid var(--accent);">
                  ${C().escapeHtml(curTSet.setGistZh)}
                </div>
              ` : ''}
            </div>
          `;
        })() : ''}

        <div class="space-y-2.5">
          ${(curTSet.segments || []).map((seg, gIdx) => `
            <div class="p-3 rounded-xl space-y-2 text-xs" style="background:var(--elevated);">
              <div class="font-en text-[14px] leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(seg.text)}</div>
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="DTListening.playExamLongSegment(${tSetIdx}, ${gIdx})" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-medium" style="background:var(--card);color:var(--accent-hover);">🔊 重聽</button>
                <button type="button" onclick="DTListening.saveExamLongLineToVocab(${tSetIdx}, ${gIdx})" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-medium" style="background:var(--card);color:var(--fg-soft);">+ 收藏</button>
                <button type="button" onclick="DTListening.explainExamLongSentence('${C().escapeAttr(seg.text)}', ${tSetIdx}, ${gIdx}); DTListening.scrollToExamLongNote?.()" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-medium" style="background:var(--card);color:var(--warning);">💡 深度拆解這句</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    const attrBtns = [
      ['trap', '中陷阱'],
      ['vocab', '單字不會'],
      ['misread', '聽錯'],
      ['time', '跟不上'],
      ['guess', '純猜']
    ];

    const questionsPanelHtml = `
      <div class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold" style="color:var(--accent-hover);">${C().escapeHtml(curTSet.contextLabel || `Set ${tSetIdx + 1}`)}</span>
          ${!examLongSubmitted && tSetIdx === examLongSetIdx && examLongPlaying ? `<span class="text-[11px] font-semibold" style="color:var(--success);">● 播放中</span>` : ''}
        </div>
        ${(curTSet.questions || []).map((q, qIdx) => {
          const ok = isQCorrect(q);
          const picked = userAnswers[q.id];
          const isFlagged = examLongFlagged.has(String(q.id));
          const trapLabel = q.trap_type ? (window.DTStrategy?.getTrapLabel?.(q.trap_type) || q.trap_type) : '';
          const curAttr = examLongAttributions[q.id] || '';
          return `
            <div class="v5-elevated p-3.5 space-y-2.5 text-xs" style="${isFlagged && !examLongSubmitted ? 'border:1px solid rgba(245,158,11,0.6);' : ''}">
              <div class="flex items-start justify-between gap-2">
                <div class="font-en font-semibold text-[13px] leading-snug" style="color:var(--fg);">${qIdx + 1}. ${C().escapeHtml(q.prompt)}</div>
                <div class="shrink-0 flex items-center gap-1.5">
                  ${!examLongSubmitted ? `
                    <button type="button" onclick="DTListening.toggleExamLongFlag('${C().escapeAttr(String(q.id))}')"
                      class="px-2 py-0.5 rounded-lg text-[11px] font-semibold transition"
                      style="${isFlagged ? 'background:rgba(245,158,11,0.22);color:#fbbf24;' : 'background:var(--card);color:var(--muted);'}">
                      ${isFlagged ? '🚩 已標記' : '🏳️ 標記'}
                    </button>
                  ` : `<span class="font-bold" style="color:${ok ? 'var(--success)' : 'var(--error)'};">${ok ? '✓ 對' : '✕ 錯'}</span>`}
                </div>
              </div>
              ${q.type === 'blank' ? `
                <input type="text" ${examLongSubmitted ? 'disabled' : ''} value="${C().escapeAttr(picked || '')}"
                  oninput="DTListening.setExamLongAns('${C().escapeAttr(String(q.id))}', this.value)"
                  placeholder="輸入關鍵字..." class="dt-field w-full px-3 py-2 text-xs font-en outline-none" />
                ${examLongSubmitted ? `<div class="text-[11px]" style="color:var(--success);">正解：${C().escapeHtml(q.answerText || '')}</div>` : ''}
              ` : `
                <div class="space-y-1.5">
                  ${(q.options || []).map((opt, oIdx) => {
                    let stCss = 'background:var(--card);color:var(--fg-soft);border:1px solid var(--border);';
                    if (examLongSubmitted) {
                      if (oIdx === q.answerIndex) stCss = 'background:var(--success-bg);color:var(--success);border:1px solid var(--success);font-weight:600;';
                      else if (picked === oIdx) stCss = 'background:var(--error-bg);color:var(--error);border:1px solid var(--error);';
                    } else if (picked === oIdx) {
                      stCss = 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);font-weight:600;';
                    }
                    return `
                      <button type="button" ${examLongSubmitted ? 'disabled' : ''} onclick="DTListening.setExamLongAns('${C().escapeAttr(String(q.id))}', ${oIdx})"
                        class="btn-press w-full text-left px-3 py-2 rounded-xl font-en text-xs transition" style="${stCss}">
                        ${C().escapeHtml(opt)}
                      </button>
                    `;
                  }).join('')}
                </div>
              `}
              ${examLongSubmitted ? `
                <div class="pt-2 border-t border-white/[0.06] space-y-1.5">
                  ${trapLabel ? `<div class="flex flex-wrap items-center gap-1.5"><span class="px-2 py-0.5 rounded text-[10.5px] font-bold" style="background:rgba(244,63,94,0.16);color:#fda4af;">🎯 陷阱：${C().escapeHtml(trapLabel)}</span>${q.strategy_card_id ? `<button type="button" onclick="window.DTStrategy?.open('card','${C().escapeAttr(q.strategy_card_id)}')" class="px-2 py-0.5 rounded text-[10.5px] font-mono underline" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(q.strategy_card_id)}</button>` : ''}</div>` : ''}
                  <div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(q.explanationZh || '')}</div>
                  ${q.paraphrase_pair?.text_quote ? `<div class="font-en text-[11px]" style="color:var(--accent-hover);">🔁 同義替換："${C().escapeHtml(q.paraphrase_pair.text_quote)}" → "${C().escapeHtml(q.paraphrase_pair.option_phrase || '')}"</div>` : ''}
                  ${Array.isArray(q.distractor_rationale) && q.distractor_rationale.length ? `
                    <div class="p-2 rounded-lg space-y-1 text-[11px]" style="background:var(--card);">
                      <div class="font-bold" style="color:var(--muted);">🧲 誘答選項拆解：</div>
                      ${q.distractor_rationale.map(dr => `<div class="font-zh" style="color:var(--fg-soft);">• 選項 ${Number(dr.option_idx) + 1}：${C().escapeHtml(dr.why_tempting_zh || '')}</div>`).join('')}
                    </div>
                  ` : ''}
                  ${!ok ? `
                    <div class="p-2 rounded-lg space-y-1.5" style="background:rgba(244,63,94,0.08);border:1px solid rgba(244,63,94,0.25);">
                      <div class="text-[11px] font-bold" style="color:#fda4af;">1 秒錯題歸因${curAttr ? '（已記錄 ✓）' : '（點選寫入策略追蹤）'}：</div>
                      <div class="flex flex-wrap gap-1.5">
                        ${attrBtns.map(([ak, albl]) => `
                          <button type="button" onclick="DTListening.setExamLongAttribution('${C().escapeAttr(String(q.id))}', '${ak}')"
                            class="px-2 py-1 rounded-lg text-[11px] font-semibold transition"
                            style="${curAttr === ak ? 'background:#e11d48;color:#fff;' : 'background:var(--card);color:var(--fg-soft);border:1px solid var(--border);'}">
                            ${albl}
                          </button>
                        `).join('')}
                      </div>
                    </div>
                  ` : ''}
                  <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <button type="button" onclick="DTListening.playExamLongSegment(${tSetIdx}, ${Number(q.evidenceSegmentIndex) || 0})"
                      class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">
                      🔊 重聽出題那一句
                    </button>
                    <button type="button" onclick="DTListening.showExamLongBreakdown(${tSetIdx}, ${qIdx})"
                      class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--card);color:var(--fg-soft);border:1px solid var(--border);">
                      💡 深度拆解這句
                    </button>
                  </div>
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}

        ${sets.length > 1 ? `
          <div class="flex items-center justify-between gap-2 pt-1">
            <button type="button" ${tSetIdx === 0 ? 'disabled' : ''} onclick="DTListening.setExamLongTranscriptSet(${tSetIdx - 1})"
              class="btn-press h-8 px-3 rounded-xl text-xs font-semibold ${tSetIdx === 0 ? 'opacity-40 cursor-not-allowed' : ''}"
              style="background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);">← 上一組</button>
            <span class="text-[11px] tabular-nums" style="color:var(--muted);">Set ${tSetIdx + 1} / ${sets.length}</span>
            <button type="button" ${tSetIdx >= sets.length - 1 ? 'disabled' : ''} onclick="DTListening.setExamLongTranscriptSet(${tSetIdx + 1})"
              class="btn-press h-8 px-3 rounded-xl text-xs font-semibold ${tSetIdx >= sets.length - 1 ? 'opacity-40 cursor-not-allowed' : ''}"
              style="background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);">下一組 →</button>
          </div>
        ` : ''}

        ${!examLongSubmitted ? `
          <button type="button" onclick="DTListening.submitExamLongQuiz()" class="btn-press w-full py-3 rounded-2xl text-sm font-semibold"
            style="background:var(--accent);color:var(--accent-fg);">交卷對答案（總進度 ${answeredCount} / ${allQs.length}${examLongFlagged.size ? ` · 🚩${examLongFlagged.size}` : ''}）</button>
        ` : ''}
      </div>
    `;

    return `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button onclick="DTListening.backToSetup()" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold bg-white/[0.06]" style="color:var(--fg);">← 返回選單</button>
          <span class="px-2.5 py-1 rounded-full text-xs font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">
            🎧 長篇聽力 · ${C().escapeHtml(pack.level || 'B2')} · 第 ${Math.min(examLongSetIdx + 1, sets.length)} / ${sets.length} 組
          </span>
        </div>

        <!-- Top Playback Bar -->
        <div class="v5-card p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
          <div class="min-w-0">
            <div class="font-en text-sm font-bold truncate" style="color:var(--fg);">${C().escapeHtml(pack.title || '長篇聽力實戰')}</div>
            <div id="exam-long-status" class="text-[11px] truncate" style="color:var(--muted);">
              ${examLongSubmitted ? `已交卷 · 答對 ${correctCount} / ${allQs.length} 題${examLongRuleSummary ? ` · ${C().escapeHtml(examLongRuleSummary)}` : ''}` : (examLongPlaying ? `播放中：${C().escapeHtml(curSet.contextLabel || `Set ${examLongSetIdx + 1}`)}` : (examLongPaused ? '已暫停（點擊繼續）' : '選擇語音模式後開始連播測驗'))}
            </div>
          </div>
          ${!examLongSubmitted ? `
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              ${!examLongPlaying && !examLongPaused ? `
                <button type="button" onclick="DTListening.startExamLongPlay(0, 0, false)" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap bg-white/[0.06] hover:bg-white/[0.1]"
                  style="color:var(--fg);">▶ 系統語音開始（0 額度）</button>
                ${V().isGeminiTTSEnabled?.('listening') ? `
                  <button type="button" onclick="DTListening.startExamLongPlay(0, 0, true)" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                    style="background:var(--accent);color:var(--accent-fg);">✨ 真人多口音開始（每組 1 次 · 剩 ${getRemainingTtsCount()}）</button>
                ` : ''}
              ` : `
                <button type="button" onclick="DTListening.togglePauseExamLong()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                  style="background:${examLongPlaying ? 'var(--elevated)' : 'var(--accent)'};color:${examLongPlaying ? 'var(--fg)' : 'var(--accent-fg)'};border:1px solid var(--border);">
                  ${examLongPlaying ? '⏸ 暫停' : '▶ 繼續'}
                </button>
              `}
            </div>
          ` : ''}
        </div>

        ${examLongSubmitted ? `
          <div class="p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-2.5" style="background:var(--success-bg);border:1px solid rgba(52,211,153,0.35);">
            <div>
              <div class="text-sm font-bold" style="color:var(--success);">得分 ${correctCount} / ${allQs.length} 題</div>
              <div class="text-[11px]" style="color:var(--fg-soft);">左側（或切換逐字稿分頁）可重聽與查看大意</div>
            </div>
            <button type="button" onclick="DTListening.finishExamLongListening()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
              style="background:var(--success);color:#fff;">完成本次長篇聽力 ✓</button>
          </div>
        ` : ''}

        ${examLongSentenceNote ? `
          <div id="exam-long-note-box" class="p-3.5 rounded-2xl space-y-1.5 border text-xs fade-in" style="background:var(--elevated);border-color:rgba(167,139,250,0.45);box-shadow:0 4px 16px rgba(0,0,0,0.22);">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="font-bold" style="color:var(--accent-hover);">💡 單句深度拆解</span>
                ${examLongSentenceNote.fromCache ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-medium" style="background:rgba(52,211,153,0.16);color:#6ee7b7;">已快取 · 0 額度</span>` : ''}
              </div>
              <button type="button" onclick="DTListening.clearExamLongNote()" class="btn-press px-2 py-0.5 rounded-lg text-[11px]" style="background:var(--card);color:var(--muted);">✕ 關閉</button>
            </div>
            <div class="font-en italic" style="color:var(--fg);">"${C().escapeHtml(examLongSentenceNote.sentence)}"</div>
            ${examLongSentenceNote.loading ? `<div style="color:var(--muted);">解析中...</div>` : `
              <div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(examLongSentenceNote.data?.zh || '')}</div>
              ${examLongSentenceNote.data?.key_vocab ? `<div class="font-zh" style="color:var(--warning);">🔑 ${C().escapeHtml(examLongSentenceNote.data.key_vocab)}</div>` : ''}
              ${examLongSentenceNote.data?.grammar_tip ? `<div class="font-zh" style="color:var(--muted);">📐 ${C().escapeHtml(examLongSentenceNote.data.grammar_tip)}</div>` : ''}
            `}
          </div>
        ` : ''}

        ${sets.length > 1 ? `
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            ${sets.map((st, sIdx) => {
              const setAns = (st.questions || []).filter(q => q.type === 'blank' ? String(userAnswers[q.id] || '').trim().length > 0 : userAnswers[q.id] !== undefined).length;
              const setTot = (st.questions || []).length;
              return `
                <button type="button" onclick="DTListening.setExamLongTranscriptSet(${sIdx})" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
                  style="${tSetIdx === sIdx ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--elevated);color:var(--muted);'}">
                  🎧 ${C().escapeHtml(st.contextLabel || `Set ${sIdx + 1}`)} <span class="opacity-75">(${setAns}/${setTot})</span>
                </button>
              `;
            }).join('')}
          </div>
        ` : ''}

        ${examLongSubmitted ? `
          <!-- Mobile Segmented View Switcher (PC uses 2-column split below) -->
          <div class="lg:hidden grid grid-cols-2 gap-1 p-1 rounded-xl border border-white/[0.06]" style="background:var(--elevated);">
            <button type="button" onclick="DTListening.setExamLongMobileTab('questions')"
              class="btn-press py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
              style="${examLongMobileTab === 'questions' ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,0.25);' : 'color:var(--muted);'}">
              📝 題目詳解 (${correctCount}/${allQs.length})
            </button>
            <button type="button" onclick="DTListening.setExamLongMobileTab('transcript')"
              class="btn-press py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
              style="${examLongMobileTab === 'transcript' ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,0.25);' : 'color:var(--muted);'}">
              📄 逐字稿與大意
            </button>
          </div>
        ` : ''}

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div class="${examLongSubmitted && examLongMobileTab === 'transcript' ? 'block' : 'hidden'} lg:block lg:col-span-7 lg:sticky lg:top-4">
            ${transcriptPanelHtml}
          </div>

          <div class="${!examLongSubmitted || examLongMobileTab === 'questions' ? 'block' : 'hidden'} lg:block lg:col-span-5 space-y-3">
            <div class="v5-card p-4 sm:p-5">
              ${questionsPanelHtml}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function clearExamLongNote() {
    examLongSentenceNote = null;
    render();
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

  function render() {
    const root = document.getElementById('view-listening');
    if (!root || root.classList.contains('hidden')) return;

    if (pack && pack._examLong && stage > 0) {
      root.innerHTML = renderExamLong();
      return;
    }

    if (!pack || stage === 0) {
      if (!setupMode) setupMode = C().getApiKey() ? 'ai' : 'quick';
      const curPace = C().getState().listeningPace || 'normal';
      const geminiTtsOn = V().isGeminiTTSEnabled();
      const paceRowHtml = `
        <div class="flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <div class="flex items-center gap-2">
            <span style="color: var(--muted);">語速偏好</span>
            <div class="inline-flex rounded-full bg-white/[0.05] p-1">
              ${[
                { id: 'slow', lbl: '清晰偏慢' },
                { id: 'normal', lbl: '自然常速' },
                { id: 'fast', lbl: '實戰微快' }
              ].map(p => `
                <button onclick="DTListening.setPace('${p.id}')" class="btn-press h-9 px-3 rounded-full text-[13px] font-medium whitespace-nowrap"
                  style="${curPace === p.id ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">${p.lbl}</button>
              `).join('')}
            </div>
          </div>
          <span class="px-3 h-8 inline-flex items-center rounded-full text-[12px] font-medium whitespace-nowrap"
            style="${geminiTtsOn ? 'background:var(--chunk-soft);color:var(--chunk-fg);' : 'background:rgba(255,255,255,0.06);color:var(--muted);'}">
            ${geminiTtsOn ? '✨ Gemini 3.8 真人多國口音' : '系統語音（設定 API Key 解鎖真人音質）'}
          </span>
        </div>
      `;

      const recentList = C().getRecentHistory('listening');
      const recentHtml = recentList.length ? `
        <div id="listen-history-section" class="v5-card p-4 sm:p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-1 text-[13px]">
            <span class="font-semibold inline-flex items-center gap-1.5" style="color:var(--fg-soft);">
              ${C().icon('history', 'w-4 h-4')}
              <span>精聽歷史紀錄（共 ${recentList.length} 篇）</span>
            </span>
            <span style="color:var(--muted);">已快取音檔不扣額度</span>
          </div>
          <div class="grid grid-cols-1 gap-2 text-[13px]">
            ${recentList.map(rec => `
              <div class="rounded-xl bg-white/[0.04] hover:bg-white/[0.07] transition px-3 py-2 flex items-center justify-between gap-2 ${rec.pinned ? 'ring-1 ring-amber-400/35' : ''}">
                <button onclick="DTListening.loadRecent('${C().escapeAttr(rec.id)}')" class="flex-1 min-w-0 text-left space-y-0.5 py-1 hover:opacity-95">
                  <div class="flex items-center gap-1.5 text-[12px]" style="color:var(--muted);">
                    <span>${C().escapeHtml(rec.track)} · ${C().escapeHtml(rec.level)}</span>
                    <span class="tabular-nums">${C().escapeHtml(rec.savedAt)}</span>
                    ${rec._examLong ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">🎧 長篇聽力</span>` : ''}
                    ${rec.hasAudio ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--success-bg);color:var(--success);">真人音質</span>` : ''}
                  </div>
                  <div class="font-semibold truncate" style="color:var(--fg);">${C().escapeHtml(rec.title)}</div>
                </button>
                <div class="flex items-center gap-0.5 shrink-0">
                  <button onclick="DTListening.togglePinRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-10 grid place-items-center rounded-xl"
                    style="color:${rec.pinned ? 'var(--warning)' : 'var(--muted)'};" title="${rec.pinned ? '取消置頂' : '置頂保留'}" aria-label="${rec.pinned ? '取消置頂' : '置頂保留'}">
                    ${rec.pinned ? C().icon('starFilled', 'w-4 h-4') : C().icon('star', 'w-4 h-4')}
                  </button>
                  <button onclick="DTListening.deleteRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-10 grid place-items-center rounded-xl"
                    style="color:var(--muted);" title="刪除此紀錄" aria-label="刪除此紀錄">${C().icon('trash', 'w-4 h-4')}</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : '';

      root.innerHTML = `
        <div class="${recentList.length ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start' : 'max-w-3xl mx-auto'}">
          <div class="v5-card p-5 sm:p-6 space-y-5 ${recentList.length ? 'lg:col-span-7' : ''}">
            <div class="space-y-1">
              <div class="text-[13px] font-medium" style="color: var(--muted);">多口音精聽 · 實戰與日常</div>
              <h2 class="text-xl font-bold text-balance">選擇今天的聽力練習</h2>
              <p class="text-[13px] sm:text-sm" style="color: var(--muted);">
                先看題 15 秒劃重點 → 一鏡到底實戰 → 逐段語感解析與選角揭曉
              </p>
            </div>

              <div class="space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[13px]">
                  <button onclick="DTListening.setTrack('TOEIC')" class="btn-press p-3.5 rounded-xl text-left space-y-1 transition"
                    style="${examTrack === 'TOEIC' ? 'background:var(--accent-soft);color:var(--fg);box-shadow:inset 0 0 0 1px rgba(167,139,250,0.4);' : 'background:rgba(255,255,255,0.04);color:var(--muted);'}">
                    <div class="font-bold text-sm" style="color:${examTrack === 'TOEIC' ? 'var(--accent-hover)' : 'var(--fg)'};">TOEIC Part 3–4</div>
                    <div>約 1 分鐘 · 看題 15 秒 · 3 題選擇</div>
                  </button>
                  <button onclick="DTListening.setTrack('IELTS')" class="btn-press p-3.5 rounded-xl text-left space-y-1 transition"
                    style="${examTrack === 'IELTS' ? 'background:var(--accent-soft);color:var(--fg);box-shadow:inset 0 0 0 1px rgba(167,139,250,0.4);' : 'background:rgba(255,255,255,0.04);color:var(--muted);'}">
                    <div class="font-bold text-sm" style="color:${examTrack === 'IELTS' ? 'var(--accent-hover)' : 'var(--fg)'};">IELTS Sec 3–4</div>
                    <div>3–4 分鐘 · 看題 25 秒 · 筆記填空</div>
                  </button>
                  <button onclick="DTListening.setTrack('CASUAL')" class="btn-press p-3.5 rounded-xl text-left space-y-1 transition"
                    style="${examTrack === 'CASUAL' ? 'background:var(--accent-soft);color:var(--fg);box-shadow:inset 0 0 0 1px rgba(167,139,250,0.4);' : 'background:rgba(255,255,255,0.04);color:var(--muted);'}">
                    <div class="font-bold text-sm" style="color:${examTrack === 'CASUAL' ? 'var(--accent-hover)' : 'var(--fg)'};">一般口語／Podcast</div>
                    <div>短中長自選 · 連音與片語聽寫</div>
                  </button>
                </div>

                ${examTrack === 'CASUAL' ? `
                  <div class="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <span style="color: var(--muted);">口語對話長度</span>
                    <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                      ${[
                        { id: 'short', lbl: '短 (~30s)' },
                        { id: 'medium', lbl: '中 (~60s)' },
                        { id: 'long', lbl: '長 (~2分)' }
                      ].map(len => `
                        <button onclick="DTListening.setCasualLength('${len.id}')" class="btn-press h-9 px-3 rounded-full text-[13px] font-medium"
                          style="${casualLength === len.id ? 'background:var(--card);color:var(--accent-hover);' : 'color:var(--muted);'}">${len.lbl}</button>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}

                <div class="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <div class="flex items-center gap-2">
                    <span style="color: var(--muted);">難度</span>
                    <div class="inline-flex rounded-full bg-white/[0.05] p-1">
                      ${['A2+','B1','B2','C1'].map(l => `
                        <button onclick="DTListening.setLevel('${l}')" class="btn-press h-9 px-3 rounded-full text-[13px] font-medium whitespace-nowrap"
                          style="${examLevel === l ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">${l}</button>
                      `).join('')}
                    </div>
                  </div>
                </div>

                ${(() => {
                  const hasKey = Boolean(C().getApiKey());
                  return `
                    ${!hasKey ? `
                      <div class="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]" style="background:var(--warning-bg);color:var(--warning);">
                        <span>🔒 尚未設定 Gemini API Key：主題與關鍵字客製出題需連線 AI 才能生成，請先設定 Key 或切回「快速開始」。</span>
                        <button onclick="DTApp.openDrawer()" class="btn-press h-8 px-3 rounded-lg font-semibold whitespace-nowrap" style="background:var(--card);color:var(--fg);">⚙ 前往設定</button>
                      </div>
                    ` : ''}

                    <details class="rounded-2xl p-3.5 border border-white/[0.06]" style="background:var(--elevated);">
                      <summary class="text-xs font-semibold cursor-pointer select-none flex items-center justify-between" style="color:var(--fg-soft);">
                        <span>⚙ 進階設定（語速／實戰模式／自訂靈感）</span>
                        <span class="text-[11px]" style="color:var(--muted);">點擊展開</span>
                      </summary>
                      <div class="pt-3 space-y-3">
                        <button onclick="DTListening.togglePracticeMode()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-medium"
                          style="${practicePauseMode ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:rgba(255,255,255,0.05);color:var(--muted);'}">
                          ${practicePauseMode ? '✓ 練習模式（可隨時暫停）' : '實戰模式（允許暫停 1 次）'}
                        </button>
                        ${paceRowHtml}
                        ${C().renderDiversityControls ? C().renderDiversityControls('listening') : ''}
                      </div>
                    </details>

                    ${genError ? C().renderApiErrorBanner(genError, {
                      onRetry: 'DTListening.generateExamListening()',
                      onHistory: recentList.length ? 'DTListening.scrollToHistory()' : ''
                    }) : ''}

                    ${hasKey ? (isGenerating ? `
                      <div class="rounded-2xl p-4 space-y-3 border border-white/[0.08]" style="background:var(--elevated);">
                        <div class="flex items-center justify-between gap-2">
                          <div class="flex items-center gap-2.5 min-w-0">
                            <span class="w-2 h-2 rounded-full animate-pulse shrink-0" style="background:var(--accent);"></span>
                            <span id="listen-gen-wait-text" class="text-sm font-medium truncate" style="color:var(--fg);">${C().escapeHtml(C().getWaitingStageText(genElapsedSec, 'listening'))}</span>
                          </div>
                          <span id="listen-gen-elapsed" class="text-xs font-mono tabular-nums shrink-0" style="color:var(--muted);">${genElapsedSec}s</span>
                        </div>
                        <div class="flex items-center justify-end">
                          <button id="btn-cancel-gen-listen" onclick="DTListening.cancelGeneration()"
                            class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]"
                            style="color: var(--fg-soft);">
                            ${C().icon('close', 'w-3.5 h-3.5')}
                            <span>取消生成</span>
                          </button>
                        </div>
                      </div>
                    ` : `
                      <button id="btn-gen-long-listen" onclick="DTListening.generateExamListening()"
                        class="btn-press w-full h-12 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
                        style="background: var(--accent); color: var(--accent-fg);">
                        ${C().icon('sparkles', 'w-4 h-4')}
                        <span>生成全新聽力對話與測驗</span>
                      </button>
                    `) : `
                      <button onclick="DTApp.openDrawer()"
                        class="btn-press w-full h-12 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
                        style="background: rgba(255,255,255,0.08); color: var(--fg);">
                        ${C().icon('key', 'w-4 h-4')}
                        <span>設定 Gemini API Key 後解鎖 AI 客製出題</span>
                      </button>
                    `}
                  `;
                })()}
              </div>
          </div>
          ${recentList.length ? `<div class="lg:col-span-5">${recentHtml}</div>` : ''}
        </div>
      `;
      return;
    }

    const topBar = `
      <div class="flex flex-wrap items-center justify-between gap-2.5 text-[13px] mb-4">
        <div class="flex items-center gap-2">
          <button onclick="DTListening.backToSetup()" class="btn-press h-10 px-3.5 rounded-xl font-semibold bg-white/[0.06] hover:bg-white/[0.1]"
            style="color: var(--fg);">← 返回選單</button>
          <button onclick="DTListening.restartPack()" class="btn-press h-10 px-3.5 rounded-xl font-medium bg-white/[0.04] hover:bg-white/[0.08]"
            style="color: var(--fg-soft);">重聽這篇</button>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="px-3 h-8 inline-flex items-center rounded-full bg-white/[0.06] text-[13px]" style="color: var(--muted);">
            ${pack.track === 'CASUAL' ? '一般口語' : C().escapeHtml(pack.track)} · ${C().escapeHtml(pack.level)}
          </span>
          ${pack.register_tone ? `
            <span class="px-3 py-1 rounded-full text-[12px] font-medium" style="background:var(--accent-soft);color:var(--accent-hover);">
              ${C().escapeHtml(pack.register_tone)}
            </span>
          ` : ''}
        </div>
      </div>
      ${(() => {
        const brief = pack._scene_brief || (pack._scene_card ? [pack._scene_card.relationship, pack._scene_card.friction_or_goal].filter(Boolean).join(' ｜ ') : '');
        return brief ? `<div class="mb-3 px-3 py-1.5 rounded-xl text-[12px]" style="background:var(--elevated);color:var(--muted);">🎭 ${C().escapeHtml(brief)}</div>` : '';
      })()}
    `;

    if (stage === 1) {
      root.innerHTML = topBar + renderStage1PreRead();
    } else if (stage === 2) {
      root.innerHTML = topBar + renderStage2OneTake();
    } else {
      const missionBarHtml = C().renderGrammarMissionBar ? C().renderGrammarMissionBar('DTListening.clearGrammarMission()') : '';
      root.innerHTML = (missionBarHtml ? `<div class="mb-3">${missionBarHtml}</div>` : '') + topBar + renderStage3Xray();
    }
  }

  function renderClickableStem(prefixKey, text, allowClick = true) {
    return String(text ?? '').split(/(\s+)/).map((tok, i) => {
      if (/^\s+$/.test(tok)) return tok;
      const k = `${prefixKey}_${i}`;
      const on = !!highlightedStems[k];
      if (!allowClick && !on) return C().escapeHtml(tok);
      return `<span ${allowClick ? `onclick="DTListening.toggleStemWord('${k}')"` : ''} class="${allowClick ? 'cursor-pointer' : ''} rounded px-0.5 transition-colors"
        style="${on ? 'background: var(--accent-soft); color: var(--accent); font-weight: 600;' : ''}">${C().escapeHtml(tok)}</span>`;
    }).join('');
  }

  /* Flat, high-contrast question block (preserves pre-read highlights during Stage 2 playback!) */
  function renderQuestionsBlock(interactiveAnswer, allowHighlight) {
    if (isMcQuestionPack(pack)) {
      return (pack.toeic_questions || []).map(q => `
        <div class="py-4 border-b last:border-b-0 space-y-2.5 text-left" style="border-color: var(--border);">
          <div class="font-en text-base md:text-[1.0625rem] font-semibold leading-[1.6] text-left" style="color: var(--fg);">
            <span class="tabular-nums mr-1.5 font-bold" style="color: var(--muted);">${C().escapeHtml(q.q_id)}</span>
            ${renderClickableStem(q.q_id, q.question, allowHighlight)}
          </div>
          <div class="divide-y" style="border-top: 1px solid var(--border); border-bottom: 1px solid var(--border);">
            ${q.options.map(opt => {
              const sel = userAnswers[q.q_id] === opt;
              return `<button ${interactiveAnswer ? '' : 'disabled'} onclick="DTListening.setAns('${C().escapeAttr(q.q_id)}','${C().escapeAttr(opt)}')"
                class="btn-press w-full text-left px-3 py-3 font-en text-[0.95rem] md:text-base leading-snug transition-colors"
                style="border-color: var(--border); ${sel ? 'background: var(--accent-soft); color: var(--accent); font-weight: 600;' : 'background: transparent; color: var(--fg-soft);'}">
                ${C().escapeHtml(opt)}
              </button>`;
            }).join('')}
          </div>
        </div>
      `).join('');
    }

    const notes = pack.ielts_notes || { topic_heading: pack.title, bullets: [] };
    return `
      <div class="py-2 space-y-4 text-left">
        <div class="font-en text-base md:text-[1.0625rem] font-bold" style="color: var(--fg);">${C().escapeHtml(notes.topic_heading)}</div>
        <ul class="space-y-4 text-base md:text-[1.0625rem] font-en leading-[1.7]" style="color: var(--fg-soft);">
          ${notes.bullets.map(b => `
            <li class="flex flex-wrap items-baseline gap-1.5">
              <span class="text-sm mr-1" style="color:var(--muted);">•</span>
              <span>${renderClickableStem(b.b_id + '_p', b.prefix, allowHighlight)}</span>
              ${interactiveAnswer
                ? `<input type="text" value="${C().escapeAttr(userAnswers[b.b_id] || '')}" oninput="DTListening.setAns('${C().escapeAttr(b.b_id)}', this.value)"
                     placeholder="${C().escapeAttr(b.b_id)}" class="cloze-input font-en text-[0.9375rem] md:text-base mx-1" />`
                : `<span class="px-2 py-0.5 rounded-md text-sm mx-1 border" style="border-color:var(--border-strong);color:var(--fg);">[ ${C().escapeHtml(b.b_id)} ]</span>`
              }
              <span>${renderClickableStem(b.b_id + '_s', b.suffix, allowHighlight)}</span>
            </li>
          `).join('')}
        </ul>
      </div>
    `;
  }

  function getRemainingTtsCount() {
    return V().getRemainingTtsCount ? V().getRemainingTtsCount() : 0;
  }

  function renderUpgradeAudioBtn() {
    const speakerKeys = Object.keys(pack?.speakers || {});
    if (speakerKeys.length !== 2 || (pack?.segments || []).length < 2) return '';
    if (isGeminiCached) {
      return `<span class="inline-flex items-center gap-1.5 text-[12px] font-semibold whitespace-nowrap" style="color:var(--success);">${C().icon('check', 'w-3.5 h-3.5')}<span>真人音質已就緒（重播 0 額度）</span></span>`;
    }
    if (!C().getApiKey()) return '';
    if (!V().isGeminiTTSEnabled('listening')) {
      return `<span class="text-[12px] font-medium whitespace-nowrap" style="color:var(--muted);">今日真人額度已用盡（系統語音）</span>`;
    }
    const rem = getRemainingTtsCount();
    if (isUpgradingAudio) {
      return `
        <div class="inline-flex items-center gap-2">
          <span id="btn-listen-tts-upgrade" class="text-[12px] font-medium whitespace-nowrap" style="color:var(--accent-hover);">生成真人音軌中 ${ttsElapsedSec}s</span>
          <button id="btn-listen-tts-cancel" onclick="DTListening.cancelTtsUpgrade()"
            class="btn-press text-[12px] font-semibold whitespace-nowrap hover:underline"
            style="color:var(--error);">取消</button>
        </div>
      `;
    }
    return `
      <button id="btn-listen-tts-upgrade" onclick="DTListening.upgradeToGeminiAudio()"
        class="btn-press h-8 px-2 rounded-lg text-[12px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 hover:bg-white/[0.06] transition-colors"
        style="color:var(--accent-hover);">
        ${C().icon('sparkles', 'w-3.5 h-3.5')}
        <span>升級真人語音 (剩 ${rem} 次)</span>
      </button>
    `;
  }

  function renderTtsErrorBanner() {
    if (!ttsError) return '';
    return C().renderApiErrorBanner(ttsError, {
      onRetry: 'DTListening.upgradeToGeminiAudio()',
      onFallback: 'DTListening.startStage2Playback(false)',
      fallbackLabel: '改用系統語音'
    });
  }

  function renderStage1PreRead() {
    const pct = Math.max(0, Math.round((preCountdown / Math.max(1, preTotalSec)) * 100));
    const canGemini = V().isGeminiTTSEnabled('listening');
    const rem = getRemainingTtsCount();
    const castPreview = Object.values(pack.speakers || {}).map(sp => sp.casting?.accent_label || sp.accent_label || '🌐').join(' × ');
    return `
      <div class="space-y-2.5 sm:space-y-4">
        <div class="v5-card overflow-hidden">
          <!-- Thin shrinking countdown progress bar -->
          <div class="w-full h-1" style="background: var(--elevated);">
            <div id="pre-read-bar" class="h-full transition-all duration-1000 ease-linear" style="width: ${pct}%; background: var(--accent);"></div>
          </div>

          <div class="p-3.5 sm:p-6 space-y-2.5 sm:space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
              <div class="space-y-0.5 min-w-0">
                <div class="text-xs sm:text-[13px] flex items-center gap-1.5 flex-wrap" style="color: var(--muted);">
                  <span>先看題 · <span id="pre-read-sec" class="tabular-nums font-semibold" style="color: var(--fg);">${preCountdown}</span>s</span>
                  ${castPreview ? `<span>· ${C().escapeHtml(castPreview)}</span>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="font-en text-base sm:text-xl font-bold text-left leading-snug line-clamp-2" style="color: var(--fg);">${C().escapeHtml(pack.title)}</h2>
                  ${C().renderFallbackBadge?.(pack) || ''}
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                ${isGeminiCached ? `
                  <button onclick="DTListening.startStage2Playback(true)" class="btn-press h-9 sm:h-10 px-3 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5"
                    style="background: var(--accent); color: var(--accent-fg);">
                    ${C().icon('play', 'w-3.5 h-3.5')}
                    <span>播放真人版（0 額度）</span>
                  </button>
                ` : `
                  <button onclick="DTListening.startStage2Playback(false)" class="btn-press h-9 sm:h-10 px-3 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]"
                    style="color: var(--fg);">
                    ${C().icon('play', 'w-3.5 h-3.5')}
                    <span>開始播放</span>
                  </button>
                  ${canGemini ? `
                    <button onclick="DTListening.startStage2Playback(true)" class="btn-press h-9 sm:h-10 px-3 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5"
                      style="background: var(--accent); color: var(--accent-fg);">
                      ${C().icon('sparkles', 'w-3.5 h-3.5')}
                      <span>真人音質 (剩 ${rem})</span>
                    </button>
                  ` : ''}
                `}
              </div>
            </div>
            <div>
              <div class="hidden sm:flex flex-wrap items-center gap-1.5 mb-3">
                <span class="text-[11px] font-medium mr-1" style="color:var(--muted);">考點預判：</span>
                ${['人/身分', '時間/數字', '原因/動作', '轉折結果'].map(tag => {
                  const on = !!stage1Predictions[tag];
                  return `<button onclick="DTListening.togglePrediction('${C().escapeAttr(tag)}')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors"
                    style="${on ? 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);' : 'background:var(--elevated);color:var(--muted);border:1px solid transparent;'}">${C().escapeHtml(tag)}</button>`;
                }).join('')}
              </div>
              ${renderQuestionsBlock(false, true)}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderStage2OneTake() {
    const canPause = practicePauseMode || pauseUsedCount < 1 || isPaused;
    const pct = Math.max(4, Math.round(((currentSegIdx || 1) / Math.max(1, totalSegs)) * 100));
    return `
      <div class="space-y-4">
        <div class="v5-card p-5 sm:p-6 space-y-4">
          <!-- Scheme B Two-Layer Playback Control Card (Zero-shift fixed min-height) -->
          <div class="rounded-2xl overflow-hidden border border-white/[0.06]" style="background:var(--elevated);">
            <div class="relative min-h-[68px] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div class="min-w-0 flex items-center gap-2.5">
                <span class="w-2.5 h-2.5 rounded-full shrink-0 ${isPaused ? '' : 'animate-pulse'}"
                  style="background:${isPaused ? 'var(--muted)' : 'var(--accent)'};"></span>
                <div class="min-w-0 flex-1">
                  <div id="listen-seg-progress" class="tabular-nums text-xs font-semibold truncate" style="color: var(--fg);">
                    ${isPaused ? `已暫停 · 第 ${currentSegIdx || 1} / ${totalSegs} 段` : `播放中：第 ${currentSegIdx || 1} / ${totalSegs} 段`}
                  </div>
                  <div class="text-[11px] truncate" style="color:var(--muted);">
                    ${useGeminiAudio ? '真人雙人音檔' : '系統語音'} · ${practicePauseMode ? '練習模式' : '實戰模式'}
                  </div>
                </div>
              </div>
              <div class="flex items-center justify-end gap-1.5 shrink-0">
                <button id="btn-listen-pause" onclick="DTListening.togglePauseStage2()" ${canPause ? '' : 'disabled'}
                  class="btn-press h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40"
                  style="${isPaused ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--card);color:var(--fg);border:1px solid rgba(255,255,255,0.1);'}">
                  ${isPaused
                    ? `${C().icon('play', 'w-3.5 h-3.5')}<span>繼續</span>`
                    : `${C().icon('pause', 'w-3.5 h-3.5')}<span>${practicePauseMode ? '暫停' : '暫停 (1次)'}</span>`}
                </button>
                <button onclick="DTListening.startStage2Playback()" title="重頭來過" aria-label="重頭來過"
                  class="btn-press w-9 h-9 rounded-xl inline-flex items-center justify-center bg-white/[0.05] hover:bg-white/[0.1]"
                  style="color: var(--muted);">
                  ${C().icon('reset', 'w-4 h-4')}
                </button>
                <button onclick="DTListening.submitStage2()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                  style="background: var(--accent); color: var(--accent-fg);">交卷對答案</button>
              </div>
              <div class="absolute bottom-0 left-0 right-0 h-[2px] bg-white/[0.06]">
                <div id="listen-seg-bar" class="h-full transition-all duration-300" style="width: ${pct}%; background: var(--accent);"></div>
              </div>
            </div>

            <!-- Lower Auxiliary Toolbar -->
            <div class="px-3.5 py-2 flex items-center justify-between gap-2" style="border-top: 1px solid rgba(255,255,255,0.06);">
              <span class="text-[11px]" style="color:var(--muted);">一鏡到底作答中</span>
              ${renderUpgradeAudioBtn()}
            </div>
          </div>

          ${renderTtsErrorBanner()}

          <div>${renderQuestionsBlock(true, false)}</div>
        </div>
      </div>
    `;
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

  function renderStage3Xray() {
    const speakers = pack.speakers || {};
    const pace = getPaceSpec();
    const showGeminiCast = Boolean((useGeminiAudio || isGeminiCached) && V().isGeminiTTSEnabled('listening'));
    const speakerBadges = Object.values(speakers).map(sp => {
      const cast = sp.casting;
      if (!showGeminiCast || !cast) {
        return `
          <div class="v5-elevated px-3 py-2 text-xs space-y-1 flex-1 min-w-[200px]">
            <div class="flex items-center justify-between gap-1.5">
              <span class="font-bold" style="color:var(--fg);">${C().escapeHtml(cast?.accent_label || sp.accent_label || '🌐')} · ${C().escapeHtml(sp.name)}</span>
              <span class="text-[11px]" style="color:var(--muted);">${cast?.genderLabel ? `${C().escapeHtml(cast.genderLabel)} · ` : ''}系統語音 (${C().escapeHtml(cast?.accent || sp.accent || 'en-US')})</span>
            </div>
          </div>
        `;
      }
      return `
        <div class="v5-elevated px-3 py-2 text-xs space-y-1 flex-1 min-w-[200px]">
          <div class="flex items-center justify-between gap-1.5">
            <span class="font-bold" style="color:var(--fg);">${C().escapeHtml(cast.accent_label)} · ${C().escapeHtml(sp.name)}</span>
            <span class="text-[11px]" style="color:var(--accent);">${cast.age}歲 · ${C().escapeHtml(cast.genderLabel || '')} · ${C().escapeHtml(cast.role)}</span>
          </div>
          <div class="flex flex-wrap gap-1 text-[11px]" style="color:var(--muted);">
            <span class="px-1.5 py-0.5 rounded font-mono" style="background:var(--card);">${C().escapeHtml(cast.voiceName || '')}${cast.textureLabel ? ` (${C().escapeHtml(cast.textureLabel)})` : ''}</span>
            <span class="px-1.5 py-0.5 rounded" style="background:var(--card);">語速：${C().escapeHtml(cast.paceLabel)}</span>
            <span class="px-1.5 py-0.5 rounded" style="background:var(--card);">咬字：${C().escapeHtml(cast.clarityLabel)}</span>
          </div>
        </div>
      `;
    }).join('');

    // Score calculation
    let correct = 0, total = 0, resultsHtml = '';
    if (isMcQuestionPack(pack)) {
      const qs = pack.toeic_questions || [];
      total = qs.length;
      resultsHtml = qs.map(q => {
        const ok = userAnswers[q.q_id] === q.answer;
        if (ok) correct++;
        return `
          <div class="v5-elevated p-3 space-y-1 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-en font-semibold">${C().escapeHtml(q.q_id)}. ${C().escapeHtml(q.question)}</span>
              <span class="font-bold shrink-0" style="color: ${ok ? 'var(--success)' : 'var(--error)'};">${ok ? '✓ 對' : '✕ 錯'}</span>
            </div>
            <div class="font-en" style="color: var(--muted);">你的答案：${C().escapeHtml(userAnswers[q.q_id] || '未作答')} ｜ 正解：<strong style="color:var(--success);">${C().escapeHtml(q.answer)}</strong></div>
          </div>
        `;
      }).join('');
    } else {
      const bullets = pack.ielts_notes?.bullets || [];
      total = bullets.length;
      resultsHtml = bullets.map(b => {
        const ok = isNoteAnswerCorrect(b, userAnswers[b.b_id]);
        if (ok) correct++;
        return `
          <div class="v5-elevated p-3 space-y-1 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-mono font-semibold">${C().escapeHtml(b.b_id)}</span>
              <span class="font-bold" style="color: ${ok ? 'var(--success)' : 'var(--error)'};">${ok ? '✓ 對' : '✕ 錯'}</span>
            </div>
            <div class="font-en">${C().escapeHtml(b.prefix)}<strong style="color:${ok ? 'var(--success)' : 'var(--error)'};">[${C().escapeHtml(userAnswers[b.b_id] || '空白')} → ${C().escapeHtml(b.blank_answer)}]</strong>${C().escapeHtml(b.suffix)}</div>
          </div>
        `;
      }).join('');
    }

    const highlights = pack.xray_highlights || [];
    const speakerKeys = Object.keys(speakers);
    const signpostCount = highlights.filter(h => h.type === 'signpost').length;
    const trapCount = highlights.filter(h => h.type === 'trap').length;
    const paraphraseCount = highlights.filter(h => h.type === 'paraphrase').length;

    const savedNormKeys = new Set((C().getState().words || []).map(w => w.normKey));
    const teacherSegIds = new Set(
      highlights
        .filter(h => h.type === 'paraphrase' || h.type === 'trap')
        .map(h => h.seg_id)
    );
    const teacherSegs = (pack.segments || []).filter(seg => teacherSegIds.has(seg.seg_id));

    const segmentsHtml = (pack.segments || []).map((seg) => {
      const spk = speakers[seg.speaker] || { name: seg.speaker, accent: 'en-US', accent_label: '🇺🇸' };
      const segAccentLabel = (showGeminiCast && spk.casting?.accent_label) ? spk.casting.accent_label : (spk.accent_label || '');
      const isPlayingThis = playingSegId === seg.seg_id;
      const isTeacherPick = teacherSegIds.has(seg.seg_id);
      const isSaved = savedNormKeys.has(C().normalizeKey(seg.text));
      let segHtml = C().escapeHtml(seg.text);
      const segHls = highlights.filter(h => h.seg_id === seg.seg_id);
      const fallbackCards = [];

      segHls.forEach(h => {
        if (h.type === 'signpost' && !showSignpost) return;
        if (h.type === 'trap' && !showTrap) return;
        if (h.type === 'paraphrase' && !showParaphrase) return;
        const styleMap = {
          signpost: 'background: var(--warning-bg); border-bottom: 2px solid var(--warning);',
          trap: 'background: var(--error-bg); border-bottom: 2px solid var(--error);',
          paraphrase: 'background: var(--success-bg); border-bottom: 2px solid var(--success);'
        };
        const escQ = C().escapeHtml(h.exact_quote || '');
        if (escQ && segHtml.includes(escQ)) {
          segHtml = segHtml.replace(escQ, `<mark class="px-1 rounded" style="${styleMap[h.type] || ''} color: var(--fg);">${escQ}</mark>`);
        }
        fallbackCards.push(h);
      });

      const isRevealed = revealedSegs.has(seg.seg_id);
      const diagDone = segDiagDone[seg.seg_id];
      const segLast = segLastRate[seg.seg_id];
      const isInsightOpen = expandedInsights.has(seg.seg_id);
      const segVocabList = Array.isArray(seg.segment_vocab) ? seg.segment_vocab : [];
      const activeVocabIdx = typeof selectedSegVocab[seg.seg_id] === 'number' ? selectedSegVocab[seg.seg_id] : 0;
      const pronBreakdown = String(seg.pronunciation_breakdown || '').trim();
      const portablePat = (seg.portable_pattern && typeof seg.portable_pattern === 'object') ? seg.portable_pattern : null;

      // Legacy fallback arrays
      const colNuances = Array.isArray(seg.colloquial_nuances) ? seg.colloquial_nuances : [];
      const domVocab = Array.isArray(seg.domain_vocab) ? seg.domain_vocab : [];
      const pracPatterns = Array.isArray(seg.practical_patterns) ? seg.practical_patterns : [];

      const pills = segVocabList.length
        ? segVocabList.map((v, i) => ({ label: v.word, idx: i }))
        : (Array.isArray(seg.key_pills) && seg.key_pills.length
          ? seg.key_pills.map((p, i) => ({ label: p, idx: i }))
          : segHls.map((h, i) => ({ label: h.exact_quote, idx: i })).filter(x => x.label).slice(0, 3));

      const hasRichInsights = Boolean(pronBreakdown || segVocabList.length || portablePat || colNuances.length || domVocab.length || pracPatterns.length || fallbackCards.length);

      const segRateVal = segLast || 1.0;
      const canSaveSeg = Boolean(isTeacherPick || portablePat || diagDone === 'revealed' || isSaved);
      const hasSegZh = Boolean(String(seg.zh || '').trim());
      const isZhOpen = zhRevealedSegs.has(seg.seg_id);
      return `
        <div data-seg-id="${C().escapeAttr(seg.seg_id)}" data-teacher-pick="${isTeacherPick ? '1' : '0'}" class="v5-elevated p-4 sm:p-5 space-y-3 transition-colors"
          style="${isPlayingThis ? 'border-left: 3px solid var(--accent); background: var(--card);' : (isTeacherPick ? 'border-left: 3px solid var(--warning);' : 'border-left: 3px solid transparent;')}">
          <div class="flex flex-wrap items-center justify-between gap-2 text-[0.84375rem]">
            <div class="flex flex-wrap items-center gap-2 min-w-0">
              <span class="font-semibold truncate">${C().escapeHtml(segAccentLabel)} ${C().escapeHtml(spk.name)}</span>
              ${isTeacherPick ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap" style="background:var(--warning-bg);color:var(--warning);">✨ 必收重點</span>` : ''}
              ${diagDone ? `<span class="px-2 py-0.5 rounded-md text-[10.5px] font-semibold whitespace-nowrap" style="background:${diagDone === 'understood' ? 'var(--success-bg)' : 'var(--accent-soft)'};color:${diagDone === 'understood' ? 'var(--success)' : 'var(--accent-hover)'};">${diagDone === 'understood' ? '✓ 已聽懂' : '已記錄弱項'}</span>` : ''}
              <span class="seg-playing-badge inline-flex items-center gap-1 text-xs font-medium ${isPlayingThis ? '' : 'hidden'}" style="color:var(--accent);"><span class="eq-bars"><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span></span>播放中</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button onclick="${isPlayingThis ? `DTListening.replaySegment('${C().escapeAttr(seg.seg_id)}')` : `DTListening.playSegRate('${C().escapeAttr(seg.seg_id)}', ${segRateVal})`}"
                class="seg-replay-btn btn-press h-8 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1"
                style="${isPlayingThis ? 'background: var(--accent); color: var(--accent-fg);' : 'background: var(--card); color: var(--accent);'}">
                ${isPlayingThis ? `${C().icon('reset', 'w-3.5 h-3.5')}<span>停止</span>` : `${C().icon('play', 'w-3.5 h-3.5')}<span>播放</span>`}
              </button>
              <button onclick="DTListening.cycleSegRate('${C().escapeAttr(seg.seg_id)}')"
                class="btn-press h-8 px-2 rounded-lg text-[11px] font-mono font-semibold whitespace-nowrap"
                style="background:var(--card);color:var(--fg-soft);" title="切換語速">${segRateVal}x</button>
              <button onclick="DTListening.markSegUnderstood('${C().escapeAttr(seg.seg_id)}')"
                class="btn-press h-8 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap"
                style="background:var(--success-bg);color:var(--success);">✓ 聽懂了</button>
              <button onclick="DTListening.revealSegment('${C().escapeAttr(seg.seg_id)}', ${isRevealed ? 'true' : 'false'})"
                class="btn-press h-8 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap"
                style="background:${isRevealed ? 'var(--accent-soft)' : 'var(--card)'};color:var(--accent-hover);">👁 ${isRevealed ? '收合' : '逐字稿'}</button>
            </div>
          </div>

          ${pills.length ? `
            <div class="flex flex-wrap items-center gap-1.5">
              ${pills.map(p => {
                const isActivePill = isInsightOpen && activeVocabIdx === p.idx;
                return `<button type="button" onclick="DTListening.selectSegVocab('${C().escapeAttr(seg.seg_id)}', ${p.idx})" class="px-2.5 py-0.5 rounded-full text-[11px] font-en font-medium transition hover:opacity-90" style="background:${isActivePill ? 'var(--accent-soft)' : 'var(--card)'};color:${isActivePill ? 'var(--accent)' : 'var(--accent-hover)'};border:1px solid ${isActivePill ? 'var(--accent)' : 'rgba(255,255,255,0.08)'};">${C().escapeHtml(p.label)}</button>`;
              }).join('')}
            </div>
          ` : ''}

          ${isRevealed ? `
            <p class="font-en text-base md:text-[1.0625rem] leading-[1.7]">${segHtml}</p>
            ${(hasSegZh || hasRichInsights || canSaveSeg) ? `
              <div class="space-y-2 pt-0.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  ${hasSegZh ? `
                    <button type="button" onclick="DTListening.toggleSegZh('${C().escapeAttr(seg.seg_id)}')"
                      class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                      style="background:${isZhOpen ? 'var(--accent-soft)' : 'var(--card)'};color:${isZhOpen ? 'var(--accent-hover)' : 'var(--muted)'};">
                      ${isZhOpen ? '隱藏中譯' : '顯示中譯'}
                    </button>
                  ` : ''}
                  ${hasRichInsights ? `
                    <button type="button" onclick="DTListening.toggleSegInsight('${C().escapeAttr(seg.seg_id)}')"
                      class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                      style="background:${isInsightOpen ? 'var(--accent-soft)' : 'var(--card)'};color:${isInsightOpen ? 'var(--accent-hover)' : 'var(--fg-soft)'};">
                      ${isInsightOpen ? '收合解析' : '💡 深度解析'}
                    </button>
                  ` : ''}
                  ${canSaveSeg ? `
                    <button type="button" onclick="DTListening.saveSegmentToSRS('${C().escapeAttr(seg.seg_id)}')"
                      class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                      style="background:${isSaved ? 'var(--success-bg)' : 'var(--card)'};color:${isSaved ? 'var(--success)' : 'var(--fg-soft)'};">
                      ${isSaved ? '✓ 已收這句' : '+ 收藏此句'}
                    </button>
                  ` : ''}
                  ${seg.text && C().shadowCheckSentence ? `
                    <button type="button" onclick="DTCore.shadowCheckSentence(this, '${C().escapeAttr(seg.text)}')"
                      class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                      style="background:var(--card);color:var(--accent-hover);">
                      🎙️ 跟讀
                    </button>
                  ` : ''}
                </div>
                ${(hasSegZh && isZhOpen) ? `<p class="font-zh text-sm leading-relaxed pl-2.5 border-l-2" style="color:var(--fg-soft);border-color:var(--border-strong);">${C().escapeHtml(String(seg.zh).trim())}</p>` : ''}
              </div>
            ` : ''}
          ` : ''}

          ${isInsightOpen && hasRichInsights ? `
            <div class="p-3.5 rounded-xl space-y-3.5 border border-white/[0.08] text-xs" style="background:var(--card);">
              ${pronBreakdown ? `
                <div class="space-y-1">
                  <div class="font-bold" style="color:var(--warning);">🎧 連音與口音聽感拆解</div>
                  <div class="font-zh leading-relaxed pl-2 border-l-2 border-amber-400/50" style="color:var(--fg-soft);">${C().escapeHtml(pronBreakdown)}</div>
                </div>
              ` : ''}
              ${segVocabList.length ? `
                <div class="space-y-2">
                  <div class="font-bold" style="color:var(--accent-hover);">💎 道地詞彙與平替對照</div>
                  ${segVocabList.map((v, vIdx) => {
                    const savedIdiom = C().hasIdiomVaultItem?.(v.word);
                    const famBadge = v.is_familiar_reappearance ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--warning-bg);color:var(--warning);">✨ 熟面孔重現</span>` : '';
                    const saveBtn = `<button type="button" onclick="DTListening.saveSegVocabToIdiomVault('${C().escapeAttr(seg.seg_id)}', ${vIdx})" class="btn-press px-2 py-0.5 rounded-lg text-[10.5px] font-semibold whitespace-nowrap" style="${savedIdiom ? 'background:var(--success-bg);color:var(--success);' : 'background:var(--warning-bg);color:var(--warning);'}">${savedIdiom ? '✓ 已收語塊' : '+ 收藏至口語語塊'}</button>`;
                    return `
                      <div class="rounded-xl transition-all" style="${vIdx === activeVocabIdx ? 'outline:1.5px solid var(--accent);' : ''}">
                        ${C().renderVocabCard ? C().renderVocabCard(v, { compact: true, headerRightHtml: `${famBadge}${saveBtn}` }) : `<div class="p-2">${C().escapeHtml(v.word)} — ${C().escapeHtml(v.zh_def)}</div>`}
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : ''}
              ${portablePat ? (() => {
                const patSaved = C().hasGrammarVaultItem?.(portablePat.formula || seg.text);
                const patBtn = `<button type="button" onclick="DTListening.savePatternToGrammarVault('${C().escapeAttr(seg.seg_id)}')" class="btn-press px-2 py-0.5 rounded-lg text-[10.5px] font-semibold whitespace-nowrap" style="${patSaved ? 'background:var(--success-bg);color:var(--success);' : 'background:var(--accent-soft);color:var(--accent-hover);'}">${patSaved ? '✓ 已收句型' : '+ 收藏此句型'}</button>`;
                const segNodeId = portablePat.grammar_node_id || (pack.grammar_ids || [])[0] || '';
                const nodeBadges = segNodeId && C().renderGrammarNodeBadges ? C().renderGrammarNodeBadges([segNodeId]) : '';
                const p5Quiz = seg.part5_quiz && Array.isArray(seg.part5_quiz.options) ? seg.part5_quiz : null;
                const p5St = part5MicroQuizState[seg.seg_id] || null;
                return `
                  <div class="space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-1.5">
                      <div class="font-bold" style="color:var(--sage);">🗣️ 萬用口說句型遷移</div>
                      ${nodeBadges}
                    </div>
                    ${C().renderGrammarPatternCard ? C().renderGrammarPatternCard(portablePat, { headerRightHtml: patBtn }) : `<div class="font-en">${C().escapeHtml(portablePat.formula || '')}</div>`}
                    ${p5Quiz ? `
                      <div class="rounded-xl p-3 space-y-2 text-xs" style="background:var(--card);border:1px solid var(--border);">
                        <div class="font-semibold" style="color:var(--info);">🎯 多益 Part 5 風格微測驗</div>
                        <div class="font-en" style="color:var(--fg-soft);">${C().escapeHtml(p5Quiz.question)}</div>
                        <div class="grid grid-cols-2 gap-1.5">
                          ${p5Quiz.options.map(opt => {
                            const answered = Boolean(p5St);
                            const isPicked = p5St?.picked === opt;
                            const isAns = opt === p5Quiz.answer;
                            let st = 'background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);';
                            if (answered) {
                              if (isAns) st = 'background:var(--success-bg);color:var(--success);border:1px solid var(--success);';
                              else if (isPicked) st = 'background:var(--error-bg);color:var(--error);border:1px solid var(--error);';
                            }
                            return `<button type="button" onclick="DTListening.answerPart5MicroQuiz('${C().escapeAttr(seg.seg_id)}','${C().escapeAttr(opt)}','${C().escapeAttr(p5Quiz.answer)}','${C().escapeAttr(segNodeId)}')" class="btn-press py-1.5 px-2.5 rounded-lg font-en text-left text-xs" style="${st}">${C().escapeHtml(opt)}</button>`;
                          }).join('')}
                        </div>
                        ${p5St ? `<div class="font-zh text-[11px]" style="color:${p5St.correct ? 'var(--success)' : 'var(--error)'};">${p5St.correct ? '✓ 答對！已推進文法地圖實戰輸入。' : '✕ 答錯，已標記為 🔥 實戰盲區。'}${C().escapeHtml(p5Quiz.tip || '')}</div>` : ''}
                      </div>
                    ` : ''}
                  </div>
                `;
              })() : ''}
              ${!pronBreakdown && !segVocabList.length && !portablePat ? `
                ${colNuances.length ? `
                  <div class="space-y-1.5">
                    <div class="font-bold" style="color:var(--warning);">🗣️ 道地口語亮點</div>
                    ${colNuances.map(c => `
                      <div class="pl-2 border-l-2 border-amber-400/50 space-y-0.5">
                        <div><span class="font-en font-semibold" style="color:var(--fg);">${C().escapeHtml(c.phrase || '')}</span> ${c.textbook_alt ? `<span class="text-[11px]" style="color:var(--muted);">（教科書寫法：${C().escapeHtml(c.textbook_alt)}）</span>` : ''}</div>
                        <div class="font-zh" style="color:var(--fg-soft);">${C().escapeHtml(c.nuance_zh || '')}</div>
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
                ${domVocab.length ? `
                  <div class="space-y-2">
                    <div class="font-bold" style="color:var(--accent-hover);">💎 道地詞彙與平替對照</div>
                    ${domVocab.map(v => C().renderVocabCard ? C().renderVocabCard({
                      word: v.word, pos: v.pos || '', level: v.level || pack.level || 'B2',
                      zh_def: v.meaning_zh || v.zh_def || '',
                      register_contrast: v.casual_alt ? `日常口語平替：${v.casual_alt}` : (v.register_contrast || '')
                    }, { compact: true }) : '').join('')}
                  </div>
                ` : ''}
                ${pracPatterns.length ? `
                  <div class="space-y-2">
                    <div class="font-bold" style="color:var(--sage);">🗣️ 萬用口說句型遷移</div>
                    ${pracPatterns.map(p => C().renderGrammarPatternCard ? C().renderGrammarPatternCard({
                      formula: p.pattern || '', portable_examples: p.examples || []
                    }) : '').join('')}
                  </div>
                ` : ''}
                ${!colNuances.length && !domVocab.length && !pracPatterns.length && fallbackCards.length ? `
                  <div class="space-y-1.5">
                    <div class="font-bold" style="color:var(--accent-hover);">💡 考點與語感解析</div>
                    ${fallbackCards.map(fc => `<div class="font-zh" style="color:var(--fg-soft);">${C().escapeHtml(fc.note_zh)}</div>`).join('')}
                  </div>
                ` : ''}
              ` : ''}
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="v5-card p-5 space-y-4 lg:col-span-5 lg:sticky lg:top-20">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-xs font-mono uppercase" style="color: var(--success);">逐段複盤</div>
              <h2 class="text-base font-bold mt-0.5">答對 ${correct} / ${total} 題 · ${showGeminiCast ? '口音揭曉' : '角色與解答'}</h2>
              ${pack.register_tone ? `
                <div class="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium"
                  style="background:var(--accent-soft);color:var(--accent-hover);">
                  ${C().escapeHtml(pack.register_tone)}
                </div>
              ` : ''}
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              ${renderUpgradeAudioBtn()}
              ${showGeminiCast ? `<button onclick="DTListening.rerollCasting()" class="btn-press h-9 px-3 rounded-xl text-[12px] font-semibold bg-white/[0.05] inline-flex items-center gap-1.5" style="color: var(--fg-soft);">${C().icon('shuffle', 'w-3.5 h-3.5')}<span>重骰選角</span></button>` : ''}
              <button onclick="DTListening.restartPack()" class="btn-press h-9 px-3 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1.5"
                style="background: var(--accent-soft); color: var(--accent-hover);">${C().icon('refresh', 'w-3.5 h-3.5')}<span>重聽</span></button>
              <button onclick="DTListening.backToSetup()" class="btn-press h-9 px-3 rounded-xl text-[12px] bg-white/[0.05]">生成新篇／返回</button>
            </div>
          </div>

          ${renderTtsErrorBanner()}

          <div class="flex flex-wrap gap-1.5">${speakerBadges}</div>
          ${(pack.sources || []).length ? `
            <div class="text-[11px] flex flex-wrap items-center gap-1.5" style="color:var(--muted);">
              <span>📰 取材新聞：</span>
              ${pack.sources.map(src => `<a href="${C().escapeAttr(src.uri)}" target="_blank" rel="noopener" class="underline hover:opacity-80 truncate max-w-[220px]" style="color:var(--accent);">${C().escapeHtml(src.title)}</a>`).join(' · ')}
            </div>
          ` : ''}
          <div class="space-y-2">${resultsHtml}</div>
        </div>

        <div class="v5-card p-5 space-y-4 lg:col-span-7">
          ${(() => {
            const usesCount = Array.isArray(pack.real_life_uses) ? pack.real_life_uses.length : 0;
            const segsCount = (pack.segments || []).length;
            const isPackA2Plus = pack?.level === 'A2+';
            const s3Tabs = isPackA2Plus
              ? [
                  { id: 'segments', lbl: `逐段精聽 (${segsCount})` },
                  { id: 'reallife', lbl: `實戰接話${usesCount ? ` (${usesCount})` : ''}` }
                ]
              : [
                  { id: 'segments', lbl: `逐段診斷 (${segsCount})` },
                  { id: 'dictation', lbl: '關鍵連音填空' },
                  { id: 'reallife', lbl: `實戰接話${usesCount ? ` (${usesCount})` : ''}` }
                ];
            if (isPackA2Plus && stage3SubTab === 'dictation') stage3SubTab = 'segments';
            return `
              <div class="grid ${isPackA2Plus ? 'grid-cols-2' : 'grid-cols-3'} gap-1 p-1 rounded-2xl" style="background:var(--elevated);">
                ${s3Tabs.map(tb => `
                  <button onclick="DTListening.setStage3SubTab('${tb.id}')" class="btn-press py-2 px-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap"
                    style="${stage3SubTab === tb.id ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 4px rgba(0,0,0,0.25);' : 'color:var(--muted);'}">
                    ${tb.lbl}
                  </button>
                `).join('')}
              </div>
            `;
          })()}

          ${stage3SubTab === 'segments' ? `
            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <h3 class="text-sm font-bold">逐段語感解析</h3>
                  <button onclick="DTListening.toggleAllSegs()" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/[0.05] hover:bg-white/[0.1]" style="color:var(--fg-soft);">
                    ${revealedSegs.size >= (pack.segments || []).length ? '全部遮蔽' : '全部揭曉'}
                  </button>
                </div>
                <div class="flex flex-wrap gap-1.5 text-xs">
                  <button onclick="DTListening.toggleHl('signpost')" class="btn-press px-2.5 py-1 rounded-xl tabular-nums whitespace-nowrap"
                    style="${showSignpost ? 'background:var(--warning-bg);color:var(--warning);' : 'background:var(--elevated);color:var(--muted);'}">🚧 轉場／訊號 ${signpostCount}</button>
                  <button onclick="DTListening.toggleHl('trap')" class="btn-press px-2.5 py-1 rounded-xl tabular-nums whitespace-nowrap"
                    style="${showTrap ? 'background:var(--error-bg);color:var(--error);' : 'background:var(--elevated);color:var(--muted);'}">⚠️ 改口／連音 ${trapCount}</button>
                  <button onclick="DTListening.toggleHl('paraphrase')" class="btn-press px-2.5 py-1 rounded-xl tabular-nums whitespace-nowrap"
                    style="${showParaphrase ? 'background:var(--success-bg);color:var(--success);' : 'background:var(--elevated);color:var(--muted);'}">替換／慣用語 ${paraphraseCount}</button>
                </div>
              </div>
              <div class="text-[11px]" style="color:var(--muted);">先盲聽重播（1.0x → 0.8x），聽懂後點「✓ 聽懂了」或揭曉逐字稿</div>
            </div>
            <div class="space-y-3">${segmentsHtml}</div>
          ` : ''}

          ${stage3SubTab === 'reallife' ? (() => {
            const uses = Array.isArray(pack.real_life_uses) ? pack.real_life_uses : [];
            const usesHtml = uses.length ? (() => {
              const highlightPhrase = (sentence, phrase) => {
                const esc = C().escapeHtml(sentence || '');
                if (!phrase) return esc;
                const re = new RegExp(`(${C().escapeRegex(phrase)})`, 'gi');
                return esc.replace(re, `<mark class="px-1.5 py-0.5 rounded font-semibold" style="background:rgba(255, 196, 107, 0.22);color:var(--warning);">$1</mark>`);
              };
              return `
                <div class="space-y-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-bold" style="color:var(--warning);">生活裡這樣用（實戰接話）</span>
                    <span class="text-[11px]" style="color:var(--muted);">聽懂後直接學起來怎麼接</span>
                  </div>
                  <div class="space-y-2.5">
                    ${uses.map((u, idx) => `
                      <div class="v5-elevated p-3.5 space-y-2 border border-white/[0.06]">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <div class="min-w-0">
                            <span class="font-en text-sm font-bold" style="color:var(--warning);">${C().escapeHtml(u.phrase)}</span>
                            <span class="ml-2 text-xs font-zh" style="color:var(--muted);">${C().escapeHtml(u.meaning_zh || '')}</span>
                          </div>
                          <div class="flex items-center gap-1.5 shrink-0">
                            <button onclick="DTListening.speakRealLifePair(${idx})" class="btn-press h-7 px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1" style="background:var(--card);color:var(--accent);">
                              ${C().icon('volume', 'w-3 h-3')}<span>聽對話</span>
                            </button>
                            <button onclick="DTListening.saveRealLifeToSRS(${idx})" class="btn-press h-7 px-2.5 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">
                              + 收詞庫
                            </button>
                          </div>
                        </div>
                        <div class="space-y-1.5 text-xs">
                          <div class="p-2.5 rounded-xl" style="background:var(--card);">
                            <div class="text-[10.5px] mb-0.5" style="color:var(--muted);">對方：</div>
                            <div class="font-en" style="color:var(--fg-soft);">${C().escapeHtml(u.prompt_en || '')}</div>
                            <div class="font-zh text-[11px] mt-0.5" style="color:var(--muted);">${C().escapeHtml(u.prompt_zh || '')}</div>
                          </div>
                          ${realLifeRevealed.has(idx) ? `
                            <div class="p-2.5 rounded-xl space-y-1" style="background:rgba(160, 143, 255, 0.08);">
                              <div class="text-[10.5px] mb-0.5" style="color:var(--accent-hover);">你這樣接：</div>
                              <div class="font-en font-medium" style="color:var(--fg);">${highlightPhrase(u.reply_en || '', u.phrase)}</div>
                              <div class="font-zh text-[11px]" style="color:var(--muted);">${C().escapeHtml(u.reply_zh || '')}</div>
                              ${(u.tone_tag || u.plain_alt) ? `
                                <div class="pt-1.5 mt-1 border-t border-white/[0.06] flex flex-wrap items-center gap-2 text-[11px]">
                                  ${u.tone_tag ? `<span class="px-2 py-0.5 rounded-full font-medium" style="background:var(--card);color:var(--accent-hover);">${C().escapeHtml(u.tone_tag)}</span>` : ''}
                                  ${u.plain_alt ? `<span style="color:var(--muted);">普通說法對照：<span class="font-en" style="color:var(--fg-soft);">${C().escapeHtml(u.plain_alt)}</span></span>` : ''}
                                </div>
                              ` : ''}
                            </div>
                          ` : `
                            <button onclick="DTListening.revealRealLife(${idx})" class="btn-press w-full p-2.5 rounded-xl text-left text-xs font-semibold flex items-center justify-between"
                              style="background:rgba(160, 143, 255, 0.08);color:var(--accent-hover);border:1px dashed rgba(160, 143, 255, 0.3);">
                              <span>先自己試著接話（點此揭曉母語者接法）</span>
                              <span>揭曉 →</span>
                            </button>
                          `}
                        </div>
                      </div>
                    `).join('')}
                  </div>
                </div>
              `;
            })() : `<div class="text-xs py-4 text-center" style="color:var(--muted);">本篇暫無實戰接話卡片</div>`;

            const fullText = (pack.segments || []).map(s => s.text).join(' ');
            let cs = Array.isArray(pack.connected_speech) && pack.connected_speech.length ? pack.connected_speech : [];
            if (!cs.length) {
              const autoPatterns = [
                { re: /\bgoing to\b|\bgonna\b/i, phrase: 'going to / gonna', sound_hint: '/ˈɡənə/', tip_zh: '快語速常弱讀成 gonna，後面直接接原形動詞。' },
                { re: /\bwant to\b|\bwanna\b/i, phrase: 'want to / wanna', sound_hint: '/ˈwɑnə/', tip_zh: 't 在鼻音 n 後常省略，聽起來像 wanna。' },
                { re: /\bkind of\b|\bkinda\b/i, phrase: 'kind of / kinda', sound_hint: '/ˈkaɪndə/', tip_zh: 'of 弱讀為 /ə/，連成 kinda 表「有點」。' },
                { re: /\b(would|could|should|might)'ve\b|\b(would|could|should|might) have\b/i, phrase: 'should/would/might have', sound_hint: '/-dəv/', tip_zh: '助動詞後接 have 常縮讀為 /əv/，極易漏聽過去推測語氣。' }
              ];
              cs = autoPatterns.filter(p => p.re.test(fullText)).slice(0, 2);
            }
            let tp = Array.isArray(pack.turning_points) && pack.turning_points.length ? pack.turning_points : [];
            if (!tp.length) {
              tp = highlights.filter(h => h.type === 'signpost' || h.type === 'trap').slice(0, 2).map(h => ({
                signal: h.exact_quote,
                explanation_zh: h.note_zh
              }));
            }
            const advHtml = (cs.length || tp.length) ? `
              <div class="space-y-2.5 pt-2 border-t v5-divider text-xs">
                <div class="font-bold" style="color: var(--fg-soft);">進階語音與考點解析（連音／轉折）</div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  ${cs.length ? `
                    <div class="v5-elevated p-3 space-y-2 border" style="border-color:var(--border);">
                      <div class="font-semibold" style="color:var(--accent);">連音與弱讀拆解</div>
                      ${cs.map(c => `
                        <div class="space-y-0.5">
                          <div class="font-en font-semibold" style="color:var(--fg);">${C().escapeHtml(c.phrase)} <span class="font-mono text-[11px]" style="color:var(--accent);">${C().escapeHtml(c.sound_hint || '')}</span></div>
                          <div class="font-zh" style="color:var(--muted);">${C().escapeHtml(c.tip_zh)}</div>
                        </div>
                      `).join('')}
                    </div>
                  ` : ''}
                  ${tp.length ? `
                    <div class="v5-elevated p-3 space-y-2 border" style="border-color:var(--border);">
                      <div class="font-semibold" style="color:var(--warning);">轉折／語氣考點</div>
                      ${tp.map(t => `
                        <div class="space-y-0.5">
                          <div class="font-en font-semibold" style="color:var(--fg);">"${C().escapeHtml(t.signal)}"</div>
                          <div class="font-zh" style="color:var(--muted);">${C().escapeHtml(t.explanation_zh)}</div>
                        </div>
                      `).join('')}
                    </div>
                  ` : ''}
                </div>
              </div>
            ` : '';
            return usesHtml + advHtml;
          })() : ''}

          ${stage3SubTab === 'dictation' ? (() => {
            const segs = pack.segments || [];
            if (!segs.length) return '';
            const safeIdx = Math.min(dictationSegIdx, segs.length - 1);
            const dSeg = segs[safeIdx];
            const parsed = parseSmartCloze(dSeg);
            const curInputs = clozeInputs[dSeg.seg_id] || [];
            const curRes = clozeResults[dSeg.seg_id] || null;
            return `
              <div class="v5-elevated p-4 space-y-3 border border-white/[0.08]">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div class="text-xs font-bold" style="color:var(--accent-hover);">關鍵連音填空（Smart Cloze）</div>
                    <div class="text-[11px]" style="color:var(--muted);">聽第 ${safeIdx + 1} 段，直接填入挖空的連音、弱讀或核心慣用語</div>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button onclick="DTListening.playSegRate('${C().escapeAttr(dSeg.seg_id)}', 1.0)" class="btn-press h-8 px-2.5 rounded-lg text-xs font-semibold" style="background:var(--card);color:var(--fg);">1.0x</button>
                    <button onclick="DTListening.playSegRate('${C().escapeAttr(dSeg.seg_id)}', 0.8)" class="btn-press h-8 px-2.5 rounded-lg text-xs font-semibold" style="background:var(--card);color:var(--warning);">0.8x</button>
                    <select onchange="DTListening.setDictationSeg(Number(this.value))" class="dt-field h-8 px-2 text-xs rounded-lg outline-none">
                      ${segs.map((s, i) => `<option value="${i}" ${i === safeIdx ? 'selected' : ''}>第 ${i + 1} 段</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div class="p-3.5 rounded-xl font-en text-sm leading-loose border border-white/[0.08]" style="background:var(--card);color:var(--fg);">
                  ${parsed.parts.map(pt => {
                    if (pt.type === 'text') return C().escapeHtml(pt.text);
                    const bRes = curRes?.blanks?.[pt.idx];
                    const val = curInputs[pt.idx] || '';
                    const wPx = Math.max(72, Math.min(180, pt.expected.length * 9 + 22));
                    const borderCol = bRes ? (bRes.ok ? 'var(--success)' : 'var(--error)') : 'var(--accent)';
                    return `<span class="inline-flex items-center gap-1 mx-1 align-baseline"><input type="text" value="${C().escapeAttr(val)}" oninput="DTListening.setClozeInput('${C().escapeAttr(dSeg.seg_id)}', ${pt.idx}, this.value)" placeholder="____" style="width:${wPx}px;background:var(--elevated);color:var(--fg);border-bottom:2px solid ${borderCol};" class="px-2 py-0.5 rounded text-center font-en text-xs outline-none" />${bRes && !bRes.ok ? `<span class="text-[11px] font-semibold" style="color:var(--success);">(${C().escapeHtml(pt.expected)})</span>` : ''}</span>`;
                  }).join('')}
                </div>
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[11px]" style="color:var(--muted);">共 ${parsed.blanks.length} 處弱讀／連音關鍵空格</span>
                  <button onclick="DTListening.checkSmartCloze('${C().escapeAttr(dSeg.seg_id)}')" class="btn-press h-8 px-3.5 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">核對填空</button>
                </div>
                ${curRes ? `
                  <div class="p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between" style="background:var(--card);">
                    <span style="color:${curRes.hit === curRes.total ? 'var(--success)' : 'var(--warning)'};">命中 ${curRes.hit} / ${curRes.total} 格</span>
                    <span style="color:var(--muted);">已記錄弱讀／連音診斷</span>
                  </div>
                ` : ''}
              </div>
            `;
          })() : ''}
          ${C().renderCoachPicksBox ? C().renderCoachPicksBox(pack.curated_picks, { boxId: 'listening_' + (pack.id || 'cur'), sourceLabel: '精聽' }) : ''}
        </div>
      </div>
    `;
  }

  function updateReplaySegmentUI() {
    document.querySelectorAll('[data-seg-id]').forEach(card => {
      const id = card.getAttribute('data-seg-id');
      const isPlayingThis = playingSegId === id;
      const isTeacher = card.getAttribute('data-teacher-pick') === '1';
      card.style.borderLeft = isPlayingThis
        ? '3px solid var(--accent)'
        : (isTeacher ? '3px solid var(--warning)' : '3px solid transparent');
      card.style.background = isPlayingThis ? 'var(--card)' : '';
      const badge = card.querySelector('.seg-playing-badge');
      if (badge) badge.classList.toggle('hidden', !isPlayingThis);
      const btn = card.querySelector('.seg-replay-btn');
      if (btn) {
        btn.style.background = isPlayingThis ? 'var(--accent)' : 'var(--card)';
        btn.style.color = isPlayingThis ? 'var(--accent-fg)' : 'var(--accent)';
        btn.innerHTML = isPlayingThis
          ? `${C().icon('reset', 'w-3.5 h-3.5')}<span>停止</span>`
          : `${C().icon('play', 'w-3.5 h-3.5')}<span>播放</span>`;
      }
    });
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
    examLongRecId = id;
    loadPack(JSON.parse(JSON.stringify(rawData)), true);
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
    showExamLongBreakdown,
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
