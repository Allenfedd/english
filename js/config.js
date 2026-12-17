/* ============================================================================
   Dual-Track English OS v6 — Centralized Config & Coach Tuning Profiles
   ============================================================================ */
window.DTConfig = (() => {
  const OVERRIDE_STORAGE_KEY = 'dt_coach_config_overrides_v1';

  const DEFAULT_CONFIG = {
    LEVEL_PROFILES: {
      'A2+': {
        label: 'A2+ 暖身',
        wordRange: [120, 180],
        sentenceWordsTarget: [10, 15],
        register: 'everyday_clear',
        zeroSpoiler: false,
        defaultScaffold: 'full',
        thinkingLevel: 'low',
        maxOutputTokens: 8192,
        maxHighValuePhrasalVerbs: 1,
        allowRegionalSlang: false
      },
      B1: {
        label: 'B1 進階',
        wordRange: [220, 300],
        sentenceWordsTarget: [14, 22],
        register: 'general_workplace',
        zeroSpoiler: true,
        defaultScaffold: 'structure',
        thinkingLevel: 'low',
        maxOutputTokens: 8192,
        maxHighValuePhrasalVerbs: 3,
        allowRegionalSlang: true
      },
      B2: {
        label: 'B2 職場',
        wordRange: [250, 380],
        sentenceWordsTarget: [16, 28],
        register: 'editorial_workplace',
        zeroSpoiler: true,
        defaultScaffold: 'highlight',
        thinkingLevel: 'low',
        maxOutputTokens: 16384,
        maxHighValuePhrasalVerbs: 4,
        allowRegionalSlang: true
      },
      C1: {
        label: 'C1 學術',
        wordRange: [280, 420],
        sentenceWordsTarget: [18, 32],
        register: 'academic_nuanced',
        zeroSpoiler: true,
        defaultScaffold: 'highlight',
        thinkingLevel: 'low',
        maxOutputTokens: 16384,
        maxHighValuePhrasalVerbs: 5,
        allowRegionalSlang: true
      },
      C1_PRO: {
        label: 'C1+ 考科',
        wordRange: [320, 480],
        sentenceWordsTarget: [20, 36],
        register: 'ielts_high_band',
        zeroSpoiler: true,
        defaultScaffold: 'highlight',
        thinkingLevel: 'low',
        maxOutputTokens: 16384,
        maxHighValuePhrasalVerbs: 6,
        allowRegionalSlang: true
      }
    },

    SCAFFOLD_PROFILES: {
      full: {
        label: '全解',
        showPreReadMap: true,
        showChunks: true,
        showCoreSpan: true,
        showLitZh: true,
        blurLitZhInStage1: true,
        hideWpmPressure: true,
        autoFadeVocab: { learnedMinSrsBox: 2, includeArchived: true },
        autoFadeGrammar: { requireStatus: 'output', hideIfBlindspot: false }
      },
      structure: {
        label: '結構',
        showPreReadMap: false,
        showChunks: true,
        showCoreSpan: true,
        showLitZh: false,
        blurLitZhInStage1: true,
        hideWpmPressure: false,
        autoFadeVocab: { learnedMinSrsBox: 2, includeArchived: true },
        autoFadeGrammar: { requireStatus: 'output', hideIfBlindspot: false }
      },
      highlight: {
        label: '亮點',
        showPreReadMap: false,
        showChunks: false,
        showCoreSpan: false,
        showLitZh: false,
        blurLitZhInStage1: true,
        hideWpmPressure: false,
        autoFadeVocab: { learnedMinSrsBox: 2, includeArchived: true },
        autoFadeGrammar: { requireStatus: 'output', hideIfBlindspot: false }
      }
    },

    MODULE_REGISTRY: {
      reading: { enabled: true, placement: 'primary', allowA2Plus: true },
      listening: { enabled: true, placement: 'primary', allowA2Plus: false },
      drama: { enabled: true, placement: 'primary', allowA2Plus: false },
      vocab: { enabled: true, placement: 'primary', allowA2Plus: false },
      grammar: { enabled: true, placement: 'primary', allowA2Plus: false },
      writing: { enabled: false, placement: 'advanced_drawer', allowA2Plus: true },
      speaking_pro: { enabled: false, placement: 'advanced_drawer', allowA2Plus: true },
      exam: { enabled: false, placement: 'advanced_drawer', allowA2Plus: true }
    },

    API_TUNING: {
      enableDecision2: false, // gemini-decision-2:generateContent 目前於 v1beta 回傳 404，預設關閉避免洗紅字
      thinkingLevels: {
        readingA2Plus: 'low',
        readingB1: 'low',
        readingB2C1: 'medium',
        drama: 'medium',
        listening: 'medium',
        lookupLayer4Budget: 0
      },
      decision2DropThreshold: 0.45,
      decision2MinKeep: 2,
      decision2TimeoutMs: 6000,
      transcribeBlindspotStreak: 2,
      dailyLimits: { newSaved: 12, reviewed: 25 },
      sync: {
        minorDebounceMs: 60000,
        milestoneDebounceMs: 5000,
        maxSyncedHistory: { reading: 12, listening: 6, drama: 6, speaking: 8 },
        warnBytes: 800 * 1024
      }
    },

    UI_PREFS: {
      defaultReadingLevel: 'B2',
      defaultScaffoldMode: 'auto', // 'auto' | 'full' | 'structure' | 'highlight'
      blurStage1Zh: true,
      thinkingLevelOverride: 'auto' // 'auto' | 'low' | 'medium'
    }
  };

  function isPlainObject(val) {
    return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function deepMerge(target, source) {
    if (!isPlainObject(target) || !isPlainObject(source)) return target;
    const out = { ...target };
    Object.keys(source).forEach((k) => {
      if (isPlainObject(source[k]) && isPlainObject(out[k])) {
        out[k] = deepMerge(out[k], source[k]);
      } else if (source[k] !== undefined) {
        out[k] = Array.isArray(source[k]) ? [...source[k]] : source[k];
      }
    });
    return out;
  }

  function loadOverrides() {
    try {
      const raw = localStorage.getItem(OVERRIDE_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return isPlainObject(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveOverrides(overrides) {
    try {
      if (!overrides || !Object.keys(overrides).length) {
        localStorage.removeItem(OVERRIDE_STORAGE_KEY);
      } else {
        localStorage.setItem(OVERRIDE_STORAGE_KEY, JSON.stringify(overrides));
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function getMergedConfig() {
    return deepMerge(deepClone(DEFAULT_CONFIG), loadOverrides());
  }

  function get(path, fallback) {
    const cfg = getMergedConfig();
    if (!path) return cfg;
    const parts = String(path).split('.');
    let cur = cfg;
    for (let i = 0; i < parts.length; i++) {
      if (cur == null || typeof cur !== 'object' || !(parts[i] in cur)) {
        return fallback;
      }
      cur = cur[parts[i]];
    }
    return cur === undefined ? fallback : cur;
  }

  function setOverride(path, value) {
    const parts = String(path || '').split('.').filter(Boolean);
    if (!parts.length) return false;
    const next = loadOverrides();
    let cur = next;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!isPlainObject(cur[parts[i]])) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
    const ok = saveOverrides(next);
    if (ok) window.DTCore?.notifyConfigMutate?.();
    return ok;
  }

  function resetOverrides() {
    const ok = saveOverrides({});
    if (ok) window.DTCore?.notifyConfigMutate?.();
    return ok;
  }

  function getLevelProfile(level) {
    const profiles = get('LEVEL_PROFILES', DEFAULT_CONFIG.LEVEL_PROFILES);
    return profiles[level] || profiles.B2 || DEFAULT_CONFIG.LEVEL_PROFILES.B2;
  }

  function getScaffoldProfile(mode) {
    const profiles = get('SCAFFOLD_PROFILES', DEFAULT_CONFIG.SCAFFOLD_PROFILES);
    return profiles[mode] || profiles.highlight || DEFAULT_CONFIG.SCAFFOLD_PROFILES.highlight;
  }

  return {
    OVERRIDE_STORAGE_KEY,
    DEFAULT_CONFIG,
    get,
    getMergedConfig,
    getOverrides: loadOverrides,
    setOverride,
    resetOverrides,
    getLevelProfile,
    getScaffoldProfile
  };
})();
