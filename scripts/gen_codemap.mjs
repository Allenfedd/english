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

/**
 * Find the matching closing brace line (1-indexed) for the opening `{` on or after startLineIdx.
 * Skips single/double quotes, template literals (including nested ${...}), line/block comments,
 * and common regex literals so `{` / `}` inside strings or patterns do not corrupt counts.
 */
function findClosingBraceLine(raw, lineStarts, startLineIdx) {
  let pos = lineStarts[startLineIdx];
  const len = raw.length;
  // Advance to the first '{' on or after startLineIdx (handles multi-line parameter lists).
  let openIdx = -1;
  while (pos < len) {
    const ch = raw[pos];
    if (ch === '/' && raw[pos + 1] === '/') {
      const nl = raw.indexOf('\n', pos + 2);
      pos = nl === -1 ? len : nl + 1;
      continue;
    }
    if (ch === '/' && raw[pos + 1] === '*') {
      const end = raw.indexOf('*/', pos + 2);
      pos = end === -1 ? len : end + 2;
      continue;
    }
    if (ch === '\'' || ch === '"') {
      pos = skipQuoted(raw, pos, ch);
      continue;
    }
    if (ch === '`') {
      pos = skipTemplate(raw, pos);
      continue;
    }
    if (ch === '{') {
      openIdx = pos;
      break;
    }
    pos++;
  }
  if (openIdx === -1) return startLineIdx + 1;

  let depth = 0;
  let i = openIdx;
  let prevNonSpace = '';
  let prevWord = '';
  while (i < len) {
    const ch = raw[i];
    if (ch === '/' && raw[i + 1] === '/') {
      const nl = raw.indexOf('\n', i + 2);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    if (ch === '/' && raw[i + 1] === '*') {
      const end = raw.indexOf('*/', i + 2);
      i = end === -1 ? len : end + 2;
      continue;
    }
    if (ch === '\'' || ch === '"') {
      i = skipQuoted(raw, i, ch);
      prevNonSpace = ch;
      prevWord = '';
      continue;
    }
    if (ch === '`') {
      i = skipTemplate(raw, i);
      prevNonSpace = '`';
      prevWord = '';
      continue;
    }
    if (ch === '/' && isLikelyRegexStart(prevNonSpace, prevWord)) {
      i = skipRegex(raw, i);
      prevNonSpace = '/';
      prevWord = '';
      continue;
    }
    if (ch === '{') {
      depth++;
      prevNonSpace = '{';
      prevWord = '';
      i++;
      continue;
    }
    if (ch === '}') {
      depth--;
      if (depth === 0) {
        return offsetToLine(lineStarts, i);
      }
      prevNonSpace = '}';
      prevWord = '';
      i++;
      continue;
    }
    if (/[A-Za-z0-9_$]/.test(ch)) {
      let j = i;
      while (j < len && /[A-Za-z0-9_$]/.test(raw[j])) j++;
      prevWord = raw.slice(i, j);
      prevNonSpace = raw[j - 1];
      i = j;
      continue;
    }
    if (!/\s/.test(ch)) {
      prevNonSpace = ch;
      prevWord = '';
    }
    i++;
  }
  return lineStarts.length;
}

function skipQuoted(raw, start, quote) {
  let i = start + 1;
  while (i < raw.length) {
    if (raw[i] === '\\') {
      i += 2;
      continue;
    }
    if (raw[i] === quote) return i + 1;
    i++;
  }
  return raw.length;
}

function skipTemplate(raw, start) {
  let i = start + 1;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '`') return i + 1;
    if (ch === '$' && raw[i + 1] === '{') {
      i += 2;
      let depth = 1;
      let prevNonSpace = '{';
      let prevWord = '';
      while (i < raw.length && depth > 0) {
        const c = raw[i];
        if (c === '/' && raw[i + 1] === '/') {
          const nl = raw.indexOf('\n', i + 2);
          i = nl === -1 ? raw.length : nl + 1;
          continue;
        }
        if (c === '/' && raw[i + 1] === '*') {
          const end = raw.indexOf('*/', i + 2);
          i = end === -1 ? raw.length : end + 2;
          continue;
        }
        if (c === '\'' || c === '"') {
          i = skipQuoted(raw, i, c);
          prevNonSpace = c;
          prevWord = '';
          continue;
        }
        if (c === '`') {
          i = skipTemplate(raw, i);
          prevNonSpace = '`';
          prevWord = '';
          continue;
        }
        if (c === '/' && isLikelyRegexStart(prevNonSpace, prevWord)) {
          i = skipRegex(raw, i);
          prevNonSpace = '/';
          prevWord = '';
          continue;
        }
        if (c === '{') {
          depth++;
          prevNonSpace = '{';
          prevWord = '';
          i++;
          continue;
        }
        if (c === '}') {
          depth--;
          prevNonSpace = '}';
          prevWord = '';
          i++;
          continue;
        }
        if (/[A-Za-z0-9_$]/.test(c)) {
          let j = i;
          while (j < raw.length && /[A-Za-z0-9_$]/.test(raw[j])) j++;
          prevWord = raw.slice(i, j);
          prevNonSpace = raw[j - 1];
          i = j;
          continue;
        }
        if (!/\s/.test(c)) {
          prevNonSpace = c;
          prevWord = '';
        }
        i++;
      }
      continue;
    }
    i++;
  }
  return raw.length;
}

