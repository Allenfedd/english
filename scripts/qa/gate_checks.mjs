#!/usr/bin/env node
/**
 * Pure deterministic anti-mislearning check rules for linguistic_gate.mjs.
 * Separates 100%-certain HARD_FAIL checks from contextual WARN checks.
 */
import { stripHtml, tokenOverlapRatio, normSentence, extractAllBuckets } from './gate_buckets.mjs';

export { stripHtml, tokenOverlapRatio, extractAllBuckets };

const UK_US_PAIRS = [
  ['litre', 'liter'], ['litres', 'liters'],
  ['centre', 'center'], ['centres', 'centers'],
  ['metre', 'meter'], ['metres', 'meters'],
  ['colour', 'color'], ['colours', 'colors'],
  ['favour', 'favor'], ['favours', 'favors'], ['favourite', 'favorite'],
  ['behaviour', 'behavior'], ['behaviours', 'behaviors'],
  ['labour', 'labor'], ['neighbour', 'neighbor'], ['neighbours', 'neighbors'],
  ['honour', 'honor'], ['humour', 'humor'], ['flavour', 'flavor'],
  ['instalment', 'installment'], ['instalments', 'installments'],
  ['organise', 'organize'], ['organised', 'organized'], ['organising', 'organizing'], ['organisation', 'organization'],
  ['realise', 'realize'], ['realised', 'realized'], ['realising', 'realizing'],
  ['recognise', 'recognize'], ['recognised', 'recognized'],
  ['prioritise', 'prioritize'], ['prioritised', 'prioritized'],
  ['minimise', 'minimize'], ['maximise', 'maximize'],
  ['analyse', 'analyze'], ['analysed', 'analyzed'],
  ['cancelled', 'canceled'], ['cancelling', 'canceling'],
  ['travelled', 'traveled'], ['travelling', 'traveling'], ['traveller', 'traveler'],
  ['labelled', 'labeled'], ['modelling', 'modeling'],
  ['defence', 'defense'], ['licence', 'license'], ['offence', 'offense'],
  ['catalogue', 'catalog'], ['dialogue', 'dialog'],
  ['grey', 'gray'], ['tyre', 'tire'],
  ['apologise', 'apologize'], ['criticise', 'criticize'], ['emphasise', 'emphasize']
];

const KNOWN_ACRONYMS = new Set([
  'US', 'UK', 'AU', 'NZ', 'IE', 'IN', 'CA', 'ZA', 'IPA', 'MRT',
  'TOEIC', 'IELTS', 'KPI', 'CEO', 'HR', 'IT', 'AI', 'OK', 'TV', 'ID', 'PM', 'AM'
]);

export function checkBalancedHtml(allStrings, hardFails) {
  const tags = ['mark', 'b', 'strong', 'em', 'code'];
  for (const { path: p, raw } of allStrings) {
    if (!raw.includes('<')) continue;
    for (const tag of tags) {
      const opens = (raw.match(new RegExp(`<${tag}(?:\\s[^>]*)?>`, 'gi')) || []).length;
      const closes = (raw.match(new RegExp(`</${tag}>`, 'gi')) || []).length;
      if (opens !== closes) {
        hardFails.push({
          rule: 'UNBALANCED_HTML',
          severity: 'error',
          path: p,
          message: `未閉合的 HTML 標籤 <${tag}>（開 ${opens} / 關 ${closes}）`
        });
      }
    }
  }
}

export function checkEdgeTtsEnOnly(cleanBucket, hardFails) {
  const CJK_RE = /[\u4e00-\u9fff]/;
  for (const item of cleanBucket) {
    if (!item.ttsEnOnly) continue;
    if (CJK_RE.test(item.text)) {
      hardFails.push({
        rule: 'EDGE_TTS_CJK_IN_EN',
        severity: 'error',
        path: item.path,
        message: `Edge TTS 純英文欄混入中文字符："${item.text.slice(0, 80)}"`
      });
    }
  }
}

