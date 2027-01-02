#!/usr/bin/env node
/**
 * Backward-compatible thin wrapper over scripts/qa/linguistic_gate.mjs.
 * Preserves auditHandoutData / extractBuckets / tokenOverlapRatio exports and CLI flags.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runLinguisticGate, extractBuckets, tokenOverlapRatio } from './linguistic_gate.mjs';

const __filename = fileURLToPath(import.meta.url);

export { extractBuckets, tokenOverlapRatio };

export function auditHandoutData(data, opts = {}) {
  const rep = runLinguisticGate(data, opts);
  return {
    summary: rep.summary,
    plugins: rep.plugins,
    issues: rep.issues,
    hardFails: rep.hardFails,
    warnings: rep.warnings,
    ok: rep.ok
  };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const args = process.argv.slice(2);
  const fileArg = args.find(a => !a.startsWith('--'));
  const strict = args.includes('--strict');
  const jsonOut = args.includes('--json');
  const withPlugins = args.includes('--with-plugins');
  if (!fileArg) {
    console.error('用法：node scripts/qa/handout_qa.mjs <handout.json> [--strict] [--json] [--with-plugins]');
    process.exit(1);
  }
  const absPath = path.resolve(fileArg);
  const data = JSON.parse(fs.readFileSync(absPath, 'utf8'));
  const report = auditHandoutData(data, { filePath: absPath, withPlugins });
  if (jsonOut) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`📋 Handout QA: ${path.basename(absPath)} | Clean=${report.summary.cleanSentences} | Errors=${report.summary.errors} | Warnings=${report.summary.warnings}`);
    for (const iss of report.issues) {
      const tag = iss.severity === 'error' ? '❌' : '⚠️';
      console.log(`  ${tag} [${iss.rule}] ${iss.path}: ${iss.message}`);
    }
  }
  if (report.summary.errors > 0 || (strict && report.summary.totalIssues > 0)) {
    process.exit(1);
  }
}
