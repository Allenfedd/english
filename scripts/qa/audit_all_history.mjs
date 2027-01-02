#!/usr/bin/env node
/**
 * On-demand full historical audit across ALL data/handout/*.json files.
 * Keeps daily extract_handout_json.mjs O(1) fast on recent 3 days while
 * allowing full-repo sweeps whenever needed.
 *
 * Usage:
 *   node scripts/qa/audit_all_history.mjs [--with-plugins] [--json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runLinguisticGate } from './linguistic_gate.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');
const HANDOUT_DIR = path.join(ROOT, 'data', 'handout');

function main() {
  const withPlugins = process.argv.includes('--with-plugins');
  const asJson = process.argv.includes('--json');
  const files = fs.readdirSync(HANDOUT_DIR)
    .filter(f => f.endsWith('.json') && f !== 'manifest.json')
    .sort()
    .reverse();

  const summary = { totalFiles: files.length, hardFailFiles: 0, totalHardFails: 0, totalWarnings: 0, reports: [] };
  for (const f of files) {
    const abs = path.join(HANDOUT_DIR, f);
    const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const kind = f.includes('speaking') ? 'speaking' : 'rw';
    const rep = runLinguisticGate(data, { type: kind, fileName: f, withPlugins });
    if (rep.hardFails.length > 0) summary.hardFailFiles++;
    summary.totalHardFails += rep.hardFails.length;
    summary.totalWarnings += rep.warnings.length;
    summary.reports.push({
      file: f,
      hardFails: rep.hardFails.length,
      warnings: rep.warnings.length,
      topIssues: [...rep.hardFails, ...rep.warnings].slice(0, 4)
    });
  }

  if (asJson) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`Audited ${summary.totalFiles} handout(s): ${summary.hardFailFiles} with HARD_FAIL (${summary.totalHardFails} total), ${summary.totalWarnings} warnings.`);
    for (const r of summary.reports) {
      if (r.hardFails > 0 || r.warnings > 0) {
        console.log(`  - ${r.file}: ${r.hardFails} HARD_FAIL, ${r.warnings} WARN`);
      }
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
