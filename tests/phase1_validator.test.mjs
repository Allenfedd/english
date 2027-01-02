import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  validateReading,
  validateWords,
  deriveReadingBlob
} from '../scripts/validate_and_pack.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeFillerSentences(targetWords, p = 'p1') {
  const words = [];
  for (let i = 0; i < targetWords; i++) words.push(`word${i}`);
  // Split into 2 chunks per sentence of 20 words
  const sentences = [];
  for (let i = 0; i < words.length; i += 20) {
    const slice = words.slice(i, i + 20);
    const half = Math.max(1, Math.floor(slice.length / 2));
    sentences.push({
      p,
      chunks: [slice.slice(0, half).join(' '), slice.slice(half).join(' ') + '.'],
      core_idx: [0],
      lit_zh: '前半 / 後半',
      nat_zh: null,
      g: ['G11']
    });
  }
  return sentences;
}

function makeValidReading(level = 'B1', wordCount = 280) {
  const sentences = makeFillerSentences(wordCount);
  const origSent = sentences[0].chunks.join(' ');
  return {
    _angle_card: { tension: 'Budget vs service quality', tone: 'Analytical' },
    title: 'Transit Pricing Reform',
    track: 'DAILY',
    level,
    grammar_ids: ['G11'],
    sentences,
    summary_zh: '探討通勤票價改革的取捨。',
    highlights: [
      { expr: 'fare cap', lemma: 'fare cap', pos: 'n.', zh: '票價上限', collocation: 'set a fare cap', casual_alt: 'price limit', why_used_zh: '常見交通政策用語', roles: ['blocker', 'glossary'] }
    ],
    read_to_speak_prompt_zh: '你贊成尖峰時段加價嗎？',
    read_to_speak_starter: 'Honestly, I think [你的立場] because [具體原因].',
    read_to_speak_models: {
      casual: { en: 'I support a fare cap. It helps daily riders save money.', moves: ['立場', '原因'] },
      exam: { en: 'Although peak pricing sounds harsh, setting a fare cap protects commuters.', used_collocations: ['set a fare cap'], moves: ['讓步', '觀點'] }
    },
    questions: [
      { q_id: 'Q1', type: 'MC', question: 'What is discussed?', options: ['A', 'B', 'C', 'D'], answerIndex: 0, evidence_p_id: 'p1', evidence_sentence_idx: 0, evidence_quote: 'word0', logic_explanation_zh: '首句即點明主旨。' }
    ],
    xray_sentences: [
      {
        p_id: 'p1',
        sentence_idx: 0,
        grammar_tag: '#轉折與對比',
        formula: 'Because of + N, S + V',
        core_trunk_en: 'word0',
        core_trunk_zh: '主幹',
        sentence_evolution: {
          basic_version: 'Commuters pay more every morning.',
          mid_version: 'Because of peak demand, commuters pay more each morning.',
          upgrade_steps_zh: ['① 加入介係詞片語交代原因', '② 精煉動詞與名詞搭配'],
          word_order_restore_zh: '英文把原因置於句首，中文順譯即可。'
        },
        why_used_zh: '展現因果邏輯。',
        anti_literal_tip_zh: '別把 because of 後面放完整子句。'
      }
    ]
  };
}

test('R10: rejects short reading (215 words for B1) and accepts 280 words', () => {
  const shortR = makeValidReading('B1', 215);
  const errs1 = [];
  const warns1 = [];
  validateReading(shortR, 0, errs1, warns1);
  assert.ok(errs1.some(e => e.includes('R10')), `Expected R10 error, got: ${errs1}`);

  const okR = makeValidReading('B1', 280);
  const errs2 = [];
  const warns2 = [];
  validateReading(okR, 0, errs2, warns2);
  assert.equal(errs2.length, 0, `Expected 0 errors, got: ${errs2}`);
});

