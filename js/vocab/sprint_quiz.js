/* ============================================================================
   Dual-Track English OS — Vocab Sprint-5 Rapid Review & Quiz Modal
   ============================================================================ */
window.__DTVocabModules = window.__DTVocabModules || {};

window.__DTVocabModules.sprintQuiz = function createVocabSprintQuiz(ctx) {
  const { C, V, st } = ctx;

  function openSprint5Modal() {
    V().stopAll();
    const due = C().getDueCounts();
    const s = C().getState();
    const part5Bank = (window.DTData && window.DTData.TOEIC_PART5_BANK) || [];
    const part5Picks = C().pickRandom(part5Bank, Math.min(2, part5Bank.length)).map(p => ({ ...p, type: 'part5' }));

    const srsNeed = 5 - part5Picks.length;
    const fixes = C().pickRandom(due.dueFixes, Math.min(2, due.dueFixes.length));
    const dueWords = C().pickRandom(due.dueWords, Math.max(0, srsNeed - fixes.length));
    let srsPicked = [...fixes, ...dueWords];

    if (srsPicked.length < srsNeed) {
      const usedIds = new Set(srsPicked.map(x => x.id));
      const extra = C().pickRandom(s.words.filter(w => !usedIds.has(w.id)), srsNeed - srsPicked.length);
      srsPicked = [...srsPicked, ...extra];
    }

    st.sprintItems = [...srsPicked, ...part5Picks];
    st.sprintIdx = 0;
    st.sprintRevealed = false;
    st.sprintScore = 0;
    st.sprintFixPassed = false;
    st.sprintLastSpoken = '';
    st.sprintPart5Answer = '';

    const modal = document.getElementById('modal-sprint5');
    if (modal) modal.classList.remove('hidden');
    renderSprint5();
  }

  function closeSprint5Modal() {
    V().stopAll();
    V().stopMic();
    const modal = document.getElementById('modal-sprint5');
    if (modal) modal.classList.add('hidden');
    ctx.render();
    if (window.DTSpeaking) window.DTSpeaking.render();
  }

  function setSprintMask(m) {
    st.sprintMaskMode = m;
    const item = st.sprintItems[st.sprintIdx];
    if (m === 'mask-en' && item) V().speak(item.word, { rate: 0.94 });
    renderSprint5();
  }

  function revealSprint() {
    st.sprintRevealed = true;
    renderSprint5();
  }

  function pickSprintPart5(opt) {
    if (st.sprintPart5Answer) return;
    const item = st.sprintItems[st.sprintIdx];
    if (!item || item.type !== 'part5') return;
    st.sprintPart5Answer = opt;
    const ok = opt === item.answer;
    if (ok) st.sprintScore++;
    C().recordGrammarAttempt?.(item.grammarTag || '#詞性與語態', ok);
    C().touchStreakToday();
    renderSprint5();
  }

  function savePart5ToSRS() {
    const item = st.sprintItems[st.sprintIdx];
    if (!item || item.type !== 'part5') return;
    const nat = item.natural_sentence || String(item.question || '').replace(/_{3,}/, item.answer);
    C().addSentenceFix({
      subtype: 'part5',
      grammarTag: item.grammarTag || '#詞性與語態',
      original: item.question,
      natural: nat,
      tip: item.tip_zh,
      track: 'TOEIC',
      level: 'B2',
      register: 'Part 5 文法'
    });
    window.DTChunkSRS?.addCard({
      type: 'error_fix',
      front_zh: item.tip_zh || 'Part 5 文法考點',
      wrong_en: item.question,
      answer_en: nat,
      source: 'vocab_part5'
    });
    C().showToast('📝 已加入間隔複習');
  }

  function sprintSpeakWordBonus() {
    const item = st.sprintItems[st.sprintIdx];
    if (!item) return;
    const btn = document.getElementById('btn-sprint-mic');
    V().startMic({
      onStart: () => { if (btn) btn.textContent = '🔴 聆聽中...'; },
      onResult: (transcript) => {
        st.sprintLastSpoken = transcript;
        if (item.type === 'sentence_fix') {
          const ratio = C().calcKeywordOverlap(transcript, item.natural);
          if (ratio >= 0.7) {
            st.sprintFixPassed = true;
            st.sprintRevealed = true;
            C().incrementSpoken(1);
            C().showToast(`✅ 修正重說過關 (${Math.round(ratio * 100)}%)！今日開口 +1`);
          } else {
            C().showToast(`辨識到「${transcript}」（吻合 ${Math.round(ratio * 100)}%），再試一次或偷看答案`);
          }
        } else {
          C().incrementSpoken(1);
          st.sprintRevealed = true;
          C().showToast(`🗣️ 唸出「${transcript}」！今日開口 +1`);
        }
        renderSprint5();
      },
      onEnd: () => { if (btn) btn.textContent = item.type === 'sentence_fix' ? '🎤 唸出自然修正版' : '🎤 唸出單字 (+1 開口)'; }
    });
  }

  function sprintCheckTypedFix() {
    const item = st.sprintItems[st.sprintIdx];
    const inp = document.getElementById('sprint-fix-input');
    const val = (inp?.value || '').trim();
    if (!item || !val) return;
    const ratio = C().calcKeywordOverlap(val, item.natural);
    if (ratio >= 0.7) {
      st.sprintFixPassed = true;
      st.sprintRevealed = true;
      st.sprintLastSpoken = val;
      C().incrementSpoken(1);
      C().showToast('✅ 修正句過關！今日開口 +1');
      renderSprint5();
    } else {
      C().showToast(`吻合度 ${Math.round(ratio * 100)}%，請照自然版本再打一次`);
    }
  }

  function answerSprint(knewIt) {
    const item = st.sprintItems[st.sprintIdx];
    if (item && item.type !== 'part5') {
      C().markItemStatus(item.id, knewIt ? 'learned' : 'review', { mode: st.sprintFixPassed ? 'output' : 'recognition' });
      if (knewIt) st.sprintScore++;
    }
    st.sprintIdx++;
    st.sprintRevealed = false;
    st.sprintFixPassed = false;
    st.sprintLastSpoken = '';
    st.sprintPart5Answer = '';
    if (st.sprintIdx >= st.sprintItems.length) {
      C().markDailyTaskDone('vocab');
    }
    renderSprint5();
  }

  function renderSprint5() {
    const body = document.getElementById('sprint5-body');
    if (!body) return;

    if (!st.sprintItems.length || st.sprintIdx >= st.sprintItems.length) {
      body.innerHTML = `
        <div class="text-center py-6 space-y-3">
          <div class="text-3xl">⚡</div>
          <h4 class="text-lg font-bold" style="color:var(--fg);">5 題碎片快測完成！</h4>
          <p class="text-sm font-serif-zh" style="color:var(--muted);">本輪答對／熟記 <strong style="color:var(--sage);">${st.sprintScore} / ${st.sprintItems.length}</strong> 題，複習排程與每日任務進度已更新。</p>
          <div class="flex justify-center gap-2 pt-2">
            <button onclick="DTVocab.openSprint5Modal()" class="btn-press px-4 py-2.5 rounded-xl text-xs font-semibold"
              style="background:var(--accent);color:var(--accent-fg);">再刷 5 題</button>
            <button onclick="DTVocab.closeSprint5Modal()" class="btn-press px-4 py-2.5 rounded-xl text-xs"
              style="background:var(--elevated);color:var(--fg);">完成關閉</button>
          </div>
        </div>
      `;
      return;
    }

    const item = st.sprintItems[st.sprintIdx];
    const progress = `${st.sprintIdx + 1} / ${st.sprintItems.length}`;

    if (item.type === 'part5') {
      const answered = !!st.sprintPart5Answer;
      const isCorrect = st.sprintPart5Answer === item.answer;
      body.innerHTML = `
        <div class="space-y-4">
          <div class="flex items-center justify-between text-xs">
            <span class="px-2.5 py-0.5 rounded-full font-semibold" style="background:var(--info-bg);color:var(--info);">⚡ TOEIC Part 5 秒殺文法 · ${C().escapeHtml(item.grammarTag)}</span>
            <span class="font-mono" style="color:var(--muted);">${progress}</span>
          </div>
          <div class="p-4 rounded-2xl font-en text-sm sm:text-base leading-relaxed font-medium" style="background:var(--elevated);color:var(--fg);">
            ${C().escapeHtml(item.question)}
          </div>
          <div class="grid grid-cols-2 gap-2">
            ${item.options.map(opt => {
              let style = 'background:var(--elevated);color:var(--fg);';
              if (answered) {
                if (opt === item.answer) style = 'background:var(--success-bg);color:var(--success);outline:1.5px solid var(--success);';
                else if (opt === st.sprintPart5Answer) style = 'background:var(--error-bg);color:var(--error);outline:1.5px solid var(--error);';
              }
              return `<button ${answered ? 'disabled' : ''} onclick="DTVocab.pickSprintPart5('${C().escapeAttr(opt)}')"
                class="btn-press py-2.5 px-3 rounded-xl font-en text-sm font-semibold text-center" style="${style}">${C().escapeHtml(opt)}</button>`;
            }).join('')}
          </div>
          ${answered ? `
            <div class="p-3.5 rounded-2xl space-y-2 text-xs" style="background:var(--elevated);">
              <div class="font-semibold" style="color:${isCorrect ? 'var(--success)' : 'var(--error)'};">${isCorrect ? '✅ 答對了！' : `❌ 正解是 ${C().escapeHtml(item.answer)}`}</div>
              <div style="color:var(--fg-soft);">${C().escapeHtml(item.tip_zh)}</div>
              <div class="flex items-center justify-between gap-2 pt-1">
                <button onclick="DTVocab.savePart5ToSRS()" class="btn-press px-3 py-1.5 rounded-lg font-semibold" style="background:var(--accent-soft);color:var(--accent);">+ 加入間隔複習</button>
                <button onclick="DTVocab.answerSprint(false)" class="btn-press px-4 py-1.5 rounded-lg font-semibold" style="background:var(--accent);color:var(--accent-fg);">下一題 →</button>
              </div>
            </div>
          ` : ''}
        </div>
      `;
      return;
    }

    const subtypeMeta = {
      speaking: { label: '🎯 口說錯句回流', bg: 'var(--accent-soft)', fg: 'var(--accent)' },
      listening: { label: '🎧 聽力盲點句', bg: 'var(--success-bg)', fg: 'var(--success)' },
      reading: { label: '📖 精讀長難句', bg: 'var(--info-bg)', fg: 'var(--info)' },
      teacher: { label: '✨ 語感亮點', bg: 'var(--warning-bg)', fg: 'var(--warning)' },
      part5: { label: '⚡ Part 5 文法考點', bg: 'var(--info-bg)', fg: 'var(--info)' }
    };

    if (item.type === 'sentence_fix') {
      const meta = subtypeMeta[item.subtype] || subtypeMeta.speaking;
      body.innerHTML = `
        <div class="space-y-4">
          <div class="flex items-center justify-between text-xs">
            <span class="px-2.5 py-0.5 rounded-full font-semibold" style="background:${meta.bg};color:${meta.fg};">${meta.label}</span>
            <span class="font-mono" style="color:var(--muted);">${progress}</span>
          </div>

          <div class="p-4 rounded-2xl space-y-2.5" style="background:var(--elevated);">
            <div class="text-xs font-serif-zh" style="color:var(--fg);">💡 提示：${C().escapeHtml(item.tip || item.zhDef)}</div>
            ${item.original ? `
              <div class="p-2.5 rounded-xl text-xs" style="background:var(--card);">
                <div class="text-[10px] mb-0.5" style="color:var(--coral);">${item.subtype === 'reading' ? '句型主幹：' : '你上次卡住的原句：'}</div>
                <div class="font-en ${item.subtype === 'reading' ? '' : 'line-through'}" style="color:var(--muted);">${C().escapeHtml(item.original)}</div>
              </div>
            ` : ''}
          </div>

          ${st.sprintRevealed || st.sprintFixPassed ? `
            <div class="p-4 rounded-2xl space-y-2" style="background:var(--success-bg);outline:1px solid var(--success);">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold" style="color:var(--sage);">🗣️ 原句／自然示範</span>
                <button onclick="DTVocab.speakSentenceFix('${C().escapeAttr(item.natural)}', 0.95, '${C().escapeAttr(item.id)}')" class="text-xs px-2 py-0.5 rounded-lg inline-flex items-center gap-1" style="background:var(--card);color:var(--fg);">${C().icon('volume', 'w-3 h-3')}<span>聽示範</span></button>
              </div>
              <p class="font-en text-sm font-semibold" style="color:var(--fg);">${C().escapeHtml(item.natural)}</p>
              ${item.formal ? `<p class="font-en text-xs pt-1" style="color:var(--muted);">✍️ 正式版：${C().escapeHtml(item.formal)}</p>` : ''}
            </div>
          ` : `
            <div class="text-center">
              <button onclick="DTVocab.revealSprint()" class="text-xs underline" style="color:var(--muted);">先偷看道地修正版本</button>
            </div>
          `}

          <button id="btn-sprint-mic" onclick="DTVocab.sprintSpeakWordBonus()" class="btn-press w-full py-3 rounded-xl text-xs font-bold"
            style="background:var(--accent);color:var(--accent-fg);">🎤 唸出自然修正版（達 70% 即過關）</button>

          <div class="flex gap-2">
            <input id="sprint-fix-input" type="text" placeholder="不方便開麥克風？直接輸入自然版本..." onkeydown="if(event.key==='Enter') DTVocab.sprintCheckTypedFix()"
              class="flex-1 rounded-xl px-3 py-2 text-xs font-en outline-none" style="background:var(--elevated);color:var(--fg);" />
            <button onclick="DTVocab.sprintCheckTypedFix()" class="btn-press px-3 py-2 rounded-xl text-xs font-semibold"
              style="background:var(--elevated);color:var(--accent);">驗證</button>
          </div>

          <div class="grid grid-cols-2 gap-2 pt-1">
            <button onclick="DTVocab.answerSprint(false)" class="btn-press py-2.5 rounded-xl text-xs font-semibold"
              style="background:var(--elevated);color:var(--coral);">明天再練</button>
            <button onclick="DTVocab.answerSprint(true)" class="btn-press py-2.5 rounded-xl text-xs font-semibold"
              style="background:var(--success-bg);color:var(--success);">已順口（1→3→7天）</button>
          </div>
        </div>
      `;
      return;
    }

    const hideEn = st.sprintMaskMode === 'mask-en' && !st.sprintRevealed;
    body.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center justify-between text-xs">
          <div class="flex gap-1">
            <button onclick="DTVocab.setSprintMask('mask-zh')" class="px-2.5 py-1 rounded-lg"
              style="background:${st.sprintMaskMode === 'mask-zh' ? 'var(--accent-soft)' : 'var(--elevated)'};color:${st.sprintMaskMode === 'mask-zh' ? 'var(--accent)' : 'var(--muted)'};">遮中文</button>
            <button onclick="DTVocab.setSprintMask('mask-en')" class="px-2.5 py-1 rounded-lg"
              style="background:${st.sprintMaskMode === 'mask-en' ? 'var(--accent-soft)' : 'var(--elevated)'};color:${st.sprintMaskMode === 'mask-en' ? 'var(--accent)' : 'var(--muted)'};">隱字聽音</button>
          </div>
          <span class="font-mono" style="color:var(--muted);">${progress}</span>
        </div>

        <div class="p-5 rounded-2xl text-center space-y-3" style="background:var(--elevated);">
          <div class="flex items-center justify-center gap-2">
            <span class="cefr-pill">${C().escapeHtml(item.level)}</span>
            <span class="text-[11px]" style="color:var(--muted);">${C().escapeHtml(item.track)} · ${C().escapeHtml(item.register)} · ${C().escapeHtml(item.pos)}</span>
          </div>

          ${hideEn ? `
            <button onclick="DTVoice.speak('${C().escapeAttr(item.word)}', {rate:0.92})" class="btn-press px-5 py-3 rounded-2xl text-sm font-semibold"
              style="background:var(--card);color:var(--accent);">${C().icon('volume', 'w-3.5 h-3.5')}<span>點擊聽發音辨義</span></button>
          ` : `
            <div class="flex items-center justify-center gap-2">
              <span class="font-en text-2xl font-bold" style="color:var(--fg);">${C().escapeHtml(item.word)}</span>
              <button onclick="DTVoice.speak('${C().escapeAttr(item.word)}', {rate:0.92})" class="p-1.5 rounded-lg inline-flex items-center" style="background:var(--card);color:var(--accent);" aria-label="播放發音">${C().icon('volume', 'w-3.5 h-3.5')}</button>
            </div>
          `}

          ${st.sprintRevealed ? `
            <div class="pt-3 border-t space-y-1.5 text-left" style="border-color:var(--card);">
              <div class="font-serif-zh text-base font-medium" style="color:var(--fg);">${C().escapeHtml(item.zhDef)}</div>
              <div class="text-xs font-en" style="color:var(--accent);">搭配：${C().escapeHtml(item.collocation)}</div>
              ${(item.context_sentence || item.exampleEn) ? `<div class="text-xs font-en leading-relaxed" style="color:var(--fg);">${item.context_sentence ? `<span class="text-[10px] px-1.5 py-0.5 rounded mr-1 font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">實戰原句</span>` : ''}${C().escapeHtml(item.context_sentence || item.exampleEn)}</div>` : ''}
              <div class="text-xs font-serif-zh" style="color:var(--muted);">${C().escapeHtml(item.exampleZh)}</div>
            </div>
          ` : `
            <button onclick="DTVocab.revealSprint()" class="btn-press w-full py-2.5 rounded-xl text-xs font-semibold"
              style="background:var(--card);color:var(--accent);">翻開中文與例句</button>
          `}
        </div>

        <button id="btn-sprint-mic" onclick="DTVocab.sprintSpeakWordBonus()" class="btn-press w-full py-2.5 rounded-xl text-xs font-medium"
          style="background:var(--elevated);color:var(--accent);">🎤 跟著唸一遍 (+1 今日開口)</button>

        <div class="grid grid-cols-2 gap-2">
          <button onclick="DTVocab.answerSprint(false)" class="btn-press py-2.5 rounded-xl text-xs font-semibold"
            style="background:var(--elevated);color:var(--coral);">不熟・需複習</button>
          <button onclick="DTVocab.answerSprint(true)" class="btn-press py-2.5 rounded-xl text-xs font-semibold"
            style="background:var(--success-bg);color:var(--success);">記住了 ✓</button>
        </div>
      </div>
    `;
  }

  /* ---- Quiz Modal (Multiple Choice + Cloze Spelling, Stable Shuffled Options) ---- */
  function openQuizModal(mode = 'mc') {
    V().stopAll();
    st.quizMode = mode;
    const s = C().getState();
    const vocabOnly = s.words.filter(w => w.type !== 'sentence_fix');
    const reviewList = vocabOnly.filter(w => ctx.normStatus(w.status) === 'review');
    const unreviewedList = vocabOnly.filter(w => ctx.normStatus(w.status) === 'unreviewed');
    const priority = [...reviewList, ...unreviewedList];
    const pool = priority.length >= 5 ? priority : vocabOnly;
    const picked = C().pickRandom(pool, Math.min(8, pool.length));
    // Pre-shuffle MC options once per question so re-rendering after answer never shuffles buttons
    st.quizItems = picked.map(item => {
      const distractors = C().pickRandom(vocabOnly.filter(w => w.id !== item.id && w.zhDef !== item.zhDef), 3).map(w => w.zhDef);
      const opts = C().pickRandom([item.zhDef, ...distractors], 4);
      return { ...item, _mcOptions: opts };
    });
    st.quizIdx = 0;
    st.quizScore = 0;
    st.quizAnswered = false;
    st.quizPickedOpt = '';
    st.quizFeedback = '';
    const modal = document.getElementById('modal-quiz');
    if (modal) modal.classList.remove('hidden');
    renderQuiz();
  }

  function closeQuizModal() {
    V().stopAll();
    const modal = document.getElementById('modal-quiz');
    if (modal) modal.classList.add('hidden');
    ctx.render();
    if (window.DTSpeaking) window.DTSpeaking.render();
  }

  function setQuizMode(m) {
    openQuizModal(m);
  }

  function pickQuizOption(optZh) {
    if (st.quizAnswered) return;
    const item = st.quizItems[st.quizIdx];
    const ok = optZh === item.zhDef;
    st.quizAnswered = true;
    st.quizPickedOpt = optZh;
    if (ok) {
      st.quizScore++;
      C().markItemStatus(item.id, 'learned', { mode: 'recognition' });
      st.quizFeedback = `✅ 正確！${item.word} = ${item.zhDef}（認讀最高升至 Box 2）`;
    } else {
      C().markItemStatus(item.id, 'review', { mode: 'recognition' });
      st.quizFeedback = `❌ 正解是「${item.zhDef}」（已標記需複習）`;
    }
    V().speak(item.word, { rate: 0.94 });
    renderQuiz();
  }

  function submitQuizSpell() {
    if (st.quizAnswered) return;
    const item = st.quizItems[st.quizIdx];
    const inp = document.getElementById('quiz-spell-inp');
    const val = (inp?.value || '').trim();
    if (!val) return;
    const ok = C().normalizeKey(val) === C().normalizeKey(item.word);
    st.quizAnswered = true;
    if (ok) {
      st.quizScore++;
      C().markItemStatus(item.id, 'learned', { mode: 'output' });
      st.quizFeedback = '✅ 拼寫完全正確！（主動產出已記錄）';
    } else {
      C().markItemStatus(item.id, 'review', { mode: 'output' });
      st.quizFeedback = `❌ 正確拼法是「${item.word}」（已標記需複習）`;
    }
    V().speak(item.word, { rate: 0.94 });
    renderQuiz();
  }

  function nextQuizQ() {
    st.quizIdx++;
    st.quizAnswered = false;
    st.quizPickedOpt = '';
    st.quizFeedback = '';
    if (st.quizItems.length && st.quizIdx >= st.quizItems.length) {
      C().markDailyTaskDone('quiz');
    }
    renderQuiz();
  }

  function renderQuiz() {
    const body = document.getElementById('quiz-body');
    if (!body) return;

    if (!st.quizItems.length || st.quizIdx >= st.quizItems.length) {
      body.innerHTML = `
        <div class="text-center py-6 space-y-3">
          <div class="text-3xl">🎯</div>
          <h4 class="text-lg font-bold" style="color:var(--fg);">測驗完成！</h4>
          <p class="text-sm font-serif-zh" style="color:var(--muted);">得分 <strong style="color:var(--sage);">${st.quizScore} / ${st.quizItems.length}</strong></p>
          <div class="flex justify-center gap-2 pt-2">
            <button onclick="DTVocab.openQuizModal('${st.quizMode}')" class="btn-press px-4 py-2.5 rounded-xl text-xs font-semibold"
              style="background:var(--accent);color:var(--accent-fg);">再測一輪</button>
            <button onclick="DTVocab.closeQuizModal()" class="btn-press px-4 py-2.5 rounded-xl text-xs"
              style="background:var(--elevated);color:var(--fg);">關閉</button>
          </div>
        </div>
      `;
      return;
    }

    const item = st.quizItems[st.quizIdx];
    const cloze = (item.exampleEn || '').replace(new RegExp(C().escapeRegex(item.word), 'ig'), '______');
    let optionsHtml = '';
    if (st.quizMode === 'mc') {
      const opts = Array.isArray(item._mcOptions) && item._mcOptions.length ? item._mcOptions : [item.zhDef];
      optionsHtml = `
        <div class="space-y-2">
          ${opts.map(o => {
            let optStyle = 'background:var(--elevated);color:var(--fg);';
            if (st.quizAnswered) {
              if (o === item.zhDef) optStyle = 'background:var(--success-bg);color:var(--success);outline:1.5px solid var(--success);';
              else if (o === st.quizPickedOpt) optStyle = 'background:var(--error-bg);color:var(--error);outline:1.5px solid var(--error);';
            }
            return `
              <button ${st.quizAnswered ? 'disabled' : ''} onclick="DTVocab.pickQuizOption('${C().escapeAttr(o)}')"
                class="btn-press w-full text-left px-4 py-3 rounded-xl text-sm font-serif-zh"
                style="${optStyle}">${C().escapeHtml(o)}</button>
            `;
          }).join('')}
        </div>
      `;
    }

    body.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center justify-between text-xs">
          <div class="flex gap-1">
            <button onclick="DTVocab.setQuizMode('mc')" class="px-2.5 py-1 rounded-lg font-semibold"
              style="background:${st.quizMode === 'mc' ? 'var(--accent)' : 'var(--elevated)'};color:${st.quizMode === 'mc' ? 'var(--accent-fg)' : 'var(--muted)'};">選義測驗</button>
            <button onclick="DTVocab.setQuizMode('spell')" class="px-2.5 py-1 rounded-lg font-semibold"
              style="background:${st.quizMode === 'spell' ? 'var(--accent)' : 'var(--elevated)'};color:${st.quizMode === 'spell' ? 'var(--accent-fg)' : 'var(--muted)'};">克漏字拼寫</button>
          </div>
          <span class="font-mono" style="color:var(--muted);">${st.quizIdx + 1} / ${st.quizItems.length}</span>
        </div>

        <div class="p-4 rounded-2xl space-y-2" style="background:var(--elevated);">
          <div class="flex items-center justify-between">
            <span class="cefr-pill">${C().escapeHtml(item.level)} · ${C().escapeHtml(item.track)}</span>
            <button onclick="DTVoice.speak('${C().escapeAttr(item.word)}', {rate:0.92})" class="text-xs px-2 py-0.5 rounded-lg inline-flex items-center gap-1" style="background:var(--card);color:var(--accent);">${C().icon('volume', 'w-3 h-3')}<span>聽發音</span></button>
          </div>
          ${st.quizMode === 'mc' ? `
            <div class="font-en text-2xl font-bold pt-1" style="color:var(--fg);">${C().escapeHtml(item.word)}</div>
            <div class="text-xs font-en" style="color:var(--muted);">${C().escapeHtml(item.collocation)}</div>
          ` : `
            <div class="font-serif-zh text-sm font-semibold" style="color:var(--accent);">${C().escapeHtml(item.zhDef)}（提示：${C().escapeHtml(item.word[0])}...）</div>
            <div class="font-en text-sm leading-relaxed" style="color:var(--fg);">${C().escapeHtml(cloze || item.enDef)}</div>
          `}
        </div>

        ${st.quizMode === 'mc' ? optionsHtml : `
          <div class="flex gap-2">
            <input id="quiz-spell-inp" type="text" ${st.quizAnswered ? 'disabled' : ''} placeholder="輸入英文單字或片語..." onkeydown="if(event.key==='Enter') DTVocab.submitQuizSpell()"
              class="flex-1 rounded-xl px-3.5 py-2.5 text-sm font-en outline-none" style="background:var(--elevated);color:var(--fg);" />
            <button ${st.quizAnswered ? 'disabled' : ''} onclick="DTVocab.submitQuizSpell()" class="btn-press px-4 py-2.5 rounded-xl text-xs font-semibold"
              style="background:var(--accent);color:var(--accent-fg);">檢查</button>
          </div>
        `}

        ${st.quizAnswered ? `
          <div class="p-3 rounded-xl flex items-center justify-between gap-2 text-xs" style="background:var(--elevated);">
            <span style="color:var(--fg);">${C().escapeHtml(st.quizFeedback)}</span>
            <button onclick="DTVocab.nextQuizQ()" class="btn-press px-3.5 py-1.5 rounded-lg font-semibold shrink-0"
              style="background:var(--accent);color:var(--accent-fg);">下一題 →</button>
          </div>
        ` : ''}
      </div>
    `;
  }

  return {
    openSprint5Modal,
    closeSprint5Modal,
    setSprintMask,
    revealSprint,
    pickSprintPart5,
    savePart5ToSRS,
    sprintSpeakWordBonus,
    sprintCheckTypedFix,
    answerSprint,
    renderSprint5,
    openQuizModal,
    closeQuizModal,
    setQuizMode,
    pickQuizOption,
    submitQuizSpell,
    nextQuizQ,
    renderQuiz
  };
};
