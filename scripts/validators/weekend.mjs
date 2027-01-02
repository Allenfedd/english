import {
  assert,
  checkDialogueOpeners,
  checkEstMinutesWarn,
  countWords,
  hasInflectedPhrase,
  loadRecentOpeners,
  normTextLoose,
  tokenOverlapRatio,
  validateStrategyQuestionMeta
} from './shared.mjs';

export function validateLongReading(lr, idx, errors, warnings = [], activeSeed = null) {
  const label = `LongReading[${idx}]`;
  assert(lr.examType === 'toeic_multi' || lr.examType === 'ielts_long', `${label}: invalid examType`, errors);
  assert(typeof lr.title === 'string' && lr.title.trim(), `${label}: missing title`, errors);
  assert(Array.isArray(lr.passages) && lr.passages.length > 0, `${label}: passages required`, errors);
  assert(Array.isArray(lr.questions) && lr.questions.length > 0, `${label}: questions required`, errors);

  const passageTexts = (lr.passages || []).map(p => (p.paragraphs || []).join(' '));
  const fullText = passageTexts.join(' ');
  const totalWords = countWords(fullText);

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

export function validateLongListening(ll, idx, errors, warnings = [], activeSeed = null, opts = {}) {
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

export function validateWeekendPack(raw, dateStr, wkSeed, errors, warnings, opts = {}) {
  const { skipOpenerCheck = false, legacyPack = false } = opts;
  const longReadings = Array.isArray(raw.longReadings) ? raw.longReadings : [];
  const longListenings = Array.isArray(raw.longListenings) ? raw.longListenings : [];
  assert(longReadings.length >= 1 || longListenings.length >= 1, 'At least 1 longReading or longListening required for weekend pack', errors);

  const wkOpeners = loadRecentOpeners(dateStr, 5);
  longReadings.forEach((lr, i) => validateLongReading(lr, i, errors, warnings, wkSeed));
  longListenings.forEach((ll, i) => {
    validateLongListening(ll, i, errors, warnings, wkSeed, { legacyPack });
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
      if (ov >= 0.8) warnings.push(`⚠️ 週末題幹高度重複 (${Math.round(ov * 100)}%): ${wkAllPrompts[a].id} vs ${wkAllPrompts[b].id}`);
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
    if (c0 === 0 || c3 === 0) warnings.push(`⚠️ 週末 4 選 1 選擇題: ${wkMc4Idxs.length} 題出現極端偏移（A=${c0}, D=${c3}），建議洗牌選項`);
  }
}