test('R1: rejects missing or duplicate mid_version in sentence_evolution', () => {
  const r1 = makeValidReading('B1', 280);
  delete r1.xray_sentences[0].sentence_evolution.mid_version;
  const errs1 = [];
  validateReading(r1, 0, errs1, []);
  assert.ok(errs1.some(e => e.includes('mid_version is required')));

  const r2 = makeValidReading('B1', 280);
  r2.xray_sentences[0].sentence_evolution.mid_version = r2.xray_sentences[0].sentence_evolution.basic_version;
  const errs2 = [];
  validateReading(r2, 0, errs2, []);
  assert.ok(errs2.some(e => e.includes('must differ from basic_version')));
});

test('R5: rejects ellipsis in starter and unmatched used_collocations', () => {
  const r = makeValidReading('B1', 280);
  r.read_to_speak_starter = 'I think ... because ...';
  r.read_to_speak_models.exam.used_collocations = ['nonexistent phrase'];
  const errs = [];
  validateReading(r, 0, errs, []);
  assert.ok(errs.some(e => e.includes("must not contain '...'")));
  assert.ok(errs.some(e => e.includes('does not match any highlight')));
});

test('R7: validates register three-way enum and confusables structure', () => {
  const words = [
    { word: 'fare', register: '中性', synonyms: 'a, b, c', confusables: [{ word: 'toll', diff_zh: '', wrong_en: 'x', right_en: 'y' }] },
    { word: 'flaw', register: '通用', synonyms: 'defect', confusables: [{ word: 'fault', diff_zh: '差異', wrong_en: 'bad', right_en: 'good' }] }
  ];
  const errs = [];
  const warns = [];
  validateWords(words, errs, warns);
  assert.ok(errs.some(e => e.includes('R7 register')));
  assert.ok(errs.some(e => e.includes('missing diff_zh')));
  assert.ok(warns.some(w => w.includes('synonyms 超過 2 個')));
});

test('Legacy packs in data/packs/ remain valid JSON and 2026-12-24 has patched 6 words', () => {
  const packDir = path.join(ROOT, 'data', 'packs');
  const files = fs.readdirSync(packDir).filter(f => f.endsWith('.json'));
  assert.ok(files.length >= 1);
  for (const f of files) {
    const obj = JSON.parse(fs.readFileSync(path.join(packDir, f), 'utf8'));
    assert.equal(obj._backupFormat, 'dt_english_os_v6', `${f} format mismatch`);
  }
  const p24 = JSON.parse(fs.readFileSync(path.join(packDir, '2026-12-24.json'), 'utf8'));
  const byKey = new Map(p24.words.map(w => [w.word.toLowerCase(), w]));
  for (const k of ['commuter', 'timetable', 'fare', 'flaw', 'workload', 'scope creep']) {
    assert.equal(byKey.get(k)?.register, '通用', `${k} should have register=通用`);
  }
  assert.ok(Array.isArray(byKey.get('fare')?.confusables) && byKey.get('fare').confusables.length >= 1);
});

