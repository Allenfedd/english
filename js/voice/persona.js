/* ============================================================================
   DTVoice Submodule: Persona Registry, Voice Routing, WAV Slicing & Diff
   ============================================================================ */
window.__DTVoiceModules = window.__DTVoiceModules || {};
window.__DTVoiceModules.persona = function createVoicePersona() {
  let allEnglishVoices = [];
  const NOISY_VOICE_RE = /espeak|festival|mbrola|eloquence|albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|junior|kathy|organ|princess|ralph|trinoids|whisper|zarvox|fred|superstar|wobble/i;

  function scoreVoice(v) {
    const n = (v.name || '').toLowerCase();
    if (NOISY_VOICE_RE.test(n)) return -100;
    if (n.includes('natural')) return 120;
    if (n.includes('neural')) return 115;
    if (n.includes('online')) return 105;
    if (n.includes('siri')) return 100;
    if (n.includes('premium')) return 95;
    if (n.includes('enhanced')) return 85;
    if (n.includes('google')) return 80;
    if (/samantha|daniel|karen|moira|tessa|rishi|alex|aria|jenny|guy|ava|allison|serena|oliver/i.test(n)) return 65;
    if (v.localService === false) return 55;
    return 25;
  }

  function refreshVoices() {
    if (!('speechSynthesis' in window)) return [];
    allEnglishVoices = window.speechSynthesis.getVoices()
      .filter(v => /^en/i.test(v.lang) && !NOISY_VOICE_RE.test(v.name || ''))
      .sort((a, b) => scoreVoice(b) - scoreVoice(a));
    if (!allEnglishVoices.length) {
      allEnglishVoices = window.speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
    }
    return allEnglishVoices;
  }

  // Register without clobbering other speechSynthesis listeners
  if ('speechSynthesis' in window) {
    refreshVoices();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
    } else {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
    setTimeout(() => { if (!allEnglishVoices.length) refreshVoices(); }, 400);
  }

  /* ---- 30-Voice Gemini TTS Registry & 7-Dimension Sequential Persona Engine ---- */
  const GEMINI_VOICES = [
    // Female voices (14)
    { name: 'Aoede', gender: 'F', ageIds: ['teen', 'young', 'adult'], texture: 'airy', label: '輕柔氣音' },
    { name: 'Kore', gender: 'F', ageIds: ['young', 'adult', 'middle'], texture: 'authoritative', label: '清晰沉穩' },
    { name: 'Leda', gender: 'F', ageIds: ['teen', 'young'], texture: 'bright', label: '清亮活力' },
    { name: 'Zephyr', gender: 'F', ageIds: ['young', 'adult'], texture: 'bright', label: '明快流暢' },
    { name: 'Autonoe', gender: 'F', ageIds: ['adult', 'middle'], texture: 'warm', label: '溫潤知性' },
    { name: 'Callirrhoe', gender: 'F', ageIds: ['young', 'adult'], texture: 'airy', label: '隨性柔和' },
    { name: 'Despina', gender: 'F', ageIds: ['adult', 'middle'], texture: 'warm', label: '自然親切' },
    { name: 'Erinome', gender: 'F', ageIds: ['adult', 'middle', 'senior'], texture: 'authoritative', label: '俐落專業' },
    { name: 'Gacrux', gender: 'F', ageIds: ['middle', 'senior'], texture: 'raspy', label: '歷練微沙啞' },
    { name: 'Laomedeia', gender: 'F', ageIds: ['teen', 'young'], texture: 'bright', label: '活潑上揚' },
    { name: 'Pulcherrima', gender: 'F', ageIds: ['young', 'adult'], texture: 'warm', label: '圓潤優雅' },
    { name: 'Sulafat', gender: 'F', ageIds: ['adult', 'middle'], texture: 'warm', label: '穩重從容' },
    { name: 'Vindemiatrix', gender: 'F', ageIds: ['middle', 'senior'], texture: 'authoritative', label: '沈穩權威' },
    { name: 'Achernar', gender: 'F', ageIds: ['young', 'adult'], texture: 'airy', label: '輕快自然' },
    // Male voices (16)
    { name: 'Puck', gender: 'M', ageIds: ['teen', 'young', 'adult'], texture: 'bright', label: '隨性輕快' },
    { name: 'Charon', gender: 'M', ageIds: ['middle', 'senior'], texture: 'authoritative', label: '低沉權威' },
    { name: 'Fenrir', gender: 'M', ageIds: ['young', 'adult', 'middle'], texture: 'raspy', label: '微沙啞磁性' },
    { name: 'Orus', gender: 'M', ageIds: ['middle', 'senior'], texture: 'authoritative', label: '厚實穩重' },
    { name: 'Achird', gender: 'M', ageIds: ['young', 'adult'], texture: 'warm', label: '友善自然' },
    { name: 'Algenib', gender: 'M', ageIds: ['adult', 'middle', 'senior'], texture: 'raspy', label: '粗獷微啞' },
    { name: 'Algieba', gender: 'M', ageIds: ['adult', 'middle'], texture: 'warm', label: '平滑沉穩' },
    { name: 'Alnilam', gender: 'M', ageIds: ['adult', 'middle'], texture: 'authoritative', label: '果斷俐落' },
    { name: 'Enceladus', gender: 'M', ageIds: ['teen', 'young', 'adult'], texture: 'airy', label: '隨性氣音' },
    { name: 'Iapetus', gender: 'M', ageIds: ['adult', 'middle'], texture: 'authoritative', label: '清晰播報' },
    { name: 'Rasalgethi', gender: 'M', ageIds: ['middle', 'senior'], texture: 'raspy', label: '資深知性' },
    { name: 'Sadachbia', gender: 'M', ageIds: ['young', 'adult'], texture: 'bright', label: '朝氣活潑' },
    { name: 'Sadaltager', gender: 'M', ageIds: ['adult', 'middle'], texture: 'warm', label: '博學從容' },
    { name: 'Schedar', gender: 'M', ageIds: ['adult', 'middle', 'senior'], texture: 'warm', label: '平衡穩健' },
    { name: 'Umbriel', gender: 'M', ageIds: ['young', 'adult', 'middle'], texture: 'airy', label: '輕鬆低語' },
    { name: 'Zubenelgenubi', gender: 'M', ageIds: ['young', 'adult'], texture: 'bright', label: '口語隨性' }
  ];

  const NATIONALITY_REGIONS = [
    {
      id: 'US', label: '🇺🇸 美國', accent: 'en-US', globalOnly: false,
      regions: [
        { id: 'ny', label: '紐約', prompt: 'New York American accent with brisk urban cadence and tense short-a vowels' },
        { id: 'ca', label: '加州', prompt: 'laid-back Californian American accent with relaxed vowel drawl and slight vocal fry' },
        { id: 'tx', label: '德州', prompt: 'warm Southern Texas American accent with gentle vowel drawl and unhurried phrasing' }
      ]
    },
    {
      id: 'GB', label: '🇬🇧 英國', accent: 'en-GB', globalOnly: false,
      regions: [
        { id: 'lon', label: '倫敦', prompt: 'modern London Estuary British accent with non-rhotic endings and subtle glottal stops' },
        { id: 'oxf', label: '牛津 RP', prompt: 'Received Pronunciation British accent with crisp consonants and measured cadence' },
        { id: 'sco', label: '蘇格蘭', prompt: 'Scottish English accent with tapped r-sounds and distinct vowel rhythm', globalOnly: true }
      ]
    },
    {
      id: 'AU', label: '🇦🇺 澳洲', accent: 'en-AU', globalOnly: false,
      regions: [{ id: 'syd', label: '雪梨', prompt: 'Sydney Australian accent with broad diphthongs and upward conversational inflection' }]
    },
    {
      id: 'CA', label: '🇨🇦 加拿大', accent: 'en-CA', globalOnly: false,
      regions: [{ id: 'tor', label: '多倫多', prompt: 'Toronto Canadian accent with clean North American cadence and subtle Canadian raising' }]
    },
    {
      id: 'IE', label: '🇮🇪 愛爾蘭', accent: 'en-IE', globalOnly: true,
      regions: [{ id: 'dub', label: '都柏林', prompt: 'Dublin Irish English accent with musical lilt and soft dentalized t/d' }]
    },
    {
      id: 'IN', label: '🇮🇳 印度', accent: 'en-IN', globalOnly: true,
      regions: [{ id: 'blr', label: '班加羅爾', prompt: 'educated Indian English accent with syllable-timed rhythm and crisp retroflex consonants' }]
    },
    {
      id: 'ZA', label: '🇿🇦 南非', accent: 'en-ZA', globalOnly: true,
      regions: [{ id: 'cpt', label: '開普敦', prompt: 'Cape Town South African English accent with clipped short vowels and steady pacing' }]
    },
    {
      id: 'NZ', label: '🇳🇿 紐西蘭', accent: 'en-NZ', globalOnly: true,
      regions: [{ id: 'akl', label: '奧克蘭', prompt: 'Auckland New Zealand English accent with raised front vowels and relaxed endings' }]
    }
  ];

  const AGE_BANDS = [
    { id: 'teen', min: 15, max: 21, label: '青少年／大學生', prompt: 'teenager or college-age speaker' },
    { id: 'young', min: 22, max: 28, label: '青年', prompt: 'young adult in their mid-20s' },
    { id: 'adult', min: 29, max: 41, label: '青壯年', prompt: 'adult in their 30s' },
    { id: 'middle', min: 42, max: 58, label: '中年', prompt: 'experienced adult in their late 40s or 50s' },
    { id: 'senior', min: 60, max: 75, label: '資深長者', prompt: 'older seasoned speaker in their 60s or early 70s' }
  ];

  const ROLES_CATALOG = [
    { role: '國高中生', minAge: 15, maxAge: 18, tracks: ['CASUAL'], texture: 'bright', acousticPrompt: 'natural, expressive high-schooler intonation without forced slang' },
    { role: '打工學生', minAge: 16, maxAge: 23, tracks: ['CASUAL'], texture: 'bright', acousticPrompt: 'friendly, brisk service-counter cadence' },
    { role: '大學生實習生', minAge: 18, maxAge: 25, tracks: ['TOEIC', 'IELTS', 'CASUAL'], texture: 'bright', acousticPrompt: 'eager, casual youthful intonation with upbeat phrasing' },
    { role: '研究生', minAge: 22, maxAge: 31, tracks: ['IELTS'], texture: 'warm', acousticPrompt: 'thoughtful, inquisitive academic tone with natural pauses' },
    { role: '助教', minAge: 23, maxAge: 34, tracks: ['IELTS'], texture: 'bright', acousticPrompt: 'helpful, clear explanatory cadence' },
    { role: '咖啡廳好友', minAge: 18, maxAge: 52, tracks: ['CASUAL'], texture: 'airy', acousticPrompt: 'warm, relaxed everyday banter with natural pitch swings' },
    { role: '同居伴侶／家人', minAge: 22, maxAge: 72, tracks: ['CASUAL'], texture: 'warm', acousticPrompt: 'intimate, unguarded everyday domestic cadence with natural pauses' },
    { role: 'Podcaster', minAge: 23, maxAge: 50, tracks: ['CASUAL'], texture: 'bright', acousticPrompt: 'engaging broadcast energy with dynamic emphasis' },
    { role: '產品設計師', minAge: 23, maxAge: 48, tracks: ['CASUAL', 'TOEIC'], texture: 'warm', acousticPrompt: 'expressive, collaborative studio tone' },
    { role: '工程師', minAge: 22, maxAge: 55, tracks: ['CASUAL', 'TOEIC'], texture: 'airy', acousticPrompt: 'matter-of-fact, concise analytical phrasing' },
    { role: '自由工作者', minAge: 22, maxAge: 55, tracks: ['CASUAL'], texture: 'airy', acousticPrompt: 'laid-back, unhurried conversational flow' },
    { role: '美髮／健身服務業', minAge: 22, maxAge: 48, tracks: ['CASUAL'], texture: 'bright', acousticPrompt: 'warm, chatty, upbeat customer-facing rhythm' },
    { role: '診所護理／獸醫', minAge: 26, maxAge: 58, tracks: ['CASUAL', 'TOEIC'], texture: 'warm', acousticPrompt: 'reassuring, clear, empathetic professional cadence' },
    { role: '機場／車站地勤', minAge: 24, maxAge: 55, tracks: ['TOEIC', 'CASUAL'], texture: 'authoritative', acousticPrompt: 'crisp, polite, efficient service-desk pacing' },
    { role: '水電師傅／計程車司機', minAge: 32, maxAge: 65, tracks: ['CASUAL'], texture: 'raspy', acousticPrompt: 'grounded, practical, plainspoken everyday delivery' },
    { role: '雜誌編輯', minAge: 25, maxAge: 58, tracks: ['CASUAL', 'IELTS'], texture: 'warm', acousticPrompt: 'articulate, expressive storytelling cadence' },
    { role: '業務代表', minAge: 22, maxAge: 50, tracks: ['TOEIC'], texture: 'bright', acousticPrompt: 'persuasive, energetic client-facing tone' },
    { role: '採購專員', minAge: 24, maxAge: 54, tracks: ['TOEIC'], texture: 'warm', acousticPrompt: 'practical, negotiation-focused business cadence' },
    { role: '專案經理', minAge: 26, maxAge: 56, tracks: ['TOEIC'], texture: 'authoritative', acousticPrompt: 'organized, decisive workplace rhythm' },
    { role: '研究員', minAge: 25, maxAge: 62, tracks: ['IELTS'], texture: 'warm', acousticPrompt: 'measured, evidence-driven academic delivery' },
    { role: '圖書專員', minAge: 24, maxAge: 62, tracks: ['IELTS'], texture: 'airy', acousticPrompt: 'calm, soft-spoken and polite cadence' },
    { role: '技術主管', minAge: 32, maxAge: 62, tracks: ['TOEIC'], texture: 'authoritative', acousticPrompt: 'confident leadership tone with crisp stress on key metrics' },
    { role: '法務顧問', minAge: 32, maxAge: 65, tracks: ['TOEIC'], texture: 'authoritative', acousticPrompt: 'precise, measured and formal advisory cadence' },
    { role: '營運總監', minAge: 35, maxAge: 67, tracks: ['TOEIC'], texture: 'authoritative', acousticPrompt: 'seasoned executive authority with unhurried, commanding pauses' },
    { role: '指導教授', minAge: 38, maxAge: 70, tracks: ['IELTS'], texture: 'authoritative', acousticPrompt: 'wise, articulate scholarly cadence with deliberate emphasis' },
    { role: '社區代表', minAge: 30, maxAge: 72, tracks: ['IELTS'], texture: 'raspy', acousticPrompt: 'grounded, earnest civic tone' },
    { role: '退休長輩／老店老闆', minAge: 60, maxAge: 75, tracks: ['CASUAL', 'IELTS'], texture: 'warm', acousticPrompt: 'unhurried, seasoned, conversational warmth with lived-in cadence' }
  ];

  const PACES = [
    { id: 'slow', label: '偏慢沉穩', rateDelta: -0.07, prompt: 'unhurried, deliberate pace' },
    { id: 'normal', label: '自然常速', rateDelta: 0, prompt: 'natural conversational pace' },
    { id: 'fast', label: '俐落偏快', rateDelta: 0.09, prompt: 'brisk, rapid-fire native pace' }
  ];

  const CLARITIES = [
    { id: 'crisp', label: '字正腔圓', prompt: 'crystal-clear articulation with fully released final consonants and minimal vowel reduction' },
    { id: 'linked', label: '自然連音', prompt: 'natural connected speech with consonant-to-vowel linking, weak forms on function words, and smooth contractions' },
    { id: 'mumbled', label: '略帶含糊吞音', prompt: 'relaxed, fast-casual articulation with frequent elision, dropped final stops, glottal stops, and heavy weak-form reductions' }
  ];

  const FEMALE_NAMES = new Set(['claire', 'sarah', 'emma', 'elena', 'chloe', 'maya', 'hannah', 'olivia', 'sophia', 'mia', 'rachel', 'zoe', 'grace', 'lily', 'anna', 'emily', 'ava', 'amy', 'lisa', 'kate', 'nina', 'freya', 'sienna', 'maeve', 'imogen', 'gemma', 'nadia', 'priya', 'clara', 'pippa', 'sora', 'tessa', 'mina', 'ruby', 'phoebe', 'iris']);
  const MALE_NAMES = new Set(['marcus', 'liam', 'alex', 'daniel', 'david', 'james', 'tom', 'ben', 'oliver', 'ethan', 'noah', 'lucas', 'ryan', 'jack', 'leo', 'sam', 'mark', 'eric', 'adam', 'chris', 'kevin', 'callum', 'lachlan', 'declan', 'toby', 'alistair', 'mateo', 'kieran', 'owen', 'rowan', 'theo', 'caleb', 'gideon', 'hugo', 'connor', 'julian', 'nolan', 'finn']);

  function inferGenderFromName(name, fallbackIdx = 0) {
    const first = String(name || '').trim().toLowerCase().split(/\s+/)[0];
    if (FEMALE_NAMES.has(first)) return 'F';
    if (MALE_NAMES.has(first)) return 'M';
    return fallbackIdx % 2 === 0 ? 'F' : 'M';
  }

  function pickOne(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function routeVoiceName({ gender, ageId, texture, exclude } = {}) {
    const used = exclude || new Set();
    let pool = GEMINI_VOICES.filter(v => !used.has(v.name));
    if (!pool.length) pool = GEMINI_VOICES.slice();
    const gPool = gender ? pool.filter(v => v.gender === gender) : pool;
    const basePool = gPool.length ? gPool : pool;

    const scored = basePool.map(v => {
      let sc = 0;
      if (ageId && v.ageIds.includes(ageId)) sc += 3;
      if (texture && v.texture === texture) sc += 2;
      return { v, sc };
    }).sort((a, b) => b.sc - a.sc);

    const bestScore = scored[0]?.sc ?? 0;
    const topTier = scored.filter(x => x.sc === bestScore).map(x => x.v);
    return pickOne(topTier);
  }

  function sanitizePersona(p, track = 'TOEIC') {
    const out = { ...p };
    const natObj = NATIONALITY_REGIONS.find(n => n.id === out.nationalityId) || NATIONALITY_REGIONS[0];
    out.nationalityId = natObj.id;
    out.nationalityLabel = natObj.label;
    out.accent = natObj.accent;
    const regObj = natObj.regions.find(r => r.id === out.regionId) || natObj.regions[0];
    out.regionId = regObj.id;
    out.regionLabel = regObj.label;
    out.accent_label = `${natObj.label}·${regObj.label}`;

    const age = typeof out.age === 'number' ? out.age : 30;
    const validRoles = ROLES_CATALOG.filter(r => age >= r.minAge && age <= r.maxAge);
    let roleObj = validRoles.find(r => r.role === out.role);
    if (!roleObj) {
      const trackRoles = validRoles.filter(r => r.tracks.includes(track));
      roleObj = pickOne(trackRoles.length ? trackRoles : validRoles);
      out.role = roleObj.role;
    }
    out.roleAcoustic = roleObj.acousticPrompt;
    return out;
  }

  function rollSequentialPersona(opts = {}) {
    const strategy = opts.strategy || 'ai_random';
    const track = ['TOEIC', 'IELTS', 'CASUAL'].includes(opts.track) ? opts.track : 'TOEIC';
    const usedNats = opts.usedNationalities || new Set();
    const usedRoles = opts.usedRoles || new Set();
    const usedVoices = opts.usedVoices || new Set();

    let natPool = NATIONALITY_REGIONS.filter(n => strategy === 'global_pool' || strategy === 'ai_random' || !n.globalOnly);
    if (!natPool.length) natPool = NATIONALITY_REGIONS.filter(n => !n.globalOnly);

    let natObj = null;
    if (!opts.forceReroll && opts.preferredAccent) {
      const want = String(opts.preferredAccent).toLowerCase().slice(0, 5);
      const matched = natPool.filter(n => n.accent.toLowerCase() === want && !usedNats.has(n.id));
      if (matched.length) natObj = pickOne(matched);
    }
    if (!natObj) {
      const availNats = natPool.filter(n => !usedNats.has(n.id));
      natObj = pickOne(availNats.length ? availNats : natPool);
    }
    usedNats.add(natObj.id);

    const regPool = natObj.regions.filter(r => strategy === 'global_pool' || strategy === 'ai_random' || !r.globalOnly);
    const regObj = pickOne(regPool.length ? regPool : natObj.regions);
    const gender = opts.gender || inferGenderFromName(opts.speakerName, opts.speakerIndex || 0);

    let hintedAge = Number(opts.age);
    if (!Number.isFinite(hintedAge) || hintedAge < 12 || hintedAge > 90) {
      const hintStr = String(opts.personaHint || opts.roleHint || '');
      const m = hintStr.match(/(\d{2})\s*[–\-~]?\s*(\d{2})?\s*歲?/);
      if (m) {
        const a1 = Number(m[1]);
        const a2 = m[2] ? Number(m[2]) : a1;
        if (a1 >= 12 && a1 <= 90) hintedAge = Math.round((a1 + a2) / 2);
      }
    }
    const isSeniorTitle = /\b(dr|prof|professor|director|manager|vp|ceo|dean)\b/i.test(String(opts.speakerName || ''));
    const availAgeBands = isSeniorTitle ? AGE_BANDS.filter(b => b.min >= 28) : AGE_BANDS;
    const matchedBand = Number.isFinite(hintedAge)
      ? (AGE_BANDS.find(b => hintedAge >= b.min && hintedAge <= b.max) || (hintedAge < 22 ? AGE_BANDS[0] : AGE_BANDS[AGE_BANDS.length - 1]))
      : null;
    const ageBand = matchedBand || pickOne(availAgeBands.length ? availAgeBands : AGE_BANDS);
    const exactAge = Number.isFinite(hintedAge)
      ? Math.max(15, Math.min(75, Math.round(hintedAge)))
      : (ageBand.min + Math.floor(Math.random() * (ageBand.max - ageBand.min + 1)));

    let legalRoles = ROLES_CATALOG.filter(r => exactAge >= r.minAge && exactAge <= r.maxAge && r.tracks.includes(track));
    if (isSeniorTitle) {
      const seniorFiltered = legalRoles.filter(r => !/實習生|學生/.test(r.role));
      if (seniorFiltered.length) legalRoles = seniorFiltered;
    }
    if (!legalRoles.length) legalRoles = ROLES_CATALOG.filter(r => exactAge >= r.minAge && exactAge <= r.maxAge);
    const nonDupRoles = legalRoles.filter(r => !usedRoles.has(r.role));
    const roleObj = pickOne(nonDupRoles.length ? nonDupRoles : legalRoles);
    usedRoles.add(roleObj.role);

    const voiceObj = routeVoiceName({ gender, ageId: ageBand.id, texture: roleObj.texture, exclude: usedVoices });
    usedVoices.add(voiceObj.name);
    const paceObj = pickOne(PACES);
    const clarityObj = pickOne(CLARITIES);

    const persona = sanitizePersona({
      nationalityId: natObj.id,
      regionId: regObj.id,
      gender,
      genderLabel: gender === 'F' ? '女聲' : '男聲',
      age: exactAge,
      ageId: ageBand.id,
      ageLabel: ageBand.label,
      role: roleObj.role,
      texture: voiceObj.texture,
      textureLabel: voiceObj.label,
      voiceName: voiceObj.name,
      paceLabel: paceObj.label,
      rateDelta: paceObj.rateDelta,
      clarityLabel: clarityObj.label
    }, track);

    persona.styleBase = `${ageBand.prompt} (${exactAge} years old, ${gender === 'F' ? 'female' : 'male'}), ${regObj.prompt}, ${roleObj.acousticPrompt}, speaking with ${paceObj.prompt} and ${clarityObj.prompt}`;
    return persona;
  }

  /* ---- Web Speech Locale & Voice Picker ---- */
  const WEB_FEMALE_RE = /\b(female|woman|samantha|karen|moira|tessa|victoria|kate|serena|martha|allison|ava|susan|zoe|fiona|nicky|jenny|aria|zira|hazel|libby|sonia|natasha|clara|emma|amy|joanna|kimberly|kendra|salli|ivy)\b/i;
  const WEB_MALE_RE = /\b(male|man|daniel|alex|fred|rishi|oliver|arthur|thomas|lee|gordon|aaron|guy|ryan|david|mark|george|sean|liam|connor|william|matthew|joey|justin|stephen|brian)\b/i;

  function inferWebSpeechGender(v) {
    const n = String(v?.name || '');
    if (WEB_FEMALE_RE.test(n)) return 'F';
    if (WEB_MALE_RE.test(n)) return 'M';
    return null;
  }

  function normalizeLocale(raw) {
    const s = String(raw || '').trim().toLowerCase().replace('_', '-');
    if (!s) return 'en-US';
    if (s === 'en-uk' || s === 'uk' || s.startsWith('en-gb')) return 'en-GB';
    if (s === 'au' || s.startsWith('en-au')) return 'en-AU';
    if (s === 'ca' || s.startsWith('en-ca')) return 'en-CA';
    if (s === 'nz' || s.startsWith('en-nz')) return 'en-NZ';
    if (s === 'ie' || s.startsWith('en-ie')) return 'en-IE';
    if (s === 'in' || s.startsWith('en-in')) return 'en-IN';
    if (s === 'za' || s.startsWith('en-za')) return 'en-ZA';
    if (s === 'sg' || s.startsWith('en-sg')) return 'en-SG';
    if (s === 'us' || s.startsWith('en-us')) return 'en-US';
    return /^en-[a-z]{2}$/.test(s) ? `en-${s.slice(3).toUpperCase()}` : 'en-US';
  }

  function accentToStylePrompt(accent) {
    const norm = String(accent || 'en-US').toLowerCase().replace('_', '-');
    if (norm.startsWith('en-gb')) return 'speak with an authentic British English accent';
    if (norm.startsWith('en-au')) return 'speak with an authentic Australian English accent';
    if (norm.startsWith('en-ca')) return 'speak with an authentic Canadian English accent';
    if (norm.startsWith('en-ie')) return 'speak with an authentic Irish English accent';
    if (norm.startsWith('en-in')) return 'speak with an authentic Indian English accent';
    if (norm.startsWith('en-sg')) return 'speak with an authentic Singaporean English accent';
    if (norm.startsWith('en-nz')) return 'speak with an authentic New Zealand English accent';
    return 'speak with an authentic American English accent';
  }

  function pickVoiceForAccent(targetAccent, speakerIndex = 0, desiredGender = null, excludeVoiceNames = null) {
    if (!allEnglishVoices.length) refreshVoices();
    const norm = (s) => normalizeLocale(s).toLowerCase();
    const want = norm(targetAccent);
    const hasExcl = excludeVoiceNames && excludeVoiceNames.size > 0;
    const filterExcl = (pool) => (hasExcl ? pool.filter(v => !excludeVoiceNames.has(v.name)) : pool);

    const pickFromPool = (pool, strictExclude = false, strictGender = false) => {
      if (!pool.length) return null;
      const avail = filterExcl(pool);
      const working = avail.length ? avail : (strictExclude ? [] : pool);
      if (!working.length) return null;
      const highTier = working.filter(v => scoreVoice(v) >= 65);
      const base = highTier.length ? highTier : working;
      if (desiredGender === 'M' || desiredGender === 'F') {
        const gMatches = base.filter(v => inferWebSpeechGender(v) === desiredGender);
        if (gMatches.length) return gMatches[speakerIndex % gMatches.length];
        const allGMatches = working.filter(v => inferWebSpeechGender(v) === desiredGender);
        if (allGMatches.length) return allGMatches[speakerIndex % allGMatches.length];
        if (strictGender) return null;
      }
      return base[speakerIndex % base.length];
    };

    const exactMatches = allEnglishVoices.filter(v => norm(v.lang) === want || norm(v.lang).startsWith(want));
    if (exactMatches.length > 0) {
      const chosen = pickFromPool(exactMatches, hasExcl, Boolean(desiredGender));
      if (chosen) return { voice: chosen, pitch: 1.0 };
    }
    if (desiredGender === 'M' || desiredGender === 'F') {
      const anyGender = pickFromPool(allEnglishVoices, hasExcl, true);
      if (anyGender) return { voice: anyGender, pitch: 1.0 };
    }
    const gb = allEnglishVoices.filter(v => norm(v.lang).startsWith('en-gb'));
    if (gb.length) {
      const c = pickFromPool(gb, hasExcl);
      if (c) return { voice: c, pitch: 1.0 };
    }
    const us = allEnglishVoices.filter(v => norm(v.lang).startsWith('en-us'));
    if (us.length) {
      const c = pickFromPool(us, hasExcl);
      if (c) return { voice: c, pitch: 1.0 };
    }
    const anyNonExcl = pickFromPool(allEnglishVoices, false);
    return { voice: anyNonExcl || allEnglishVoices[0] || null, pitch: 1.0 };
  }

  /* ---- Cache Keys, WAV Encoding/Slicing & Transcript Diff ---- */
  function buildGeminiTTSCacheKey(text, opts = {}) {
    return `${opts.voiceName || 'Kore'}|${opts.accent || 'en-US'}|${opts.stylePrompt || ''}|${String(text || '').trim()}`;
  }

  // Include voiceName + accent so rerollCasting produces a distinct cache key instead of returning old audio
  function getMultiSpeakerCacheKey(dialogueSpec = {}) {
    const speakers = Array.isArray(dialogueSpec.speakers) ? dialogueSpec.speakers : [];
    const turns = Array.isArray(dialogueSpec.turns) ? dialogueSpec.turns.filter(t => String(t.text || '').trim()) : [];
    if (speakers.length !== 2 || turns.length < 2) return null;
    const spkSig = speakers.map(s => `${s.alias}:${s.voiceName || 'Kore'}:${normalizeLocale(s.accent || 'en-US')}`).join(',');
    const turnSig = turns.map(t => `${t.speaker}:${String(t.text).trim()}`).join('|');
    return { key: `MULTI_V4|${spkSig}|${turnSig}`, speakers, turns };
  }

  function splitSpeakChunks(text, maxLen = 240) {
    const clean = String(text || '').trim();
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    const sentences = clean.match(/[^.!?]+[.!?]*\s*/g) || [clean];
    const chunks = [];
    let buf = '';
    for (const s of sentences) {
      if ((buf + s).trim().length <= maxLen) buf += s;
      else {
        if (buf.trim()) chunks.push(buf.trim());
        buf = s;
      }
    }
    if (buf.trim()) chunks.push(buf.trim());
    return chunks.length ? chunks : [clean];
  }

  function ensureWavArrayBuffer(base64Data, mimeType = '') {
    const bin = atob(base64Data);
    const raw = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i);
    const isRiff = raw.length >= 4 && raw[0] === 0x52 && raw[1] === 0x49 && raw[2] === 0x46 && raw[3] === 0x46;
    if (isRiff || /wav/i.test(mimeType)) {
      return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    }
    const rateMatch = String(mimeType).match(/rate=(\d+)/i);
    const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
    const dataSize = raw.length;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);
    const writeStr = (off, str) => { for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);
    new Uint8Array(buffer, 44).set(raw);
    return buffer;
  }

  function computeTurnBounds(items) {
    const weights = items.map(t => Math.max(8, String(t?.text ?? t ?? '').length));
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    return weights.map(w => {
      const start = acc / totalWeight;
      acc += w;
      return { start, end: acc / totalWeight };
    });
  }

  function _scanSilence(totalSamples, sampleRate, targetSec, searchRadiusSec, readSample) {
    const dur = totalSamples / sampleRate;
    const winSamples = Math.max(1, Math.floor(sampleRate * 0.03));
    const minSample = Math.max(0, Math.floor((targetSec - searchRadiusSec) * sampleRate));
    const maxSample = Math.min(totalSamples - winSamples, Math.floor((targetSec + searchRadiusSec) * sampleRate));
    if (maxSample <= minSample) return Math.max(0, Math.min(dur, targetSec));

    let bestSample = Math.floor(targetSec * sampleRate);
    let bestScore = Infinity;
    const step = Math.max(1, Math.floor(winSamples / 2));
    for (let i = minSample; i <= maxSample; i += step) {
      let sum = 0;
      for (let j = 0; j < winSamples; j++) {
        const v = readSample(i + j);
        sum += v * v;
      }
      const score = (sum / winSamples) + Math.abs((i / sampleRate) - targetSec) * 0.0002;
      if (score < bestScore) {
        bestScore = score;
        bestSample = i + Math.floor(winSamples / 2);
      }
    }
    return bestSample / sampleRate;
  }

  function findNearestSilenceSec(audioBuf, targetSec, searchRadiusSec = 1.2) {
    const ch = audioBuf.getChannelData(0);
    return _scanSilence(ch.length, audioBuf.sampleRate, targetSec, searchRadiusSec, (idx) => ch[idx] || 0);
  }

  function findNearestSilenceWavSec(wavBuf, targetSec, searchRadiusSec = 1.2) {
    if (!wavBuf || wavBuf.byteLength <= 44) return targetSec;
    const view = new DataView(wavBuf);
    const sampleRate = view.getUint32(24, true) || 24000;
    const blockAlign = view.getUint16(32, true) || 2;
    const totalSamples = Math.floor((wavBuf.byteLength - 44) / blockAlign);
    return _scanSilence(totalSamples, sampleRate, targetSec, searchRadiusSec, (idx) => {
      const off = 44 + idx * blockAlign;
      return off + 1 < wavBuf.byteLength ? view.getInt16(off, true) / 32768 : 0;
    });
  }

  function sliceWavBuffer(wavBuf, startSec, endSec) {
    if (!wavBuf || wavBuf.byteLength <= 44) return null;
    const view = new DataView(wavBuf);
    const numChannels = view.getUint16(22, true) || 1;
    const sampleRate = view.getUint32(24, true) || 24000;
    const bitsPerSample = view.getUint16(34, true) || 16;
    const blockAlign = view.getUint16(32, true) || (numChannels * (bitsPerSample / 8));
    const byteRate = view.getUint32(28, true) || (sampleRate * blockAlign);
    const totalDataBytes = wavBuf.byteLength - 44;

    const startByte = Math.max(0, Math.min(totalDataBytes, Math.floor((startSec * byteRate) / blockAlign) * blockAlign));
    const endByte = Math.max(startByte + blockAlign, Math.min(totalDataBytes, Math.floor((endSec * byteRate) / blockAlign) * blockAlign));
    const sliceLen = endByte - startByte;

    const out = new ArrayBuffer(44 + sliceLen);
    const outBytes = new Uint8Array(out);
    outBytes.set(new Uint8Array(wavBuf, 0, 44), 0);
    outBytes.set(new Uint8Array(wavBuf, 44 + startByte, sliceLen), 44);
    const outView = new DataView(out);
    outView.setUint32(4, 36 + sliceLen, true);
    outView.setUint32(40, sliceLen, true);
    return out;
  }

  // Unified silence-snapped WAV segment slicer shared by multi-speaker and cached single-speaker replays
  function sliceWavByWeightedSegments(wavBuf, items, segIdx) {
    if (!wavBuf || wavBuf.byteLength <= 44 || !Array.isArray(items) || segIdx < 0 || segIdx >= items.length) return null;
    const bounds = computeTurnBounds(items);
    const b = bounds[segIdx];
    const view = new DataView(wavBuf);
    const byteRate = view.getUint32(28, true) || (24000 * 2);
    const dur = (wavBuf.byteLength - 44) / byteRate;
    const rawStart = segIdx === 0 ? 0 : findNearestSilenceWavSec(wavBuf, b.start * dur, 1.2);
    const startSec = Math.max(0, Math.min(Math.max(0, dur - 0.5), rawStart));
    const endSec = segIdx === items.length - 1 ? dur : findNearestSilenceWavSec(wavBuf, b.end * dur, 1.2);
    return sliceWavBuffer(wavBuf, startSec, Math.max(startSec + 0.5, endSec));
  }

  function diffTranscript(expectedEn, spokenEn) {
    const cleanTok = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9']/g, '');
    const expRaw = String(expectedEn || '').trim().split(/\s+/).filter(Boolean);
    const spkTokens = String(spokenEn || '').trim().split(/\s+/).map(cleanTok).filter(Boolean);
    const spkCounts = new Map();
    spkTokens.forEach(t => spkCounts.set(t, (spkCounts.get(t) || 0) + 1));

    const words = [];
    const missedWords = [];
    let hitCount = 0;

    expRaw.forEach(raw => {
      const c = cleanTok(raw);
      if (!c) return;
      const avail = spkCounts.get(c) || 0;
      const hit = avail > 0;
      if (hit) {
        spkCounts.set(c, avail - 1);
        hitCount++;
      } else {
        missedWords.push(raw.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '') || raw);
      }
      words.push({ text: raw, clean: c, hit });
    });

    const total = words.length;
    const score = total > 0 ? hitCount / total : 0;
    const esc = window.DTCore?.escapeHtml || ((s) => String(s || '').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
    const html = words.map(w => w.hit
      ? `<span class="px-1 rounded" style="color:var(--success);">${esc(w.text)}</span>`
      : `<span class="px-1 rounded font-semibold underline decoration-rose-400" style="background:rgba(244,63,94,0.16);color:#fda4af;" title="漏唸／未辨識">${esc(w.text)}</span>`
    ).join(' ');

    return { score, hitCount, total, words, missedWords, html };
  }

  return {
    GEMINI_VOICES,
    inferGenderFromName,
    routeVoiceName,
    sanitizePersona,
    rollSequentialPersona,
    accentToStylePrompt,
    normalizeLocale,
    scoreVoice,
    refreshVoices,
    pickVoiceForAccent,
    buildGeminiTTSCacheKey,
    getMultiSpeakerCacheKey,
    splitSpeakChunks,
    ensureWavArrayBuffer,
    computeTurnBounds,
    findNearestSilenceSec,
    findNearestSilenceWavSec,
    sliceWavBuffer,
    sliceWavByWeightedSegments,
    diffTranscript
  };
};
