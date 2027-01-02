#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { normalizeKey } from './generator_lottery.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const LEDGER_PATH = path.join(ROOT, 'scripts', 'cooling_ledger.json');
const MANIFEST_PATH = path.join(ROOT, 'data', 'manifest.json');
const PACKS_DIR = path.join(ROOT, 'data', 'packs');
const SEED_PATH = path.join(ROOT, 'scripts', 'today_seed.json');

const VALID_SYNTAX_IDS = new Set(
  Array.from({ length: 27 }, (_, i) => `G${String(i + 1).padStart(2, '0')}`)
);
const VALID_MICRO_IDS = new Set(['M01', 'M02', 'M03']);
const ALL_VALID_GRAMMAR_IDS = new Set([...VALID_SYNTAX_IDS, ...VALID_MICRO_IDS]);

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function readSeedSafe() {
  try {
    return fs.existsSync(SEED_PATH) ? readJson(SEED_PATH) : null;
  } catch {
    return null;
  }
}

function assert(cond, msg, errors) {
  if (!cond) errors.push(msg);
}

const CRUTCH_OPENER_RE = /^(?:honestly|actually|well|so|look|wait|i\s+mean|to\s+be\s+honest|fair\s+(?:enough|call|play)|spot\s+on|hold\s+on)\b(?:\s*[,?!.—–:-]|$)/i;

function normalizeOpener(raw) {
  return String(raw || '').toLowerCase().replace(/[,?!.—–:-]+$/g, '').replace(/\s+/g, ' ').trim();
}

function loadRecentOpeners(currentDateStr, maxPacks = 5) {
  const recent = new Map();
  if (!fs.existsSync(PACKS_DIR)) return recent;
  const files = fs.readdirSync(PACKS_DIR)
    .filter(f => /^\d{4}-\d{2}-\d{2}(?:-\d+)?\.json$/.test(f))
    .sort()
    .slice(-maxPacks);

  for (const file of files) {
    const packDate = file.replace(/\.json$/, '');
    try {
      const pack = readJson(path.join(PACKS_DIR, file));
      const rh = pack?.recentHistory || {};
      const scanTurns = (items, getTurns, getText) => {
        for (const it of (items || [])) {
          for (const t of (getTurns(it) || [])) {
            const m = String(getText(t) || '').trim().match(CRUTCH_OPENER_RE);
            if (!m) continue;
            const key = normalizeOpener(m[0]);
            if (!key) continue;
            if (!recent.has(key)) recent.set(key, new Set());
            recent.get(key).add(packDate);
          }
        }
      };
      scanTurns(rh.listening, it => it?.data?.segments, s => s?.text);
      scanTurns(rh.drama, it => it?.data?.dialogue, t => t?.en);
    } catch {
      // Ignore unreadable historical pack files
    }
  }
  return recent;
}

function checkDialogueOpeners(label, turns, getText, getId, errors, warnings, skipOpenerCheck, recentOpeners = new Map()) {
  const hits = [];
  (turns || []).forEach((t, idx) => {
    const txt = String(getText(t) || '').trim();
    const m = txt.match(CRUTCH_OPENER_RE);
    if (m) {
      hits.push({ id: getId(t, idx), opener: m[0].trim(), key: normalizeOpener(m[0]) });
    }
  });
  if (hits.length >= 2) {
    const hitList = hits.map(h => `${h.id}("${h.opener}")`).join('、');
    const fixIds = hits.slice(1).map(h => h.id).join('、');
    const aiPrompt = `請只修改 ${label} 的 ${fixIds} 開頭，拿掉開頭語氣詞改為直接從動作／問句／具體細節切入，其餘欄位保持不變並輸出完整 JSON。`;
    if (hits.length >= 3 && !skipOpenerCheck) {
      errors.push(`${label}: 過多回合以制式語氣詞開頭（${hitList}），上限最多 1 輪。\n   📋 可直接貼給 AI 修改的指令：${aiPrompt}`);
    } else {
      warnings.push(`⚠️ ${label}: 有 ${hits.length} 輪以語氣詞開頭（${hitList}），建議精簡為最多 1 輪。\n   📋 若要微調可直接貼給 AI：${aiPrompt}`);
    }
  }
  hits.forEach(h => {
    const prevDates = recentOpeners.get(h.key);
    if (prevDates && prevDates.size > 0) {
      warnings.push(`ℹ️ ${label} ${h.id} 開頭 "${h.opener}" 在近期教材（${Array.from(prevDates).sort().join(', ')}）已出現過，可視語境保留或換種接話動作（不退件）。`);
    }
  });
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWholePhrase(text, phrase) {
  const clean = String(phrase || '').trim();
  if (!clean) return false;
  const pat = new RegExp(`(?:^|[^a-z0-9'])${escapeRegExp(clean)}(?:$|[^a-z0-9'])`, 'i');
  return pat.test(String(text || ''));
}

function checkUiLengthWarn(label, val, warnings, maxLen = 140) {
  const s = String(val || '').trim();
  if (s.length > maxLen) {
    warnings.push(`⚠️ ${label} 超過 ${maxLen} 字（目前 ${s.length} 字），手機卡片可能換行過長`);
  }
}

const VALID_REGISTERS = new Set(['口語', '通用', '正式']);

const LEVEL_WORD_RANGES = {
  'A2+': [120, 180],
  B1: [260, 350],
  B2: [350, 480],
  'B2+': [350, 480],
  C1: [450, 600],
  C1_PRO: [450, 600]
};

function normTextLoose(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ').trim();
}

function countWords(text) {
  return String(text || '').trim().split(/\s+/).filter(Boolean).length;
}

function deriveReadingBlob(raw) {
  const sentences = Array.isArray(raw.sentences) ? raw.sentences : [];
  const pMap = new Map();
  for (const s of sentences) {
    const pid = s.p || 'p1';
    if (!pMap.has(pid)) pMap.set(pid, { p_id: pid, textParts: [], zhParts: [] });
    const entry = pMap.get(pid);
    const enSent = Array.isArray(s.chunks) ? s.chunks.join(' ') : '';
    const zhSent = s.nat_zh || (s.lit_zh ? s.lit_zh.replace(/\s*\/\s*/g, '') : '');
    if (enSent) entry.textParts.push(enSent);
    if (zhSent) entry.zhParts.push(zhSent);
  }
  const paragraphs = Array.from(pMap.values()).map(p => ({
    p_id: p.p_id,
    text: p.textParts.join(' '),
    zh: p.zhParts.join('')
  }));

  const highlights = Array.isArray(raw.highlights) ? raw.highlights : [];
  const vocabGlossary = highlights
    .filter(h => !Array.isArray(h.roles) || h.roles.includes('glossary') || h.roles.includes('blocker'))
    .map(h => ({
      t: h.expr || h.t || '',
      l: h.lemma || h.l || '',
      pos: h.pos || '',
      zh: h.zh || '',
      hl: 1
    }));

  const wordCount = paragraphs
    .map(p => p.text)
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    ...raw,
    paragraphs,
    word_count: wordCount || raw.word_count || 0,
    vocab_glossary: raw.vocab_glossary || vocabGlossary,
    schemaVersion: 2
  };
}