test('handout Python gates (common, rw, multi-script speaking, Edge scan_en) and template injection pass', () => {
  const skillMd = fs.readFileSync(path.join(ROOT, 'tools', 'handout', 'SKILL.md'), 'utf8');
  const pyMatch = skillMd.match(/```\s*python\n([\s\S]*?)```/);
  assert.ok(pyMatch, 'Python gate code block not found in SKILL.md');

  const script = `
${pyMatch[1]}

rw_tpl = open("${path.join(ROOT, 'tools', 'handout', 'rw_template.html')}", encoding="utf-8").read()
spk_tpl = open("${path.join(ROOT, 'tools', 'handout', 'speaking_template.html')}", encoding="utf-8").read()

rw_payload = {
  "title": "英語實戰｜讀寫教練講義",
  "date": "2026-12-25",
  "reviewWordsBanner": ["fare", "flaw"],
  "grammar": [{
    "code": "G11", "name": "介係詞 vs 連接詞", "tier": "★必學", "level": "Lv.2",
    "formula": "Despite + NP / Although + S + V",
    "extraExamples": [
      {"scene": "日常", "en": "<mark>Despite the rain</mark>, we walked home.", "zh": "儘管下雨我們還是走回家。"},
      {"scene": "職場", "en": "<mark>Although costs rose</mark>, margins stayed steady.", "zh": "儘管成本上升利潤仍穩。"},
      {"scene": "學術", "en": "<mark>Despite limited data</mark>, the trend is clear.", "zh": "儘管資料有限趨勢仍清楚。"}
    ],
    "wrongRightPairs": [
      {"wrong": "Despite it rained, we went out.", "right": "Although it rained, we went out.", "blindspot": "後接子句用 although"},
      {"wrong": "Because of it was late, we left.", "right": "Because it was late, we left.", "blindspot": "because of 只能接名詞"}
    ]
  }],
  "vocab": [{
    "track": "TOEIC｜職場商務核心",
    "words": [{
      "word": "fare", "tier": "★必學", "meta": "n. · B1 · 通用", "sourceTag": "📖 精讀 1",
      "zh": "車資", "family": "bus fare / airfare",
      "upgradeFrom": "ticket money",
      "confusables": [{"word": "fee", "diff_zh": "fare 指交通車資", "wrong_en": "bus fee", "right_en": "bus fare"}],
      "ex": "The <mark>fare</mark> rose last month.", "exZh": "車資上個月漲了。"
    }],
    "pitfalls": ["✗ bus fee → ✓ bus fare", "✗ take a fare → ✓ pay a fare"],
    "nuances": ["fare vs fee", "fare vs toll"]
  }],
  "reading": [{
    "id": "R1", "title": "Transit Reform", "meta": ["B2"],
    "paragraphs": [{"p_id": "p1", "zh": "段落中譯", "sentences": [{"chunks": ["The fare rose."], "core_idx": [0]}]}],
    "xray": [{
      "sentence": "Despite rising fares, ridership stayed steady.",
      "steps": ["Step 1｜基礎句：Fares rose, but ridership stayed steady.", "Step 2｜進階句：<mark>Although fares rose</mark>, ridership stayed steady.", "Step 3｜高階完整版：<mark>Despite rising fares</mark>, ridership stayed steady."],
      "stepNotes": ["基礎對比", "改用讓步子句", "濃縮為介係詞片語"],
      "upgradeSteps": ["① 讓步濃縮", "② 名詞化"],
      "wordOrderRestore": "中文先講雖然票價漲，英文直接 Despite 開頭",
      "examples": [
        {"tag": "原文仿寫", "en": "<mark>Despite higher rent</mark>, the shop stayed open.", "zh": "儘管租金變高店仍開著。", "tip": "套用 Despite + NP"},
        {"tag": "補充｜職場", "en": "<mark>Despite tight deadlines</mark>, the team delivered.", "zh": "儘管期限緊湊團隊仍交付。", "tip": "職場常用"}
      ]
    }],
    "recallDrills": [{"prompt_zh": "儘管車資上漲，載客量仍穩定。", "scaffold_en": "___ rising fares, ridership ___.", "answer_en": "Despite rising fares, ridership stayed steady.", "key_chunks": ["Despite rising fares", "stayed steady"]}],
    "writingTask": {"mission": "1-2句", "b1": "Fares rose, but people still ride.", "c1": "Despite rising fares, commuters still rely on transit.", "upgradeTip": "用 Despite 濃縮"},
    "prompt": {"question": "Should transit be free?", "starter": "Honestly, I think [立場].", "dailySample": "Free buses sound nice, but taxes would go up.", "examSample": "While zero-fare transit <mark>eases household costs</mark>, reliability matters more."},
    "furtherInput": {"source_id": "npr_planet_money", "search_keywords": "transit fares", "why_zh": "延伸聽交通經濟"}
  }],
  "appendix": {
    "grammar": [{"q": "___ the rain, we left.", "options": ["Despite", "Although"], "answer": "Despite", "explain": "後接名詞"}],
    "vocabCloze": [{"sentence": "The bus _____ rose.", "answer": "fare", "hint": "車資"}],
    "reading": [{"title": "Transit Reform", "items": [{"q": "What stayed steady?", "options": ["A", "B"], "answer": "A", "evidence": "ridership stayed steady", "explain": "原文直述"}]}]
  }
}

rw_out = rw_tpl.replace("__JSON_DATA__", json.dumps(rw_payload, ensure_ascii=False, indent=2))
assert run_common_gate(rw_tpl, rw_payload, rw_out) == [], f"RW common gate failed: {run_common_gate(rw_tpl, rw_payload, rw_out)}"
assert run_rw_gate(rw_payload, 1, 1, 1, 1, 1, 0) == [], f"RW gate failed: {run_rw_gate(rw_payload, 1, 1, 1, 1, 1, 0)}"

# Verify Edge TTS scan_en catches Chinese inside English-only field
bad_rw = json.loads(json.dumps(rw_payload))
bad_rw["vocab"][0]["words"][0]["ex"] = "The <mark>fare</mark> (車資) rose."
bad_errs = run_common_gate(rw_tpl, bad_rw, rw_out)
assert any("Edge" in e for e in bad_errs), f"Expected Edge scan_en error, got {bad_errs}"

spk_payload = {
  "title": "英語實戰｜口說教練講義",
  "date": "2026-12-25",
  "dailyRoute": "PART 01 跟讀微短劇 3 遍 → PART 02 熟練骨架 1 組 → 附錄 3 秒中翻英暖身。",
  "reviewHits": ["fare", "push back on"],
  "topWeapons": [
    {"label": "萬用骨架", "content": "<mark>To be fair</mark>, it takes time.", "tip": "緩衝語氣"},
    {"label": "避坑替換", "content": "<mark>pay the fare</mark>", "tip": "別說 fee"},
    {"label": "手感連音", "content": "<mark>got a sec</mark>", "tip": "快速切入"}
  ],
  "patternLab": [
    {"name": f"Pattern {i}", "formula": "To be fair, S + V", "drills": [
      {"scene": "日常", "en": "<mark>To be fair</mark>, the train was packed.", "zh": "說真的車很擠。"},
      {"scene": "職場", "en": "<mark>To be fair</mark>, the deadline was tight.", "zh": "說真的期限很緊。"},
      {"scene": "考試", "en": "<mark>To be fair</mark>, costs have risen.", "zh": "說真的成本上升了。"}
    ]} for i in range(1, 4)
  ],
  "scripts": [
    {"title": "Drama", "lines": [{"role": "A", "speaker": "Mia", "en": "Got a sec?", "zh": "有空嗎？", "phonetic": "/gɑt ə sɛk/", "tutorPoint": "連音"}]},
    {"title": "IELTS Sec4 Monologue", "isMonologue": True, "lines": [{"en": "First, let us examine transit.", "zh": "首先檢視交通。", "tutorPoint": "轉折訊號", "signpost": "First"}]}
  ],
  "speakingUpgrades": [{"plain": f"plain {i}", "better": f"<mark>better {i}</mark>"} for i in range(1, 6)],
  "adaptationCards": [
    {
      "title": f"Card {i}",
      "mustUse": ["a", "b", "c"],
      "steps": ["Step 1：I agree.", "Step 2：<mark>To be fair</mark>, it helps.", "Step 3：<mark>Ultimately</mark>, it scales."],
      "stepNotes": ["立場", "補理由", "高分收尾"],
      "upgradeSteps": ["① 先給立場", "② 補例子"]
    } for i in range(1, 3)
  ],
  "pronunciationLab": {"rules": [{"name": f"Rule {i}", "explanation": "弱讀連音說明", "example": "Got <mark>a</mark> sec?"} for i in range(1, 4)]},
  "accentRadar": [{"expression": f"item {i}", "accents": [{"code": "US", "label": "美式", "note": "捲舌"}, {"code": "UK", "label": "英式", "note": "非捲舌"}]} for i in range(1, 4)],
  "appendix": {
    "quickDrills": [{"zh": f"題{i}", "en": f"<mark>Answer {i}</mark>"} for i in range(1, 6)],
    "shadowingChecklist": ["1", "2", "3", "4"],
    "qaBank": [{"question": f"Q{i}?", "dailySample": "I think so.", "examSample": "While <mark>costs vary</mark>, reliability wins."} for i in range(1, 5)]
  }
}

spk_out = spk_tpl.replace("__JSON_DATA__", json.dumps(spk_payload, ensure_ascii=False, indent=2))
assert run_common_gate(spk_tpl, spk_payload, spk_out) == [], f"SPK common gate failed: {run_common_gate(spk_tpl, spk_payload, spk_out)}"
assert run_speaking_gate(spk_payload, 2) == [], f"Speaking gate failed: {run_speaking_gate(spk_payload, 2)}"
assert 'id="edgeBtn"' in rw_out and 'lang="en"' in rw_out and 'recall-box' in rw_out
assert 'id="btn-edge"' in spk_out and 'toggleEdgeMode' in spk_out and 'signpost-pill' in spk_out

# Weekend long reading & monologue positive + negative gate checks
wk_rw = json.loads(json.dumps(rw_payload))
wk_rw["isWeekend"] = True
wk_rw["reading"][0]["_examLong"] = True
wk_rw["reading"][0].pop("paragraphs", None)
wk_rw["reading"][0]["documents"] = [{
  "label": "Article",
  "paragraphs": [{
    "p_id": "p1",
    "zh": "儘管票價不斷上漲，通勤族的搭乘人數依然維持穩定，顯示公共運輸服務的可靠性比票價本身更受重視。",
    "sentences": [{"chunks": ["Despite rising fares,", "ridership stayed steady."], "core_idx": [1]}]
  }]
}]
wk_rw["reading"][0]["blockerGloss"] = [
  {"p": "p1", "word": w, "pos": "adj.", "cefr": "C1", "zh": "詞義", "why": "卡句測試"}
  for w in ["empirical", "asymmetry", "mediated", "cushioned", "linger", "abruptly"]
]
wk_rw["reading"][0]["microXray"] = [
  {
    "p_id": "p1",
    "tag": "破折號定義 ＋ Q1 證據句",
    "sentence": f"Long academic sentence {i} with embedded definition — clarifying the term — that drives the conclusion.",
    "trunk": "<b>Sentence drives conclusion</b>",
    "layers": [
      {"step": "Step 1｜先跳過破折號", "en": "<b>Sentence</b> drives conclusion.", "note": "先抓主幹"},
      {"step": "Step 2｜回補破折號", "en": "— clarifying the term —", "note": "補充定義"}
    ],
    "tutorNote": "💡 家教帶讀心法：先跳過破折號抓主詞動詞（同 G18 分詞結構）。",
    "zh": "這是用來測試輕量純拆骨的完整自然白話翻譯。"
  } for i in (1, 2)
]
wk_rw_out = rw_tpl.replace("__JSON_DATA__", json.dumps(wk_rw, ensure_ascii=False, indent=2))
assert run_common_gate(rw_tpl, wk_rw, wk_rw_out) == [], f"Weekend RW common gate failed: {run_common_gate(rw_tpl, wk_rw, wk_rw_out)}"
assert run_rw_gate(wk_rw, 1, 1, 1, 1, 1, 0) == [], f"Weekend RW gate failed: {run_rw_gate(wk_rw, 1, 1, 1, 1, 1, 0)}"
assert "hasSightChunks" in rw_tpl and "micro-xray-wrap" in rw_tpl and "blocker-panel" in rw_tpl and "signpost-card" not in rw_tpl

# Negative: blockerGloss duplicates PART 02 vocab
bad_dup_bg = json.loads(json.dumps(wk_rw))
bad_dup_bg["reading"][0]["blockerGloss"][0]["word"] = "fare"
assert any("重複" in e for e in run_rw_gate(bad_dup_bg, 1, 1, 1, 1, 1, 0)), "Expected duplicate blockerGloss error"

# Negative: microXray duplicates heavy xray sentence
bad_dup_mx = json.loads(json.dumps(wk_rw))
bad_dup_mx["reading"][0]["microXray"][0]["sentence"] = bad_dup_mx["reading"][0]["xray"][0]["sentence"]
assert any("重複" in e for e in run_rw_gate(bad_dup_mx, 1, 1, 1, 1, 1, 0)), "Expected duplicate microXray error"

# Weekend monologue positive + negative gate checks
wk_spk = json.loads(json.dumps(spk_payload))
wk_spk["scripts"][1]["blockerGloss"] = [
  {"seg": "s1", "word": w, "pos": "v.", "cefr": "C1", "zh": "詞義", "why": "卡句"}
  for w in ["derailed", "blunt", "deferred", "pop over", "clerical", "circulate"]
]
wk_spk["scripts"][1]["lines"][0]["trapAlert"] = "🚨 自我修正陷阱：講者先提舊方案再改口。"
wk_spk_out = spk_tpl.replace("__JSON_DATA__", json.dumps(wk_spk, ensure_ascii=False, indent=2))
assert run_common_gate(spk_tpl, wk_spk, wk_spk_out) == [], f"Weekend SPK common gate failed: {run_common_gate(spk_tpl, wk_spk, wk_spk_out)}"
assert run_speaking_gate(wk_spk, 2) == [], f"Weekend SPK gate failed: {run_speaking_gate(wk_spk, 2)}"
assert "highlightBlockers" in spk_tpl and "toggleSpkBlockers" in spk_tpl and "trap-alert-box" in spk_tpl

print("PYTHON_GATE_OK")
`;
  const out = execFileSync('python3', ['-c', script], { encoding: 'utf8' });
  assert.match(out, /PYTHON_GATE_OK/);
});

