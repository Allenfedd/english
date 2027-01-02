#!/usr/bin/env node
/**
 * 審稿摘要壓縮器 & 異模型一鍵審稿包產生器
 * 支援 Handout JSON（RW / Speaking）與 Pack JSON（raw_pack.json / data/packs/*.json）。
 * 用法：
 *   node scripts/qa/extract_review_digest.mjs <file.json...> [--bundle] [--out <path>]
 *   node scripts/qa/extract_review_digest.mjs --latest [--out evals/review_latest.md]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');
const HANDOUT_DIR = path.join(ROOT, 'data', 'handout');
const REVIEW_PROMPT_PATH = path.join(ROOT, 'scripts', 'prompts', 'qa_reviewer.md');
const DEFAULT_BUNDLE_OUT = path.join(ROOT, 'evals', 'review_latest.md');

function stripHtml(s) {
  return String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function buildSynonymDropIn(exampleRaw, synRaw) {
  const ex = String(exampleRaw || '');
  const synFirst = String(synRaw || '').split(/[,;/／、]/)[0].trim().replace(/\([^)]*\)/g, '').trim();
  if (!synFirst || !/<mark>[^<]+<\/mark>/i.test(ex)) return undefined;
  return stripHtml(ex.replace(/<mark>[^<]+<\/mark>/i, `[${synFirst}]`));
}

function extractPackDigest(data) {
  const digest = {
    meta: { kind: 'pack', date: data?.date || data?._packDate || '', title: data?.title || 'Daily/Weekend Pack' }
  };
  const articles = data?.reading?.articles || (data?.recentHistory?.reading || []).map(r => r?.data || r);
  if (articles.length) {
    digest.reading = articles.map(a => ({
      title: a?.title || '',
      text: (a?.paragraphs || (a?.documents || []).flatMap(d => d?.paragraphs || [])).map(p => typeof p === 'string' ? p : (p?.en || '')).join('\n'),
      xray: (a?.xray_highlights || []).map(x => ({ en: stripHtml(x?.en || x?.sentence), note_zh: x?.note_zh }))
    }));
  }
  const listenItems = data?.listening?.items || (data?.recentHistory?.listening || []).map(l => l?.data || l);
  if (listenItems.length) {
    digest.listening = listenItems.map(l => ({
      title: l?.title || '',
      lines: (l?.dialogue || l?.transcript || (l?.sets || []).flatMap(s => s?.dialogue || [])).map(ln => `${ln?.speaker || ''}: ${stripHtml(ln?.en || ln?.text)}`)
    }));
  }
  const words = data?.words || [];
  if (words.length) {
    digest.vocab = words.map(w => ({
      word: w.word,
      pos: w.pos,
      zh: w.zh,
      syn: w.syn,
      synDropIn: buildSynonymDropIn(w.example || w.ex, w.syn),
      confusables: w.confusables || undefined
    }));
  }
  if (Array.isArray(data?.grammar_drills) && data.grammar_drills.length) {
    digest.grammarDrills = data.grammar_drills.map(gd => ({
      code: gd.code || gd.node_id,
      items: (gd.items || []).map(it => ({ q: it.q, options: it.options || it.opts, answer: it.answer || it.ans }))
    }));
  }
  return digest;
}

export function extractReviewDigest(data) {
  if (data?._backupFormat || data?.recentHistory || data?.grammar_drills) {
    return extractPackDigest(data);
  }

  const digest = {
    meta: { title: data?.title || '', date: data?.date || '' }
  };

  if (Array.isArray(data?.grammar) && data.grammar.length) {
    digest.grammar = data.grammar.map(g => ({
      code: g.code,
      name: g.name,
      core: g.core,
      formulas: g.formulas || (g.formula ? [g.formula] : []),
      wrongRightPairs: (g.wrongRightPairs || []).map(p => ({
        tag: p.tag,
        wrong: stripHtml(p.wrong),
        right: stripHtml(p.right)
      }))
    }));
  }

  if (Array.isArray(data?.vocab) && data.vocab.length) {
    digest.vocab = data.vocab.flatMap(grp => (grp.words || []).map(w => ({
      word: w.word,
      meta: w.meta,
      syn: w.syn,
      synDropIn: buildSynonymDropIn(w.ex, w.syn),
      colloc: w.colloc,
      upgradeFrom: w.upgradeFrom || undefined,
      confusables: w.confusables || undefined
    })));
  }

  if (Array.isArray(data?.reading) && data.reading.length) {
    digest.reading = data.reading.map(r => {
      const readDoc = Array.isArray(r.documents) && r.documents.length
        ? {
            documents: r.documents.map(d => ({
              label: d.label || '',
              text: (d.paragraphs || []).map(p => (p.sentences || []).map(s => Array.isArray(s.chunks) ? s.chunks.join(' ') : (s.en || '')).join(' ')).join('\n\n')
            }))
          }
        : {
            text: (r.paragraphs || []).map(p => (p.sentences || []).map(s => Array.isArray(s.chunks) ? s.chunks.join(' ') : (s.en || '')).join(' ')).join(' ')
          };
      return {
        id: r.id,
        title: r.title,
        ...readDoc,
        xray: (r.xray || []).map(x => ({
          sentence: stripHtml(x.sentence),
          formula: x.formula,
          trunk: stripHtml(x.trunk),
          avoidPair: x.avoidPair || undefined
        })),
        promptAvoid: r.prompt?.avoid ? stripHtml(r.prompt.avoid) : undefined
      };
    });
  }

  if (Array.isArray(data?.scripts) && data.scripts.length) {
    digest.scripts = data.scripts.map(sc => ({
      kind: sc.kind,
      title: sc.title,
      lines: (sc.lines || []).map(ln => ({
        en: stripHtml(ln.en),
        zh: ln.zh,
        avoid: stripHtml(ln.avoid),
        toneNote: ln.toneNote
      }))
    }));
  }

  if (data?.appendix) {
    digest.appendix = {
      grammar: (data.appendix.grammar || []).map(q => ({ q: q.q, options: q.options, answer: q.answer })),
      vocabCloze: (data.appendix.vocabCloze || []).map(q => ({ sentence: q.sentence, answer: q.answer })),
      listeningQuiz: (data.appendix.listeningQuiz || []).map(q => ({ q: q.q, answer: q.answer }))
    };
  }

  return digest;
}

export function buildReviewBundle(filePaths) {
  const promptTpl = fs.readFileSync(REVIEW_PROMPT_PATH, 'utf8');
  const digests = filePaths.map(fp => {
    const abs = path.resolve(fp);
    const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
    return {
      file: path.basename(abs),
      digest: extractReviewDigest(data)
    };
  });
  const payload = digests.length === 1 ? digests[0].digest : { handouts: digests };
  return promptTpl.replace('{{digest}}', JSON.stringify(payload, null, 2));
}

export function findLatestHandoutFiles(limit = 2) {
  if (!fs.existsSync(HANDOUT_DIR)) return [];
  const manifestPath = path.join(HANDOUT_DIR, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const items = (m.items || []).slice(0, limit).map(it => path.join(HANDOUT_DIR, it.file)).filter(p => fs.existsSync(p));
      if (items.length) return items;
    } catch {}
  }
  return fs.readdirSync(HANDOUT_DIR)
    .filter(f => f.endsWith('.json') && f !== 'manifest.json')
    .sort()
    .reverse()
    .slice(0, limit)
    .map(f => path.join(HANDOUT_DIR, f));
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const args = process.argv.slice(2);
  const useLatest = args.includes('--latest');
  const bundleFlag = args.includes('--bundle');
  const outIdx = args.indexOf('--out');
  const outPath = outIdx >= 0 ? args[outIdx + 1] : null;
  const skipSet = new Set(outIdx >= 0 ? [args[outIdx + 1]] : []);
  const fileArgs = args.filter(a => !a.startsWith('--') && !skipSet.has(a));

  const targetFiles = useLatest ? findLatestHandoutFiles(2) : fileArgs;
  if (!targetFiles.length) {
    console.error('用法：node scripts/qa/extract_review_digest.mjs <file.json...> [--bundle] [--out <path>] 或 --latest');
    process.exit(1);
  }

  const wantsBundle = useLatest || bundleFlag || (outPath && outPath.toLowerCase().endsWith('.md')) || targetFiles.length > 1;
  if (wantsBundle) {
    const finalOut = outPath ? path.resolve(outPath) : DEFAULT_BUNDLE_OUT;
    fs.mkdirSync(path.dirname(finalOut), { recursive: true });
    const md = buildReviewBundle(targetFiles);
    fs.writeFileSync(finalOut, md, 'utf8');
    console.log(`📦 Ready-to-paste review packet written -> ${finalOut}`);
    console.log(`   Files: ${targetFiles.map(f => path.basename(f)).join(', ')} (Est. ~${Math.round(md.length / 3.5)} tokens)`);
    process.exit(0);
  }

  const rawStr = fs.readFileSync(path.resolve(targetFiles[0]), 'utf8');
  const digest = extractReviewDigest(JSON.parse(rawStr));
  const outStr = JSON.stringify(digest, null, 2);

  if (outPath) {
    fs.writeFileSync(path.resolve(outPath), outStr, 'utf8');
    console.log(`✅ Digest saved to ${outPath}`);
  } else {
    const ratio = Math.round((1 - outStr.length / rawStr.length) * 100);
    console.log(`📦 Review Digest Summary for ${path.basename(targetFiles[0])}`);
    console.log(`   Original: ${(rawStr.length / 1024).toFixed(1)} KB → Digest: ${(outStr.length / 1024).toFixed(1)} KB (縮減 ${ratio}%)`);
    console.log(`   Est. tokens: ~${Math.round(outStr.length / 3.5)}`);
  }
}
