import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'docs', '_CONTRACTS.md');

const FILE_ROLES = {
  'js/app.js': '應用程式殼層、導覽列、Modal 生命週期、設定抽屜與模組切換控制器 (DTApp)',
  'js/handout_reader.js': 'App 內建講義閱讀器（載入 data/handout/manifest.json 與 JSON 渲染）',
  'js/config.js': '集中設定檔（CEFR 難度檔、鷹架檔、模組開關、API 調校與配額）',
  'js/shared_matrix.js': '單一事實來源（口音區域鎖、主題/衝突/角色矩陣）',
  'js/shared_text.js': '跨模組共用文字工具（詞幹化、字數統計、cleanLookupWord）',
  'js/shared_linguistic_guard.js': '前後端共用語言防學錯守衛（中英混雜、重複詞、禁用字樣偵測）',
  'js/data.js': '靜態種子資料與 30 節點文法定義（G01–G27 + M01–M03）',
  'js/core.js': 'DTCore 薄門面（組裝 js/core/*.js 14 個子模組並匯出公開 API）',
  'js/core/storage_registry.js': '23 鍵 localStorage + 2 座 IDB 宣告式清冊與 V6→V7 遷移器',
  'js/core/state_vocab.js': '狀態 CRUD、單字/SRS/todayDone 管理與防清空覆蓋保護',
  'js/core/metrics_utils.js': 'HTML 轉義、ID 產生、日期鍵、四面向統計與暫存清理',
  'js/core/history_weekend.js': 'recentHistory IDB 讀寫、lastOpenedAt 紀錄與週末狀態查詢',
  'js/core/ui_components.js': '圖示、字體縮放、Toast、單字/句型卡與頂部指標渲染',
  'js/core/ai_helpers.js': 'API Key/快取安全儲存、word cache 與 AI 錯誤分類橫幅',
  'js/core/ai.js': 'Gemini JSON/Text API 呼叫、重試、ActiveGen 與配額記帳',
  'js/core/vaults.js': '雙 Vault（成語/句型）與 collectToVault 統一收錄與跟讀',
  'js/core/logs_quota.js': 'error/input/output/chunk_srs 日誌、IDB 溢出與 AI 配額統計',
  'js/core/grammar_map.js': '30 節點文法地圖、弱點排序、grammar_drills 聚合與進度更新',
  'js/core/coach_picks.js': '每日家教推薦（Coach Picks）挑選邏輯',
  'js/core/diversity.js': 'AI 生成多樣性歷史紀錄與主題防重複',
  'js/core/sync_backup.js': '輕量/完整備份、原子還原、合併匯入與 GitHub Gist 雙向同步',
  'js/core/sync_packs.js': '21 天滑動靜態教材包同步與歷史舊包按需懶載入',
  'js/exam_long_shared.js': '週末長篇共用輔助（breakdown 格式化、捲動定位、計時與題型統計）',
  'js/voice.js': 'DTVoice 薄門面（系統 TTS + Gemini TTS + 多引擎麥克風）',
  'js/voice/persona.js': '配音選角、口音配對與情緒指令組裝',
  'js/voice/tts_cache.js': 'Gemini TTS 合成、LRU + IndexedDB (clips) 音訊快取與配額記帳',
  'js/voice/player.js': '單句/連續劇本播放佇列、MediaSession 與打斷恢復',
  'js/voice/multi_mic.js': '瀏覽器 Web Speech API 與錄音輸入封裝',
  'js/reading.js': 'DTReading 薄門面（狀態機、正規化與 6 個子模組組裝）',
  'js/reading/lookup.js': '4 層點字查詞、AI 補全與系統朗讀器',
  'js/reading/exam_long.js': '週末長篇閱讀（倒數、多篇/match_heading/TFNG 與詳解 UI）',
  'js/reading/gen.js': '精讀 AI 產文、延伸文章與題目正規化',
  'js/reading/actions.js': 'R2S、Recall、X-Ray 與點字收錄互動邏輯',
  'js/reading/render_s1_s2.js': '精讀 Landing、Pre-Read 與 Stage 1–2 HTML 樣板',
  'js/reading/render_s3.js': '精讀 Stage 3、X-Ray 與複盤 HTML 樣板',
  'js/listening.js': 'DTListening 薄門面（狀態機、填空判分與 4 個子模組組裝）',
  'js/listening/gen.js': '精聽 AI 產文、語者/題組正規化與延伸互動',
  'js/listening/exam_long.js': '週末長篇精聽（多段播放、ielts_monologue 與詳解 UI）',
  'js/listening/render_s1_s2.js': '精聽 Setup、Stage 1–2 與音訊控制列 HTML 樣板',
  'js/listening/render_s3.js': '精聽 Stage 3 逐字稿、連音與 X-Ray HTML 樣板',
  'js/drama.js': 'DTDrama 薄門面（情境微劇狀態機與 4 個子模組組裝）',
  'js/drama/gen.js': '微劇 AI 產劇、5-Beat 延伸續拍與正規化',
  'js/drama/broadcast.js': '微劇連續播演、通勤 3 輪 Pimsleur 循環與 MediaSession',
  'js/drama/acting.js': '角色扮演錄音、Role B 演練計時與成語獎勵結算',
  'js/drama/render.js': '微劇 Landing、劇本卡與播演/演練 UI HTML 樣板',
  'js/speaking.js': 'DTSpeaking 薄門面（口說任務狀態機與 4 個子模組組裝）',
  'js/speaking/quest.js': '3 階段口說任務、Stage 3 即時對話、歷史與 Four-Strand 診斷',
  'js/speaking/custom_drills.js': '自訂情境任務生成與語塊拆分訓練',
  'js/speaking/home_render.js': '口說首頁、診斷卡與任務列表 HTML 樣板',
  'js/speaking/quest_render.js': '口說 Stage 1–3 互動頁與回饋複盤 HTML 樣板',
  'js/vocab.js': 'DTVocab 薄門面（單字/雙 Vault 狀態與 3 個子模組組裝）',
  'js/vocab/restock_triplet.js': 'AI 補貨與詞彙三元組練習引擎',
  'js/vocab/sprint_quiz.js': '滑卡複習、快速測驗與 Part 5 語境填空引擎',
  'js/vocab/render.js': '單字庫、雙 Vault 與測驗 Modal HTML 樣板',
  'js/grammar.js': 'DTGrammar 薄門面（30 節點文法地圖與練習狀態機）',
  'js/grammar/engines.js': '診斷/文法練題、error_log 串接與延伸跳轉引擎',
  'js/grammar/render.js': '30 節點地圖、教案抽屜與練題頁 HTML 樣板',
  'js/grammar_lessons_data.js': '30 節點靜態教案與 SURGERY_BANK 題庫',
  'js/strategy.js': 'v6.2 考試策略層邏輯（20 張策略卡、計時訓練、防重複錯題寫入）',
  'js/strategy/render.js': '考試策略卡、計時器與快閃模式 HTML 樣板',
  'js/writing_coach.js': '寫作批改教練邏輯（IELTS 5–8.5 Rubric、防幻覺校驗）',
  'js/writing_coach_render.js': '寫作批改介面、計時器與詳解回饋 HTML 樣板',
  'js/chunk_srs.js': '語塊 SRS 間隔重複引擎（SM-2、Leech 暫停與覆寫回滾）',
  'js/extensive_input.js': '泛讀/泛聽額外輸入推薦與自訂來源追蹤',
  'js/weekend.js': '週末深讀/長篇精聽入口與狀態整合',
  'scripts/generator_lottery.mjs': '每日／週末產包冷卻抽籤（21 天冷卻 + 同 Category 過濾）入口',
  'scripts/lib/lottery_history.mjs': '歷史包掃描、21 天禁忌清單與同類主題過濾器',
  'scripts/lib/lottery_matrix.mjs': '主題、衝突張力引擎、角色原型與口音配對抽籤矩陣',
  'scripts/lib/prompt_renderer.mjs': '每日／週末 Prompt 模板組裝與語法規範注入器',
  'scripts/lib/pack_writer.mjs': '產包寫入 data/packs/ 與 manifest.json 更新器',
  'scripts/validate_and_pack.mjs': '產包驗證與打包 CLI 總入口',
  'scripts/validators/shared.mjs': '產包共用驗證（Schema、中英混雜、重複詞、代回實測、文法對齊）',
  'scripts/validators/daily.mjs': '平日產包校驗器（R1–R10、ielts_notes、recall/grammar drills）',
  'scripts/validators/weekend.mjs': '週末產包校驗器（W2/W5、長篇閱讀/精聽題組與雙盲校驗）',
  'scripts/qa/linguistic_gate.mjs': '10 層防學錯語言閘門總入口（HARD_FAIL 阻斷 / WARN 提示）',
  'scripts/qa/gate_buckets.mjs': '語言閘門語料分桶（按語者口音隔離美/英/澳拼法）',
  'scripts/qa/gate_checks.mjs': '語言閘門確定性檢查集（a/an 代回、HTML 平衡、重複詞、禁忌詞）',
  'scripts/qa/handout_qa.mjs': '講義 JSON 品質檢查（Harper 離線文法、詞性與防幻覺）',
  'scripts/qa/extract_blind_exam.mjs': '雙盲考題實測提取器與答案對比工具',
  'scripts/qa/extract_review_digest.mjs': '產包審稿摘要產生器（輸出 evals/review_latest.md）',
  'scripts/qa/audit_all_history.mjs': '歷史產包全量防學錯掃描腳本',
  'scripts/build_handout_skeleton.mjs': '講義 JSON 確定性骨架預組裝器（由當日 pack 自動生成）',
  'scripts/bundle_handout_offline.mjs': '講義離線單檔 HTML 打包工具（依需求將殼層 CSS/JS 內聯）',
  'scripts/extract_handout_json.mjs': '講義索引重建與自動觸發 handout_qa 檢查',
  'scripts/sync_asset_versions.mjs': 'HTML 本地 CSS/JS 資源 SHA-256 `?v=` 快取版本同步與 --check 守衛',
  'scripts/gen_codemap.mjs': '自動產生 <22 KB docs/_CODEMAP.md 函式行號與工廠依賴表',
  'scripts/gen_contract_audit.mjs': '自動產生 docs/_CONTRACTS.md 活規格、四方契約與測試反查表',
  'scripts/migrations/migrate_legacy_json.mjs': '一次性歷史資料包遷移腳本（tip_zh→note_zh、舊文法標籤升級）',
  'tools/handout/SKILL.md': '瘦身版英文講義家教生成技能與防學錯規範'
};