const REGEX_PREV_KEYWORDS = new Set([
  'return', 'throw', 'case', 'in', 'of', 'typeof', 'instanceof', 'void', 'delete', 'new', 'else', 'do', 'yield', 'await'
]);
const REGEX_PREV_CHARS = new Set(['', '(', '[', '{', ',', ';', ':', '=', '!', '&', '|', '?', '+', '-', '*', '%', '^', '~', '<', '>']);

function isLikelyRegexStart(prevNonSpace, prevWord) {
  if (REGEX_PREV_KEYWORDS.has(prevWord)) return true;
  if (REGEX_PREV_CHARS.has(prevNonSpace)) return true;
  return false;
}

function skipRegex(raw, start) {
  let i = start + 1;
  let inClass = false;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '\n' || ch === '\r') return start + 1;
    if (ch === '[') {
      inClass = true;
      i++;
      continue;
    }
    if (ch === ']') {
      inClass = false;
      i++;
      continue;
    }
    if (ch === '/' && !inClass) {
      i++;
      while (i < raw.length && /[a-z]/i.test(raw[i])) i++;
      return i;
    }
    i++;
  }
  return raw.length;
}

function buildLineStarts(raw) {
  const starts = [0];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '\n') starts.push(i + 1);
  }
  return starts;
}

function offsetToLine(lineStarts, offset) {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lineStarts[mid] <= offset) lo = mid + 1;
    else hi = mid - 1;
  }
  return hi + 1;
}

function readStrategy(lineCount) {
  if (lineCount <= 800) return '可整檔讀';
  if (lineCount <= 1500) return '建議分段讀';
  return '禁整檔讀（先 rg/查區間）';
}

function extractReturnKeys(raw, fromIdx) {
  const tail = raw.slice(fromIdx);
  const braceOpen = tail.indexOf('{');
  if (braceOpen === -1) return [];
  const absStart = fromIdx + braceOpen;
  let depth = 0;
  let i = absStart;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '/' && raw[i + 1] === '/') {
      const nl = raw.indexOf('\n', i + 2);
      i = nl === -1 ? raw.length : nl + 1;
      continue;
    }
    if (ch === '/' && raw[i + 1] === '*') {
      const end = raw.indexOf('*/', i + 2);
      i = end === -1 ? raw.length : end + 2;
      continue;
    }
    if (ch === '\'' || ch === '"') {
      i = skipQuoted(raw, i, ch);
      continue;
    }
    if (ch === '`') {
      i = skipTemplate(raw, i);
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        const body = raw.slice(absStart + 1, i);
        return parseTopLevelObjectKeys(body);
      }
    }
    i++;
  }
  return [];
}

function parseTopLevelObjectKeys(body) {
  const keys = [];
  let depth = 0;
  let i = 0;
  let chunkStart = 0;
  const flush = (end) => {
    const segment = body.slice(chunkStart, end)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '')
      .trim();
    if (!segment) return;
    const key = segment.split(':')[0].trim();
    if (/^[A-Za-z_$][\w$]*$/.test(key)) keys.push(key);
  };
  while (i < body.length) {
    const ch = body[i];
    if (ch === '/' && body[i + 1] === '/') {
      const nl = body.indexOf('\n', i + 2);
      i = nl === -1 ? body.length : nl + 1;
      continue;
    }
    if (ch === '/' && body[i + 1] === '*') {
      const end = body.indexOf('*/', i + 2);
      i = end === -1 ? body.length : end + 2;
      continue;
    }
    if (ch === '\'' || ch === '"') {
      i = skipQuoted(body, i, ch);
      continue;
    }
    if (ch === '`') {
      i = skipTemplate(body, i);
      continue;
    }
    if (ch === '{' || ch === '(' || ch === '[') depth++;
    else if (ch === '}' || ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      flush(i);
      chunkStart = i + 1;
    }
    i++;
  }
  flush(body.length);
  return keys;
}

function scanFactoryRegistrations(rel, raw) {
  const regs = [];
  const regRe = /window\.(__DT[A-Za-z0-9_]*Modules)\.([A-Za-z0-9_$]+)\s*=\s*(?:function|\([^)]*\)\s*=>)/g;
  let m;
  while ((m = regRe.exec(raw)) !== null) {
    const key = `${m[1]}.${m[2]}`;
    const retIdx = raw.lastIndexOf('return {');
    const exportsList = retIdx !== -1 ? extractReturnKeys(raw, retIdx) : [];
    regs.push({ rel, key, exportsList });
  }
  return regs;
}

