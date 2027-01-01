#!/usr/bin/env node
/**
 * 確定性防學錯 QA 檢查層（零 LLM Token、純 Node 零依賴、預設 report-only）
 * 用法：
 *   node scripts/qa/handout_qa.mjs <handout.json> [--strict] [--json] [--with-plugins]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');
const LOCAL_HARPER_EXE = path.join(ROOT, 'tools', 'bin', process.platform === 'win32' ? 'harper-cli.exe' : 'harper-cli');
const POS_CHECK_SCRIPT = path.join(__dirname, 'pos_check.py');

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

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'to', 'of', 'in', 'on', 'at', 'for', 'with', 'by', 'from', 'as', 'into',
  'that', 'this', 'these', 'those', 'it', 'its', 'they', 'their', 'we', 'our',
  'you', 'your', 'i', 'my', 'he', 'his', 'she', 'her', 'and', 'or', 'but',
  'not', 'no', 'so', 'if', 'when', 'while', 'which', 'who', 'what', 'how',
  'do', 'does', 'did', 'has', 'have', 'had', 'will', 'would', 'can', 'could',
  'should', 'may', 'might', 'must', 'about', 'up', 'out', 'all', 'more', 'most'
]);

const HYPE_PATTERNS = [
  /考試最愛考/g, /高分必備/g, /出現頻率最高/g, /必考/g,
  /超道地/g, /一秒看懂/g, /瞬間拉升/g, /極為俐落/g
];

const KNOWN_SUSPECT_COLLOCATIONS = [
  { re: /\bsign(?:s|ed|ing)?\s+(?:a\s+)?(?:written\s+)?rule\b/i, msg: '不自然搭配：英文「遵守/制定規定」用 follow/set a rule，少用 sign a rule' },
  { re: /\btake\s+MRT\b/, msg: '漏冠詞地雷：英文應為 "take the MRT"（MRT 縮寫前需加 the）' },
  { re: /\bshadowed\s+regional\s+offices\b/i, msg: '搭配錯配：shadow 職場見習通常接「人/職位」（shadow a senior engineer），不接 offices' },
  { re: /\bworking\s+cables\s+had\s+been\s+confirmed\b/i, msg: '搭配生硬：線材檢測通常用 tested / verified，而非 confirmed' }
];

function stripHtml(s) {
  return String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function contentTokens(text) {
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

/**
 * 分桶抽取器：將講義 JSON 分離為 [正文與正解桶] 與 [誤用示範桶]
 */
