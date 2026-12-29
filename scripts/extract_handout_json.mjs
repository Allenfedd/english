#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const HANDOUT_DIR = path.join(ROOT, 'data', 'handout');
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
  const seq = seqMatch ? Number(seqMatch[1]) : 1;
  const tailMatch = baseName.match(/-(\d+)$/);
  const part = tailMatch ? Number(tailMatch[1]) : null;
  const kindLabel = kind === 'rw' ? '讀寫講義' : '口說講義';
  let label = isWeekend ? `週末${kindLabel}` : kindLabel;
  if (seq > 1) label += `（第 ${seq} 包）`;
  if (part !== null && !seqMatch) label += ` #${part}`;
  else if (part !== null && seqMatch) label += ` #${part}`;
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

function main() {
  if (!fs.existsSync(HANDOUT_DIR)) {
    console.error(`Missing directory: ${HANDOUT_DIR}`);
    process.exit(1);
  }

  let extractedCount = 0;
  const htmlFiles = fs.readdirSync(HANDOUT_DIR)
    .filter(f => f.endsWith('.html') && f !== 'index.html')
    .sort();

  for (const file of htmlFiles) {
    const baseName = file.replace(/\.html$/i, '');
    const jsonPath = path.join(HANDOUT_DIR, `${baseName}.json`);
    const htmlText = fs.readFileSync(path.join(HANDOUT_DIR, file), 'utf8');
    const data = extractEmbeddedJson(htmlText, file);
    if (!data) {
      console.warn(`[skip] No embedded JSON found in ${file}`);
      continue;
    }
    fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    extractedCount++;
  }

  // Build manifest from ALL .json files (except manifest.json) so newly generated pure JSON handouts are auto-indexed too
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

  const manifest = {
    version: 1,
    updatedAt: new Date().toISOString(),
    count: items.length,
    items
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`Extracted ${extractedCount} JSON file(s). Indexed ${items.length} handout(s) -> ${MANIFEST_PATH}`);
}

main();
