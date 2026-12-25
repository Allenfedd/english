/* ============================================================================
   英語實戰 v6.1+ (dt_english_os_v6) — Centralized Config & Coach Tuning Profiles
   ============================================================================ */
window.DTConfig = (() => {
  const DEFAULT_CONFIG = {
    LEVEL_PROFILES: {
      'A2+': {
        label: 'A2+ 暖身',
        wordRange: [120, 180],
        sentenceWordsTarget: [8, 13],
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
        wordRange: [260, 350],
        sentenceWordsTarget: [12, 18],
        register: 'general_workplace',
        zeroSpoiler: true,
        defaultScaffold: 'structure',
        thinkingLevel: 'medium',
        maxOutputTokens: 8192,
        maxHighValuePhrasalVerbs: 3,
        allowRegionalSlang: true
      },
      B2: {
        label: 'B2 職場',
        wordRange: [350, 480],
        sentenceWordsTarget: [15, 24],
        register: 'editorial_workplace',
        zeroSpoiler: true,
        defaultScaffold: 'highlight',
        thinkingLevel: 'medium',
        maxOutputTokens: 16384,
        maxHighValuePhrasalVerbs: 4,
        allowRegionalSlang: true
      },
      'B2+': {
        label: 'B2+ 進階職場',
        wordRange: [350, 480],
        sentenceWordsTarget: [16, 25],
        register: 'editorial_workplace',
        zeroSpoiler: true,
        defaultScaffold: 'highlight',
        thinkingLevel: 'medium',
        maxOutputTokens: 16384,
        maxHighValuePhrasalVerbs: 5,
        allowRegionalSlang: true
      },
      C1: {
        label: 'C1 學術',
        wordRange: [450, 600],
        sentenceWordsTarget: [17, 26],
        register: 'academic_nuanced',
        zeroSpoiler: true,
        defaultScaffold: 'highlight',
        thinkingLevel: 'medium',
        maxOutputTokens: 16384,
        maxHighValuePhrasalVerbs: 5,
        allowRegionalSlang: true
      },
      C1_PRO: {
        label: 'C1+ 考科',
        wordRange: [450, 600],
        sentenceWordsTarget: [18, 28],
        register: 'ielts_high_band',
        zeroSpoiler: true,
        defaultScaffold: 'highlight',
        thinkingLevel: 'medium',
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
        autoFadeVocab: { includeArchived: true },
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
        autoFadeVocab: { includeArchived: true },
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
        autoFadeVocab: { includeArchived: true },
        autoFadeGrammar: { requireStatus: 'output', hideIfBlindspot: false }
      }
    },

    MODULE_REGISTRY: {
      reading: { enabled: true, placement: 'primary', allowA2Plus: true },
      listening: { enabled: true, placement: 'primary', allowA2Plus: true },
      drama: { enabled: true, placement: 'primary', allowA2Plus: true },
      vocab: { enabled: true, placement: 'primary', allowA2Plus: false },
      grammar: { enabled: true, placement: 'primary', allowA2Plus: false },
      writing: { enabled: true, placement: 'primary', allowA2Plus: true },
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
      dailyLimits: { newSaved: 12, reviewed: 25 }
    },

    UI_PREFS: {
      defaultScaffoldMode: 'auto' // 'auto' | 'full' | 'structure' | 'highlight'
    }
  };

  function get(path, fallback) {
    if (!path) return DEFAULT_CONFIG;
    const parts = String(path).split('.');
    let cur = DEFAULT_CONFIG;
    for (let i = 0; i < parts.length; i++) {
      if (cur == null || typeof cur !== 'object' || !(parts[i] in cur)) {
        return fallback;
      }
      cur = cur[parts[i]];
    }
    return cur === undefined ? fallback : cur;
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
    DEFAULT_CONFIG,
    get,
    getLevelProfile,
    getScaffoldProfile
  };
})();
