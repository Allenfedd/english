import { normalizeKey } from '../generator_lottery.mjs';
import {
  ALL_VALID_GRAMMAR_IDS,
  LEVEL_WORD_RANGES,
  VALID_REGISTERS,
  VALID_TRAP_TYPES,
  assert,
  checkUiLengthWarn,
  countWords,
  getValidStrategyCardIds,
  hasInflectedPhrase,
  hasWholePhrase,
  normTextLoose,
  r4ContentOverlapRatio
} from './shared.mjs';

export function deriveReadingBlob(raw) {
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

  const wordCount = paragraphs.map(p => p.text).join(' ').trim().split(/\s+/).filter(Boolean).length;
  return {
    ...raw,
    paragraphs,
    word_count: wordCount || raw.word_count || 0,
    vocab_glossary: raw.vocab_glossary || vocabGlossary,
    schemaVersion: 2
  };
}

export function validateReading(r, idx, errors, warnings, opts = {}) {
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

  if (typeof r.read_to_speak_starter === 'string' && r.read_to_speak_starter.trim()) {
    if (/\.{3}|…/.test(r.read_to_speak_starter)) strictList.push(`${label}: R5 read_to_speak_starter must not contain '...'`);
    if (!/\[[^\]]+\]/.test(r.read_to_speak_starter)) strictList.push(`${label}: R5 read_to_speak_starter must contain at least one [Chinese slot]`);
  } else if (!legacyPack) {
    strictList.push(`${label}: R5 read_to_speak_starter is required`);
  }

  if (r.read_to_speak_models) {
    const models = r.read_to_speak_models;
    const casualEn = String(models.casual?.en || '').trim();
    if (casualEn) {
      const casualSents = casualEn.split(/(?<=[.!?])\s+/).filter(Boolean);
      if (casualSents.length !== 2) warnings.push(`⚠️ ${label}: R5 read_to_speak_models.casual.en 建議為 2 句（目前 ${casualSents.length} 句）`);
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
      if (examWc < 28 || examWc > 50) warnings.push(`⚠️ ${label}: R5 read_to_speak_models.exam.en 字數建議為 28–50 詞（目前 ${examWc} 詞）`);
      if (!Array.isArray(models.exam?.moves) || models.exam.moves.length < 2) warnings.push(`⚠️ ${label}: R5 read_to_speak_models.exam.moves 建議至少標註 2 個論述步驟`);
    }
    const examCols = Array.isArray(models.exam?.used_collocations) ? models.exam.used_collocations : [];
    if (!legacyPack && (examCols.length < 1 || examCols.length > 2)) {
      strictList.push(`${label}: R5 read_to_speak_models.exam.used_collocations must have 1-2 items`);
    }
    const hlPool = (r.highlights || []).flatMap(h => [h.collocation, h.expr, h.lemma].filter(Boolean).map(normTextLoose));
    const normExamEn = normTextLoose(examEn);
    examCols.forEach(col => {
      const nc = normTextLoose(col);
      if (!hlPool.some(hp => hp && nc && (hp.includes(nc) || nc.includes(hp)))) {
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

export function validateWords(rawWords, errors, warnings, opts = {}) {
  const { legacyPack = false } = opts;
  if (!Array.isArray(rawWords) || rawWords.length === 0) return;
  const strictList = legacyPack ? warnings : errors;
  let confusableWordCount = 0;

  rawWords.forEach((w, wi) => {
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
          if (c?.diff_zh) checkUiLengthWarn(`${label}.confusables[${ci}].diff_zh`, c.diff_zh, warnings, 80);
        });
        if (validGroup) confusableWordCount++;
      }
    }
  });

  if (!legacyPack && rawWords.length >= 6 && confusableWordCount < 4) {
    warnings.push(`⚠️ R7 全包附有 confusables 的單字數為 ${confusableWordCount} 個（建議至少 4 個）`);
  }
  if (!legacyPack && rawWords.length >= 8) {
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

export function validateRecallDrills(r, idx, errors, warnings) {
  const label = `Reading[${idx}].recall_drills`;
  const drills = r?.recall_drills;
  if (!Array.isArray(drills)) {
    errors.push(`${label}: R2 recall_drills must be an array of 3 items`);
    return;
  }
  if (drills.length !== 3) errors.push(`${label}: R2 must have exactly 3 items (got ${drills.length})`);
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
    if (typeof d.prompt_zh !== 'string' || !d.prompt_zh.trim()) errors.push(`${dl}: R2 prompt_zh is required`);
    else if (d.prompt_zh.includes('/')) errors.push(`${dl}: R2 prompt_zh must be natural full Mandarin without "/" slashes`);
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

export function validateGrammarDrills(grammarDrills, packParts, errors, warnings) {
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
    if (!ALL_VALID_GRAMMAR_IDS.has(gd?.grammar_id)) errors.push(`${gl}: invalid grammar_id`);
    else covered.add(gd.grammar_id);
    if (!gd?.logic_zh || String(gd.logic_zh).trim().length > 140) errors.push(`${gl}: R3 logic_zh required and must be <= 140 chars`);
    if (!gd?.mnemonic_zh || String(gd.mnemonic_zh).trim().length > 25) errors.push(`${gl}: R3 mnemonic_zh required and must be <= 25 chars`);
    if (!Array.isArray(gd?.linked_refs) || gd.linked_refs.length < 1) errors.push(`${gl}: R3 linked_refs must have at least 1 reference`);
    const items = Array.isArray(gd?.items) ? gd.items : [];
    if (items.length < 2 || items.length > 3) errors.push(`${gl}: R3 items must have 2-3 questions (got ${items.length})`);
    items.forEach((it, ii) => {
      const il = `${gl}.items[${ii}]`;
      if (it?.why_zh) checkUiLengthWarn(`${il}.why_zh`, it.why_zh, warnings, 120);
      if (it?.type === 'fix') {
        if (!it.wrong_en || !it.correct_en || it.wrong_en.trim() === it.correct_en.trim()) errors.push(`${il}: R3 fix requires wrong_en !== correct_en`);
        if (!it.error_span || !String(it.wrong_en || '').includes(String(it.error_span))) errors.push(`${il}: R3 fix error_span must appear verbatim in wrong_en`);
      } else if (it?.type === 'choose') {
        if (!String(it.stem_en || '').includes('___')) errors.push(`${il}: R3 choose stem_en must contain ___`);
        if (!Array.isArray(it.options) || it.options.length !== 4) errors.push(`${il}: R3 choose must have 4 options`);
        if (typeof it.answerIndex !== 'number' || it.answerIndex < 0 || it.answerIndex >= (it.options || []).length) errors.push(`${il}: R3 choose invalid answerIndex`);
      } else if (it?.type === 'rewrite') {
        if (!it.source_en || !it.target_pattern || !it.answer_en) errors.push(`${il}: R3 rewrite requires source_en, target_pattern, answer_en`);
      } else {
        errors.push(`${il}: R3 unknown drill type "${it?.type}"`);
      }
    });
  });
  for (const gid of union) {
    if (!covered.has(gid)) errors.push(`R3 grammar_drills missing union grammar_id ${gid}`);
  }
}

export function validateListening(l, idx, errors, warnings, opts = {}) {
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
      if (typeof cs.sound_hint !== 'string' || !cs.sound_hint.trim()) strictList.push(`${label}.connected_speech[${ci}]: sound_hint required`);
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

export function validateDrama(d, idx, errors, warnings, opts = {}) {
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

export function validateReviewHitsAndErrors(raw, seed, errors, warnings) {
  const reviewSet = new Set((seed?.reviewWords || []).map(normalizeKey).filter(Boolean));
  if (reviewSet.size > 0) {
    (raw.words || []).forEach((w, wi) => {
      const k = normalizeKey(w?.normKey || w?.word || '');
      if (k && reviewSet.has(k)) errors.push(`Words[${wi}](${w.word}): R6 reviewWord cannot be duplicated as today's new word`);
    });
  }
  const checkHits = (label, text, hits) => {
    (hits || []).forEach(h => {
      if (!hasInflectedPhrase(text, h)) errors.push(`${label}: R6 review_hit "${h}" not found (even inflected) in module text`);
    });
  };
  (raw.readings || []).forEach((r, i) => checkHits(`Reading[${i}]`, (r.sentences || []).map(s => (s.chunks || []).join(' ')).join(' '), r.review_hits));
  (raw.listenings || []).forEach((l, i) => checkHits(`Listening[${i}]`, (l.segments || []).map(s => s.text || '').join(' '), l.review_hits));
  (raw.dramas || []).forEach((d, i) => checkHits(`Drama[${i}]`, (d.dialogue || []).map(t => t.en || '').join(' '), d.review_hits));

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

export function validateStrategyFlash(r, idx, activeSeed, errors, warnings = []) {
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

export function checkWordDedupShrinkage(rawWords, existingNormKeys, errors, warnings, opts = {}) {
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
  if (!legacyPack && dropped.length > 0 && survived < 5) {
    errors.push(`Words: after cooling_ledger dedup only ${survived} unique new words remain (dropped duplicates: ${dropped.join(', ')}); replace duplicates so at least 8 unique words remain`);
  }
  return { survived, dropped };
}
