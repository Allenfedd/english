#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { runLinguisticGate } from './qa/linguistic_gate.mjs';
import { buildReviewBundle } from './qa/extract_review_digest.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const HANDOUT_DIR = path.join(ROOT, 'data', 'handout');
const PACKS_DIR = path.join(ROOT, 'data', 'packs');
const MANIFEST_PATH = path.join(HANDOUT_DIR, 'manifest.json');

function extractEmbeddedJson(htmlText, fileName) {
  const m = htmlText.match(/<script\s+type=["']application\/json["']\s+id=["']data["']\s*>([\s\S]*?)<\/script>/i);
  if (!m) return null;
  const raw = m[1].trim();
  if (!raw || raw === '__JSON_DATA__') return null;
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in ${fileName}: ${err.message}`);
  }
}

function inferMeta(baseName, data) {
  const isWeekend = /weekend/i.test(baseName) || Boolean(data?.isWeekend);
  const kind = baseName.includes('reading-writing') ? 'rw' : (baseName.includes('speaking') ? 'speaking' : 'rw');
  const dateMatch = baseName.match(/^(\d{4}-\d{2}-\d{2})/);
  const date = data?.date || (dateMatch ? dateMatch[1] : '');
  const seqMatch = baseName.match(/^\d{4}-\d{2}-\d{2}-(\d+)-/);
  const tailMatch = baseName.match(/-(\d+)$/);
  const seq = seqMatch ? Number(seqMatch[1]) : (tailMatch ? Number(tailMatch[1]) : 1);
  const kindLabel = kind === 'rw' ? '讀寫講義' : '口說講義';
  let label = isWeekend ? `週末${kindLabel}` : kindLabel;
  if (seq > 1) label += `（第 ${seq} 包）`;
  return {
    id: baseName,
    date,
    seq,
    kind,
    isWeekend,
    label,
    title: String(data?.title || label).trim(),
    file: `${baseName}.json`,
    legacyHtml: fs.existsSync(path.join(HANDOUT_DIR, `${baseName}.html`)) ? `${baseName}.html` : null
  };
}

function resolvePackFile(meta) {
  const candidates = [];
  if (meta.isWeekend) {
    if (meta.seq > 1) candidates.push(`${meta.date}-weekend-${meta.seq}.json`);
    candidates.push(`${meta.date}-weekend.json`);
  } else {
    if (meta.seq > 1) candidates.push(`${meta.date}-${meta.seq}.json`);
    candidates.push(`${meta.date}.json`);
  }
  for (const name of candidates) {
    const full = path.join(PACKS_DIR, name);
    if (fs.existsSync(full)) return full;
  }
  return null;
}

function selectIncrementalTargets(items, scanAll) {
  if (scanAll) return items;
  // O(1) incremental scan: recent 3 unique dates (or at least 2 most recently modified files)
  const uniqueDates = [...new Set(items.map(i => i.date).filter(Boolean))].sort().reverse().slice(0, 3);
  const dateSet = new Set(uniqueDates);
  const byDate = items.filter(i => dateSet.has(i.date));
  if (byDate.length >= 2) return byDate;
  return items.slice(0, 2);
}

function main() {
  if (!fs.existsSync(HANDOUT_DIR)) {
    console.error(`Missing directory: ${HANDOUT_DIR}`);
    process.exit(1);
  }

  let extractedCount = 0;
  const htmlFiles = fs.readdirSync(HANDOUT_DIR)
    .filter(f => f.endsWith('.html') && f !== 'index.html')
    .sort();

  const forceExtract = process.argv.includes('--force');
  const scanAll = process.argv.includes('--all');
  for (const file of htmlFiles) {
    const baseName = file.replace(/\.html$/i, '');
    const jsonPath = path.join(HANDOUT_DIR, `${baseName}.json`);
    if (fs.existsSync(jsonPath) && !forceExtract) continue;
    const htmlText = fs.readFileSync(path.join(HANDOUT_DIR, file), 'utf8');
    const data = extractEmbeddedJson(htmlText, file);
    if (!data) {
      console.warn(`[skip] No embedded JSON found in ${file}`);
      continue;
    }
    fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    extractedCount++;
  }

  const jsonFiles = fs.readdirSync(HANDOUT_DIR)
    .filter(f => f.endsWith('.json') && f !== 'manifest.json')
    .sort()
    .reverse();

  const items = [];
  for (const jf of jsonFiles) {
    const baseName = jf.replace(/\.json$/i, '');
    const data = JSON.parse(fs.readFileSync(path.join(HANDOUT_DIR, jf), 'utf8'));
    items.push(inferMeta(baseName, data));
  }

  // Sort newest date first, then rw before speaking, then filename
  items.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    if (a.kind !== b.kind) return a.kind === 'rw' ? -1 : 1;
    return a.id.localeCompare(b.id);
  });

  // Incremental QA gate on recent 3 dates (or --all) via unified linguistic_gate.mjs
  const qaTargets = selectIncrementalTargets(items, scanAll);
  const latestModified = [...items].sort((a, b) => {
    const mA = fs.statSync(path.join(HANDOUT_DIR, a.file)).mtimeMs;
    const mB = fs.statSync(path.join(HANDOUT_DIR, b.file)).mtimeMs;
    return mB !== mA ? mB - mA : b.id.localeCompare(a.id);
  }).slice(0, 2);

  let totalHardFails = 0;
  let totalWarns = 0;
  for (const tgt of qaTargets) {
    const absPath = path.join(HANDOUT_DIR, tgt.file);
    try {
      const qaData = JSON.parse(fs.readFileSync(absPath, 'utf8'));
      const packPath = resolvePackFile(tgt);
      const packData = packPath ? JSON.parse(fs.readFileSync(packPath, 'utf8')) : null;
      const rep = runLinguisticGate(qaData, {
        filePath: absPath,
        type: tgt.kind,
        isWeekend: tgt.isWeekend,
        packData,
        withPlugins: latestModified.some(m => m.id === tgt.id)
      });
      totalHardFails += rep.hardFails.length;
      totalWarns += rep.warnings.length;
      if (rep.summary.totalIssues > 0) {
        console.warn(`[QA REPORT] ${tgt.file}: ${rep.summary.errors} hard fail(s), ${rep.summary.warnings} warning(s)`);
        for (const iss of rep.issues.slice(0, 8)) {
          console.warn(`  - [${iss.severity === 'error' ? 'HARD:' : 'WARN:'}${iss.rule}] ${iss.path}: ${iss.message}`);
        }
      } else {
        console.log(`[QA OK] ${tgt.file}: 0 issues`);
      }
    } catch (err) {
      console.error(`[QA ERROR] ${tgt.file}: ${err.message}`);
    }
  }

  // Auto-generate one-paste cross-model review packet (evals/review_latest.md)
  if (latestModified.length > 0) {
    try {
      const reviewOut = path.join(ROOT, 'evals', 'review_latest.md');
      fs.mkdirSync(path.dirname(reviewOut), { recursive: true });
      const md = buildReviewBundle(latestModified.map(t => path.join(HANDOUT_DIR, t.file)));
      fs.writeFileSync(reviewOut, md, 'utf8');
      console.log(`[REVIEW PACKET] Ready to paste -> ${reviewOut}`);
    } catch (err) {
      console.warn(`[REVIEW PACKET WARN] Could not write evals/review_latest.md: ${err.message}`);
    }
  }

  const manifest = {
    version: 1,
    updatedAt: new Date().toISOString(),
    count: items.length,
    items
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`Extracted ${extractedCount} JSON file(s). Indexed ${items.length} handout(s) -> ${MANIFEST_PATH} (QA scanned ${qaTargets.length}: ${totalHardFails} hard, ${totalWarns} warn)`);
}

main();