function validateReading(r, idx, errors, warnings, opts = {}) {
  const { legacyPack = false } = opts;
  const strictList = legacyPack ? warnings : errors;
  const label = `Reading[${idx}]`;
  const keys = Object.keys(r);
  assert(keys[0] === '_angle_card', `${label}: first key must be _angle_card`, errors);
  assert(typeof r.title === 'string' && r.title.trim(), `${label}: missing title`, errors);
  assert(Array.isArray(r.sentences) && r.sentences.length > 0, `${label}: empty sentences`, errors);

  r.sentences.forEach((s, si) => {
    assert(Array.isArray(s.chunks) && s.chunks.length > 0, `${label}.sentences[${si}]: empty chunks`, errors);
    (s.chunks || []).forEach((ch, ci) => {
      assert(!/^[.,!?;:]/.test(String(ch || '').trim()), `${label}.sentences[${si}].chunks[${ci}]: punctuation must be at END of chunk`, errors);
    });
    const litParts = String(s.lit_zh || '').split('/');
    assert(litParts.length === s.chunks.length, `${label}.sentences[${si}]: lit_zh '/' count (${litParts.length}) !== chunks.length (${s.chunks.length})`, errors);
    assert(Array.isArray(s.core_idx) && s.core_idx.length > 0 && s.core_idx.length < Math.max(2, s.chunks.length), `${label}.sentences[${si}]: invalid core_idx`, errors);
    (s.g || []).forEach(gid => assert(ALL_VALID_GRAMMAR_IDS.has(gid), `${label}.sentences[${si}]: invalid grammar id ${gid}`, errors));
  });

  // R10: derived word count check
  const derived = deriveReadingBlob(r);
  const fullPassageText = (derived.paragraphs || []).map(p => p.text).join(' ');
  const normPassageText = normTextLoose(fullPassageText);
  const lvl = String(r.level || 'B1').trim();
  const range = LEVEL_WORD_RANGES[lvl] || LEVEL_WORD_RANGES.B2;
  if (derived.word_count < range[0] || derived.word_count > range[1]) {
    strictList.push(`${label}: R10 word_count ${derived.word_count} out of ${lvl} range [${range[0]}, ${range[1]}]`);
  }

  (r.questions || []).forEach((q, qi) => {
    assert(typeof q.answerIndex === 'number' && q.answerIndex >= 0 && q.answerIndex < (q.options || []).length, `${label}.questions[${qi}]: invalid answerIndex`, errors);
    assert(typeof q.evidence_sentence_idx === 'number' && q.evidence_sentence_idx >= 0 && q.evidence_sentence_idx < r.sentences.length, `${label}.questions[${qi}]: invalid evidence_sentence_idx`, errors);
    if (!legacyPack && typeof q.evidence_quote === 'string' && q.evidence_quote.trim()) {
      const normQuote = normTextLoose(q.evidence_quote);
      if (normQuote && !normPassageText.includes(normQuote)) {
        strictList.push(`${label}.questions[${qi}]: evidence_quote "${q.evidence_quote}" not found verbatim in passage`);
      }
    }
    checkUiLengthWarn(`${label}.questions[${qi}].logic_explanation_zh`, q.logic_explanation_zh, warnings, 140);
  });

  // R1: xray_sentences 3-step evolution
  (r.xray_sentences || []).forEach((x, xi) => {
    assert(typeof x.sentence_idx === 'number' && x.sentence_idx >= 0 && x.sentence_idx < r.sentences.length, `${label}.xray_sentences[${xi}]: invalid sentence_idx`, errors);
    checkUiLengthWarn(`${label}.xray_sentences[${xi}].why_used_zh`, x.why_used_zh, warnings, 140);
    checkUiLengthWarn(`${label}.xray_sentences[${xi}].anti_literal_tip_zh`, x.anti_literal_tip_zh, warnings, 140);

    const evo = x.sentence_evolution || {};
    const origSent = r.sentences[x.sentence_idx]?.chunks?.join(' ') || '';
    const basicNorm = normTextLoose(evo.basic_version);
    const midNorm = normTextLoose(evo.mid_version);
    const origNorm = normTextLoose(origSent);
    if (!evo.mid_version || typeof evo.mid_version !== 'string' || !evo.mid_version.trim()) {
      strictList.push(`${label}.xray_sentences[${xi}]: R1 sentence_evolution.mid_version is required`);
    } else {
      if (midNorm === basicNorm) {
        strictList.push(`${label}.xray_sentences[${xi}]: R1 mid_version must differ from basic_version`);
      } else if (!legacyPack && basicNorm) {
        const basicToks = basicNorm.split(' ').filter(Boolean);
        const midToks = midNorm.split(' ').filter(Boolean);
        if (basicToks.length >= 4 && basicToks.length === midToks.length) {
          const diffCount = basicToks.filter((t, ti) => t !== midToks[ti]).length;
          if (diffCount <= 1) {
            strictList.push(`${label}.xray_sentences[${xi}]: R1 mid_version appears to be a 1-word synonym swap; perform a real clause/structure upgrade`);
          }
        }
      }
      if (origNorm && midNorm === origNorm) {
        strictList.push(`${label}.xray_sentences[${xi}]: R1 mid_version must differ from original sentence`);
      }
    }
    if (!Array.isArray(evo.upgrade_steps_zh) || evo.upgrade_steps_zh.length !== 2) {
      strictList.push(`${label}.xray_sentences[${xi}]: R1 upgrade_steps_zh must have exactly 2 items`);
    } else {
      evo.upgrade_steps_zh.forEach((st, sti) => checkUiLengthWarn(`${label}.xray_sentences[${xi}].upgrade_steps_zh[${sti}]`, st, warnings, 90));
    }
    if (evo.word_order_restore_zh !== undefined && evo.word_order_restore_zh !== null) {
      if (typeof evo.word_order_restore_zh !== 'string') {
        strictList.push(`${label}.xray_sentences[${xi}]: R1 word_order_restore_zh must be string or null`);
      } else {
        checkUiLengthWarn(`${label}.xray_sentences[${xi}].word_order_restore_zh`, evo.word_order_restore_zh, warnings, 120);
      }
    }
  });

  assert(Array.isArray(r.highlights) && r.highlights.length > 0, `${label}: highlights must be non-empty array`, errors);
  (r.highlights || []).forEach((h, hi) => checkUiLengthWarn(`${label}.highlights[${hi}].why_used_zh`, h.why_used_zh, warnings, 140));
  if (Array.isArray(r.highlights) && r.highlights.length >= 4) {
    const gIds = r.highlights.map(h => h?.grammar_node_id || null);
    if (gIds[0] && gIds.every(g => g === gIds[0])) {
      warnings.push(`⚠️ ${label}.highlights: 全部 ${gIds.length} 個重點片語都標記同一個 grammar_node_id (${gIds[0]})，請確認是否整批誤貼（無關詞彙應填 null）`);
    }
  }

  // R5: read_to_speak_starter & read_to_speak_models
  if (typeof r.read_to_speak_starter === 'string' && r.read_to_speak_starter.trim()) {
    if (/\.{3}|…/.test(r.read_to_speak_starter)) {
      strictList.push(`${label}: R5 read_to_speak_starter must not contain '...'`);
    }
    if (!/\[[^\]]+\]/.test(r.read_to_speak_starter)) {
      strictList.push(`${label}: R5 read_to_speak_starter must contain at least one [Chinese slot]`);
    }
  } else if (!legacyPack) {
    strictList.push(`${label}: R5 read_to_speak_starter is required`);
  }

  if (r.read_to_speak_models) {
    const models = r.read_to_speak_models;
    const casualEn = String(models.casual?.en || '').trim();
    if (casualEn) {
      const casualSents = casualEn.split(/(?<=[.!?])\s+/).filter(Boolean);
      if (casualSents.length !== 2) {
        warnings.push(`⚠️ ${label}: R5 read_to_speak_models.casual.en 建議為 2 句（目前 ${casualSents.length} 句）`);
      }
      casualSents.forEach((cs, csi) => {
        const wc = countWords(cs);
        if (wc > 14) warnings.push(`⚠️ ${label}: R5 casual.en 第 ${csi + 1} 句超過 14 字（目前 ${wc} 字）`);
      });
    } else if (!legacyPack) {
      strictList.push(`${label}: R5 read_to_speak_models.casual.en is required`);
    }
    const examEn = String(models.exam?.en || '').trim();
    if (!legacyPack && !examEn) {
      strictList.push(`${label}: R5 read_to_speak_models.exam.en is required`);
    } else if (examEn) {
      const examWc = countWords(examEn);
      if (examWc < 28 || examWc > 50) {
        warnings.push(`⚠️ ${label}: R5 read_to_speak_models.exam.en 字數建議為 28–50 詞（目前 ${examWc} 詞）`);
      }
      if (!Array.isArray(models.exam?.moves) || models.exam.moves.length < 2) {
        warnings.push(`⚠️ ${label}: R5 read_to_speak_models.exam.moves 建議至少標註 2 個論述步驟`);
      }
    }
    const examCols = Array.isArray(models.exam?.used_collocations) ? models.exam.used_collocations : [];
    if (!legacyPack && (examCols.length < 1 || examCols.length > 2)) {
      strictList.push(`${label}: R5 read_to_speak_models.exam.used_collocations must have 1-2 items`);
    }
    const hlPool = (r.highlights || []).flatMap(h => [h.collocation, h.expr, h.lemma].filter(Boolean).map(normTextLoose));
    const normExamEn = normTextLoose(examEn);
    examCols.forEach(col => {
      const nc = normTextLoose(col);
      const matched = hlPool.some(hp => hp && nc && (hp.includes(nc) || nc.includes(hp)));
      if (!matched) {
        strictList.push(`${label}: R5 exam.used_collocations "${col}" does not match any highlight collocation/expr/lemma`);
      }
      if (!legacyPack && examEn && nc && !hasInflectedPhrase(examEn, col) && !normExamEn.includes(nc)) {
        strictList.push(`${label}: R5 exam.used_collocations "${col}" must actually appear in read_to_speak_models.exam.en`);
      }
    });
  } else if (!legacyPack) {
    strictList.push(`${label}: R5 read_to_speak_models is required`);
  }

  assert(!('meta_tags' in r), `${label}: meta_tags must be omitted`, errors);
}

function validateWords(rawWords, errors, warnings, opts = {}) {
  const { legacyPack = false } = opts;
  if (!Array.isArray(rawWords) || rawWords.length === 0) return;
  const strictList = legacyPack ? warnings : errors;
  let confusableWordCount = 0;

  (rawWords || []).forEach((w, wi) => {
    const label = `Words[${wi}](${w?.word || ''})`;
    if (!VALID_REGISTERS.has(w?.register)) {
      strictList.push(`${label}: R7 register must be one of 口語|通用|正式 (got "${w?.register}")`);
    }
    const synList = Array.isArray(w?.synonyms)
      ? w.synonyms.filter(Boolean)
      : String(w?.synonyms || '').split(/[,、;]/).map(s => s.trim()).filter(Boolean);
    if (synList.length > 2) {
      warnings.push(`⚠️ ${label}: R7 synonyms 超過 2 個（目前 ${synList.length} 個），請僅保留可直接替換進例句的 0–2 個`);
    }
    if (w?.confusables !== undefined && w?.confusables !== null) {
      if (!Array.isArray(w.confusables)) {
        strictList.push(`${label}: R7 confusables must be an array`);
      } else {
        let validGroup = w.confusables.length > 0;
        w.confusables.forEach((c, ci) => {
          ['word', 'diff_zh'].forEach(field => {
            if (typeof c?.[field] !== 'string' || !c[field].trim()) {
              if (field === 'diff_zh') warnings.push(`⚠️ ${label}.confusables[${ci}]: 缺少 diff_zh 辨析說明`);
              strictList.push(`${label}.confusables[${ci}]: R7 missing ${field}`);
              validGroup = false;
            }
          });
          const hasWrong = typeof c?.wrong_en === 'string' && c.wrong_en.trim().length > 0;
          const hasRight = typeof c?.right_en === 'string' && c.right_en.trim().length > 0;
          if (hasWrong !== hasRight) {
            warnings.push(`⚠️ ${label}.confusables[${ci}]: wrong_en 與 right_en 應同時填寫（硬錯誤）或同時留空（語感微差）`);
          } else if (hasWrong && hasRight && c.wrong_en.trim().toLowerCase() === c.right_en.trim().toLowerCase()) {
            warnings.push(`⚠️ ${label}.confusables[${ci}]: wrong_en 與 right_en 完全相同，請修正或留空`);
          }
          if (c?.diff_zh) {
            checkUiLengthWarn(`${label}.confusables[${ci}].diff_zh`, c.diff_zh, warnings, 65);
          }
        });
        if (validGroup) confusableWordCount++;
      }
    }
  });

  if (!legacyPack && (rawWords || []).length >= 6 && confusableWordCount < 4) {
    warnings.push(`⚠️ R7 全包附有 confusables 的單字數為 ${confusableWordCount} 個（建議至少 4 個）`);
  }
  if (!legacyPack && (rawWords || []).length >= 8) {
    const counts = { B1: 0, B2: 0, C1: 0, other: 0 };
    rawWords.forEach(w => {
      const lv = String(w?.level || '').toUpperCase().replace('+', '');
      if (lv === 'B1') counts.B1++;
      else if (lv === 'B2') counts.B2++;
      else if (lv === 'C1') counts.C1++;
      else counts.other++;
    });
    const total = rawWords.length;
    const b1Pct = (counts.B1 / total) * 100;
    const b2Pct = (counts.B2 / total) * 100;
    const c1Pct = (counts.C1 / total) * 100;
    const ratioLabel = `B1=${b1Pct.toFixed(1)}% (${counts.B1}), B2=${b2Pct.toFixed(1)}% (${counts.B2}), C1=${c1Pct.toFixed(1)}% (${counts.C1})`;
    if (b1Pct < 50 || b2Pct > 35) {
      errors.push(`Words CEFR distribution severely skewed (target ~70/20/10; hard bounds B1>=50%, B2<=35%): ${ratioLabel}`);
    } else if (b1Pct < 60 || b1Pct > 80 || b2Pct < 10 || b2Pct > 30 || c1Pct > 20) {
      warnings.push(`⚠️ Words CEFR 比例略偏離 70/20/10 目標：${ratioLabel}`);
    }
  }
}

function validateRecallDrills(r, idx, errors, warnings) {
  const label = `Reading[${idx}].recall_drills`;
  const drills = r?.recall_drills;
  if (!Array.isArray(drills)) {
    errors.push(`${label}: R2 recall_drills must be an array of 3 items`);
    return;
  }
  if (drills.length !== 3) {
    errors.push(`${label}: R2 must have exactly 3 items (got ${drills.length})`);
  }
  const xrayIdxSet = new Set((r.xray_sentences || []).map(x => x?.sentence_idx));
  let overlapCount = 0;
  drills.forEach((d, di) => {
    const dl = `${label}[${di}]`;
    const sIdx = d?.sentence_idx;
    if (typeof sIdx !== 'number' || sIdx < 0 || sIdx >= (r.sentences || []).length) {
      errors.push(`${dl}: invalid sentence_idx ${sIdx}`);
      return;
    }
    if (xrayIdxSet.has(sIdx)) overlapCount++;
    if (typeof d.prompt_zh !== 'string' || !d.prompt_zh.trim()) {
      errors.push(`${dl}: R2 prompt_zh is required`);
    } else if (d.prompt_zh.includes('/')) {
      errors.push(`${dl}: R2 prompt_zh must be natural full Mandarin without "/" slashes`);
    }
    const expectedEn = (r.sentences[sIdx]?.chunks || []).join(' ');
    if (normTextLoose(d.answer_en) !== normTextLoose(expectedEn)) {
      errors.push(`${dl}: R2 answer_en must match sentences[${sIdx}].chunks.join(' ')`);
    }
    if (di < 2) {
      if (typeof d.scaffold_en !== 'string' || !d.scaffold_en.trim() || !d.scaffold_en.includes('___')) {
        errors.push(`${dl}: R2 Q1/Q2 must provide scaffold_en containing "___" blanks`);
      }
    } else if (d.scaffold_en !== null && d.scaffold_en !== undefined) {
      warnings.push(`⚠️ ${dl}: R2 Q3 建議將 scaffold_en 設為 null（全盲回想）`);
    }
    if (!Array.isArray(d.key_chunks) || d.key_chunks.length < 2 || d.key_chunks.length > 4) {
      errors.push(`${dl}: R2 key_chunks must be an array of 2-4 phrases (got ${Array.isArray(d.key_chunks) ? d.key_chunks.length : 0})`);
    } else {
      const ansLow = String(d.answer_en || '').toLowerCase();
      d.key_chunks.forEach(kc => {
        if (!kc || !ansLow.includes(String(kc).trim().toLowerCase())) {
          errors.push(`${dl}: R2 key_chunk "${kc}" must appear verbatim in answer_en`);
        }
      });
    }
  });
  if (drills.length >= 2 && overlapCount < 2) {
    errors.push(`${label}: R2 at least 2 recall_drills must overlap with xray_sentences (got ${overlapCount})`);
  }
}