function scanFactoryCalls(rel, raw) {
  const calls = [];
  const callRe = /(?:window\.)?(__DT[A-Za-z0-9_]*Modules)(?:\?\.)?\.([A-Za-z0-9_$]+)\s*\(\s*\{/g;
  let m;
  while ((m = callRe.exec(raw)) !== null) {
    const key = `${m[1]}.${m[2]}`;
    const bracePos = raw.indexOf('{', m.index + m[0].length - 1);
    const deps = bracePos !== -1 ? extractReturnKeys(raw, bracePos) : [];
    calls.push({ rel, key, deps });
  }
  return calls;
}

function scanFile(rel, abs) {
  const raw = fs.readFileSync(abs, 'utf8');
  const lines = raw.split(/\r?\n/);
  const lineStarts = buildLineStarts(raw);
  const funcs = [];
  const fnRe = /^(?:\s{2,4}|\s*export\s+)(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/;
  const topFnRe = /^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/;
  const arrowRe = /^(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>\s*\{/;
  const winAssignRe = /^window\.([A-Za-z_$][\w$]*)\s*=/;

  let moduleGlobal = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!moduleGlobal) {
      const wm = line.match(winAssignRe);
      if (wm) moduleGlobal = wm[1];
    }
    const m = line.match(topFnRe) || line.match(fnRe) || line.match(arrowRe);
    if (m) {
      const start = i + 1;
      const end = findClosingBraceLine(raw, lineStarts, i);
      const len = Math.max(1, end - start + 1);
      const flag = len > 150 ? '[LARGE]' : '';
      funcs.push(`${m[1]}:L${start}-L${end}(${len}L)${flag}`);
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
      exportsList.push(...extractReturnKeys(raw, retIdx));
    }
  }

  const factoryRegs = scanFactoryRegistrations(rel, raw);
  const factoryCalls = scanFactoryCalls(rel, raw);

  return {
    rel,
    lineCount: lines.length,
    moduleGlobal,
    funcs,
    exportsList,
    factoryRegs,
    factoryCalls
  };
}

function main() {
  const files = collectFiles();
  const entries = files.map(f => scanFile(f.rel, f.abs));
  const totalLines = entries.reduce((sum, e) => sum + e.lineCount, 0);

  const factoryMap = new Map();
  for (const e of entries) {
    for (const r of e.factoryRegs) {
      factoryMap.set(r.key, {
        key: r.key,
        file: r.rel,
        deps: [],
        exportsList: r.exportsList
      });
    }
  }
  for (const e of entries) {
    for (const c of e.factoryCalls) {
      const existing = factoryMap.get(c.key) || {
        key: c.key,
        file: '—',
        deps: [],
        exportsList: []
      };
      existing.deps = c.deps;
      existing.caller = e.rel;
      factoryMap.set(c.key, existing);
    }
  }

  const out = [];
  out.push('# Code Map（自動產生，勿手改）');
  out.push('');
  out.push('> 由 `node scripts/gen_codemap.mjs` 自動生成，用來讓 AI 模型快速定位函式起訖行號與工廠依賴，避免整檔重讀大檔。');
  out.push(`> 掃描範圍：\`js/*.js\`、\`scripts/*.mjs\`（共 ${entries.length} 檔、${totalLines.toLocaleString()} 行）`);
  out.push('');
  out.push('## 檔案總覽');
  out.push('');
  out.push('| 檔案 | 行數 | 讀取策略 | 全域物件 | 匯出 API 數 |');
  out.push('|---|---:|---|---|---:|');
  for (const e of entries) {
    out.push(`| \`${e.rel}\` | ${e.lineCount} | ${readStrategy(e.lineCount)} | ${e.moduleGlobal ? `\`${e.moduleGlobal}\`` : '—'} | ${e.exportsList.length} |`);
  }
  out.push('');

  out.push('## 工廠模組與依賴契約（自動掃描）');
  out.push('');
  if (factoryMap.size === 0) {
    out.push('> 目前尚未註冊任何 `window.__DT*Modules.*` 工廠模組。');
  } else {
    out.push('| 子模組檔案 | 註冊鍵名 | 主檔傳入 deps | 回傳匯出 API |');
    out.push('|---|---|---|---|');
    for (const info of [...factoryMap.values()].sort((a, b) => a.key.localeCompare(b.key))) {
      const depsStr = info.deps.length ? info.deps.map(d => `\`${d}\``).join(', ') : '—';
      const expStr = info.exportsList.length
        ? `${info.exportsList.slice(0, 12).map(x => `\`${x}\``).join(', ')}${info.exportsList.length > 12 ? ` (+${info.exportsList.length - 12})` : ''}`
        : '—';
      out.push(`| \`${info.file}\` | \`${info.key}\` | ${depsStr} | ${expStr} |`);
    }
  }
  out.push('');

  out.push('## 函式行號索引');
  out.push('');
  out.push('> 格式：`name:Lstart-Lend(NL)`；單一函式超過 150 行自動標記 `[LARGE]`，修改前請先 `rg` 定位子區段再分段讀。');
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
  console.log(`Generated ${path.relative(ROOT, OUT_PATH)} (${entries.length} files, ${factoryMap.size} factories, ${(bytes / 1024).toFixed(1)} KB)`);
}

main();