test('6. handout template scripts pass syntax check and highlightBlockers preserves HTML tags', () => {
  const extractJs = html => {
    const blocks = [];
    const re = /<script(?![^>]*type=["']application\/json["'])[^>]*>([\s\S]*?)<\/script>/gi;
    let m;
    while ((m = re.exec(html)) !== null) blocks.push(m[1]);
    return blocks;
  };
  const rwHtml = fs.readFileSync(path.join(ROOT, 'tools/handout/rw_template.html'), 'utf8');
  const spHtml = fs.readFileSync(path.join(ROOT, 'tools/handout/speaking_template.html'), 'utf8');
  for (const [name, html] of [['rw', rwHtml], ['sp', spHtml]]) {
    const blocks = extractJs(html);
    assert.ok(blocks.length >= 1, `${name} template should contain executable script`);
    const tmp = path.join('/tmp', `handout_check_${name}.js`);
    fs.writeFileSync(tmp, blocks.join('\n;\n'), 'utf8');
    execFileSync('node', ['--check', tmp], { encoding: 'utf8' });
    fs.unlinkSync(tmp);
  }
  // Unit-check highlightBlockers does not corrupt <mark> tag or attributes
  const escFn = str => String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fnMatch = spHtml.match(/function highlightBlockers\([\s\S]*?\n    \}/);
  assert.ok(fnMatch, 'highlightBlockers function not found in speaking_template.html');
  const highlightBlockers = new Function('esc', `return (${fnMatch[0]});`)(escFn);
  const input = 'The <mark data-word="derailed">plan</mark> was derailed by a blunt note.';
  const output = highlightBlockers(input, [
    { word: 'derailed', zh: '使脫軌', cefr: 'C1' },
    { word: 'blunt', zh: '直率的', cefr: 'B2' }
  ]);
  assert.ok(output.includes('<mark data-word="derailed">plan</mark>'), `Existing tag/attr corrupted: ${output}`);
  assert.ok(output.includes('<mark class="bg-hl" title="使脫軌（C1）">derailed</mark>'), `Missing blocker mark for derailed: ${output}`);
  assert.ok(output.includes('<mark class="bg-hl" title="直率的（B2）">blunt</mark>'), `Missing blocker mark for blunt: ${output}`);
});