export function checkSchema(data, kind, opts, hardFails, warnings) {
  const part = opts.part || 'all';
  if (kind === 'rw') {
    if (part === 'all' || part === 'grammar') {
      const grammar = Array.isArray(data?.grammar) ? data.grammar : [];
      if (opts.isWeekend && grammar.length < 2) {
        warnings.push({ rule: 'WEEKEND_GRAMMAR_COUNT', severity: 'warn', path: 'grammar', message: `週末讀寫講義 grammar 僅有 ${grammar.length} 個節點（建議至少 2–3 個）` });
      }
      grammar.forEach((g, gi) => {
        (g?.extraExamples || []).forEach((ex, ei) => {
          if (!ex || typeof ex !== 'object' || !ex.en || !ex.zh || !String(ex.en).includes('<mark>')) {
            hardFails.push({ rule: 'SCHEMA_GRAMMAR_EXAMPLE', severity: 'error', path: `grammar[${gi}].extraExamples[${ei}]`, message: `grammar[${gi}] (${g?.code || '?'}) extraExamples[${ei}] 須為物件含 en(<mark>)/zh` });
          }
        });
      });
    }
    if (part === 'all' || part === 'rw') {
      const vocabWordsSet = new Set();
      (data?.vocab || []).forEach((grp, ti) => {
        (grp?.words || []).forEach((w, wi) => {
          if (w?.word) vocabWordsSet.add(String(w.word).trim().toLowerCase());
          const miss = ['word', 'meta', 'sourceTag', 'family', 'ex', 'exZh'].filter(k => !w?.[k]);
          if (miss.length) {
            hardFails.push({ rule: 'SCHEMA_VOCAB_FIELD', severity: 'error', path: `vocab[${ti}].words[${wi}]`, message: `單字 (${w?.word || '?'}) 缺少必填欄位：${miss.join('/')}` });
          } else if (!String(w.ex).includes('<mark>')) {
            hardFails.push({ rule: 'SCHEMA_VOCAB_MARK', severity: 'error', path: `vocab[${ti}].words[${wi}].ex`, message: `單字 (${w.word}) 例句 ex 缺少 <mark>` });
          }
        });
        (grp?.pitfalls || []).forEach((p, pi) => {
          if (typeof p !== 'string') hardFails.push({ rule: 'SCHEMA_PITFALL_TYPE', severity: 'error', path: `vocab[${ti}].pitfalls[${pi}]`, message: 'pitfalls 項目須為字串（物件會顯示 [object Object]）' });
        });
        (grp?.nuances || []).forEach((n, ni) => {
          if (typeof n !== 'string') hardFails.push({ rule: 'SCHEMA_NUANCE_TYPE', severity: 'error', path: `vocab[${ti}].nuances[${ni}]`, message: 'nuances 項目須為字串（物件會顯示 [object Object]）' });
        });
      });

      (data?.reading || []).forEach((r, ri) => {
        const base = `reading[${ri}]`;
        if (r?.prompt !== undefined && r?.prompt !== null) {
          if (typeof r.prompt !== 'object' || Array.isArray(r.prompt) || !r.prompt.question || !r.prompt.dailySample || !r.prompt.examSample) {
            hardFails.push({ rule: 'SCHEMA_PROMPT_OBJ', severity: 'error', path: `${base}.prompt`, message: 'reading.prompt 須為物件且含 question/dailySample/examSample' });
          }
        }
        (r?.blockerGloss || []).forEach((bg, bi) => {
          const bw = String(bg?.word || '').trim().toLowerCase();
          if (bw && vocabWordsSet.has(bw)) {
            hardFails.push({ rule: 'BLOCKER_DUP_VOCAB', severity: 'error', path: `${base}.blockerGloss[${bi}]`, message: `卡句詞 "${bg.word}" 與 PART 02 核心單字重複` });
          }
        });
        const heavySet = new Set((r?.xray || []).map(x => normSentence(x?.sentence)));
        (r?.microXray || []).forEach((mx, mi) => {
          const ms = normSentence(mx?.sentence);
          if (ms && heavySet.has(ms)) {
            hardFails.push({ rule: 'MICRO_XRAY_DUP_HEAVY', severity: 'error', path: `${base}.microXray[${mi}]`, message: `輕量拆骨 microXray[${mi}] 與重型 xray 句子重複` });
          }
        });
      });
    }
  } else if (kind === 'speaking') {
    (data?.scripts || []).forEach((sc, si) => {
      if (sc?.isMonologue && Array.isArray(sc.lines) && sc.lines.length >= 2) {
        const spCount = sc.lines.filter(ln => String(ln?.signpost || '').trim().length > 0).length;
        if (spCount < 2) {
          hardFails.push({ rule: 'SCHEMA_MONOLOGUE_SIGNPOST', severity: 'error', path: `scripts[${si}]`, message: `多段長獨白至少須標註 2 處 signpost（目前 ${spCount}）` });
        }
      }
    });
    const rules = data?.pronunciationLab?.rules;
    if (Array.isArray(rules)) {
      rules.forEach((r, i) => {
        if (!r || !r.name || !r.explanation || !r.example) {
          hardFails.push({ rule: 'SCHEMA_PRON_RULE', severity: 'error', path: `pronunciationLab.rules[${i}]`, message: '缺少 name/explanation/example' });
        }
      });
    }
    (data?.accentRadar || []).forEach((item, i) => {
      const hasArr = Array.isArray(item?.accents) && item.accents.length > 0;
      const hasFlat = ['us', 'uk', 'au', 'nz', 'ie'].some(k => Boolean(item?.[k]));
      if (!hasArr && !hasFlat) {
        hardFails.push({ rule: 'SCHEMA_ACCENT_RADAR', severity: 'error', path: `accentRadar[${i}]`, message: 'accents 須為陣列或頂層 us/uk/au/nz/ie' });
      }
    });
    const app = data?.appendix || {};
    if (Array.isArray(app.shadowingChecklist) && app.shadowingChecklist.length < 4) {
      hardFails.push({ rule: 'SCHEMA_SHADOWING_CHECKLIST', severity: 'error', path: 'appendix.shadowingChecklist', message: `shadowingChecklist 至少須 4 項（目前 ${app.shadowingChecklist.length}）` });
    }
    (app.quickDrills || []).forEach((q, i) => {
      if (!q || typeof q !== 'object' || !q.zh || !q.en) hardFails.push({ rule: 'SCHEMA_QUICK_DRILL', severity: 'error', path: `appendix.quickDrills[${i}]`, message: '須為物件含 zh/en' });
    });
    (app.rapidReplies || []).forEach((r, i) => {
      if (!r || typeof r !== 'object' || !r.prompt_en || !r.reply_en) hardFails.push({ rule: 'SCHEMA_RAPID_REPLY', severity: 'error', path: `appendix.rapidReplies[${i}]`, message: '缺少 prompt_en 或 reply_en' });
    });
    (app.qaBank || []).forEach((q, i) => {
      if (!q || typeof q !== 'object' || !q.question || !q.dailySample || !q.examSample) hardFails.push({ rule: 'SCHEMA_QA_BANK', severity: 'error', path: `appendix.qaBank[${i}]`, message: '缺少 question/dailySample/examSample' });
    });
    if (app.ieltsNotes && !Array.isArray(app.ieltsNotes) && typeof app.ieltsNotes !== 'string') {
      hardFails.push({ rule: 'SCHEMA_IELTS_NOTES', severity: 'error', path: 'appendix.ieltsNotes', message: 'ieltsNotes 須為字串陣列' });
    }
  }
}

