/* ============================================================================
   Shared Text Utilities (Browser window.DTSharedText + Node ESM compatible)
   Single source of truth for contractions, Levenshtein, inflection matching,
   content tokens, and cloze blanking across frontend and CLI validators.
   ============================================================================ */
(function (root) {
  const STOPWORDS = new Set([
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'to', 'of', 'in', 'on', 'at', 'for', 'with', 'by', 'from', 'as', 'into',
    'that', 'this', 'these', 'those', 'it', 'its', 'they', 'their', 'we', 'our',
    'you', 'your', 'i', 'my', 'he', 'his', 'she', 'her', 'and', 'or', 'but',
    'not', 'no', 'so', 'if', 'when', 'while', 'which', 'who', 'what', 'how',
    'do', 'does', 'did', 'has', 'have', 'had', 'will', 'would', 'can', 'could',
    'should', 'may', 'might', 'must', 'about', 'up', 'out', 'all', 'more', 'most'
  ]);

  const CONTRACTION_PAIRS = [
    ["i'm", 'i am'], ["you're", 'you are'], ["we're", 'we are'], ["they're", 'they are'],
    ["he's", 'he is'], ["she's", 'she is'], ["it's", 'it is'], ["that's", 'that is'],
    ["there's", 'there is'], ["what's", 'what is'], ["who's", 'who is'],
    ["i've", 'i have'], ["you've", 'you have'], ["we've", 'we have'], ["they've", 'they have'],
    ["i'll", 'i will'], ["you'll", 'you will'], ["he'll", 'he will'], ["she'll", 'she will'],
    ["we'll", 'we will'], ["they'll", 'they will'], ["it'll", 'it will'],
    ["i'd", 'i would'], ["you'd", 'you would'], ["he'd", 'he would'], ["she'd", 'she would'],
    ["we'd", 'we would'], ["they'd", 'they would'],
    ["isn't", 'is not'], ["aren't", 'are not'], ["wasn't", 'was not'], ["weren't", 'were not'],
    ["don't", 'do not'], ["doesn't", 'does not'], ["didn't", 'did not'],
    ["haven't", 'have not'], ["hasn't", 'has not'], ["hadn't", 'had not'],
    ["won't", 'will not'], ["wouldn't", 'would not'], ["can't", 'cannot'],
    ["couldn't", 'could not'], ["shouldn't", 'should not'], ["mustn't", 'must not'],
    ["let's", 'let us']
  ];

  function stripHtml(str) {
    return String(str ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  }

  function escapeRegex(str) {
    return String(str ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function normalizeText(str) {
    return String(str ?? '')
      .toLowerCase()
      .replace(/[\u2018\u2019`]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/[-–—]/g, ' ')
      .replace(/[^a-z0-9'\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function expandContractions(str) {
    let out = normalizeText(str);
    for (const [shortForm, fullForm] of CONTRACTION_PAIRS) {
      out = out.replace(new RegExp(`\\b${escapeRegex(shortForm)}\\b`, 'g'), fullForm);
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  function normalizeKey(str) {
    return normalizeText(str).replace(/[^a-z0-9\s']/g, '').replace(/\s+/g, ' ').trim();
  }

  function levenshtein(a, b) {
    const s = String(a ?? '');
    const t = String(b ?? '');
    if (s === t) return 0;
    const m = s.length;
    const n = t.length;
    if (!m) return n;
    if (!n) return m;
    let prev = new Array(n + 1);
    let curr = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      for (let j = 1; j <= n; j++) {
        const cost = s[i - 1] === t[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      [prev, curr] = [curr, prev];
    }
    return prev[n];
  }

  function contentTokens(text, minLen = 3) {
    const re = new RegExp(`[a-z]{${minLen},}`, 'g');
    const words = stripHtml(text).toLowerCase().match(re) || [];
    return Array.from(new Set(words.filter(w => !STOPWORDS.has(w))));
  }

  function tokenOverlapRatio(a, b) {
    const ta = contentTokens(a);
    const tb = new Set(contentTokens(b));
    if (!ta.length || !tb.size) return 0;
    let hit = 0;
    for (const w of ta) if (tb.has(w)) hit++;
    return hit / Math.min(ta.length, tb.size);
  }

  function buildWordInflectionVariants(word) {
    const raw = normalizeText(word);
    if (!raw) return [];
    const set = new Set([raw]);
    if (!raw.includes(' ') && raw.length >= 3) {
      set.add(`${raw}s`);
      set.add(`${raw}es`);
      set.add(`${raw}ed`);
      set.add(`${raw}ing`);
      if (raw.endsWith('e')) {
        set.add(`${raw}d`);
        set.add(`${raw.slice(0, -1)}ing`);
      }
      if (raw.endsWith('y') && !/[aeiou]y$/.test(raw)) {
        set.add(`${raw.slice(0, -1)}ies`);
        set.add(`${raw.slice(0, -1)}ied`);
      }
      if (raw.endsWith('s') && raw.length > 3) set.add(raw.slice(0, -1));
      if (raw.endsWith('ed') && raw.length > 4) {
        set.add(raw.slice(0, -2));
        set.add(raw.slice(0, -1));
      }
      if (raw.endsWith('ing') && raw.length > 5) {
        set.add(raw.slice(0, -3));
        set.add(`${raw.slice(0, -3)}e`);
      }
    }
    return Array.from(set);
  }

  function matchesWordOrInflection(text, target) {
    const hay = ` ${normalizeText(text)} `;
    const variants = buildWordInflectionVariants(target);
    return variants.some(v => new RegExp(`\\b${escapeRegex(v)}\\b`, 'i').test(hay));
  }

  function formatDateYmd(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function addDaysYmd(dateStr, days) {
    const d = new Date(`${String(dateStr).slice(0, 10)}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + Number(days || 0));
    return d.toISOString().slice(0, 10);
  }

  function buildClozeFromWords(sentence, targets) {
    let out = String(sentence ?? '');
    const list = Array.isArray(targets) ? targets : [targets];
    for (const raw of list) {
      const t = String(raw || '').trim();
      if (!t) continue;
      const re = new RegExp(`\\b${escapeRegex(t)}\\b`, 'i');
      if (re.test(out)) {
        out = out.replace(re, '_____');
      }
    }
    return out;
  }

  const api = {
    STOPWORDS,
    CONTRACTION_PAIRS,
    stripHtml,
    escapeRegex,
    normalizeText,
    expandContractions,
    normalizeKey,
    levenshtein,
    contentTokens,
    tokenOverlapRatio,
    buildWordInflectionVariants,
    matchesWordOrInflection,
    formatDateYmd,
    addDaysYmd,
    buildClozeFromWords
  };

  if (typeof root !== 'undefined') root.DTSharedText = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