function validateGrammarDrills(grammarDrills, packParts, errors, warnings) {
  const union = new Set();
  for (const mod of ['readings', 'listenings', 'dramas']) {
    (packParts?.[mod] || []).forEach(it => {
      (it?.grammar_ids || []).forEach(gid => { if (ALL_VALID_GRAMMAR_IDS.has(gid)) union.add(gid); });
    });
  }
  if (!Array.isArray(grammarDrills) || grammarDrills.length === 0) {
    if (union.size > 0) errors.push(`R3 grammar_drills is required to cover union [${Array.from(union).join(', ')}]`);
    return;
  }
  const covered = new Set();
  grammarDrills.forEach((gd, gi) => {
    const gl = `grammar_drills[${gi}](${gd?.grammar_id || ''})`;
    if (!ALL_VALID_GRAMMAR_IDS.has(gd?.grammar_id)) {
      errors.push(`${gl}: invalid grammar_id`);
    } else {
      covered.add(gd.grammar_id);
    }
    if (!gd?.logic_zh || String(gd.logic_zh).trim().length > 140) {
      errors.push(`${gl}: R3 logic_zh required and must be <= 140 chars`);
    }
    if (!gd?.mnemonic_zh || String(gd.mnemonic_zh).trim().length > 25) {
      errors.push(`${gl}: R3 mnemonic_zh required and must be <= 25 chars`);
    }
    if (!Array.isArray(gd?.linked_refs) || gd.linked_refs.length < 1) {
      errors.push(`${gl}: R3 linked_refs must have at least 1 reference`);
    }
    const items = Array.isArray(gd?.items) ? gd.items : [];
    if (items.length < 2 || items.length > 3) {
      errors.push(`${gl}: R3 items must have 2-3 questions (got ${items.length})`);
    }
    items.forEach((it, ii) => {
      const il = `${gl}.items[${ii}]`;
      if (it?.why_zh) checkUiLengthWarn(`${il}.why_zh`, it.why_zh, warnings, 120);
      if (it?.type === 'fix') {
        if (!it.wrong_en || !it.correct_en || it.wrong_en.trim() === it.correct_en.trim()) {
          errors.push(`${il}: R3 fix requires wrong_en !== correct_en`);
        }
        if (!it.error_span || !String(it.wrong_en || '').includes(String(it.error_span))) {
          errors.push(`${il}: R3 fix error_span must appear verbatim in wrong_en`);
        }
      } else if (it?.type === 'choose') {
        if (!String(it.stem_en || '').includes('___')) {
          errors.push(`${il}: R3 choose stem_en must contain ___`);
        }
        if (!Array.isArray(it.options) || it.options.length !== 4) {
          errors.push(`${il}: R3 choose must have 4 options`);
        }
        if (typeof it.answerIndex !== 'number' || it.answerIndex < 0 || it.answerIndex >= (it.options || []).length) {
          errors.push(`${il}: R3 choose invalid answerIndex`);
        }
      } else if (it?.type === 'rewrite') {
        if (!it.source_en || !it.target_pattern || !it.answer_en) {
          errors.push(`${il}: R3 rewrite requires source_en, target_pattern, answer_en`);
        }
      } else {
        errors.push(`${il}: R3 unknown drill type "${it?.type}"`);
      }
    });
  });

  for (const gid of union) {
    if (!covered.has(gid)) {
      errors.push(`R3 grammar_drills missing union grammar_id ${gid}`);
    }
  }
}

function validateListening(l, idx, errors, warnings, opts = {}) {
  const { legacyPack = false } = opts;
  const strictList = legacyPack ? warnings : errors;
  const label = `Listening[${idx}]`;
  const keys = Object.keys(l);
  assert(keys[0] === '_scene_card', `${label}: first key must be _scene_card`, errors);
  assert(typeof l.title === 'string' && l.title.trim(), `${label}: missing title`, errors);
  assert(Array.isArray(l.segments) && l.segments.length > 0, `${label}: empty segments`, errors);

  if (!l.speakers || typeof l.speakers !== 'object' || Array.isArray(l.speakers)) {
    strictList.push(`${label}.speakers: must be an object keyed by A/B (NOT an array)`);
  } else {
    ['A', 'B'].forEach(sk => {
      const sp = l.speakers[sk];
      if (!sp || typeof sp !== 'object' || !String(sp.name || '').trim() || !String(sp.accent || '').trim()) {
        strictList.push(`${label}.speakers.${sk}: requires non-empty name and accent`);
      }
    });
  }

  const segTextById = new Map();
  l.segments.forEach((seg, si) => {
    segTextById.set(seg.seg_id, String(seg.text || ''));
    assert(Array.isArray(seg.cloze_words) && seg.cloze_words.length >= 1, `${label}.segments[${si}]: cloze_words required`, errors);
    (seg.cloze_words || []).forEach(cw => {
      assert(typeof cw === 'string' && cw.trim().length > 0, `${label}.segments[${si}]: cloze_word cannot be empty`, errors);
      assert(hasWholePhrase(seg.text, cw), `${label}.segments[${si}]: cloze_word "${cw}" not found verbatim (whole word/phrase) in text`, errors);
    });
    assert(!('cloze_template' in seg), `${label}.segments[${si}]: cloze_template must be omitted`, errors);
    checkUiLengthWarn(`${label}.segments[${si}].pronunciation_breakdown`, seg.pronunciation_breakdown, warnings, 50);
    if (seg.part5_quiz) {
      assert(typeof seg.part5_quiz.answerIndex === 'number' && seg.part5_quiz.answerIndex >= 0 && seg.part5_quiz.answerIndex < (seg.part5_quiz.options || []).length, `${label}.segments[${si}].part5_quiz: invalid answerIndex`, errors);
    }
  });

  (l.toeic_questions || []).forEach((q, qi) => {
    assert(typeof q.answerIndex === 'number' && q.answerIndex >= 0 && q.answerIndex < (q.options || []).length, `${label}.toeic_questions[${qi}]: invalid answerIndex`, errors);
    if (q.answer_seg_id) assert(segTextById.has(q.answer_seg_id), `${label}.toeic_questions[${qi}]: unknown answer_seg_id ${q.answer_seg_id}`, errors);
  });
  (l.xray_highlights || []).forEach((xh, xi) => {
    assert(typeof xh.exact_quote === 'string' && xh.exact_quote.trim().length > 0, `${label}.xray_highlights[${xi}]: exact_quote cannot be empty`, errors);
    const segText = segTextById.get(xh.seg_id) || '';
    assert(segText.toLowerCase().includes(String(xh.exact_quote || '').trim().toLowerCase()), `${label}.xray_highlights[${xi}]: exact_quote not in ${xh.seg_id}`, errors);
    if (typeof xh.note_zh !== 'string' || !xh.note_zh.trim()) {
      const hint = xh.tip_zh ? ' (found tip_zh instead — use note_zh!)' : '';
      strictList.push(`${label}.xray_highlights[${xi}]: note_zh required${hint}`);
    } else {
      checkUiLengthWarn(`${label}.xray_highlights[${xi}].note_zh`, xh.note_zh, warnings, 140);
    }
  });
  if (l.track !== 'TOEIC') {
    const notes = l.ielts_notes;
    assert(notes && typeof notes === 'object', `${label}.ielts_notes: required for track ${l.track}`, errors);
    if (notes && typeof notes === 'object') {
      assert(typeof notes.topic_heading === 'string' && notes.topic_heading.trim().length > 0, `${label}.ielts_notes: topic_heading required`, errors);
      assert(Array.isArray(notes.bullets) && notes.bullets.length > 0, `${label}.ielts_notes: non-empty bullets array required`, errors);
      (notes.bullets || []).forEach((b, bi) => {
        assert(b && typeof b === 'object', `${label}.ielts_notes.bullets[${bi}]: must be an object with b_id/prefix/blank_answer/suffix`, errors);
        if (b && typeof b === 'object') {
          assert(typeof b.b_id === 'string' && b.b_id.trim().length > 0, `${label}.ielts_notes.bullets[${bi}]: b_id required`, errors);
          assert(typeof b.prefix === 'string', `${label}.ielts_notes.bullets[${bi}]: prefix must be a string`, errors);
          assert(typeof b.suffix === 'string', `${label}.ielts_notes.bullets[${bi}]: suffix must be a string`, errors);
          assert(typeof b.blank_answer === 'string' && b.blank_answer.trim().length > 0, `${label}.ielts_notes.bullets[${bi}]: blank_answer required`, errors);
        }
      });
    }
  }
  (l.connected_speech || []).forEach((cs, ci) => {
    assert(cs && typeof cs === 'object', `${label}.connected_speech[${ci}]: must be an object`, errors);
    if (cs && typeof cs === 'object') {
      assert(typeof cs.phrase === 'string' && cs.phrase.trim().length > 0, `${label}.connected_speech[${ci}]: phrase required`, errors);
      if (typeof cs.sound_hint !== 'string' || !cs.sound_hint.trim()) {
        strictList.push(`${label}.connected_speech[${ci}]: sound_hint required`);
      }
      assert(typeof cs.tip_zh === 'string' && cs.tip_zh.trim().length > 0, `${label}.connected_speech[${ci}]: tip_zh required (not tip)`, errors);
    }
  });
  if (!legacyPack) {
    if (!Array.isArray(l.real_life_uses) || l.real_life_uses.length === 0) {
      warnings.push(`⚠️ ${label}.real_life_uses: 建議提供 2–3 組實用延伸微對話`);
    } else {
      l.real_life_uses.forEach((ru, rui) => {
        if (!ru || typeof ru !== 'object' || !String(ru.phrase || '').trim() || !String(ru.reply_en || '').trim()) {
          strictList.push(`${label}.real_life_uses[${rui}]: requires phrase and reply_en`);
        }
      });
    }
    if (!Array.isArray(l.turning_points) || l.turning_points.length === 0) {
      warnings.push(`⚠️ ${label}.turning_points: 建議標註聽力轉折／改口訊號`);
    } else {
      l.turning_points.forEach((tp, tpi) => {
        if (!tp || typeof tp !== 'object' || !String(tp.signal || '').trim() || !String(tp.explanation_zh || '').trim()) {
          strictList.push(`${label}.turning_points[${tpi}]: requires signal and explanation_zh`);
        }
      });
    }
  }
  assert(!('meta_tags' in l), `${label}: meta_tags must be omitted`, errors);
}

function validateDrama(d, idx, errors, warnings, opts = {}) {
  const { legacyPack = false } = opts;
  const strictList = legacyPack ? warnings : errors;
  const label = `Drama[${idx}]`;
  const keys = Object.keys(d);
  assert(keys[0] === '_scene_card', `${label}: first key must be _scene_card`, errors);
  assert(Array.isArray(d.dialogue) && d.dialogue.length > 0, `${label}: empty dialogue`, errors);

  const allEn = d.dialogue.map(t => String(t.en || '')).join(' ');
  d.dialogue.forEach((turn, ti) => {
    assert(!('used_target_words' in turn) && !('used_target_idioms' in turn), `${label}.dialogue[${ti}]: used_target_* must be omitted`, errors);
    if (turn.speaker === 'A') {
      assert((turn.acting_cue_zh || '') === '', `${label}.dialogue[${ti}]: Role A acting_cue_zh must be empty string`, errors);
    } else if (turn.speaker === 'B') {
      assert(typeof turn.acting_cue_zh === 'string' && turn.acting_cue_zh.trim().length > 0, `${label}.dialogue[${ti}]: Role B acting_cue_zh required`, errors);
      assert(typeof turn.l2_anti_literal_hint === 'string' && turn.l2_anti_literal_hint.trim().length > 0, `${label}.dialogue[${ti}]: Role B l2_anti_literal_hint required`, errors);
      checkUiLengthWarn(`${label}.dialogue[${ti}].acting_cue_zh`, turn.acting_cue_zh, warnings, 40);
      checkUiLengthWarn(`${label}.dialogue[${ti}].l2_anti_literal_hint`, turn.l2_anti_literal_hint, warnings, 140);
    }
  });
  const corePhrase = typeof d.core_idiom === 'string' ? d.core_idiom : d.core_idiom?.phrase;
  if (!corePhrase || !String(corePhrase).trim()) {
    strictList.push(`${label}.core_idiom: phrase required`);
  } else if (!allEn.toLowerCase().includes(String(corePhrase).trim().toLowerCase()) && !hasInflectedPhrase(allEn, corePhrase)) {
    strictList.push(`${label}.core_idiom: phrase "${corePhrase}" must appear in dialogue[].en`);
  }
  (d.bonus_idioms || []).forEach((bi, biIdx) => {
    assert(typeof bi.phrase === 'string' && bi.phrase.trim().length > 0 && allEn.includes(bi.phrase), `${label}.bonus_idioms[${biIdx}]: phrase "${bi.phrase}" must appear verbatim in dialogue[].en`, errors);
  });
  assert(d.bonus_improv_line && d.bonus_improv_line.en, `${label}: bonus_improv_line required`, errors);
  assert(!('meta_tags' in d), `${label}: meta_tags must be omitted`, errors);
}