function resolveChoiceAnswer(qObj) {
  let ans = String(qObj?.answer ?? qObj?.ans ?? '').trim();
  const opts = Array.isArray(qObj?.options || qObj?.opts) ? (qObj.options || qObj.opts) : [];
  if (/^[A-D]$/i.test(ans) && opts.length) {
    const idx = ans.toUpperCase().charCodeAt(0) - 65;
    if (opts[idx]) ans = String(opts[idx]);
  }
  return ans.replace(/^[A-D]\s*[).:\-]\s*/i, '').trim();
}

export function checkDropInSubstitution(data, guard, hardFails) {
  const blanks = [];
  (data?.appendix?.grammar || []).forEach((q, i) => {
    if (q?.q && /_{2,}/.test(q.q)) blanks.push({ path: `appendix.grammar[${i}]`, stem: q.q, ans: resolveChoiceAnswer(q) });
  });
  (data?.appendix?.vocabCloze || []).forEach((q, i) => {
    const stem = q?.sentence || q?.q || '';
    if (stem && /_{2,}/.test(stem)) blanks.push({ path: `appendix.vocabCloze[${i}]`, stem, ans: resolveChoiceAnswer(q) });
  });
  (data?.grammar_drills || []).forEach((gd, gi) => {
    (gd?.items || []).forEach((it, ii) => {
      const stem = it?.q || it?.sentence || '';
      if (stem && /_{2,}/.test(stem)) blanks.push({ path: `grammar_drills[${gi}].items[${ii}]`, stem, ans: resolveChoiceAnswer(it) });
    });
  });

  for (const b of blanks) {
    if (!b.ans) {
      hardFails.push({ rule: 'DROPIN_EMPTY_ANSWER', severity: 'error', path: b.path, message: '填空題缺少有效答案可代回' });
      continue;
    }
    const filled = stripHtml(b.stem).replace(/_{2,}/, b.ans);
    const res = guard.scanText(filled, 'en_filled');
    for (const hf of res.hardFails) {
      hardFails.push({
        rule: `DROPIN_${hf.id}`,
        severity: 'error',
        path: b.path,
        message: `答案代回失敗（${hf.message}）："${filled.slice(0, 95)}"`
      });
    }
  }
}