function walkRelFiles(dirRel, extSet, out = []) {
  const absDir = path.join(ROOT, dirRel);
  if (!fs.existsSync(absDir)) return out;
  for (const ent of fs.readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (ent.name.startsWith('.') || ent.name === 'node_modules') continue;
    const rel = `${dirRel}/${ent.name}`;
    if (ent.isDirectory()) walkRelFiles(rel, extSet, out);
    else if (extSet.has(path.extname(ent.name))) out.push(rel);
  }
  return out;
}

const JS_FILES = walkRelFiles('js', new Set(['.js']));
const SCRIPT_FILES = walkRelFiles('scripts', new Set(['.mjs']));
const LISTENING_FILES = JS_FILES.filter(f => f === 'js/listening.js' || f.startsWith('js/listening/'));
const READING_FILES = JS_FILES.filter(f => f === 'js/reading.js' || f.startsWith('js/reading/'));
const DRAMA_FILES = JS_FILES.filter(f => f === 'js/drama.js' || f.startsWith('js/drama/'));
const SPEAKING_FILES = JS_FILES.filter(f => f === 'js/speaking.js' || f.startsWith('js/speaking/'));
const GRAMMAR_FILES = JS_FILES.filter(f => f === 'js/grammar.js' || f.startsWith('js/grammar/'));
const DAILY_PROMPT_FILES = ['scripts/prompts/daily_pack.md', 'scripts/lib/prompt_renderer.mjs', 'scripts/generator_lottery.mjs'];
const WEEKEND_PROMPT_FILES = ['scripts/prompts/weekend_pack.md', 'scripts/lib/prompt_renderer.mjs', 'scripts/generator_lottery.mjs'];
const VALIDATOR_FILES = ['scripts/validators/daily.mjs', 'scripts/validators/weekend.mjs', 'scripts/validators/shared.mjs', 'scripts/lib/pack_writer.mjs', 'scripts/validate_and_pack.mjs'];

