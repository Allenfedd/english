#!/usr/bin/env node
/**
 * Sync local CSS/JS asset cache-busting `?v=<8hex>` hashes across HTML entrypoints.
 * Usage:
 *   node scripts/sync_asset_versions.mjs          # rewrite stale ?v= hashes in place
 *   node scripts/sync_asset_versions.mjs --check  # exit 1 if any local CSS/JS asset is stale or missing
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export const HTML_TARGETS = [
  'index.html',
  'data/handout/index.html',
  'tools/handout/rw_template.html',
  'tools/handout/speaking_template.html'
];

// Matches local href="..." / src="..." referencing .css or .js (excluding external URLs)
const ASSET_ATTR_RE = /\b(href|src)=(["'])([^"'#?]+?\.(?:css|js))(\?[^"']*)?\2/gi;

export function hashFileShort(absPath) {
  const buf = fs.readFileSync(absPath);
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

export function syncHtmlAssets({ checkOnly = false, targets = HTML_TARGETS } = {}) {
  const results = [];
  const stale = [];
  const missing = [];
  let updatedCount = 0;

  for (const relHtml of targets) {
    const absHtml = path.join(ROOT, relHtml);
    if (!fs.existsSync(absHtml)) continue;
    const htmlDir = path.dirname(absHtml);
    const original = fs.readFileSync(absHtml, 'utf8');
    let fileChanged = false;

    const rewritten = original.replace(ASSET_ATTR_RE, (full, attr, quote, rawPath, rawQuery = '') => {
      if (/^(?:https?:|\/\/|data:|blob:|mailto:)/i.test(rawPath)) return full;
      const absAsset = path.resolve(htmlDir, rawPath);
      if (!fs.existsSync(absAsset)) {
        missing.push(`${relHtml}: ${rawPath} (resolved ${path.relative(ROOT, absAsset)} not found)`);
        return full;
      }
      const expectedHash = hashFileShort(absAsset);
      const expectedQuery = `?v=${expectedHash}`;
      if (rawQuery !== expectedQuery) {
        stale.push(`${relHtml}: ${rawPath}${rawQuery} -> ${rawPath}${expectedQuery}`);
        fileChanged = true;
      }
      return `${attr}=${quote}${rawPath}${expectedQuery}${quote}`;
    });

    results.push({ file: relHtml, changed: fileChanged });
    if (fileChanged && !checkOnly) {
      fs.writeFileSync(absHtml, rewritten, 'utf8');
      updatedCount++;
    }
  }

  return { results, stale, missing, updatedCount };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const checkOnly = process.argv.includes('--check');
  const { stale, missing, updatedCount } = syncHtmlAssets({ checkOnly });

  if (missing.length) {
    console.error(`[sync_asset_versions] Missing ${missing.length} local asset(s):`);
    missing.forEach(m => console.error(`  - ${m}`));
    process.exit(1);
  }
  if (checkOnly) {
    if (stale.length) {
      console.error(`[sync_asset_versions] Found ${stale.length} stale ?v= asset hash(es). Run: node scripts/sync_asset_versions.mjs`);
      stale.slice(0, 20).forEach(s => console.error(`  - ${s}`));
      if (stale.length > 20) console.error(`  ... and ${stale.length - 20} more`);
      process.exit(1);
    }
    console.log('[sync_asset_versions] OK: all local CSS/JS asset hashes are fresh.');
    process.exit(0);
  }
  console.log(`[sync_asset_versions] Synced ${stale.length} asset reference(s) across ${updatedCount} HTML file(s).`);
}
