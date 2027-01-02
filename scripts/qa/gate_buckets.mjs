#!/usr/bin/env node
/**
 * Full-section bucket extractor and text normalization helpers for linguistic_gate.mjs.
 * Separates clean English teaching/content sentences, intentional wrong examples,
 * English-only TTS slots, and Chinese explanation buckets across packs and handouts.
 */

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'to', 'of', 'in', 'on', 'at', 'for', 'with', 'by', 'from', 'as', 'into',
  'that', 'this', 'these', 'those', 'it', 'its', 'they', 'their', 'we', 'our',
  'you', 'your', 'i', 'my', 'he', 'his', 'she', 'her', 'and', 'or', 'but',
  'not', 'no', 'so', 'if', 'when', 'while', 'which', 'who', 'what', 'how',
  'do', 'does', 'did', 'has', 'have', 'had', 'will', 'would', 'can', 'could',
  'should', 'may', 'might', 'must', 'about', 'up', 'out', 'all', 'more', 'most'
]);

export function stripHtml(s) {
  return String(s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

export function contentTokens(text) {
  const words = stripHtml(text).toLowerCase().match(/[a-z]{3,}/g) || [];
  return [...new Set(words.filter(w => !STOPWORDS.has(w)))];
}

export function tokenOverlapRatio(a, b) {
  const ta = contentTokens(a);
  const tb = new Set(contentTokens(b));
  if (!ta.length || !tb.size) return 0;
  let hit = 0;
  for (const w of ta) if (tb.has(w)) hit++;
  return hit / Math.min(ta.length, tb.size);
}

export function normSentence(s) {
  return stripHtml(s).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function inferDialectBucket(accentOrCode) {
  const s = String(accentOrCode || '').toLowerCase();
  if (/(?:en-gb|en-au|en-nz|en-ie|\buk\b|\bau\b|\bnz\b|\bie\b|british|australian|london|sydney|melbourne|irish|scottish)/i.test(s)) {
    return 'uk_au';
  }
  if (/(?:en-us|en-ca|\bus\b|\bca\b|american|canadian)/i.test(s)) return 'us';
  return 'default';
}

export function extractAllBuckets(data, kind = 'rw') {
  const cleanBucket = [];
  const wrongBucket = [];
  const zhBucket = [];
  const allStrings = [];

  const pushClean = (p, raw, dialect = 'default', ttsEnOnly = false) => {
    const s = stripHtml(raw);
    if (s && /[A-Za-z]/.test(s)) cleanBucket.push({ path: p, text: s, raw: String(raw || ''), dialect, ttsEnOnly });
    if (typeof raw === 'string' && raw.trim()) allStrings.push({ path: p, raw });
  };
  const pushWrong = (p, raw) => {
    const s = stripHtml(raw);
    if (s && /[A-Za-z]/.test(s)) wrongBucket.push({ path: p, text: s });
    if (typeof raw === 'string' && raw.trim()) allStrings.push({ path: p, raw });
  };
  const pushZh = (p, raw) => {
    const s = stripHtml(raw);
    if (s) zhBucket.push({ path: p, text: s, raw: String(raw || '') });
    if (typeof raw === 'string' && raw.trim()) allStrings.push({ path: p, raw });
  };

  if (kind === 'pack') {
    const articles = data?.reading?.articles || (data?.recentHistory?.reading || []).map(r => r?.data || r);
    (articles || []).forEach((a, ai) => {
      const base = `reading[${ai}]`;
      const paras = Array.isArray(a?.documents)
        ? a.documents.flatMap(d => d?.paragraphs || [])
        : (a?.paragraphs || []);
      paras.forEach((p, pi) => {
        if (typeof p === 'string') pushClean(`${base}.p[${pi}]`, p, 'default', true);
        else {
          pushClean(`${base}.p[${pi}].en`, p?.en || (p?.sentences || []).map(s => (s?.chunks || []).join(' ') || s?.en || '').join(' '), 'default', true);
          pushZh(`${base}.p[${pi}].zh`, p?.zh);
        }
      });
      (a?.xray_highlights || []).forEach((x, xi) => {
        pushClean(`${base}.xray[${xi}].en`, x?.en || x?.sentence);
        pushZh(`${base}.xray[${xi}].note_zh`, x?.note_zh);
      });
    });

    const listenItems = data?.listening?.items || (data?.recentHistory?.listening || []).map(l => l?.data || l);
    (listenItems || []).forEach((l, li) => {
      const base = `listening[${li}]`;
      const speakers = l?.speakers || l?.cast || [];
      const spkDialect = new Map();
      (Array.isArray(speakers) ? speakers : []).forEach(sp => {
        const key = String(sp?.id || sp?.name || '').toLowerCase();
        if (key) spkDialect.set(key, inferDialectBucket(`${sp?.accent || ''} ${sp?.voice || ''} ${sp?.lang || ''}`));
      });
      const defaultDial = inferDialectBucket(l?.accent || l?.region);
      const lines = l?.dialogue || l?.transcript || (l?.sets || []).flatMap(st => st?.dialogue || st?.lines || []);
      (lines || []).forEach((ln, idx) => {
        const dial = spkDialect.get(String(ln?.speaker || ln?.role || '').toLowerCase()) || defaultDial;
        pushClean(`${base}.lines[${idx}].en`, ln?.en || ln?.text, dial, true);
        pushZh(`${base}.lines[${idx}].zh`, ln?.zh);
      });
    });

    const dramaItems = data?.drama?.episodes || (data?.drama ? [data.drama] : []);
    dramaItems.forEach((dr, di) => {
      (dr?.scenes || []).forEach((sc, si) => {
        (sc?.dialogue || sc?.lines || []).forEach((ln, li) => {
          pushClean(`drama[${di}].scenes[${si}].lines[${li}].en`, ln?.en || ln?.text, 'default', true);
          pushZh(`drama[${di}].scenes[${si}].lines[${li}].zh`, ln?.zh);
        });
      });
    });

    (data?.words || []).forEach((w, wi) => {
      const base = `words[${wi}](${w?.word || ''})`;
      pushClean(`${base}.example`, w?.example || w?.ex, 'default', true);
      pushZh(`${base}.zh`, w?.zh);
      (w?.confusables || []).forEach((cf, ci) => {
        pushWrong(`${base}.confusables[${ci}].wrong_en`, cf?.wrong_en);
        pushClean(`${base}.confusables[${ci}].right_en`, cf?.right_en);
        pushZh(`${base}.confusables[${ci}].diff_zh`, cf?.diff_zh);
      });
    });

    (data?.grammar_drills || []).forEach((gd, gi) => {
      (gd?.items || []).forEach((it, ii) => {
        pushZh(`grammar_drills[${gi}].items[${ii}].explain`, it?.explain || it?.tip);
      });
    });
    return { cleanBucket, wrongBucket, zhBucket, allStrings };
  }

  (data?.grammar || []).forEach((g, gi) => {
    const base = `grammar[${gi}](${g?.code || ''})`;
    pushZh(`${base}.core`, g?.core);
    pushZh(`${base}.whenToUse`, g?.whenToUse);
    (g?.coreBullets || []).forEach((b, bi) => pushZh(`${base}.coreBullets[${bi}]`, b));
    (g?.forms || []).forEach((fm, fi) => {
      pushZh(`${base}.forms[${fi}].use`, fm?.use || fm?.note);
      if (fm?.ex || fm?.example) pushClean(`${base}.forms[${fi}].ex`, fm.ex || fm.example);
    });
    (g?.extraExamples || []).forEach((ex, ei) => {
      pushClean(`${base}.extraExamples[${ei}].en`, typeof ex === 'string' ? ex : ex?.en, 'default', true);
      if (ex?.zh) pushZh(`${base}.extraExamples[${ei}].zh`, ex.zh);
    });
    (g?.wrongRightPairs || []).forEach((pr, pi) => {
      pushWrong(`${base}.wrongRightPairs[${pi}].wrong`, pr?.wrong);
      pushClean(`${base}.wrongRightPairs[${pi}].right`, pr?.right);
      pushZh(`${base}.wrongRightPairs[${pi}].blindspot`, pr?.blindspot);
    });
    (g?.detailChecks || []).forEach((dc, di) => {
      pushZh(`${base}.detailChecks[${di}].point`, dc?.point || dc?.tip || dc?.title);
      if (dc?.wrong) pushWrong(`${base}.detailChecks[${di}].wrong`, dc.wrong);
      if (dc?.right) pushClean(`${base}.detailChecks[${di}].right`, dc.right);
    });
  });

  (data?.vocab || []).forEach((grp, gi) => {
    (grp?.words || []).forEach((w, wi) => {
      const base = `vocab[${gi}].words[${wi}](${w?.word || ''})`;
      pushClean(`${base}.ex`, w?.ex, 'default', true);
      pushZh(`${base}.exZh`, w?.exZh);
      pushZh(`${base}.zh`, w?.zh);
      if (w?.colloc) pushClean(`${base}.colloc`, w.colloc);
      (w?.confusables || []).forEach((cf, ci) => {
        pushWrong(`${base}.confusables[${ci}].wrong_en`, cf?.wrong_en);
        pushClean(`${base}.confusables[${ci}].right_en`, cf?.right_en);
        pushZh(`${base}.confusables[${ci}].diff_zh`, cf?.diff_zh);
      });
    });
    (grp?.pitfalls || []).forEach((p, pi) => { if (typeof p === 'string') pushZh(`vocab[${gi}].pitfalls[${pi}]`, p); });
    (grp?.nuances || []).forEach((n, ni) => { if (typeof n === 'string') pushZh(`vocab[${gi}].nuances[${ni}]`, n); });
  });

  (data?.reading || []).forEach((r, ri) => {
    const base = `reading[${ri}](${r?.id || ''})`;
    const dial = inferDialectBucket((r?.meta || []).join(' '));
    const paras = Array.isArray(r?.documents)
      ? r.documents.flatMap(d => d?.paragraphs || [])
      : (r?.paragraphs || []);
    paras.forEach((p, pi) => {
      pushZh(`${base}.p${pi + 1}.zh`, p?.zh);
      (p?.sentences || []).forEach((s, si) => {
        const txt = Array.isArray(s?.chunks) ? s.chunks.join(' ') : (s?.en || '');
        pushClean(`${base}.p${pi + 1}.s${si + 1}`, txt, dial, true);
      });
    });
    (r?.xray || []).forEach((x, xi) => {
      pushClean(`${base}.xray[${xi}].sentence`, x?.sentence, dial, true);
      if (x?.trunk) pushClean(`${base}.xray[${xi}].trunk`, x.trunk, dial, true);
      if (x?.avoidPair?.wrong) pushWrong(`${base}.xray[${xi}].avoidPair.wrong`, x.avoidPair.wrong);
      if (x?.avoidPair?.right) pushClean(`${base}.xray[${xi}].avoidPair.right`, x.avoidPair.right, dial);
      (x?.examples || []).forEach((ex, ei) => {
        pushClean(`${base}.xray[${xi}].examples[${ei}].en`, typeof ex === 'string' ? ex : ex?.en, dial, true);
        if (ex?.zh) pushZh(`${base}.xray[${xi}].examples[${ei}].zh`, ex.zh);
      });
    });
    (r?.microXray || []).forEach((mx, mi) => {
      pushClean(`${base}.microXray[${mi}].sentence`, mx?.sentence, dial, true);
      if (mx?.trunk) pushClean(`${base}.microXray[${mi}].trunk`, mx.trunk, dial, true);
      pushZh(`${base}.microXray[${mi}].tutorNote`, mx?.tutorNote);
      pushZh(`${base}.microXray[${mi}].zh`, mx?.zh);
    });
    (r?.recallDrills || []).forEach((rd, rdi) => {
      pushClean(`${base}.recallDrills[${rdi}].answer_en`, rd?.answer_en, dial, true);
      pushZh(`${base}.recallDrills[${rdi}].prompt_zh`, rd?.prompt_zh);
    });
    if (r?.writingTask?.b1) pushClean(`${base}.writingTask.b1`, r.writingTask.b1, dial, true);
    if (r?.writingTask?.c1) pushClean(`${base}.writingTask.c1`, r.writingTask.c1, dial, true);
    if (r?.writingTask?.upgradeTip) pushZh(`${base}.writingTask.upgradeTip`, r.writingTask.upgradeTip);
    if (r?.prompt?.dailySample) pushClean(`${base}.prompt.dailySample`, r.prompt.dailySample, dial, true);
    if (r?.prompt?.examSample) pushClean(`${base}.prompt.examSample`, r.prompt.examSample, dial, true);
    if (r?.prompt?.avoid) pushWrong(`${base}.prompt.avoid`, r.prompt.avoid);
  });

  (data?.scripts || []).forEach((sc, si) => {
    const base = `scripts[${si}]`;
    const scDial = inferDialectBucket(`${sc?.accent || ''} ${sc?.title || ''} ${(sc?.meta || []).join(' ')}`);
    (sc?.lines || []).forEach((ln, li) => {
      const lnDial = ln?.accent ? inferDialectBucket(ln.accent) : scDial;
      pushClean(`${base}.lines[${li}].en`, ln?.en, lnDial, true);
      pushZh(`${base}.lines[${li}].zh`, ln?.zh);
      pushZh(`${base}.lines[${li}].tutorPoint`, ln?.tutorPoint);
      if (ln?.avoid) {
        const mWrong = String(ln.avoid).match(/✗\s*([^→\n]+)/);
        if (mWrong) pushWrong(`${base}.lines[${li}].avoid(✗)`, mWrong[1]);
        const mRight = String(ln.avoid).match(/✓\s*([^\n(（]+)/);
        if (mRight) pushClean(`${base}.lines[${li}].avoid(✓)`, mRight[1], lnDial);
      }
    });
  });

  (data?.patternLab || []).forEach((pl, pi) => {
    (pl?.drills || []).forEach((dr, di) => {
      pushClean(`patternLab[${pi}].drills[${di}].en`, dr?.en, 'default', true);
      pushZh(`patternLab[${pi}].drills[${di}].zh`, dr?.zh);
    });
  });
  (data?.speakingUpgrades || []).forEach((u, ui) => {
    pushClean(`speakingUpgrades[${ui}].plain`, u?.plain, 'default', true);
    pushClean(`speakingUpgrades[${ui}].better`, u?.better, 'default', true);
  });
  (data?.adaptationCards || []).forEach((ac, ai) => {
    (ac?.steps || []).forEach((st, si) => pushZh(`adaptationCards[${ai}].steps[${si}]`, st));
    (ac?.stepNotes || []).forEach((sn, si) => pushZh(`adaptationCards[${ai}].stepNotes[${si}]`, sn));
  });
  (data?.followUpDrills || []).forEach((fd, fi) => {
    if (fd?.q || fd?.question) pushClean(`followUpDrills[${fi}].q`, fd.q || fd.question);
    if (fd?.sample || fd?.en) pushClean(`followUpDrills[${fi}].sample`, fd.sample || fd.en);
  });
  (data?.registerShifts || []).forEach((rs, ri) => {
    if (rs?.casual) pushClean(`registerShifts[${ri}].casual`, rs.casual);
    if (rs?.formal) pushClean(`registerShifts[${ri}].formal`, rs.formal);
  });
  if (data?.appendix) {
    (data.appendix.quickDrills || []).forEach((qd, qi) => {
      pushClean(`appendix.quickDrills[${qi}].en`, qd?.en, 'default', true);
      pushZh(`appendix.quickDrills[${qi}].zh`, qd?.zh);
    });
    (data.appendix.rapidReplies || []).forEach((rr, ri) => {
      pushClean(`appendix.rapidReplies[${ri}].prompt_en`, rr?.prompt_en, 'default', true);
      pushClean(`appendix.rapidReplies[${ri}].reply_en`, rr?.reply_en, 'default', true);
    });
    (data.appendix.qaBank || []).forEach((qa, qi) => {
      pushClean(`appendix.qaBank[${qi}].question`, qa?.question);
      pushClean(`appendix.qaBank[${qi}].dailySample`, qa?.dailySample, 'default', true);
      pushClean(`appendix.qaBank[${qi}].examSample`, qa?.examSample, 'default', true);
    });
  }
  if (Array.isArray(data?.xray)) {
    data.xray.forEach((x, xi) => {
      pushClean(`xray[${xi}].sentence`, x?.sentence, 'default', true);
      if (x?.trunk) pushClean(`xray[${xi}].trunk`, x.trunk, 'default', true);
    });
  }

  return { cleanBucket, wrongBucket, zhBucket, allStrings };
}