const IRREGULAR_VERBS = {
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
  go: ['goes', 'went', 'gone', 'going'],
  do: ['does', 'did', 'done', 'doing'],
  have: ['has', 'had', 'having'],
  make: ['makes', 'made', 'making'],
  take: ['takes', 'took', 'taken', 'taking'],
  give: ['gives', 'gave', 'given', 'giving'],
  get: ['gets', 'got', 'gotten', 'getting'],
  put: ['puts', 'putting'],
  set: ['sets', 'setting'],
  run: ['runs', 'ran', 'running'],
  cut: ['cuts', 'cutting'],
  keep: ['keeps', 'kept', 'keeping'],
  hold: ['holds', 'held', 'holding'],
  bring: ['brings', 'brought', 'bringing'],
  build: ['builds', 'built', 'building'],
  buy: ['buys', 'bought', 'buying'],
  catch: ['catches', 'caught', 'catching'],
  choose: ['chooses', 'chose', 'chosen', 'choosing'],
  come: ['comes', 'came', 'coming'],
  draw: ['draws', 'drew', 'drawn', 'drawing'],
  drive: ['drives', 'drove', 'driven', 'driving'],
  fall: ['falls', 'fell', 'fallen', 'falling'],
  feel: ['feels', 'felt', 'feeling'],
  find: ['finds', 'found', 'finding'],
  grow: ['grows', 'grew', 'grown', 'growing'],
  hear: ['hears', 'heard', 'hearing'],
  know: ['knows', 'knew', 'known', 'knowing'],
  lead: ['leads', 'led', 'leading'],
  leave: ['leaves', 'left', 'leaving'],
  lose: ['loses', 'lost', 'losing'],
  meet: ['meets', 'met', 'meeting'],
  pay: ['pays', 'paid', 'paying'],
  rise: ['rises', 'rose', 'risen', 'rising'],
  say: ['says', 'said', 'saying'],
  see: ['sees', 'saw', 'seen', 'seeing'],
  sell: ['sells', 'sold', 'selling'],
  send: ['sends', 'sent', 'sending'],
  show: ['shows', 'showed', 'shown', 'showing'],
  speak: ['speaks', 'spoke', 'spoken', 'speaking'],
  spend: ['spends', 'spent', 'spending'],
  stand: ['stands', 'stood', 'standing'],
  strike: ['strikes', 'struck', 'striking'],
  teach: ['teaches', 'taught', 'teaching'],
  tell: ['tells', 'told', 'telling'],
  think: ['thinks', 'thought', 'thinking'],
  throw: ['throws', 'threw', 'thrown', 'throwing'],
  understand: ['understands', 'understood', 'understanding'],
  wear: ['wears', 'wore', 'worn', 'wearing'],
  win: ['wins', 'won', 'winning'],
  write: ['writes', 'wrote', 'written', 'writing']
};

function expandWordInflections(word) {
  const low = String(word || '').toLowerCase();
  const forms = new Set([
    low, `${low}s`, `${low}es`, `${low}ed`, `${low}d`, `${low}ing`,
    low.endsWith('e') ? `${low.slice(0, -1)}ing` : '',
    low.endsWith('y') ? `${low.slice(0, -1)}ies` : '',
    low.endsWith('y') ? `${low.slice(0, -1)}ied` : ''
  ].filter(Boolean));
  if (IRREGULAR_VERBS[low]) {
    IRREGULAR_VERBS[low].forEach(f => forms.add(f));
  }
  return Array.from(forms);
}

function hasInflectedPhrase(text, phrase) {
  const clean = String(phrase || '').trim();
  if (!clean) return false;
  if (hasWholePhrase(text, clean)) return true;
  const parts = clean.split(/\s+/);
  // Inflect last word (e.g. noun/verb at end)
  const last = parts[parts.length - 1];
  const prefix = parts.slice(0, -1).join(' ');
  for (const f of expandWordInflections(last)) {
    const cand = prefix ? `${prefix} ${f}` : f;
    if (hasWholePhrase(text, cand)) return true;
  }
  // Inflect first word for multi-word phrasal verbs (e.g. "push back on" -> "pushed back on")
  if (parts.length >= 2) {
    const first = parts[0];
    const suffix = parts.slice(1).join(' ');
    for (const f of expandWordInflections(first)) {
      if (hasWholePhrase(text, `${f} ${suffix}`)) return true;
    }
  }
  return false;
}

function validateReviewHitsAndErrors(raw, seed, errors, warnings) {
  const reviewSet = new Set((seed?.reviewWords || []).map(normalizeKey).filter(Boolean));
  // R6: reviewWords must NEVER appear in today's new words
  if (reviewSet.size > 0) {
    (raw.words || []).forEach((w, wi) => {
      const k = normalizeKey(w?.normKey || w?.word || '');
      if (k && reviewSet.has(k)) {
        errors.push(`Words[${wi}](${w.word}): R6 reviewWord cannot be duplicated as today's new word`);
      }
    });
  }

  // R6: check review_hits appear in module text (allowing basic inflections)
  const checkHits = (label, text, hits) => {
    (hits || []).forEach(h => {
      if (!hasInflectedPhrase(text, h)) {
        errors.push(`${label}: R6 review_hit "${h}" not found (even inflected) in module text`);
      }
    });
  };
  (raw.readings || []).forEach((r, i) => {
    const txt = (r.sentences || []).map(s => (s.chunks || []).join(' ')).join(' ');
    checkHits(`Reading[${i}]`, txt, r.review_hits);
  });
  (raw.listenings || []).forEach((l, i) => {
    const txt = (l.segments || []).map(s => s.text || '').join(' ');
    checkHits(`Listening[${i}]`, txt, l.review_hits);
  });
  (raw.dramas || []).forEach((d, i) => {
    const txt = (d.dialogue || []).map(t => t.en || '').join(' ');
    checkHits(`Drama[${i}]`, txt, d.review_hits);
  });

  // R4/D3: distinct e_ref coverage >= min(targetErrors.length, 3), no verbatim wrong_en copy
  const targetErrors = Array.isArray(seed?.targetErrors) ? seed.targetErrors : [];
  if (targetErrors.length > 0) {
    const errById = new Map(targetErrors.map(e => [e.e_id, e]));
    const allItems = [];
    (raw.grammar_drills || []).forEach(gd => (gd.items || []).forEach(it => allItems.push(it)));
    (raw.readings || []).forEach(r => (r.recall_drills || []).forEach(rc => allItems.push(rc)));
    if (allItems.length > 0) {
      const fromErrLog = allItems.filter(it => it?.source === 'error_log' && it?.e_ref && errById.has(it.e_ref));
      const distinctRefs = new Set(fromErrLog.map(it => it.e_ref));
      const minRequired = Math.min(targetErrors.length, 3);
      if (distinctRefs.size < minRequired) {
        errors.push(`R4/D3: expected at least ${minRequired} distinct targetError e_refs covered via source="error_log" (got ${distinctRefs.size}: [${Array.from(distinctRefs).join(', ')}])`);
      }
      fromErrLog.forEach(it => {
        const refErr = errById.get(it.e_ref);
        const candidateEn = it.wrong_en || it.answer_en || it.source_en || '';
        if (refErr?.wrong_en && candidateEn) {
          if (normTextLoose(candidateEn) === normTextLoose(refErr.wrong_en)) {
            errors.push(`R4/D3: item referencing ${it.e_ref} must use a NEW context instead of copying wrong_en verbatim`);
          } else {
            const ov = r4ContentOverlapRatio(candidateEn, refErr.wrong_en);
            if (ov > 0.55) {
              errors.push(`R4/D3: item referencing ${it.e_ref} has ${(ov * 100).toFixed(0)}% content-word overlap with original wrong_en (>55%); migrate to a 100% new topic and vocabulary context`);
            }
          }
        }
      });
    }
  }
}

function r4ContentOverlapRatio(a, b) {
  const stop = new Set([
    'the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'for', 'and', 'or', 'but', 'so',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'by', 'as', 'it', 'that', 'this',
    'with', 'from', 'he', 'she', 'they', 'we', 'you', 'his', 'her', 'their', 'our', 'your',
    'not', 'despite', 'although', 'though', 'while', 'whereas', 'because', 'since', 'if', 'unless'
  ]);
  const toksA = normTextLoose(a).split(' ').filter(t => t.length > 2 && !stop.has(t));
  const toksB = normTextLoose(b).split(' ').filter(t => t.length > 2 && !stop.has(t));
  if (toksA.length < 2 || toksB.length < 2) return 0;
  const setB = new Set(toksB);
  const hits = toksA.filter(t => setB.has(t)).length;
  return hits / Math.min(toksA.length, toksB.length);
}

function checkEstMinutesWarn(items, isWeekend, warnings) {
  const mins = items.map(x => Number(x?.est_minutes || 0)).filter(n => n > 0);
  if (!mins.length) return;
  const total = mins.reduce((a, b) => a + b, 0);
  if (isWeekend) {
    if (total > 60) warnings.push(`⚠️ R9 週末包預估總時間 ${total} 分鐘超過上限 60 分鐘`);
  } else if (total < 35 || total > 55) {
    warnings.push(`⚠️ R9 平日包預估總時間 ${total} 分鐘超出建議區間 35–55 分鐘`);
  }
}

const VALID_TRAP_TYPES = new Set([
  'paraphrase', 'verbatim_lure', 'similar_sound', 'self_correction',
  'not_given_overreach', 'extreme_word', 'partial_match', 'wrong_speaker',
  'wrong_time', 'opposite', 'word_limit', 'grammar_fit', 'time_pressure'
]);

const STRATEGY_CARDS_PATH = path.resolve(ROOT, 'data/strategy_cards.json');
let _cachedStrategyCardIds = null;
function getValidStrategyCardIds() {
  if (_cachedStrategyCardIds) return _cachedStrategyCardIds;
  try {
    const parsed = JSON.parse(fs.readFileSync(STRATEGY_CARDS_PATH, 'utf8'));
    _cachedStrategyCardIds = new Set((parsed.cards || []).map(c => c?.id).filter(Boolean));
  } catch (e) {
    _cachedStrategyCardIds = new Set();
  }
  return _cachedStrategyCardIds;
}

function tokenOverlapRatio(a, b) {
  const stop = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'for', 'and', 'or', 'is', 'are', 'was', 'were', 'be', 'by', 'as', 'it', 'that', 'this', 'with', 'from']);
  const toksA = normTextLoose(a).split(' ').filter(t => t.length > 2 && !stop.has(t));
  if (toksA.length < 4) return 0;
  const setB = new Set(normTextLoose(b).split(' ').filter(Boolean));
  const hits = toksA.filter(t => setB.has(t)).length;
  return hits / toksA.length;
}

