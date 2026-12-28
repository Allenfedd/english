import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'docs', '_CONTRACTS.md');

const FILE_ROLES = {
  'js/config.js': '集中設定檔（CEFR 難度檔、鷹架檔、模組開關、API 調校與配額）',
  'js/shared_matrix.js': '單一事實來源（口音區域鎖、主題/衝突/角色矩陣）',
  'js/data.js': '靜態種子資料與文法節點定義（G01–G24）',
  'js/core.js': '核心門面（狀態 CRUD、IDB offload、歷史/週末/指標、工廠組裝與 206 匯出鍵）',
  'js/core_ui.js': 'DTCore 子模組：圖示、字體縮放、Toast、單字/句型卡與頂部指標渲染',
  'js/core_ai.js': 'DTCore 子模組：Gemini API、word cache、錯誤橫幅、ActiveGen 與 Decision2',
  'js/core_vaults_logs.js': 'DTCore 子模組：雙 Vault、零成本跟讀、error/input/output log 與 AI 配額',
  'js/core_grammar_diversity.js': 'DTCore 子模組：G01–G27/M01–M03 文法地圖、Coach Picks 與多樣性控制',
  'js/core_sync.js': 'DTCore 子模組：備份/還原/合併、靜態教材同步、Gist 同步與 compact state',
  'js/exam_long_shared.js': '週末長篇共用輔助（reading/listening 共用 breakdown 與捲動定位）',
  'js/reading.js': '精讀門面（狀態機、正規化、AI 產文、R2S/Recall/X-Ray 互動與 90 匯出鍵）',
  'js/reading_exam_long.js': 'DTReading 子模組：週末長篇閱讀（倒數、多篇/match_heading/TFNG 與詳解 UI）',
  'js/reading_lookup.js': 'DTReading 子模組：4 層點字查詞、AI 補全與 0-Token 系統朗讀器',
  'js/reading_render.js': 'DTReading 子模組：Landing、Pre-Read、Stage 1–3 與 X-Ray HTML 樣板',
  'js/listening.js': '精聽門面（狀態機、正規化、AI 產文、判分 isNoteAnswerCorrect 與 72 匯出鍵）',
  'js/listening_exam_long.js': 'DTListening 子模組：週末長篇精聽（多段播放、ielts_monologue 與詳解 UI）',
  'js/listening_render.js': 'DTListening 子模組：Stage 1–3、題組、TTS 橫幅與重播按鈕 HTML 樣板',
  'js/drama.js': '情境微劇模組（角色扮演、L2 反直譯提示、成語獎勵）',
  'js/speaking.js': '口說模組（自由對練、customMission、語音輸入整合）',
  'js/writing_coach.js': '寫作批改教練（IELTS 5–8.5 Rubric、防幻覺校驗）',
  'js/grammar.js': '文法地圖與練習引擎（G01–G24、錯誤日誌、grammar_drills）',
  'js/grammar_lessons_data.js': 'DTGrammar 靜態教案資料（LESSONS 規則、TOEIC/IELTS 升級範例）',
  'js/vocab.js': '單字庫與複習 UI（state.words、詞彙統計）',
  'js/chunk_srs.js': '語塊 SRS 間隔重複引擎（SM-2、Leech 暫停、每日配額）',
  'js/extensive_input.js': '泛讀/泛聽額外輸入推薦',
  'js/strategy.js': 'v6.2 考試策略層（20 張策略卡、計時訓練、快閃）',
  'js/voice.js': '語音合成與配音選角（系統 TTS + Gemini TTS 快取）',
  'js/weekend.js': '週末深讀/長篇精聽入口與狀態整合',
  'scripts/generator_lottery.mjs': '每日／週末產包冷卻抽籤與模板渲染引擎（Prompt 外置於 scripts/prompts/*.md）',
  'scripts/validate_and_pack.mjs': '產包校驗器（R1–R10、W2/W5、ielts_notes）與打包寫入',
  'scripts/pack.mjs': '打包輔助入口',
  'scripts/gen_codemap.mjs': '自動產生 docs/_CODEMAP.md 函式起訖行號與工廠依賴表',
  'scripts/gen_contract_audit.mjs': '自動產生 docs/_CONTRACTS.md 活規格、四方契約與測試反查表',
  'tools/handout_v2/SKILL.md': '英文講義 v2 家教生成技能與防幻覺規範'
};

