/* ============================================================================
   Dual-Track English OS v6 — Cross-Platform Smart Voice Router & Speech Mic
   ============================================================================ */
window.DTVoice = (() => {
  let allEnglishVoices = [];
  let iOSUnlocked = false;
  let queueTimers = [];
  let queueCancelled = false;
  let queuePaused = false;
  let pendingQueueNext = null;
  let activeRecognition = null;
  let audioCtx = null;
  let activeSource = null;
  let activeHtmlAudio = null;
  let activeAudioUrl = '';
  let activeAudioPaused = false;
  let lastTtsErrorNotified = false;
  let preferredTtsModel = null;
  let geminiTtsCooldownUntil = 0;
  let lastSynthCancelTs = 0;
  const geminiAudioCache = new Map(); // cacheKey -> { wavBuf, audioBuf, model }
  const geminiInflight = new Map();   // cacheKey -> Promise<ArrayBuffer|null>

  /* ---- Persistent IndexedDB Audio Cache (survives reloads, 0 extra TTS quota) ---- */
  const IDB_NAME = 'dt_english_audio_cache_v1';
  const IDB_STORE = 'clips';
  let idbPromise = null;

  function openAudioDB() {
    if (idbPromise) return idbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    idbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
    return idbPromise;
  }

  async function idbGetAudio(key) {
    try {
      const db = await openAudioDB();
      if (!db) return null;
      return await new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const req = tx.objectStore(IDB_STORE).get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch (e) { resolve(null); }
      });
    } catch (e) { return null; }
  }

  async function idbPutAudio(key, val) {
    try {
      const db = await openAudioDB();
      if (!db) return;
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(val, key);
    } catch (e) {}
  }

  async function clearAudioCache() {
    geminiAudioCache.clear();
    try {
      const db = await openAudioDB();
      if (!db) return;
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
    } catch (e) {}
  }

  const NOISY_VOICE_RE = /espeak|festival|mbrola|eloquence|albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|junior|kathy|organ|princess|ralph|trinoids|whisper|zarvox|fred|superstar|wobble/i;
  let lastSpokenVoiceLabel = '尚未播放';

  function ensureAudioContext() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') {
      try { audioCtx.resume(); } catch (e) {}
    }
    return audioCtx;
  }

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
    try {
      const isIOS = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/i.test(navigator.userAgent) || (/Macintosh/i.test(navigator.userAgent) && 'ontouchend' in document));
      const st = window.DTCore?.getState?.();
      if (isIOS && st && !st.lockedVoiceName && allEnglishVoices.length && scoreVoice(allEnglishVoices[0]) >= 65) {
        st.lockedVoiceName = allEnglishVoices[0].name;
      }
    } catch (e) {}
    populateLockedVoiceSelect();
    return allEnglishVoices;
  }

  if ('speechSynthesis' in window) {
    refreshVoices();
    window.speechSynthesis.onvoiceschanged = refreshVoices;
    // Some mobile browsers populate getVoices() asynchronously without firing onvoiceschanged reliably
    setTimeout(() => { if (!allEnglishVoices.length) refreshVoices(); }, 400);
  }

  /* ==========================================================================
     30-Voice Gemini TTS Registry & 7-Dimension Sequential Persona Engine
     ========================================================================== */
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
      regions: [
        { id: 'syd', label: '雪梨', prompt: 'Sydney Australian accent with broad diphthongs and upward conversational inflection' }
      ]
    },
    {
      id: 'CA', label: '🇨🇦 加拿大', accent: 'en-CA', globalOnly: false,
      regions: [
        { id: 'tor', label: '多倫多', prompt: 'Toronto Canadian accent with clean North American cadence and subtle Canadian raising' }
      ]
    },
    {
      id: 'IE', label: '🇮🇪 愛爾蘭', accent: 'en-IE', globalOnly: true,
      regions: [
        { id: 'dub', label: '都柏林', prompt: 'Dublin Irish English accent with musical lilt and soft dentalized t/d' }
      ]
    },
    {
      id: 'IN', label: '🇮🇳 印度', accent: 'en-IN', globalOnly: true,
      regions: [
        { id: 'blr', label: '班加羅爾', prompt: 'educated Indian English accent with syllable-timed rhythm and crisp retroflex consonants' }
      ]
    },
    {
      id: 'ZA', label: '🇿🇦 南非', accent: 'en-ZA', globalOnly: true,
      regions: [
        { id: 'cpt', label: '開普敦', prompt: 'Cape Town South African English accent with clipped short vowels and steady pacing' }
      ]
    },
    {
      id: 'NZ', label: '🇳🇿 紐西蘭', accent: 'en-NZ', globalOnly: true,
      regions: [
        { id: 'akl', label: '奧克蘭', prompt: 'Auckland New Zealand English accent with raised front vowels and relaxed endings' }
      ]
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

    // Score each candidate by ageId + texture match
    const scored = basePool.map(v => {
      let sc = 0;
      if (ageId && v.ageIds.includes(ageId)) sc += 3;
      if (texture && v.texture === texture) sc += 2;
      function findNearestSilenceSec(audioBuf, targetSec, searchRadiusSec = 1.2) {
    const sr = audioBuf.sampleRate;
    const ch = audioBuf.getChannelData(0);
    const winSamples = Math.max(1, Math.floor(sr * 0.03)); // 30ms RMS window
    const minSample = Math.max(0, Math.floor((targetSec - searchRadiusSec) * sr));
    const maxSample = Math.min(ch.length - winSamples, Math.floor((targetSec + searchRadiusSec) * sr));
    if (maxSample <= minSample) return Math.max(0, Math.min(audioBuf.duration, targetSec));

    let bestSample = Math.floor(targetSec * sr);
    let bestScore = Infinity;
    const step = Math.max(1, Math.floor(winSamples / 2));
    for (let i = minSample; i <= maxSample; i += step) {
      let sum = 0;
      for (let j = 0; j < winSamples; j++) {
        const v = ch[i + j];
        sum += v * v;
      }
      const rms = sum / winSamples;
      // Slight bias toward targetSec so we don't jump too far across unrelated silence
      const distSec = Math.abs((i / sr) - targetSec);
      const score = rms + distSec * 0.0002;
      if (score < bestScore) {
        bestScore = score;
        bestSample = i + Math.floor(winSamples / 2);
      }
    }
    return bestSample / sr;
  }

  function findNearestSilenceWavSec(wavBuf, targetSec, searchRadiusSec = 1.2) {
    if (!wavBuf || wavBuf.byteLength <= 44) return targetSec;
    const view = new DataView(wavBuf);
    const sampleRate = view.getUint32(24, true) || 24000;
    const blockAlign = view.getUint16(32, true) || 2;
    const totalSamples = Math.floor((wavBuf.byteLength - 44) / blockAlign);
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
        const byteOffset = 44 + (i + j) * blockAlign;
        if (byteOffset + 1 >= wavBuf.byteLength) break;
        const v = view.getInt16(byteOffset, true) / 32768;
        sum += v * v;
      }
      const rms = sum / winSamples;
      const distSec = Math.abs((i / sampleRate) - targetSec);
      const score = rms + distSec * 0.0002;
      if (score < bestScore) {
        bestScore = score;
        bestSample = i + Math.floor(winSamples / 2);
      }
    }
    return bestSample / sampleRate;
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

  async function playMultiSpeakerSegment(dialogueSpec, segIdx, opts = {}) {
    unlockIOSAudio();
    stopAll();
    queueCancelled = false;
    const parsedSpec = getMultiSpeakerCacheKey(dialogueSpec);
    if (!parsedSpec || segIdx < 0 || segIdx >= parsedSpec.turns.length) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    const { key, turns } = parsedSpec;
    let entry = geminiAudioCache.get(key);
    if (!entry) {
      const idbHit = await idbGetAudio(key);
      if (idbHit && idbHit.wavBuf) {
        entry = { wavBuf: idbHit.wavBuf, audioBuf: null, model: (idbHit.model || 'cached') + ' (快取)' };
        geminiAudioCache.set(key, entry);
      }
    }
    if (queueCancelled) return false;
    if (!entry || (!entry.audioBuf && !entry.wavBuf)) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }

    const weights = turns.map(t => Math.max(8, String(t.text || '').length));
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    const bounds = weights.map(w => {
      const s = acc / totalWeight;
      acc += w;
      return { start: s, end: acc / totalWeight };
    });
    const b = bounds[segIdx];

    // Prefer slicing WAV + HTMLAudioElement (plays through media channel on iOS/mobile even when muted)
    if (entry.wavBuf && entry.wavBuf.byteLength > 44) {
      try {
        const view = new DataView(entry.wavBuf);
        const byteRate = view.getUint32(28, true) || (24000 * 2);
        const dur = (entry.wavBuf.byteLength - 44) / byteRate;
        const rawStart = segIdx === 0 ? 0 : findNearestSilenceWavSec(entry.wavBuf, b.start * dur, 1.2);
        const startSec = Math.max(0, Math.min(Math.max(0, dur - 0.5), rawStart));
        const endSec = segIdx === turns.length - 1 ? dur : findNearestSilenceWavSec(entry.wavBuf, b.end * dur, 1.2);
        const segWav = sliceWavBuffer(entry.wavBuf, startSec, Math.max(startSec + 0.5, endSec));
        if (segWav) {
          updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${turns.length}`);
          await playWavEntry({ wavBuf: segWav, model: entry.model }, {
            playbackRate: opts.playbackRate || 1.0,
            onEnd: () => { if (!queueCancelled && opts.onEnd) opts.onEnd(); },
            onBlocked: () => { if (!queueCancelled && opts.onFallback) opts.onFallback(); },
            onError: () => { if (!queueCancelled && opts.onFallback) opts.onFallback(); }
          });
          return true;
        }
      } catch (e) {}
    }

    const ctx = ensureAudioContext();
    if (!ctx) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    try {
      if (ctx.state === 'suspended') await ctx.resume();
      if (!entry.audioBuf && entry.wavBuf) {
        entry.audioBuf = await ctx.decodeAudioData(entry.wavBuf.slice(0));
      }
      if (!entry.audioBuf || queueCancelled) {
        if (!queueCancelled && opts.onFallback) opts.onFallback();
        return false;
      }
      const dur = entry.audioBuf.duration;
      const rawStart = segIdx === 0 ? 0 : findNearestSilenceSec(entry.audioBuf, b.start * dur, 1.2);
      const startSec = Math.max(0, Math.min(Math.max(0, dur - 0.5), rawStart));
      const endSec = segIdx === turns.length - 1 ? dur : findNearestSilenceSec(entry.audioBuf, b.end * dur, 1.2);
      const playDur = Math.max(0.5, endSec - startSec);

      const src = ctx.createBufferSource();
      src.buffer = entry.audioBuf;
      src.playbackRate.value = opts.playbackRate || 1.0;
      src.connect(ctx.destination);
      activeSource = src;
      activeAudioPaused = false;
      updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${turns.length}`);
      src.onended = () => {
        if (activeSource === src) {
          activeSource = null;
          activeAudioPaused = false;
        }
        if (!queueCancelled && opts.onEnd) opts.onEnd();
      };
      src.start(0, startSec, playDur);
      return true;
    } catch (e) {
      if (activeSource) activeSource = null;
      if (!queueCancelled && opts.onFallback) opts.onFallback();
      return false;
    }
  }

  return { v, sc };
    }).sort((a, b) => b.sc - a.sc);

    const bestScore = scored[0]?.sc ?? 0;
    const topTier = scored.filter(x => x.sc === bestScore).map(x => x.v);
    return pickOne(topTier);
  }

  function sanitizePersona(p, track = 'TOEIC') {
    const out = { ...p };
    // 1. Validate Nationality -> Region hierarchy
    const natObj = NATIONALITY_REGIONS.find(n => n.id === out.nationalityId) || NATIONALITY_REGIONS[0];
    out.nationalityId = natObj.id;
    out.nationalityLabel = natObj.label;
    out.accent = natObj.accent;
    const regObj = natObj.regions.find(r => r.id === out.regionId) || natObj.regions[0];
    out.regionId = regObj.id;
    out.regionLabel = regObj.label;
    out.accent_label = `${natObj.label}·${regObj.label}`;

    // 2. Validate Age -> Role whitelist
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

    // Step 1: Nationality -> Region (hierarchical)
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

    // Step 2: Gender
    const gender = opts.gender || inferGenderFromName(opts.speakerName, opts.speakerIndex || 0);

    // Step 3: Age -> Whitelisted Role (prefer explicit age/personaHint, fallback to random band)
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

    // Step 4: Voice routing from 30-voice registry (gender + age + texture)
    const voiceObj = routeVoiceName({ gender, ageId: ageBand.id, texture: roleObj.texture, exclude: usedVoices });
    usedVoices.add(voiceObj.name);

    // Step 5: Pace & Clarity (phonetic features)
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

  // Unlock iOS Safari Web Speech + Web AudioContext synchronously on user tap
  function unlockIOSAudio() {
    const ctx = ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch (e) {}
    }
    if (iOSUnlocked) return;
    iOSUnlocked = true;
    if ('speechSynthesis' in window) {
      try {
        const silent = new SpeechSynthesisUtterance('');
        silent.volume = 0;
        window.speechSynthesis.speak(silent);
      } catch (e) {}
    }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('touchstart', unlockIOSAudio, { passive: true });
    document.addEventListener('click', unlockIOSAudio, { passive: true });
  }

  function populateLockedVoiceSelect() {
    const sel = document.getElementById('locked-voice-select');
    if (!sel) return;
    const state = window.DTCore.getState();
    sel.innerHTML = allEnglishVoices.length
      ? allEnglishVoices.map(v => `<option value="${window.DTCore.escapeAttr(v.name)}" ${v.name === state.lockedVoiceName ? 'selected' : ''}>${window.DTCore.escapeHtml(v.name)} (${v.lang})</option>`).join('')
      : `<option value="">系統預設英文語音</option>`;
  }

  // Silent fallback resolution: target locale -> en-GB -> en-US -> any en voice
  // Keep pitch strictly at 1.0 to avoid robotic/static pitch-shift artifacts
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

  function pickVoiceForAccent(targetAccent, speakerIndex = 0, desiredGender = null, excludeVoiceNames = null) {
    if (!allEnglishVoices.length) refreshVoices();
    const state = window.DTCore.getState();

    if (state.accentStrategy === 'locked_single' && state.lockedVoiceName && speakerIndex === 0) {
      const locked = allEnglishVoices.find(v => v.name === state.lockedVoiceName);
      if (locked) return { voice: locked, pitch: 1.0 };
    }

    const norm = (s) => normalizeLocale(s).toLowerCase();
    const want = norm(targetAccent);
    const hasExcl = excludeVoiceNames && excludeVoiceNames.size > 0;
    const filterExcl = (pool) => {
      if (!hasExcl) return pool;
      return pool.filter(v => !excludeVoiceNames.has(v.name));
    };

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

    // If desired gender wasn't found in exact accent (or collided with another speaker), try any non-excluded English voice matching desired gender
    if (desiredGender === 'M' || desiredGender === 'F') {
      const anyGender = pickFromPool(allEnglishVoices, hasExcl, true);
      if (anyGender) return { voice: anyGender, pitch: 1.0 };
    }
    if (false) {
      if (true) {
        function findNearestSilenceSec(audioBuf, targetSec, searchRadiusSec = 1.2) {
    const sr = audioBuf.sampleRate;
    const ch = audioBuf.getChannelData(0);
    const winSamples = Math.max(1, Math.floor(sr * 0.03)); // 30ms RMS window
    const minSample = Math.max(0, Math.floor((targetSec - searchRadiusSec) * sr));
    const maxSample = Math.min(ch.length - winSamples, Math.floor((targetSec + searchRadiusSec) * sr));
    if (maxSample <= minSample) return Math.max(0, Math.min(audioBuf.duration, targetSec));

    let bestSample = Math.floor(targetSec * sr);
    let bestScore = Infinity;
    const step = Math.max(1, Math.floor(winSamples / 2));
    for (let i = minSample; i <= maxSample; i += step) {
      let sum = 0;
      for (let j = 0; j < winSamples; j++) {
        const v = ch[i + j];
        sum += v * v;
      }
      const rms = sum / winSamples;
      // Slight bias toward targetSec so we don't jump too far across unrelated silence
      const distSec = Math.abs((i / sr) - targetSec);
      const score = rms + distSec * 0.0002;
      if (score < bestScore) {
        bestScore = score;
        bestSample = i + Math.floor(winSamples / 2);
      }
    }
    return bestSample / sr;
  }

  function findNearestSilenceWavSec(wavBuf, targetSec, searchRadiusSec = 1.2) {
    if (!wavBuf || wavBuf.byteLength <= 44) return targetSec;
    const view = new DataView(wavBuf);
    const sampleRate = view.getUint32(24, true) || 24000;
    const blockAlign = view.getUint16(32, true) || 2;
    const totalSamples = Math.floor((wavBuf.byteLength - 44) / blockAlign);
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
        const byteOffset = 44 + (i + j) * blockAlign;
        if (byteOffset + 1 >= wavBuf.byteLength) break;
        const v = view.getInt16(byteOffset, true) / 32768;
        sum += v * v;
      }
      const rms = sum / winSamples;
      const distSec = Math.abs((i / sampleRate) - targetSec);
      const score = rms + distSec * 0.0002;
      if (score < bestScore) {
        bestScore = score;
        bestSample = i + Math.floor(winSamples / 2);
      }
    }
    return bestSample / sampleRate;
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

  async function playMultiSpeakerSegment(dialogueSpec, segIdx, opts = {}) {
    unlockIOSAudio();
    stopAll();
    queueCancelled = false;
    const parsedSpec = getMultiSpeakerCacheKey(dialogueSpec);
    if (!parsedSpec || segIdx < 0 || segIdx >= parsedSpec.turns.length) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    const { key, turns } = parsedSpec;
    let entry = geminiAudioCache.get(key);
    if (!entry) {
      const idbHit = await idbGetAudio(key);
      if (idbHit && idbHit.wavBuf) {
        entry = { wavBuf: idbHit.wavBuf, audioBuf: null, model: (idbHit.model || 'cached') + ' (快取)' };
        geminiAudioCache.set(key, entry);
      }
    }
    if (queueCancelled) return false;
    if (!entry || (!entry.audioBuf && !entry.wavBuf)) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }

    const weights = turns.map(t => Math.max(8, String(t.text || '').length));
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    const bounds = weights.map(w => {
      const s = acc / totalWeight;
      acc += w;
      return { start: s, end: acc / totalWeight };
    });
    const b = bounds[segIdx];

    // Prefer slicing WAV + HTMLAudioElement (plays through media channel on iOS/mobile even when muted)
    if (entry.wavBuf && entry.wavBuf.byteLength > 44) {
      try {
        const view = new DataView(entry.wavBuf);
        const byteRate = view.getUint32(28, true) || (24000 * 2);
        const dur = (entry.wavBuf.byteLength - 44) / byteRate;
        const rawStart = segIdx === 0 ? 0 : findNearestSilenceWavSec(entry.wavBuf, b.start * dur, 1.2);
        const startSec = Math.max(0, Math.min(Math.max(0, dur - 0.5), rawStart));
        const endSec = segIdx === turns.length - 1 ? dur : findNearestSilenceWavSec(entry.wavBuf, b.end * dur, 1.2);
        const segWav = sliceWavBuffer(entry.wavBuf, startSec, Math.max(startSec + 0.5, endSec));
        if (segWav) {
          updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${turns.length}`);
          await playWavEntry({ wavBuf: segWav, model: entry.model }, {
            playbackRate: opts.playbackRate || 1.0,
            onEnd: () => { if (!queueCancelled && opts.onEnd) opts.onEnd(); },
            onBlocked: () => { if (!queueCancelled && opts.onFallback) opts.onFallback(); },
            onError: () => { if (!queueCancelled && opts.onFallback) opts.onFallback(); }
          });
          return true;
        }
      } catch (e) {}
    }

    const ctx = ensureAudioContext();
    if (!ctx) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    try {
      if (ctx.state === 'suspended') await ctx.resume();
      if (!entry.audioBuf && entry.wavBuf) {
        entry.audioBuf = await ctx.decodeAudioData(entry.wavBuf.slice(0));
      }
      if (!entry.audioBuf || queueCancelled) {
        if (!queueCancelled && opts.onFallback) opts.onFallback();
        return false;
      }
      const dur = entry.audioBuf.duration;
      const rawStart = segIdx === 0 ? 0 : findNearestSilenceSec(entry.audioBuf, b.start * dur, 1.2);
      const startSec = Math.max(0, Math.min(Math.max(0, dur - 0.5), rawStart));
      const endSec = segIdx === turns.length - 1 ? dur : findNearestSilenceSec(entry.audioBuf, b.end * dur, 1.2);
      const playDur = Math.max(0.5, endSec - startSec);

      const src = ctx.createBufferSource();
      src.buffer = entry.audioBuf;
      src.playbackRate.value = opts.playbackRate || 1.0;
      src.connect(ctx.destination);
      activeSource = src;
      activeAudioPaused = false;
      updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${turns.length}`);
      src.onended = () => {
        if (activeSource === src) {
          activeSource = null;
          activeAudioPaused = false;
        }
        if (!queueCancelled && opts.onEnd) opts.onEnd();
      };
      src.start(0, startSec, playDur);
      return true;
    } catch (e) {
      if (activeSource) activeSource = null;
      if (!queueCancelled && opts.onFallback) opts.onFallback();
      return false;
    }
  }

  return { voice: anyGender, pitch: 1.0 };
      }
    }

    // Fallback chain: en-GB -> en-US -> any English (preferring non-excluded voices first)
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
    function findNearestSilenceSec(audioBuf, targetSec, searchRadiusSec = 1.2) {
    const sr = audioBuf.sampleRate;
    const ch = audioBuf.getChannelData(0);
    const winSamples = Math.max(1, Math.floor(sr * 0.03)); // 30ms RMS window
    const minSample = Math.max(0, Math.floor((targetSec - searchRadiusSec) * sr));
    const maxSample = Math.min(ch.length - winSamples, Math.floor((targetSec + searchRadiusSec) * sr));
    if (maxSample <= minSample) return Math.max(0, Math.min(audioBuf.duration, targetSec));

    let bestSample = Math.floor(targetSec * sr);
    let bestScore = Infinity;
    const step = Math.max(1, Math.floor(winSamples / 2));
    for (let i = minSample; i <= maxSample; i += step) {
      let sum = 0;
      for (let j = 0; j < winSamples; j++) {
        const v = ch[i + j];
        sum += v * v;
      }
      const rms = sum / winSamples;
      // Slight bias toward targetSec so we don't jump too far across unrelated silence
      const distSec = Math.abs((i / sr) - targetSec);
      const score = rms + distSec * 0.0002;
      if (score < bestScore) {
        bestScore = score;
        bestSample = i + Math.floor(winSamples / 2);
      }
    }
    return bestSample / sr;
  }

  function findNearestSilenceWavSec(wavBuf, targetSec, searchRadiusSec = 1.2) {
    if (!wavBuf || wavBuf.byteLength <= 44) return targetSec;
    const view = new DataView(wavBuf);
    const sampleRate = view.getUint32(24, true) || 24000;
    const blockAlign = view.getUint16(32, true) || 2;
    const totalSamples = Math.floor((wavBuf.byteLength - 44) / blockAlign);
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
        const byteOffset = 44 + (i + j) * blockAlign;
        if (byteOffset + 1 >= wavBuf.byteLength) break;
        const v = view.getInt16(byteOffset, true) / 32768;
        sum += v * v;
      }
      const rms = sum / winSamples;
      const distSec = Math.abs((i / sampleRate) - targetSec);
      const score = rms + distSec * 0.0002;
      if (score < bestScore) {
        bestScore = score;
        bestSample = i + Math.floor(winSamples / 2);
      }
    }
    return bestSample / sampleRate;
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

  async function playMultiSpeakerSegment(dialogueSpec, segIdx, opts = {}) {
    unlockIOSAudio();
    stopAll();
    queueCancelled = false;
    const parsedSpec = getMultiSpeakerCacheKey(dialogueSpec);
    if (!parsedSpec || segIdx < 0 || segIdx >= parsedSpec.turns.length) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    const { key, turns } = parsedSpec;
    let entry = geminiAudioCache.get(key);
    if (!entry) {
      const idbHit = await idbGetAudio(key);
      if (idbHit && idbHit.wavBuf) {
        entry = { wavBuf: idbHit.wavBuf, audioBuf: null, model: (idbHit.model || 'cached') + ' (快取)' };
        geminiAudioCache.set(key, entry);
      }
    }
    if (queueCancelled) return false;
    if (!entry || (!entry.audioBuf && !entry.wavBuf)) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }

    const weights = turns.map(t => Math.max(8, String(t.text || '').length));
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    const bounds = weights.map(w => {
      const s = acc / totalWeight;
      acc += w;
      return { start: s, end: acc / totalWeight };
    });
    const b = bounds[segIdx];

    // Prefer slicing WAV + HTMLAudioElement (plays through media channel on iOS/mobile even when muted)
    if (entry.wavBuf && entry.wavBuf.byteLength > 44) {
      try {
        const view = new DataView(entry.wavBuf);
        const byteRate = view.getUint32(28, true) || (24000 * 2);
        const dur = (entry.wavBuf.byteLength - 44) / byteRate;
        const rawStart = segIdx === 0 ? 0 : findNearestSilenceWavSec(entry.wavBuf, b.start * dur, 1.2);
        const startSec = Math.max(0, Math.min(Math.max(0, dur - 0.5), rawStart));
        const endSec = segIdx === turns.length - 1 ? dur : findNearestSilenceWavSec(entry.wavBuf, b.end * dur, 1.2);
        const segWav = sliceWavBuffer(entry.wavBuf, startSec, Math.max(startSec + 0.5, endSec));
        if (segWav) {
          updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${turns.length}`);
          await playWavEntry({ wavBuf: segWav, model: entry.model }, {
            playbackRate: opts.playbackRate || 1.0,
            onEnd: () => { if (!queueCancelled && opts.onEnd) opts.onEnd(); },
            onBlocked: () => { if (!queueCancelled && opts.onFallback) opts.onFallback(); },
            onError: () => { if (!queueCancelled && opts.onFallback) opts.onFallback(); }
          });
          return true;
        }
      } catch (e) {}
    }

    const ctx = ensureAudioContext();
    if (!ctx) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    try {
      if (ctx.state === 'suspended') await ctx.resume();
      if (!entry.audioBuf && entry.wavBuf) {
        entry.audioBuf = await ctx.decodeAudioData(entry.wavBuf.slice(0));
      }
      if (!entry.audioBuf || queueCancelled) {
        if (!queueCancelled && opts.onFallback) opts.onFallback();
        return false;
      }
      const dur = entry.audioBuf.duration;
      const rawStart = segIdx === 0 ? 0 : findNearestSilenceSec(entry.audioBuf, b.start * dur, 1.2);
      const startSec = Math.max(0, Math.min(Math.max(0, dur - 0.5), rawStart));
      const endSec = segIdx === turns.length - 1 ? dur : findNearestSilenceSec(entry.audioBuf, b.end * dur, 1.2);
      const playDur = Math.max(0.5, endSec - startSec);

      const src = ctx.createBufferSource();
      src.buffer = entry.audioBuf;
      src.playbackRate.value = opts.playbackRate || 1.0;
      src.connect(ctx.destination);
      activeSource = src;
      activeAudioPaused = false;
      updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${turns.length}`);
      src.onended = () => {
        if (activeSource === src) {
          activeSource = null;
          activeAudioPaused = false;
        }
        if (!queueCancelled && opts.onEnd) opts.onEnd();
      };
      src.start(0, startSec, playDur);
      return true;
    } catch (e) {
      if (activeSource) activeSource = null;
      if (!queueCancelled && opts.onFallback) opts.onFallback();
      return false;
    }
  }

  return { voice: anyNonExcl || allEnglishVoices[0] || null, pitch: 1.0 };
  }

  function clearQueueTimers() {
    queueTimers.forEach(t => clearTimeout(t));
    queueTimers = [];
  }

  function stopActiveAudio() {
    activeAudioPaused = false;
    if (activeHtmlAudio) {
      try {
        activeHtmlAudio.onended = null;
        activeHtmlAudio.onerror = null;
        activeHtmlAudio.pause();
        activeHtmlAudio.removeAttribute('src');
        activeHtmlAudio.load?.();
      } catch (e) {}
      activeHtmlAudio = null;
    }
    if (activeAudioUrl) {
      try { URL.revokeObjectURL(activeAudioUrl); } catch (e) {}
      activeAudioUrl = '';
    }
    if (activeSource) {
      try {
        activeSource.onended = null;
        activeSource.stop();
        activeSource.disconnect();
      } catch (e) {}
      activeSource = null;
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      try { audioCtx.resume(); } catch (e) {}
    }
  }

  function stopAll() {
    queueCancelled = true;
    queuePaused = false;
    pendingQueueNext = null;
    clearQueueTimers();
    stopActiveAudio();
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        lastSynthCancelTs = Date.now();
      } catch (e) {}
    }
  }

  function pauseCurrent() {
    queuePaused = true;
    if (activeHtmlAudio && !activeHtmlAudio.paused) {
      try {
        activeHtmlAudio.pause();
        activeAudioPaused = true;
        return true;
      } catch (e) {}
    }
    if (activeSource && audioCtx && audioCtx.state === 'running') {
      try {
        audioCtx.suspend();
        activeAudioPaused = true;
        return true;
      } catch (e) {}
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.pause(); return true; } catch (e) {}
    }
    return true;
  }

  function resumeCurrent() {
    queuePaused = false;
    if (pendingQueueNext) {
      const fn = pendingQueueNext;
      pendingQueueNext = null;
      fn();
      return true;
    }
    if (activeHtmlAudio && activeAudioPaused) {
      try {
        activeHtmlAudio.play();
        activeAudioPaused = false;
        return true;
      } catch (e) {}
    }
    if (activeSource && audioCtx && activeAudioPaused) {
      try {
        audioCtx.resume();
        activeAudioPaused = false;
        return true;
      } catch (e) {}
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.resume(); return true; } catch (e) {}
    }
    return false;
  }

  function updateVoiceDiagUI(label) {
    lastSpokenVoiceLabel = label;
    const el = document.getElementById('voice-diag-label');
    if (el) el.textContent = label;
  }

  let activeUtterance = null;

  function splitSpeakChunks(text, maxLen = 240) {
    const clean = String(text || '').trim();
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    const sentences = clean.match(/[^.!?]+[.!?]*\s*/g) || [clean];
    const chunks = [];
    let buf = '';
    for (const s of sentences) {
      if ((buf + s).trim().length <= maxLen) {
        buf += s;
      } else {
        if (buf.trim()) chunks.push(buf.trim());
        buf = s;
      }
    }
    if (buf.trim()) chunks.push(buf.trim());
    return chunks.length ? chunks : [clean];
  }

  /* ---- Gemini TTS (Multi-Model v1beta Compatible + Web Audio API for iOS Safari) ---- */
  function base64ToUint8Array(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function ensureWavArrayBuffer(base64Data, mimeType = '') {
    const raw = base64ToUint8Array(base64Data);
    const isRiff = raw.length >= 4 && raw[0] === 0x52 && raw[1] === 0x49 && raw[2] === 0x46 && raw[3] === 0x46;
    if (isRiff || /wav/i.test(mimeType)) {
      return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    }
    // Raw 16-bit signed PCM 24kHz mono -> prepend 44-byte RIFF WAV header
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
    view.setUint32(16, 16, true);       // PCM chunk size
    view.setUint16(20, 1, true);        // PCM format
    view.setUint16(22, 1, true);        // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);        // block align
    view.setUint16(34, 16, true);       // bits per sample
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);
    new Uint8Array(buffer, 44).set(raw);
    return buffer;
  }

  const TTS_MODELS = [
    'gemini-3.8-flash-tts',
    'gemini-3.8-flash-lite-tts',
    'gemini-3.1-flash-tts-preview',
    'gemini-2.5-flash-preview-tts'
  ];

  function isGeminiTTSEnabled() {
    const C = window.DTCore;
    if (!C) return false;
    return Boolean(C.getApiKey() && Date.now() >= geminiTtsCooldownUntil);
  }

  function getRemainingTtsCount() {
    const C = window.DTCore;
    if (!C) return 0;
    const limit = C.getState()?.ttsTierLimit || 15;
    const stats = C.getTtsQuotaStats?.()?.models || {};
    return TTS_MODELS.reduce((sum, id) => {
      const rec = stats[id];
      if (rec?.exhausted) return sum;
      return sum + Math.max(0, limit - (rec?.ok || 0));
    }, 0);
  }

  let lastTtsError = '';

  function getLastTtsError() {
    return lastTtsError;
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

  function clearTtsCooldown() {
    geminiTtsCooldownUntil = 0;
    lastTtsErrorNotified = false;
    lastTtsError = '';
  }

  function buildGeminiTTSCacheKey(text, opts = {}) {
    return `${opts.voiceName || 'Kore'}|${opts.accent || 'en-US'}|${opts.stylePrompt || ''}|${String(text || '').trim()}`;
  }

  async function synthesizeGeminiTTS(text, opts = {}) {
    if (Date.now() < geminiTtsCooldownUntil) return null;
    const C = window.DTCore;
    const apiKey = C?.getApiKey?.();
    if (!apiKey) return null;

    const cleanText = String(text || '').trim();
    if (!cleanText) return null;

    const key = buildGeminiTTSCacheKey(cleanText, opts);
    if (geminiAudioCache.has(key)) return geminiAudioCache.get(key);
    if (geminiInflight.has(key)) return geminiInflight.get(key);

    const task = (async () => {
      // Check persistent IndexedDB cache first (0 API quota!)
      const idbHit = await idbGetAudio(key);
      if (idbHit && idbHit.wavBuf) {
        let audioBuf = null;
        const ctx = ensureAudioContext();
        if (ctx) {
          try { audioBuf = await ctx.decodeAudioData(idbHit.wavBuf.slice(0)); } catch (e) {}
        }
        const entry = { wavBuf: idbHit.wavBuf, audioBuf, model: (idbHit.model || 'cached') + ' (快取)' };
        geminiAudioCache.set(key, entry);
        return entry;
      }

      const voiceName = opts.voiceName || 'Kore';
      const styleHint = opts.stylePrompt ? `${opts.stylePrompt}` : '';
      const promptText = styleHint ? `Say in a ${styleHint} tone: ${cleanText}` : cleanText;

      // Try 3.8 TTS (structured speechMetadata) first, then 3.1 / 2.5 Preview TTS (v1beta prompt style)
      const attempts = [
        {
          model: 'gemini-3.8-flash-tts',
          body: {
            contents: [{ role: 'user', parts: [styleHint ? { text: cleanText, speechMetadata: { style: styleHint } } : { text: cleanText }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { languageCode: opts.accent || 'en-US', voiceConfig: { prebuiltVoiceConfig: { voiceName } } }
            }
          }
        },
        {
          model: 'gemini-3.8-flash-lite-tts',
          body: {
            contents: [{ role: 'user', parts: [styleHint ? { text: cleanText, speechMetadata: { style: styleHint } } : { text: cleanText }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { languageCode: opts.accent || 'en-US', voiceConfig: { prebuiltVoiceConfig: { voiceName } } }
            }
          }
        },
        {
          model: 'gemini-3.1-flash-tts-preview',
          body: {
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } }
            }
          }
        },
        {
          model: 'gemini-2.5-flash-preview-tts',
          body: {
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } }
            }
          }
        }
      ];

      // Reorder attempts so a previously successful model is tried first (zero wasted round-trips)
      if (preferredTtsModel) {
        attempts.sort((a, b) => (a.model === preferredTtsModel ? -1 : (b.model === preferredTtsModel ? 1 : 0)));
      }

      const quotaStats = C?.getTtsQuotaStats?.();
      const activeAttempts = quotaStats?.models
        ? attempts.filter(a => !quotaStats.models[a.model]?.exhausted)
        : attempts;

      let lastErr = '';
      let saw429 = false;
      for (const att of activeAttempts) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${att.model}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(att.body)
          });
          if (!res.ok) {
            if (res.status === 429) {
              saw429 = true;
              C?.recordTtsUsage?.(att.model, '429');
            }
            lastErr = `${att.model} HTTP ${res.status}`;
            continue;
          }
          const data = await res.json();
          const parts = data?.candidates?.[0]?.content?.parts || [];
          const audioPart = parts.find(p => p.inlineData && p.inlineData.data);
          if (audioPart) {
            preferredTtsModel = att.model;
            C?.recordTtsUsage?.(att.model, 'ok');
            window.DTApp?.renderTtsQuotaPanel?.();
            const wavBuf = ensureWavArrayBuffer(audioPart.inlineData.data, audioPart.inlineData.mimeType || '');
            let audioBuf = null;
            const ctx = ensureAudioContext();
            if (ctx) {
              try { audioBuf = await ctx.decodeAudioData(wavBuf.slice(0)); } catch (e) {}
            }
            const entry = { wavBuf, audioBuf, model: att.model };
            geminiAudioCache.set(key, entry);
            idbPutAudio(key, { wavBuf, model: att.model, savedAt: Date.now() });
            return entry;
          }
          lastErr = `${att.model} 無音訊輸出`;
        } catch (e) {
          lastErr = e.message || '網路異常';
        }
      }

      if (!activeAttempts.length) {
        saw429 = true;
        lastErr = '今日所有 TTS 模型皆已達 429 上限';
      }

      if (saw429) {
        geminiTtsCooldownUntil = Date.now() + 5 * 60 * 1000;
      }

      window.DTApp?.renderTtsQuotaPanel?.();

      if (lastErr) {
        updateVoiceDiagUI(saw429 ? 'Gemini TTS 配額已滿 (429)，改用系統語音' : `Gemini TTS 退回系統語音 (${lastErr})`);
        if (!lastTtsErrorNotified) {
          lastTtsErrorNotified = true;
          window.DTCore?.showToast?.(
            saw429
              ? 'Gemini TTS 配額已用盡（429），已自動切換為系統語音朗讀'
              : `Gemini TTS 暫時無法使用（${lastErr}），已改用系統語音`
          );
        }
      }
      return null;
    })();

    geminiInflight.set(key, task);
    try {
      return await task;
    } finally {
      geminiInflight.delete(key);
    }
  }

  function getMultiSpeakerCacheKey(dialogueSpec = {}) {
    const speakers = Array.isArray(dialogueSpec.speakers) ? dialogueSpec.speakers : [];
    const turns = Array.isArray(dialogueSpec.turns) ? dialogueSpec.turns.filter(t => String(t.text || '').trim()) : [];
    if (speakers.length !== 2 || turns.length < 2) return null;
    const spkSig = speakers.map(s => `${s.alias}:${s.voiceName}:${s.style || ''}`).join(',');
    const turnSig = turns.map(t => `${t.speaker}:${t.style || ''}:${String(t.text).trim()}`).join('|');
    return { key: `MULTI|${spkSig}|${turnSig}`, speakers, turns };
  }

  async function synthesizeMultiSpeakerTTS(dialogueSpec = {}, ttsOpts = {}) {
    if (Date.now() < geminiTtsCooldownUntil) {
      lastTtsError = 'Gemini TTS 429 冷卻中（請稍候或至設定重置）';
      return null;
    }
    const C = window.DTCore;
    const apiKey = C?.getApiKey?.();
    if (!apiKey) {
      lastTtsError = '尚未設定 Gemini API Key';
      return null;
    }

    const parsedSpec = getMultiSpeakerCacheKey(dialogueSpec);
    if (!parsedSpec) {
      lastTtsError = '對話格式不支援雙人合成';
      return null;
    }
    const { key, speakers, turns } = parsedSpec;

    if (geminiAudioCache.has(key)) return geminiAudioCache.get(key);
    if (geminiInflight.has(key)) return geminiInflight.get(key);

    const task = (async () => {
      const idbHit = await idbGetAudio(key);
      if (idbHit && idbHit.wavBuf) {
        let audioBuf = null;
        const ctx = ensureAudioContext();
        if (ctx) {
          try { audioBuf = await ctx.decodeAudioData(idbHit.wavBuf.slice(0)); } catch (e) {}
        }
        const entry = { wavBuf: idbHit.wavBuf, audioBuf, model: (idbHit.model || 'cached') + ' (快取)' };
        geminiAudioCache.set(key, entry);
        lastTtsError = '';
        return entry;
      }

      const speakerVoiceConfigs = speakers.map(sp => ({
        speaker: sp.alias,
        voiceConfig: { prebuiltVoiceConfig: { voiceName: sp.voiceName || 'Kore' } }
      }));

      const spkStyleMap = {};
      speakers.forEach(sp => {
        spkStyleMap[sp.alias] = sp.style || accentToStylePrompt(sp.accent);
      });

      const parts38 = turns.map(t => {
        const baseSt = spkStyleMap[t.speaker] || '';
        const st = t.style ? (baseSt ? `${baseSt}; ${t.style}` : t.style) : baseSt;
        return st ? { text: String(t.text).trim(), speechMetadata: { speaker: t.speaker, style: st } } : { text: String(t.text).trim(), speechMetadata: { speaker: t.speaker } };
      });

      const speakerDirectionLines = speakers.map(sp => `${sp.alias}: ${spkStyleMap[sp.alias]}`).join('\n');
      const scriptText = `Speaker voice & accent directions:\n${speakerDirectionLines}\n\nTTS the following conversation between ${speakers[0].alias} and ${speakers[1].alias}:\n` +
        turns.map(t => `${t.speaker}: ${String(t.text).trim()}`).join('\n');

      const attempts = [
        {
          model: 'gemini-3.8-flash-tts',
          body: {
            contents: [{ role: 'user', parts: parts38 }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { multiSpeakerVoiceConfig: { speakerVoiceConfigs } }
            }
          }
        },
        {
          model: 'gemini-3.8-flash-lite-tts',
          body: {
            contents: [{ role: 'user', parts: parts38 }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { multiSpeakerVoiceConfig: { speakerVoiceConfigs } }
            }
          }
        },
        {
          model: 'gemini-3.1-flash-tts-preview',
          body: {
            contents: [{ parts: [{ text: scriptText }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { multiSpeakerVoiceConfig: { speakerVoiceConfigs } }
            }
          }
        },
        {
          model: 'gemini-2.5-flash-preview-tts',
          body: {
            contents: [{ parts: [{ text: scriptText }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { multiSpeakerVoiceConfig: { speakerVoiceConfigs } }
            }
          }
        }
      ];

      if (preferredTtsModel) {
        attempts.sort((a, b) => (a.model === preferredTtsModel ? -1 : (b.model === preferredTtsModel ? 1 : 0)));
      }

      const quotaStats = C?.getTtsQuotaStats?.();
      const activeAttempts = quotaStats?.models
        ? attempts.filter(a => !quotaStats.models[a.model]?.exhausted)
        : attempts;

      const timeoutMs = typeof ttsOpts.timeoutMs === 'number' && ttsOpts.timeoutMs > 0 ? ttsOpts.timeoutMs : 0;
      const runAttempt = async (att) => {
        const ac = new AbortController();
        let timedOut = false;
        const timer = timeoutMs > 0 ? setTimeout(() => { timedOut = true; ac.abort(); }, timeoutMs) : null;
        const onExtAbort = () => ac.abort();
        if (ttsOpts.signal) {
          if (ttsOpts.signal.aborted) {
            if (timer) clearTimeout(timer);
            const abErr = new Error('已取消生成真人音檔');
            abErr.aborted = true;
            throw abErr;
          }
          ttsOpts.signal.addEventListener('abort', onExtAbort, { once: true });
        }
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${att.model}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(att.body),
            signal: ac.signal
          });
          return res;
        } catch (fetchErr) {
          if (ttsOpts.signal?.aborted) {
            const abErr = new Error('已取消生成真人音檔');
            abErr.aborted = true;
            throw abErr;
          }
          if (timedOut || fetchErr?.name === 'AbortError') {
            throw new Error(timeoutMs > 0 ? `連線逾時（超過 ${Math.round(timeoutMs / 1000)} 秒）` : '連線逾時，請重試');
          }
          throw new Error('網路連線中斷');
        } finally {
          if (timer) clearTimeout(timer);
          if (ttsOpts.signal) ttsOpts.signal.removeEventListener('abort', onExtAbort);
        }
      };

      let lastErr = '';
      let saw429 = false;
      for (const att of activeAttempts) {
        if (ttsOpts.signal?.aborted) {
          lastErr = '已取消生成真人音檔';
          break;
        }
        try {
          let res = await runAttempt(att);
          if (res.status === 503 && !ttsOpts.signal?.aborted) {
            await new Promise(r => setTimeout(r, 1200));
            if (!ttsOpts.signal?.aborted) res = await runAttempt(att);
          }
          if (!res.ok) {
            if (res.status === 429) {
              saw429 = true;
              C?.recordTtsUsage?.(att.model, '429');
            }
            lastErr = `${att.model} HTTP ${res.status}`;
            continue;
          }
          const data = await res.json();
          const parts = data?.candidates?.[0]?.content?.parts || [];
          const audioPart = parts.find(p => p.inlineData && p.inlineData.data);
          if (audioPart) {
            preferredTtsModel = att.model;
            lastTtsError = '';
            C?.recordTtsUsage?.(att.model, 'ok');
            window.DTApp?.renderTtsQuotaPanel?.();
            const wavBuf = ensureWavArrayBuffer(audioPart.inlineData.data, audioPart.inlineData.mimeType || '');
            let audioBuf = null;
            const ctx = ensureAudioContext();
            if (ctx) {
              try { audioBuf = await ctx.decodeAudioData(wavBuf.slice(0)); } catch (e) {}
            }
            const entry = { wavBuf, audioBuf, model: att.model };
            geminiAudioCache.set(key, entry);
            idbPutAudio(key, { wavBuf, model: att.model, savedAt: Date.now() });
            return entry;
          }
          lastErr = `${att.model} 無音訊輸出`;
        } catch (e) {
          lastErr = e.message || '網路異常';
          if (e.aborted) break;
        }
      }

      if (!activeAttempts.length) {
        saw429 = true;
        lastErr = '今日所有 TTS 模型皆已達 429 上限';
      }
      if (saw429) geminiTtsCooldownUntil = Date.now() + 5 * 60 * 1000;
      window.DTApp?.renderTtsQuotaPanel?.();

      lastTtsError = lastErr || '真人音檔生成失敗';
      if (lastErr) {
        updateVoiceDiagUI(saw429 ? 'Gemini TTS 配額已滿 (429)' : `Gemini TTS 失敗 (${lastErr})`);
      }
      return null;
    })();

    geminiInflight.set(key, task);
    try {
      return await task;
    } finally {
      geminiInflight.delete(key);
    }
  }

  async function playWavEntry(entry, opts = {}) {
    stopActiveAudio();
    if (queueCancelled) return;

    // Prefer HTMLAudioElement for WAV playback: on iOS Safari it plays through the media channel
    // (works even when the hardware silent/mute switch is ON) and avoids WebAudio suspend traps.
    if (entry.wavBuf && typeof Audio !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
      try {
        const blob = new Blob([entry.wavBuf], { type: 'audio/wav' });
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.playsInline = true;
        audio.preload = 'auto';
        audio.playbackRate = opts.playbackRate || 1.0;
        try {
          audio.preservesPitch = true;
          audio.webkitPreservesPitch = true;
        } catch (e) {}
        activeHtmlAudio = audio;
        activeAudioUrl = url;
        activeAudioPaused = false;

        let settled = false;
        const cleanup = () => {
          if (activeHtmlAudio === audio) {
            activeHtmlAudio = null;
            activeAudioPaused = false;
          }
          if (activeAudioUrl === url) {
            try { URL.revokeObjectURL(url); } catch (e) {}
            activeAudioUrl = '';
          }
        };
        audio.onended = () => {
          if (settled) return;
          settled = true;
          cleanup();
          if (opts.onEnd) opts.onEnd();
        };
        audio.onerror = () => {
          if (settled) return;
          settled = true;
          cleanup();
          if (opts.onError) opts.onError();
          else if (opts.onEnd) opts.onEnd();
        };

        await audio.play();
        return;
      } catch (e) {
        stopActiveAudio();
        if (e && e.name === 'NotAllowedError') {
          window.DTCore?.showToast?.('⚠️ 瀏覽器阻擋自動播放，請再點一次播放鍵收聽');
          if (opts.onBlocked) { opts.onBlocked(); return; }
        }
        // Otherwise fall through to Web Audio API fallback
      }
    }

    const ctx = ensureAudioContext();
    if (!ctx) {
      if (opts.onError) opts.onError();
      return;
    }
    try {
      if (ctx.state === 'suspended') await ctx.resume();
      if (ctx.state === 'suspended') {
        window.DTCore?.showToast?.('⚠️ 瀏覽器阻擋自動播放，請再點一次播放鍵收聽');
        if (opts.onBlocked) { opts.onBlocked(); return; }
      }
      if (!entry.audioBuf && entry.wavBuf) {
        entry.audioBuf = await ctx.decodeAudioData(entry.wavBuf.slice(0));
      }
      if (!entry.audioBuf || queueCancelled) return;
      const src = ctx.createBufferSource();
      src.buffer = entry.audioBuf;
      src.playbackRate.value = opts.playbackRate || 1.0;
      src.connect(ctx.destination);
      activeSource = src;
      activeAudioPaused = false;
      src.onended = () => {
        if (activeSource === src) {
          activeSource = null;
          activeAudioPaused = false;
        }
        if (opts.onEnd) opts.onEnd();
      };
      src.start(0);
    } catch (e) {
      if (activeSource) activeSource = null;
      if (opts.onError) opts.onError();
      else if (opts.onEnd) opts.onEnd();
    }
  }

  function speakWebSpeech(text, opts = {}) {
    if (!('speechSynthesis' in window)) {
      window.DTCore.showToast('此瀏覽器不支援語音朗讀');
      if (opts.onEnd) opts.onEnd();
      return;
    }
    const hadMic = Boolean(activeRecognition);
    if (hadMic) stopMic();

    let cancelledNow = false;
    if (!opts.keepQueue) {
      const wasBusy = Boolean(
        (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) ||
        activeSource
      );
      if (wasBusy) {
        stopAll();
        cancelledNow = true;
      } else {
        clearQueueTimers();
      }
      queueCancelled = false;
    }

    const chunks = splitSpeakChunks(text, 240);
    if (!chunks.length) {
      if (opts.onEnd) opts.onEnd();
      return;
    }

    const speakChunksSequentially = () => {
      let cIdx = 0;
      const playChunk = (skipVoice = false) => {
        if (queueCancelled && opts.keepQueue) return;
        if (cIdx >= chunks.length) {
          activeUtterance = null;
          if (opts.onEnd) opts.onEnd();
          return;
        }
        const u = new SpeechSynthesisUtterance(chunks[cIdx]);
        activeUtterance = u; // Prevent Chrome/Safari GC from killing onend
        const resolved = skipVoice ? { voice: null, pitch: 1.0 } : (opts._resolvedVoice ? { voice: opts._resolvedVoice, pitch: 1.0 } : pickVoiceForAccent(opts.accent || 'en-US', opts.speakerIndex || 0, opts.gender || null));
        if (resolved.voice) {
          u.voice = resolved.voice;
          u.lang = resolved.voice.lang;
          updateVoiceDiagUI(`${resolved.voice.name} (${resolved.voice.lang})`);
        } else {
          u.lang = opts.accent || 'en-US';
          updateVoiceDiagUI(`系統預設 (${u.lang})`);
        }
        u.volume = 1.0;
        u.rate = opts.rate || 1.0;
        u.pitch = 1.0;
        u.onend = () => {
          if (queueCancelled && opts.keepQueue) return;
          cIdx++;
          playChunk(false);
        };
        u.onerror = (ev) => {
          if (queueCancelled && opts.keepQueue) return;
          const errCode = ev && ev.error ? ev.error : '';
          if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
            activeUtterance = null;
            if (opts.onBlocked) opts.onBlocked(errCode);
            return;
          }
          if (resolved.voice && !skipVoice) {
            // Retry once with system default voice if selected/cloud voice failed
            playChunk(true);
            return;
          }
          cIdx++;
          playChunk(false);
        };
        try {
          if (window.speechSynthesis.paused) window.speechSynthesis.resume();
          window.speechSynthesis.speak(u);
        } catch (e) {
          cIdx++;
          playChunk(false);
        }
      };
      playChunk(false);
    };

    // Delay after mic release (180ms) or speechSynthesis.cancel() (120ms) so browser doesn't drop the new utterance
    const sinceCancel = Date.now() - lastSynthCancelTs;
    const cancelDelay = cancelledNow || sinceCancel < 120 ? Math.max(90, 120 - sinceCancel) : 0;
    const delayMs = hadMic ? 180 : cancelDelay;
    if (delayMs > 0) {
      const t = setTimeout(speakChunksSequentially, delayMs);
      queueTimers.push(t);
    } else {
      speakChunksSequentially();
    }
  }

  function speak(text, opts = {}) {
    unlockIOSAudio();
    if (opts.useGeminiTTS && isGeminiTTSEnabled(opts.module)) {
      if (!opts.keepQueue) {
        stopAll();
        queueCancelled = false;
      }
      const key = buildGeminiTTSCacheKey(text, opts);
      const cached = geminiAudioCache.get(key);
      if (cached) {
        updateVoiceDiagUI(`${cached.model} · ${opts.voiceName || 'Kore'} (${opts.accent || 'en-US'})`);
        playWavEntry(cached, {
          playbackRate: opts.playbackRate || 1.0,
          onEnd: () => { if (!queueCancelled && opts.onEnd) opts.onEnd(); },
          onError: () => speakWebSpeech(text, opts)
        });
        return;
      }
      synthesizeGeminiTTS(text, opts).then((res) => {
        if (queueCancelled) return;
        if (res && (res.audioBuf || res.wavBuf)) {
          updateVoiceDiagUI(`${res.model} · ${opts.voiceName || 'Kore'} (${opts.accent || 'en-US'})`);
          playWavEntry(res, {
            playbackRate: opts.playbackRate || 1.0,
            onEnd: () => { if (!queueCancelled && opts.onEnd) opts.onEnd(); },
            onError: () => speakWebSpeech(text, opts)
          });
        } else {
          speakWebSpeech(text, opts);
        }
      });
      return;
    }
    speakWebSpeech(text, opts);
  }

  /**
   * Segmented playback queue with guaranteed cleanup, Gemini TTS pipelining, and pause between items.
   * items: [{ text, accent, speakerIndex, rate, pauseAfterMs, useGeminiTTS, voiceName, stylePrompt }]
   */
  function playQueue(items, callbacks = {}) {
    const wasBusy = Boolean(
      (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) ||
      activeSource
    );
    if (wasBusy) {
      stopAll();
    } else {
      clearQueueTimers();
    }
    if (!items || !items.length) {
      if (callbacks.onComplete) callbacks.onComplete();
      return;
    }
    queueCancelled = false;
    let idx = 0;

    // Pre-assign distinct Web Speech voices per speakerIndex so A & B never collide on the same voice
    const speakerVoiceMap = new Map();
    const usedQueueVoices = new Set();
    items.forEach((it) => {
      const spkIdx = it.speakerIndex || 0;
      if (!speakerVoiceMap.has(spkIdx)) {
        const picked = pickVoiceForAccent(it.accent || 'en-US', spkIdx, it.gender || null, usedQueueVoices);
        if (picked?.voice) usedQueueVoices.add(picked.voice.name);
        speakerVoiceMap.set(spkIdx, picked?.voice || null);
      }
    });

    function runNext() {
      if (queueCancelled) return;
      if (idx >= items.length) {
        if (callbacks.onComplete) callbacks.onComplete();
        return;
      }
      const item = items[idx];
      const curIdx = idx;
      if (callbacks.onItemStart) callbacks.onItemStart(curIdx, item);

      // Pipeline prefetch next segment while current segment plays
      const nextItem = items[idx + 1];
      if (nextItem && nextItem.useGeminiTTS && isGeminiTTSEnabled(nextItem.module)) {
        synthesizeGeminiTTS(nextItem.text, nextItem);
      }

      speak(item.text, {
        keepQueue: true,
        module: item.module,
        useGeminiTTS: !!item.useGeminiTTS && isGeminiTTSEnabled(item.module),
        voiceName: item.voiceName,
        stylePrompt: item.stylePrompt,
        playbackRate: item.playbackRate,
        accent: item.accent || 'en-US',
        speakerIndex: item.speakerIndex || 0,
        gender: item.gender || null,
        _resolvedVoice: speakerVoiceMap.get(item.speakerIndex || 0) || null,
        rate: item.rate || callbacks.rate || 0.98,
        onBlocked: callbacks.onBlocked,
        onEnd: () => {
          if (queueCancelled) return;
          if (callbacks.onItemEnd) callbacks.onItemEnd(curIdx, item);
          idx++;
          const pauseMs = typeof item.pauseAfterMs === 'number' ? item.pauseAfterMs : (callbacks.pauseMs ?? 600);
          if (idx < items.length) {
            const t = setTimeout(() => {
              if (queueCancelled) return;
              if (queuePaused) {
                pendingQueueNext = runNext;
                return;
              }
              runNext();
            }, pauseMs);
            queueTimers.push(t);
          } else {
            if (callbacks.onComplete) callbacks.onComplete();
          }
        }
      });
    }

    // Pre-synthesize segment 0 first if Gemini TTS is enabled so Stage 2 starts smoothly
    const first = items[0];
    if (first && first.useGeminiTTS && isGeminiTTSEnabled(first.module)) {
      if (callbacks.onPreparing) callbacks.onPreparing();
      synthesizeGeminiTTS(first.text, first).then(() => {
        if (queueCancelled) return;
        if (callbacks.onReady) callbacks.onReady();
        runNext();
      });
      return;
    }

    // Delay after speechSynthesis.cancel() so browser doesn't drop the first utterance
    const sinceCancel = Date.now() - lastSynthCancelTs;
    if (wasBusy || sinceCancel < 120) {
      const startTimer = setTimeout(runNext, Math.max(90, 120 - sinceCancel));
      queueTimers.push(startTimer);
    } else {
      runNext();
    }
  }

  function stopMic() {
    if (activeRecognition) {
      try { activeRecognition.stop(); } catch (e) {}
      activeRecognition = null;
    }
  }

  function startMic(opts = {}) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      window.DTCore.showToast('瀏覽器不支援網頁麥克風，可直接用手機鍵盤語音輸入或打字');
      if (opts.onUnavailable) opts.onUnavailable();
      return;
    }
    stopAll();
    stopMic();
    const rec = new SR();
    rec.lang = opts.lang || 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    activeRecognition = rec;
    if (opts.onStart) opts.onStart();
    rec.onspeechstart = () => {
      if (opts.onSpeechStart) opts.onSpeechStart();
    };
    rec.onresult = (e) => {
      const res0 = e.results?.[0]?.[0];
      const transcript = res0?.transcript || '';
      const confidence = typeof res0?.confidence === 'number' ? res0.confidence : null;
      if (opts.onResult) opts.onResult(transcript, confidence);
    };
    rec.onerror = () => {
      window.DTCore.showToast('未辨識到語音，可再試一次或直接打字');
      if (opts.onError) opts.onError();
    };
    rec.onend = () => {
      activeRecognition = null;
      if (opts.onEnd) opts.onEnd();
    };
    try { rec.start(); } catch (e) { if (opts.onError) opts.onError(); }
  }

  /* ---- Gemini Transcribe 1 (Verbatim STT + Word-Diff Mirror) ---- */
  let activeMediaRec = null;
  let activeMediaStream = null;
  let activeMediaChunks = [];
  let activeMediaTimer = null;

  function _blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => {
        const res = String(fr.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      fr.onerror = () => reject(new Error('音訊讀取失敗'));
      fr.readAsDataURL(blob);
    });
  }

  async function transcribeWithGemini(audioBlob, opts = {}) {
    const C = window.DTCore;
    const apiKey = C?.getApiKey?.();
    if (!apiKey) throw new Error('尚未設定 Gemini API Key');
    if (!audioBlob || audioBlob.size < 256) throw new Error('錄音時間過短，請再試一次');
    const rawMime = String(audioBlob.type || 'audio/webm').split(';')[0].trim() || 'audio/webm';
    const base64 = await _blobToBase64(audioBlob);
    const hint = opts.expectedEn ? ` Expected context (do NOT hallucinate missing words): "${opts.expectedEn}".` : '';
    const body = {
      contents: [{
        parts: [
          { text: `Transcribe the spoken English verbatim.${hint} Preserve omitted endings (-ed, -s), omitted prepositions, or grammatical slips exactly as pronounced; do NOT auto-correct or hallucinate missing words. Output plain text only.` },
          { inlineData: { mimeType: rawMime, data: base64 } }
        ]
      }],
      generationConfig: { temperature: 0, maxOutputTokens: 160 }
    };
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-transcribe-1:generateContent?key=${encodeURIComponent(apiKey)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    );
    if (!resp.ok) {
      const errTxt = await resp.text().catch(() => '');
      throw new Error(`Transcribe 1 (${resp.status}): ${errTxt.slice(0, 120)}`);
    }
    const json = await resp.json();
    const text = String(json?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
    return { text, model: 'gemini-transcribe-1' };
  }

  function stopGeminiMic() {
    if (activeMediaTimer) { clearTimeout(activeMediaTimer); activeMediaTimer = null; }
    if (activeMediaRec && activeMediaRec.state === 'recording') {
      try { activeMediaRec.stop(); } catch (e) {}
    }
    if (activeMediaStream) {
      try { activeMediaStream.getTracks().forEach(t => t.stop()); } catch (e) {}
      activeMediaStream = null;
    }
  }

  async function startGeminiMic(opts = {}) {
    const C = window.DTCore;
    const hasKey = Boolean(C?.getApiKey?.());
    const canRecord = Boolean(navigator?.mediaDevices?.getUserMedia && window.MediaRecorder);
    if (!hasKey || !canRecord || opts.forceWebSpeech) {
      startMic(opts);
      return;
    }
    stopGeminiMic();
    stopMic();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      activeMediaStream = stream;
      const mimeTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const pickedMime = mimeTypes.find(m => MediaRecorder.isTypeSupported?.(m)) || '';
      const mr = pickedMime ? new MediaRecorder(stream, { mimeType: pickedMime }) : new MediaRecorder(stream);
      activeMediaRec = mr;
      activeMediaChunks = [];
      mr.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) activeMediaChunks.push(ev.data); };
      mr.onstart = () => { if (opts.onStart) opts.onStart(); };
      mr.onerror = () => {
        stopGeminiMic();
        if (opts.onError) opts.onError();
      };
      mr.onstop = async () => {
        const chunks = activeMediaChunks;
        activeMediaChunks = [];
        activeMediaRec = null;
        if (activeMediaStream) {
          try { activeMediaStream.getTracks().forEach(t => t.stop()); } catch (e) {}
          activeMediaStream = null;
        }
        if (activeMediaTimer) { clearTimeout(activeMediaTimer); activeMediaTimer = null; }
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        if (opts.onTranscribing) opts.onTranscribing();
        try {
          const res = await transcribeWithGemini(blob, { expectedEn: opts.expectedEn });
          if (opts.onResult) opts.onResult(res.text, { engine: 'gemini-transcribe-1' });
        } catch (err) {
          if (opts.onError) opts.onError(err);
        }
        if (opts.onEnd) opts.onEnd();
      };
      mr.start();
      const maxMs = typeof opts.maxMs === 'number' && opts.maxMs > 0 ? opts.maxMs : 12000;
      activeMediaTimer = setTimeout(() => stopGeminiMic(), maxMs);
    } catch (e) {
      stopGeminiMic();
      startMic(opts);
    }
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
    const C = window.DTCore;
    const esc = C?.escapeHtml ? C.escapeHtml : (s) => String(s || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const html = words.map(w => w.hit
      ? `<span class="px-1 rounded" style="color:var(--success);">${esc(w.text)}</span>`
      : `<span class="px-1 rounded font-semibold underline decoration-rose-400" style="background:rgba(244,63,94,0.16);color:#fda4af;" title="漏唸／未辨識">${esc(w.text)}</span>`
    ).join(' ');

    return { score, hitCount, total, words, missedWords, html };
  }

  function getLastVoiceLabel() {
    return lastSpokenVoiceLabel;
  }

  async function hasCachedMultiSpeaker(dialogueSpec = {}) {
    const parsed = getMultiSpeakerCacheKey(dialogueSpec);
    const key = parsed?.key || '';
    if (!key) return false;
    if (geminiAudioCache.has(key)) return true;
    const hit = await idbGetAudio(key);
    return Boolean(hit && hit.wavBuf);
  }

  async function upgradeMultiSpeakerAudio(dialogueSpec = {}, ttsOpts = {}) {
    if (!dialogueSpec || (dialogueSpec.speakers || []).length !== 2 || (dialogueSpec.turns || []).length < 2) {
      lastTtsError = '對話格式不支援雙人合成';
      return null;
    }
    if (!isGeminiTTSEnabled(dialogueSpec.module)) {
      lastTtsError = !window.DTCore?.getApiKey?.() ? '尚未設定 Gemini API Key' : 'Gemini TTS 目前冷卻中，請稍候或至設定重置';
      return null;
    }
    return synthesizeMultiSpeakerTTS(dialogueSpec, ttsOpts);
  }

  function playMultiSpeakerDialogue(dialogueSpec, callbacks = {}) {
    stopAll();
    queueCancelled = false;
    const mod = dialogueSpec?.module;
    const fallbackItems = callbacks.fallbackItems || [];

    if (callbacks.forceSystem || !dialogueSpec || !isGeminiTTSEnabled(mod) || (dialogueSpec.speakers || []).length !== 2 || (dialogueSpec.turns || []).length < 2) {
      const sysItems = callbacks.forceSystem
        ? fallbackItems.map(it => ({ ...it, useGeminiTTS: false }))
        : fallbackItems;
      playQueue(sysItems, callbacks);
      return;
    }

    if (callbacks.onPreparing) callbacks.onPreparing();
    synthesizeMultiSpeakerTTS(dialogueSpec, { signal: callbacks.signal, timeoutMs: callbacks.timeoutMs }).then((entry) => {
      if (queueCancelled) return;
      if (entry && (entry.audioBuf || entry.wavBuf)) {
        const spkNames = dialogueSpec.speakers.map(s => s.voiceName).join(' × ');
        updateVoiceDiagUI(`${entry.model} · 雙人合併 (${spkNames})`);
        const rate = dialogueSpec.playbackRate || 1.0;
        if (callbacks.onReady) callbacks.onReady(entry);

        let progTimer = null;
        const turns = dialogueSpec.turns || [];
        const weights = turns.map(t => Math.max(8, String(t.text || '').length));
        const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
        let acc = 0;
        const turnBounds = weights.map(w => {
          const start = acc / totalWeight;
          acc += w;
          function findNearestSilenceSec(audioBuf, targetSec, searchRadiusSec = 1.2) {
    const sr = audioBuf.sampleRate;
    const ch = audioBuf.getChannelData(0);
    const winSamples = Math.max(1, Math.floor(sr * 0.03)); // 30ms RMS window
    const minSample = Math.max(0, Math.floor((targetSec - searchRadiusSec) * sr));
    const maxSample = Math.min(ch.length - winSamples, Math.floor((targetSec + searchRadiusSec) * sr));
    if (maxSample <= minSample) return Math.max(0, Math.min(audioBuf.duration, targetSec));

    let bestSample = Math.floor(targetSec * sr);
    let bestScore = Infinity;
    const step = Math.max(1, Math.floor(winSamples / 2));
    for (let i = minSample; i <= maxSample; i += step) {
      let sum = 0;
      for (let j = 0; j < winSamples; j++) {
        const v = ch[i + j];
        sum += v * v;
      }
      const rms = sum / winSamples;
      // Slight bias toward targetSec so we don't jump too far across unrelated silence
      const distSec = Math.abs((i / sr) - targetSec);
      const score = rms + distSec * 0.0002;
      if (score < bestScore) {
        bestScore = score;
        bestSample = i + Math.floor(winSamples / 2);
      }
    }
    return bestSample / sr;
  }

  function findNearestSilenceWavSec(wavBuf, targetSec, searchRadiusSec = 1.2) {
    if (!wavBuf || wavBuf.byteLength <= 44) return targetSec;
    const view = new DataView(wavBuf);
    const sampleRate = view.getUint32(24, true) || 24000;
    const blockAlign = view.getUint16(32, true) || 2;
    const totalSamples = Math.floor((wavBuf.byteLength - 44) / blockAlign);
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
        const byteOffset = 44 + (i + j) * blockAlign;
        if (byteOffset + 1 >= wavBuf.byteLength) break;
        const v = view.getInt16(byteOffset, true) / 32768;
        sum += v * v;
      }
      const rms = sum / winSamples;
      const distSec = Math.abs((i / sampleRate) - targetSec);
      const score = rms + distSec * 0.0002;
      if (score < bestScore) {
        bestScore = score;
        bestSample = i + Math.floor(winSamples / 2);
      }
    }
    return bestSample / sampleRate;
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

  async function playMultiSpeakerSegment(dialogueSpec, segIdx, opts = {}) {
    unlockIOSAudio();
    stopAll();
    queueCancelled = false;
    const parsedSpec = getMultiSpeakerCacheKey(dialogueSpec);
    if (!parsedSpec || segIdx < 0 || segIdx >= parsedSpec.turns.length) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    const { key, turns } = parsedSpec;
    let entry = geminiAudioCache.get(key);
    if (!entry) {
      const idbHit = await idbGetAudio(key);
      if (idbHit && idbHit.wavBuf) {
        entry = { wavBuf: idbHit.wavBuf, audioBuf: null, model: (idbHit.model || 'cached') + ' (快取)' };
        geminiAudioCache.set(key, entry);
      }
    }
    if (queueCancelled) return false;
    if (!entry || (!entry.audioBuf && !entry.wavBuf)) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }

    const weights = turns.map(t => Math.max(8, String(t.text || '').length));
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    const bounds = weights.map(w => {
      const s = acc / totalWeight;
      acc += w;
      return { start: s, end: acc / totalWeight };
    });
    const b = bounds[segIdx];

    // Prefer slicing WAV + HTMLAudioElement (plays through media channel on iOS/mobile even when muted)
    if (entry.wavBuf && entry.wavBuf.byteLength > 44) {
      try {
        const view = new DataView(entry.wavBuf);
        const byteRate = view.getUint32(28, true) || (24000 * 2);
        const dur = (entry.wavBuf.byteLength - 44) / byteRate;
        const rawStart = segIdx === 0 ? 0 : findNearestSilenceWavSec(entry.wavBuf, b.start * dur, 1.2);
        const startSec = Math.max(0, Math.min(Math.max(0, dur - 0.5), rawStart));
        const endSec = segIdx === turns.length - 1 ? dur : findNearestSilenceWavSec(entry.wavBuf, b.end * dur, 1.2);
        const segWav = sliceWavBuffer(entry.wavBuf, startSec, Math.max(startSec + 0.5, endSec));
        if (segWav) {
          updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${turns.length}`);
          await playWavEntry({ wavBuf: segWav, model: entry.model }, {
            playbackRate: opts.playbackRate || 1.0,
            onEnd: () => { if (!queueCancelled && opts.onEnd) opts.onEnd(); },
            onBlocked: () => { if (!queueCancelled && opts.onFallback) opts.onFallback(); },
            onError: () => { if (!queueCancelled && opts.onFallback) opts.onFallback(); }
          });
          return true;
        }
      } catch (e) {}
    }

    const ctx = ensureAudioContext();
    if (!ctx) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    try {
      if (ctx.state === 'suspended') await ctx.resume();
      if (!entry.audioBuf && entry.wavBuf) {
        entry.audioBuf = await ctx.decodeAudioData(entry.wavBuf.slice(0));
      }
      if (!entry.audioBuf || queueCancelled) {
        if (!queueCancelled && opts.onFallback) opts.onFallback();
        return false;
      }
      const dur = entry.audioBuf.duration;
      const rawStart = segIdx === 0 ? 0 : findNearestSilenceSec(entry.audioBuf, b.start * dur, 1.2);
      const startSec = Math.max(0, Math.min(Math.max(0, dur - 0.5), rawStart));
      const endSec = segIdx === turns.length - 1 ? dur : findNearestSilenceSec(entry.audioBuf, b.end * dur, 1.2);
      const playDur = Math.max(0.5, endSec - startSec);

      const src = ctx.createBufferSource();
      src.buffer = entry.audioBuf;
      src.playbackRate.value = opts.playbackRate || 1.0;
      src.connect(ctx.destination);
      activeSource = src;
      activeAudioPaused = false;
      updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${turns.length}`);
      src.onended = () => {
        if (activeSource === src) {
          activeSource = null;
          activeAudioPaused = false;
        }
        if (!queueCancelled && opts.onEnd) opts.onEnd();
      };
      src.start(0, startSec, playDur);
      return true;
    } catch (e) {
      if (activeSource) activeSource = null;
      if (!queueCancelled && opts.onFallback) opts.onFallback();
      return false;
    }
  }

  return { start, end: acc / totalWeight };
        });
        let lastTurnIdx = -1;

        const wavDurSec = (entry.wavBuf && entry.wavBuf.byteLength > 44)
          ? (entry.wavBuf.byteLength - 44) / (24000 * 2)
          : 0;
        const estTotalMs = ((entry.audioBuf?.duration || wavDurSec || turns.length * 3.5) / rate) * 1000;

        if ((callbacks.onProgress || callbacks.onItemStart) && estTotalMs > 0) {
          let elapsedMs = 0;
          let lastTick = Date.now();
          if (callbacks.onItemStart && turns.length) {
            lastTurnIdx = 0;
            callbacks.onItemStart(0, { turnIdx: 0 });
          }
          progTimer = setInterval(() => {
            if (queueCancelled) { clearInterval(progTimer); return; }
            const now = Date.now();
            if (!queuePaused) elapsedMs += (now - lastTick);
            lastTick = now;
            let frac = Math.min(0.99, elapsedMs / Math.max(1, estTotalMs));
            if (activeHtmlAudio && activeHtmlAudio.duration > 0 && !isNaN(activeHtmlAudio.duration)) {
              frac = Math.min(0.99, activeHtmlAudio.currentTime / activeHtmlAudio.duration);
            }
            if (callbacks.onProgress) callbacks.onProgress(Math.min(99, Math.round(frac * 100)));
            if (callbacks.onItemStart && turns.length) {
              const found = turnBounds.findIndex(b => frac >= b.start && frac < b.end);
              const tIdx = found >= 0 ? found : turns.length - 1;
              if (tIdx !== lastTurnIdx) {
                lastTurnIdx = tIdx;
                callbacks.onItemStart(tIdx, { turnIdx: tIdx });
              }
            }
          }, 250);
          queueTimers.push(progTimer);
        }

        playWavEntry(entry, {
          playbackRate: rate,
          onBlocked: () => {
            if (progTimer) clearInterval(progTimer);
            if (callbacks.onBlocked) callbacks.onBlocked();
          },
          onEnd: () => {
            if (progTimer) clearInterval(progTimer);
            if (queueCancelled) return;
            if (callbacks.onProgress) callbacks.onProgress(100);
            if (callbacks.onComplete) callbacks.onComplete();
          },
          onError: () => {
            if (progTimer) clearInterval(progTimer);
            if (!queueCancelled) playQueue(fallbackItems.map(it => ({ ...it, useGeminiTTS: false })), callbacks);
          }
        });
      } else {
        if (callbacks.onSynthesisError) {
          callbacks.onSynthesisError(lastTtsError || '真人音檔生成失敗');
        } else {
          playQueue(fallbackItems.map(it => ({ ...it, useGeminiTTS: false })), callbacks);
        }
      }
    });
  }

  function findNearestSilenceSec(audioBuf, targetSec, searchRadiusSec = 1.2) {
    const sr = audioBuf.sampleRate;
    const ch = audioBuf.getChannelData(0);
    const winSamples = Math.max(1, Math.floor(sr * 0.03)); // 30ms RMS window
    const minSample = Math.max(0, Math.floor((targetSec - searchRadiusSec) * sr));
    const maxSample = Math.min(ch.length - winSamples, Math.floor((targetSec + searchRadiusSec) * sr));
    if (maxSample <= minSample) return Math.max(0, Math.min(audioBuf.duration, targetSec));

    let bestSample = Math.floor(targetSec * sr);
    let bestScore = Infinity;
    const step = Math.max(1, Math.floor(winSamples / 2));
    for (let i = minSample; i <= maxSample; i += step) {
      let sum = 0;
      for (let j = 0; j < winSamples; j++) {
        const v = ch[i + j];
        sum += v * v;
      }
      const rms = sum / winSamples;
      // Slight bias toward targetSec so we don't jump too far across unrelated silence
      const distSec = Math.abs((i / sr) - targetSec);
      const score = rms + distSec * 0.0002;
      if (score < bestScore) {
        bestScore = score;
        bestSample = i + Math.floor(winSamples / 2);
      }
    }
    return bestSample / sr;
  }

  function findNearestSilenceWavSec(wavBuf, targetSec, searchRadiusSec = 1.2) {
    if (!wavBuf || wavBuf.byteLength <= 44) return targetSec;
    const view = new DataView(wavBuf);
    const sampleRate = view.getUint32(24, true) || 24000;
    const blockAlign = view.getUint16(32, true) || 2;
    const totalSamples = Math.floor((wavBuf.byteLength - 44) / blockAlign);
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
        const byteOffset = 44 + (i + j) * blockAlign;
        if (byteOffset + 1 >= wavBuf.byteLength) break;
        const v = view.getInt16(byteOffset, true) / 32768;
        sum += v * v;
      }
      const rms = sum / winSamples;
      const distSec = Math.abs((i / sampleRate) - targetSec);
      const score = rms + distSec * 0.0002;
      if (score < bestScore) {
        bestScore = score;
        bestSample = i + Math.floor(winSamples / 2);
      }
    }
    return bestSample / sampleRate;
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

  async function playMultiSpeakerSegment(dialogueSpec, segIdx, opts = {}) {
    unlockIOSAudio();
    stopAll();
    queueCancelled = false;
    const parsedSpec = getMultiSpeakerCacheKey(dialogueSpec);
    if (!parsedSpec || segIdx < 0 || segIdx >= parsedSpec.turns.length) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    const { key, turns } = parsedSpec;
    let entry = geminiAudioCache.get(key);
    if (!entry) {
      const idbHit = await idbGetAudio(key);
      if (idbHit && idbHit.wavBuf) {
        entry = { wavBuf: idbHit.wavBuf, audioBuf: null, model: (idbHit.model || 'cached') + ' (快取)' };
        geminiAudioCache.set(key, entry);
      }
    }
    if (queueCancelled) return false;
    if (!entry || (!entry.audioBuf && !entry.wavBuf)) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }

    const weights = turns.map(t => Math.max(8, String(t.text || '').length));
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    const bounds = weights.map(w => {
      const s = acc / totalWeight;
      acc += w;
      return { start: s, end: acc / totalWeight };
    });
    const b = bounds[segIdx];

    // Prefer slicing WAV + HTMLAudioElement (plays through media channel on iOS/mobile even when muted)
    if (entry.wavBuf && entry.wavBuf.byteLength > 44) {
      try {
        const view = new DataView(entry.wavBuf);
        const byteRate = view.getUint32(28, true) || (24000 * 2);
        const dur = (entry.wavBuf.byteLength - 44) / byteRate;
        const rawStart = segIdx === 0 ? 0 : findNearestSilenceWavSec(entry.wavBuf, b.start * dur, 1.2);
        const startSec = Math.max(0, Math.min(Math.max(0, dur - 0.5), rawStart));
        const endSec = segIdx === turns.length - 1 ? dur : findNearestSilenceWavSec(entry.wavBuf, b.end * dur, 1.2);
        const segWav = sliceWavBuffer(entry.wavBuf, startSec, Math.max(startSec + 0.5, endSec));
        if (segWav) {
          updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${turns.length}`);
          await playWavEntry({ wavBuf: segWav, model: entry.model }, {
            playbackRate: opts.playbackRate || 1.0,
            onEnd: () => { if (!queueCancelled && opts.onEnd) opts.onEnd(); },
            onBlocked: () => { if (!queueCancelled && opts.onFallback) opts.onFallback(); },
            onError: () => { if (!queueCancelled && opts.onFallback) opts.onFallback(); }
          });
          return true;
        }
      } catch (e) {}
    }

    const ctx = ensureAudioContext();
    if (!ctx) {
      if (opts.onFallback) opts.onFallback();
      return false;
    }
    try {
      if (ctx.state === 'suspended') await ctx.resume();
      if (!entry.audioBuf && entry.wavBuf) {
        entry.audioBuf = await ctx.decodeAudioData(entry.wavBuf.slice(0));
      }
      if (!entry.audioBuf || queueCancelled) {
        if (!queueCancelled && opts.onFallback) opts.onFallback();
        return false;
      }
      const dur = entry.audioBuf.duration;
      const rawStart = segIdx === 0 ? 0 : findNearestSilenceSec(entry.audioBuf, b.start * dur, 1.2);
      const startSec = Math.max(0, Math.min(Math.max(0, dur - 0.5), rawStart));
      const endSec = segIdx === turns.length - 1 ? dur : findNearestSilenceSec(entry.audioBuf, b.end * dur, 1.2);
      const playDur = Math.max(0.5, endSec - startSec);

      const src = ctx.createBufferSource();
      src.buffer = entry.audioBuf;
      src.playbackRate.value = opts.playbackRate || 1.0;
      src.connect(ctx.destination);
      activeSource = src;
      activeAudioPaused = false;
      updateVoiceDiagUI(`${entry.model} · 片段 ${segIdx + 1}/${turns.length}`);
      src.onended = () => {
        if (activeSource === src) {
          activeSource = null;
          activeAudioPaused = false;
        }
        if (!queueCancelled && opts.onEnd) opts.onEnd();
      };
      src.start(0, startSec, playDur);
      return true;
    } catch (e) {
      if (activeSource) activeSource = null;
      if (!queueCancelled && opts.onFallback) opts.onFallback();
      return false;
    }
  }

  return {
    TTS_MODELS,
    GEMINI_VOICES,
    inferGenderFromName,
    routeVoiceName,
    sanitizePersona,
    rollSequentialPersona,
    accentToStylePrompt,
    normalizeLocale,
    refreshVoices,
    populateLockedVoiceSelect,
    pickVoiceForAccent,
    getLastVoiceLabel,
    getLastTtsError,
    isGeminiTTSEnabled,
    getRemainingTtsCount,
    clearTtsCooldown,
    clearAudioCache,
    hasCachedMultiSpeaker,
    upgradeMultiSpeakerAudio,
    unlockAudio: unlockIOSAudio,
    pauseCurrent,
    resumeCurrent,
    speak,
    synthesizeGeminiTTS,
    playQueue,
    playMultiSpeakerDialogue,
    playMultiSpeakerSegment,
    stopAll,
    startMic,
    stopMic,
    transcribeWithGemini,
    startGeminiMic,
    stopGeminiMic,
    diffTranscript
  };
})();