function validateStrategyQuestionMeta(q, ql, normFullText, errors, warnings, isReading) {
  const validCardIds = getValidStrategyCardIds();
  if (q.trap_type !== undefined) {
    assert(VALID_TRAP_TYPES.has(String(q.trap_type)), `${ql}: invalid trap_type "${q.trap_type}"`, errors);
  }
  if (q.strategy_card_id !== undefined && validCardIds.size > 0) {
    assert(validCardIds.has(String(q.strategy_card_id)), `${ql}: unknown strategy_card_id "${q.strategy_card_id}"`, errors);
  }
  if (Array.isArray(q.distractor_rationale)) {
    const opts = Array.isArray(q.options) && q.options.length ? q.options : (String(q.type || '').toLowerCase() === 'tfng' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : []);
    if (opts.length >= 2) {
      assert(q.distractor_rationale.length === opts.length - 1, `${ql}: distractor_rationale length ${q.distractor_rationale.length} must equal options.length - 1 (${opts.length - 1})`, errors);
    }
    q.distractor_rationale.forEach((dr, di) => {
      assert(typeof dr?.why_tempting_zh === 'string' && dr.why_tempting_zh.trim().length > 0, `${ql}.distractor_rationale[${di}]: why_tempting_zh required`, errors);
    });
  }
  if (q.paraphrase_pair && typeof q.paraphrase_pair === 'object') {
    const tq = String(q.paraphrase_pair.text_quote || '').trim();
    assert(tq.length > 0 && normFullText.includes(normTextLoose(tq)), `${ql}: paraphrase_pair.text_quote not found verbatim in source text`, errors);
  }
  if (isReading) {
    const isTfng = String(q.type || '').toLowerCase() === 'tfng';
    const opts = Array.isArray(q.options) && q.options.length ? q.options : (isTfng ? ['TRUE', 'FALSE', 'NOT GIVEN'] : []);
    const ansLabel = String(opts[q.answerIndex] || '').trim().toUpperCase();
    const isNG = isTfng && (ansLabel === 'NOT GIVEN' || q.answerIndex === 2);
    const hasStrategyMeta = q.trap_type !== undefined || q.strategy_card_id !== undefined || Array.isArray(q.distractor_rationale);
    if (isNG && hasStrategyMeta) {
      assert(typeof q.ng_reason_zh === 'string' && q.ng_reason_zh.trim().length > 0, `${ql}: NOT GIVEN answer requires ng_reason_zh`, errors);
    } else if (!isNG && hasStrategyMeta) {
      const hasEv = (typeof q.evidenceQuote === 'string' && q.evidenceQuote.trim().length > 0) || (Array.isArray(q.evidenceRefs) && q.evidenceRefs.length > 0);
      assert(hasEv, `${ql}: non-NG answer requires evidenceQuote or evidenceRefs`, errors);
    }
    if (!isTfng && Array.isArray(q.options) && typeof q.options[q.answerIndex] === 'string') {
      const ov = tokenOverlapRatio(q.options[q.answerIndex], normFullText);
      if (ov > 0.75) {
        warnings.push(`⚠️ ${ql}: 正確選項與原文詞彙重疊率 ${(ov * 100).toFixed(0)}% (>75%)，建議強化同義替換`);
      }
    }
  }
}

function validateStrategyFlash(r, idx, activeSeed, errors, warnings = []) {
  const sf = r?.strategy_flash;
  if (!sf) {
    if (idx === 0 && activeSeed?.strategyFlashDay === true) {
      errors.push('Reading[0]: strategyFlashDay=true requires readings[0].strategy_flash (3 items)');
    }
    return;
  }
  const label = `Reading[${idx}].strategy_flash`;
  const validCardIds = getValidStrategyCardIds();
  assert(typeof sf.strategy_card_id === 'string' && sf.strategy_card_id.trim().length > 0, `${label}: strategy_card_id required`, errors);
  if (validCardIds.size > 0 && sf.strategy_card_id) {
    assert(validCardIds.has(sf.strategy_card_id), `${label}: unknown strategy_card_id "${sf.strategy_card_id}"`, errors);
  }
  assert(Array.isArray(sf.items) && sf.items.length === 3, `${label}: items must contain exactly 3 questions`, errors);
  (sf.items || []).forEach((it, ii) => {
    const il = `${label}.items[${ii}]`;
    assert(typeof (it?.stem || it?.question) === 'string' && String(it.stem || it.question).trim().length > 0, `${il}: stem required`, errors);
    assert(Array.isArray(it?.options) && it.options.length >= 3, `${il}: options (>= 3) required`, errors);
    assert(typeof it?.answerIndex === 'number' && it.answerIndex >= 0 && it.answerIndex < (it?.options?.length || 0), `${il}: valid answerIndex required`, errors);
    assert(VALID_TRAP_TYPES.has(String(it?.trap_type || '')), `${il}: invalid trap_type "${it?.trap_type}"`, errors);
    assert(typeof it?.explain_zh === 'string' && it.explain_zh.trim().length > 0 && it.explain_zh.trim().length <= 120, `${il}: explain_zh required and <= 120 chars`, errors);
  });
}

function validateLongReading(lr, idx, errors, warnings = [], activeSeed = null) {
  const label = `LongReading[${idx}]`;
  assert(lr.examType === 'toeic_multi' || lr.examType === 'ielts_long', `${label}: invalid examType`, errors);
  assert(typeof lr.title === 'string' && lr.title.trim(), `${label}: missing title`, errors);
  assert(Array.isArray(lr.passages) && lr.passages.length > 0, `${label}: passages required`, errors);
  assert(Array.isArray(lr.questions) && lr.questions.length > 0, `${label}: questions required`, errors);

  const passageTexts = (lr.passages || []).map(p => (p.paragraphs || []).join(' '));
  const fullText = passageTexts.join(' ');
  const totalWords = countWords(fullText);

  // W5 strict word count & structure checks
  if (lr.examType === 'ielts_long') {
    assert(totalWords >= 650 && totalWords <= 900, `${label}: W5 ielts_long word_count ${totalWords} must be in [650, 900]`, errors);
  } else if (lr.examType === 'toeic_multi') {
    assert((lr.passages || []).length >= 2, `${label}: W5 toeic_multi requires passages.length >= 2`, errors);
    assert(totalWords >= 500 && totalWords <= 750, `${label}: W5 toeic_multi word_count ${totalWords} must be in [500, 750]`, errors);
  }

  const qs = lr.questions || [];
  assert(qs.length >= 6 && qs.length <= 8, `${label}: W5 questions count ${qs.length} must be 6-8`, errors);
  if (lr.examType === 'ielts_long') {
    assert(qs.some(q => q.type === 'match_heading'), `${label}: W5 ielts_long must include >= 1 match_heading question`, errors);
    assert(qs.some(q => String(q.type || '').toLowerCase() === 'tfng'), `${label}: W5 ielts_long must include >= 1 tfng question`, errors);
  } else if (lr.examType === 'toeic_multi') {
    assert(qs.some(q => q.type === 'multi_passage' && Array.isArray(q.evidenceRefs) && q.evidenceRefs.length >= 2), `${label}: W5 toeic_multi must include >= 1 multi_passage question with evidenceRefs.length >= 2`, errors);
  }

  const normFull = normTextLoose(fullText);
  let sumBudgetSec = 0;
  let budgetCount = 0;
  let weeklyMatchCount = 0;
  const targetCardId = activeSeed?.strategyWeek?.card_id || null;

  qs.forEach((q, qi) => {
    const ql = `${label}.questions[${qi}]`;
    assert(typeof q.prompt === 'string' && q.prompt.trim().length > 0, `${ql}: W5 prompt (non-empty string) required`, errors);
    if (String(q.type || '').toLowerCase() !== 'tfng') {
      assert(Array.isArray(q.options) && q.options.length >= 3, `${ql}: W5 options (>= 3 items) required`, errors);
    }
    assert(typeof q.answerIndex === 'number', `${ql}: answerIndex required`, errors);
    if (q.evidenceQuote) {
      const pIdx = typeof q.evidencePassageIndex === 'number' ? q.evidencePassageIndex : -1;
      const targetText = pIdx >= 0 && passageTexts[pIdx] ? normTextLoose(passageTexts[pIdx]) : normFull;
      assert(targetText.includes(normTextLoose(q.evidenceQuote)), `${ql}: W5 evidenceQuote not found verbatim in passage`, errors);
    }
    if (Array.isArray(q.evidenceRefs)) {
      q.evidenceRefs.forEach((ref, ri) => {
        const pt = passageTexts[ref?.passageIndex];
        assert(typeof pt === 'string' && normTextLoose(pt).includes(normTextLoose(ref?.quote)), `${ql}.evidenceRefs[${ri}]: W5 quote not found verbatim in passage ${ref?.passageIndex}`, errors);
      });
    }
    validateStrategyQuestionMeta(q, ql, normFull, errors, warnings, true);
    if (Number(q.time_budget_sec) > 0) {
      sumBudgetSec += Number(q.time_budget_sec);
      budgetCount++;
    }
    if (targetCardId && q.strategy_card_id === targetCardId) weeklyMatchCount++;
  });

  if (targetCardId && qs.some(q => q.strategy_card_id) && (weeklyMatchCount / Math.max(1, qs.length)) < 0.7) {
    warnings.push(`⚠️ ${label}: 對應本週策略卡 (${targetCardId}) 題目比例僅 ${Math.round((weeklyMatchCount / qs.length) * 100)}%（建議 >= 70%）`);
  }
  if (budgetCount === qs.length && Number(lr.time_limit_min) > 0) {
    const targetSec = Number(lr.time_limit_min) * 60;
    const diffRatio = Math.abs(sumBudgetSec - targetSec) / targetSec;
    if (diffRatio > 0.2) {
      warnings.push(`⚠️ ${label}: 各題 time_budget_sec 加總 ${sumBudgetSec}s 與 time_limit_min (${targetSec}s) 偏差 ${(diffRatio * 100).toFixed(0)}% (>20%)`);
    }
  }

  (lr.keySentences || []).forEach((ks, ki) => {
    if (ks?.sentence) {
      assert(normFull.includes(normTextLoose(ks.sentence)), `${label}.keySentences[${ki}]: W5 sentence not found verbatim in passages`, errors);
    }
  });
}

function validateLongListening(ll, idx, errors, warnings = [], activeSeed = null, opts = {}) {
  const { legacyPack = false } = opts;
  const label = `LongListening[${idx}]`;
  assert(
    ll.examType === 'toeic_sets' || ll.examType === 'ielts_long' || ll.examType === 'ielts_monologue',
    `${label}: invalid examType`,
    errors
  );
  assert(typeof ll.title === 'string' && ll.title.trim(), `${label}: missing title`, errors);
  assert(Array.isArray(ll.sets) && ll.sets.length > 0, `${label}: sets required`, errors);
  let totalWords = 0;
  const allSegmentsTextParts = [];
  ll.sets.forEach((s, si) => {
    if (s.speakers !== undefined) {
      assert(Array.isArray(s.speakers) && s.speakers.length > 0, `${label}.sets[${si}].speakers: must be a non-empty array`, errors);
    }
    assert(Array.isArray(s.segments) && s.segments.length > 0, `${label}.sets[${si}]: segments required`, errors);
    assert(Array.isArray(s.questions) && s.questions.length > 0, `${label}.sets[${si}]: questions required`, errors);
    const setText = (s.segments || []).map(seg => seg?.text || '').join(' ');
    allSegmentsTextParts.push(setText);
    const normSetText = normTextLoose(setText);
    (s.segments || []).forEach(seg => { totalWords += countWords(seg?.text || ''); });
    (s.questions || []).forEach((q, qi) => {
      const ql = `${label}.sets[${si}].questions[${qi}]`;
      if (q?.type === 'blank') {
        assert(typeof q.answerText === 'string' && q.answerText.trim().length > 0, `${ql}: W5 blank question requires non-empty answerText`, errors);
        assert(Array.isArray(q.acceptedVariants), `${ql}: W5 blank question requires acceptedVariants[] array`, errors);
      } else {
        assert(typeof q?.answerIndex === 'number', `${ql}: W5 non-blank question requires numeric answerIndex`, errors);
      }
      validateStrategyQuestionMeta(q, ql, normSetText, errors, warnings, false);
    });
  });
  const normAllSegments = normTextLoose(allSegmentsTextParts.join(' '));
  (ll.xray_highlights || []).forEach((xh, xi) => {
    assert(typeof xh?.exact_quote === 'string' && xh.exact_quote.trim().length > 0, `${label}.xray_highlights[${xi}]: exact_quote required`, errors);
    if (xh?.exact_quote) {
      assert(normAllSegments.includes(normTextLoose(xh.exact_quote)), `${label}.xray_highlights[${xi}]: exact_quote "${xh.exact_quote}" not found in transcript`, errors);
    }
    const hasNote = typeof xh?.note_zh === 'string' && xh.note_zh.trim().length > 0;
    const hasLegacyTip = typeof xh?.tip_zh === 'string' && xh.tip_zh.trim().length > 0;
    if (!hasNote) {
      if (legacyPack && hasLegacyTip) {
        warnings.push(`⚠️ ${label}.xray_highlights[${xi}]: legacy tip_zh accepted; prefer note_zh in new packs`);
      } else {
        const hint = hasLegacyTip ? ' (found tip_zh — use note_zh!)' : '';
        errors.push(`${label}.xray_highlights[${xi}]: note_zh required${hint}`);
      }
    }
  });
  (ll.connected_speech || []).forEach((cs, ci) => {
    assert(typeof cs?.phrase === 'string' && cs.phrase.trim().length > 0, `${label}.connected_speech[${ci}]: phrase required`, errors);
    assert(typeof cs?.tip_zh === 'string' && cs.tip_zh.trim().length > 0, `${label}.connected_speech[${ci}]: tip_zh required`, errors);
  });
  (ll.keySentences || []).forEach((ks, ki) => {
    if (ks?.sentence) {
      assert(normAllSegments.includes(normTextLoose(ks.sentence)), `${label}.keySentences[${ki}]: sentence not found verbatim in transcript`, errors);
    }
  });
  assert(totalWords >= 330 && totalWords <= 650, `${label}: W5 total word count ${totalWords} must be in [330, 650]`, errors);
  if (ll.examType === 'ielts_monologue' && (totalWords < 450 || totalWords > 600)) {
    warnings.push(`⚠️ ${label}: ielts_monologue 字數建議為 450–600 詞（目前 ${totalWords} 詞）`);
  } else if (ll.examType === 'ielts_long' && (totalWords < 400 || totalWords > 600)) {
    warnings.push(`⚠️ ${label}: ielts_long 字數建議為 400–600 詞（目前 ${totalWords} 詞）`);
  }
}