export function extractBuckets(data) {
  const cleanBucket = []; // { path, text }
  const wrongBucket = []; // { path, text }
  const zhBucket = [];    // { path, text }

  const pushClean = (p, t) => {
    const s = stripHtml(t);
    if (s && /[A-Za-z]/.test(s)) cleanBucket.push({ path: p, text: s });
  };
  const pushWrong = (p, t) => {
    const s = stripHtml(t);
    if (s && /[A-Za-z]/.test(s)) wrongBucket.push({ path: p, text: s });
  };
  const pushZh = (p, t) => {
    const s = stripHtml(t);
    if (s) zhBucket.push({ path: p, text: s });
  };

  // Grammar
  (data?.grammar || []).forEach((g, gi) => {
    const base = `grammar[${gi}](${g.code || ''})`;
    pushZh(`${base}.core`, g.core);
    (g.extraExamples || []).forEach((ex, ei) => pushClean(`${base}.extraExamples[${ei}]`, typeof ex === 'string' ? ex : ex?.en));
    (g.wrongRightPairs || []).forEach((pr, pi) => {
      pushWrong(`${base}.wrongRightPairs[${pi}].wrong`, pr?.wrong);
      pushClean(`${base}.wrongRightPairs[${pi}].right`, pr?.right);
      pushZh(`${base}.wrongRightPairs[${pi}].blindspot`, pr?.blindspot);
    });
  });

  // Vocab
  (data?.vocab || []).forEach((grp, gi) => {
    (grp?.words || []).forEach((w, wi) => {
      const base = `vocab[${gi}].words[${wi}](${w.word || ''})`;
      pushClean(`${base}.ex`, w.ex);
      (w.confusables || []).forEach((cf, ci) => {
        pushWrong(`${base}.confusables[${ci}].wrong_en`, cf?.wrong_en);
        pushClean(`${base}.confusables[${ci}].right_en`, cf?.right_en);
      });
    });
  });

  // Reading
  (data?.reading || []).forEach((r, ri) => {
    const base = `reading[${ri}](${r.id || ''})`;
    const paras = Array.isArray(r.documents)
      ? r.documents.flatMap(d => d?.paragraphs || [])
      : (r.paragraphs || []);
    paras.forEach((p, pi) => {
      (p.sentences || []).forEach((s, si) => {
        const txt = Array.isArray(s?.chunks) ? s.chunks.join(' ') : (s?.en || '');
        pushClean(`${base}.p${pi + 1}.s${si + 1}`, txt);
      });
    });
    (r.xray || []).forEach((x, xi) => {
      pushClean(`${base}.xray[${xi}].sentence`, x?.sentence);
      if (x?.avoidPair?.wrong) pushWrong(`${base}.xray[${xi}].avoidPair.wrong`, x.avoidPair.wrong);
      if (x?.avoidPair?.right) pushClean(`${base}.xray[${xi}].avoidPair.right`, x.avoidPair.right);
      (x?.examples || []).forEach((ex, ei) => pushClean(`${base}.xray[${xi}].examples[${ei}]`, typeof ex === 'string' ? ex : ex?.en));
    });
    if (r?.writingTask?.b1) pushClean(`${base}.writingTask.b1`, r.writingTask.b1);
    if (r?.writingTask?.c1) pushClean(`${base}.writingTask.c1`, r.writingTask.c1);
    if (r?.prompt?.dailySample) pushClean(`${base}.prompt.dailySample`, r.prompt.dailySample);
    if (r?.prompt?.examSample) pushClean(`${base}.prompt.examSample`, r.prompt.examSample);
    if (r?.prompt?.avoid) pushWrong(`${base}.prompt.avoid`, r.prompt.avoid);
  });

  // Speaking scripts
  (data?.scripts || []).forEach((sc, si) => {
    const base = `scripts[${si}]`;
    (sc?.lines || []).forEach((ln, li) => {
      pushClean(`${base}.lines[${li}].en`, ln?.en);
      pushZh(`${base}.lines[${li}].tutorPoint`, ln?.tutorPoint);
      if (ln?.avoid) {
        const mWrong = String(ln.avoid).match(/✗\s*([^→\n]+)/);
        if (mWrong) pushWrong(`${base}.lines[${li}].avoid(✗)`, mWrong[1]);
        const mRight = String(ln.avoid).match(/✓\s*([^\n(（]+)/);
        if (mRight) pushClean(`${base}.lines[${li}].avoid(✓)`, mRight[1]);
      }
    });
  });

  // Speaking upgrades & drills
  (data?.speakingUpgrades || []).forEach((u, ui) => {
    pushClean(`speakingUpgrades[${ui}].plain`, u?.plain);
    pushClean(`speakingUpgrades[${ui}].better`, u?.better);
  });

  return { cleanBucket, wrongBucket, zhBucket };
}

/**
 * 執行所有確定性防學錯規則
 */
export function auditHandoutData(data, opts = {}) {
  const issues = []; // { rule, severity: 'error'|'warn', path, message }
  const { cleanBucket, wrongBucket, zhBucket } = extractBuckets(data);

  // 1. 英美拼寫混用檢查（只看正文與正解桶）
  const ukHits = new Map();
  const usHits = new Map();
  for (const item of cleanBucket) {
    const low = item.text.toLowerCase();
    for (const [uk, us] of UK_US_PAIRS) {
      if (new RegExp(`\\b${uk}\\b`, 'i').test(low)) {
        if (!ukHits.has(uk)) ukHits.set(uk, item.path);
      }
      if (new RegExp(`\\b${us}\\b`, 'i').test(low)) {
        if (!usHits.has(us)) usHits.set(us, item.path);
      }
    }
  }
  if (ukHits.size > 0 && usHits.size > 0) {
    issues.push({
      rule: 'SPELLING_MIX',
      severity: 'warn',
      path: 'cleanBucket',
      message: `同份講義混用英美拼寫：UK=[${[...ukHits.keys()].slice(0, 6).join(', ')}] vs US=[${[...usHits.keys()].slice(0, 6).join(', ')}]`
    });
  }

  // 2. 附錄考題重複偵測（案例 #12）
  const quizItems = [];
  (data?.appendix?.grammar || []).forEach((q, i) => quizItems.push({ path: `appendix.grammar[${i}]`, text: q?.q || '' }));
  (data?.appendix?.vocabCloze || []).forEach((q, i) => quizItems.push({ path: `appendix.vocabCloze[${i}]`, text: q?.sentence || '' }));
  (data?.appendix?.reading || []).forEach((r, ri) => {
    (r?.items || []).forEach((q, qi) => quizItems.push({ path: `appendix.reading[${ri}].items[${qi}]`, text: q?.q || '' }));
  });
  (data?.appendix?.listeningQuiz || []).forEach((q, i) => quizItems.push({ path: `appendix.listeningQuiz[${i}]`, text: q?.q || '' }));

  const hasSharedBlankPhrase = (a, b) => {
    const norm = s => stripHtml(s).toLowerCase().replace(/_{2,}/g, ' ___ ').replace(/[^a-z_\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const wa = norm(a).split(' ');
    const nb = ` ${norm(b)} `;
    for (let k = 0; k <= wa.length - 4; k++) {
      const gram = wa.slice(k, k + 4).join(' ');
      if (gram.includes('___') && nb.includes(` ${gram} `)) return true;
    }
    return false;
  };
  const validQuizzes = quizItems.filter(q => stripHtml(q.text).length >= 18);
  for (let i = 0; i < validQuizzes.length; i++) {
    for (let j = i + 1; j < validQuizzes.length; j++) {
      const ov = tokenOverlapRatio(validQuizzes[i].text, validQuizzes[j].text);
      const sharedBlank = hasSharedBlankPhrase(validQuizzes[i].text, validQuizzes[j].text);
      if (ov >= 0.65 || sharedBlank) {
        issues.push({
          rule: 'DUPLICATE_QUESTION',
          severity: 'warn',
          path: `${validQuizzes[i].path} <-> ${validQuizzes[j].path}`,
          message: `附錄題幹高度重複（實詞重疊 ${Math.round(ov * 100)}%${sharedBlank ? '＋共用挖空句構' : ''}）："${stripHtml(validQuizzes[i].text).slice(0, 60)}"`
        });
      }
    }
  }

  // 3. 口說卡重音標記完整性（案例 #10-④）
  const hasStressMarker = (text) => {
    const raw = String(text || '');
    if (/\*\*[^*]+\*\*|<b>[^<]+<\/b>|<mark>[^<]+<\/mark>|ˈ|<u>[^<]+<\/u>/i.test(raw)) return true;
    // 2+ 字母全大寫英文重音詞（排除常見縮寫）
    const caps = raw.match(/\b[A-Z]{2,}\b/g) || [];
    const nonAcronym = caps.filter(w => !['US', 'UK', 'AU', 'NZ', 'IE', 'IN', 'CA', 'ZA', 'IPA', 'MRT', 'TOEIC', 'IELTS', 'KPI', 'CEO', 'HR', 'IT', 'AI', 'OK'].includes(w));
    return nonAcronym.length > 0;
  };
  (data?.scripts || []).forEach((sc, si) => {
    (sc?.lines || []).forEach((ln, li) => {
      if (ln?.toneNote && !hasStressMarker(ln.toneNote)) {
        issues.push({
          rule: 'MISSING_STRESS_MARK',
          severity: 'warn',
          path: `scripts[${si}].lines[${li}].toneNote`,
          message: '「語氣與重音」欄未見明確重音標記（建議用 **粗體**、全大寫詞或 ˈ 標出句子重音）'
        });
      }
      // 5a. 誤用示範缺少括號錯因（案例 #10-①）
      const av = String(ln?.avoid || '');
      if (av.includes('✗') && !/[（(][^）)]{3,}[）)]/.test(av)) {
        issues.push({
          rule: 'AVOID_NO_REASON',
          severity: 'warn',
          path: `scripts[${si}].lines[${li}].avoid`,
          message: '避開直譯欄有 ✗ 錯句但未用括號說明具體錯因（時態／缺受詞／直譯／搭配）'
        });
      }
    });
  });

  // 4. 正文與正解桶：高信心 Comma Splice 與已知不自然搭配（案例 #5, #8, #9）
  const COMMA_SPLICE_RE = /,\s+(?:still|however|therefore|moreover|furthermore|nevertheless|otherwise)\s+(?:I|you|he|she|it|we|they|everyone|nobody|somebody|people|there|this|that)\b/i;
  for (const item of cleanBucket) {
    if (COMMA_SPLICE_RE.test(item.text)) {
      issues.push({
        rule: 'COMMA_SPLICE',
        severity: 'error',
        path: item.path,
        message: `疑似逗號黏連（Comma Splice）："${item.text.slice(0, 90)}"`
      });
    }
    for (const col of KNOWN_SUSPECT_COLLOCATIONS) {
      if (col.re.test(item.text)) {
        issues.push({
          rule: 'SUSPECT_COLLOCATION',
          severity: 'warn',
          path: item.path,
          message: `${col.msg}（原文："${item.text.slice(0, 80)}"）`
        });
      }
    }
  }

  // 5b. 誤用示範桶：偵測偷渡逗號接問句/獨立子句（案例 #10-②）
  const WRONG_BUCKET_SPLICE_RE = /,\s+(?:do|does|did|are|is|was|were|can|will|would|have|has)\s+(?:you|he|she|they|we|I)\b/i;
  for (const item of wrongBucket) {
    if (WRONG_BUCKET_SPLICE_RE.test(item.text)) {
      issues.push({
        rule: 'AVOID_COMMA_SPLICE',
        severity: 'warn',
        path: item.path,
        message: `誤用示範句疑似偷渡次要硬傷（逗號連接問句）："${item.text.slice(0, 80)}"`
      });
    }
    if (/\btake\s+MRT\b/.test(item.text) && !item.path.includes('avoid')) {
      issues.push({
        rule: 'MISSING_ARTICLE_NOTE',
        severity: 'warn',
        path: item.path,
        message: '出現 "take MRT"，請確認中文解析有明確點出漏掉冠詞 "the"（take the MRT）'
      });
    }
  }

  // 6. 誇飾／不可查證行銷話術檢查
  for (const item of zhBucket) {
    for (const re of HYPE_PATTERNS) {
      if (re.test(item.text)) {
        issues.push({
          rule: 'AI_CLICHE_HYPE',
          severity: 'warn',
          path: item.path,
          message: `偵測到禁用誇飾詞（${re.source}）："${item.text.slice(0, 60)}"`
        });
      }
    }
  }

  // 6b. 文法卡內容厚度與動態對齊守門
  if (Array.isArray(data?.grammar)) {
    data.grammar.forEach((g, gi) => {
      const base = `grammar[${gi}](${g?.code || ''})`;
      const hasForms = Array.isArray(g?.forms) && g.forms.length > 0;
      const bullets = Array.isArray(g?.coreBullets) ? g.coreBullets : [];
      const formulas = Array.isArray(g?.formulas) ? g.formulas : [];

      if (formulas.length >= 3 && bullets.length < 3) {
        issues.push({
          rule: 'CORE_BULLETS_FORMULA_GAP',
          severity: 'warn',
          path: base,
          message: `formulas 有 ${formulas.length} 條但 coreBullets 只有 ${bullets.length} 條，建議補齊對應子結構與日常短句`
        });
      }

      if (hasForms && !g?.contrast) {
        issues.push({
          rule: 'MISSING_GRAMMAR_CONTRAST',
          severity: 'warn',
          path: base,
          message: 'V2 文法卡缺少 contrast 易混對比表（建議補 2–5 列＋2 組短句對照）'
        });
      } else if (g?.contrast) {
        const rows = Array.isArray(g.contrast.rows) ? g.contrast.rows : [];
        if (rows.length < 2) {
          issues.push({
            rule: 'CONTRAST_ROW_COUNT',
            severity: 'warn',
            path: `${base}.contrast`,
            message: `易混對比表只有 ${rows.length} 列，構不成對比（建議 2–5 列）`
          });
        } else if (rows.length > 5) {
          issues.push({
            rule: 'CONTRAST_ROW_COUNT',
            severity: 'warn',
            path: `${base}.contrast`,
            message: `易混對比表多達 ${rows.length} 列，建議精簡回核心對比（2–5 列）`
          });
        }
        const title = String(g.contrast.title || '');
        if (/[\/]|\bvs\.?\b/i.test(title)) {
          const titleTokens = (title.match(/\b[a-z]{3,}\b/gi) || [])
            .map(t => t.toLowerCase())
            .filter(t => !['the', 'and', 'for', 'with', 'use', 'used', 'using'].includes(t));
          const rowText = rows.map(r => `${r?.item || ''} ${r?.a || ''}`).join(' ').toLowerCase();
          const missing = [...new Set(titleTokens)].filter(tok => !rowText.includes(tok));
          if (missing.length > 0) {
            issues.push({
              rule: 'CONTRAST_TITLE_MISMATCH',
              severity: 'warn',
              path: `${base}.contrast.title`,
              message: `標題提到 [${missing.join(', ')}]，但對比表前兩欄未找到對應列`
            });
          }
        }
      }

      if (Array.isArray(g?.detailChecks)) {
        g.detailChecks.forEach((dc, di) => {
          if (!dc?.wrong && !dc?.right) {
            issues.push({
              rule: 'THIN_DETAIL_CHECK',
              severity: 'warn',
              path: `${base}.detailChecks[${di}]`,
              message: '寫作細節檢查缺乏 wrong/right 改寫對照句，建議補齊具體 ✗ → ✓ 例句'
            });
          }
        });
      }
    });
  }

  // Optional external plugins (auto-uses local tools/bin/harper-cli.exe & scripts/qa/pos_check.py when available)
  const plugins = {};
  if (opts.withPlugins) {
    // 1. Harper offline grammar check on cleanBucket
    const harperBin = fs.existsSync(LOCAL_HARPER_EXE) ? LOCAL_HARPER_EXE : 'harper-cli';
    const harperVer = spawnSync(harperBin, ['--version'], { encoding: 'utf8' });
    if (harperVer.status === 0) {
      plugins.harper = (harperVer.stdout || '').trim() || 'available';
      if (cleanBucket.length > 0) {
        const tmpFile = path.join(os.tmpdir(), `dt_harper_${Date.now()}_${process.pid}.txt`);
        try {
          fs.writeFileSync(tmpFile, cleanBucket.map(c => c.text).join('\n'), 'utf8');
          const lintRes = spawnSync(harperBin, ['--no-color', 'lint', tmpFile], { encoding: 'utf8' });
          const out = `${lintRes.stdout || ''}\n${lintRes.stderr || ''}`;
          const lines = out.split(/\r?\n/);
          let curLine = 0;
          let harperHits = 0;
          for (const line of lines) {
            const lm = line.match(/^\s*(\d+)\s*│/);
            if (lm) curLine = Number(lm[1]);
            const rm = line.match(/\[([A-Za-z0-9_]+::[A-Za-z0-9_]+)\]\s*\([^)]*\):\s*(.+)$/);
            if (rm && harperHits < 25) {
              const bucketItem = cleanBucket[curLine - 1];
              // Skip Spelling lints for common proper/brand/UK words unless severe
              if (/^Spelling::/.test(rm[1])) continue;
              harperHits++;
              issues.push({
                rule: `HARPER_${rm[1]}`,
                severity: 'warn',
                path: bucketItem ? bucketItem.path : `line ${curLine}`,
                message: `${rm[2].trim()}${bucketItem ? `（"${bucketItem.text.slice(0, 70)}"）` : ''}`
              });
            }
          }
          plugins.harperIssues = harperHits;
        } finally {
          try { fs.unlinkSync(tmpFile); } catch {}
        }
      }
    } else {
      plugins.harper = 'skipped (not installed)';
    }

    // 2. NLTK WordNet POS mismatch check on vocab synonyms
    const vocabItems = (data?.vocab || []).flatMap(grp => (grp?.words || []).map(w => ({
      word: w?.word || '',
      meta: w?.meta || '',
      syn: w?.syn || ''
    }))).filter(v => v.word && v.syn);
    if (fs.existsSync(POS_CHECK_SCRIPT) && vocabItems.length > 0) {
      const pyRes = spawnSync('python', [POS_CHECK_SCRIPT], {
        input: JSON.stringify(vocabItems),
        encoding: 'utf8'
      });
      if (pyRes.status === 0 && pyRes.stdout) {
        try {
          const parsed = JSON.parse(pyRes.stdout);
          if (parsed.available) {
            plugins.nltk = 'available';
            plugins.nltkIssues = (parsed.issues || []).length;
            for (const pi of (parsed.issues || [])) {
              issues.push({
                rule: 'POS_MISMATCH',
                severity: 'warn',
                path: `vocab(${pi.word})`,
                message: `同義／平替詞性不符：${pi.word}（${pi.word_pos}）↔ "${pi.candidate}"（WordNet: ${pi.candidate_pos}）`
              });
            }
          } else {
            plugins.nltk = 'skipped (wordnet corpus missing)';
          }
        } catch {
          plugins.nltk = 'skipped (parse error)';
        }
      } else {
        plugins.nltk = 'skipped (python unavailable)';
      }
    } else {
      plugins.nltk = 'skipped (no vocab)';
    }
  }

  return {
    summary: {
      cleanSentences: cleanBucket.length,
      wrongSentences: wrongBucket.length,
      totalIssues: issues.length,
      errors: issues.filter(i => i.severity === 'error').length,
      warnings: issues.filter(i => i.severity === 'warn').length
    },
    plugins,
    issues
  };
}

// CLI entry
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirectRun) {
  const args = process.argv.slice(2);
  const filePath = args.find(a => !a.startsWith('--'));
  const strict = args.includes('--strict');
  const asJson = args.includes('--json');
  const withPlugins = args.includes('--with-plugins');

  if (!filePath) {
    console.error('用法：node scripts/qa/handout_qa.mjs <handout.json> [--strict] [--json] [--with-plugins]');
    process.exit(1);
  }
  const abs = path.resolve(filePath);
  const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
  const report = auditHandoutData(data, { withPlugins });

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`\n🔍 Handout Deterministic QA Report: ${path.basename(abs)}`);
    console.log(`   Clean bucket: ${report.summary.cleanSentences} | Wrong bucket: ${report.summary.wrongSentences}`);
    console.log(`   Errors: ${report.summary.errors} | Warnings: ${report.summary.warnings}`);
    if (withPlugins) {
      console.log(`   Plugins: ${JSON.stringify(report.plugins)}`);
    }
    for (const iss of report.issues) {
      const tag = iss.severity === 'error' ? '❌' : '⚠️';
      console.log(`  ${tag} [${iss.rule}] ${iss.path}: ${iss.message}`);
    }
    if (report.issues.length === 0) {
      console.log('  ✅ 0 deterministic issues found.');
    }
  }
  if (strict && report.summary.errors > 0) {
    process.exit(2);
  }
}
