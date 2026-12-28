/* ============================================================================
   DTExamLongShared — Shared Weekend Exam-Long Helpers (Reading & Listening)
   ============================================================================ */
window.DTExamLongShared = (() => {
  const C = () => window.DTCore;

  function formatBreakdownToNote(bd, fallbackZh = '') {
    if (!bd) return null;
    if (typeof bd === 'string') {
      const text = bd.trim();
      if (!text) return null;
      return {
        zh: String(fallbackZh || '').trim(),
        key_vocab: '',
        grammar_tip: text
      };
    }
    if (typeof bd !== 'object') return null;
    const kp = Array.isArray(bd.keyPoints) ? bd.keyPoints.filter(Boolean).join('；') : (bd.key_vocab || bd.grammar || '');
    return {
      zh: bd.zh || String(fallbackZh || '').trim(),
      key_vocab: kp,
      grammar_tip: bd.structure || bd.grammar_tip || bd.tip || ''
    };
  }

  function scrollToNoteElement(elId) {
    setTimeout(() => {
      const el = document.getElementById(elId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }

  return {
    formatBreakdownToNote,
    scrollToNoteElement
  };
})();
