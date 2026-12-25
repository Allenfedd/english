#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const CORE_JS_PATH = path.join(ROOT, 'js', 'core.js');
const PACKS_DIR = path.join(ROOT, 'data', 'packs');
const MANIFEST_PATH = path.join(ROOT, 'data', 'manifest.json');
const TUTOR_DIR = path.join(ROOT, 'data', 'tutor');
const HTML_TEMPLATE_PATH = path.join(ROOT, 'scripts', 'handout_template.html');

function loadGrammarNodeMap() {
  const map = {};
  try {
    const code = fs.readFileSync(CORE_JS_PATH, 'utf8');
    const match = code.match(/const GRAMMAR_MASTER_NODES = (\[[\s\S]*?\n  \]);/);
    if (match) {
      const nodes = vm.runInNewContext(match[1]);
      for (const n of nodes) {
        if (n?.id) map[n.id] = n;
      }
    }
  } catch (err) {
    console.warn('⚠️ 無法從 js/core.js 讀取完整 GRAMMAR_MASTER_NODES，改用精簡索引：', err.message);
  }
  return map;
}

const GRAMMAR_NODE_MAP = loadGrammarNodeMap();

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function resolveBlob(item, idbBlobs) {
  if (!item) return null;
  if (item.data && typeof item.data === 'object') return item.data;
  if (item.idbKey && idbBlobs && idbBlobs[item.idbKey] !== undefined) {
    const raw = idbBlobs[item.idbKey];
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
    return raw;
  }
  return null;
}

function optionLetter(idx) {
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  return letters[idx] || String(idx + 1);
}

function formatSpeakerLabel(sp) {
  if (!sp) return '';
  const name = sp.name || 'Speaker';
  const accent = sp.accent_label || sp.accent || '';
  return accent ? `${name} (${accent})` : name;
}

function collectGrammarIds(readings, listenings, dramas) {
  const set = new Set();
  for (const r of readings) {
    for (const gid of (r?.grammar_ids || [])) set.add(gid);
    for (const x of (r?.xray_sentences || [])) {
      const m = String(x?.grammar_tag || '').match(/G\d{2}/);
      if (m) set.add(m[0]);
    }
  }
  for (const l of listenings) {
    for (const gid of (l?.grammar_ids || [])) set.add(gid);
  }
  for (const d of dramas) {
    for (const gid of (d?.grammar_ids || [])) set.add(gid);
  }
  return Array.from(set).sort();
}

