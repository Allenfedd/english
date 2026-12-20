#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const LEDGER_PATH = path.join(ROOT, 'scripts', 'cooling_ledger.json');
const MANIFEST_PATH = path.join(ROOT, 'data', 'manifest.json');
const PACKS_DIR = path.join(ROOT, 'data', 'packs');
const SEED_OUT_PATH = path.join(ROOT, 'scripts', 'today_seed.json');
const PROMPT_OUT_PATH = path.join(ROOT, 'scripts', 'today_prompt.md');

export function normalizeKey(str) {
  return String(str || '').toLowerCase().trim()
    .replace(/['’`]/g, "'")
    .replace(/[^a-z0-9\s'-]/g, '')
    .replace(/\s+/g, ' ');
}

const GRAMMAR_NODES = [
  { id: 'G01', title: '五大基本骨架與受詞補語', level: 'Lv.1' },
  { id: 'G02', title: '基礎時態與進行式畫面感', level: 'Lv.1' },
  { id: 'G03', title: '完成式時間軸 (have/had + p.p.)', level: 'Lv.1' },
  { id: 'G04', title: '主動 vs. 被動語態與焦點轉換', level: 'Lv.1' },
  { id: 'G05', title: '基本關係子句 (who / which / that)', level: 'Lv.1' },
  { id: 'G06', title: '名詞子句 (that / what / whether)', level: 'Lv.1' },
  { id: 'G07', title: '不定詞 (to V) vs. 動名詞 (V-ing)', level: 'Lv.1' },
  { id: 'G08', title: '情態助動詞與語氣分寸', level: 'Lv.1' },
  { id: 'G09', title: '詞性位置秒判（名／動／形／副）', level: 'Lv.2' },
  { id: 'G10', title: '長修飾語下的主詞動詞一致', level: 'Lv.2' },
  { id: 'G11', title: '介係詞 vs. 連接詞陷阱', level: 'Lv.2' },
  { id: 'G12', title: '讓步與對比結構 (While / Whereas)', level: 'Lv.2' },
  { id: 'G13', title: '條件句與商務假設省略', level: 'Lv.2' },
  { id: 'G14', title: '比較級、倍數與程度修飾', level: 'Lv.2' },
  { id: 'G15', title: '分詞形容詞與使役動詞', level: 'Lv.2' },
  { id: 'G16', title: '平行結構與對等連接詞', level: 'Lv.2' },
  { id: 'G17', title: '動名詞片語當主詞與名詞化', level: 'Lv.3' },
  { id: 'G18', title: '分詞構句與關係子句簡化', level: 'Lv.3' },
  { id: 'G19', title: '非真實假設與遺憾語氣', level: 'Lv.3' },
  { id: 'G20', title: '學術與職場委婉語氣 (Hedging)', level: 'Lv.3' },
  { id: 'G21', title: '強調句與修辭焦點', level: 'Lv.3' },
  { id: 'G22', title: '否定副詞與強調倒裝', level: 'Lv.3' },
  { id: 'G23', title: '進階關係詞與長句銜接', level: 'Lv.3' },
  { id: 'G24', title: '口語自然省略與話語標記', level: 'Lv.3' }
];

const ACCENT_PAIRS = [
  { id: 'gb_au', locales: ['en-GB', 'en-AU'], label: '🇬🇧 英式 × 🇦🇺 澳式', examSafe: true },
  { id: 'us_ca', locales: ['en-US', 'en-CA'], label: '🇺🇸 美式 × 🇨🇦 加式', examSafe: true },
  { id: 'gb_us', locales: ['en-GB', 'en-US'], label: '🇬🇧 英式 × 🇺🇸 美式', examSafe: true },
  { id: 'us_gb', locales: ['en-US', 'en-GB'], label: '🇺🇸 美式 × 🇬🇧 英式', examSafe: true },
  { id: 'au_ca', locales: ['en-AU', 'en-CA'], label: '🇦🇺 澳式 × 🇨🇦 加式', examSafe: true },
  { id: 'nz_au', locales: ['en-NZ', 'en-AU'], label: '🇳🇿 紐式 × 🇦🇺 澳式', examSafe: false },
  { id: 'ie_gb', locales: ['en-IE', 'en-GB'], label: '🇮🇪 愛爾蘭 × 🇬🇧 英式', examSafe: false }
];

const REGIONAL_IDIOM_POOLS = {
  'en-US': ['ballpark', 'rain check', 'cut corners', 'touch base', 'wing it', 'bail on', 'heads up', 'on the same page', 'swamped', 'push back on', 'wrap up', 'keep me posted'],
  'en-GB': ['sort out', 'knackered', 'dodgy', 'spot on', 'faff around', 'gutted', 'quite keen', 'cheeky', 'chuffed', 'fancy a', 'fair play', 'take the mickey'],
  'en-AU': ['no worries', 'flat out', 'reckon', 'heaps', 'suss out', 'no dramas', 'keen as', 'arvo', 'fair dinkum', 'hang on a sec'],
  'en-CA': ['fair enough', 'no doubt', 'sorry to bug you', 'low-key', 'touch base', 'for sure', 'double-check', 'hang tight'],
  'en-NZ': ['sweet as', 'chuffed', 'keen', 'yeah nah', 'heaps good', 'choice'],
  'en-IE': ['grand', 'craic', 'fierce', 'fair play', 'sure look', 'deadly']
};

const NAME_POOL = [
  'Callum', 'Freya', 'Lachlan', 'Sienna', 'Declan', 'Maeve', 'Toby', 'Imogen',
  'Liam', 'Chloe', 'Alistair', 'Gemma', 'Mateo', 'Nadia', 'Kieran', 'Zoe',
  'Owen', 'Priya', 'Rowan', 'Hannah', 'Marcus', 'Clara', 'Theo', 'Pippa',
  'Caleb', 'Sora', 'Gideon', 'Tessa', 'Hugo', 'Mina', 'Connor', 'Ruby',
  'Julian', 'Elena', 'Nolan', 'Phoebe', 'Finn', 'Iris', 'Sam', 'Maya'
];

const PERSONA_DYNAMICS = [
  '繞彎子的英式房東 vs. 有話直說的澳洲租客',
  '厭世資深設計師 vs. 過度樂觀的新創 PM',
  '隨性說走就走的背包客 vs. 極度焦慮的細節控旅伴',
  '冷靜數據派分析師 vs. 感性故事派行銷總監',
  '厭世咖啡師 vs. 剛搬來城市的數位遊牧民族',
  '精打細算的自由接案者 vs. 臨時改需求的甲方窗口',
  '愛吐槽的急診室護理師 vs. 堅持照表操課的實習生',
  '熱衷極簡主義的室友 vs. 囤積癖網購達人',
  '嘴硬心軟的獨立書店老闆 vs. 只看演算法推薦的年輕讀者',
  '熬夜趕論文的博士生 vs. 早起晨跑的室友',
  '想提早下班的資深工程師 vs. 週五下午突然開會的主管',
  '對美食極度挑剔的在地人 vs. 只看網紅打卡的觀光客',
  '怕衝突的和事佬同事 vs. 愛當場拆台的直白業務',
  '剛離職準備 Gap Year 的朋友 vs. 勸人考公職/求穩的親友',
  '講究儀式感的茶道/手沖愛好者 vs. 只喝超商冰美式的效率派',
  '容易緊張的第一次單獨出差者 vs. 老神在在的常飛顧問'
];

const TOPIC_DOMAINS = {
  slang: [
    '合租公寓的暖氣與水電分攤摩擦',
    '朋友聚餐各自點餐卻遇到 AA 制尷尬',
    '二手市集議價與買到瑕疵品的交涉',
    '臨時被放鴿子後的週末備案',
    '健身房或社區瑜伽課的微妙社交規則',
    '鄰居深夜練琴與社區群組的禮貌交鋒'
  ],
  workplace: [
    '跨時區遠端會議的時間喬不攏',
    '客戶臨時加需求但預算不變的委婉推託',
    '新舊系統切換出包時的現場救火',
    '年度績效面談中的加薪與職責談判',
    '外包廠商延誤交件後的責任釐清',
    '跨部門簡報前一天突然改方向的分工協調'
  ],
  culture: [
    '看似省錢的訂閱制與隱形成本悖論',
    '城市咖啡廳限時與筆電禁令的雙面拉鋸',
    '旅遊稅與觀光客過載引發的在地反彈',
    '短影音演算法對專注力與審美疲勞的影響',
    '不同世代對「準時」與「已讀不回」的文化認知差異',
    '無現金社會下街頭藝人與小費文化的轉變'
  ]
};

const VIBE_FILTERS = [
  '快節奏鬥嘴 (Witty Banter)',
  '走心深聊 (Heartfelt & Candid)',
  '犀利剖析 (Investigative)',
  '突發緊急 (Urgent Triage)',
  '輕鬆日常吐苦水 (Everyday Venting)'
];

function pickRandom(arr, count = 1) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function ingestBackupIntoLedger(ledger, backupPath) {
  const backup = readJsonSafe(backupPath, null);
  if (!backup) return;
  const keySet = new Set((ledger.normKeys || []).map(normalizeKey).filter(Boolean));
  if (Array.isArray(backup.words)) {
    backup.words.forEach(w => {
      const k = normalizeKey(w?.normKey || w?.word || '');
      if (k) keySet.add(k);
    });
  }
  ledger.normKeys = Array.from(keySet);
  const gh = backup._vaults?.dt_gen_history || backup.genHistory;
  if (gh && typeof gh === 'object') {
    ['reading', 'listening', 'drama'].forEach(mod => {
      if (Array.isArray(gh[mod]) && gh[mod].length) {
        ledger.recentHistory[mod] = gh[mod].slice(0, 20);
      }
    });
  }
  if (backup._vaults?.dt_grammar_map_state) {
    ledger.grammarMapState = backup._vaults.dt_grammar_map_state;
  }
  if (backup.grammarStats) {
    ledger.grammarStats = backup.grammarStats;
  }
}

function main() {
  const args = process.argv.slice(2);
  const importIdx = args.indexOf('--import-backup');
  const ledger = readJsonSafe(LEDGER_PATH, {
    version: 1,
    lastUpdated: null,
    normKeys: [],
    recentHistory: { reading: [], listening: [], drama: [] },
    grammarMapState: {},
    grammarStats: {}
  });

  if (importIdx !== -1 && args[importIdx + 1]) {
    ingestBackupIntoLedger(ledger, path.resolve(args[importIdx + 1]));
    ledger.lastUpdated = new Date().toISOString();
    fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2));
  }

  // Also scan existing data/packs/*.json for absolute normKey dedup
  const normKeySet = new Set((ledger.normKeys || []).map(normalizeKey).filter(Boolean));
  if (fs.existsSync(PACKS_DIR)) {
    for (const fname of fs.readdirSync(PACKS_DIR)) {
      if (!fname.endsWith('.json')) continue;
      const pack = readJsonSafe(path.join(PACKS_DIR, fname), null);
      if (!pack) continue;
      (pack.words || []).forEach(w => {
        const k = normalizeKey(w?.normKey || w?.word || '');
        if (k) normKeySet.add(k);
      });
    }
  }

  // Grammar priority
  const mapState = ledger.grammarMapState || {};
  const blindNodes = GRAMMAR_NODES.filter(n => mapState[n.id]?.blindspot);
  const unseenNodes = GRAMMAR_NODES.filter(n => !mapState[n.id] || mapState[n.id].status === 'unseen');
  const grammarPool = blindNodes.length >= 3 ? blindNodes : (unseenNodes.length >= 3 ? unseenNodes : GRAMMAR_NODES);
  const pickedGrammar = pickRandom(grammarPool, 4);

  const recentAllChars = new Set();
  const recentPersonas = new Set();
  const recentTitles = { reading: [], listening: [], drama: [] };
  ['reading', 'listening', 'drama'].forEach(mod => {
    const list = (ledger.recentHistory?.[mod] || []).slice(0, 8);
    list.forEach(item => {
      if (item?.topic) recentTitles[mod].push(item.topic);
      if (item?.persona_dynamic) recentPersonas.add(item.persona_dynamic);
      (item?.characters || []).forEach(c => recentAllChars.add(c));
    });
  });

  const freshNames = NAME_POOL.filter(n => !recentAllChars.has(n));
  const namePoolToUse = freshNames.length >= 8 ? freshNames : NAME_POOL;
  const names = pickRandom(namePoolToUse, 8);

  const freshPersonas = PERSONA_DYNAMICS.filter(p => !recentPersonas.has(p));
  const personaPoolToUse = freshPersonas.length >= 3 ? freshPersonas : PERSONA_DYNAMICS;
  const personas = pickRandom(personaPoolToUse, 3);

  const examAccents = ACCENT_PAIRS.filter(a => a.examSafe);
  const casualAccents = ACCENT_PAIRS;

  const listen1Accent = pickRandom(examAccents, 1)[0];
  const listen2Accent = pickRandom(casualAccents.filter(a => a.id !== listen1Accent.id), 1)[0];
  const dramaAccent = pickRandom(casualAccents, 1)[0];

  const getIdiomsForLocales = (locales) => {
    const pool = locales.flatMap(loc => (REGIONAL_IDIOM_POOLS[loc] || []).map(expr => `${expr} (${loc})`));
    return pickRandom(pool, 4);
  };

  const today = new Date().toISOString().slice(0, 10);
  const seed = {
    date: today,
    reading: [
      {
        slot: 'R1',
        track: 'DAILY',
        level: 'B1',
        domain: 'culture',
        topicAngle: pickRandom(TOPIC_DOMAINS.culture, 1)[0],
        targetGrammar: pickedGrammar[0],
        avoidTitles: recentTitles.reading.slice(0, 5)
      },
      {
        slot: 'R2',
        track: 'IELTS',
        level: 'B2',
        domain: 'workplace',
        topicAngle: pickRandom(TOPIC_DOMAINS.workplace, 1)[0],
        targetGrammar: pickedGrammar[1],
        avoidTitles: recentTitles.reading.slice(0, 5)
      }
    ],
    listening: [
      {
        slot: 'L1',
        track: 'TOEIC',
        level: 'B1',
        domain: 'workplace',
        topicAngle: pickRandom(TOPIC_DOMAINS.workplace, 1)[0],
        accentPair: listen1Accent,
        speakers: [names[0], names[1]],
        persona: personas[0],
        vibe: pickRandom(VIBE_FILTERS, 1)[0],
        positiveIdiomCandidates: getIdiomsForLocales(listen1Accent.locales),
        targetGrammar: pickedGrammar[2],
        avoidTitles: recentTitles.listening.slice(0, 5)
      },
      {
        slot: 'L2',
        track: 'CASUAL',
        level: 'B2',
        domain: 'slang',
        topicAngle: pickRandom(TOPIC_DOMAINS.slang, 1)[0],
        accentPair: listen2Accent,
        speakers: [names[2], names[3]],
        persona: personas[1],
        vibe: pickRandom(VIBE_FILTERS, 1)[0],
        positiveIdiomCandidates: getIdiomsForLocales(listen2Accent.locales),
        targetGrammar: pickedGrammar[3],
        avoidTitles: recentTitles.listening.slice(0, 5)
      }
    ],
    drama: {
      slot: 'D1',
      track: '職場／生活微短劇',
      level: 'B1',
      domain: 'slang',
      topicAngle: pickRandom([...TOPIC_DOMAINS.slang, ...TOPIC_DOMAINS.workplace], 1)[0],
      accentPair: dramaAccent,
      speakers: [names[4], names[5]],
      persona: personas[2],
      vibe: pickRandom(VIBE_FILTERS, 1)[0],
      positiveIdiomCandidates: getIdiomsForLocales(dramaAccent.locales),
      targetGrammar: pickedGrammar[0],
      avoidTitles: recentTitles.drama.slice(0, 5)
    },
    blockedNormKeysCount: normKeySet.size,
    blockedNormKeysSample: Array.from(normKeySet).slice(-120)
  };

  fs.writeFileSync(SEED_OUT_PATH, JSON.stringify(seed, null, 2));
  const promptMd = buildPromptMarkdown(seed);
  fs.writeFileSync(PROMPT_OUT_PATH, promptMd);
  console.log(`Generated seed for ${today} -> ${SEED_OUT_PATH}`);
  console.log(`Generated prompt -> ${PROMPT_OUT_PATH}`);
  console.log(`Blocked normKeys in ledger: ${normKeySet.size}`);
  console.log(`Grammar targets: ${pickedGrammar.map(g => `${g.id}(${g.title})`).join(', ')}`);
}

function buildPromptMarkdown(seed) {
  const avoidWords = seed.blockedNormKeysSample.length
    ? seed.blockedNormKeysSample.join(', ')
    : '(none yet)';

  const readingPrompts = seed.reading.map(r => `### ${r.slot} (${r.track} · ${r.level})
- Topic / Angle: ${r.topicAngle}
- Target Grammar Node: ${r.targetGrammar.id} (${r.targetGrammar.title})
- Avoid Overlapping Recent Titles: ${r.avoidTitles.length ? r.avoidTitles.join(' | ') : '(none)'}
- Prompt Instruction:
  Generate a ${r.track} reading passage (${r.level}, ${r.level === 'B1' ? '160-220' : '220-320'} words, 3 paragraphs) grounded in "${r.topicAngle}" and naturally illustrating [${r.targetGrammar.id}] ${r.targetGrammar.title}.
  Start JSON with "_angle_card" FIRST, then "sentences", then "summary_zh". Keep punctuation at the END of each chunk, align "lit_zh" '/' count strictly with chunks.length - 1, mark ONLY core S+V in "core_idx", use unified "highlights" with "roles", use "answerIndex" on "questions", and omit "paragraphs", "vocab_glossary", and "meta_tags".`).join('\n\n');

  const listeningPrompts = seed.listening.map(l => `### ${l.slot} (${l.track} · ${l.level})
- Speakers & Accents: ${l.speakers[0]} (${l.accentPair.locales[0]}) & ${l.speakers[1]} (${l.accentPair.locales[1]})
- Persona Dynamic: ${l.persona}
- Vibe: ${l.vibe}
- Topic / Angle: ${l.topicAngle}
- Positive Regional Idiom Candidates (pick 1-2 if natural, optional): ${l.positiveIdiomCandidates.join(' | ')}
- Target Grammar Node: ${l.targetGrammar.id} (${l.targetGrammar.title})
- Avoid Overlapping Recent Titles: ${l.avoidTitles.length ? l.avoidTitles.join(' | ') : '(none)'}
- Prompt Instruction:
  Generate a realistic ${l.track} listening dialogue (${l.level}) between ${l.speakers[0]} (${l.accentPair.locales[0]}) and ${l.speakers[1]} (${l.accentPair.locales[1]}).
  Start JSON with "_scene_card" FIRST. Output "cloze_words" (verbatim 1-3 word substrings from each segment's "text"), use "answerIndex" on "toeic_questions" and "part5_quiz", keep "xray_highlights[].exact_quote" verbatim, and omit "cloze_template" and "meta_tags".`).join('\n\n');

  const d = seed.drama;
  const dramaPrompt = `### ${d.slot} (${d.track} · ${d.level})
- Speakers & Accents: Role A = ${d.speakers[0]} (${d.accentPair.locales[0]}), Role B = ${d.speakers[1]} (${d.accentPair.locales[1]})
- Persona Dynamic: ${d.persona}
- Vibe: ${d.vibe}
- Topic / Angle: ${d.topicAngle}
- Positive Regional Idiom Candidates (pick 1-2 if natural, optional): ${d.positiveIdiomCandidates.join(' | ')}
- Target Grammar Node: ${d.targetGrammar.id} (${d.targetGrammar.title})
- Avoid Overlapping Recent Titles: ${d.avoidTitles.length ? d.avoidTitles.join(' | ') : '(none)'}
- Prompt Instruction:
  Write a natural micro-drama dialogue (${d.level}) where Role B (${d.speakers[1]}) weaves in the target words and [${d.targetGrammar.id}] naturally.
  Start JSON with "_scene_card" FIRST, place "episode_summary" AFTER "dialogue", leave Role A's "acting_cue_zh" and "l2_anti_literal_hint" as "", fill Role B's cues, include "bonus_improv_line", and omit "used_target_words", "used_target_idioms", "has_target_grammar", and "meta_tags".`;

  return `# Daily Pack Generation Prompts (${seed.date})

> Full Schema & Field Reference: \`docs/04_DAILY_GENERATOR_SPEC.md\`

## System Baseline (\`coachProfile: 'min'\`)
1. NATURAL TAIWANESE MANDARIN: All Traditional Chinese translations and explanations MUST sound like natural everyday Taiwanese spoken Mandarin; strictly avoid stiff translationese (never translate "mate" as 「夥伴」).
2. STRICT ACCENT & LEXICAL ISOLATION: Match each speaker's vocabulary and spelling to their assigned region (do NOT restrict "gonna"/"wanna" to en-US).
3. CONCISE UI LENGTH CAP: Keep every single-line note/explanation crisp and under 40 Traditional Chinese characters.
4. ANTI-CLICHÉ: Never use "How are you? I'm fine.", "Furthermore", "Moreover", "In conclusion", or uplifting magazine clichés.

---

## Reading (2 Passages)
${readingPrompts}

---

## Listening (2 Dialogues)
${listeningPrompts}

---

## Micro-Drama (1 Episode)
${dramaPrompt}

---

## New Vocabulary (10–15 B1–C1 Words)
- Extract/curate 10–15 high-value B1–C1 words (no A1–A2 filler, no \`srsBox\`/\`nextReviewDate\`/\`modeLevel\`).
- **STRICT DEDUP — Do NOT include any of these existing normKeys**:
  ${avoidWords}
`;
}

main();