const LISTENING_FILES = ['js/listening.js', 'js/listening_render.js', 'js/listening_exam_long.js'];
const READING_FILES = ['js/reading.js', 'js/reading_render.js', 'js/reading_exam_long.js', 'js/reading_lookup.js'];
const DAILY_PROMPT_FILES = ['scripts/prompts/daily_pack.md', 'scripts/generator_lottery.mjs'];
const WEEKEND_PROMPT_FILES = ['scripts/prompts/weekend_pack.md', 'scripts/generator_lottery.mjs'];

const CONTRACT_CHECKS = [
  {
    module: 'Listening（平日 CASUAL/IELTS）',
    field: 'ielts_notes.topic_heading',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'topic_heading' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: 'notes.topic_heading' },
    consumer: { file: LISTENING_FILES, pattern: 'notes.topic_heading' },
    note: '非 TOEIC 軌標題'
  },
  {
    module: 'Listening（平日 CASUAL/IELTS）',
    field: 'ielts_notes.bullets[].prefix / suffix / blank_answer',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'blank_answer' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: 'b.blank_answer' },
    consumer: { file: LISTENING_FILES, pattern: 'b.prefix' },
    note: '填空題物件陣列（禁用純字串）'
  },
  {
    module: 'Listening（平日）',
    field: 'speakers.{A,B}',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'OBJECT keyed by' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: 'listenings[i].speakers' },
    consumer: { file: LISTENING_FILES, pattern: 'pack.speakers' },
    note: '物件鍵 A/B（週末才是陣列）'
  },
  {
    module: 'Listening（平日）',
    field: 'xray_highlights[].note_zh',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'note_zh' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: 'xray_highlights' },
    consumer: { file: LISTENING_FILES, pattern: 'h.note_zh' },
    note: '平日讀 note_zh；週末 Prompt 寫 tip_zh'
  },
  {
    module: 'Listening（平日）',
    field: 'connected_speech[].tip_zh',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'connected_speech' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: 'cs.tip_zh' },
    consumer: { file: LISTENING_FILES, pattern: 'c.tip_zh' },
    note: '連音提示（搭配 sound_hint）'
  },
  {
    module: 'Listening（平日 TOEIC）',
    field: 'toeic_questions[].answerIndex',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'answerIndex' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: 'q.answerIndex' },
    consumer: { file: LISTENING_FILES, pattern: 'toeic_questions' },
    note: '0-based 選擇題索引'
  },
  {
    module: 'Listening（週末）',
    field: 'sets[].speakers[] / questions[]',
    producer: { file: WEEKEND_PROMPT_FILES, pattern: 'EXACT FIELD NAMES' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: 'longListenings' },
    consumer: { file: LISTENING_FILES, pattern: 'set.speakers' },
    note: '長篇精聽獨立 schema（陣列型 speakers）'
  },
  {
    module: 'Reading（平日）',
    field: 'recall_drills[] (R2)',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'recall_drills' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: 'recall_drills' },
    consumer: { file: READING_FILES, pattern: 'recall_drills' },
    note: '主動回想練習（3 題/篇）'
  },
  {
    module: 'Reading（平日）',
    field: 'read_to_speak_starter / models (R5)',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'read_to_speak_starter' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: 'read_to_speak_starter' },
    consumer: { file: READING_FILES, pattern: 'read_to_speak' },
    note: '讀後轉說鷹架與雙軌範文'
  },
  {
    module: 'Drama（平日）',
    field: 'dialogue[].acting_cue_zh / l2_anti_literal_hint',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'acting_cue_zh' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: 'l2_anti_literal_hint' },
    consumer: { file: 'js/drama.js', pattern: 'acting_cue_zh' },
    note: 'Role B 必填情緒提示與反直譯提示'
  },
  {
    module: 'Grammar（跨模組）',
    field: 'grammar_drills[] (R3)',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'grammar_drills' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: 'validateGrammarDrills' },
    consumer: { file: 'js/grammar.js', pattern: 'grammarDrillsIndex' },
    note: '打包後寫入 grammarDrillsIndex；需 100% 覆蓋當日 grammar_ids 聯集'
  },
  {
    module: 'Drama（延伸）',
    field: 'dialogue[].beat_zh',
    producer: { file: 'js/drama.js', pattern: 'EXTENSION 5-BEAT' },
    validator: { file: DAILY_PROMPT_FILES, pattern: 'beat_zh' },
    consumer: { file: 'tools/handout_v2/SKILL.md', pattern: 'beat_zh' },
    note: '10 輪 5-Beat 談判路標（B1:8 / A2+:6）；播演 UI 標籤並映射講義 signpost'
  },
  {
    module: 'Drama（延伸續拍）',
    field: '_extEp / _extHistory / _extBrief',
    producer: { file: 'js/drama.js', pattern: '_extHistory' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: '_extEp' },
    consumer: { file: 'js/drama.js', pattern: 'continueExtensionEpisode' },
    note: '獨立於 state.sitcomHistory；匯出 JSON 自帶近 3 集摘要與原始事件脈絡'
  },
  {
    module: 'Speaking（延伸）',
    field: '_isExtension / _splitChunks',
    producer: { file: 'js/speaking.js', pattern: '_splitChunks' },
    validator: { file: 'scripts/validate_and_pack.mjs', pattern: '_splitChunks' },
    consumer: { file: 'tools/handout_v2/SKILL.md', pattern: '_splitChunks' },
    note: 'chunks[0..2] 主攻 + chunks[3..4] 加分；與頂層 customMission 隔離'
  }
];