function resolveDailyPackSlot(dateStr, overwrite = false) {
  if (overwrite) {
    return { seq: 1, packFile: `${dateStr}.json`, packId: `pack_${dateStr}`, idSuffix: '' };
  }
  let seq = 1;
  while (seq < 100) {
    const file = seq === 1 ? `${dateStr}.json` : `${dateStr}-${seq}.json`;
    if (!fs.existsSync(path.join(PACKS_DIR, file))) {
      return {
        seq,
        packFile: file,
        packId: seq === 1 ? `pack_${dateStr}` : `pack_${dateStr}_${seq}`,
        idSuffix: seq === 1 ? '' : `_${seq}`
      };
    }
    seq++;
  }
  const ts = Date.now();
  return { seq, packFile: `${dateStr}-${ts}.json`, packId: `pack_${dateStr}_${ts}`, idSuffix: `_${ts}` };
}

function checkWordDedupShrinkage(rawWords, existingNormKeys, errors, warnings, opts = {}) {
  const { legacyPack = false } = opts;
  const seen = new Set(Array.from(existingNormKeys || []).map(normalizeKey).filter(Boolean));
  const dropped = [];
  let survived = 0;
  (rawWords || []).forEach(w => {
    const nk = normalizeKey(w?.normKey || w?.word || '');
    if (!nk) return;
    if (seen.has(nk)) {
      dropped.push(w?.word || nk);
      return;
    }
    seen.add(nk);
    survived++;
  });
  if (dropped.length > 0 && survived < 8) {
    warnings.push(`⚠️ 單字去重縮水警告：原始 ${rawWords.length} 字剔除歷史重複詞（${dropped.join(', ')}）後僅剩 ${survived} 字（建議補滿 10–15 字）`);
  }
  // Only treat < 5 surviving words as dedup shrinkage when duplicates were actually dropped (intentional 3-5 focal words are valid)
  if (!legacyPack && dropped.length > 0 && survived < 5) {
    errors.push(`Words: after cooling_ledger dedup only ${survived} unique new words remain (dropped duplicates: ${dropped.join(', ')}); replace duplicates so at least 8 unique words remain`);
  }
  return { survived, dropped };
}

