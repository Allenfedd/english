/* ============================================================================
   Shared Anti-Mislearning Linguistic Guard (Browser + Node compatible)
   Lightweight deterministic check for both live AI output and CLI QA gate.
   ============================================================================ */
(function (root) {
  const DEFAULT_RULES = {
    hardErrors: [
      { id: 'DOUBLE_FUNC_WORD', scope: 'en_clean', pattern: '\\b(to|the|a|an|in|on|at|for|with|of|by|from|into|onto)\\s+\\1\\b', flags: 'i', message: '連續重複功能詞（如 to to / the the）' },
      { id: 'INVALID_DESPITE_OF', scope: 'en_clean', pattern: '\\bdespite\\s+of\\b', flags: 'i', message: '硬性語法錯：despite 不可接 of' },
      { id: 'INTRANSITIVE_PASSIVE', scope: 'en_clean', pattern: '\\b(?:was|were|is|are|been|be)\\s+(?:happened|occurred|arrived|disappeared|consisted\\s+of)\\b', flags: 'i', message: '不及物動詞誤用被動語態' },
      { id: 'TRANSITIVE_EXTRA_PREP', scope: 'en_clean', pattern: '\\b(?:discuss(?:es|ed|ing)?\\s+about|emphasiz(?:e|es|ed|ing)\\s+on|marr(?:y|ies|ied)\\s+with)\\b', flags: 'i', message: '及物動詞贅加介係詞' },
      { id: 'UNCOUNTABLE_PLURAL_OR_A', scope: 'en_clean', pattern: '\\b(?:an?\\s+(?:advice|information|equipment|furniture|luggage|homework)|informations|advices|equipments|furnitures|luggages)\\b', flags: 'i', message: '不可數名詞誤加 a/an 或複數 -s' },
      { id: 'MODAL_PLUS_TO', scope: 'en_clean', pattern: '\\b(?:must|should|might|could|would)\\s+to\\s+[a-z]{2,}\\b', flags: 'i', message: '情態助動詞後不可接 to' },
      { id: 'VERY_COMPARATIVE', scope: 'en_clean', pattern: '\\bvery\\s+(?:better|worse|faster|slower|higher|lower|cheaper|easier|harder|more\\s+[a-z]{3,})\\b', flags: 'i', message: '不可用 very 修飾比較級' },
      { id: 'COMMA_SPLICE', scope: 'en_clean', pattern: ',\\s+(?:still|however|therefore|moreover|furthermore|nevertheless|otherwise)\\s+(?:I|you|he|she|it|we|they|everyone|nobody|somebody|people|there|this|that)\\b', flags: 'i', message: '疑似逗號黏連（Comma Splice）' },
      { id: 'PROMPT_META_LEAK', scope: 'all_text', pattern: '(?:避免把過去敘事的|不可把口語省略硬標|HARD_FAIL|STRICT\\s+SCHEMA|SYSTEM\\s+PROMPT|DO\\s+NOT\\s+REUSE|SHARPNESS_ANCHORS|ANTI-MISLEARNING\\s+GATE)', flags: 'i', message: '偵測到內部 Prompt／規則指令外洩' },
      { id: 'BANNED_TERM_HUOBAN', scope: 'zh_text', pattern: '夥伴', flags: '', message: '偵測到禁用語詞「夥伴」' },
      { id: 'LEFTOVER_BLANK_IN_ANSWER', scope: 'en_filled', pattern: '_{3,}|\\[\\s*blank\\s*\\]', flags: 'i', message: '填空代回後仍殘留底線' }
    ],
    warnings: [
      { id: 'SUSPECT_COLLOCATION', scope: 'en_clean', pattern: '\\bsign(?:s|ed|ing)?\\s+(?:a\\s+)?(?:written\\s+)?rule\\b', flags: 'i', message: '不自然搭配：少用 sign a rule' },
      { id: 'SUSPECT_COLLOCATION', scope: 'en_clean', pattern: '\\btake\\s+MRT\\b', flags: '', message: '漏冠詞提醒：應為 take the MRT' },
      { id: 'AI_CLICHE_HYPE', scope: 'zh_text', pattern: '(?:考試最愛考|高分必備|出現頻率最高|超道地|一秒看懂|瞬間拉升|極為俐落)', flags: '', message: '偵測到誇飾話術' }
    ],
    articleAnExceptions: {
      useAnBeforeConsonant: ['hour', 'hours', 'hourly', 'honest', 'honestly', 'honesty', 'honor', 'honour', 'heir', 'mba', 'mri', 'mrt', 'ngo', 'hr', 'it', 'fbi', 'fda', 'nda', 'sla', 'sms', 'sql', 'suv', 'xray'],
      useABeforeVowel: ['user', 'users', 'useful', 'useless', 'usual', 'usually', 'utility', 'unit', 'units', 'unique', 'union', 'university', 'universal', 'uniform', 'united', 'usage', 'europe', 'european', 'euro', 'one', 'once', 'uk', 'us', 'usa', 'url', 'usb', 'ux', 'ui']
    }
  };

  let _rules = DEFAULT_RULES;

  function setRules(rulesObj) {
    if (rulesObj && typeof rulesObj === 'object') {
      _rules = {
        hardErrors: Array.isArray(rulesObj.hardErrors) ? rulesObj.hardErrors : DEFAULT_RULES.hardErrors,
        warnings: Array.isArray(rulesObj.warnings) ? rulesObj.warnings : DEFAULT_RULES.warnings,
        articleAnExceptions: rulesObj.articleAnExceptions || DEFAULT_RULES.articleAnExceptions
      };
    }
  }

  function stripHtml(s) {
    return String(s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  }

  function checkArticleAgreement(text) {
    const clean = stripHtml(text);
    const issues = [];
    const ex = _rules.articleAnExceptions || DEFAULT_RULES.articleAnExceptions;
    const useAnSet = new Set(ex.useAnBeforeConsonant || []);
    const useASet = new Set(ex.useABeforeVowel || []);
    const re = /\b(a|an)\s+([A-Za-z][A-Za-z0-9'-]*)/g;
    let m;
    while ((m = re.exec(clean)) !== null) {
      const art = m[1].toLowerCase();
      const nextRaw = m[2];
      const nextLow = nextRaw.toLowerCase().replace(/^['"]+|['"]+$/g, '');
      if (!nextLow || nextLow.length < 2) continue;
      // Skip uppercase acronyms unless explicitly listed (e.g. "an ATM", "a CEO")
      const isAcronym = /^[A-Z]{2,5}$/.test(nextRaw);
      let expectAn = /^[aeiou]/.test(nextLow);
      if (useAnSet.has(nextLow)) expectAn = true;
      else if (useASet.has(nextLow)) expectAn = false;
      else if (isAcronym) {
        expectAn = /^[AEFHILMNORSX]/.test(nextRaw);
      }
      if (art === 'a' && expectAn) {
        issues.push({ id: 'ARTICLE_A_AN', severity: 'error', message: `冠詞拼配錯誤：應為 "an ${nextRaw}" 而非 "a ${nextRaw}"` });
      } else if (art === 'an' && !expectAn) {
        issues.push({ id: 'ARTICLE_A_AN', severity: 'error', message: `冠詞拼配錯誤：應為 "a ${nextRaw}" 而非 "an ${nextRaw}"` });
      }
    }
    return issues;
  }

  function scanText(text, scope = 'en_clean') {
    const clean = stripHtml(text);
    if (!clean) return { hardFails: [], warnings: [] };
    const hardFails = [];
    const warnings = [];
    const matchScope = (ruleScope) => {
      if (ruleScope === 'all_text') return true;
      if (scope === 'en_filled' && (ruleScope === 'en_clean' || ruleScope === 'en_filled')) return true;
      return ruleScope === scope;
    };

    for (const r of _rules.hardErrors) {
      if (!matchScope(r.scope)) continue;
      const re = new RegExp(r.pattern, r.flags || '');
      if (re.test(clean)) {
        hardFails.push({ id: r.id, severity: 'error', message: r.message, snippet: clean.slice(0, 90) });
      }
    }
    if (scope === 'en_clean' || scope === 'en_filled') {
      for (const artIss of checkArticleAgreement(clean)) {
        hardFails.push({ ...artIss, snippet: clean.slice(0, 90) });
      }
    }
    for (const r of _rules.warnings) {
      if (!matchScope(r.scope)) continue;
      const re = new RegExp(r.pattern, r.flags || '');
      if (re.test(clean)) {
        warnings.push({ id: r.id, severity: 'warn', message: r.message, snippet: clean.slice(0, 90) });
      }
    }
    return { hardFails, warnings };
  }

  function inspectAiPayload(obj) {
    const hardFails = [];
    const warnings = [];
    const visit = (val, path) => {
      if (typeof val === 'string') {
        const isWrongField = /(?:^|\.)(?:wrong|wrong_en|wrongEn|avoid|original|learner_text)(?:\[|$)/i.test(path);
        const hasCjk = /[\u4e00-\u9fff]/.test(val);
        const hasEn = /[A-Za-z]{3,}/.test(val);
        if (!isWrongField && hasEn && !hasCjk) {
          const r = scanText(val, 'en_clean');
          r.hardFails.forEach(x => hardFails.push({ ...x, path }));
          r.warnings.forEach(x => warnings.push({ ...x, path }));
        } else if (hasCjk) {
          const r = scanText(val, 'zh_text');
          r.hardFails.forEach(x => hardFails.push({ ...x, path }));
          r.warnings.forEach(x => warnings.push({ ...x, path }));
        }
        return;
      }
      if (Array.isArray(val)) {
        val.forEach((item, idx) => visit(item, `${path}[${idx}]`));
        return;
      }
      if (val && typeof val === 'object') {
        Object.entries(val).forEach(([k, v]) => visit(v, path ? `${path}.${k}` : k));
      }
    };
    visit(obj, '');
    return { ok: hardFails.length === 0, hardFails, warnings };
  }

  const api = {
    DEFAULT_RULES,
    setRules,
    checkArticleAgreement,
    scanText,
    inspectAiPayload
  };

  if (typeof root !== 'undefined') root.DTLinguisticGuard = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