function readLines(rel) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) return [];
  return fs.readFileSync(abs, 'utf8').split(/\r?\n/);
}

function fileStats(rel) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) return null;
  const stat = fs.statSync(abs);
  const raw = fs.readFileSync(abs, 'utf8');
  const lines = raw.split(/\r?\n/).length;
  return { rel, lines, kb: (stat.size / 1024).toFixed(1), raw };
}

function findFirstLine(relOrList, needle) {
  const list = Array.isArray(relOrList) ? relOrList : [relOrList];
  for (const rel of list) {
    const lines = readLines(rel);
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes(needle)) return { file: rel, line: i + 1 };
    }
  }
  return null;
}

function findEnclosingFunction(lines, lineIdx) {
  const fnRe = /(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/;
  for (let i = lineIdx; i >= Math.max(0, lineIdx - 400); i--) {
    const m = lines[i].match(fnRe);
    if (m) return `${m[1]} (L${i + 1})`;
  }
  return '—';
}

function extractConfigSummary() {
  const abs = path.join(ROOT, 'js/config.js');
  const raw = fs.readFileSync(abs, 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(raw, sandbox);
  return sandbox.window.DTConfig?.DEFAULT_CONFIG || null;
}

function scanStorageKeys() {
  const jsDir = path.join(ROOT, 'js');
  const keys = [];
  const keyRe = /const\s+([A-Z0-9_]*KEY[A-Z0-9_]*)\s*=\s*['"]([^'"]+)['"]/;
  const prefixRe = /const\s+([A-Z0-9_]*PREFIX[A-Z0-9_]*)\s*=\s*['"]([^'"]+)['"]/;
  for (const name of fs.readdirSync(jsDir).sort()) {
    if (!name.endsWith('.js')) continue;
    const rel = `js/${name}`;
    const lines = readLines(rel);
    lines.forEach((line, idx) => {
      const m = line.match(keyRe) || line.match(prefixRe);
      if (m) {
        keys.push({ rel, line: idx + 1, constName: m[1], keyVal: m[2] });
      }
    });
  }
  return keys;
}

function scanRuntimeAiCalls() {
  const jsDir = path.join(ROOT, 'js');
  const calls = [];
  const callRe = /\b(callGeminiJSON|callGeminiText|callGemini|callGeminiAudio)\s*\(/;
  for (const name of fs.readdirSync(jsDir).sort()) {
    if (!name.endsWith('.js')) continue;
    const rel = `js/${name}`;
    const lines = readLines(rel);
    lines.forEach((line, idx) => {
      const m = line.match(callRe);
      if (!m) return;
      if (/function\s+(callGeminiJSON|callGeminiText|callGemini|callGeminiAudio)\b/.test(line)) return;
      const snippet = lines.slice(idx, Math.min(lines.length, idx + 8)).join(' ');
      const opts = [];
      const tl = snippet.match(/thinkingLevel\s*:\s*['"]?([\w.()]+)['"]?/);
      const cp = snippet.match(/coachProfile\s*:\s*['"]([^'"]+)['"]/);
      const mt = snippet.match(/maxOutputTokens\s*:\s*([^,}\s]+)/);
      const to = snippet.match(/timeoutMs\s*:\s*([^,}\s]+)/);
      if (tl) opts.push(`thinking:${tl[1]}`);
      if (cp) opts.push(`profile:${cp[1]}`);
      if (mt) opts.push(`maxTok:${mt[1]}`);
      if (to) opts.push(`timeout:${to[1]}`);
      const fn = findEnclosingFunction(lines, idx);
      calls.push({ rel, line: idx + 1, api: m[1], fn, opts: opts.join(', ') || 'default' });
    });
  }
  return calls;
}

function scanGeneratorPromptSections() {
  const sections = [];
  const dailyFiles = ['scripts/prompts/daily_pack.md', 'scripts/generator_lottery.mjs'];
  const weekendFiles = ['scripts/prompts/weekend_pack.md', 'scripts/generator_lottery.mjs'];
  const patterns = [
    { label: 'Reading 規格 / R2 / R5', files: dailyFiles, re: /^##\s+1\.\s+Readings/ },
    { label: 'Listening 共用規則與 EXACT FIELD NAMES', files: dailyFiles, re: /^##\s+2\.\s+Listenings/ },
    { label: 'Micro-Drama 規格', files: dailyFiles, re: /^##\s+3\.\s+Micro-Drama/ },
    { label: 'Grammar Drills 規格 (R3)', files: dailyFiles, re: /^##\s+4\.\s+Grammar Drills/ },
    { label: '週末產包 Prompt (W2/W5)', files: weekendFiles, re: /(?:function buildWeekendPrompt|^#\s+.*Weekend)/i }
  ];
  for (const p of patterns) {
    let found = null;
    for (const rel of p.files) {
      const lines = readLines(rel);
      const idx = lines.findIndex(l => p.re.test(l));
      if (idx !== -1) {
        found = { label: p.label, file: rel, line: idx + 1 };
        break;
      }
    }
    if (found) sections.push(found);
  }
  return sections;
}

function scanPackDrifts() {
  const packsDir = path.join(ROOT, 'data', 'packs');
  const drifts = [];
  if (!fs.existsSync(packsDir)) return drifts;
  const files = fs.readdirSync(packsDir).filter(f => f.endsWith('.json')).sort();
  for (const f of files) {
    const isWeekend = f.includes('weekend');
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(path.join(packsDir, f), 'utf8'));
    } catch (e) {
      drifts.push(`[JSON ERROR] \`data/packs/${f}\`: ${e.message}`);
      continue;
    }
    const listenings = parsed.recentHistory?.listening || [];
    for (const item of listenings) {
      const d = item.data || {};
      if (isWeekend || d.track === '長篇精聽') continue;
      if (Array.isArray(d.speakers)) {
        drifts.push(`[Schema Drift] \`data/packs/${f}\` → \`${item.id}\` (${d.track}): \`speakers\` 是陣列，平日前端預期物件 \`{ A, B }\``);
      }
      if (d.track !== 'TOEIC') {
        const n = d.ielts_notes;
        if (!n || typeof n !== 'object' || !n.topic_heading || !Array.isArray(n.bullets) || n.bullets.some(b => typeof b !== 'object' || !b || b.prefix === undefined || b.suffix === undefined)) {
          drifts.push(`[CRIT] \`data/packs/${f}\` → \`${item.id}\` (${d.track}): \`ielts_notes\` 格式不符（缺 topic_heading 或 bullets 非物件陣列）`);
        }
      }
      if ((d.xray_highlights || []).some(h => h.tip_zh && !h.note_zh)) {
        drifts.push(`[Key Drift] \`data/packs/${f}\` → \`${item.id}\` (${d.track}): \`xray_highlights\` 使用 \`tip_zh\` 而非 \`note_zh\`（X-Ray 提示會空白）`);
      }
      if ((d.connected_speech || []).some(c => c.tip && !c.tip_zh)) {
        drifts.push(`[Key Drift] \`data/packs/${f}\` → \`${item.id}\` (${d.track}): \`connected_speech\` 使用 \`tip\` 而非 \`tip_zh\`（連音提示會空白）`);
      }
    }
  }
  return drifts;
}

function scanTests() {
  const testDir = path.join(ROOT, 'tests');
  if (!fs.existsSync(testDir)) return [];
  const results = [];
  const modRefRe = /['"](?:\.\/|\.\.\/)?((?:js|scripts)\/[A-Za-z0-9_.-]+\.(?:js|mjs))['"]/g;
  for (const f of fs.readdirSync(testDir).sort()) {
    if (!f.endsWith('.test.mjs')) continue;
    const rel = `tests/${f}`;
    const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const lines = raw.split(/\r?\n/);
    const cases = [];
    const mods = new Set();
    lines.forEach((line, idx) => {
      const m = line.match(/^test\(['"]([^'"]+)['"]/);
      if (m) cases.push(`${m[1]} (L${idx + 1})`);
    });
    let mm;
    while ((mm = modRefRe.exec(raw)) !== null) {
      mods.add(mm[1]);
    }
    results.push({ rel, lines: lines.length, cases, modules: [...mods].sort() });
  }
  return results;
}

const HANDOUT_FILES = [
  'tools/handout_v2/rw_template_v2.html',
  'tools/handout_v2/speaking_template_v2.html',
  'tools/handout_v2/SKILL.md'
];

function inferHandoutPattern(field) {
  const key = field.split(/\s|\(/)[0].split('.').pop().replace(/\[\]/g, '').replace(/\{.*\}/g, '').trim();
  if (!key || key === '/') return null;
  if (key.includes('/')) return key.split('/')[0].trim();
  return key;
}

function main() {
  const targetFiles = [
    ...fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).sort().map(f => `js/${f}`),
    ...fs.readdirSync(path.join(ROOT, 'scripts')).filter(f => f.endsWith('.mjs')).sort().map(f => `scripts/${f}`),
    'tools/handout_v2/SKILL.md'
  ];
  const stats = targetFiles.map(fileStats).filter(Boolean);
  const cfg = extractConfigSummary();
  const storageKeys = scanStorageKeys();
  const aiCalls = scanRuntimeAiCalls();
  const genSections = scanGeneratorPromptSections();
  const contractDrifts = scanPackDrifts();
  const testSuites = scanTests();

  const out = [];
  out.push('# 系統契約與 AI Prompt 總覽（自動產生，勿手改）');
  out.push('');
  out.push('> 由 `node scripts/gen_contract_audit.mjs` 自動生成（純本機腳本、0 AI 額度）。');
  out.push('> **怎麼用這份文件**：拿它即可跟任何 AI/Agent 討論架構、欄位連動與衝擊分析。');
  out.push('> - 查設計理念／評分規則（Why）：`docs/01_PRODUCT_AND_ARCHITECTURE.md` ～ `docs/04_DAILY_GENERATOR_SPEC.md`');
  out.push('> - 查單一函式精確行號（Where）：`docs/_CODEMAP.md`');
  out.push('');

  // Section 1: Module line map
  out.push('## 1. 檔案規模與行數對照');
  out.push('');
  out.push('| 檔案 | 行數 | 大小 | 職責說明 |');
  out.push('|---|---:|---:|---|');
  for (const s of stats) {
    out.push(`| \`${s.rel}\` | ${s.lines} | ${s.kb} KB | ${FILE_ROLES[s.rel] || '—'} |`);
  }
  out.push('');

  // Section 2: Config & Storage
  out.push('## 2. 功能設定、難度檔與儲存鍵');
  out.push('');
  if (cfg) {
    out.push('### 2.1 `js/config.js` — 模組開關（`MODULE_REGISTRY` L117–L126）');
    out.push('');
    out.push('| 模組 | 啟用 | 位置 | 允許 A2+ |');
    out.push('|---|---|---|---|');
    for (const [k, v] of Object.entries(cfg.MODULE_REGISTRY || {})) {
      out.push(`| \`${k}\` | ${v.enabled ? '✓' : '✗'} | \`${v.placement}\` | ${v.allowA2Plus ? '✓' : '✗'} |`);
    }
    out.push('');
    out.push('### 2.2 `js/config.js` — CEFR 難度檔（`LEVEL_PROFILES` L6–L79）');
    out.push('');
    out.push('| 等級 | 字數範圍 | 句長目標 | 語域 | 預設鷹架 | thinkingLevel | maxTokens |');
    out.push('|---|---|---|---|---|---|---:|');
    for (const [k, v] of Object.entries(cfg.LEVEL_PROFILES || {})) {
      out.push(`| \`${k}\` | ${v.wordRange.join('–')} | ${v.sentenceWordsTarget.join('–')} | \`${v.register}\` | \`${v.defaultScaffold}\` | \`${v.thinkingLevel}\` | ${v.maxOutputTokens} |`);
    }
    out.push('');
    out.push(`### 2.3 \`js/config.js\` — API 調校（\`API_TUNING\` L128–L143）`);
    out.push('');
    out.push(`- \`enableDecision2\`: \`${cfg.API_TUNING.enableDecision2}\`（預設關閉避免 v1beta 404）`);
    out.push(`- \`dailyLimits\`: \`newSaved=${cfg.API_TUNING.dailyLimits.newSaved}\` / \`reviewed=${cfg.API_TUNING.dailyLimits.reviewed}\``);
    out.push(`- \`thinkingLevels\`: ${Object.entries(cfg.API_TUNING.thinkingLevels).map(([k, v]) => `\`${k}=${v}\``).join(' · ')}`);
    out.push('');
  }

  out.push('### 2.4 `localStorage` / 儲存鍵常數（自動掃描）');
  out.push('');
  out.push('| 常數名 | 實際鍵名 | 位置 |');
  out.push('|---|---|---|');
  for (const k of storageKeys) {
    out.push(`| \`${k.constName}\` | \`${k.keyVal}\` | \`${k.rel}:L${k.line}\` |`);
  }
  out.push('');

  // Section 3: AI Prompts
  out.push('## 3. AI Prompt 與模型呼叫總表');
  out.push('');
  out.push('### 3.1 產包 Prompt（離線／CLI 產生）');
  out.push('');
  out.push('| 區塊 | 位置 |');
  out.push('|---|---|');
  for (const g of genSections) {
    out.push(`| ${g.label} | \`${g.file}:L${g.line}\` |`);
  }
  out.push(`| 英文講義 v2（RW / Speaking 雙模板） | \`tools/handout_v2/SKILL.md:L1\` |`);
  out.push('');
  out.push(`### 3.2 前端即時 AI 呼叫（共 ${aiCalls.length} 處）`);
  out.push('');
  out.push('| 位置 | API | 所屬函式 | 參數設定 |');
  out.push('|---|---|---|---|');
  for (const c of aiCalls) {
    out.push(`| \`${c.rel}:L${c.line}\` | \`${c.api}\` | \`${c.fn}\` | ${c.opts} |`);
  }
  out.push('');

  // Section 4: 4-way Contract Matrix
  out.push('## 4. 四方欄位契約矩陣（Producer ⇄ Validator ⇄ Web UI ⇄ Handout v2）');
  out.push('');
  out.push('| 模組 | 關鍵欄位 | Producer (Prompt) | Validator | Web UI | Handout v2 | 備註 |');
  out.push('|---|---|---|---|---|---|---|');
  const matrixWarnings = [];
  for (const c of CONTRACT_CHECKS) {
    const pHit = findFirstLine(c.producer.file, c.producer.pattern);
    const vHit = findFirstLine(c.validator.file, c.validator.pattern);
    const uHit = findFirstLine(c.consumer.file, c.consumer.pattern);
    const hPat = c.handoutPattern || inferHandoutPattern(c.field);
    const hHit = hPat ? findFirstLine(c.handoutFiles || HANDOUT_FILES, hPat) : null;
    const fmt = (hit, miss) => hit ? `✓ ${path.basename(hit.file)}:L${hit.line}` : miss;
    const pStr = fmt(pHit, '✗ 未找到');
    const vStr = fmt(vHit, '✗ 未驗證');
    const uStr = fmt(uHit, '✗ 未找到');
    const hStr = hHit ? `✓ ${path.basename(hHit.file)}:L${hHit.line}` : '—';
    if (!pHit || !vHit || !uHit) {
      matrixWarnings.push(`[Contract Gap] ${c.module} \`${c.field}\`: Producer=${pStr}, Validator=${vStr}, WebUI=${uStr}`);
    }
    out.push(`| ${c.module} | \`${c.field}\` | ${pStr} | ${vStr} | ${uStr} | ${hStr} | ${c.note} |`);
  }
  out.push('');

  // Section 5: Drift Report
  out.push('## 5. 自動化契約偏移與資料風險報告（Drift Report）');
  out.push('');
  const allDrifts = [...matrixWarnings, ...contractDrifts];
  if (!allDrifts.length) {
    out.push('✓ 目前無偵測到契約偏移或資料包欄位錯誤。');
  } else {
    out.push(`共偵測到 **${allDrifts.length}** 項偏移／缺口：`);
    out.push('');
    for (const d of allDrifts) {
      out.push(`- ${d}`);
    }
  }
  out.push('');

  // Section 6: Tests
  out.push('## 6. 自動化測試與驗證入口');
  out.push('');
  for (const t of testSuites) {
    out.push(`### \`${t.rel}\` (${t.lines} lines)`);
    for (const cs of t.cases) {
      out.push(`- ${cs}`);
    }
    out.push('');
  }

  // Section 7: Reverse Index (Source Module -> Tests)
  out.push('## 7. 模組與測試反查索引（Source → Tests）');
  out.push('');
  const modToTests = new Map();
  for (const t of testSuites) {
    for (const m of t.modules) {
      if (!modToTests.has(m)) modToTests.set(m, []);
      modToTests.get(m).push({ file: t.rel, cases: t.cases });
    }
  }
  out.push('| 原始碼檔案 | 對應測試檔 | 關鍵測試案例數 |');
  out.push('|---|---|---:|');
  for (const [mod, suites] of [...modToTests.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const suiteList = suites.map(s => `\`${path.basename(s.file)}\``).join(', ');
    const caseCount = suites.reduce((acc, s) => acc + s.cases.length, 0);
    out.push(`| \`${mod}\` | ${suiteList} | ${caseCount} |`);
  }
  out.push('');

  fs.writeFileSync(OUT_PATH, out.join('\n'), 'utf8');
  const kb = (Buffer.byteLength(out.join('\n'), 'utf8') / 1024).toFixed(1);
  console.log(`Generated ${path.relative(ROOT, OUT_PATH)} (${aiCalls.length} AI calls, ${storageKeys.length} storage keys, ${allDrifts.length} drift notices, ${kb} KB)`);
}

main();
