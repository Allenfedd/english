#!/usr/bin/env node
/**
 * Optional single-file offline HTML bundler for handouts.
 * Inlines handout_shell.css, template-specific CSS, handout_shell.js, and JSON payload
 * into one self-contained HTML file (only run when user explicitly requests offline HTML).
 *
 * Usage:
 *   node scripts/bundle_handout_offline.mjs <handout.json> [--out <output.html>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const TPL_DIR = path.join(ROOT, 'tools', 'handout');

export function bundleHandoutHtml(jsonPath, opts = {}) {
  const absJson = path.resolve(jsonPath);
  const data = JSON.parse(fs.readFileSync(absJson, 'utf8'));
  const base = path.basename(absJson, '.json');
  const isSpeaking = opts.kind === 'speaking' || base.includes('speaking') || (Array.isArray(data?.scripts) && !Array.isArray(data?.reading));
  const tplFile = path.join(TPL_DIR, isSpeaking ? 'speaking_template.html' : 'rw_template.html');
  let html = fs.readFileSync(tplFile, 'utf8');

  // Inline local stylesheets (<link rel="stylesheet" href="...css(?v=...)">)
  html = html.replace(/<link\s+rel=["']stylesheet["']\s+href=["']([^"'?#]+\.css)(?:\?[^"']*)?["']\s*\/?>/gi, (m, href) => {
    if (/^https?:\/\//i.test(href)) return m;
    const cssPath = path.join(TPL_DIR, href);
    if (!fs.existsSync(cssPath)) return m;
    return `<style>\n${fs.readFileSync(cssPath, 'utf8')}\n</style>`;
  });

  // Inline local scripts (<script src="...js(?v=...)"></script>)
  html = html.replace(/<script\s+src=["']([^"'?#]+\.js)(?:\?[^"']*)?["']\s*><\/script>/gi, (m, src) => {
    if (/^https?:\/\//i.test(src)) return m;
    const jsPath = path.join(TPL_DIR, src);
    if (!fs.existsSync(jsPath)) return m;
    return `<script>\n${fs.readFileSync(jsPath, 'utf8')}\n</script>`;
  });

  // Inject JSON payload safely (escape closing script tags)
  const jsonStr = JSON.stringify(data, null, 2).replace(/<\/script/gi, '<\\/script');
  if (!html.includes('__JSON_DATA__')) {
    throw new Error(`Placeholder __JSON_DATA__ missing in ${tplFile}`);
  }
  html = html.replace('__JSON_DATA__', () => jsonStr);
  return html;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const outArg = outIdx >= 0 ? args[outIdx + 1] : null;
  const skip = new Set(outArg ? [outArg] : []);
  const jsonArg = args.find(a => !a.startsWith('--') && !skip.has(a));
  if (!jsonArg) {
    console.error('用法：node scripts/bundle_handout_offline.mjs <handout.json> [--out <output.html>]');
    process.exit(1);
  }
  const html = bundleHandoutHtml(jsonArg);
  const outPath = outArg ? path.resolve(outArg) : path.resolve(jsonArg).replace(/\.json$/i, '.html');
  fs.writeFileSync(outPath, html, 'utf8');
  console.log(`✅ Offline HTML bundled -> ${outPath} (${(html.length / 1024).toFixed(1)} KB)`);
}
