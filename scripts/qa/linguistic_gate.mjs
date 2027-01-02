#!/usr/bin/env node
/**
 * Unified Anti-Mislearning Linguistic Gate (Pack + RW Handout + Speaking Handout).
 * Strict separation:
 *   - HARD_FAIL (exit 1): 100%-certain structural/schema/HTML/CJK-in-TTS/drop-in/hard-grammar/prompt-leak flaws.
 *   - WARN      (exit 0): contextual dialect/redundancy/style/duration hints (blocks only with --strict).
 *
 * Usage:
 *   node scripts/qa/linguistic_gate.mjs <file.json> [--type pack|rw|speaking] [--part grammar|rw|speaking] [--pack <pack.json>] [--with-plugins] [--strict] [--json]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  extractAllBuckets,
  checkBalancedHtml,
  checkEdgeTtsEnOnly,
  checkSchema,
  checkDropInSubstitution,
  checkSingleLocusDiff,
  checkDialectSpelling,
  checkDeDuplicationAndRealism,
  checkPackCompleteness,
  tokenOverlapRatio
} from './gate_checks.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');
const RULES_PATH = path.join(ROOT, 'data', 'anti_mislearning_rules.json');
const LOCAL_HARPER_EXE = path.join(ROOT, 'tools', 'bin', process.platform === 'win32' ? 'harper-cli.exe' : 'harper-cli');
const POS_CHECK_SCRIPT = path.join(__dirname, 'pos_check.py');

const require = createRequire(import.meta.url);
const guard = require(path.join(ROOT, 'js', 'shared_linguistic_guard.js'));
if (fs.existsSync(RULES_PATH)) {
  try {
    guard.setRules(JSON.parse(fs.readFileSync(RULES_PATH, 'utf8')));
  } catch (err) {
    console.warn(`[linguistic_gate] Failed to load anti_mislearning_rules.json: ${err.message}`);
  }
}

export function detectArtifactType(data, filePath = '') {
  const base = path.basename(String(filePath || '')).toLowerCase();
  if (data?._backupFormat || data?.recentHistory || data?.grammar_drills) return 'pack';
  if (base.includes('speaking') || (Array.isArray(data?.scripts) && !Array.isArray(data?.reading))) return 'speaking';
  if (base.includes('reading-writing') || Array.isArray(data?.reading) || Array.isArray(data?.vocab)) return 'rw';
  return 'rw';
}

function runExternalPlugins(data, cleanBucket, warnings) {
  const plugins = {};
  // 1. Harper offline grammar linter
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
        let curLine = 0;
        let hits = 0;
        for (const line of out.split(/\r?\n/)) {
          const lm = line.match(/^\s*(\d+)\s*│/);
          if (lm) curLine = Number(lm[1]);
          const rm = line.match(/\[([A-Za-z0-9_]+::[A-Za-z0-9_]+)\]\s*\([^)]*\):\s*(.+)$/);
          if (rm && hits < 25) {
            if (/^Spelling::/.test(rm[1])) continue;
            const bucketItem = cleanBucket[curLine - 1];
            hits++;
            warnings.push({
              rule: `HARPER_${rm[1]}`,
              severity: 'warn',
              path: bucketItem ? bucketItem.path : `line ${curLine}`,
              message: `${rm[2].trim()}${bucketItem ? `（"${bucketItem.text.slice(0, 70)}"）` : ''}`
            });
          }
        }
        plugins.harperIssues = hits;
      } finally {
        try { fs.unlinkSync(tmpFile); } catch {}
      }
    }
  } else {
    plugins.harper = 'skipped (not installed)';
  }

  // 2. NLTK WordNet POS mismatch check (cross-platform python3 -> python fallback)
  const vocabItems = (data?.vocab || []).flatMap(grp => (grp?.words || []).map(w => ({
    word: w?.word || '',
    meta: w?.meta || '',
    syn: w?.syn || ''
  }))).filter(v => v.word && v.syn);

  if (fs.existsSync(POS_CHECK_SCRIPT) && vocabItems.length > 0) {
    const pyBin = process.platform === 'win32' ? 'python' : 'python3';
    let pyRes = spawnSync(pyBin, [POS_CHECK_SCRIPT], { input: JSON.stringify(vocabItems), encoding: 'utf8' });
    if (pyRes.error && pyBin === 'python3') {
      pyRes = spawnSync('python', [POS_CHECK_SCRIPT], { input: JSON.stringify(vocabItems), encoding: 'utf8' });
    }
    if (pyRes.status === 0 && pyRes.stdout) {
      try {
        const parsed = JSON.parse(pyRes.stdout);
        if (parsed.available) {
          plugins.nltk = 'available';
          plugins.nltkIssues = (parsed.issues || []).length;
          for (const pi of (parsed.issues || [])) {
            warnings.push({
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

  return plugins;
}

export function runLinguisticGate(data, opts = {}) {
  const kind = opts.type || detectArtifactType(data, opts.filePath);
  const isWeekend = Boolean(opts.isWeekend ?? data?.isWeekend ?? /weekend/i.test(String(opts.filePath || '')));
  const hardFails = [];
  const warnings = [];

  const { cleanBucket, wrongBucket, zhBucket, allStrings } = extractAllBuckets(data, kind);

  // Layer 1 & 2: Schema, HTML balance, Edge TTS English-only purity
  checkSchema(data, kind, { part: opts.part || 'all', isWeekend }, hardFails, warnings);
  checkBalancedHtml(allStrings, hardFails);
  checkEdgeTtsEnOnly(cleanBucket, hardFails);

  // Shared deterministic anti-mislearning rules on clean English + Chinese buckets
  for (const item of cleanBucket) {
    const res = guard.scanText(item.text, 'en_clean');
    for (const hf of res.hardFails) hardFails.push({ rule: hf.id, severity: 'error', path: item.path, message: `${hf.message}（"${hf.snippet}"）` });
    for (const wn of res.warnings) warnings.push({ rule: wn.id, severity: 'warn', path: item.path, message: `${wn.message}（"${wn.snippet}"）` });
  }
  for (const item of zhBucket) {
    const res = guard.scanText(item.text, 'zh_text');
    for (const hf of res.hardFails) hardFails.push({ rule: hf.id, severity: 'error', path: item.path, message: `${hf.message}（"${hf.snippet}"）` });
    for (const wn of res.warnings) warnings.push({ rule: wn.id, severity: 'warn', path: item.path, message: `${wn.message}（"${wn.snippet}"）` });
  }

  // Drop-in substitution & single-locus diff
  checkDropInSubstitution(data, guard, hardFails);
  checkSingleLocusDiff(data, wrongBucket, hardFails, warnings);

  // Contextual warnings: dialect sandbox, deduplication, stress marks, duration realism
  checkDialectSpelling(cleanBucket, warnings);
  checkDeDuplicationAndRealism(data, kind, warnings);

  // Optional source pack completeness reconciliation
  if (opts.packData) {
    checkPackCompleteness(data, opts.packData, kind, isWeekend, hardFails, warnings);
  }

  // Optional offline external plugins
  const plugins = opts.withPlugins ? runExternalPlugins(data, cleanBucket, warnings) : {};
  const issues = [...hardFails, ...warnings];

  return {
    ok: hardFails.length === 0,
    type: kind,
    hardFails,
    warnings,
    issues,
    plugins,
    summary: {
      cleanSentences: cleanBucket.length,
      wrongSentences: wrongBucket.length,
      totalIssues: issues.length,
      errors: hardFails.length,
      warnings: warnings.length
    }
  };
}

export { extractAllBuckets as extractBuckets, tokenOverlapRatio };

function parseCliArgs(argv) {
  const opts = { file: null, type: null, part: 'all', packPath: null, withPlugins: false, strict: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--with-plugins') opts.withPlugins = true;
    else if (a === '--strict') opts.strict = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--type' && argv[i + 1]) opts.type = argv[++i];
    else if (a === '--part' && argv[i + 1]) opts.part = argv[++i];
    else if (a === '--pack' && argv[i + 1]) opts.packPath = argv[++i];
    else if (!a.startsWith('--') && !opts.file) opts.file = a;
  }
  return opts;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const cli = parseCliArgs(process.argv.slice(2));
  if (!cli.file) {
    console.error('用法：node scripts/qa/linguistic_gate.mjs <file.json> [--type pack|rw|speaking] [--part grammar|rw|speaking] [--pack <pack.json>] [--with-plugins] [--strict] [--json]');
    process.exit(1);
  }
  const absPath = path.resolve(cli.file);
  const data = JSON.parse(fs.readFileSync(absPath, 'utf8'));
  const packData = cli.packPath && fs.existsSync(path.resolve(cli.packPath))
    ? JSON.parse(fs.readFileSync(path.resolve(cli.packPath), 'utf8'))
    : null;
  const report = runLinguisticGate(data, {
    filePath: absPath,
    type: cli.type,
    part: cli.part,
    packData,
    withPlugins: cli.withPlugins
  });

  if (cli.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    const status = report.ok ? '✅ PASS' : '❌ HARD_FAIL';
    console.log(`${status} [${report.type}] ${path.basename(absPath)} | Clean=${report.summary.cleanSentences} | HardFails=${report.summary.errors} | Warnings=${report.summary.warnings}`);
    if (cli.withPlugins) {
      console.log(`   Plugins: harper=${report.plugins.harper || 'off'}, nltk=${report.plugins.nltk || 'off'}`);
    }
    for (const iss of report.hardFails) console.log(`  ❌ [HARD:${iss.rule}] ${iss.path}: ${iss.message}`);
    for (const iss of report.warnings) console.log(`  ⚠️ [WARN:${iss.rule}] ${iss.path}: ${iss.message}`);
  }

  if (report.hardFails.length > 0 || (cli.strict && report.warnings.length > 0)) {
    process.exit(1);
  }
}