export function checkSingleLocusDiff(data, wrongBucket, hardFails, warnings) {
  const pairs = [];
  (data?.grammar || []).forEach((g, gi) => {
    (g?.wrongRightPairs || []).forEach((p, pi) => pairs.push({ path: `grammar[${gi}].wrongRightPairs[${pi}]`, wrong: p?.wrong, right: p?.right }));
    (g?.detailChecks || []).forEach((d, di) => {
      if (d?.wrong && d?.right) pairs.push({ path: `grammar[${gi}].detailChecks[${di}]`, wrong: d.wrong, right: d.right });
    });
  });
  (data?.vocab || []).forEach((grp, gi) => {
    (grp?.words || []).forEach((w, wi) => {
      (w?.confusables || []).forEach((cf, ci) => {
        if (cf?.wrong_en && cf?.right_en) pairs.push({ path: `vocab[${gi}].words[${wi}].confusables[${ci}]`, wrong: cf.wrong_en, right: cf.right_en });
      });
    });
  });
  (data?.reading || []).forEach((r, ri) => {
    (r?.xray || []).forEach((x, xi) => {
      if (x?.avoidPair?.wrong && x?.avoidPair?.right) pairs.push({ path: `reading[${ri}].xray[${xi}].avoidPair`, wrong: x.avoidPair.wrong, right: x.avoidPair.right });
    });
  });

  for (const pr of pairs) {
    // Compare with punctuation intact so punctuation-only fixes (comma splice / appositive comma) aren't falsely flagged
    const wRaw = stripHtml(pr.wrong).toLowerCase();
    const rRaw = stripHtml(pr.right).toLowerCase();
    if (!wRaw || !rRaw) continue;
    if (wRaw === rRaw) {
      hardFails.push({ rule: 'IDENTICAL_WRONG_RIGHT', severity: 'error', path: pr.path, message: `錯句與正句完全相同："${stripHtml(pr.wrong).slice(0, 70)}"` });
      continue;
    }
    const wt = normSentence(pr.wrong).split(' ').filter(Boolean);
    const rt = normSentence(pr.right).split(' ').filter(Boolean);
    const wSet = new Set(wt);
    const rSet = new Set(rt);
    const symDiff = wt.filter(x => !rSet.has(x)).length + rt.filter(x => !wSet.has(x)).length;
    if (wt.length >= 6 && rt.length >= 6 && symDiff > 10) {
      warnings.push({ rule: 'MULTI_LOCUS_PAIR', severity: 'warn', path: pr.path, message: `錯正對照改動幅度過大（差異詞數 ${symDiff}），建議收斂為單一考點對比` });
    }
  }

  const WRONG_SPLICE_RE = /,\s+(?:do|does|did|are|is|was|were|can|will|would|have|has)\s+(?:you|he|she|they|we|I)\b/i;
  for (const item of (wrongBucket || [])) {
    if (WRONG_SPLICE_RE.test(item.text)) {
      warnings.push({ rule: 'AVOID_COMMA_SPLICE', severity: 'warn', path: item.path, message: `誤用示範句疑似偷渡逗號接問句次要硬傷："${item.text.slice(0, 70)}"` });
    }
  }
}

