import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..', '..');

/**
 * Parse local `<script src="./js/...">` tags from index.html in exact load order.
 */
export function getIndexScriptOrder() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scripts = [];
  const re = /<script\s+[^>]*src="\.\/(js\/[^"?#]+\.js)(?:\?[^"]*)?"[^>]*><\/script>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    scripts.push(m[1]);
  }
  return scripts;
}

export function createBrowserContext(overrides = {}) {
  const mem = new Map();
  const localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
    clear: () => mem.clear(),
    key: (i) => [...mem.keys()][i] ?? null,
    get length() { return mem.size; }
  };
  const noopEl = () => ({
    innerHTML: '',
    textContent: '',
    value: '',
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {},
    getAttribute: () => null,
    addEventListener() {},
    removeEventListener() {},
    appendChild() {},
    remove() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    focus() {},
    scrollIntoView() {}
  });
  const doc = {
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: noopEl,
    body: noopEl(),
    documentElement: noopEl(),
    addEventListener() {},
    removeEventListener() {}
  };
  const ctx = {
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Date,
    Math,
    JSON,
    RegExp,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Map,
    Set,
    Promise,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    URL,
    Blob,
    AbortController,
    atob,
    btoa,
    TextEncoder,
    TextDecoder,
    localStorage,
    sessionStorage: localStorage,
    document: doc,
    navigator: { userAgent: 'node-test', clipboard: { writeText: async () => {} } },
    location: { href: 'http://localhost/', search: '', hash: '' },
    speechSynthesis: { cancel() {}, speak() {}, getVoices: () => [], pause() {}, resume() {} },
    fetch: async () => ({ ok: false, status: 500, json: async () => ({}), text: async () => '' }),
    alert() {},
    confirm: () => true,
    scrollTo() {},
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    ...overrides
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.self = ctx;
  return vm.createContext(ctx);
}

/**
 * Load all index.html scripts up to and including `stopFile` (e.g. 'core.js', 'reading.js').
 */
export function loadUpTo(stopFile, ctx = createBrowserContext()) {
  const order = getIndexScriptOrder();
  const target = stopFile.startsWith('js/') ? stopFile : `js/${stopFile}`;
  const idx = order.indexOf(target);
  if (idx === -1) {
    throw new Error(`Script ${target} not found in index.html`);
  }
  const slice = order.slice(0, idx + 1);
  for (const rel of slice) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return { ctx, loaded: slice };
}

/**
 * Load all scripts listed in index.html (optionally filtered by a predicate).
 */
export function loadAllModules(ctx = createBrowserContext(), filterFn = null) {
  const order = getIndexScriptOrder();
  const list = filterFn ? order.filter(filterFn) : order;
  for (const rel of list) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return { ctx, loaded: list };
}

/**
 * Resolve every script required for the given facade base names (e.g. ['core', 'reading']),
 * automatically including any `js/<name>_*.js` or `js/<name>/*.js` sub-modules in index.html order.
 */
export function resolveScriptsForModules(baseNames) {
  const order = getIndexScriptOrder();
  const allowed = new Set();
  for (const raw of baseNames) {
    const name = raw.replace(/^js\//, '').replace(/\.js$/, '');
    allowed.add(`js/${name}.js`);
    for (const rel of order) {
      if ((rel.startsWith(`js/${name}_`) || rel.startsWith(`js/${name}/`)) && rel.endsWith('.js')) {
        allowed.add(rel);
      }
      if ((name === 'reading' || name === 'listening') && rel === 'js/exam_long_shared.js') {
        allowed.add(rel);
      }
      if (name === 'core' && (rel === 'js/shared_text.js' || rel === 'js/shared_linguistic_guard.js')) {
        allowed.add(rel);
      }
    }
  }
  return order.filter(rel => allowed.has(rel));
}

export function loadModules(baseNames, ctx = createBrowserContext()) {
  const list = resolveScriptsForModules(baseNames);
  for (const rel of list) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return { ctx, loaded: list };
}