const CONTRACT_CHECKS = [
  {
    module: 'Listening（平日 CASUAL/IELTS）',
    field: 'ielts_notes.topic_heading',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'topic_heading' },
    validator: { file: VALIDATOR_FILES, pattern: 'notes.topic_heading' },
    consumer: { file: LISTENING_FILES, pattern: 'notes.topic_heading' },
    note: '非 TOEIC 軌標題'
  },
  {
    module: 'Listening（平日 CASUAL/IELTS）',
    field: 'ielts_notes.bullets[].prefix / suffix / blank_answer',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'blank_answer' },
    validator: { file: VALIDATOR_FILES, pattern: 'b.blank_answer' },
    consumer: { file: LISTENING_FILES, pattern: 'b.prefix' },
    note: '填空題物件陣列（禁用純字串）'
  },
  {
    module: 'Listening（平日）',
    field: 'speakers.{A,B}',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'OBJECT keyed by' },
    validator: { file: VALIDATOR_FILES, pattern: 'listenings[i].speakers' },
    consumer: { file: LISTENING_FILES, pattern: 'pack.speakers' },
    note: '物件鍵 A/B（週末才是陣列）'
  },
  {
    module: 'Listening（平日）',
    field: 'xray_highlights[].note_zh',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'note_zh' },
    validator: { file: VALIDATOR_FILES, pattern: 'xray_highlights' },
    consumer: { file: LISTENING_FILES, pattern: 'h.note_zh' },
    note: '平日與週末統一使用 note_zh（舊 tip_zh 已一次性遷移淘汰）'
  },
  {
    module: 'Listening（平日）',
    field: 'connected_speech[].tip_zh',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'connected_speech' },
    validator: { file: VALIDATOR_FILES, pattern: 'cs.tip_zh' },
    consumer: { file: LISTENING_FILES, pattern: 'c.tip_zh' },
    note: '連音提示（搭配 sound_hint）'
  },
  {
    module: 'Listening（平日 TOEIC）',
    field: 'toeic_questions[].answerIndex',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'answerIndex' },
    validator: { file: VALIDATOR_FILES, pattern: 'q.answerIndex' },
    consumer: { file: LISTENING_FILES, pattern: 'toeic_questions' },
    note: '0-based 選擇題索引'
  },
  {
    module: 'Listening（週末）',
    field: 'sets[].speakers[] / questions[]',
    producer: { file: WEEKEND_PROMPT_FILES, pattern: 'EXACT FIELD NAMES' },
    validator: { file: VALIDATOR_FILES, pattern: 'longListenings' },
    consumer: { file: LISTENING_FILES, pattern: 'set.speakers' },
    note: '長篇精聽獨立 schema（陣列型 speakers）'
  },
  {
    module: 'Reading（平日）',
    field: 'recall_drills[] (R2)',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'recall_drills' },
    validator: { file: VALIDATOR_FILES, pattern: 'recall_drills' },
    consumer: { file: READING_FILES, pattern: 'recall_drills' },
    note: '主動回想練習（3 題/篇）'
  },
  {
    module: 'Reading（平日）',
    field: 'read_to_speak_starter / models (R5)',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'read_to_speak_starter' },
    validator: { file: VALIDATOR_FILES, pattern: 'read_to_speak_starter' },
    consumer: { file: READING_FILES, pattern: 'read_to_speak' },
    note: '讀後轉說鷹架與雙軌範文'
  },
  {
    module: 'Drama（平日）',
    field: 'dialogue[].acting_cue_zh / l2_anti_literal_hint',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'acting_cue_zh' },
    validator: { file: VALIDATOR_FILES, pattern: 'l2_anti_literal_hint' },
    consumer: { file: DRAMA_FILES, pattern: 'acting_cue_zh' },
    note: 'Role B 必填情緒提示與反直譯提示'
  },
  {
    module: 'Grammar（跨模組）',
    field: 'grammar_drills[] (R3)',
    producer: { file: DAILY_PROMPT_FILES, pattern: 'grammar_drills' },
    validator: { file: VALIDATOR_FILES, pattern: 'validateGrammarDrills' },
    consumer: { file: GRAMMAR_FILES, pattern: 'grammarDrillsIndex' },
    note: '打包後寫入 grammarDrillsIndex；需 100% 覆蓋當日 grammar_ids 聯集'
  },
  {
    module: 'Drama（延伸）',
    field: 'dialogue[].beat_zh',
    producer: { file: DRAMA_FILES, pattern: 'EXTENSION 5-BEAT' },
    validator: { file: DAILY_PROMPT_FILES, pattern: 'beat_zh' },
    consumer: { file: DRAMA_FILES, pattern: 'line.beat_zh' },
    note: '10 輪 5-Beat 談判路標（B1:8 / A2+:6）；播演 UI 標籤並映射講義 signpost'
  },
  {
    module: 'Drama（延伸續拍）',
    field: '_extEp / _extHistory / _extBrief',
    producer: { file: DRAMA_FILES, pattern: '_extHistory' },
    validator: { file: VALIDATOR_FILES, pattern: '_extEp' },
    consumer: { file: DRAMA_FILES, pattern: 'continueExtensionEpisode' },
    note: '獨立於 state.sitcomHistory；匯出 JSON 自帶近 3 集摘要與原始事件脈絡'
  },
  {
    module: 'Speaking（延伸）',
    field: '_isExtension / _splitChunks',
    producer: { file: SPEAKING_FILES, pattern: '_splitChunks' },
    validator: { file: VALIDATOR_FILES, pattern: '_splitChunks' },
    consumer: { file: SPEAKING_FILES, pattern: 'm._splitChunks' },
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

function extractStorageRegistry() {
  const abs = path.join(ROOT, 'js/core/storage_registry.js');
  if (!fs.existsSync(abs)) return null;
  const raw = fs.readFileSync(abs, 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(raw, sandbox);
  const mod = sandbox.window.__DTCoreModules?.storage?.();
  return mod?.STORAGE_REGISTRY || null;
}

function scanStorageKeys() {
  const keys = [];
  const seen = new Set();
  const keyRe = /const\s+([A-Z0-9_]*(?:KEY|STORAGE|PREFIX)[A-Z0-9_]*)\s*=\s*['"]([^'"]+)['"]/;
  for (const rel of JS_FILES) {
    const lines = readLines(rel);
    lines.forEach((line, idx) => {
      const m = line.match(keyRe);
      if (m) {
        const sig = `${rel}:${m[1]}:${m[2]}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          keys.push({ rel, line: idx + 1, constName: m[1], keyVal: m[2] });
        }
      }
    });
  }
  return keys;
}

function scanRuntimeAiCalls() {
  const calls = [];
  const callRe = /\b(callGeminiJSON|callGeminiText|callGemini|callGeminiAudio)\s*\(/;
  for (const rel of JS_FILES) {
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
  const patterns = [
    { label: 'Reading 規格 / R2 / R5', files: DAILY_PROMPT_FILES, re: /^##\s+1\.\s+Readings/ },
    { label: 'Listening 共用規則與 EXACT FIELD NAMES', files: DAILY_PROMPT_FILES, re: /^##\s+2\.\s+Listenings/ },
    { label: 'Micro-Drama 規格', files: DAILY_PROMPT_FILES, re: /^##\s+3\.\s+Micro-Drama/ },
    { label: 'Grammar Drills 規格 (R3)', files: DAILY_PROMPT_FILES, re: /^##\s+4\.\s+Grammar Drills/ },
    { label: '週末產包 Prompt (W2/W5)', files: WEEKEND_PROMPT_FILES, re: /(?:function buildWeekendPrompt|^#\s+.*Weekend)/i }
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

const MODULE_ALIAS_MAP = {
  core: ['js/core.js', ...JS_FILES.filter(f => f.startsWith('js/core/'))],
  voice: ['js/voice.js', ...JS_FILES.filter(f => f.startsWith('js/voice/'))],
  reading: READING_FILES,
  listening: LISTENING_FILES,
  drama: DRAMA_FILES,
  speaking: SPEAKING_FILES,
  vocab: ['js/vocab.js', ...JS_FILES.filter(f => f.startsWith('js/vocab/'))],
  grammar: GRAMMAR_FILES,
  strategy: ['js/strategy.js', ...JS_FILES.filter(f => f.startsWith('js/strategy/'))],
  writing_coach: ['js/writing_coach.js', 'js/writing_coach_render.js'],
  chunk_srs: ['js/chunk_srs.js'],
  extensive_input: ['js/extensive_input.js'],
  weekend: ['js/weekend.js'],
  app: ['js/app.js', 'js/handout_reader.js']
};

function scanTests() {
  const testDir = path.join(ROOT, 'tests');
  if (!fs.existsSync(testDir)) return [];
  const results = [];
  const modRefRe = /['"](?:\.\/|\.\.\/)?((?:js|scripts)\/[A-Za-z0-9_./-]+\.(?:js|mjs))['"]/g;
  const loadUpToRe = /\bloadUpTo\(\s*['"]([^'"]+)['"]/g;
  const loadModsRe = /\b(?:loadModules|resolveScriptsForModules)\(\s*\[([^\]]+)\]/g;
  const testTitleRe = /^test\(\s*(['"`])(.+?)\1/;

  for (const f of fs.readdirSync(testDir).sort()) {
    if (!f.endsWith('.test.mjs')) continue;
    const rel = `tests/${f}`;
    const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const lines = raw.split(/\r?\n/);
    const cases = [];
    const mods = new Set();

    lines.forEach((line, idx) => {
      const m = line.match(testTitleRe);
      if (m) cases.push(`${m[2]} (L${idx + 1})`);
    });

    let mm;
    while ((mm = modRefRe.exec(raw)) !== null) {
      if (fs.existsSync(path.join(ROOT, mm[1]))) mods.add(mm[1]);
    }
    while ((mm = loadUpToRe.exec(raw)) !== null) {
      const base = mm[1].replace(/^js\//, '').replace(/\.js$/, '');
      (MODULE_ALIAS_MAP[base] || [`js/${base}.js`]).forEach(p => {
        if (fs.existsSync(path.join(ROOT, p))) mods.add(p);
      });
    }
    while ((mm = loadModsRe.exec(raw)) !== null) {
      for (const name of mm[1].matchAll(/['"]([a-zA-Z0-9_]+)['"]/g)) {
        (MODULE_ALIAS_MAP[name[1]] || []).forEach(p => mods.add(p));
      }
    }
    if (/\bloadAllModules\s*\(/.test(raw)) {
      ['js/core.js', 'js/app.js', 'js/reading.js', 'js/listening.js', 'js/drama.js', 'js/speaking.js', 'js/vocab.js', 'js/grammar.js', 'js/voice.js', 'js/strategy.js', 'js/writing_coach.js'].forEach(p => mods.add(p));
    }

    results.push({ rel, lines: lines.length, cases, modules: [...mods].sort() });
  }
  return results;
}

const HANDOUT_FILES = [
  'tools/handout/rw_template.html',
  'tools/handout/speaking_template.html',
  'tools/handout/SKILL.md',
  'scripts/build_handout_skeleton.mjs'
];

function inferHandoutPattern(field) {
  const key = field.split(/\s|\(/)[0].split('.').pop().replace(/\[\]/g, '').replace(/\{.*\}/g, '').trim();
  if (!key || key === '/') return null;
  if (key.includes('/')) return key.split('/')[0].trim();
  return key;
}

function main() {
  const targetFiles = [...JS_FILES, ...SCRIPT_FILES, 'tools/handout/SKILL.md'];
  const stats = targetFiles.map(fileStats).filter(Boolean);
  const cfg = extractConfigSummary();
  const registry = extractStorageRegistry();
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
  out.push('> - 查設計理念／評分規則（Why）：`docs/01_PRODUCT_AND_ARCHITECTURE.md` ～ `docs/05_QA_AND_REVIEW_GUIDE.md`');
  out.push('> - 查單一函式精確行號（Where）：`docs/_CODEMAP.md`');
  out.push('');

  out.push(`## 1. 檔案規模與行數對照（共 ${stats.length} 檔，全專案上限 700L）`);
  out.push('');
  out.push('| 檔案 | 行數 | 大小 | 職責說明 |');
  out.push('|---|---:|---:|---|');
  for (const s of stats) {
    out.push(`| \`${s.rel}\` | ${s.lines} | ${s.kb} KB | ${FILE_ROLES[s.rel] || '—'} |`);
  }
  out.push('');

  out.push('## 2. 功能設定、難度檔與儲存鍵');
  out.push('');
  if (cfg) {
    out.push('### 2.1 `js/config.js` — 模組開關（`MODULE_REGISTRY`）');
    out.push('');
    out.push('| 模組 | 啟用 | 位置 | 允許 A2+ |');
    out.push('|---|---|---|---|');
    for (const [k, v] of Object.entries(cfg.MODULE_REGISTRY || {})) {
      out.push(`| \`${k}\` | ${v.enabled ? '✓' : '✗'} | \`${v.placement}\` | ${v.allowA2Plus ? '✓' : '✗'} |`);
    }
    out.push('');
    out.push('### 2.2 `js/config.js` — CEFR 難度檔（`LEVEL_PROFILES`）');
    out.push('');
    out.push('| 等級 | 字數範圍 | 句長目標 | 語域 | 預設鷹架 | thinkingLevel | maxTokens |');
    out.push('|---|---|---|---|---|---|---:|');
    for (const [k, v] of Object.entries(cfg.LEVEL_PROFILES || {})) {
      out.push(`| \`${k}\` | ${v.wordRange.join('–')} | ${v.sentenceWordsTarget.join('–')} | \`${v.register}\` | \`${v.defaultScaffold}\` | \`${v.thinkingLevel}\` | ${v.maxOutputTokens} |`);
    }
    out.push('');
    out.push('### 2.3 `js/config.js` — API 調校（`API_TUNING`）');
    out.push('');
    out.push(`- \`enableDecision2\`: \`${cfg.API_TUNING.enableDecision2}\`（預設關閉避免 v1beta 404）`);
    out.push(`- \`dailyLimits\`: \`newSaved=${cfg.API_TUNING.dailyLimits.newSaved}\` / \`reviewed=${cfg.API_TUNING.dailyLimits.reviewed}\``);
    out.push(`- \`thinkingLevels\`: ${Object.entries(cfg.API_TUNING.thinkingLevels).map(([k, v]) => `\`${k}=${v}\``).join(' · ')}`);
    out.push('');
  }

  if (registry) {
    out.push(`### 2.4 \`STORAGE_REGISTRY\`（${registry.localStorage.length} localStorage 鍵 + ${registry.idbDatabases.length} IDB）`);
    out.push('');
    out.push('| 鍵名 | 分類 | 個人資料 | 備份 | 重置清除 |');
    out.push('|---|---|---|---|---|');
    for (const item of registry.localStorage) {
      out.push(`| \`${item.key}\` | \`${item.category}\` | ${item.personal ? '✓' : '—'} | ${item.backup ? '✓' : '—'} | ${item.clearOnReset ? '✓' : '—'} |`);
    }
    out.push('');
    for (const db of registry.idbDatabases) {
      out.push(`- **IDB** \`${db.name}\` (store: \`${db.store}\`): prefixes ${db.prefixes.map(p => `\`${p}\``).join(', ')}`);
    }
    out.push('');
  }

  out.push(`### 2.5 程式碼儲存鍵常數掃描（共 ${storageKeys.length} 項）`);
  out.push('');
  out.push('| 常數名 | 實際鍵名 | 位置 |');
  out.push('|---|---|---|');
  for (const k of storageKeys) {
    out.push(`| \`${k.constName}\` | \`${k.keyVal}\` | \`${k.rel}:L${k.line}\` |`);
  }
  out.push('');

  out.push('## 3. AI Prompt 與模型呼叫總表');
  out.push('');
  out.push('### 3.1 產包 Prompt（離線／CLI 產生）');
  out.push('');
  out.push('| 區塊 | 位置 |');
  out.push('|---|---|');
  for (const g of genSections) {
    out.push(`| ${g.label} | \`${g.file}:L${g.line}\` |`);
  }
  out.push('| 英文講義（RW / Speaking 雙模板） | `tools/handout/SKILL.md:L1` |');
  out.push('');
  out.push(`### 3.2 前端即時 AI 呼叫（共 ${aiCalls.length} 處）`);
  out.push('');
  out.push('| 位置 | API | 所屬函式 | 參數設定 |');
  out.push('|---|---|---|---|');
  for (const c of aiCalls) {
    out.push(`| \`${c.rel}:L${c.line}\` | \`${c.api}\` | \`${c.fn}\` | ${c.opts} |`);
  }
  out.push('');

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
    const fmt = (hit, miss) => hit ? `✓ ${hit.file}:L${hit.line}` : miss;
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

  out.push('## 5. 自動化契約偏移與資料風險報告（Drift Report）');
  out.push('');
  const allDrifts = [...matrixWarnings, ...contractDrifts];
  if (!allDrifts.length) {
    out.push('✓ 目前無偵測到契約偏移或資料包欄位錯誤。');
  } else {
    out.push(`共偵測到 **${allDrifts.length}** 項偏移／缺口：`);
    out.push('');
    for (const d of allDrifts) out.push(`- ${d}`);
  }
  out.push('');

  out.push('## 6. 自動化測試與驗證入口');
  out.push('');
  for (const t of testSuites) {
    out.push(`### \`${t.rel}\` (${t.lines} lines, ${t.cases.length} cases)`);
    for (const cs of t.cases) out.push(`- ${cs}`);
    out.push('');
  }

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

  const content = out.join('\n');
  fs.writeFileSync(OUT_PATH, content, 'utf8');
  const kb = (Buffer.byteLength(content, 'utf8') / 1024).toFixed(1);
  console.log(`Generated ${path.relative(ROOT, OUT_PATH)} (${stats.length} files, ${aiCalls.length} AI calls, ${registry?.localStorage.length || 0} registry keys, ${allDrifts.length} drift notices, ${kb} KB)`);
}

main();
