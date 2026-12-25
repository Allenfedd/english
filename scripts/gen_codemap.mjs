import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'docs', '_CODEMAP.md');

const TARGET_DIRS = ['js', 'scripts'];
const EXTS = new Set(['.js', '.mjs']);

function collectFiles() {
  const files = [];
  for (const dir of TARGET_DIRS) {
    const full = path.join(ROOT, dir);
    if (!fs.existsSync(full)) continue;
    for (const name of fs.readdirSync(full).sort()) {
      const ext = path.extname(name);
      if (!EXTS.has(ext)) continue;
      files.push({ rel: `${dir}/${name}`, abs: path.join(full, name) });
    }
  }
  return files;
}

function scanFile(rel, abs) {
  const raw = fs.readFileSync(abs, 'utf8');
  const lines = raw.split(/\r?\n/);
  const funcs = [];
  const fnRe = /^(?:\s{2,4}|\s*export\s+)(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/;
  const topFnRe = /^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/;
  const winAssignRe = /^window\.([A-Za-z_$][\w$]*)\s*=/;

  let moduleGlobal = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!moduleGlobal) {
      const wm = line.match(winAssignRe);
      if (wm) moduleGlobal = wm[1];
    }
    const m = line.match(topFnRe) || line.match(fnRe);
    if (m) {
      funcs.push(`${m[1]}:L${i + 1}`);
    }
  }

  // Extract exported symbols from ESM `export { ... }` or final IIFE `return { ... }`
  const exportsList = [];
  const esmMatches = raw.matchAll(/export\s*\{([\s\S]*?)\}/g);
  for (const em of esmMatches) {
    em[1].split(',').forEach(part => {
      const clean = part.trim().split(/\s+as\s+/)[0].trim();
      if (/^[A-Za-z_$][\w$]*$/.test(clean)) exportsList.push(clean);
    });
  }
  if (!exportsList.length) {
    const retIdx = raw.lastIndexOf('  return {');
    if (retIdx !== -1) {
      const tail = raw.slice(retIdx);
      const endIdx = tail.indexOf('};');
      if (endIdx !== -1) {
        const body = tail.slice('  return {'.length, endIdx);
        body.split(',').forEach(part => {
          const clean = part.replace(/\/\/.*$/gm, '').trim().split(':')[0].trim();
          if (/^[A-Za-z_$][\w$]*$/.test(clean)) exportsList.push(clean);
        });
      }
    }
  }

  return { rel, lineCount: lines.length, moduleGlobal, funcs, exportsList };
}

function main() {
  const files = collectFiles();
  const entries = files.map(f => scanFile(f.rel, f.abs));
  const totalLines = entries.reduce((sum, e) => sum + e.lineCount, 0);

  const out = [];
  out.push('# Code Map（自動產生，勿手改）');
  out.push('');
  out.push('> 由 `node scripts/gen_codemap.mjs` 自動生成，用來讓 AI 模型快速定位函式行號，避免整檔重讀大檔。');
  out.push(`> 掃描範圍：\`js/*.js\`、\`scripts/*.mjs\`（共 ${entries.length} 檔、${totalLines.toLocaleString()} 行）`);
  out.push('');
  out.push('## 檔案總覽');
  out.push('');
  out.push('| 檔案 | 行數 | 全域物件 | 匯出 API 數 |');
  out.push('|---|---:|---|---:|');
  for (const e of entries) {
    out.push(`| \`${e.rel}\` | ${e.lineCount} | ${e.moduleGlobal ? `\`${e.moduleGlobal}\`` : '—'} | ${e.exportsList.length} |`);
  }
  out.push('');
  out.push('## 函式行號索引');
  out.push('');
  for (const e of entries) {
    out.push(`### \`${e.rel}\` (${e.lineCount} lines)`);
    if (e.exportsList.length) {
      out.push(`- **Exports**: ${e.exportsList.map(x => `\`${x}\``).join(', ')}`);
    }
    if (e.funcs.length) {
      out.push(`- **Functions**: ${e.funcs.join(' · ')}`);
    }
    out.push('');
  }

  fs.writeFileSync(OUT_PATH, out.join('\n'), 'utf8');
  const bytes = Buffer.byteLength(out.join('\n'), 'utf8');
  console.log(`Generated ${path.relative(ROOT, OUT_PATH)} (${entries.length} files, ${(bytes / 1024).toFixed(1)} KB)`);
}

main();