function main() {
  const args = process.argv.slice(2);
  const inIdx = args.indexOf('--input');
  const dateIdx = args.indexOf('--date');
  const isWeekend = args.includes('--weekend');
  const skipOpenerCheck = args.includes('--skip-opener-check');
  const overwrite = args.includes('--overwrite');
  const legacyPack = args.includes('--legacy-pack');
  if (inIdx === -1 || !args[inIdx + 1]) {
    console.error('Usage: node scripts/validate_and_pack.mjs --input <raw_json> [--date YYYY-MM-DD] [--weekend] [--skip-opener-check] [--overwrite] [--legacy-pack]');
    process.exit(1);
  }

  const raw = readJson(path.resolve(args[inIdx + 1]));
  const dateStr = (dateIdx !== -1 && args[dateIdx + 1]) ? args[dateIdx + 1] : new Date().toISOString().slice(0, 10);
  const errors = [];
  const warnings = [];
  const valOpts = { legacyPack };

  if (isWeekend || (Array.isArray(raw.longReadings) || Array.isArray(raw.longListenings))) {
    const longReadings = Array.isArray(raw.longReadings) ? raw.longReadings : [];
    const longListenings = Array.isArray(raw.longListenings) ? raw.longListenings : [];
    assert(longReadings.length >= 1 || longListenings.length >= 1, 'At least 1 longReading or longListening required for weekend pack', errors);
    const wkSeed = readSeedSafe();
    const wkOpeners = loadRecentOpeners(dateStr, 5);
    longReadings.forEach((lr, i) => validateLongReading(lr, i, errors, warnings, wkSeed));
    longListenings.forEach((ll, i) => {
      validateLongListening(ll, i, errors, warnings, wkSeed, valOpts);
      if (ll.examType !== 'ielts_monologue') {
        (ll.sets || []).forEach((st, si) => {
          checkDialogueOpeners(`LongListening[${i}].sets[${si}]`, st.segments || [], s => s.text, (s, sgi) => s.seg_id || `s${sgi + 1}`, errors, warnings, skipOpenerCheck, wkOpeners);
        });
      }
    });
    checkEstMinutesWarn([...longReadings, ...longListenings], true, warnings);
    if (wkSeed?.mode === 'weekend' && Array.isArray(wkSeed.weekReviewWords) && wkSeed.weekReviewWords.length >= 3) {
      const wkText = [
        ...longReadings.flatMap(lr => (lr.passages || []).flatMap(p => p.paragraphs || [])),
        ...longListenings.flatMap(ll => (ll.sets || []).flatMap(s => (s.segments || []).map(seg => seg.text || '')))
      ].join(' ');
      const hitCount = wkSeed.weekReviewWords.filter(w => hasInflectedPhrase(wkText, w)).length;
      if (hitCount < 3) {
        warnings.push(`⚠️ W2 週末螺旋舊字僅在文章／聽力中出現 ${hitCount}/${wkSeed.weekReviewWords.length} 個（建議至少 3 個）`);
      }
    }
    if (wkSeed?.mode === 'weekend' && Array.isArray(wkSeed.targetErrors) && wkSeed.targetErrors.length > 0) {
      const wkExplainText = [
        ...longReadings.flatMap(lr => (lr.questions || []).map(q => `${q.prompt || ''} ${q.explanationZh || ''}`)),
        ...longReadings.flatMap(lr => (lr.keySentences || []).map(k => `${k.grammar || ''} ${k.tip || ''}`)),
        ...longListenings.flatMap(ll => (ll.sets || []).flatMap(s => (s.questions || []).map(q => `${q.prompt || ''} ${q.explanationZh || ''}`))),
        ...longListenings.flatMap(ll => (ll.keySentences || []).map(k => `${k.grammar || ''} ${k.tip || ''}`))
      ].join(' ');
      const targetGids = [...new Set(wkSeed.targetErrors.map(e => String(e.grammar_id || '').trim()).filter(Boolean))];
      const hitGids = targetGids.filter(gid => new RegExp(`\\b${gid}\\b`, 'i').test(wkExplainText));
      if (targetGids.length > 0 && hitGids.length === 0) {
        warnings.push(`⚠️ 週末錯題回流（targetErrors）未見目標文法節點 [${targetGids.join(', ')}] 出現在題目解析或 keySentences 中`);
      }
    }
    const wkAllPrompts = [
      ...longReadings.flatMap((lr, i) => (lr.questions || []).map((q, qi) => ({ id: `LR[${i}].Q${qi + 1}`, text: String(q.prompt || '').trim() }))),
      ...longListenings.flatMap((ll, i) => (ll.sets || []).flatMap((st, si) => (st.questions || []).map((q, qi) => ({ id: `LL[${i}].S${si + 1}.Q${qi + 1}`, text: String(q.prompt || '').trim() }))))
    ].filter(x => x.text.length >= 20);
    for (let a = 0; a < wkAllPrompts.length; a++) {
      for (let b = a + 1; b < wkAllPrompts.length; b++) {
        const ov = tokenOverlapRatio(wkAllPrompts[a].text, wkAllPrompts[b].text);
        if (ov >= 0.8) {
          warnings.push(`⚠️ 週末題幹高度重複 (${Math.round(ov * 100)}%): ${wkAllPrompts[a].id} vs ${wkAllPrompts[b].id}`);
        }
      }
    }
    const wkMc4Idxs = [];
    longReadings.forEach(lr => (lr.questions || []).forEach(q => {
      if (Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answerIndex)) wkMc4Idxs.push(q.answerIndex);
    }));
    longListenings.forEach(ll => (ll.sets || []).forEach(st => (st.questions || []).forEach(q => {
      if (Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answerIndex)) wkMc4Idxs.push(q.answerIndex);
    })));
    if (wkMc4Idxs.length >= 4 && wkMc4Idxs.every(x => x === wkMc4Idxs[0])) {
      warnings.push(`⚠️ 週末 4 選 1 選擇題: 全部 ${wkMc4Idxs.length} 題答案都落在 index ${wkMc4Idxs[0]}（請洗牌選項順序）`);
    } else if (wkMc4Idxs.length >= 8) {
      const c0 = wkMc4Idxs.filter(x => x === 0).length;
      const c3 = wkMc4Idxs.filter(x => x === 3).length;
      if (c0 === 0 || c3 === 0) {
        warnings.push(`⚠️ 週末 4 選 1 選擇題: ${wkMc4Idxs.length} 題出現極端偏移（A=${c0}, D=${c3}），建議洗牌選項`);
      }
    }
    if (warnings.length) {
      console.warn('\n' + warnings.join('\n') + '\n');
    }
    if (errors.length) {
      console.error('WEEKEND VALIDATION FAILED:\n- ' + errors.join('\n- '));
      process.exit(2);
    }

    const seedData = readSeedSafe();
    const wkCustomTopic = (seedData?.mode === 'weekend' && seedData?.customTopic) ? String(seedData.customTopic).trim() : '';
    const primaryReadTitle = String(longReadings[0]?.title || wkCustomTopic || '週末長閱讀').trim();

    const idbBlobs = {};
    const readingHistory = longReadings.map((lr, i) => {
      const id = `reading_wk_${dateStr.replace(/-/g, '')}_${i + 1}`;
      const idbKey = `hist_reading_${id}`;
      const wc = lr.word_count || (lr.passages || []).reduce((sum, p) => sum + (p.paragraphs || []).join(' ').split(/\s+/).filter(Boolean).length, 0);
      const isCustom = Boolean(lr._isCustom || wkCustomTopic);
      const customTopicVal = String(lr._customTopic || wkCustomTopic || '').trim();
      idbBlobs[idbKey] = {
        ...lr,
        _examLong: true,
        ...(isCustom ? { _isCustom: true, _customTopic: customTopicVal } : {}),
        track: lr.track || '長篇精讀',
        word_count: wc,
        _sentenceNotes: lr._sentenceNotes || {}
      };
      return {
        id,
        savedAt: dateStr,
        title: lr.title,
        _examLong: true,
        ...(isCustom ? { _isCustom: true, _customTopic: customTopicVal } : {}),
        track: lr.examType === 'toeic_multi' ? 'TOEIC' : 'IELTS',
        level: lr.level || 'B2',
        pinned: false,
        hasAudio: false,
        idbKey
      };
    });

    const listeningHistory = longListenings.map((ll, i) => ({
      id: `listening_wk_${dateStr.replace(/-/g, '')}_${i + 1}`,
      savedAt: dateStr,
      title: ll.title,
      _examLong: true,
      track: ll.examType === 'toeic_sets' ? 'TOEIC' : 'IELTS',
      level: ll.level || 'B2',
      pinned: false,
      hasAudio: false,
      data: { ...ll, _examLong: true, track: ll.track || '長篇精聽', _sentenceNotes: ll._sentenceNotes || {} }
    }));

    const extDramas = Array.isArray(raw.dramas) ? raw.dramas : [];
    const dramaHistory = extDramas.map((d, i) => {
      const id = `drama_wk_${dateStr.replace(/-/g, '')}_${i + 1}`;
      const srcTitle = String(d._sourceTitle || primaryReadTitle).trim();
      const srcLabel = String(d._sourceLabel || `延伸微短劇 · ${srcTitle}`).trim();
      const title = d.episode_title || d.title || '延伸微短劇';
      return {
        id,
        savedAt: dateStr,
        title,
        _examLong: false,
        _isExtension: true,
        _sourceTitle: srcTitle,
        _sourceLabel: srcLabel,
        track: '延伸微短劇',
        level: d.level || d._level || 'B2',
        pinned: false,
        hasAudio: false,
        data: { ...d, _isExtension: true, _extEp: d._extEp || 1, _sourceTitle: srcTitle, _sourceLabel: srcLabel, _externalSource: srcLabel, _level: d.level || d._level || 'B2' }
      };
    });

    const extSpeakings = Array.isArray(raw.speakingExtensions) ? raw.speakingExtensions : [];
    const speakingHistory = extSpeakings.map((sp, i) => {
      const id = `speaking_wk_${dateStr.replace(/-/g, '')}_${i + 1}`;
      const srcTitle = String(sp._sourceTitle || sp.sourceTitle || primaryReadTitle).trim();
      const srcLabel = String(sp._sourceLabel || `延伸口說 · ${srcTitle}`).trim();
      const title = sp.title || '延伸口說';
      return {
        id,
        savedAt: dateStr,
        title,
        _examLong: false,
        _isExtension: true,
        _sourceTitle: srcTitle,
        _sourceLabel: srcLabel,
        track: '延伸口說',
        level: sp.level || 'B2',
        pinned: false,
        hasAudio: false,
        data: { ...sp, _isExtension: true, _splitChunks: sp._splitChunks !== false, sourceTitle: srcTitle, _sourceTitle: srcTitle, _sourceLabel: srcLabel }
      };
    });

    const packPayload = {
      _backupFormat: 'dt_english_os_v6',
      mode: 'merge',
      hasAudio: false,
      customMission: null,
      words: [],
      recentHistory: { reading: readingHistory, listening: listeningHistory, drama: dramaHistory, speaking: speakingHistory },
      _idbBlobs: idbBlobs
    };

    if (!fs.existsSync(PACKS_DIR)) fs.mkdirSync(PACKS_DIR, { recursive: true });
    const packFile = `${dateStr}-weekend.json`;
    const packPath = path.join(PACKS_DIR, packFile);
    fs.writeFileSync(packPath, JSON.stringify(packPayload, null, 2));

    const manifest = fs.existsSync(MANIFEST_PATH)
      ? readJson(MANIFEST_PATH)
      : { version: 1, updatedAt: new Date().toISOString(), packs: [] };
    const packId = `pack_${dateStr}_weekend`;
    manifest.packs = (manifest.packs || []).filter(p => p.id !== packId);
    manifest.packs.push({
      id: packId,
      date: dateStr,
      type: 'weekend',
      file: packFile,
      counts: { words: 0, reading: readingHistory.length, listening: listeningHistory.length, drama: dramaHistory.length, ...(speakingHistory.length ? { speaking: speakingHistory.length } : {}) }
    });
    manifest.updatedAt = new Date().toISOString();
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

    const ledger = fs.existsSync(LEDGER_PATH)
      ? readJson(LEDGER_PATH)
      : { version: 1, lastUpdated: null, normKeys: [], recentHistory: { reading: [], listening: [], drama: [] }, grammarMapState: {}, grammarStats: {} };
    const wkReadSeed = seedData?.mode === 'weekend' ? (seedData.longReading || {}) : {};
    const wkListenSeed = seedData?.mode === 'weekend' ? (seedData.longListening || {}) : {};
    ledger.lastUpdated = new Date().toISOString();
    readingHistory.forEach((rh, i) => ledger.recentHistory.reading.unshift({
      topic: rh.title,
      topic_angle: wkReadSeed.topicAngle || '',
      savedAt: dateStr,
      grammar_ids: longReadings[i]?.grammar_ids || (wkReadSeed.targetGrammar?.id ? [wkReadSeed.targetGrammar.id] : [])
    }));
    listeningHistory.forEach((lh, i) => ledger.recentHistory.listening.unshift({
      topic: lh.title,
      topic_angle: wkListenSeed.topicAngle || '',
      accent_pair: wkListenSeed.accentPair?.id || '',
      setting_city: wkListenSeed.settingCity || '',
      persona_dynamic: wkListenSeed.persona || '',
      vibe: wkListenSeed.vibe || '',
      characters: Array.isArray(wkListenSeed.speakers) ? wkListenSeed.speakers : [],
      regional_idioms: Array.isArray(wkListenSeed.positiveIdiomCandidates) ? wkListenSeed.positiveIdiomCandidates : [],
      savedAt: dateStr,
      grammar_ids: longListenings[i]?.grammar_ids || (wkListenSeed.targetGrammar?.id ? [wkListenSeed.targetGrammar.id] : [])
    }));
    ['reading', 'listening'].forEach(m => { ledger.recentHistory[m] = (ledger.recentHistory[m] || []).slice(0, 20); });
    fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2));

    console.log(`SUCCESS! Packed WEEKEND ${packPath}`);
    console.log(`Long Reading: ${readingHistory.length}, Long Listening: ${listeningHistory.length}`);
    return;
  }

  const readings = Array.isArray(raw.readings) ? raw.readings : [];
  const listenings = Array.isArray(raw.listenings) ? raw.listenings : [];
  const dramas = Array.isArray(raw.dramas) ? raw.dramas : [];
  const rawWords = Array.isArray(raw.words) ? raw.words : [];

  assert(readings.length >= 1, 'At least 1 reading required', errors);
  assert(listenings.length >= 1, 'At least 1 listening required', errors);
  assert(dramas.length >= 1, 'At least 1 drama required', errors);
  assert(Array.isArray(rawWords), 'words must be an array (0–15 optional)', errors);

  const recentOpeners = loadRecentOpeners(dateStr, 5);
  const activeSeed = readSeedSafe();
  readings.forEach((r, i) => {
    validateReading(r, i, errors, warnings, valOpts);
    if (!legacyPack) {
      validateRecallDrills(r, i, errors, warnings);
      validateStrategyFlash(r, i, activeSeed, errors, warnings);
    }
  });
  validateWords(rawWords, errors, warnings, valOpts);
  if (!legacyPack) {
    validateGrammarDrills(raw.grammar_drills, { readings, listenings, dramas }, errors, warnings);
    validateReviewHitsAndErrors(raw, activeSeed, errors, warnings);
  }
  checkEstMinutesWarn([...readings, ...listenings, ...dramas], false, warnings);
  listenings.forEach((l, i) => {
    validateListening(l, i, errors, warnings, valOpts);
    checkDialogueOpeners(`Listening[${i}]`, l.segments, s => s.text, (s, si) => s.seg_id || `s${si + 1}`, errors, warnings, skipOpenerCheck, recentOpeners);
  });
  dramas.forEach((d, i) => {
    validateDrama(d, i, errors, warnings, valOpts);
    checkDialogueOpeners(`Drama[${i}]`, d.dialogue, t => t.en, (t, ti) => `turn ${t.turn || ti + 1}`, errors, warnings, skipOpenerCheck, recentOpeners);
  });

  const ledger = fs.existsSync(LEDGER_PATH)
    ? readJson(LEDGER_PATH)
    : { version: 1, lastUpdated: null, normKeys: [], recentHistory: { reading: [], listening: [], drama: [] }, grammarMapState: {}, grammarStats: {} };

  const existingKeys = new Set((ledger.normKeys || []).map(normalizeKey).filter(Boolean));
  checkWordDedupShrinkage(rawWords, existingKeys, errors, warnings, valOpts);

  // Recursive answerIndex bounds check (Error) + module distribution skew warning (Warn)
  const scanAnswerBounds = (node, p) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, i) => scanAnswerBounds(item, `${p}[${i}]`));
      return;
    }
    if (Array.isArray(node.options) && 'answerIndex' in node) {
      if (!Number.isInteger(node.answerIndex) || node.answerIndex < 0 || node.answerIndex >= node.options.length) {
        errors.push(`${p}: invalid answerIndex ${node.answerIndex} for ${node.options.length} options`);
      }
    }
    for (const [k, v] of Object.entries(node)) {
      if (v && typeof v === 'object') scanAnswerBounds(v, `${p}.${k}`);
    }
  };
  scanAnswerBounds(raw, 'pack');

  const checkDist = (label, idxs, isFourChoiceOnly = false) => {
    if (!Array.isArray(idxs) || idxs.length < 4) return;
    if (idxs.every(x => x === idxs[0])) {
      warnings.push(`⚠️ ${label}: 全部 ${idxs.length} 題答案都落在 index ${idxs[0]}（請洗牌選項順序）`);
      return;
    }
    if (isFourChoiceOnly && idxs.length >= 8) {
      const c0 = idxs.filter(x => x === 0).length;
      const c3 = idxs.filter(x => x === 3).length;
      if (c0 === 0 || c3 === 0) {
        warnings.push(`⚠️ ${label}: ${idxs.length} 題四選一出現極端偏移（A=${c0}, D=${c3}），建議洗牌選項`);
      }
    }
  };
  const gdIdxs = [];
  (raw.grammar_drills || []).forEach(g => (g.items || []).forEach(it => {
    if (it?.type === 'choose' && Number.isInteger(it.answerIndex)) gdIdxs.push(it.answerIndex);
  }));
  checkDist('grammar_drills.choose', gdIdxs);
  const mc4Idxs = [];
  readings.forEach(r => (r.questions || []).forEach(q => {
    if (Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answerIndex)) mc4Idxs.push(q.answerIndex);
  }));
  listenings.forEach(l => (l.toeic_questions || []).forEach(q => {
    if (Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answerIndex)) mc4Idxs.push(q.answerIndex);
  }));
  checkDist('readings+listenings 4-choice MCQs', mc4Idxs, true);

  if (warnings.length) {
    console.warn('\n' + warnings.join('\n') + '\n');
  }

  if (errors.length) {
    console.error('VALIDATION FAILED:\n- ' + errors.join('\n- '));
    process.exit(2);
  }

  if (!fs.existsSync(PACKS_DIR)) fs.mkdirSync(PACKS_DIR, { recursive: true });
  const slot = resolveDailyPackSlot(dateStr, overwrite);
  const ymd = dateStr.replace(/-/g, '');
  const cleanWords = [];
  rawWords.forEach((w, idx) => {
    const nk = normalizeKey(w.normKey || w.word || '');
    if (!nk || existingKeys.has(nk)) return;
    existingKeys.add(nk);
    const { srsBox, nextReviewDate, modeLevel, ...rest } = w;
    cleanWords.push({
      type: 'word',
      batchDay: rest.batchDay || 1,
      sources: Array.isArray(rest.sources) && rest.sources.length ? rest.sources : ['vocab_daily'],
      id: rest.id || `w_${ymd}${slot.idSuffix}_${idx}_${nk.replace(/\s+/g, '_')}`,
      ...rest,
      normKey: nk,
      addedDate: dateStr,
      status: 'unreviewed',
      reviews: []
    });
  });

  if (rawWords.length >= 4 && cleanWords.length < 4) {
    warnings.push(`⚠️ 單字去重縮水警告：原始 ${rawWords.length} 字經冷卻帳本去重後僅剩 ${cleanWords.length} 字，建議補齊新字再發布`);
  }

  const dailySeed = readSeedSafe();
  const dailyCustomTopic = (dailySeed?.mode === 'daily' && dailySeed?.customTopic) ? String(dailySeed.customTopic).trim() : '';
  const idbBlobs = {};
  const readingHistory = readings.map((r, i) => {
    const id = `reading_${ymd}${slot.idSuffix}_${i + 1}`;
    const idbKey = `hist_reading_${id}`;
    const isCustom = Boolean(r._isCustom || (i === 0 && dailyCustomTopic));
    const customTopicVal = String(r._customTopic || (i === 0 ? dailyCustomTopic : '') || '').trim();
    const blob = deriveReadingBlob(r);
    if (isCustom) {
      blob._isCustom = true;
      blob._customTopic = customTopicVal;
    }
    idbBlobs[idbKey] = blob;
    return {
      id,
      savedAt: dateStr,
      title: r.title,
      _examLong: false,
      ...(isCustom ? { _isCustom: true, _customTopic: customTopicVal } : {}),
      track: r.track || 'DAILY',
      level: r.level || 'B1',
      pinned: false,
      hasAudio: false,
      idbKey
    };
  });

  const listeningHistory = listenings.map((l, i) => ({
    id: `listening_${ymd}${slot.idSuffix}_${i + 1}`,
    savedAt: dateStr,
    title: l.title,
    _examLong: false,
    track: l.track || 'TOEIC',
    level: l.level || 'B1',
    pinned: false,
    hasAudio: false,
    data: l
  }));

  const dSeedForTrack = (dailySeed?.mode === 'daily' && dailySeed.drama) ? dailySeed.drama : {};
  const dramaFallbackTrack = String(dSeedForTrack.categoryLabelZh || '')
    .split(/[、，/]/)[0]
    .trim() || '情境微短劇';

  const primaryDailyReadTitle = String(readings[0]?.title || '').trim();
  const isDailyDramaPaired = Boolean(dailySeed?.pairSlot && dailySeed?.customTopic);

  const dramaHistory = dramas.map((d, i) => {
    const isExt = Boolean(d._isExtension || (i === 0 && isDailyDramaPaired));
    const srcTitle = String(d._sourceTitle || primaryDailyReadTitle).trim();
    const srcLabel = String(d._sourceLabel || `延伸微短劇 · ${srcTitle}`).trim();
    return {
      id: `drama_${ymd}${slot.idSuffix}_${i + 1}`,
      savedAt: dateStr,
      title: d.episode_title || d.title || `Micro-Drama ${dateStr}`,
      _examLong: false,
      ...(isExt ? { _isExtension: true, _sourceTitle: srcTitle, _sourceLabel: srcLabel } : {}),
      track: d.track || (isExt ? '延伸微短劇' : dramaFallbackTrack),
      level: d.level || 'B1',
      pinned: false,
      hasAudio: false,
      data: isExt
        ? { ...d, _isExtension: true, _extEp: d._extEp || 1, _sourceTitle: srcTitle, _sourceLabel: srcLabel, _externalSource: srcLabel }
        : d
    };
  });

  const extSpeakings = Array.isArray(raw.speakingExtensions) ? raw.speakingExtensions : [];
  const speakingHistory = extSpeakings.map((sp, i) => {
    const srcTitle = String(sp._sourceTitle || sp.sourceTitle || primaryDailyReadTitle).trim();
    const srcLabel = String(sp._sourceLabel || `延伸口說 · ${srcTitle}`).trim();
    return {
      id: `speaking_${ymd}${slot.idSuffix}_${i + 1}`,
      savedAt: dateStr,
      title: sp.title || '延伸口說',
      _examLong: false,
      _isExtension: true,
      _sourceTitle: srcTitle,
      _sourceLabel: srcLabel,
      track: '延伸口說',
      level: sp.level || 'B2',
      pinned: false,
      hasAudio: false,
      data: { ...sp, _isExtension: true, _splitChunks: sp._splitChunks !== false, sourceTitle: srcTitle, _sourceTitle: srcTitle, _sourceLabel: srcLabel }
    };
  });

  const grammarDrillsIndex = [];
  if (Array.isArray(raw.grammar_drills) && raw.grammar_drills.length) {
    const gdKey = `hist_grammar_drills_${slot.packId}`;
    idbBlobs[gdKey] = raw.grammar_drills;
    grammarDrillsIndex.push({
      packId: slot.packId,
      date: dateStr,
      idbKey: gdKey,
      grammarIds: raw.grammar_drills.map(g => g.grammar_id).filter(Boolean)
    });
  }

  const packPayload = {
    _backupFormat: 'dt_english_os_v6',
    mode: 'merge',
    hasAudio: false,
    customMission: null,
    words: cleanWords,
    grammarDrillsIndex,
    recentHistory: {
      reading: readingHistory,
      listening: listeningHistory,
      drama: dramaHistory,
      speaking: speakingHistory
    },
    _idbBlobs: idbBlobs
  };

  const packFile = slot.packFile;
  const packPath = path.join(PACKS_DIR, packFile);
  fs.writeFileSync(packPath, JSON.stringify(packPayload, null, 2));

  // Update data/manifest.json
  const manifest = fs.existsSync(MANIFEST_PATH)
    ? readJson(MANIFEST_PATH)
    : { version: 1, updatedAt: new Date().toISOString(), packs: [] };
  const packId = slot.packId;
  manifest.packs = (manifest.packs || []).filter(p => p.id !== packId);
  manifest.packs.push({
    id: packId,
    date: dateStr,
    seq: slot.seq,
    file: packFile,
    counts: {
      words: cleanWords.length,
      reading: readingHistory.length,
      listening: listeningHistory.length,
      drama: dramaHistory.length
    }
  });
  manifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

  // Update cooling_ledger.json
  ledger.normKeys = Array.from(existingKeys);
  if (!overwrite && Array.isArray(ledger.plannedQueue) && ledger.plannedQueue.length > 0) {
    ledger.plannedQueue.shift();
  }
  const seedData = readSeedSafe();
  const rSeeds = (seedData?.mode === 'daily' && Array.isArray(seedData.reading)) ? seedData.reading : [];
  const lSeeds = (seedData?.mode === 'daily' && Array.isArray(seedData.listening)) ? seedData.listening : [];
  const dSeed = (seedData?.mode === 'daily' && seedData.drama) ? seedData.drama : {};
  ledger.lastUpdated = new Date().toISOString();
  const cleanHook = (raw) => String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  const warnMissingMeta = (label, card, seedObj) => {
    if (!card?.topic_hook && !seedObj?.customTopic) console.warn(`[warn] ${label}: missing topic_hook (falling back to title)`);
    if (!card?.tension_engine && seedObj?.tensionEngine) console.warn(`[warn] ${label}: missing tension_engine`);
    if (!card?.resolution_type && seedObj?.endingVariant) console.warn(`[warn] ${label}: missing resolution_type`);
  };
  readingHistory.forEach((rh, i) => {
    const rs = rSeeds[i] || {};
    const card = readings[i]?._angle_card;
    warnMissingMeta(`Reading[${i}]._angle_card`, card, rs);
    ledger.recentHistory.reading.unshift({
      topic: rh.title,
      topic_angle: rs.topicAngle || '',
      topic_category: rs.topicCategory || '',
      ending_variant: rs.endingVariant || '',
      tension_engine: rs.tensionEngine || card?.tension_engine || '',
      topic_hook: cleanHook(card?.topic_hook || readings[i]?.title || rh.title || rs.topicAngle || ''),
      savedAt: dateStr,
      grammar_ids: readings[i].grammar_ids || (rs.targetGrammar?.id ? [rs.targetGrammar.id] : [])
    });
  });
  listeningHistory.forEach((lh, i) => {
    const ls = lSeeds[i] || {};
    const sp = listenings[i].speakers || {};
    const card = listenings[i]?._scene_card;
    warnMissingMeta(`Listening[${i}]._scene_card`, card, ls);
    ledger.recentHistory.listening.unshift({
      topic: lh.title,
      topic_angle: ls.topicAngle || '',
      topic_category: ls.topicCategory || '',
      ending_variant: ls.endingVariant || '',
      tension_engine: ls.tensionEngine || card?.tension_engine || '',
      topic_hook: cleanHook(card?.topic_hook || listenings[i]?.title || lh.title || ls.topicAngle || ''),
      accent_pair: ls.accentPair?.id || '',
      setting_city: ls.settingCity || '',
      persona_dynamic: ls.persona || '',
      vibe: ls.vibe || card?.vibe || '',
      characters: Object.values(sp).map(x => x?.name).filter(Boolean),
      regional_idioms: Array.isArray(ls.positiveIdiomCandidates) ? ls.positiveIdiomCandidates : [],
      savedAt: dateStr,
      grammar_ids: listenings[i].grammar_ids || (ls.targetGrammar?.id ? [ls.targetGrammar.id] : [])
    });
  });
  dramaHistory.forEach((dh, i) => {
    const sp = dramas[i].speakers || {};
    const card = dramas[i]?._scene_card;
    warnMissingMeta(`Drama[${i}]._scene_card`, card, dSeed);
    ledger.recentHistory.drama.unshift({
      topic: dh.title,
      topic_angle: dSeed.topicAngle || '',
      topic_category: dSeed.topicCategory || '',
      ending_variant: dSeed.endingVariant || '',
      tension_engine: dSeed.tensionEngine || card?.tension_engine || '',
      topic_hook: cleanHook(card?.topic_hook || dramas[i]?.title || dh.title || dSeed.topicAngle || ''),
      accent_pair: dSeed.accentPair?.id || '',
      setting_city: dSeed.settingCity || '',
      persona_dynamic: dSeed.persona || '',
      vibe: dSeed.vibe || card?.vibe || '',
      characters: Object.values(sp).map(x => x?.name).filter(Boolean),
      regional_idioms: Array.isArray(dSeed.positiveIdiomCandidates) ? dSeed.positiveIdiomCandidates : [],
      savedAt: dateStr,
      grammar_ids: dramas[i].grammar_ids || (dSeed.targetGrammar?.id ? [dSeed.targetGrammar.id] : [])
    });
  });
  const refMs = Date.parse(`${dateStr}T00:00:00Z`);
  ['reading', 'listening', 'drama'].forEach(m => {
    const arr = Array.isArray(ledger.recentHistory[m]) ? ledger.recentHistory[m] : [];
    ledger.recentHistory[m] = arr.filter((it, idx) => {
      if (idx < 42) return true;
      const ms = it?.savedAt ? Date.parse(`${it.savedAt}T00:00:00Z`) : NaN;
      return Number.isFinite(refMs) && Number.isFinite(ms) && ((refMs - ms) / 86400000) <= 21;
    }).slice(0, 120);
  });
  fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2));

  console.log(`SUCCESS! Packed ${packPath}`);
  console.log(`Words added (after normKey dedup): ${cleanWords.length}, Reading: ${readingHistory.length}, Listening: ${listeningHistory.length}, Drama: ${dramaHistory.length}`);
}

export {
  deriveReadingBlob,
  validateReading,
  validateWords,
  validateRecallDrills,
  validateGrammarDrills,
  validateReviewHitsAndErrors,
  r4ContentOverlapRatio,
  checkWordDedupShrinkage,
  hasInflectedPhrase,
  checkEstMinutesWarn,
  validateListening,
  validateDrama,
  validateLongReading,
  validateLongListening,
  validateStrategyFlash,
  VALID_TRAP_TYPES,
  LEVEL_WORD_RANGES,
  VALID_REGISTERS,
  normTextLoose,
  countWords
};

import { fileURLToPath } from 'node:url';
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}