function renderGrammarSection(grammarIds, { detailed = true, includeQuiz = true } = {}) {
  if (!grammarIds.length) return '';
  const heading = detailed
    ? (includeQuiz
      ? '## M1 文法實驗室節點（含核心邏輯、中式錯句與隨堂考）'
      : '## 第一部分｜M1 文法實驗室（核心邏輯 × 避坑指南）')
    : '## 文法節點速查（今日教材涵蓋）';
  const lines = [heading, ''];
  for (const gid of grammarIds) {
    const info = GRAMMAR_NODE_MAP[gid];
    if (!info) {
      lines.push(`- **${gid}**`);
      continue;
    }
    const tags = Array.isArray(info.examTags) && info.examTags.length ? ` · ${info.examTags.join(' / ')}` : '';
    const levelLabel = info.levelLabel || '';
    lines.push(`### ${gid}｜${info.title}`);
    if (levelLabel || tags) lines.push(`- **難度與目標**：${levelLabel}${tags}`);
    lines.push(`- **核心公式**：\`${info.formula || ''}\``);
    if (detailed && info.logicZh) {
      lines.push(`- **核心邏輯**：${info.logicZh}`);
    }
    if (info.wrongEn && info.rightEn) {
      lines.push('- **中式錯句 vs. 道地修正**：');
      lines.push(`  - ✗ *${info.wrongEn}*`);
      lines.push(`  - ✓ **${info.rightEn}**`);
    }
    if (info.trapNoteZh) {
      lines.push(`- **考點盲點**：${info.trapNoteZh}`);
    }
    if (detailed && includeQuiz && info.quiz?.q) {
      lines.push(`- **隨堂抽考題**：${info.quiz.q}`);
      if (Array.isArray(info.quiz.opts)) {
        const optsStr = info.quiz.opts
          .map((opt, oi) => `${optionLetter(oi)}. ${opt}${opt === info.quiz.ans ? ' ✓' : ''}`)
          .join(' ｜ ');
        lines.push(`  - 選項：${optsStr}`);
      }
      if (info.quiz.tip) {
        lines.push(`  - 解析：${info.quiz.tip}`);
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

function renderWordsSection(words) {
  if (!Array.isArray(words) || !words.length) return '';
  const trackOrder = ['DAILY', 'TOEIC', 'IELTS'];
  const trackLabelMap = {
    DAILY: 'DAILY｜日常口語高頻',
    TOEIC: 'TOEIC｜職場商務核心',
    IELTS: 'IELTS｜學術寫作加分'
  };
  const grouped = new Map();
  for (const w of words) {
    const key = (w.track || 'OTHER').toUpperCase();
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(w);
  }
  const sortedKeys = Array.from(grouped.keys()).sort((a, b) => {
    const ia = trackOrder.indexOf(a);
    const ib = trackOrder.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const lines = [`## 第二部分｜今日核心單字（共 ${words.length} 字・按軌跡分組）`, ''];
  for (const key of sortedKeys) {
    const group = grouped.get(key);
    lines.push(`### ${trackLabelMap[key] || key}（${group.length} 字）`);
    group.forEach((w, i) => {
      const meta = [w.pos, w.level, w.register].filter(Boolean).join(' · ');
      const syns = Array.isArray(w.synonyms) ? w.synonyms.join(', ') : (w.synonyms || '');
      lines.push(`${i + 1}. **${w.word}**（${meta}）：${w.zhDef || ''}`);
      if (w.enDef) lines.push(`   - **英文定義**：*${w.enDef}*`);
      const pairs = [];
      if (w.collocation) pairs.push(`**搭配詞**：${w.collocation}`);
      if (syns) pairs.push(`**同義替換**：${syns}`);
      if (pairs.length) lines.push(`   - ${pairs.join(' ｜ ')}`);
      if (w.exampleEn) lines.push(`   - **情境例句**：${w.exampleEn}${w.exampleZh ? `（${w.exampleZh}）` : ''}`);
    });
    lines.push('');
  }
  return lines.join('\n');
}

function reconstructParagraphs(reading) {
  if (Array.isArray(reading.paragraphs) && reading.paragraphs.length) {
    return reading.paragraphs.map((p, idx) => {
      if (typeof p === 'string') return { id: `p${idx + 1}`, text: p };
      return { id: p.p_id || p.id || `p${idx + 1}`, text: p.text || '' };
    });
  }
  const sentences = Array.isArray(reading.sentences) ? reading.sentences : [];
  const pMap = new Map();
  for (const s of sentences) {
    const pid = s.p || 'p1';
    if (!pMap.has(pid)) pMap.set(pid, []);
    const txt = Array.isArray(s.chunks) ? s.chunks.join(' ') : (s.text || '');
    if (txt) pMap.get(pid).push(txt.trim());
  }
  return Array.from(pMap.entries()).map(([id, arr]) => ({ id, text: arr.join(' ') }));
}

function renderDailyReading(reading, idx, { includeQuestions = true } = {}) {
  const lines = [];
  const gidsArr = Array.isArray(reading.grammar_ids) ? reading.grammar_ids : [];
  const xrays = Array.isArray(reading.xray_sentences) ? reading.xray_sentences : [];
  const gids = gidsArr.join(', ');
  lines.push(`### 精讀 ${idx + 1}：${reading.title || 'Untitled'}`);
  lines.push(`- **軌道與難度**：${reading.track || ''} · ${reading.level || ''}${reading.register_tone ? ` · 語氣：${reading.register_tone}` : ''}`);
  if (gids) {
    lines.push(`- **綁定文法呼應**：${gids}${xrays.length ? `（本文精選 ${xrays.length} 句 X-Ray 拆解，呼應第一部分）` : ''}`);
  }
  if (reading._angle_card) {
    const ac = reading._angle_card;
    if (ac.tension) lines.push(`- **核心衝突視角**：${ac.tension}`);
    if (ac.tone) lines.push(`- **行文調性**：${ac.tone}`);
  }
  if (reading.summary_zh) lines.push(`- **文章核心摘要**：${reading.summary_zh}`);
  lines.push('');

  const paras = reconstructParagraphs(reading);
  if (paras.length) {
    lines.push('#### 原文');
    paras.forEach(p => {
      lines.push(`[${p.id}] ${p.text}`);
      lines.push('');
    });
  }

  const sents = Array.isArray(reading.sentences) ? reading.sentences : [];
  if (sents.length) {
    lines.push('#### 逐句意群切塊（直譯 vs. 自然中譯）');
    sents.forEach((s, si) => {
      const chunkStr = Array.isArray(s.chunks) ? s.chunks.join(' / ') : '';
      lines.push(`${si + 1}. [${s.p || 'p1'}] ${chunkStr}`);
      if (s.lit_zh && s.nat_zh) {
        lines.push(`   - ✗ *直譯*：${s.lit_zh}`);
        lines.push(`   - ✓ **自然譯**：${s.nat_zh}`);
      } else if (s.lit_zh) {
        lines.push(`   - 直譯：${s.lit_zh}`);
      } else if (s.nat_zh) {
        lines.push(`   - 自然譯：${s.nat_zh}`);
      }
    });
    lines.push('');
  }

  if (xrays.length) {
    lines.push('#### 長難句拆解（X-Ray｜對齊文法實驗室節奏）');
    xrays.forEach((x, xi) => {
      const fullSent = Array.isArray(x.chunks) && x.chunks.length
        ? x.chunks.map(c => (typeof c === 'string' ? c : (c?.en || ''))).filter(Boolean).join(' ')
        : (x.core_trunk_en || '');
      lines.push(`${xi + 1}. **原句**：${fullSent}`);
      if (x.grammar_tag || x.formula) {
        const structText = [x.grammar_tag, x.formula].filter(Boolean).join(' ｜ ');
        lines.push(`   - **核心公式**：${structText}`);
      }
      if (x.core_trunk_en) lines.push(`   - **句子主幹**：${x.core_trunk_en}${x.core_trunk_zh ? `（${x.core_trunk_zh}）` : ''}`);
      if (Array.isArray(x.chunks) && x.chunks.length) {
        const roleMap = { connector: '連接', core: '主幹', modifier: '修飾' };
        const roleStr = x.chunks.map(c => {
          if (typeof c === 'string') return `[區塊] ${c}`;
          return `[${roleMap[c?.role] || c?.role || '區塊'}] ${c?.en || ''}${c?.zh ? `（${c.zh}）` : ''}`;
        }).join(' ＋ ');
        lines.push(`   - **結構區塊**：${roleStr}`);
      }
      if (Array.isArray(x.sentence_evolution) && x.sentence_evolution.length) {
        lines.push(`   - **句型升級對照**：${x.sentence_evolution.join(' → ')}`);
      } else if (x.sentence_evolution?.basic_version) {
        lines.push(`   - **句型升級對照**：${x.sentence_evolution.basic_version} → **${fullSent}**`);
        if (Array.isArray(x.sentence_evolution.upgrade_steps_zh) && x.sentence_evolution.upgrade_steps_zh.length) {
          lines.push(`   - **升級步驟**：${x.sentence_evolution.upgrade_steps_zh.join(' / ')}`);
        }
      }
      if (x.why_used_zh) lines.push(`   - **寫作邏輯**：${x.why_used_zh}`);
      if (x.anti_literal_tip_zh) lines.push(`   - **避坑提示**：${x.anti_literal_tip_zh}`);
      if (x.grammar_tip_zh) lines.push(`   - **考點盲點**：${x.grammar_tip_zh}`);
      if (Array.isArray(x.portable_examples) && x.portable_examples.length) {
        x.portable_examples.forEach(pe => {
          if (typeof pe === 'string') {
            lines.push(`   - **可套用遷移例句**：${pe}`);
          } else if (pe?.en) {
            lines.push(`   - **可套用遷移例句（${pe.scene || '生活'}）**：${pe.en}${pe.zh ? `（${pe.zh}）` : ''}`);
          }
        });
      }
    });
    lines.push('');
  }

  const highlights = Array.isArray(reading.highlights) ? reading.highlights : [];
  if (highlights.length) {
    lines.push('#### 重點語塊與選詞升級（平庸 → 高分）');
    highlights.forEach(h => {
      const badge = h.reason_badge ? ` [${h.reason_badge}]` : '';
      const exprText = h.casual_alt
        ? `${h.casual_alt}（平庸） → **${h.expr}**（高分）`
        : `**${h.expr}**`;
      lines.push(`- ${exprText}${h.pos ? ` (${h.pos})` : ''}${badge}：${h.zh || ''}${h.collocation ? `｜搭配：${h.collocation}` : ''}`);
      if (h.why_used_zh) lines.push(`  - 選詞理由：${h.why_used_zh}`);
    });
    lines.push('');
  }

  if (includeQuestions) {
    const questions = Array.isArray(reading.questions) ? reading.questions : [];
    if (questions.length) {
      lines.push('#### 理解與陷阱題（家教抽考用）');
      questions.forEach((q, qi) => {
        lines.push(`${qi + 1}. **${q.question}**`);
        (q.options || []).forEach((opt, oi) => {
          const mark = oi === q.answerIndex ? ' ✓' : '';
          lines.push(`   - ${optionLetter(oi)}. ${opt}${mark}`);
        });
        if (q.evidence_quote) lines.push(`   - 原文證據：「${q.evidence_quote}」`);
        if (q.logic_explanation_zh) lines.push(`   - 解析：${q.logic_explanation_zh}`);
      });
      lines.push('');
    }
  }

  if (reading.read_to_speak_prompt_zh) {
    lines.push('#### 讀後口說輸出提示');
    lines.push(`- 題目：${reading.read_to_speak_prompt_zh}`);
    if (reading.read_to_speak_starter) lines.push(`- 起手式：${reading.read_to_speak_starter}`);
    if (reading.read_to_speak_anti_literal_zh) lines.push(`- 避開中式直譯：${reading.read_to_speak_anti_literal_zh}`);
    lines.push('');
  }

  return lines.join('\n');
}

function renderQuizBankAppendix(grammarIds, words, readings) {
  const lines = [
    '## 附錄｜今日題庫與解析存檔（供 NotebookLM 週複習與出題用）',
    '> 主體前三部分已移除作答干擾，方便純吸收閱讀。週末請直接將本週多份講義匯入 NotebookLM，依本附錄的**完整題目、正解、原文證據與解析**混排產出週考與複盤。',
    ''
  ];

  // A. Grammar questions
  const gQuizItems = grammarIds
    .map(gid => ({ gid, info: GRAMMAR_NODE_MAP[gid] }))
    .filter(({ info }) => info?.quiz?.q);
  if (gQuizItems.length) {
    lines.push('### A. 今日文法題（含正解與解析）');
    gQuizItems.forEach(({ gid, info }, i) => {
      lines.push(`${i + 1}. **[${gid} ${info.title}]** ${info.quiz.q}`);
      if (Array.isArray(info.quiz.opts)) {
        lines.push(`   - 選項：${info.quiz.opts.map((opt, oi) => `${optionLetter(oi)}. ${opt}`).join(' ｜ ')}`);
      }
      if (info.quiz.ans) {
        const ansIdx = Array.isArray(info.quiz.opts) ? info.quiz.opts.indexOf(info.quiz.ans) : -1;
        const ansLabel = ansIdx >= 0 ? `${optionLetter(ansIdx)}. ${info.quiz.ans}` : info.quiz.ans;
        lines.push(`   - 正解：**${ansLabel}**`);
      }
      if (info.quiz.tip) lines.push(`   - 解析：${info.quiz.tip}`);
    });
    lines.push('');
  }

  // B. Vocab bank for NotebookLM dynamic quizzing
  if (Array.isArray(words) && words.length) {
    lines.push('### B. 今日單字核心清單（供 NotebookLM 變換克漏字／選擇題）');
    words.forEach((w, i) => {
      const meta = [w.track, w.level, w.pos].filter(Boolean).join(' · ');
      const parts = [`**${w.word}**`];
      if (meta) parts.push(`（${meta}）`);
      if (w.zhDef) parts.push(`：${w.zhDef}`);
      if (w.enDef) parts.push(`｜EN: *${w.enDef}*`);
      if (w.collocation) parts.push(`｜搭配：${w.collocation}`);
      lines.push(`${i + 1}. ${parts.join('')}`);
      if (w.exampleEn) lines.push(`   - 原句：${w.exampleEn}${w.exampleZh ? `（${w.exampleZh}）` : ''}`);
    });
    lines.push('');
  }

  // C. Reading comprehension questions
  const hasReadingQs = readings.some(r => Array.isArray(r.questions) && r.questions.length);
  if (hasReadingQs) {
    lines.push('### C. 今日閱讀理解題（含正解、原文證據與邏輯解析）');
    readings.forEach((r, ri) => {
      const qs = Array.isArray(r.questions) ? r.questions : [];
      if (!qs.length) return;
      lines.push(`#### 精讀 ${ri + 1}：${r.title || 'Untitled'}`);
      qs.forEach((q, qi) => {
        const qType = q.type ? `[${String(q.type).toUpperCase()}] ` : '';
        lines.push(`${qi + 1}. ${qType}**${q.question}**`);
        (q.options || []).forEach((opt, oi) => {
          lines.push(`   - ${optionLetter(oi)}. ${opt}`);
        });
        if (typeof q.answerIndex === 'number' && q.options?.[q.answerIndex] !== undefined) {
          lines.push(`   - 正解：**${optionLetter(q.answerIndex)}. ${q.options[q.answerIndex]}**`);
        }
        if (q.evidence_quote) lines.push(`   - 原文證據：「${q.evidence_quote}」`);
        if (q.logic_explanation_zh) lines.push(`   - 邏輯解析：${q.logic_explanation_zh}`);
      });
      lines.push('');
    });
  }

  return lines.join('\n');
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightWordInSentence(sentence, word) {
  if (!sentence || !word) return sentence || '';
  const re = new RegExp(`\\b(${escapeRegExp(word)})\\b`, 'i');
  return String(sentence).replace(re, '<mark>$1</mark>');
}

function buildReadingWritingHtmlData(baseName, grammarIds, words, readings) {
  const trackOrder = ['DAILY', 'TOEIC', 'IELTS'];
  const trackLabelMap = {
    DAILY: 'DAILY｜日常口語高頻',
    TOEIC: 'TOEIC｜職場商務核心',
    IELTS: 'IELTS｜學術寫作加分'
  };

  const grammar = grammarIds
    .map(gid => {
      const info = GRAMMAR_NODE_MAP[gid];
      if (!info) return null;
      const tags = Array.isArray(info.examTags) && info.examTags.length ? ` · ${info.examTags.join(' / ')}` : '';
      return {
        code: gid,
        name: info.title || '',
        level: `${info.levelLabel || ''}${tags}`.trim(),
        formula: info.formula || '',
        logic: info.logicZh || '',
        wrong: info.wrongEn || '',
        right: info.rightEn || '',
        blind: info.trapNoteZh || ''
      };
    })
    .filter(Boolean);

  const grouped = new Map();
  for (const w of (words || [])) {
    const key = (w.track || 'OTHER').toUpperCase();
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(w);
  }
  const vocab = Array.from(grouped.keys())
    .sort((a, b) => {
      const ia = trackOrder.indexOf(a);
      const ib = trackOrder.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    })
    .map(key => ({
      track: trackLabelMap[key] || key,
      words: grouped.get(key).map(w => ({
        word: w.word || '',
        meta: [w.pos, w.level, w.register].filter(Boolean).join(' · '),
        zh: w.zhDef || '',
        def: w.enDef || '',
        colloc: w.collocation || '',
        syn: Array.isArray(w.synonyms) ? w.synonyms.join(', ') : (w.synonyms || ''),
        ex: highlightWordInSentence(w.exampleEn || '', w.word),
        exZh: w.exampleZh || ''
      }))
    }));

  const reading = (readings || []).map((r, ri) => {
    const gidsArr = Array.isArray(r.grammar_ids) ? r.grammar_ids : [];
    const xrays = Array.isArray(r.xray_sentences) ? r.xray_sentences : [];
    const meta = [];
    meta.push(`軌道與難度：${r.track || ''} · ${r.level || ''}${r.register_tone ? ` · ${r.register_tone}` : ''}`);
    if (gidsArr.length) meta.push(`綁定文法呼應：${gidsArr.join(', ')}${xrays.length ? `（X-Ray 共 ${xrays.length} 句）` : ''}`);
    if (r._angle_card?.tension) meta.push(`核心衝突視角：${r._angle_card.tension}`);
    if (r.summary_zh) meta.push(`文章摘要：${r.summary_zh}`);

    const paras = reconstructParagraphs(r).map(p => p.text);
    const chunks = (r.sentences || []).map(s => ({
      en: Array.isArray(s.chunks) ? s.chunks.join(' / ') : '',
      literal: s.lit_zh || '',
      natural: s.nat_zh || ''
    }));
    const xray = xrays.map(x => {
      const fullSent = Array.isArray(x.chunks) && x.chunks.length
        ? x.chunks.map(c => (typeof c === 'string' ? c : (c?.en || ''))).filter(Boolean).join(' ')
        : (x.core_trunk_en || '');
      const blocks = Array.isArray(x.chunks)
        ? x.chunks.map(c => (typeof c === 'string' ? c : `${c?.en || ''}${c?.zh ? `（${c.zh}）` : ''}`)).filter(Boolean)
        : [];
      let steps = [];
      if (Array.isArray(x.sentence_evolution) && x.sentence_evolution.length) {
        steps = x.sentence_evolution;
      } else if (x.sentence_evolution?.basic_version) {
        steps = [x.sentence_evolution.basic_version, fullSent];
      }
      const examples = (x.portable_examples || []).map(pe =>
        typeof pe === 'string'
          ? pe
          : `${pe?.en || ''}${pe?.zh ? `（${pe.zh}）` : ''}`
      ).filter(Boolean);
      return {
        sentence: fullSent,
        formula: [x.grammar_tag, x.formula].filter(Boolean).join(' ｜ '),
        trunk: `${x.core_trunk_en || ''}${x.core_trunk_zh ? `（${x.core_trunk_zh}）` : ''}`,
        blocks,
        steps,
        logic: x.why_used_zh || '',
        avoid: x.anti_literal_tip_zh || '',
        blind: x.grammar_tip_zh || '',
        examples
      };
    });
    const upgrades = (r.highlights || []).map(h => ({
      plain: h.casual_alt || '',
      better: h.expr || '',
      note: `${h.pos ? `(${h.pos}) ` : ''}${h.zh || ''}`,
      colloc: h.collocation || '',
      why: h.why_used_zh || ''
    }));
    const prompt = r.read_to_speak_prompt_zh
      ? {
          question: r.read_to_speak_prompt_zh,
          starter: r.read_to_speak_starter || '',
          avoid: r.read_to_speak_anti_literal_zh || ''
        }
      : null;

    return {
      title: `精讀 ${ri + 1}：${r.title || 'Untitled'}`,
      meta,
      paragraphs: paras,
      chunks,
      xray,
      upgrades,
      prompt
    };
  });

  const appendixGrammar = grammarIds
    .map(gid => ({ gid, info: GRAMMAR_NODE_MAP[gid] }))
    .filter(({ info }) => info?.quiz?.q)
    .map(({ gid, info }) => {
      const opts = Array.isArray(info.quiz.opts) ? info.quiz.opts : [];
      const ansIdx = info.quiz.ans ? opts.indexOf(info.quiz.ans) : -1;
      return {
        q: `[${gid} ${info.title}] ${info.quiz.q}`,
        options: opts.map((opt, oi) => `${optionLetter(oi)}. ${opt}`),
        answer: ansIdx >= 0 ? `${optionLetter(ansIdx)}. ${info.quiz.ans}` : (info.quiz.ans || ''),
        explain: info.quiz.tip || ''
      };
    });

  const appendixReading = (readings || [])
    .map((r, ri) => {
      const qs = Array.isArray(r.questions) ? r.questions : [];
      if (!qs.length) return null;
      return {
        title: `精讀 ${ri + 1}：${r.title || 'Untitled'}`,
        items: qs.map(q => ({
          q: `${q.type ? `[${String(q.type).toUpperCase()}] ` : ''}${q.question || ''}`,
          options: (q.options || []).map((opt, oi) => `${optionLetter(oi)}. ${opt}`),
          answer: (typeof q.answerIndex === 'number' && q.options?.[q.answerIndex] !== undefined)
            ? `${optionLetter(q.answerIndex)}. ${q.options[q.answerIndex]}`
            : '',
          evidence: q.evidence_quote || '',
          explain: q.logic_explanation_zh || ''
        }))
      };
    })
    .filter(Boolean);

  return {
    title: `英文讀寫教練講義｜${baseName}`,
    intro: '本檔為雙色雜誌風可列印講義（由本機腳本免費產生，0 AI 額度）。主體採純吸收設計，完整題庫與解析集中在文末附錄；搭配 Gemini「導讀陪讀模式」邊看邊補深度最省力。',
    grammar,
    vocab,
    reading,
    appendix: {
      grammar: appendixGrammar,
      reading: appendixReading
    }
  };
}

function renderReadingWritingHtml(data) {
  const tpl = fs.readFileSync(HTML_TEMPLATE_PATH, 'utf8');
  const safeJson = JSON.stringify(data, null, 2).replace(/<\/script/gi, '<\\/script');
  return tpl.replace(
    /(<script type="application\/json" id="data">)[\s\S]*?(<\/script>)/,
    (_, open, close) => `${open}\n${safeJson}\n${close}`
  );
}

function renderDailyListening(listening, idx) {
  const lines = [];
  const gids = (listening.grammar_ids || []).join(', ');
  const spMap = listening.speakers || {};
  const spText = Object.entries(spMap).map(([k, v]) => `${k}=${formatSpeakerLabel(v)}`).join(' ｜ ');

  lines.push(`### 精聽 ${idx + 1}：${listening.title || 'Untitled'}`);
  lines.push(`- 軌道與難度：${listening.track || ''} · ${listening.level || ''}${gids ? ` · 文法：${gids}` : ''}${listening.register_tone ? ` · 語氣：${listening.register_tone}` : ''}`);
  if (spText) lines.push(`- 說話者與口音：${spText}`);
  if (listening._scene_card) {
    const sc = listening._scene_card;
    if (sc.relationship) lines.push(`- 角色關係：${sc.relationship}`);
    if (sc.friction_or_goal) lines.push(`- 衝突與目標：${sc.friction_or_goal}`);
    if (sc.vibe) lines.push(`- 氛圍定調：${sc.vibe}`);
  }
  lines.push('');

  const segments = Array.isArray(listening.segments) ? listening.segments : [];
  if (segments.length) {
    lines.push('#### 逐字稿（對話原音由學員在 APP 播放）');
    segments.forEach(seg => {
      const spName = spMap[seg.speaker]?.name || seg.speaker;
      lines.push(`- **[${seg.seg_id || ''}] ${spName}**：${seg.text}`);
    });
    lines.push('');
  }

  const cs = Array.isArray(listening.connected_speech) ? listening.connected_speech : [];
  if (cs.length) {
    lines.push('#### 連音／弱讀／聲音解碼重點');
    cs.forEach(c => {
      if (typeof c === 'string') {
        lines.push(`- ${c}`);
      } else if (c?.phrase) {
        lines.push(`- **${c.phrase}**（\`${c.sound_hint || ''}\`）：${c.tip_zh || ''}`);
      }
    });
    lines.push('');
  }

  const tp = Array.isArray(listening.turning_points) ? listening.turning_points : [];
  if (tp.length) {
    lines.push('#### 語氣轉折訊號');
    tp.forEach(t => {
      if (typeof t === 'string') {
        lines.push(`- ${t}`);
      } else if (t?.signal) {
        lines.push(`- **${t.signal}**：${t.explanation_zh || ''}`);
      }
    });
    lines.push('');
  }

  const highlights = Array.isArray(listening.highlights) ? listening.highlights : [];
  if (highlights.length) {
    lines.push('#### 精聽高價值表達與選詞');
    highlights.forEach(h => {
      const alt = h.casual_alt ? `（平替：${h.casual_alt}）` : '';
      const badge = h.reason_badge ? ` [${h.reason_badge}]` : '';
      lines.push(`- **${h.expr}**${h.pos ? ` (${h.pos})` : ''}${badge}：${h.zh || ''}${alt}${h.collocation ? `｜搭配：${h.collocation}` : ''}`);
      if (h.why_used_zh) lines.push(`  - 語感說明：${h.why_used_zh}`);
    });
    lines.push('');
  }

  const xray = Array.isArray(listening.xray_highlights) ? listening.xray_highlights : [];
  if (xray.length) {
    lines.push('#### 聽力考點與同義替換');
    xray.forEach(x => {
      lines.push(`- [${x.seg_id || ''}] **${x.exact_quote}**（${x.type || ''}）：${x.note_zh || ''}`);
    });
    lines.push('');
  }

  const tqs = Array.isArray(listening.toeic_questions) ? listening.toeic_questions : [];
  if (tqs.length) {
    lines.push('#### 多益聽力題');
    tqs.forEach((q, qi) => {
      lines.push(`${qi + 1}. **${q.question}**`);
      (q.options || []).forEach((opt, oi) => {
        const mark = oi === q.answerIndex ? ' ✓' : '';
        lines.push(`   - ${optionLetter(oi)}. ${opt}${mark}`);
      });
      if (q.answer_seg_id) lines.push(`   - 證據段落：${q.answer_seg_id}`);
    });
    lines.push('');
  }

  if (listening.ielts_notes?.bullets?.length) {
    lines.push(`#### 雅思筆記填空（${listening.ielts_notes.topic_heading || ''}）`);
    listening.ielts_notes.bullets.forEach(b => {
      lines.push(`- ${b.prefix}**[${b.blank_answer}]**${b.suffix}（段落 ${b.answer_seg_id || ''}）`);
    });
    lines.push('');
  }

  const rlu = Array.isArray(listening.real_life_uses) ? listening.real_life_uses : [];
  if (rlu.length) {
    lines.push('#### 延伸口語應用');
    rlu.forEach(u => {
      lines.push(`- **${u.phrase}**（${u.tone_tag || ''}）：${u.meaning_zh || ''}${u.plain_alt ? `｜平替：${u.plain_alt}` : ''}`);
      if (u.prompt_en && u.reply_en) {
        lines.push(`  - Q: ${u.prompt_en}${u.prompt_zh ? `（${u.prompt_zh}）` : ''}`);
        lines.push(`  - A: ${u.reply_en}${u.reply_zh ? `（${u.reply_zh}）` : ''}`);
      }
    });
    lines.push('');
  }

  return lines.join('\n');
}

function renderDailyDrama(drama, idx) {
  const lines = [];
  const gids = (drama.grammar_ids || []).join(', ');
  const spMap = drama.speakers || {};
  const spText = Object.entries(spMap).map(([k, v]) => `${k}=${formatSpeakerLabel(v)}`).join(' ｜ ');

  lines.push(`### 微短劇 ${idx + 1}：${drama.episode_title || drama.title || 'Untitled'}`);
  if (drama.episode_summary) lines.push(`- 劇情摘要：${drama.episode_summary}`);
  lines.push(`- 語氣與文法：${drama.register_tone || ''}${gids ? ` · 文法：${gids}` : ''}`);
  if (spText) lines.push(`- 角色與口音：${spText}`);
  if (drama._scene_card) {
    const sc = drama._scene_card;
    if (sc.relationship) lines.push(`- 角色關係（對戲設定）：${sc.relationship}`);
    if (sc.friction_or_goal) lines.push(`- 衝突與目標：${sc.friction_or_goal}`);
    if (sc.vibe) lines.push(`- 情緒氛圍：${sc.vibe}`);
  }
  if (drama.target_words?.length) lines.push(`- 目標單字：${drama.target_words.join(', ')}`);
  if (drama.target_idioms?.length) lines.push(`- 目標慣用語：${drama.target_idioms.join(', ')}`);
  if (drama.curated_picks?.length) lines.push(`- 精選語塊：${drama.curated_picks.join(', ')}`);
  lines.push('');

  if (drama.core_idiom) {
    lines.push('#### 核心慣用語與語塊');
    lines.push(`- **${drama.core_idiom.phrase}**：${drama.core_idiom.zh_def || ''}`);
    if (drama.core_idiom.collocation_chunk) lines.push(`  - 常用骨架：\`${drama.core_idiom.collocation_chunk}\``);
    if (drama.core_idiom.register_contrast) lines.push(`  - 語域對照：${drama.core_idiom.register_contrast}`);
  }
  for (const bi of (drama.bonus_idioms || [])) {
    lines.push(`- **${bi.phrase}**：${bi.nuance_zh || ''}${bi.collocation_chunk ? `｜骨架：\`${bi.collocation_chunk}\`` : ''}${bi.plain_alt ? `｜平替：${bi.plain_alt}` : ''}`);
  }
  lines.push('');

  const turns = Array.isArray(drama.dialogue) ? drama.dialogue : [];
  if (turns.length) {
    lines.push('#### 劇本對話');
    turns.forEach(t => {
      const spName = spMap[t.speaker]?.name || t.speaker;
      const cue = [t.emotion_zh, t.acting_cue_zh].filter(Boolean).join('；');
      lines.push(`${t.turn || ''}. **${spName}**${cue ? `（${cue}）` : ''}：${t.en}`);
      if (t.zh) lines.push(`   - 中譯：${t.zh}`);
      if (t.l2_anti_literal_hint) lines.push(`   - 避坑提示：${t.l2_anti_literal_hint}`);
    });
    lines.push('');
  }

  if (drama.bonus_improv_line?.en) {
    lines.push('#### 加碼即興台詞');
    lines.push(`- **${drama.bonus_improv_line.speaker || 'A'}**：${drama.bonus_improv_line.en}（${drama.bonus_improv_line.zh || ''}）`);
    lines.push('');
  }

  return lines.join('\n');
}

function renderDailyDramaForLive(drama, idx) {
  const lines = [];
  const spMap = drama.speakers || {};
  const spText = Object.entries(spMap).map(([k, v]) => `${k}=${formatSpeakerLabel(v)}`).join(' ｜ ');

  lines.push(`### 微短劇 ${idx + 1}：${drama.episode_title || drama.title || 'Untitled'}`);
  if (drama.episode_summary) lines.push(`- 劇情摘要：${drama.episode_summary}`);
  if (spText) lines.push(`- 角色與口音：${spText}`);
  if (drama._scene_card) {
    const sc = drama._scene_card;
    if (sc.relationship) lines.push(`- 角色關係（對戲設定）：${sc.relationship}`);
    if (sc.friction_or_goal) lines.push(`- 衝突與目標：${sc.friction_or_goal}`);
    if (sc.vibe) lines.push(`- 情緒氛圍：${sc.vibe}`);
  }
  if (drama.target_words?.length) lines.push(`- 目標單字：${drama.target_words.join(', ')}`);
  if (drama.curated_picks?.length) lines.push(`- 精選語塊：${drama.curated_picks.join(', ')}`);
  lines.push('');

  if (drama.core_idiom) {
    lines.push('#### 核心口語骨架（Chunks）');
    lines.push(`- **${drama.core_idiom.phrase}**：${drama.core_idiom.zh_def || ''}`);
    if (drama.core_idiom.collocation_chunk) lines.push(`  - 骨架：\`${drama.core_idiom.collocation_chunk}\``);
    if (drama.core_idiom.register_contrast) lines.push(`  - 語域對照：${drama.core_idiom.register_contrast}`);
  }
  for (const bi of (drama.bonus_idioms || [])) {
    lines.push(`- **${bi.phrase}**：${bi.nuance_zh || ''}${bi.collocation_chunk ? `｜骨架：\`${bi.collocation_chunk}\`` : ''}${bi.plain_alt ? `｜平替：${bi.plain_alt}` : ''}`);
  }
  lines.push('');

  const turns = Array.isArray(drama.dialogue) ? drama.dialogue : [];
  if (turns.length) {
    lines.push('#### 劇本對話');
    turns.forEach(t => {
      const spName = spMap[t.speaker]?.name || t.speaker;
      const cue = [t.emotion_zh, t.acting_cue_zh].filter(Boolean).join('；');
      lines.push(`${t.turn || ''}. **${spName}**${cue ? `（${cue}）` : ''}：${t.en}`);
      if (t.zh) lines.push(`   - 中譯：${t.zh}`);
      if (t.l2_anti_literal_hint) lines.push(`   - 避坑提示：${t.l2_anti_literal_hint}`);
    });
    lines.push('');
  }

  if (drama.bonus_improv_line?.en) {
    lines.push('#### 加碼即興台詞');
    lines.push(`- **${drama.bonus_improv_line.speaker || 'A'}**：${drama.bonus_improv_line.en}（${drama.bonus_improv_line.zh || ''}）`);
    lines.push('');
  }

  return lines.join('\n');
}

function renderListeningCheatSheetForLive(listening, idx) {
  const lines = [];
  const spMap = listening.speakers || {};
  const spText = Object.entries(spMap).map(([k, v]) => `${k}=${formatSpeakerLabel(v)}`).join(' ｜ ');

  lines.push(`### 精聽拆音小抄 ${idx + 1}：${listening.title || 'Untitled'}`);
  if (spText) lines.push(`- 說話者與口音：${spText}`);
  if (listening._scene_card) {
    const sc = listening._scene_card;
    if (sc.relationship) lines.push(`- 角色關係：${sc.relationship}`);
    if (sc.friction_or_goal) lines.push(`- 情境目標：${sc.friction_or_goal}`);
  }
  lines.push('');

  const segments = Array.isArray(listening.segments) ? listening.segments : [];
  if (segments.length) {
    lines.push('#### 原音逐字稿（僅供學員問「某句聽糊掉」時查閱拆音）');
    segments.forEach(seg => {
      const spName = spMap[seg.speaker]?.name || seg.speaker;
      lines.push(`- **${spName}**：${seg.text}`);
    });
    lines.push('');
  }

  const cs = Array.isArray(listening.connected_speech) ? listening.connected_speech : [];
  if (cs.length) {
    lines.push('#### 連音／弱讀／聲音解碼重點');
    cs.forEach(c => {
      if (typeof c === 'string') {
        lines.push(`- ${c}`);
      } else if (c?.phrase) {
        lines.push(`- **${c.phrase}**（\`${c.sound_hint || ''}\`）：${c.tip_zh || ''}`);
      }
    });
    lines.push('');
  }

  const tp = Array.isArray(listening.turning_points) ? listening.turning_points : [];
  if (tp.length) {
    lines.push('#### 語氣轉折訊號');
    tp.forEach(t => {
      if (typeof t === 'string') {
        lines.push(`- ${t}`);
      } else if (t?.signal) {
        lines.push(`- **${t.signal}**：${t.explanation_zh || ''}`);
      }
    });
    lines.push('');
  }

  return lines.join('\n');
}

function renderSpeakingBridge(readings, listenings) {
  const rPrompts = readings
    .filter(r => r.read_to_speak_prompt_zh)
    .map(r => ({
      title: r.title || '精讀',
      prompt: r.read_to_speak_prompt_zh,
      starter: r.read_to_speak_starter || '',
      anti: r.read_to_speak_anti_literal_zh || ''
    }));
  const lUses = [];
  listenings.forEach(l => {
    (l.real_life_uses || []).forEach(u => {
      lUses.push({ ...u, sourceTitle: l.title || '精聽' });
    });
  });

  if (!rPrompts.length && !lUses.length) return '';

  const lines = ['## 跨模組口說輸出橋接（Speaking Bridge）', '> 將今日精讀的「讀後口說」與精聽的「生活口語應用」集中於此，供 Part C 暖身與高階表達升級抽考。', ''];

  if (rPrompts.length) {
    lines.push('### 精讀延伸口說題');
    rPrompts.forEach((p, i) => {
      lines.push(`${i + 1}. **${p.title}**：${p.prompt}`);
      if (p.starter) lines.push(`   - 起手式：${p.starter}`);
      if (p.anti) lines.push(`   - 避開中式直譯：${p.anti}`);
    });
    lines.push('');
  }

  if (lUses.length) {
    lines.push('### 精聽高頻口語快問快答');
    lUses.forEach((u, i) => {
      lines.push(`${i + 1}. **${u.phrase}**（${u.tone_tag || ''}）：${u.meaning_zh || ''}${u.plain_alt ? `｜平替：${u.plain_alt}` : ''}`);
      if (u.prompt_en && u.reply_en) {
        lines.push(`   - Q: ${u.prompt_en}${u.prompt_zh ? `（${u.prompt_zh}）` : ''}`);
        lines.push(`   - A: ${u.reply_en}${u.reply_zh ? `（${u.reply_zh}）` : ''}`);
      }
    });
    lines.push('');
  }

  return lines.join('\n');
}

function renderWeekendReading(reading, idx) {
  const lines = [];
  lines.push(`### 週末長篇精讀 ${idx + 1}：${reading.title || 'Untitled'}`);
  lines.push(`- 測驗類型與等級：${reading.examType || reading.track || ''} · ${reading.level || ''}`);
  lines.push('');

  for (const p of (reading.passages || [])) {
    lines.push(`#### ${p.label || 'Passage'}${p.docType ? ` (${p.docType})` : ''}`);
    for (const para of (p.paragraphs || [])) {
      lines.push(para);
      lines.push('');
    }
  }

  if (reading.keySentences?.length) {
    lines.push('#### 核心長難句與考點');
    reading.keySentences.forEach((ks, ki) => {
      lines.push(`${ki + 1}. **${ks.sentence}**`);
      if (ks.zh) lines.push(`   - 翻譯：${ks.zh}`);
      if (ks.structure) lines.push(`   - 句構：${ks.structure}`);
      if (ks.keyPoints?.length) lines.push(`   - 重點：${ks.keyPoints.join('；')}`);
    });
    lines.push('');
  }

  if (reading.questions?.length) {
    lines.push('#### 考題與解析');
    reading.questions.forEach((q, qi) => {
      lines.push(`${qi + 1}. **${q.prompt || q.question}**`);
      (q.options || []).forEach((opt, oi) => {
        const mark = oi === q.answerIndex ? ' ✓' : '';
        lines.push(`   - ${optionLetter(oi)}. ${opt}${mark}`);
      });
      if (q.evidenceQuote) lines.push(`   - 原文證據：「${q.evidenceQuote}」`);
      if (q.explanationZh) lines.push(`   - 解析：${q.explanationZh}`);
      if (q.evidenceBreakdown?.keyPoints?.length) {
        lines.push(`   - 考點拆解：${q.evidenceBreakdown.keyPoints.join('；')}`);
      }
    });
    lines.push('');
  }

  return lines.join('\n');
}

function renderWeekendListening(listening, idx) {
  const lines = [];
  lines.push(`### 週末長篇精聽 ${idx + 1}：${listening.title || 'Untitled'}`);
  lines.push(`- 測驗類型與等級：${listening.examType || listening.track || ''} · ${listening.level || ''}`);
  lines.push('');

  for (const s of (listening.sets || [])) {
    const spList = Array.isArray(s.speakers) ? s.speakers : Object.values(s.speakers || {});
    const spMap = {};
    spList.forEach(sp => { if (sp?.id) spMap[sp.id] = sp; });
    const spText = spList.map(sp => `${sp.id || ''}=${formatSpeakerLabel(sp)}`).join(' ｜ ');

    lines.push(`#### ${s.contextLabel || `Set ${s.setIndex || ''}`}`);
    if (s.scene_note) lines.push(`- 情境：${s.scene_note}`);
    if (s.setGistZh) lines.push(`- 主旨：${s.setGistZh}`);
    if (spText) lines.push(`- 說話者與口音：${spText}`);
    lines.push('');

    if (s.segments?.length) {
      lines.push('##### 逐字稿（原音由學員在 APP 播放）');
      s.segments.forEach(seg => {
        const spName = spMap[seg.speaker]?.name || seg.speaker;
        lines.push(`- **[s${(seg.segIndex ?? 0) + 1}] ${spName}**：${seg.text}`);
      });
      lines.push('');
    }

    if (s.keySentences?.length) {
      lines.push('##### 核心聽力句與語音考點');
      s.keySentences.forEach((ks, ki) => {
        lines.push(`${ki + 1}. **${ks.sentence || ks.text || ''}**`);
        if (ks.zh) lines.push(`   - 翻譯：${ks.zh}`);
        if (ks.structure) lines.push(`   - 句構：${ks.structure}`);
        if (ks.keyPoints?.length) lines.push(`   - 重點：${ks.keyPoints.join('；')}`);
      });
      lines.push('');
    }

    if (s.questions?.length) {
      lines.push('##### 題目與解析');
      s.questions.forEach((q, qi) => {
        lines.push(`${qi + 1}. **${q.prompt || q.question}**`);
        (q.options || []).forEach((opt, oi) => {
          const mark = oi === q.answerIndex ? ' ✓' : '';
          lines.push(`   - ${optionLetter(oi)}. ${opt}${mark}`);
        });
        if (q.explanationZh) lines.push(`   - 解析：${q.explanationZh}`);
        if (q.evidenceBreakdown?.keyPoints?.length) {
          lines.push(`   - 考點：${q.evidenceBreakdown.keyPoints.join('；')}`);
        }
      });
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function buildTutorPackForFile(packFilePath) {
  const pack = readJson(packFilePath);
  const baseName = path.basename(packFilePath, '.json');
  const rh = pack.recentHistory || {};
  const idbBlobs = pack._idbBlobs || {};

  const readings = (rh.reading || []).map(item => resolveBlob(item, idbBlobs)).filter(Boolean);
  const listenings = (rh.listening || []).map(item => resolveBlob(item, idbBlobs)).filter(Boolean);
  const dramas = (rh.drama || []).map(item => resolveBlob(item, idbBlobs)).filter(Boolean);
  const words = Array.isArray(pack.words) ? pack.words : [];

  const isWeekend = baseName.endsWith('-weekend') ||
    (rh.reading || []).some(r => r._examLong) ||
    (rh.listening || []).some(l => l._examLong);

  fs.mkdirSync(TUTOR_DIR, { recursive: true });
  const generatedFiles = [];

  const writeTutorFile = (suffix, content, ext = 'md') => {
    const outName = `${baseName}-${suffix}.${ext}`;
    const outPath = path.join(TUTOR_DIR, outName);
    const finalContent = content.trim() + '\n';
    fs.writeFileSync(outPath, finalContent, 'utf8');
    generatedFiles.push({
      file: outName,
      path: outPath,
      bytes: Buffer.byteLength(finalContent, 'utf8')
    });
  };

  if (isWeekend) {
    const readingWriting = [
      `# 英文讀寫教練講義｜${baseName}（週末長篇精讀與文法總驗收）`,
      `> 本檔專供 **「英文讀寫教練」技能（純文字＋高階模型／開 Thinking）** 使用。請帶學員進行：長難句邏輯拆解、多文件交叉證據題辨析、高階同義替換與寫作改寫。`,
      '',
      ...readings.map((r, i) => renderWeekendReading(r, i))
    ].join('\n');

    const speaking = [
      `# 英文口說教練講義｜${baseName}（週末長篇精聽拆音與口說升級）`,
      `> 本檔專供 **「英文口說教練」技能（Gemini Live＋Fast 輕量模型）** 使用。原音檔由學員在 APP 播放，本檔只保留逐字稿、語音重點與情境主旨，不放 A/B/C/D 選擇題。`,
      '',
      ...listenings.map((l, i) => {
        const lines = [`### 週末精聽拆音小抄 ${i + 1}：${l.title || 'Untitled'}`, ''];
        for (const s of (l.sets || [])) {
          const spList = Array.isArray(s.speakers) ? s.speakers : Object.values(s.speakers || {});
          const spMap = {};
          spList.forEach(sp => { if (sp?.id) spMap[sp.id] = sp; });
          lines.push(`#### ${s.contextLabel || `Set ${s.setIndex || ''}`}`);
          if (s.scene_note) lines.push(`- 情境：${s.scene_note}`);
          if (s.setGistZh) lines.push(`- 主旨：${s.setGistZh}`);
          if (s.segments?.length) {
            s.segments.forEach(seg => {
              const spName = spMap[seg.speaker]?.name || seg.speaker;
              lines.push(`- **${spName}**：${seg.text}`);
            });
          }
          if (s.keySentences?.length) {
            lines.push('- 可練口說／連音句：');
            s.keySentences.forEach(ks => {
              lines.push(`  - ${ks.sentence || ks.text || ''}${ks.zh ? `（${ks.zh}）` : ''}`);
            });
          }
          lines.push('');
        }
        return lines.join('\n');
      })
    ].join('\n');

    writeTutorFile('reading-writing', readingWriting);
    writeTutorFile('speaking', speaking);
  } else {
    const grammarIds = collectGrammarIds(readings, listenings, dramas);
    const grammarFull = renderGrammarSection(grammarIds, { detailed: true, includeQuiz: false });
    const wordsBlock = renderWordsSection(words);
    const quizAppendix = renderQuizBankAppendix(grammarIds, words, readings);
    const speakingBridge = renderSpeakingBridge(readings, listenings);

    const readingWriting = [
      `# 英文讀寫教練講義｜${baseName}（文法、句型、單字、片語與精讀）`,
      `> 本檔專供 **「英文讀寫教練」技能（純文字＋高階模型／開 Thinking）** 與 **NotebookLM 週複習** 使用。`,
      `> 主體前三部分採「純吸收、零作答干擾」設計；完整文法題、單字原句與閱讀題解析統一收在文末 **附錄**，供週末丟進 NotebookLM 混排週考。`,
      '',
      grammarFull,
      wordsBlock,
      '## 第三部分｜精讀文章與深度拆解（方案 B：原文＋逐句切塊＋X-Ray）',
      '',
      ...readings.map((r, i) => renderDailyReading(r, i, { includeQuestions: false })),
      quizAppendix
    ].join('\n');

    const liveWordsBlock = words.length
      ? [
          '## 今日單字搭配詞速查（供半截骨架造句與對戲替換）',
          ...words.map(w => `- **${w.word}**（${w.zhDef || ''}）${w.collocation ? `｜搭配：${w.collocation}` : ''}`),
          ''
        ].join('\n')
      : '';

    const speaking = [
      `# 英文口說教練講義｜${baseName}（微短劇對戲 ＋ 跨模組口說 ＋ 精聽拆音）`,
      `> 本檔專供 **「英文口說教練」技能（Gemini Live＋Fast 輕量模型）** 使用。已移除所有文法代碼與選擇題，請專心進行：微短劇改編對戲、口說表達升級與聽力連音拆音。`,
      '',
      '## 微短劇對戲教材',
      '',
      ...dramas.map((d, i) => renderDailyDramaForLive(d, i)),
      speakingBridge,
      '## 精聽拆音小抄（APP 播原音卡住時使用）',
      '',
      ...listenings.map((l, i) => renderListeningCheatSheetForLive(l, i)),
      liveWordsBlock
    ].join('\n');

    writeTutorFile('reading-writing', readingWriting);
    const htmlData = buildReadingWritingHtmlData(baseName, grammarIds, words, readings);
    writeTutorFile('reading-writing', renderReadingWritingHtml(htmlData), 'html');
    writeTutorFile('speaking', speaking);
  }

  return { baseName, isWeekend, generatedFiles };
}

function getTargetPackFiles(args) {
  const inputIdx = args.indexOf('--input');
  if (inputIdx !== -1 && args[inputIdx + 1]) {
    return [path.resolve(ROOT, args[inputIdx + 1])];
  }
  if (args.includes('--all')) {
    return fs.readdirSync(PACKS_DIR)
      .filter(f => f.endsWith('.json'))
      .sort()
      .map(f => path.join(PACKS_DIR, f));
  }
  const positional = args.find(a => !a.startsWith('-'));
  if (positional) {
    const candidate = positional.endsWith('.json') ? positional : `${positional}.json`;
    const p1 = path.isAbsolute(candidate) ? candidate : path.join(PACKS_DIR, candidate);
    if (fs.existsSync(p1)) return [p1];
    const p2 = path.resolve(ROOT, positional);
    if (fs.existsSync(p2)) return [p2];
    throw new Error(`找不到指定的學習包檔案：${positional}`);
  }
  if (fs.existsSync(MANIFEST_PATH)) {
    const manifest = readJson(MANIFEST_PATH);
    const packs = Array.isArray(manifest.packs) ? manifest.packs : [];
    const latest = packs[packs.length - 1];
    if (latest?.file) {
      const latestPath = path.join(PACKS_DIR, latest.file);
      if (fs.existsSync(latestPath)) return [latestPath];
    }
  }
  const files = fs.readdirSync(PACKS_DIR).filter(f => f.endsWith('.json')).sort();
  if (!files.length) throw new Error('data/packs/ 目錄內沒有任何學習包 JSON 檔');
  return [path.join(PACKS_DIR, files[files.length - 1])];
}

// Execute only when run directly from CLI
const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isCli) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Gemini Live 家教講義轉檔器（build_tutor_pack.mjs）

用法：
  node scripts/build_tutor_pack.mjs                      # 轉換 manifest.json 最新一份學習包
  node scripts/build_tutor_pack.mjs 2026-12-20           # 轉換指定日期學習包
  node scripts/build_tutor_pack.mjs --input data/packs/2026-12-20-weekend.json
  node scripts/build_tutor_pack.mjs --all                # 轉換 data/packs/ 內所有學習包

產出位置：
  data/tutor/<pack>-reading-writing.md   (英文讀寫教練：純文字＋高階模型，含文法/句型/單字/精讀與考題)
  data/tutor/<pack>-speaking.md          (英文口說教練：Gemini Live，含微短劇對戲/口說橋接/精聽拆音小抄)
`);
    process.exit(0);
  }

  const targets = getTargetPackFiles(args);
  for (const filePath of targets) {
    const res = buildTutorPackForFile(filePath);
    console.log(`📚 已產生雙軌教練講義 [${res.baseName}] (${res.isWeekend ? '週末模式' : '平日雙軌'}):`);
    for (const g of res.generatedFiles) {
      const kb = (g.bytes / 1024).toFixed(1);
      console.log(`   - data/tutor/${g.file} (${kb} KB)`);
    }
  }
}
