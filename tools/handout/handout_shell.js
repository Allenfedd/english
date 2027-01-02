/* ============================================================================
   Shared Handout Shell Helpers (Escaping, Blockers, ?id= Loader, Prefs)
   Used by tools/handout/rw_template.html and speaking_template.html.
   ============================================================================ */
(function (root) {
  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeHtmlAttr(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function allowMark(str) {
    return esc(str).replace(/&lt;mark&gt;(.*?)&lt;\/mark&gt;/g, '<mark>$1</mark>');
  }

  function allowPauseMark(str) {
    return esc(str)
      .replace(/\*\*(.+?)\*\*/g, '<strong class="stress">$1</strong>')
      .replace(/&lt;(?:b|strong)&gt;(.*?)&lt;\/(?:b|strong)&gt;/g, '<strong class="stress">$1</strong>')
      .replace(/(\s)\/(\s)/g, '$1<span class="pause-sep">/</span>$2');
  }

  function buildBlockerPatterns(blockerGloss) {
    if (!Array.isArray(blockerGloss) || !blockerGloss.length) return [];
    return blockerGloss
      .filter(b => b && typeof b.word === 'string' && b.word.trim().length >= 3)
      .sort((a, b) => b.word.trim().length - a.word.trim().length)
      .map(b => {
        const w = b.word.trim();
        const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const stem = w.endsWith('e') && !w.includes(' ')
          ? `${escaped.slice(0, -1)}(?:e|es|ed|ing)`
          : `${escaped}(?:s|es|ed|ing)?`;
        const title = escapeHtmlAttr(`${b.zh || ''}${b.cefr ? `（${b.cefr}）` : ''}`);
        return { re: new RegExp(`\\b(${stem})\\b`, 'gi'), title };
      });
  }

  function highlightBlockers(htmlStr, list) {
    let out = String(htmlStr ?? '');
    if (!Array.isArray(list) || !list.length) return out;
    const patterns = buildBlockerPatterns(list);
    for (const bp of patterns) {
      out = out.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, text) => {
        if (tag) return tag;
        return text.replace(bp.re, `<mark class="bg-hl" title="${bp.title}">$1</mark>`);
      });
    }
    return out;
  }

  function parseStepParts(rawStep, si, total, finalLabel = '高階完整版') {
    const str = String(rawStep ?? '').trim();
    const m = str.match(/^([^：:]{1,26})[：:]\s*(.+)$/);
    if (m) return { tag: m[1].trim(), text: m[2].trim() };
    const fallback = si === total - 1 ? `Step ${si + 1}｜${finalLabel}` : `Step ${si + 1}`;
    return { tag: fallback, text: str };
  }

  const TRAP_TAG_ZH = {
    paraphrase: '同義替換',
    verbatim_lure: '原字誘答',
    similar_sound: '近似音陷阱',
    self_correction: '自我修正',
    not_given_overreach: '過度推論',
    extreme_word: '極端用詞',
    partial_match: '部分符合',
    wrong_speaker: '說話者錯位',
    wrong_time: '時間錯位',
    opposite: '語意相反',
    word_limit: '字數限制',
    grammar_fit: '文法搭配',
    time_pressure: '時間壓力',
    distractor_proposal: '干擾提案',
    turning_point: '關鍵轉折',
    status_reversal: '立場反轉',
    refuted_hypothesis: '遭推翻假設'
  };

  async function loadHandoutData(opts = {}) {
    const qs = new URLSearchParams(location.search);
    const id = qs.get('id');
    const embed = qs.get('embed') === '1';
    const src = id ? `../../data/handout/${id}.json` : qs.get('src');
    const targetEl = opts.errorTargetId ? document.getElementById(opts.errorTargetId) : document.body;

    let data = null;
    if (src) {
      const valid = id
        ? /^[a-zA-Z0-9._-]+$/.test(id)
        : /^(?:\.\.\/){0,2}data\/handout\/[a-zA-Z0-9._-]+\.json$/.test(src);
      if (!valid) {
        if (targetEl) targetEl.innerHTML = '<main style="padding:32px;font-family:sans-serif">無效的講義路徑</main>';
        return { data: null, src, embed };
      }
      try {
        const resp = await fetch(src, { cache: 'no-cache' });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        data = await resp.json();
      } catch (err) {
        if (targetEl) targetEl.innerHTML = '<main style="padding:32px;font-family:sans-serif">無法載入講義資料：' + esc(err && err.message || err) + '</main>';
        return { data: null, src, embed };
      }
    } else {
      const el = document.getElementById('data');
      data = JSON.parse(el ? el.textContent : '{}');
    }
    return { data, src, embed };
  }

  function mountBackLink(src, embed) {
    if (!src || embed || document.getElementById('back-to-handouts')) return;
    const back = document.createElement('a');
    back.id = 'back-to-handouts';
    back.href = '../../data/handout/index.html';
    back.textContent = '← 講義目錄';
    back.style.cssText = 'position:fixed;left:14px;bottom:14px;z-index:999;padding:7px 14px;border-radius:999px;text-decoration:none;font-size:12.5px;font-weight:600;transition:color .15s,border-color .15s;';
    document.body.appendChild(back);
  }

  function createPrefsStore(storageKey) {
    return {
      load() {
        try { return JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch { return {}; }
      },
      save(patch) {
        try {
          const cur = JSON.parse(localStorage.getItem(storageKey) || '{}');
          localStorage.setItem(storageKey, JSON.stringify({ ...cur, ...patch }));
        } catch {}
      }
    };
  }

  const api = {
    esc,
    escapeHtmlAttr,
    allowMark,
    allowPauseMark,
    buildBlockerPatterns,
    highlightBlockers,
    parseStepParts,
    TRAP_TAG_ZH,
    loadHandoutData,
    mountBackLink,
    createPrefsStore
  };

  if (typeof root !== 'undefined') root.HandoutShell = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