export function checkDialectSpelling(cleanBucket, warnings) {
  const byBucket = new Map();
  for (const item of cleanBucket) {
    const b = item.dialect || 'default';
    if (!byBucket.has(b)) byBucket.set(b, []);
    byBucket.get(b).push(item);
  }
  for (const [bucket, items] of byBucket.entries()) {
    const ukHits = new Set();
    const usHits = new Set();
    for (const item of items) {
      const low = item.text.toLowerCase();
      for (const [uk, us] of UK_US_PAIRS) {
        if (new RegExp(`\\b${uk}\\b`, 'i').test(low)) ukHits.add(uk);
        if (new RegExp(`\\b${us}\\b`, 'i').test(low)) usHits.add(us);
      }
    }
    if (ukHits.size > 0 && usHits.size > 0) {
      warnings.push({
        rule: 'SPELLING_MIX',
        severity: 'warn',
        path: `dialect:${bucket}`,
        message: `同語系桶（${bucket}）混用英美拼寫：UK=[${[...ukHits].slice(0, 5).join(', ')}] vs US=[${[...usHits].slice(0, 5).join(', ')}]`
      });
    }
  }
}

export function checkDeDuplicationAndRealism(data, kind, warnings) {
  const quizItems = [];
  (data?.appendix?.grammar || []).forEach((q, i) => quizItems.push({ path: `appendix.grammar[${i}]`, text: q?.q || '' }));
  (data?.appendix?.vocabCloze || []).forEach((q, i) => quizItems.push({ path: `appendix.vocabCloze[${i}]`, text: q?.sentence || '' }));
  (data?.appendix?.reading || []).forEach((r, ri) => (r?.items || []).forEach((q, qi) => quizItems.push({ path: `appendix.reading[${ri}].items[${qi}]`, text: q?.q || '' })));
  (data?.appendix?.listeningQuiz || []).forEach((q, i) => quizItems.push({ path: `appendix.listeningQuiz[${i}]`, text: q?.q || '' }));
  const validQuizzes = quizItems.filter(q => stripHtml(q.text).length >= 18);
  for (let i = 0; i < validQuizzes.length; i++) {
    for (let j = i + 1; j < validQuizzes.length; j++) {
      const ov = tokenOverlapRatio(validQuizzes[i].text, validQuizzes[j].text);
      if (ov >= 0.65) {
        warnings.push({
          rule: 'DUPLICATE_QUESTION',
          severity: 'warn',
          path: `${validQuizzes[i].path} <-> ${validQuizzes[j].path}`,
          message: `附錄題幹高度重複（實詞重疊 ${Math.round(ov * 100)}%）："${stripHtml(validQuizzes[i].text).slice(0, 55)}"`
        });
      }
    }
  }

  (data?.grammar || []).forEach((g, gi) => {
    const base = `grammar[${gi}](${g?.code || ''})`;
    const formulas = Array.isArray(g?.formulas) ? g.formulas : [];
    const bullets = Array.isArray(g?.coreBullets) ? g.coreBullets : [];
    if (formulas.length >= 3 && bullets.length < 3) {
      warnings.push({ rule: 'CORE_BULLETS_FORMULA_GAP', severity: 'warn', path: base, message: `formulas 有 ${formulas.length} 條但 coreBullets 僅 ${bullets.length} 條` });
    }
    if (g?.contrast) {
      const rows = Array.isArray(g.contrast.rows) ? g.contrast.rows : [];
      if (rows.length < 2 || rows.length > 5) {
        warnings.push({ rule: 'CONTRAST_ROW_COUNT', severity: 'warn', path: `${base}.contrast`, message: `易混對比表列數 (${rows.length}) 超出建議 2–5 列` });
      }
      const title = String(g.contrast.title || '');
      if (/[\/]|\bvs\.?\b/i.test(title)) {
        const toks = (title.match(/\b[a-z]{3,}\b/gi) || []).map(t => t.toLowerCase()).filter(t => !['the', 'and', 'for', 'with', 'use', 'used', 'using'].includes(t));
        const rowText = rows.map(r => `${r?.item || ''} ${r?.a || ''}`).join(' ').toLowerCase();
        const missing = [...new Set(toks)].filter(tok => !rowText.includes(tok));
        if (missing.length) {
          warnings.push({ rule: 'CONTRAST_TITLE_MISMATCH', severity: 'warn', path: `${base}.contrast.title`, message: `標題提到 [${missing.join(', ')}]，但對比表前兩欄未對應` });
        }
      }
    }
    const wrSet = new Set((g?.wrongRightPairs || []).map(p => normSentence(p?.wrong)).filter(Boolean));
    (g?.detailChecks || []).forEach((dc, di) => {
      if (!dc?.wrong && !dc?.right) {
        warnings.push({ rule: 'THIN_DETAIL_CHECK', severity: 'warn', path: `${base}.detailChecks[${di}]`, message: '寫作細節檢查缺乏 wrong/right 改寫對照句' });
      } else if (dc?.wrong && wrSet.has(normSentence(dc.wrong))) {
        warnings.push({ rule: 'DUP_DETAIL_VS_WRONGRIGHT', severity: 'warn', path: `${base}.detailChecks[${di}]`, message: 'detailChecks 例句與 wrongRightPairs 重複，建議提供不同切角' });
      }
    });
  });

  if (kind === 'rw') {
    (data?.vocab || []).forEach((grp, gi) => {
      const confPairs = [];
      (grp?.words || []).forEach(w => {
        (w?.confusables || []).forEach(cf => {
          if (w?.word && cf?.word) confPairs.push([String(w.word).toLowerCase(), String(cf.word).toLowerCase()]);
        });
      });
      const checkDup = (arr, field) => {
        (arr || []).forEach((txt, idx) => {
          if (typeof txt !== 'string') return;
          const low = txt.toLowerCase();
          for (const [w1, w2] of confPairs) {
            if (low.includes(w1) && low.includes(w2)) {
              warnings.push({ rule: 'DUP_PITFALL_CONFUSABLE', severity: 'warn', path: `vocab[${gi}].${field}[${idx}]`, message: `${field} 重複出現單字卡已有之易混詞對 (${w1} vs ${w2})，建議省略或改寫跨字陷阱` });
              break;
            }
          }
        });
      };
      checkDup(grp?.pitfalls, 'pitfalls');
      checkDup(grp?.nuances, 'nuances');
    });
  }

  if (kind === 'speaking') {
    const hasStress = (raw) => {
      const s = String(raw || '');
      if (/\*\*[^*]+\*\*|<b>[^<]+<\/b>|<mark>[^<]+<\/mark>|ˈ|<u>[^<]+<\/u>/i.test(s)) return true;
      return (s.match(/\b[A-Z]{2,}\b/g) || []).some(w => !KNOWN_ACRONYMS.has(w));
    };
    (data?.scripts || []).forEach((sc, si) => {
      (sc?.lines || []).forEach((ln, li) => {
        if (ln?.toneNote && !hasStress(ln.toneNote)) {
          warnings.push({ rule: 'MISSING_STRESS_MARK', severity: 'warn', path: `scripts[${si}].lines[${li}].toneNote`, message: '語氣與重音欄未見明確重音標記（建議用 **粗體**、全大寫詞或 ˈ）' });
        }
        const av = String(ln?.avoid || '');
        if (av.includes('✗') && !/[（(][^）)]{3,}[）)]/.test(av)) {
          warnings.push({ rule: 'AVOID_NO_REASON', severity: 'warn', path: `scripts[${si}].lines[${li}].avoid`, message: '避開直譯欄有 ✗ 錯句但未用括號說明錯因' });
        }
      });
    });

    const patternText = (data?.patternLab || []).flatMap(p => [p?.name || '', p?.formula || '', ...(p?.drills || []).map(d => d?.en || '')]).join(' ').toLowerCase();
    (data?.speakingUpgrades || []).forEach((u, ui) => {
      const marks = (String(u?.better || '').match(/<mark>([^<]+)<\/mark>/gi) || []).map(m => stripHtml(m).toLowerCase()).filter(s => s.length >= 6);
      if (marks.some(mk => patternText.includes(mk))) {
        warnings.push({ rule: 'DUP_UPGRADE_PATTERN', severity: 'warn', path: `speakingUpgrades[${ui}]`, message: `口說升級表達 "${marks[0]}" 與 patternLab 骨架重複，建議收錄不同切角` });
      }
    });

    (data?.adaptationCards || []).forEach((ac, ai) => {
      const title = `${ac?.title || ''} ${ac?.prompt || ''}`;
      if (/60\s*秒|1\s*分鐘|one\s+minute/i.test(title)) {
        const lastStep = stripHtml((ac?.steps || []).slice(-1)[0] || '');
        const wc = (lastStep.match(/\b[A-Za-z']+\b/g) || []).length;
        if (wc > 0 && wc < 80) {
          warnings.push({ rule: 'DURATION_WORD_MISMATCH', severity: 'warn', path: `adaptationCards[${ai}]`, message: `標示 60 秒口說但 Step 3 僅約 ${wc} 字（實際約 ${Math.round(wc / 2.2)} 秒），請調整秒數標示或補實內容` });
        }
      }
    });
  }
}

export function checkPackCompleteness(handoutData, packData, kind, isWeekend, hardFails, warnings) {
  if (!packData) return;
  if (kind === 'rw') {
    const vocabCnt = (handoutData?.vocab || []).reduce((a, g) => a + (g?.words?.length || 0), 0);
    if (vocabCnt < 5) warnings.push({ rule: 'COMPLETENESS_LOW_VOCAB', severity: 'warn', path: 'vocab', message: `單字數偏少 (${vocabCnt} < 5)` });
    const xrayCnt = (handoutData?.reading || []).reduce((a, r) => a + (r?.xray?.length || 0), 0);
    const minXray = isWeekend ? 3 : 2;
    if (xrayCnt < minXray) warnings.push({ rule: 'COMPLETENESS_LOW_XRAY', severity: 'warn', path: 'reading', message: `重型 X-Ray 句數偏少 (${xrayCnt} < ${minXray})` });
    const blobQs = Object.entries(packData._idbBlobs || {})
      .filter(([k]) => k.includes('hist_reading'))
      .reduce((a, [, v]) => a + (v?.questions?.length || 0), 0);
    const histQs = (packData.recentHistory?.reading || []).reduce((a, r) => a + (r?.data?.questions?.length || 0), 0);
    const packRQs = blobQs || histQs;
    const handoutRQs = (handoutData?.appendix?.reading || []).reduce((a, r) => a + (r?.items?.length || 0), 0);
    if (packRQs > 0 && handoutRQs < packRQs) {
      hardFails.push({ rule: 'MISSING_READING_QUIZ', severity: 'error', path: 'appendix.reading', message: `附錄閱讀題漏收 (${handoutRQs}/${packRQs})` });
    }
  } else if (kind === 'speaking') {
    const packLQs = (packData.recentHistory?.listening || []).reduce((a, l) => {
      const d = l?.data || {};
      if (Array.isArray(d.sets)) return a + d.sets.reduce((s, st) => s + (st?.questions?.length || 0), 0);
      return a + (d.toeic_questions?.length || 0);
    }, 0);
    const handoutLQs = (handoutData?.appendix?.listeningQuiz || []).length;
    if (packLQs > 0 && handoutLQs < packLQs) {
      hardFails.push({ rule: 'MISSING_LISTENING_QUIZ', severity: 'error', path: 'appendix.listeningQuiz', message: `附錄聽力題漏收 (${handoutLQs}/${packLQs})` });
    }
  }
}
