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

function validateSpeakingSchema(baseName, data) {
  const issues = [];
  const rules = data?.pronunciationLab?.rules;
  if (Array.isArray(rules)) {
    rules.forEach((r, i) => {
      if (!r || !r.name || !r.explanation || !r.example) {
        issues.push(`pronunciationLab.rules[${i}] 缺少 name/explanation/example（易變空白）`);
      }
    });
  }
  const radar = data?.accentRadar;
  if (Array.isArray(radar)) {
    radar.forEach((item, i) => {
      const hasArr = Array.isArray(item?.accents) && item.accents.length > 0;
      const hasFlat = ['us', 'uk', 'au', 'nz', 'ie'].some(k => Boolean(item?.[k]));
      if (!hasArr && !hasFlat) {
        issues.push(`accentRadar[${i}] 的 accents 須為陣列 [{ code, label, note }] 或頂層 us/uk/au/nz/ie`);
      }
    });
  }
  const app = data?.appendix || {};
  if (Array.isArray(app.quickDrills)) {
    app.quickDrills.forEach((q, i) => {
      if (!q || typeof q !== 'object' || !q.zh || !q.en) {
        issues.push(`appendix.quickDrills[${i}] 須為物件 { zh, en, hint? }`);
      }
    });
  }
  if (Array.isArray(app.rapidReplies)) {
    app.rapidReplies.forEach((r, i) => {
      if (!r || typeof r !== 'object' || !r.prompt_en || !r.reply_en) {
        issues.push(`appendix.rapidReplies[${i}] 缺少 prompt_en 或 reply_en`);
      }
    });
  }
  if (Array.isArray(app.qaBank)) {
    app.qaBank.forEach((q, i) => {
      if (!q || typeof q !== 'object' || !q.question || !q.dailySample || !q.examSample) {
        issues.push(`appendix.qaBank[${i}] 缺少 question/dailySample/examSample`);
      }
    });
  }
  if (app.ieltsNotes && !Array.isArray(app.ieltsNotes) && typeof app.ieltsNotes !== 'string') {
    issues.push('appendix.ieltsNotes 須為字串陣列（物件會被 JSON.stringify 印出）');
  }
  if (issues.length) {
    console.warn(`[SCHEMA WARN] ${baseName}.json:\n  - ${issues.join('\n  - ')}`);
  }
  return issues;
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
  let schemaIssueCount = 0;
  for (const jf of jsonFiles) {
    const baseName = jf.replace(/\.json$/i, '');
    const data = JSON.parse(fs.readFileSync(path.join(HANDOUT_DIR, jf), 'utf8'));
    const meta = inferMeta(baseName, data);
    if (meta.kind === 'speaking') {
      schemaIssueCount += validateSpeakingSchema(baseName, data).length;
    }
    items.push(meta);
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
  console.log(`Extracted ${extractedCount} JSON file(s). Indexed ${items.length} handout(s) -> ${MANIFEST_PATH}${schemaIssueCount ? ` (${schemaIssueCount} schema warning(s))` : ''}`);
}

main();
