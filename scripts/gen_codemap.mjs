import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'docs', '_CODEMAP.md');

const TARGET_DIRS = ['js', 'scripts', 'tools/handout'];
const EXTS = new Set(['.js', '.mjs']);

function walkDir(dirAbs, relPrefix, out) {
  for (const ent of fs.readdirSync(dirAbs, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (ent.name.startsWith('.')) continue;
    const abs = path.join(dirAbs, ent.name);
    const rel = `${relPrefix}/${ent.name}`;
    if (ent.isDirectory()) {
      walkDir(abs, rel, out);
    } else if (EXTS.has(path.extname(ent.name))) {
      out.push({ rel, abs });
    }
  }
}

function collectFiles() {
  const files = [];
  for (const dir of TARGET_DIRS) {
    const full = path.join(ROOT, dir);
    if (!fs.existsSync(full)) continue;
    walkDir(full, dir, files);
  }
  return files;
}

// Advance past parameter list (...) before searching for body '{' so default args like `opts = {}` don't false-close as 1L.
function findClosingBraceLine(raw, lineStarts, startLineIdx) {
  let pos = lineStarts[startLineIdx];
  const len = raw.length;
  let seenParamClose = false;
  let parenDepth = 0;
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
    if (!seenParamClose) {
      if (ch === '(') {
        parenDepth++;
      } else if (ch === ')' && parenDepth > 0) {
        parenDepth--;
        if (parenDepth === 0) seenParamClose = true;
      }
      pos++;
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
  if (lineCount <= 500) return '整檔';
  if (lineCount <= 700) return '分段';
  return '切片(>700L)';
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
  if (rel === 'scripts/gen_codemap.mjs') return [];
  const calls = [];
  const aliasMap = new Map();
  for (const am of raw.matchAll(/const\s+([A-Za-z_$][\w$]*)\s*=\s*window\.(__DT[A-Za-z0-9_]*Modules)\b/g)) {
    aliasMap.set(am[1], am[2]);
  }
  const targets = [...aliasMap.keys(), '(?:window\\.)?__DT[A-Za-z0-9_]*Modules'];
  const callRe = new RegExp(`\\b(${targets.join('|')})(?:\\?\\.|\\.)([A-Za-z0-9_$]+)(?:\\?\\.)?\\s*\\(\\s*(\\{|[A-Za-z_$][\\w$]*)`, 'g');
  let m;
  while ((m = callRe.exec(raw)) !== null) {
    const rawNs = m[1].replace(/^window\./, '');
    const ns = aliasMap.get(rawNs) || rawNs;
    const key = `${ns}.${m[2]}`;
    const argHead = m[3];
    let deps = [];
    if (argHead === '{') {
      const bracePos = raw.indexOf('{', m.index + m[0].length - 1);
      deps = bracePos !== -1 ? extractReturnKeys(raw, bracePos) : [];
    } else {
      deps = [argHead];
    }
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
  const winAssignRe = /^\s*window\.([A-Za-z_$][\w$]*)\s*=/;

  let moduleGlobal = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!moduleGlobal) {
      const wm = line.match(winAssignRe);
      if (wm && !wm[1].startsWith('__DT')) moduleGlobal = wm[1];
    }
    const m = line.match(topFnRe) || line.match(fnRe) || line.match(arrowRe);
    if (m) {
      const start = i + 1;
      const end = findClosingBraceLine(raw, lineStarts, i);
      const len = Math.max(1, end - start + 1);
      funcs.push({ name: m[1], start, end, len });
    }
  }

  // Extract exported symbols from ESM exports or top-level IIFE return/assignment
  const exportsSet = new Set();
  for (const em of raw.matchAll(/export\s*\{([\s\S]*?)\}/g)) {
    em[1].split(',').forEach(part => {
      const clean = part.trim().split(/\s+as\s+/)[0].trim();
      if (/^[A-Za-z_$][\w$]*$/.test(clean)) exportsSet.add(clean);
    });
  }
  for (const dm of raw.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm)) {
    exportsSet.add(dm[1]);
  }
  if (!exportsSet.size && !rel.endsWith('.mjs')) {
    const iifeEnd = raw.lastIndexOf('})();');
    const searchEnd = iifeEnd !== -1 ? iifeEnd : raw.length;
    const retIdx = raw.lastIndexOf('  return {', searchEnd);
    if (retIdx !== -1 && (searchEnd - retIdx) < 12000) {
      extractReturnKeys(raw, retIdx).forEach(k => exportsSet.add(k));
    }
  }

  const factoryRegs = scanFactoryRegistrations(rel, raw);
  const factoryCalls = scanFactoryCalls(rel, raw);
  if (!moduleGlobal && factoryRegs.length) {
    moduleGlobal = factoryRegs[0].key.split('.')[0];
  }

  return {
    rel,
    lineCount: lines.length,
    moduleGlobal,
    funcs,
    exportsList: [...exportsSet],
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

  const MAX_BYTES = 22 * 1024;
  const header = [];
  header.push('# Code Map（自動產生，勿手改）');
  header.push('');
  header.push('> 由 `node scripts/gen_codemap.mjs` 自動生成，快速定位函式起訖行號與工廠依賴。');
  header.push(`> 掃描範圍：\`js/**/*.js\`、\`scripts/**/*.mjs\`、\`tools/handout/*.js\`（共 ${entries.length} 檔、${totalLines.toLocaleString()} 行）`);
  header.push('');
  header.push('## 檔案總覽');
  header.push('');
  header.push('| 檔案 | 行數 | 策略 | 全域物件 | API |');
  header.push('|---|---:|---|---|---:|');
  for (const e of entries) {
    header.push(`| \`${e.rel}\` | ${e.lineCount} | ${readStrategy(e.lineCount)} | ${e.moduleGlobal ? `\`${e.moduleGlobal}\`` : '—'} | ${e.exportsList.length} |`);
  }
  header.push('');

  header.push('## 工廠模組與依賴契約（自動掃描）');
  header.push('');
  if (factoryMap.size === 0) {
    header.push('> 目前尚未註冊任何 `window.__DT*Modules.*` 工廠模組。');
  } else {
    header.push('| 子模組檔案 | 註冊鍵名 | 傳入 deps | API |');
    header.push('|---|---|---|---:|');
    for (const info of [...factoryMap.values()].sort((a, b) => a.key.localeCompare(b.key))) {
      const depsStr = info.deps.length
        ? `${info.deps.slice(0, 4).map(d => `\`${d}\``).join(', ')}${info.deps.length > 4 ? ` (+${info.deps.length - 4})` : ''}`
        : '—';
      header.push(`| \`${info.file}\` | \`${info.key}\` | ${depsStr} | ${info.exportsList.length} |`);
    }
  }
  header.push('');

  // Choose the lowest minLen threshold that keeps total _CODEMAP.md strictly under 22 KB
  const candidates = [20, 25, 30, 40, 50, 65, 80];
  let content = '';
  let chosenMinLen = candidates[candidates.length - 1];
  for (const minLen of candidates) {
    const out = [...header];
    out.push(`## 函式行號索引（\`>=${minLen}L\`；\`[LARGE]\` 表 >150L）`);
    out.push('');
    for (const e of entries) {
      const shown = e.funcs.filter(f => f.len >= minLen);
      if (!shown.length) continue;
      const fmt = shown.map(f => `${f.name}:${f.start}-${f.end}${f.len > 150 ? '[LARGE]' : ''}`).join(' · ');
      out.push(`- \`${e.rel}\` (${e.lineCount}L): ${fmt}`);
    }
    out.push('');
    const draft = out.join('\n');
    content = draft;
    chosenMinLen = minLen;
    if (Buffer.byteLength(draft, 'utf8') < MAX_BYTES) break;
  }

  fs.writeFileSync(OUT_PATH, content, 'utf8');
  const bytes = Buffer.byteLength(content, 'utf8');
  console.log(`Generated ${path.relative(ROOT, OUT_PATH)} (${entries.length} files, ${factoryMap.size} factories, minFn=${chosenMinLen}L, ${(bytes / 1024).toFixed(1)} KB)`);
  if (bytes >= MAX_BYTES) {
    console.warn(`[WARN] docs/_CODEMAP.md exceeded 22 KB budget (${bytes} bytes)`);
  }
}

main();
