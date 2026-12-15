/* ============================================================================
   Dual-Track English OS v6 — Module 1: Home De-clutter & Speak-Style Stage 1-3
   Features:
   - Single focused "今日 10 分鐘口說主線卡" + lightweight due review bar
   - Collapsible "展開更多工具" (Exam drill tracker + Holiday 2h/5h sprint timer)
   - Stage 1 (Pattern Shadowing) -> Stage 2 (New Scenario Word Chips) -> Stage 3 (Roleplay)
   - Stage 3 Re-speak Loop (locks input on has_fix until 70% spoken or typed match)
   - Stage 3 Chinese-English code-switching tolerance + "💡 給 2 個開頭語塊"
   - "+ 收入錯句本" & end-of-session pre-selected fixes -> SRS pool
   - "✨ 自訂今天想練的情境" AI Scenario Generator (Gemini 4 Hydrogen)
   ============================================================================ */
window.DTSpeaking = (() => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;
  const D = () => window.DTData;

  let activeQuestOpen = false;
  let activeChunkPreview = null;
  let activeFocusWord = null;
  let homeGrammarPick = null; // { tag, picked, correct }
  let currentStage = 1;
  let s2Selected = [];
  let s3Turn = 1;
  let s3Messages = []; // { who, text, zh, showZh, fix }
  let s3PendingFix = null; // { original, natural, tip, saved } -> locks bottom input when active!
  let s3Ideas = []; // dynamic or static 2 starter chunks
  let s3FixesCollected = []; // collected fixes for settlement card
  let s3Settled = false;
  let s3SettlementData = null;
  let s3HitTargets = new Set();
  let customAbortCtrl = null;

  // P0-P3: Recall-first focus word, Stage 1 progressive fade, Stage 3 latency + 3s ring, Rapid-fire & 4/3/2 drills
  let focusWordRevealed = false;
  let s1PassCount = 0;
  let s3AiEndedAt = 0;
  let s3LastLatencyMs = null;
  let s3RingLeft = 0;
  let s3RingTimer = null;

  let drillModalMode = null; // null | 'rapid' | '432'
  let rapidIdx = 0;
  let rapidAnswers = []; // { q, ans, ms }
  let rapidStartTs = 0;
  let fluencyRound = 1; // 1=4m, 2=3m, 3=2m
  let fluencySecLeft = 240;
  let fluencyRunning = false;
  let fluencyTimerInt = null;
  let fluencyTopic = 'Describe a challenge you solved recently and what you learned from it.';

  function getS3LearnedTargets() {
    const s = C().getState();
    const today = C().getTodayStr();
    const pool = [
      ...(s.words || []).filter(w => w.type !== 'sentence_fix' && w.register === '生活接話'),
      ...(s.words || []).filter(w => w.type !== 'sentence_fix' && w.addedDate === today),
      ...(s.words || []).filter(w => w.type !== 'sentence_fix' && w.status === 'review')
    ];
    const out = [];
    const seen = new Set();
    for (const w of pool) {
      if (!seen.has(w.normKey)) {
        seen.add(w.normKey);
        out.push(w);
      }
      if (out.length >= 3) break;
    }
    return out;
  }

  // One-click daily AI material preparation state
  let isPreparingToday = false;
  let prepStepIdx = 0;
  let prepTotalSteps = 0;
  let prepCurrentLabel = '';
  let prepAbortCtrl = null;
  let prepError = null;
  let prepElapsedSec = 0;
  let prepTimer = null;

  function getMissingPrepModules(listenDone, readDone, dramaDone) {
    const list = [];
    if (!listenDone && !(window.DTListening?.hasPreparedToday?.())) {
      list.push({
        id: 'listening',
        label: '多口音精聽',
        run: (sig) => window.DTListening.prepareForToday(sig)
      });
    }
    if (!readDone && !(window.DTReading?.hasPreparedToday?.())) {
      list.push({
        id: 'reading',
        label: 'X 光精讀',
        run: (sig) => window.DTReading.prepareForToday(sig)
      });
    }
    if (!dramaDone && !(window.DTDrama?.hasPreparedToday?.())) {
      list.push({
        id: 'drama',
        label: '單字微短劇',
        run: (sig) => window.DTDrama.prepareForToday(sig)
      });
    }
    return list;
  }

  function cancelPrepareAllToday() {
    if (prepTimer) { clearInterval(prepTimer); prepTimer = null; }
    if (prepAbortCtrl) {
      prepAbortCtrl.abort();
      prepAbortCtrl = null;
    }
    isPreparingToday = false;
    prepElapsedSec = 0;
    render();
  }

  async function prepareAllToday() {
    if (isPreparingToday) return;
    if (!C().getApiKey()) {
      prepError = new Error('NO_API_KEY');
      render();
      return;
    }
    const s = C().getState();
    const today = C().getTodayStr();
    const modDone = s.dailyModulesDone?.date === today ? (s.dailyModulesDone.modules || {}) : {};
    const tasks = getMissingPrepModules(Boolean(modDone.listening), Boolean(modDone.reading), Boolean(modDone.drama));
    if (!tasks.length) {
      C().showToast('今日學習素材已全部備妥');
      render();
      return;
    }

    prepError = null;
    isPreparingToday = true;
    prepTotalSteps = tasks.length;
    prepStepIdx = 0;
    prepElapsedSec = 0;
    prepAbortCtrl = new AbortController();
    if (prepTimer) clearInterval(prepTimer);
    prepTimer = setInterval(() => {
      prepElapsedSec++;
      const el = document.getElementById('today-prep-elapsed');
      if (el) el.textContent = `${prepElapsedSec}s`;
    }, 1000);

    let completedCount = 0;
    try {
      for (let i = 0; i < tasks.length; i++) {
        if (prepAbortCtrl?.signal?.aborted) break;
        const t = tasks[i];
        prepStepIdx = i + 1;
        prepCurrentLabel = t.label;
        render();
        const res = await t.run(prepAbortCtrl.signal);
        if (res?.aborted || prepAbortCtrl?.signal?.aborted) {
          break;
        }
        if (!res?.ok && !res?.skipped) {
          prepError = res?.error || new Error(`${t.label}生成失敗，請重試`);
          break;
        }
        completedCount++;
        if (C().getState().activeTab !== 'today') {
          C().showToast(`背景已備妥：${t.label} (${completedCount}/${tasks.length})`);
        }
      }
    } finally {
      if (prepTimer) { clearInterval(prepTimer); prepTimer = null; }
      const wasAborted = prepAbortCtrl?.signal?.aborted;
      prepAbortCtrl = null;
      isPreparingToday = false;
      prepElapsedSec = 0;
      if (wasAborted) {
        C().showToast(completedCount > 0 ? `已取消，已完成的前 ${completedCount} 篇已保留` : '已取消一鍵備料');
      } else if (!prepError && completedCount > 0) {
        C().showToast(`已備妥今日 ${completedCount} 篇學習素材，點上方清單即可開練`);
      }
      render();
    }
  }

  // Holiday sprint timer state
  const SPRINT_PLANS = {
    '2h': [
      { id: '2h_1', mins: 30, title: '清倉到期字與錯句 ＋ 滑卡自測', desc: '先用 5 題快刷清錯句，再刷今日新字。' },
      { id: '2h_2', mins: 40, title: '精聽長篇耐力模式 ＋ 單段跟讀', desc: '切換到「精聽」跑完 1 回 TOEIC/IELTS 長聽與 X 光複盤。' },
      { id: '2h_3', mins: 30, title: '精讀 1 篇雙軌短文 ＋ 讀轉說', desc: '完成盲讀計時 WPM、證據定位與長難句 X 光。' },
      { id: '2h_4', mins: 20, title: '微短劇演戲收尾', desc: '挑 1 集微短劇演角色 B，累積今日開口句數。' }
    ],
    '5h': [
      { id: '5h_1', mins: 60, title: 'Block 1 · 實戰計時長聽模考', desc: '完整做完長篇聽力耐力模式，訓練不放空。' },
      { id: '5h_2', mins: 60, title: 'Block 2 · 精讀 2 篇 ＋ 錯題挖礦', desc: '讀完 1 篇 TOEIC 與 1 篇 IELTS，生字收進詞庫。' },
      { id: '5h_3', mins: 25, title: '強制中場休息（記憶固化）', desc: '離開螢幕散步喝水 25 分鐘。' },
      { id: '5h_4', mins: 60, title: 'Block 3 · 詞庫清倉 ＋ 領新字', desc: '清完所有需複習字與口說錯句。' },
      { id: '5h_5', mins: 60, title: 'Block 4 · 自訂情境口說 ＋ 微短劇', desc: '連續跑完 2 個真實情境對話與微短劇演戲。' }
    ]
  };
  let timerSec = 1800, timerDef = 1800, timerInt = null;

  function getActiveMission() {
    const s = C().getState();
    if (s.customMission) return s.customMission;
    return D().SPEAKING_MISSIONS[s.dayMode] || D().SPEAKING_MISSIONS.ielts;
  }

  function resetStage3() {
    const m = getActiveMission();
    s3Turn = 1;
    s3Messages = [{
      who: 'ai',
      text: m.s3.turn1Ai,
      zh: m.s3.turn1Zh || '',
      showZh: false
    }];
    s3PendingFix = null;
    s3Ideas = [];
    s3FixesCollected = [];
    s3Settled = false;
    s3SettlementData = null;
  }

  function openQuest(stageNum) {
    activeQuestOpen = true;
    if (stageNum) currentStage = stageNum;
    if (!s3Messages.length) resetStage3();
    render();
  }

  function closeQuest() {
    V().stopAll();
    if (s3RingTimer) { clearInterval(s3RingTimer); s3RingTimer = null; }
    activeQuestOpen = false;
    render();
  }

  function goStage(n) {
    V().stopAll();
    currentStage = n;
    if (n === 3 && !s3Messages.length) resetStage3();
    render();
  }

  function render() {
    const root = document.getElementById('view-today');
    if (!root) return;
    const s = C().getState();
    const m = getActiveMission();
    const due = C().getDueCounts();
    const dueTotal = due.fixCount + due.wordCount;
    const doneStages = (s.stageDone[1] ? 1 : 0) + (s.stageDone[2] ? 1 : 0) + (s.stageDone[3] ? 1 : 0);
    const speakDone = doneStages >= 3;
    const todayDone = s.todayDone || {};
    const listenDone = !!todayDone.listening;
    const readDone = !!todayDone.reading;
    const vocabDone = !!todayDone.vocab;
    const quizDone = !!todayDone.quiz;
    const dramaDone = !!todayDone.drama;
    const totalDoneCount = (speakDone ? 1 : 0) + (listenDone ? 1 : 0) + (readDone ? 1 : 0) + (vocabDone ? 1 : 0) + (quizDone ? 1 : 0) + (dramaDone ? 1 : 0);
    const totalModules = 6;
    const dailyCounts = C().getDailyCounts ? C().getDailyCounts() : { newSaved: 0, reviewed: 0 };
    const limits = C().DAILY_LIMITS || { newSaved: 12, reviewed: 25 };

    if (!activeQuestOpen) {
      // Determine single recommended next action (always guide to first unfinished stage/module)
      const stageShortNames = { 1: 'Stage 1 跟讀', 2: 'Stage 2 拼句', 3: 'Stage 3 對話' };
      const firstUnfinishedStage = [1, 2, 3].find(i => !s.stageDone[i]) || 1;
      let primaryLabel = '';
      let primaryAction = '';
      if (!speakDone) {
        primaryLabel = doneStages === 0 ? `開始：口說 ${stageShortNames[1]}` : `繼續：口說 ${stageShortNames[firstUnfinishedStage]}`;
        primaryAction = `DTSpeaking.openQuest(${firstUnfinishedStage})`;
      } else if (!listenDone) {
        primaryLabel = '下一步：精聽 1 篇';
        primaryAction = `DTApp.switchTab('listening')`;
      } else if (!readDone) {
        primaryLabel = '下一步：精讀 1 篇';
        primaryAction = `DTApp.switchTab('reading')`;
      } else if (!vocabDone) {
        primaryLabel = '下一步：5 題快刷（含文法）';
        primaryAction = `DTVocab.openSprint5Modal()`;
      } else if (!quizDone) {
        primaryLabel = '下一步：單字拼寫小測驗';
        primaryAction = `DTVocab.openQuizModal()`;
      } else if (!dramaDone) {
        primaryLabel = '下一步：單字微短劇';
        primaryAction = `DTDrama.openModal()`;
      } else {
        primaryLabel = '🏆 今日全模組大滿貫 · 重溫口說';
        primaryAction = `DTSpeaking.openQuest(1)`;
      }

      const icons = {
        speak: `<svg class="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
        listen: `<svg class="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/></svg>`,
        read: `<svg class="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
        sprint: `<svg class="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
        quiz: `<svg class="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
        drama: `<svg class="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m10 9 5 3-5 3V9Z"/></svg>`
      };

      const checklistRows = [
        {
          done: speakDone,
          icon: icons.speak,
          title: '口說實戰 10 分鐘',
          sub: speakDone ? '三關已完成' : `${doneStages} / 3 關 · ${m.title}`,
          action: `DTSpeaking.openQuest(${speakDone ? 1 : firstUnfinishedStage})`
        },
        {
          done: listenDone,
          icon: icons.listen,
          title: '多口音精聽 1 篇',
          sub: listenDone ? '已完成今日精聽' : '先看題 → 一鏡到底 → 連音/轉折解析',
          action: `DTApp.switchTab('listening')`
        },
        {
          done: readDone,
          icon: icons.read,
          title: 'X 光精讀 1 篇',
          sub: readDone ? '已完成今日精讀' : '盲讀計速 → 檢核 → 長難句仿寫',
          action: `DTApp.switchTab('reading')`
        },
        {
          done: vocabDone,
          icon: icons.sprint,
          title: '5 題快刷（SRS＋Part 5 文法）',
          sub: vocabDone ? '已完成今日快刷' : (dueTotal > 0 ? `${dueTotal} 筆到期 · 混入高頻文法題` : '刷 5 題詞庫＋TOEIC Part 5 秒殺文法'),
          action: `DTVocab.openSprint5Modal()`
        },
        {
          done: quizDone,
          icon: icons.quiz,
          title: '單字拼寫／克漏字測驗',
          sub: quizDone ? '已完成今日小測驗' : '檢驗單字拼寫與語境活用',
          action: `DTVocab.openQuizModal()`
        },
        {
          done: dramaDone,
          icon: icons.drama,
          title: '單字微短劇（廣播／演戲）',
          sub: dramaDone ? '已完成今日微短劇' : '把今日複習單字放進雙人情境劇活用',
          action: `DTDrama.openModal()`
        }
      ];

      // Lookup preview info for active chunk pill
      const findChunkMeta = (ch) => {
        if (!ch) return null;
        const k = C().normalizeKey(ch);
        const allPools = [...(s.words || []), ...(D().INITIAL_TODAY_WORDS || []), ...(D().RESERVE_POOL || [])];
        return allPools.find(w => w.type !== 'sentence_fix' && C().normalizeKey(w.word) === k) || null;
      };
      const chunkMeta = activeChunkPreview ? findChunkMeta(activeChunkPreview) : null;
      const progressPct = Math.round((totalDoneCount / totalModules) * 100);
      const isGrandSlam = totalDoneCount === totalModules;
      const hitOptimalLoad = dailyCounts.newSaved >= limits.newSaved || dailyCounts.reviewed >= limits.reviewed;

      const focusPool = [
        ...(s.words || []).filter(w => w.type !== 'sentence_fix' && w.status === 'review'),
        ...(s.words || []).filter(w => w.type !== 'sentence_fix' && w.status === 'unreviewed'),
        ...(s.words || []).filter(w => w.type !== 'sentence_fix' && w.status !== 'mastered')
      ];
      const focusWords = [];
      const focusSeen = new Set();
      for (const w of focusPool) {
        if (!focusSeen.has(w.normKey)) {
          focusSeen.add(w.normKey);
          focusWords.push(w);
        }
        if (focusWords.length >= 4) break;
      }
      const selectedFocusMeta = activeFocusWord
        ? focusWords.find(w => w.word === activeFocusWord) || null
        : null;

      root.innerHTML = `
        <div class="space-y-4">
          ${focusWords.length ? `
            <!-- Vocab-First Daily Anchor Card -->
            <div class="v5-card px-4 py-3.5 sm:px-5 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-xs font-semibold truncate" style="color: var(--fg-soft);">今日焦點單字</span>
                  <span class="text-[11px] truncate hidden sm:inline" style="color: var(--muted);">延伸至聽說讀與微短劇的記憶錨點</span>
                </div>
                <button onclick="DTVocab.openSprint5Modal()" class="btn-press text-[12px] font-semibold shrink-0 whitespace-nowrap" style="color: var(--accent-hover);">
                  刷 5 題暖身 →
                </button>
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${focusWords.map(w => {
                  const isSel = activeFocusWord === w.word;
                  return `
                    <button onclick="DTSpeaking.previewFocusWord('${C().escapeAttr(w.word)}')"
                      class="btn-press px-3 h-8 rounded-full font-en text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      style="${isSel ? 'background:var(--accent-soft);color:var(--accent-hover);box-shadow:inset 0 0 0 1px rgba(167,139,250,0.45);' : 'background:rgba(255,255,255,0.06);color:var(--fg);'}">
                      <span>${C().escapeHtml(w.word)}</span>
                      <span class="opacity-65">${C().icon('volume', 'w-3 h-3')}</span>
                    </button>
                  `;
                }).join('')}
              </div>
              ${selectedFocusMeta ? `
                <div class="px-3 py-2.5 rounded-xl text-xs flex flex-wrap items-center justify-between gap-2" style="background:var(--elevated);">
                  <div class="min-w-0 flex-1">
                    <span class="font-en font-bold" style="color:var(--accent-hover);">${C().escapeHtml(selectedFocusMeta.word)}</span>
                    ${selectedFocusMeta.pos ? `<span class="ml-1.5 text-[11px]" style="color:var(--muted);">${C().escapeHtml(selectedFocusMeta.pos)}</span>` : ''}
                    ${focusWordRevealed
                      ? `<span class="ml-2 font-zh" style="color:var(--fg-soft);">${C().escapeHtml(selectedFocusMeta.zhDef || '')}</span>`
                      : `<button onclick="DTSpeaking.revealFocusWord()" class="btn-press ml-2 px-2 py-0.5 rounded-md text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">先回想意思 → 揭曉釋義</button>`
                    }
                  </div>
                  <button onclick="DTApp.switchTab('vocab')" class="text-[11px] shrink-0" style="color:var(--muted);">詞庫管理 ›</button>
                </div>
              ` : ''}
            </div>
          ` : ''}

          <!-- Primary Focus Card: 今日任務單 -->
          <div class="v5-card p-5 sm:p-6 space-y-5">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div class="space-y-2 min-w-0">
                <div class="flex items-center gap-2 flex-wrap text-[13px]">
                  <span class="px-3 h-7 inline-flex items-center rounded-full font-semibold tabular-nums bg-white/[0.06]" style="color: var(--fg-soft);">
                    Day ${s.dayNumber} · ${C().escapeHtml(m.track)} ${C().escapeHtml(m.level || 'B2')}
                  </span>
                  ${(() => {
                    const pm = C().getDailyPrimaryModule ? C().getDailyPrimaryModule() : null;
                    if (!pm) return '';
                    return `<span class="px-2.5 h-7 inline-flex items-center rounded-full text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">今日主線：${C().escapeHtml(pm.label)}</span>`;
                  })()}
                  <span style="color: var(--muted);">${C().escapeHtml(m.speaker?.name || 'Alex')}</span>
                  ${s.customMission ? `<button onclick="DTSpeaking.clearCustomMission()" class="underline" style="color: var(--muted);">切回每日主題</button>` : ''}
                </div>
                <h2 class="text-xl sm:text-2xl font-bold tracking-tight leading-snug text-balance" style="color: var(--fg);">${C().escapeHtml(m.title)}</h2>
              </div>

              <select onchange="DTSpeaking.switchDayMode(this.value)" aria-label="切換週軌"
                class="dt-field px-3.5 text-[13px] font-medium shrink-0 self-start">
                <option value="ielts" ${s.dayMode === 'ielts' ? 'selected' : ''}>IELTS 思辨</option>
                <option value="toeic" ${s.dayMode === 'toeic' ? 'selected' : ''}>TOEIC 職場</option>
                <option value="sunday" ${s.dayMode === 'sunday' ? 'selected' : ''}>週日驗收</option>
              </select>
            </div>

            <!-- Target Chunks Preview (interactive warmup pills with inline tooltip) -->
            <div class="space-y-2">
              <div class="flex flex-wrap items-center gap-2">
                ${(m.chunks || []).map(ch => {
                  const isSelected = activeChunkPreview === ch;
                  return `
                    <button onclick="DTSpeaking.previewChunk('${C().escapeAttr(ch)}', '${C().escapeAttr(m.speaker?.accent || 'en-US')}')"
                      class="btn-press px-3.5 h-8 rounded-full font-en text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors"
                      style="${isSelected ? 'background: var(--accent-soft); color: var(--accent-hover);' : 'background: rgba(255,255,255,0.06); color: var(--fg-soft);'}">
                      <span>${C().escapeHtml(ch)}</span>
                      <span class="opacity-75">${C().icon('volume', 'w-3.5 h-3.5')}</span>
                    </button>
                  `;
                }).join('')}
              </div>

              ${activeChunkPreview ? `
                <div class="v5-elevated p-3.5 space-y-1.5 text-[13px] fade-in">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="font-en font-bold text-sm" style="color: var(--accent-hover);">${C().escapeHtml(activeChunkPreview)}</span>
                      ${chunkMeta ? `<span class="cefr-pill">${C().escapeHtml(chunkMeta.level || 'B2')}</span><span style="color:var(--muted);">${C().escapeHtml(chunkMeta.pos || '')}</span>` : ''}
                    </div>
                    <button onclick="DTSpeaking.closeChunkPreview()" class="size-8 rounded-lg flex items-center justify-center text-xs" style="color: var(--muted);" aria-label="關閉語塊預覽">✕</button>
                  </div>
                  ${chunkMeta ? `
                    <div class="font-zh text-sm font-medium" style="color: var(--fg);">${C().escapeHtml(chunkMeta.zhDef)}</div>
                    ${chunkMeta.collocation ? `<div class="font-en" style="color: var(--muted);">搭配：<span style="color: var(--fg-soft);">${C().escapeHtml(chunkMeta.collocation)}</span></div>` : ''}
                    ${chunkMeta.exampleEn ? `<div class="font-en italic opacity-90 pt-0.5" style="color: var(--fg-soft);">"${C().escapeHtml(chunkMeta.exampleEn)}"</div>` : ''}
                  ` : `
                    <div class="font-zh" style="color: var(--muted);">今日核心口說語塊，已為你播放示範發音；點下方按鈕進入 Stage 1 實戰跟讀。</div>
                  `}
                </div>
              ` : ''}
            </div>

            <!-- 6-Module Full Completion Checklist + Daily Optimal Load Indicator -->
            <div class="space-y-3 pt-1">
              <div class="space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-[13px] font-medium" style="color: var(--fg-soft);">今日全模組任務清單</span>
                  <span class="tabular-nums text-sm font-bold" style="color: ${isGrandSlam ? 'var(--success)' : 'var(--accent-hover)'};">
                    ${isGrandSlam ? '🏆 全模組大滿貫！' : ''} ${totalDoneCount} / ${totalModules}
                  </span>
                </div>
                <div class="h-2 rounded-full overflow-hidden bg-white/[0.06]">
                  <div class="h-full rounded-full transition-all duration-300" style="width: ${progressPct}%; background: ${isGrandSlam ? 'var(--success)' : 'var(--accent)'};"></div>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-2 text-[13px] leading-5" style="color: var(--muted);">
                  <span>今日新收：<strong class="tabular-nums" style="color:var(--fg-soft);">${dailyCounts.newSaved} / ${limits.newSaved}</strong> 詞 · 複習：<strong class="tabular-nums" style="color:var(--fg-soft);">${dailyCounts.reviewed} / ${limits.reviewed}</strong> 題</span>
                  ${hitOptimalLoad ? `<span style="color:var(--success);">✅ 已達今日最佳吸收上限</span>` : `<span>建議每日新收 ≤ ${limits.newSaved} 詞最穩固</span>`}
                </div>
              </div>
              <div class="space-y-1 pt-1">
                ${checklistRows.map(row => `
                  <button onclick="${row.action}" class="w-full px-3 py-3 rounded-xl hover:bg-white/[0.04] flex items-center justify-between gap-3 text-left transition-colors">
                    <div class="flex items-center gap-3 min-w-0">
                      <span aria-hidden="true" class="p-2.5 -m-2.5 shrink-0 flex items-center justify-center">
                        <span class="size-6 rounded-full flex items-center justify-center text-xs font-bold"
                          style="${row.done ? 'background: var(--success); color: var(--accent-fg);' : 'background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14);'}">${row.done ? '✓' : ''}</span>
                      </span>
                      <span aria-hidden="true" style="color: ${row.done ? 'var(--accent-hover)' : 'var(--muted)'};">${row.icon}</span>
                      <div class="min-w-0">
                        <div class="text-[15px] font-semibold leading-6 tracking-[0.01em] ${row.done ? 'line-through opacity-60' : ''}" style="color: var(--fg);">${row.title}</div>
                        <div class="text-[13px] leading-5 truncate" style="color: var(--muted);">${C().escapeHtml(row.sub)}</div>
                      </div>
                    </div>
                    <span aria-hidden="true" class="text-sm shrink-0" style="color: var(--muted);">›</span>
                  </button>
                `).join('')}
              </div>
            </div>

            <!-- State-driven Primary CTA: One-click Prepare Today's AI Materials OR Smart Next Step -->
            <div class="space-y-2.5 pt-1">
              ${prepError ? C().renderApiErrorBanner(prepError, {
                onRetry: 'DTSpeaking.prepareAllToday()'
              }) : ''}
              ${(() => {
                const missingPrep = getMissingPrepModules(listenDone, readDone, dramaDone);
                if (isPreparingToday) {
                  return `
                    <div class="rounded-2xl p-3.5 space-y-2.5 border border-white/[0.08]" style="background:var(--elevated);">
                      <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2.5 min-w-0">
                          <span class="w-2 h-2 rounded-full animate-pulse shrink-0" style="background:var(--accent);"></span>
                          <span class="text-xs sm:text-sm font-medium truncate" style="color:var(--fg);">
                            正在準備${C().escapeHtml(prepCurrentLabel)} (${prepStepIdx}/${prepTotalSteps})...
                          </span>
                        </div>
                        <span id="today-prep-elapsed" class="text-xs font-mono tabular-nums shrink-0" style="color:var(--muted);">${prepElapsedSec}s</span>
                      </div>
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[11px]" style="color:var(--muted);">背景依序生成中，可先切去其他分頁練習，每篇完成即自動存檔</span>
                        <button onclick="DTSpeaking.cancelPrepareAllToday()" class="btn-press h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 bg-white/[0.06] hover:bg-white/[0.1] shrink-0" style="color:var(--fg-soft);">
                          ${C().icon('close', 'w-3.5 h-3.5')}
                          <span>取消</span>
                        </button>
                      </div>
                    </div>
                  `;
                }
                if (missingPrep.length > 0) {
                  return `
                    <button onclick="DTSpeaking.prepareAllToday()"
                      class="btn-press w-full h-12 px-4 rounded-xl text-[15px] font-semibold flex items-center justify-center gap-2"
                      style="background: var(--accent); color: var(--accent-fg);">
                      ${C().icon('sparkles', 'w-4 h-4')}
                      <span>一鍵備好今日學習素材（剩 ${missingPrep.length} 篇）</span>
                    </button>
                  `;
                }
                return `
                  <button onclick="${primaryAction}"
                    class="btn-press w-full h-12 px-4 rounded-xl text-[15px] font-semibold flex items-center justify-center gap-2"
                    style="background: var(--accent); color: var(--accent-fg);">
                    ${C().icon('play', 'w-4 h-4')}
                    <span>${primaryLabel}</span>
                  </button>
                `;
              })()}
              <div class="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button onclick="DTSpeaking.openCustomModal()" class="text-[13px] py-1.5 transition-opacity hover:opacity-100 opacity-85" style="color: var(--muted);">
                  自訂情境 →
                </button>
                <span style="color:var(--border-strong);">·</span>
                <button onclick="DTSpeaking.openDrill('rapid')" class="text-[13px] py-1.5 font-semibold" style="color: var(--accent-hover);">
                  ⚡ 10 題快問快答
                </button>
                <span style="color:var(--border-strong);">·</span>
                <button onclick="DTSpeaking.openDrill('432')" class="text-[13px] py-1.5 font-semibold" style="color: var(--success);">
                  ⏱ 4/3/2 流暢度訓練
                </button>
              </div>
            </div>
          </div>

          ${drillModalMode ? renderDrillPanel() : ''}

          <!-- Pedagogical KPI Dashboard -->
          ${(() => {
            const kpi = C().getLearningDashboardStats ? C().getLearningDashboardStats() : null;
            if (!kpi) return '';
            return `
              <div class="v5-card px-5 py-4 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold" style="color:var(--fg-soft);">學習真實指標（KPI 儀表板）</span>
                  <span class="text-[11px]" style="color:var(--muted);">反映真實輸出速度與聽讀品質</span>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div class="v5-elevated p-2.5 space-y-0.5">
                    <div class="text-[10.5px]" style="color:var(--muted);">起口延遲中位數</div>
                    <div class="font-mono font-bold text-sm" style="color:${kpi.medianLatencyMs && kpi.medianLatencyMs <= 3000 ? 'var(--success)' : 'var(--accent-hover)'};">${kpi.medianLatencyMs ? `${kpi.medianLatencyMs} ms` : '--'}</div>
                  </div>
                  <div class="v5-elevated p-2.5 space-y-0.5">
                    <div class="text-[10.5px]" style="color:var(--muted);">功能詞漏聽率</div>
                    <div class="font-mono font-bold text-sm" style="color:var(--warning);">${kpi.funcMissPct !== null ? `${kpi.funcMissPct}%` : '--'}</div>
                  </div>
                  <div class="v5-elevated p-2.5 space-y-0.5">
                    <div class="text-[10.5px]" style="color:var(--muted);">閱讀有效 WPM</div>
                    <div class="font-mono font-bold text-sm" style="color:var(--fg);">${kpi.latestEffWpm ? `${kpi.latestEffWpm} WPM` : '--'}</div>
                  </div>
                  <div class="v5-elevated p-2.5 space-y-0.5">
                    <div class="text-[10.5px]" style="color:var(--muted);">詞庫主動產出率</div>
                    <div class="font-mono font-bold text-sm" style="color:var(--success);">${kpi.day7OutputPct !== null ? `${kpi.day7OutputPct}%` : '--'}</div>
                  </div>
                </div>
              </div>
            `;
          })()}

          <!-- Smart Due Review Bar (collapses to 1 quiet line when 0 due) -->
          ${dueTotal === 0 ? `
            <div class="v5-card px-5 py-3.5 flex items-center justify-between gap-2 text-[13px]">
              <span style="color: var(--success);" class="font-medium">✓ 今天沒有待複習</span>
              <button onclick="DTApp.switchTab('vocab')" class="font-medium py-1" style="color: var(--muted);">瀏覽詞庫 ›</button>
            </div>
          ` : `
            <div class="v5-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div class="text-[13px] sm:text-sm" style="color: var(--fg-soft);">
                <span style="color: var(--coral);" class="font-semibold">到期回流：</span>
                <span class="tabular-nums font-bold" style="color: var(--fg);">${due.fixCount}</span> 句錯句 ·
                <span class="tabular-nums font-bold" style="color: var(--fg);">${due.wordCount}</span> 個單字
              </div>
              <button onclick="DTVocab.openSprint5Modal()"
                class="btn-press px-4 h-10 rounded-xl text-[13px] font-semibold shrink-0"
                style="background: var(--accent-soft); color: var(--accent-hover);">
                5 題快刷
              </button>
            </div>
          `}

          <!-- Grammar Lab & Daily Weak-Point Micro-Lesson Card -->
          ${(() => {
            const gStats = C().getGrammarMasteryStats ? C().getGrammarMasteryStats() : [];
            const mostFixes = [...gStats].filter(x => x.activeFixes > 0).sort((a, b) => b.activeFixes - a.activeFixes)[0];
            const recTag = mostFixes?.tag
              || gStats.find(x => x.status === 'weak')?.tag
              || gStats.find(x => !x.lessonRead)?.tag
              || '#詞性與語態';
            const preview = window.DTGrammar?.getHomePreview?.(recTag);
            const q = preview?.quickCheck;
            const pickedState = homeGrammarPick && homeGrammarPick.tag === recTag ? homeGrammarPick : null;
            return `
              <div class="v5-card px-5 py-4 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-3">
                  <div class="space-y-1 min-w-0 flex-1">
                    <div class="text-[15px] font-semibold flex items-center gap-2 flex-wrap" style="color: var(--fg);">
                      <span>文法實驗室</span>
                      <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold" style="background:var(--info-bg);color:var(--info);">推薦：${C().escapeHtml(recTag)}</span>
                      ${preview?.realFixCount ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold" style="background:var(--warning-bg);color:var(--warning);">${preview.realFixCount} 筆錯句待練</span>` : ''}
                    </div>
                    ${preview?.formula ? `
                      <div class="font-en text-xs font-medium truncate" style="color: var(--accent-hover);">
                        核心公式：${C().escapeHtml(preview.formula)}
                      </div>
                    ` : ''}
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <button onclick="DTGrammar.open('lessons', '${C().escapeAttr(recTag)}')"
                      class="btn-press px-3.5 h-9 rounded-xl text-[13px] font-semibold"
                      style="background: var(--accent-soft); color: var(--accent-hover);">開啟講義</button>
                    <button onclick="DTGrammar.open('surgery', '${C().escapeAttr(recTag)}')"
                      class="btn-press px-3.5 h-9 rounded-xl text-[13px] font-medium bg-white/[0.05] hover:bg-white/[0.09]"
                      style="color: var(--fg-soft);">手術台</button>
                  </div>
                </div>

                ${q ? `
                  <details class="rounded-xl px-3.5 py-2.5 border border-white/[0.06]" style="background:rgba(28, 28, 40, 0.55);" ${pickedState ? 'open' : ''}>
                    <summary class="cursor-pointer list-none flex items-center justify-between text-xs font-medium select-none" style="color: var(--fg-soft);">
                      <span>今日 1 題秒測（點擊展開作答）</span>
                      <span style="color:var(--muted);">▾</span>
                    </summary>
                    <div class="pt-2.5 space-y-2 text-xs">
                      <div class="font-en font-medium text-[13px]" style="color:var(--fg);">${C().escapeHtml(q.q)}</div>
                      <div class="grid grid-cols-2 gap-1.5">
                        ${(q.opts || []).map(opt => {
                          let sty = 'background:var(--card);border-color:var(--border);color:var(--fg-soft);';
                          if (pickedState) {
                            if (opt === q.ans) sty = 'background:var(--success-bg);border-color:var(--success);color:var(--success);font-weight:700;';
                            else if (opt === pickedState.picked) sty = 'background:var(--error-bg);border-color:var(--error);color:var(--error);';
                          }
                          return `<button onclick="DTSpeaking.pickHomeGrammarCheck('${C().escapeAttr(recTag)}', '${C().escapeAttr(opt)}', '${C().escapeAttr(q.ans)}')" ${pickedState ? 'disabled' : ''}
                            class="btn-press px-2.5 py-1.5 rounded-lg border text-left font-en" style="${sty}">${C().escapeHtml(opt)}</button>`;
                        }).join('')}
                      </div>
                      ${pickedState ? `
                        <div class="text-[11px] leading-relaxed" style="color:${pickedState.correct ? 'var(--success)' : 'var(--warning)'};">
                          ${pickedState.correct ? '✓ 正確：' : '解析：'}${C().escapeHtml(q.tip || '')}
                        </div>
                      ` : ''}
                    </div>
                  </details>
                ` : ''}
              </div>
            `;
          })()}

          ${(() => {
            const recentSpk = C().getRecentHistory('speaking');
            if (!recentSpk.length) return '';
            return `
              <div class="v5-card p-4 sm:p-5 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-1 text-[13px]">
                  <span class="font-semibold" style="color:var(--fg-soft);">🕒 口說情境歷史紀錄（共 ${recentSpk.length} 篇）</span>
                  <span style="color:var(--muted);">點擊載入練習</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px]">
                  ${recentSpk.map(rec => `
                    <div class="v5-elevated p-3 flex items-center justify-between gap-1.5" style="${rec.pinned ? 'box-shadow: inset 0 0 0 1px var(--warning);' : ''}">
                      <button onclick="DTSpeaking.loadRecent('${C().escapeAttr(rec.id)}')" class="flex-1 min-w-0 text-left space-y-1 hover:opacity-95 py-1">
                        <div class="flex items-center gap-1.5 text-xs" style="color:var(--muted);">
                          <span>${C().escapeHtml(rec.track)} · ${C().escapeHtml(rec.level)}</span>
                          <span class="tabular-nums">${C().escapeHtml(rec.savedAt)}</span>
                        </div>
                        <div class="font-semibold truncate" style="color:var(--fg);">${C().escapeHtml(rec.title)}</div>
                      </button>
                      <div class="flex items-center shrink-0">
                        <button onclick="DTSpeaking.togglePinRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-11 grid place-items-center rounded-xl hover:bg-white/[0.06] text-base"
                          style="color:${rec.pinned ? 'var(--warning)' : 'var(--muted)'};" title="${rec.pinned ? '取消置頂' : '置頂保留'}">
                          ${rec.pinned ? C().icon('starFilled', 'w-4 h-4') : C().icon('star', 'w-4 h-4')}
                        </button>
                        <button onclick="DTSpeaking.deleteRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-11 grid place-items-center rounded-xl hover:bg-white/[0.06] text-sm"
                          style="color:var(--muted);" title="刪除此紀錄" aria-label="刪除此紀錄">${C().icon('trash', 'w-4 h-4')}</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            `;
          })()}

          <!-- Collapsible Extra Tools (quieter secondary styling + animated chevron) -->
          <details class="rounded-2xl px-5 py-3.5 border" style="background: transparent; border-color: var(--border);">
            <summary class="cursor-pointer list-none flex items-center justify-between text-xs font-medium select-none" style="color: var(--muted);">
              <span class="inline-flex items-center gap-1.5"><span class="details-chevron">▾</span> 展開更多工具（真題打卡 · 休假衝刺計畫）</span>
              <span class="tabular-nums">Day ${s.dayNumber}</span>
            </summary>

            <div class="pt-4 mt-4 border-t v5-divider space-y-5">
              <!-- Exam Drill Tracker -->
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span style="color: var(--muted);">今日聽力真題打卡：<strong class="tabular-nums" style="color: var(--fg);">${s.examDrillCount} 題</strong></span>
                <div class="flex items-center gap-1.5">
                  <button onclick="DTSpeaking.addExamDrill(5)" class="btn-press v5-elevated px-2.5 py-1">+5 題</button>
                  <button onclick="DTSpeaking.addExamDrill(10)" class="btn-press v5-elevated px-2.5 py-1">+10 題</button>
                  <button onclick="DTSpeaking.toggleMock()" class="btn-press v5-elevated px-2.5 py-1" style="color: ${s.weekendMockDone ? 'var(--success)' : 'var(--muted)'};">
                    ${s.weekendMockDone ? '✓ 本週模考完成' : '本週完整模考'}
                  </button>
                </div>
              </div>

              <!-- Holiday Sprint Plan + Timer -->
              <div class="space-y-3 pt-3 border-t v5-divider">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold">休假專注衝刺計畫</span>
                  <div class="v5-elevated p-0.5 inline-flex text-xs">
                    <button onclick="DTSpeaking.setSprintPlan('2h')" class="btn-press px-2.5 py-1 rounded-xl" style="${s.sprintPlan === '2h' ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">2 小時版</button>
                    <button onclick="DTSpeaking.setSprintPlan('5h')" class="btn-press px-2.5 py-1 rounded-xl" style="${s.sprintPlan === '5h' ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">4–5 小時版</button>
                  </div>
                </div>
                <div class="v5-elevated p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div id="sp-timer-lbl" class="text-xs" style="color: var(--muted);">點下方時段載入專注計時</div>
                    <div id="sp-timer-disp" class="text-xl tabular-nums font-bold mt-0.5">${formatTimer(timerSec)}</div>
                  </div>
                  <div class="flex gap-1.5 text-xs">
                    <button id="sp-timer-btn" onclick="DTSpeaking.toggleTimer()" class="btn-press px-3 py-1.5 rounded-xl font-semibold" style="background:var(--accent);color:var(--accent-fg);">${timerInt ? '暫停' : '開始'}</button>
                    <button onclick="DTSpeaking.resetTimer()" class="btn-press px-2.5 py-1.5 rounded-xl" style="background:var(--card);color:var(--muted);">重置</button>
                  </div>
                </div>
                <div class="space-y-2">
                  ${SPRINT_PLANS[s.sprintPlan].map(blk => {
                    const ck = !!s.sprintChecked[blk.id];
                    return `
                      <div class="v5-elevated p-3 flex items-center justify-between gap-2 ${ck ? 'opacity-50' : ''}">
                        <div class="flex items-start gap-2.5 min-w-0">
                          <button onclick="DTSpeaking.toggleSprintCheck('${blk.id}')" class="mt-0.5 w-4 h-4 rounded flex items-center justify-center text-[11px] shrink-0" style="${ck ? 'background:var(--success);color:var(--accent-fg);' : 'background:var(--card);'}">${ck ? '✓' : ''}</button>
                          <div class="min-w-0">
                            <div class="text-xs font-semibold ${ck ? 'line-through' : ''}">${blk.title}</div>
                            <div class="text-[11px]" style="color:var(--muted);">${blk.desc}</div>
                          </div>
                        </div>
                        <button onclick="DTSpeaking.loadTimer(${blk.mins}, '${C().escapeAttr(blk.title)}')" class="btn-press px-2 py-1 rounded-lg text-xs tabular-nums shrink-0" style="background:var(--card);color:var(--accent);">${blk.mins}m</button>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>
          </details>
        </div>
      `;
      return;
    }

    // Active Stage 1 -> 2 -> 3 Focused Quest View
    const stageTitles = { 1: '1. 萬用骨架', 2: '2. 積木拼句', 3: '3. 迷你對話' };
    root.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center justify-between gap-2">
          <button onclick="DTSpeaking.closeQuest()" class="btn-press text-xs font-medium flex items-center gap-1" style="color: var(--muted);">
            ← 返回今日任務
          </button>
          <span class="text-xs" style="color: var(--muted);">
            ${C().escapeHtml(m.speaker?.accent_label || '')} ${C().escapeHtml(m.speaker?.name || 'Alex')}
          </span>
        </div>

        <div class="grid grid-cols-3 gap-2 text-xs">
          ${[1, 2, 3].map(i => `
            <button onclick="DTSpeaking.goStage(${i})" class="btn-press py-2.5 rounded-2xl font-semibold text-center border"
              style="${currentStage === i ? 'background:var(--card);border-color:var(--accent);color:var(--fg);' : (s.stageDone[i] ? 'background:transparent;border-color:var(--border);color:var(--success);' : 'background:transparent;border-color:var(--border);color:var(--muted);')}">
              ${s.stageDone[i] ? '✓ ' : ''}${stageTitles[i]}
            </button>
          `).join('')}
        </div>

        <div id="speak-stage-body" class="v5-card p-5 sm:p-6 space-y-5">
          ${renderStageInner(m)}
        </div>
      </div>
    `;
  }

  function renderStageInner(m) {
    const accent = m.speaker?.accent || 'en-US';
    if (currentStage === 1) {
      const partsHtml = (m.s1.parts || []).map(pt => {
        if (pt.type === 'pattern') {
          return `<span class="px-1.5 py-0.5 rounded-lg" style="background: var(--accent-soft); color: var(--accent);">${s1PassCount >= 2 ? '___' : C().escapeHtml(pt.text)}</span>`;
        }
        if (pt.type === 'chunk') {
          return `<span class="px-1.5 py-0.5 rounded-lg mx-0.5" style="background: var(--chunk-soft); color: var(--chunk-fg);">${s1PassCount >= 2 ? '___' : C().escapeHtml(pt.text)}</span>`;
        }
        return `<span>${s1PassCount >= 1 ? '···' : C().escapeHtml(pt.text)}</span>`;
      }).join(' ');
      const isS1Saved = (C().getState().words || []).some(w => w.normKey === C().normalizeKey(m.s1.fullEn));
      return `
        <div class="flex items-start justify-between gap-2">
          <div class="space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-medium" style="color: var(--muted);">第 1 關 · ${C().escapeHtml(m.s1.title)}</span>
              <span class="px-2 py-0.5 rounded-md text-[11px] font-semibold" style="background:var(--warning-bg);color:var(--warning);">漸進遮蔽：${s1PassCount === 0 ? '全句顯示' : (s1PassCount === 1 ? '僅留語塊' : '僅留中文')}</span>
            </div>
            <h2 class="text-base font-bold">跟讀暖身，邊唸邊把文字遮起來</h2>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${s1PassCount > 0 ? `<button onclick="DTSpeaking.resetS1Pass()" class="btn-press px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06]" style="color:var(--muted);">顯示全文</button>` : ''}
            <button onclick="DTSpeaking.saveTeacherPick()" class="btn-press px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap"
              style="${isS1Saved ? 'background:var(--success-bg);color:var(--success);' : 'background:var(--warning-bg);color:var(--warning);'}">
              ${isS1Saved ? '✓ 已收藏' : '★ 收藏必背句'}
          </button>
        </div>
        <div class="space-y-3">
          <p class="font-en text-[20px] sm:text-[22px] font-bold leading-[1.65]">${partsHtml || C().escapeHtml(m.s1.fullEn)}</p>
          <p class="font-zh text-[15px] leading-relaxed" style="color: var(--muted);">${C().escapeHtml(m.s1.zh)}</p>
          <div class="flex items-center gap-4 text-xs pt-1" style="color: var(--muted);">
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm" style="background: var(--accent);"></span>萬用骨架</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm" style="background: var(--chunk-fg);"></span>核心語塊</span>
          </div>
        </div>
        <div class="space-y-2.5 pt-1">
          <div class="flex gap-2">
            <button onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(m.s1.fullEn)}', 0.98)"
              class="btn-press v5-elevated flex-1 py-3.5 text-sm font-semibold inline-flex items-center justify-center gap-1.5">${C().icon('play', 'w-4 h-4')}<span>播放示範 (1.0x)</span></button>
            <button onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(m.s1.fullEn)}', 0.8)"
              class="btn-press v5-elevated px-4 py-3.5 text-sm font-mono" style="color: var(--muted);">0.8x</button>
          </div>
          <div class="flex gap-2">
            <button onclick="DTSpeaking.micShadowStage1()"
              class="btn-press flex-1 py-3.5 rounded-2xl text-sm font-semibold"
              style="background: var(--accent); color: var(--accent-fg);">🎤 跟著唸一遍</button>
            <button onclick="DTSpeaking.completeStage1()"
              class="btn-press v5-elevated px-4 py-3.5 text-xs font-semibold" style="color: var(--success);">唸完了 ✓</button>
          </div>
        </div>
      `;
    }

    if (currentStage === 2) {
      const builtHtml = s2Selected.length
        ? s2Selected.map((chipIdx, pos) => `
            <button onclick="DTSpeaking.s2Remove(${pos})" class="btn-press px-3 py-1.5 rounded-xl font-en text-sm font-semibold fade-in"
              style="background: var(--accent-soft); color: var(--accent);">${C().escapeHtml(m.s2.chips[chipIdx])}</button>
          `).join('')
        : `<span class="text-xs" style="color: var(--muted);">依序點擊下方語塊積木拼出完整句子（點錯可點上方退回）</span>`;

      const poolHtml = m.s2.chips.map((txt, idx) => {
        const used = s2Selected.includes(idx);
        return `<button ${used ? 'disabled' : ''} onclick="DTSpeaking.s2Add(${idx})" class="btn-press v5-elevated px-3.5 py-2.5 font-en text-sm font-medium ${used ? 'opacity-20' : ''}">${C().escapeHtml(txt)}</button>`;
      }).join('');

      const curArr = s2Selected.map(i => m.s2.chips[i]);
      let fbHtml = '';
      if (curArr.length === m.s2.answer.length) {
        const ok = curArr.every((v, i) => v === m.s2.answer[i]);
        if (ok) {
          const full = m.s2.answer.join(' ');
          fbHtml = `
            <div class="p-4 rounded-2xl space-y-1.5 fade-in" style="background: var(--chunk-soft);">
              <div class="text-xs font-semibold" style="color: var(--chunk-fg);">拼對了！請跟著大聲唸一遍：</div>
              <div class="font-en text-base font-bold">${C().escapeHtml(full)}</div>
            </div>
            <div class="flex gap-2">
              <button onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(full)}', 0.95)" class="btn-press v5-elevated px-4 py-3 text-xs font-semibold">重聽</button>
              <button onclick="DTSpeaking.completeStage2()" class="btn-press flex-1 py-3 rounded-2xl text-sm font-semibold" style="background: var(--accent); color: var(--accent-fg);">我唸完了 · 解鎖 Stage 3 →</button>
            </div>
          `;
        } else {
          fbHtml = `<div class="text-xs" style="color: var(--warning);">順序不太對（或選到了干擾塊），點上方積木退回重拼。</div>`;
        }
      }
      return `
        <div class="space-y-1">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs font-medium" style="color: var(--muted);">第 2 關 · ${C().escapeHtml(m.s2.title)}</div>
            <button onclick="DTSpeaking.micStage2OralFirst()" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">🎤 先口說試講 → 再拼積木驗證</button>
          </div>
          <h2 class="font-zh text-base font-semibold leading-relaxed">${C().escapeHtml(m.s2.zhPrompt)}</h2>
        </div>
        <div class="v5-elevated p-4 min-h-[84px] flex flex-wrap gap-2 items-start content-start">${builtHtml}</div>
        <div class="flex flex-wrap gap-2">${poolHtml}</div>
        <div class="space-y-2.5">${fbHtml}</div>
      `;
    }

    // STAGE 3: Guided Roleplay + Re-speak Loop + Idea Chips + Sentence Fix SRS
    const chatHtml = s3Messages.map((msg, idx) => `
      <div class="flex ${msg.who === 'user' ? 'justify-end' : 'justify-start'}">
        <div class="max-w-[88%] px-4 py-3 rounded-2xl space-y-1.5"
          style="${msg.who === 'user' ? 'background: var(--accent); color: var(--accent-fg);' : 'background: var(--elevated); color: var(--fg);'}">
          <div class="font-en text-[15px] leading-relaxed">${C().escapeHtml(msg.text)}</div>
          ${msg.who === 'ai' ? `
            <div class="flex items-center gap-3 text-[11px] opacity-80">
              <button onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(msg.text)}')" class="inline-flex items-center gap-1">${C().icon('volume', 'w-3 h-3')}<span>重聽</span></button>
              ${msg.zh ? `<button onclick="DTSpeaking.toggleMsgZh(${idx})">${msg.showZh ? '隱藏翻譯' : '顯示翻譯'}</button>` : ''}
            </div>
            ${msg.showZh && msg.zh ? `<div class="font-zh text-xs pt-1 border-t v5-divider" style="color: var(--muted);">${C().escapeHtml(msg.zh)}</div>` : ''}
          ` : ''}
        </div>
      </div>
    `).join('');

    // Re-speak Loop Card (locks bottom input when s3PendingFix is active!)
    const fixCardHtml = s3PendingFix ? `
      <div class="p-4 rounded-2xl space-y-3 fade-in" style="background: var(--elevated); border: 1px solid var(--accent-soft);">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold" style="color: var(--accent);">教練即時修正（唸對一遍解鎖下一輪）</span>
          <button onclick="DTSpeaking.savePendingFixToSRS()" class="btn-press px-2.5 py-1 rounded-lg text-xs font-semibold"
            style="${s3PendingFix.saved ? 'background:var(--chunk-soft);color:var(--success);' : 'background:var(--card);color:var(--accent);'}">
            ${s3PendingFix.saved ? '✓ 已收入錯句本' : '+ 收入錯句本'}
          </button>
        </div>
        <div class="space-y-1.5 text-xs">
          <div style="color: var(--muted);">原句：<span class="line-through font-en">${C().escapeHtml(s3PendingFix.original)}</span></div>
          <div class="flex items-start justify-between gap-2">
            <div class="font-en text-[15px] font-bold leading-relaxed">${C().escapeHtml(s3PendingFix.natural)}</div>
            <button onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(s3PendingFix.natural)}', 0.92)" class="shrink-0 px-2 py-1 rounded-lg inline-flex items-center" style="background:var(--card);color:var(--accent);" aria-label="朗讀">${C().icon('volume', 'w-3.5 h-3.5')}</button>
          </div>
          ${s3PendingFix.tip ? `<div class="font-zh" style="color: var(--muted);">${C().escapeHtml(s3PendingFix.tip)}</div>` : ''}
        </div>
        <div class="flex flex-wrap items-center gap-2 pt-1">
          <button onclick="DTSpeaking.runRespeakMic()" class="btn-press flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold"
            style="background: var(--accent); color: var(--accent-fg);">🎤 跟著重說一遍</button>
          <input id="respeak-type-inp" type="text" placeholder="或照打一遍解鎖" onkeydown="if(event.key==='Enter') DTSpeaking.checkRespeakTyped()"
            class="flex-1 min-w-[130px] px-3 py-2 rounded-xl text-xs outline-none" style="background: var(--card); color: var(--fg);" />
          <button onclick="DTSpeaking.checkRespeakTyped()" class="btn-press px-3 py-2 rounded-xl text-xs font-semibold" style="background: var(--card);">核對</button>
        </div>
        <div class="flex items-center justify-between pt-1">
          <button onclick="DTSpeaking.overrideRespeak()" class="btn-press text-xs font-medium px-2.5 py-1 rounded-lg border" style="border-color: var(--border-strong); color: var(--fg-soft);">
            ✓ 辨識有誤，算我過
          </button>
          <button onclick="DTSpeaking.skipRespeak()" class="text-[11px] opacity-60 hover:opacity-100 underline" style="color: var(--muted);">略過</button>
        </div>
      </div>
    ` : '';

    // Starter Ideas Area (Emergency Helper)
    const ideasHtml = !s3Settled && !s3PendingFix ? `
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <button id="btn-s3-ideas" onclick="DTSpeaking.requestStarterChunks()" class="btn-press text-xs font-semibold" style="color: var(--accent);">
            給 2 個開頭語塊
          </button>
          <span class="text-[11px]" style="color: var(--muted);">卡詞可直接夾雜中文詞彙</span>
        </div>
        ${s3Ideas.length ? `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 fade-in">
            ${s3Ideas.map(it => `
              <button onclick="DTSpeaking.insertStarter('${C().escapeAttr(it.en)}')" class="btn-press v5-elevated p-2.5 text-left space-y-0.5">
                <div class="font-zh text-xs" style="color: var(--muted);">${C().escapeHtml(it.zh)}</div>
                <div class="font-en text-xs font-semibold" style="color: var(--accent);">${C().escapeHtml(it.en)}</div>
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>
    ` : '';

    const locked = !!s3PendingFix;
    const learnedTargets = getS3LearnedTargets();
    const targetsBarHtml = (!s3Settled && learnedTargets.length) ? `
      <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span style="color:var(--muted);">試著用出今日所學：</span>
        ${learnedTargets.map(w => {
          const hit = s3HitTargets.has(w.normKey);
          return `<span class="px-2 py-0.5 rounded-full font-en font-medium inline-flex items-center gap-1"
            style="background:${hit ? 'var(--success-bg)' : 'var(--elevated)'};color:${hit ? 'var(--success)' : 'var(--fg-soft)'};">
            ${hit ? C().icon('check', 'w-3 h-3') : ''}${C().escapeHtml(w.word)}
          </span>`;
        }).join('')}
      </div>
    ` : '';

    const fillerChips = ['Well, to be honest...', "That's a good point...", 'Let me think for a second...'];
    const ringHtml = !s3Settled ? `
      <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div class="flex items-center gap-2">
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono font-semibold"
            style="background:${s3RingLeft > 0 ? 'var(--warning-bg)' : 'var(--elevated)'};color:${s3RingLeft > 0 ? 'var(--warning)' : 'var(--muted)'};">
            ${s3RingLeft > 0 ? `⏱ 3秒內起口：${s3RingLeft}s` : (s3LastLatencyMs ? `⚡ 上次反應：${s3LastLatencyMs} ms` : '⏱ 聽完立刻接話')}
          </span>
        </div>
        <div class="flex flex-wrap items-center gap-1">
          ${fillerChips.map(fc => `<button onclick="DTSpeaking.insertStarter('${C().escapeAttr(fc)}')" class="btn-press px-2 py-0.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] font-en" style="color:var(--fg-soft);">${C().escapeHtml(fc)}</button>`).join('')}
        </div>
      </div>
    ` : '';

    const inputHtml = !s3Settled ? `
      ${ringHtml}
      <div class="flex items-center gap-2 ${locked ? 'opacity-40 pointer-events-none' : ''}">
        <button onclick="DTSpeaking.micStage3Input()" aria-label="語音輸入" class="btn-press v5-elevated p-3 shrink-0 inline-flex items-center" style="color: var(--accent);">${C().icon('mic', 'w-4 h-4')}</button>
        <input id="s3-chat-input" type="text" ${locked ? 'disabled' : ''}
          placeholder="${locked ? '請先完成上方修正重說以解鎖...' : '用英文接話（卡詞可夾雜中文，例如 push back 這個報價）'}"
          onkeydown="if(event.key==='Enter') DTSpeaking.sendStage3()"
          class="v5-elevated flex-1 px-3.5 py-3 text-sm outline-none" style="color: var(--fg);" />
        <button id="s3-send-btn" onclick="DTSpeaking.sendStage3()" ${locked ? 'disabled' : ''}
          class="btn-press px-4 py-3 rounded-2xl text-sm font-semibold shrink-0"
          style="background: var(--accent); color: var(--accent-fg);">送出</button>
      </div>
    ` : '';

    const settlementHtml = s3Settled && s3SettlementData ? renderSettlementCard(s3SettlementData, accent) : '';

    return `
      <div class="flex items-start justify-between gap-2">
        <div class="space-y-0.5">
          <div class="text-xs font-medium" style="color: var(--muted);">第 3 關 · ${C().escapeHtml(m.s3.roleDesc || '2 回合實戰')}</div>
          <h2 class="text-base font-bold">${C().escapeHtml(m.s3.title)}</h2>
        </div>
        <span class="v5-elevated px-2.5 py-1 text-xs tabular-nums shrink-0" style="color: var(--fg-soft);">
          ${s3Settled ? '已完成' : `回合 ${s3Turn} / 2`}
        </span>
      </div>
      <div class="space-y-3">${chatHtml}</div>
      ${fixCardHtml}
      ${ideasHtml}
      ${targetsBarHtml}
      ${inputHtml}
      ${settlementHtml}
    `;
  }

  function renderSettlementCard(data, accent) {
    const s = C().getState();
    const spokenToday = s.todaySpokenCount || 0;
    const fixCount = s3FixesCollected.length;
    return `
      <div class="v5-elevated p-4 sm:p-5 space-y-4 fade-in">
        <div class="space-y-1">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold" style="color: var(--success);">✓ 本次口說完成</span>
            <button onclick="DTSpeaking.restartStage3()" class="text-xs" style="color: var(--muted);">再練一次</button>
          </div>
          <p class="text-sm font-zh" style="color: var(--fg-soft);">
            今天你已經開口說了 <strong class="tabular-nums" style="color: var(--fg);">${spokenToday}</strong> 句${fixCount > 0 ? `，其中 <strong class="tabular-nums" style="color: var(--fg);">${fixCount}</strong> 句修正後更自然了` : '，節奏很穩'}。
          </p>
        </div>
        <div class="flex flex-wrap gap-1.5 text-xs">
          ${data.hitChunks.map(h => `
            <span class="px-2.5 py-1 rounded-lg font-en font-medium border"
              style="${h.hit ? 'background:var(--chunk-soft);border-color:transparent;color:var(--chunk-fg);' : 'background:transparent;border-color:var(--border-strong);color:var(--muted);'}">
              ${h.hit ? '✓' : '○'} ${C().escapeHtml(h.chunk)}
            </span>
          `).join('')}
        </div>

        <!-- Pre-checked Fixes to Save into SRS -->
        <div class="space-y-2 pt-1">
          <div class="text-xs font-semibold" style="color: var(--muted);">精選高分修正句（預設勾選，一鍵存入 SRS 錯句本）：</div>
          ${data.fixes.map((fx, i) => `
            <label class="block p-3 rounded-xl space-y-1 cursor-pointer border" style="background: var(--card); border-color: var(--border);">
              <div class="flex items-start gap-2">
                <input type="checkbox" id="stl-fix-${i}" checked class="mt-1 accent-[var(--accent)]" />
                <div class="flex-1 space-y-1 text-xs">
                  ${fx.original ? `<div style="color: var(--muted);">我的原句：<span class="font-en">${C().escapeHtml(fx.original)}</span></div>` : ''}
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-en text-sm font-semibold" style="color: var(--fg);">${C().escapeHtml(fx.natural)}</span>
                    <button type="button" onclick="event.preventDefault(); DTSpeaking.speakStage3Line('${C().escapeAttr(fx.natural)}')" class="inline-flex items-center" style="color:var(--accent);" aria-label="朗讀">${C().icon('volume', 'w-3.5 h-3.5')}</button>
                  </div>
                  ${fx.formal ? `<div class="font-en text-[11px]" style="color:var(--muted);">正式寫作版：${C().escapeHtml(fx.formal)}</div>` : ''}
                </div>
              </div>
            </label>
          `).join('')}
        </div>

        <div class="space-y-2">
          <button id="btn-s3-full-replay" onclick="DTSpeaking.playStage3FullReplay()" class="btn-press w-full py-2.5 rounded-xl text-xs font-semibold border"
            style="background: var(--elevated); border-color: var(--accent); color: var(--accent);">
            🎧 生成整段真人對話回放（雙人合併 · 僅 1 次 TTS 額度）
          </button>
          <div class="flex flex-wrap gap-2">
            <button onclick="DTSpeaking.saveSelectedSettlementFixes()" class="btn-press flex-1 py-2.5 rounded-xl text-xs font-semibold"
              style="background: var(--accent); color: var(--accent-fg);">一鍵存入 SRS 錯句本</button>
            <button onclick="DTSpeaking.closeQuest()" class="btn-press px-4 py-2.5 rounded-xl text-xs font-semibold border"
              style="background: var(--card); border-color: var(--border); color: var(--fg);">回今日任務 →</button>
          </div>
        </div>
      </div>
    `;
  }

  /* ---- Actions ---- */
  function micShadowStage1() {
    const m = getActiveMission();
    V().startMic({
      onStart: () => C().showToast('請跟著大聲唸一遍...'),
      onResult: (transcript) => {
        const ratio = C().calcKeywordOverlap(transcript, m.s1.fullEn);
        s1PassCount = Math.min(2, s1PassCount + 1);
        if (ratio >= 0.45) {
          C().showToast(s1PassCount >= 2 ? '唸得很順！已解鎖 Stage 2' : '過關！文字再遮一層，挑戰再唸一次或點「唸完了 ✓」');
          if (s1PassCount >= 2) completeStage1();
          else render();
        } else {
          C().showToast(`辨識到："${transcript}"，可再唸一次或點「唸完了 ✓」`);
          render();
        }
      }
    });
  }

  function completeStage1() {
    const s = C().getState();
    s.stageDone[1] = true;
    C().incrementSpoken(1);
    currentStage = 2;
    render();
  }

  function s2Add(idx) {
    if (s2Selected.includes(idx)) return;
    s2Selected.push(idx);
    const m = getActiveMission();
    const curArr = s2Selected.map(i => m.s2.chips[i]);
    if (curArr.length === m.s2.answer.length && curArr.every((v, i) => v === m.s2.answer[i])) {
      speakStage3Line(m.s2.answer.join(' '), 0.95);
    }
    render();
  }
  function s2Remove(pos) { s2Selected.splice(pos, 1); render(); }

  function startStage3Countdown() {
    if (s3RingTimer) { clearInterval(s3RingTimer); s3RingTimer = null; }
    s3AiEndedAt = performance.now();
    s3RingLeft = 3;
    render();
    s3RingTimer = setInterval(() => {
      if (s3RingLeft > 1) {
        s3RingLeft -= 1;
      } else {
        s3RingLeft = 0;
        clearInterval(s3RingTimer);
        s3RingTimer = null;
      }
      if (activeQuestOpen && currentStage === 3) render();
    }, 1000);
  }

  function speakStage3Line(text, rate = 0.98, triggerCountdown = false) {
    const m = getActiveMission();
    const accent = m.speaker?.accent || 'en-US';
    // Live Stage 3 turn-by-turn uses instant free browser voice (0 TTS quota); full human replay is 1 batched call at settlement
    V().speak(text, {
      useGeminiTTS: false,
      accent,
      playbackRate: rate,
      rate,
      onEnd: () => {
        if (triggerCountdown && currentStage === 3 && !s3Settled) startStage3Countdown();
      }
    });
  }

  function playStage3FullReplay() {
    if (!s3Messages || !s3Messages.length) return C().showToast('目前沒有可回放的對話內容');
    const m = getActiveMission();
    const accent = m.speaker?.accent || 'en-US';
    if (m.speaker && !m.speaker._routedVoice) {
      const gender = V().inferGenderFromName ? V().inferGenderFromName(m.speaker.name, 0) : 'M';
      const vObj = V().routeVoiceName ? V().routeVoiceName({ gender, ageId: 'adult', texture: 'warm' }) : { name: 'Puck' };
      m.speaker._routedVoice = vObj.name;
    }
    const aiVoice = m.speaker?._routedVoice || 'Puck';
    const userGender = V().inferGenderFromName?.(m.speaker?.name, 0) === 'F' ? 'M' : 'F';
    const userVoiceObj = V().routeVoiceName ? V().routeVoiceName({ gender: userGender, ageId: 'adult', texture: 'bright', exclude: new Set([aiVoice]) }) : { name: 'Kore' };
    const userVoice = userVoiceObj.name;

    // Replace user lines with natural corrected versions if available
    const fixMap = new Map();
    s3FixesCollected.forEach(fx => {
      if (fx.original && fx.natural) fixMap.set(fx.original.trim(), fx.natural.trim());
    });

    const turns = s3Messages.map(msg => {
      const raw = String(msg.text || '').trim();
      const clean = msg.who === 'user' && fixMap.has(raw) ? fixMap.get(raw) : raw;
      return {
        speaker: msg.who === 'user' ? 'Learner' : 'Partner',
        text: clean
      };
    }).filter(t => t.text);

    const fallbackItems = turns.map((t, i) => ({
      text: t.text,
      accent: t.speaker === 'Partner' ? accent : 'en-US',
      speakerIndex: t.speaker === 'Partner' ? 0 : 1,
      rate: 0.98,
      pauseAfterMs: 500
    }));

    const btn = document.getElementById('btn-s3-full-replay');
    V().playMultiSpeakerDialogue({
      module: 'speaking',
      speakers: [
        { alias: 'Partner', voiceName: aiVoice, accent, style: `${V().accentToStylePrompt ? V().accentToStylePrompt(accent) : ''}, friendly 30-year-old native speaker having a natural conversation with connected speech` },
        { alias: 'Learner', voiceName: userVoice, accent: 'en-US', style: 'speak with an authentic American English accent, confident, natural conversational English with smooth linking' }
      ],
      turns,
      playbackRate: 0.98
    }, {
      fallbackItems,
      onPreparing: () => { if (btn) { btn.disabled = true; btn.textContent = '✨ AI 雙人對話合成中（僅 1 次額度）...'; } },
      onReady: () => { if (btn) { btn.disabled = false; btn.textContent = '🔊 正在播放整段真人對話...'; } },
      onComplete: () => { if (btn) { btn.disabled = false; btn.textContent = '🎧 再聽一次整段真人對話（已快取 0 額度）'; } }
    });
  }

  function completeStage2() {
    const s = C().getState();
    s.stageDone[2] = true;
    C().incrementSpoken(1);
    resetStage3();
    currentStage = 3;
    render();
    const m = getActiveMission();
    speakStage3Line(m.s3.turn1Ai, 0.98);
  }

  function toggleMsgZh(idx) {
    if (s3Messages[idx]) { s3Messages[idx].showZh = !s3Messages[idx].showZh; render(); }
  }

  async function requestStarterChunks() {
    const m = getActiveMission();
    const lastAi = [...s3Messages].reverse().find(x => x.who === 'ai')?.text || m.s3.turn1Ai;
    const btn = document.getElementById('btn-s3-ideas');
    if (C().getApiKey()) {
      if (btn) btn.textContent = '💡 AI 生成思路中...';
      try {
        const res = await C().callGeminiJSON(
          `The user is replying to: "${lastAi}" in scenario "${m.s3.title}". Give 2 distinct conversational directions. Each has a short Traditional Chinese idea ("zh") and a short natural English opening chunk of 4-7 words ending with "..." ("en"). Return pure JSON: {"ideas":[{"zh":"","en":""},{"zh":"","en":""}]}`,
          { thinkingLevel: 'low' }
        );
        if (Array.isArray(res.ideas) && res.ideas.length) {
          s3Ideas = res.ideas.slice(0, 2);
          render();
          return;
        }
      } catch (e) {}
    }
    s3Ideas = s3Turn === 1 ? (m.s3.ideas1 || []) : (m.s3.ideas2 || []);
    render();
  }

  function insertStarter(txt) {
    const inp = document.getElementById('s3-chat-input');
    if (!inp) return;
    inp.value = txt.replace(/\.\.\.$/, ' ');
    inp.focus();
  }

  function micStage3Input() {
    V().startMic({
      onStart: () => C().showToast('請講出你的回覆...'),
      onSpeechStart: () => {
        if (s3AiEndedAt > 0) {
          const ms = Math.round(performance.now() - s3AiEndedAt);
          s3LastLatencyMs = ms;
          C().recordLatency?.(ms);
          s3AiEndedAt = 0;
          s3RingLeft = 0;
          if (s3RingTimer) { clearInterval(s3RingTimer); s3RingTimer = null; }
        }
      },
      onResult: (t) => {
        const inp = document.getElementById('s3-chat-input');
        if (inp) inp.value = (inp.value ? inp.value.trim() + ' ' : '') + t;
      }
    });
  }

  async function sendStage3() {
    const inp = document.getElementById('s3-chat-input');
    const val = (inp?.value || '').trim();
    if (!val || s3PendingFix) return;
    const m = getActiveMission();
    s3Messages.push({ who: 'user', text: val });
    s3Ideas = [];
    const lowVal = val.toLowerCase();
    getS3LearnedTargets().forEach(w => {
      if (lowVal.includes(w.word.toLowerCase())) {
        s3HitTargets.add(w.normKey);
        C().markWordSpontaneousHit?.(w.word, s3LastLatencyMs);
      }
    });
    C().incrementSpoken(1);
    const curTurn = s3Turn;
    const hasChinese = /[\u4e00-\u9fff]/.test(val);
    const btn = document.getElementById('s3-send-btn');
    if (btn) { btn.disabled = true; btn.textContent = '...'; }

    let resp = null;
    if (C().getApiKey()) {
      try {
        const sysPrompt = `You are ${m.speaker?.name || 'Alex'} (${m.speaker?.accent_label || 'US'}), a natural 30-year-old native English speaker in a 2-turn spoken roleplay ("${m.s3.title}").
Target chunks: ${(m.chunks || []).join(', ')}.
Rules:
1. Never use textbook English (no "Furthermore", "Moreover", "How are you? I'm fine"). Use natural contractions & phrasal verbs.
2. CODE-SWITCHING TOLERANCE: If the user mixes Chinese words into English, NEVER break character—understand what they meant, reply naturally in English, and put the natural English translation of that Chinese word into natural_version and tip_zh!
3. If the user's reply has grammar errors, unnatural Chinglish, or Chinese words, set has_fix=true and provide natural_version (1 natural spoken sentence), tip_zh (concise 1-line Traditional Chinese tip), and grammar_tag (pick one: ${(D().GRAMMAR_TAGS || ['#Chinglish矯正']).join(' | ')}).
4. Turn ${curTurn} of 2: ${curTurn === 1 ? 'Respond naturally in 1-2 sentences and ask 1 follow-up question.' : 'Respond warmly in 1-2 sentences to wrap up the conversation.'}
Return ONLY pure JSON: {"reply":"","reply_zh":"","has_fix":true,"natural_version":"","tip_zh":"","grammar_tag":"#Chinglish矯正"}`;
        resp = await C().callGeminiJSON(`Conversation so far:\n${s3Messages.map(x => `${x.who}: ${x.text}`).join('\n')}`, {
          systemInstruction: sysPrompt,
          thinkingLevel: 'low'
        });
      } catch (e) {}
    }

    if (!resp) {
      // High-quality offline fallback
      const isShortOrMixed = hasChinese || val.split(' ').length < 5;
      resp = {
        reply: curTurn === 1 ? m.s3.turn2AiFallback : "Awesome, sounds like a solid plan! Catch you later.",
        reply_zh: curTurn === 1 ? (m.s3.turn2ZhFallback || '') : "太棒了，聽起來是很穩的計畫！晚點見。",
        has_fix: isShortOrMixed,
        natural_version: m.s3.fallbackSpoken,
        tip_zh: hasChinese ? '偵測到中英夾雜：已幫你換成母語者最自然的整句說法！' : '加上自然緩衝詞與今日語塊，聽起來會更像真人母語者。',
        grammar_tag: '#Chinglish矯正'
      };
    }

    s3Messages.push({ who: 'ai', text: resp.reply, zh: resp.reply_zh || '', showZh: false });
    speakStage3Line(resp.reply, 0.98, curTurn === 1);

    if (hasChinese && resp.natural_version) {
      C().extractChineseGaps?.(val, resp.natural_version, m.s3.title);
    }

    if (resp.has_fix && resp.natural_version) {
      const fixObj = { original: val, natural: resp.natural_version, tip: resp.tip_zh || '', grammarTag: resp.grammar_tag || '', saved: false, afterTurn: curTurn };
      s3FixesCollected.push(fixObj);
      s3PendingFix = fixObj;
      C().recordGrammarAttempt?.(resp.grammar_tag || '#Chinglish矯正', false);
      render();
      return;
    }

    advanceAfterTurn(curTurn);
  }

  function advanceAfterTurn(completedTurn) {
    s3PendingFix = null;
    if (completedTurn === 1) {
      s3Turn = 2;
      render();
    } else {
      finalizeStage3();
    }
  }

  function savePendingFixToSRS() {
    if (!s3PendingFix) return;
    const m = getActiveMission();
    C().addSentenceFix({
      original: s3PendingFix.original,
      natural: s3PendingFix.natural,
      formal: m.s3.fallbackFormal,
      tip: s3PendingFix.tip,
      grammarTag: s3PendingFix.grammarTag,
      track: m.track,
      level: m.level
    });
    s3PendingFix.saved = true;
    C().showToast('已收入 SRS 錯句本（1→3→7 天複習）');
    render();
  }

  function runRespeakMic() {
    if (!s3PendingFix) return;
    const target = s3PendingFix.natural;
    V().startMic({
      onStart: () => C().showToast('請跟著唸出修正後的自然句子...'),
      onResult: (transcript) => {
        const score = C().calcKeywordOverlap(transcript, target);
        if (score >= 0.7) {
          C().incrementSpoken(1);
          C().showToast(`發音關鍵字命中 ${Math.round(score * 100)}%！已解鎖下一輪`);
          advanceAfterTurn(s3PendingFix.afterTurn);
        } else {
          C().showToast(`命中 ${Math.round(score * 100)}%（需達 70%），辨識結果："${transcript}"，再唸一次或用輸入框照打`);
        }
      }
    });
  }

  function checkRespeakTyped() {
    if (!s3PendingFix) return;
    const inp = document.getElementById('respeak-type-inp');
    const typed = (inp?.value || '').trim();
    const score = C().calcKeywordOverlap(typed, s3PendingFix.natural);
    if (score >= 0.7) {
      C().incrementSpoken(1);
      C().showToast('✓ 重說練習完成！已解鎖');
      advanceAfterTurn(s3PendingFix.afterTurn);
    } else {
      C().showToast('再對照上方句子完整輸入一次喔（達 70% 即過關）');
    }
  }

  function overrideRespeak() {
    if (!s3PendingFix) return;
    C().recordSpeechOverride();
    C().incrementSpoken(1);
    C().showToast('已記錄為過關，繼續下一輪');
    advanceAfterTurn(s3PendingFix.afterTurn);
  }

  function skipRespeak() {
    if (!s3PendingFix) return;
    advanceAfterTurn(s3PendingFix.afterTurn);
  }

  function finalizeStage3() {
    const s = C().getState();
    const m = getActiveMission();
    s.stageDone[3] = true;
    C().saveState();
    C().renderGlobalMetrics();
    s3Settled = true;

    const userLines = s3Messages.filter(x => x.who === 'user').map(x => x.text);
    const joined = userLines.join(' ').toLowerCase();
    const hitChunks = (m.chunks || []).map(ch => {
      const toks = ch.toLowerCase().split(/[\s-]+/).filter(t => t.length > 2);
      const hit = joined.includes(ch.toLowerCase()) || toks.every(t => joined.includes(t.slice(0, Math.max(3, t.length - 1))));
      return { chunk: ch, hit };
    });

    const fixes = s3FixesCollected.length
      ? s3FixesCollected.slice(0, 2).map(f => ({ ...f, formal: m.s3.fallbackFormal }))
      : [{ original: userLines[0] || '', natural: m.s3.fallbackSpoken, formal: m.s3.fallbackFormal, tip: '本局精選高分句' }];

    s3SettlementData = { hitChunks, fixes };
    render();
  }

  function saveSelectedSettlementFixes() {
    if (!s3SettlementData) return;
    const m = getActiveMission();
    let cnt = 0;
    s3SettlementData.fixes.forEach((fx, i) => {
      const cb = document.getElementById('stl-fix-' + i);
      if (cb && cb.checked) {
        C().addSentenceFix({ original: fx.original, natural: fx.natural, formal: fx.formal, tip: fx.tip, track: m.track, level: m.level });
        cnt++;
      }
    });
    C().showToast(`已將 ${cnt} 句精選錯句存入 SRS 複習池！`);
  }

  function restartStage3() { resetStage3(); render(); }

  /* ---- Custom Scenario Generator Modal ---- */
  function openCustomModal() {
    document.getElementById('modal-custom-scenario').classList.remove('hidden');
  }
  function fillCustomPreset(txt) {
    const inp = document.getElementById('custom-scenario-input');
    if (inp) inp.value = txt;
  }

  function cancelCustomScenario() {
    if (customAbortCtrl) {
      customAbortCtrl.abort();
      customAbortCtrl = null;
    }
    const btn = document.getElementById('btn-gen-custom');
    const cBtn = document.getElementById('btn-cancel-custom');
    if (btn) { btn.disabled = false; btn.textContent = '生成 3 關劇本'; }
    if (cBtn) cBtn.classList.add('hidden');
  }

  async function generateCustomScenario() {
    const topic = (document.getElementById('custom-scenario-input')?.value || '').trim();
    const level = document.getElementById('custom-scenario-level')?.value || 'B2';
    const errEl = document.getElementById('custom-scenario-error');
    if (errEl) errEl.innerHTML = '';
    if (!topic) { C().showToast('請輸入今天想練的情境！'); return; }
    if (!C().getApiKey()) {
      if (errEl) errEl.innerHTML = C().renderApiErrorBanner(new Error('NO_API_KEY'));
      return;
    }

    const btn = document.getElementById('btn-gen-custom');
    const cBtn = document.getElementById('btn-cancel-custom');
    if (btn) { btn.disabled = true; btn.textContent = 'AI 生成專屬劇本中...'; }
    if (cBtn) cBtn.classList.remove('hidden');

    customAbortCtrl = new AbortController();
    const s = C().getState();
    let mission = null;
    let genErr = null;
    try {
      const personalizationBlock = C().buildPersonalizationBlock('speaking', 'auto', topic, false);
      const prompt = `Create a 3-stage English speaking quest for topic: "${topic}", CEFR level: ${level}.
${C().getAccentPromptInstruction()}
${personalizationBlock}
Use 100% authentic native spoken English (contractions, phrasal verbs, ZERO textbook words).
Return ONLY pure JSON:
{
  "id": "custom_1",
  "title": "Short Traditional Chinese title",
  "track": "TOEIC or IELTS",
  "level": "${level}",
  "chunks": ["chunk1","chunk2","chunk3","chunk4","chunk5"],
  "speaker": {"name":"Name","accent":"en-US","accent_label":"🇺🇸 美國"},
  "s1": {
    "title": "情境 A · short zh title",
    "parts": [{"type":"pattern|chunk|plain","text":"..."}],
    "fullEn": "full natural sentence using chunk1 & chunk2",
    "zh": "Traditional Chinese translation"
  },
  "s2": {
    "title": "全新情境 B · different sub-context zh title",
    "zhPrompt": "Traditional Chinese prompt for new scenario B",
    "answer": ["chunkA","chunkB","chunkC","chunkD","chunkE"],
    "chips": ["...shuffled answer chunks + 2 textbook distractors..."]
  },
  "s3": {
    "title": "真實應用 C · zh roleplay title",
    "roleDesc": "short role description in zh",
    "turn1Ai": "Natural opening question from AI role",
    "turn1Zh": "Traditional Chinese translation of turn1Ai",
    "turn2AiFallback": "Natural follow-up question",
    "turn2ZhFallback": "Traditional Chinese translation",
    "ideas1": [{"zh":"思路1","en":"Natural opening chunk..."},{"zh":"思路2","en":"Natural opening chunk..."}],
    "ideas2": [{"zh":"思路1","en":"Natural opening chunk..."},{"zh":"思路2","en":"Natural opening chunk..."}],
    "fallbackSpoken": "1 natural native spoken version",
    "fallbackFormal": "1 polished C1 business/formal version"
  }
}`;
      mission = await C().callGeminiJSON(prompt, { thinkingLevel: 'medium', signal: customAbortCtrl.signal });
    } catch (e) {
      if (!(e?.aborted || customAbortCtrl?.signal?.aborted)) {
        genErr = e;
      }
    } finally {
      const wasAborted = customAbortCtrl?.signal?.aborted;
      customAbortCtrl = null;
      if (btn) { btn.disabled = false; btn.textContent = '生成 3 關劇本'; }
      if (cBtn) cBtn.classList.add('hidden');
      if (wasAborted) {
        C().showToast('已取消生成');
        return;
      }
    }

    if (genErr) {
      if (errEl) errEl.innerHTML = C().renderApiErrorBanner(genErr, { onRetry: 'DTSpeaking.generateCustomScenario()' });
      return;
    }

    if (!mission || !mission.s1) {
      if (errEl) errEl.innerHTML = C().renderApiErrorBanner(new Error('劇本格式異常，請重試'), { onRetry: 'DTSpeaking.generateCustomScenario()' });
      return;
    }

    s.customMission = mission;
    s.stageDone = { 1: false, 2: false, 3: false };
    C().pushRecentHistory('speaking', mission);
    C().saveState();
    s2Selected = [];
    resetStage3();
    activeQuestOpen = true;
    currentStage = 1;
    if (btn) { btn.disabled = false; btn.textContent = '生成專屬三關劇本'; }
    document.getElementById('modal-custom-scenario').classList.add('hidden');
    render();
    C().showToast(`已載入專屬情境：「${mission.title}」`);
  }

  function pickHomeGrammarCheck(tag, picked, ans) {
    const correct = picked === ans;
    homeGrammarPick = { tag, picked, correct };
    C().recordGrammarAttempt?.(tag, correct);
    render();
  }

  function previewFocusWord(word) {
    activeFocusWord = (activeFocusWord === word ? null : word);
    focusWordRevealed = false;
    V().speak(word, { useGeminiTTS: false, rate: 0.94 });
    render();
  }

  function revealFocusWord() {
    focusWordRevealed = true;
    render();
  }

  function resetS1Pass() {
    s1PassCount = 0;
    render();
  }

  function micStage2OralFirst() {
    const m = getActiveMission();
    V().startMic({
      onStart: () => C().showToast('先看中文提示直接用英文說一遍...'),
      onResult: (t) => {
        C().showToast(`已辨識："${t}" — 現在拼積木核對語序！`);
      }
    });
  }

  const RAPID_PROMPTS = [
    'What is one decision you made this week that saved you time?',
    'Would you rather work remotely or in an office? Give one reason.',
    'Tell me about a skill you are currently trying to improve.',
    'What makes a meeting productive in your opinion?',
    'How do you usually handle tight deadlines?',
    'Describe your favorite place to unwind after work.',
    'Why is lifelong learning important in your field?',
    'What is one small habit that keeps you focused?',
    'If you could change one thing about daily commuting, what would it be?',
    'What advice would you give someone starting in your role?'
  ];

  function renderDrillPanel() {
    if (drillModalMode === 'rapid') {
      const done = rapidIdx >= RAPID_PROMPTS.length;
      const avgMs = rapidAnswers.length ? Math.round(rapidAnswers.reduce((a, b) => a + b.ms, 0) / rapidAnswers.length) : 0;
      return `
        <div class="v5-card p-5 space-y-4 border border-white/[0.1]">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="text-xs font-bold" style="color:var(--accent-hover);">⚡ 10 題批次快問快答（Rapid-Fire Fluency）</div>
              <div class="text-[11px]" style="color:var(--muted);">零翻譯、不檢討文法，目標是每題 3 秒內開口接住</div>
            </div>
            <button onclick="DTSpeaking.closeDrill()" class="btn-press px-2.5 py-1 rounded-lg text-xs bg-white/[0.06]" style="color:var(--muted);">關閉</button>
          </div>
          ${done ? `
            <div class="p-4 rounded-xl space-y-2" style="background:var(--elevated);">
              <div class="text-sm font-bold" style="color:var(--success);">完成 10 題快問快答！平均起口反應：${avgMs} ms</div>
              <button onclick="DTSpeaking.openDrill('rapid')" class="btn-press h-9 px-4 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">再刷一輪</button>
            </div>
          ` : `
            <div class="p-4 rounded-xl space-y-3" style="background:var(--elevated);">
              <div class="flex items-center justify-between text-xs">
                <span class="font-mono font-bold" style="color:var(--accent);">Q ${rapidIdx + 1} / ${RAPID_PROMPTS.length}</span>
                <button onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(RAPID_PROMPTS[rapidIdx])}', 1.0)" class="btn-press px-2 py-0.5 rounded bg-white/[0.06] text-[11px]" style="color:var(--fg-soft);">🔊 朗讀題目</button>
              </div>
              <div class="font-en text-base font-bold leading-snug" style="color:var(--fg);">${C().escapeHtml(RAPID_PROMPTS[rapidIdx])}</div>
              <div class="flex flex-wrap gap-2">
                <button onclick="DTSpeaking.micRapidAnswer()" class="btn-press flex-1 h-10 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">🎤 立刻開口作答（計時）</button>
                <button onclick="DTSpeaking.nextRapidQuestion(0)" class="btn-press h-10 px-3.5 rounded-xl text-xs font-medium bg-white/[0.06]" style="color:var(--fg-soft);">下一題 →</button>
              </div>
            </div>
          `}
        </div>
      `;
    }
    if (drillModalMode === '432') {
      const roundLabel = fluencyRound === 1 ? '第 1 輪 · 4 分鐘（建立想法）' : (fluencyRound === 2 ? '第 2 輪 · 3 分鐘（加速不卡詞）' : '第 3 輪 · 2 分鐘（極限自動化）');
      return `
        <div class="v5-card p-5 space-y-4 border border-white/[0.1]">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="text-xs font-bold" style="color:var(--success);">⏱ 4 / 3 / 2 口說流暢度訓練</div>
              <div class="text-[11px]" style="color:var(--muted);">同一主題連講三次、時間遞減，強迫大腦從「想字」切換到「自動提取」</div>
            </div>
            <button onclick="DTSpeaking.closeDrill()" class="btn-press px-2.5 py-1 rounded-lg text-xs bg-white/[0.06]" style="color:var(--muted);">關閉</button>
          </div>
          <div class="p-4 rounded-xl space-y-3" style="background:var(--elevated);">
            <div class="text-xs font-semibold" style="color:var(--accent-hover);">${roundLabel}</div>
            <div class="font-en text-sm font-medium" style="color:var(--fg);">${C().escapeHtml(fluencyTopic)}</div>
            <div class="flex items-center justify-between gap-3 pt-1">
              <div class="text-2xl font-mono font-bold tabular-nums" style="color:var(--fg);">${formatTimer(fluencySecLeft)}</div>
              <div class="flex items-center gap-2">
                <button onclick="DTSpeaking.toggleFluencyTimer()" class="btn-press h-9 px-4 rounded-xl text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">${fluencyRunning ? '暫停' : '開始計時'}</button>
                <button onclick="DTSpeaking.nextFluencyRound()" class="btn-press h-9 px-3 rounded-xl text-xs font-medium bg-white/[0.06]" style="color:var(--fg-soft);">進入下一輪 →</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }
    return '';
  }

  function openDrill(mode) {
    drillModalMode = mode;
    if (mode === 'rapid') {
      rapidIdx = 0;
      rapidAnswers = [];
      rapidStartTs = performance.now();
      speakStage3Line(RAPID_PROMPTS[0], 1.0);
    } else if (mode === '432') {
      fluencyRound = 1;
      fluencySecLeft = 240;
      fluencyRunning = false;
      if (fluencyTimerInt) { clearInterval(fluencyTimerInt); fluencyTimerInt = null; }
    }
    render();
  }

  function closeDrill() {
    drillModalMode = null;
    fluencyRunning = false;
    if (fluencyTimerInt) { clearInterval(fluencyTimerInt); fluencyTimerInt = null; }
    V().stopAll();
    render();
  }

  function micRapidAnswer() {
    const startTs = performance.now();
    V().startMic({
      onStart: () => C().showToast('直接講 1-2 句即可...'),
      onSpeechStart: () => {
        const ms = Math.round(performance.now() - startTs);
        C().recordLatency?.(ms);
        rapidAnswers.push({ q: RAPID_PROMPTS[rapidIdx], ms });
      },
      onResult: () => {
        C().incrementSpoken(1);
        nextRapidQuestion();
      }
    });
  }

  function nextRapidQuestion() {
    rapidIdx += 1;
    if (rapidIdx < RAPID_PROMPTS.length) {
      speakStage3Line(RAPID_PROMPTS[rapidIdx], 1.0);
    }
    render();
  }

  function toggleFluencyTimer() {
    if (fluencyRunning) {
      fluencyRunning = false;
      if (fluencyTimerInt) { clearInterval(fluencyTimerInt); fluencyTimerInt = null; }
      render();
      return;
    }
    fluencyRunning = true;
    fluencyTimerInt = setInterval(() => {
      if (fluencySecLeft > 0) {
        fluencySecLeft -= 1;
      } else {
        clearInterval(fluencyTimerInt);
        fluencyTimerInt = null;
        fluencyRunning = false;
        C().incrementSpoken(1);
        C().showToast('本輪時間到！點「進入下一輪」縮短時間再講一次');
      }
      if (drillModalMode === '432') render();
    }, 1000);
    render();
  }

  function nextFluencyRound() {
    if (fluencyTimerInt) { clearInterval(fluencyTimerInt); fluencyTimerInt = null; }
    fluencyRunning = false;
    fluencyRound = fluencyRound >= 3 ? 1 : fluencyRound + 1;
    fluencySecLeft = fluencyRound === 1 ? 240 : (fluencyRound === 2 ? 180 : 120);
    render();
  }

  function previewChunk(ch, accent) {
    V().speak(ch, { accent: accent || 'en-US', rate: 0.94 });
    activeChunkPreview = (activeChunkPreview === ch ? null : ch);
    render();
  }

  function closeChunkPreview() {
    activeChunkPreview = null;
    render();
  }

  function clearCustomMission() {
    const s = C().getState();
    s.customMission = null;
    activeChunkPreview = null;
    C().saveState();
    s2Selected = [];
    resetStage3();
    render();
  }

  function switchDayMode(mode) {
    const s = C().getState();
    s.dayMode = mode;
    s.customMission = null;
    activeChunkPreview = null;
    C().saveState();
    s2Selected = [];
    resetStage3();
    render();
  }

  function finishTodayAndAdvance() {
    window.DTApp.completeDayAndAdvance();
    activeQuestOpen = false;
    activeChunkPreview = null;
    s2Selected = [];
    resetStage3();
    render();
  }

  /* ---- Collapsible Extra Tools Helpers ---- */
  function addExamDrill(n) { const s = C().getState(); s.examDrillCount += n; C().touchStreakToday(); C().saveState(); render(); }
  function toggleMock() { const s = C().getState(); s.weekendMockDone = !s.weekendMockDone; C().touchStreakToday(); C().saveState(); render(); }
  function setSprintPlan(p) { const s = C().getState(); s.sprintPlan = p; C().saveState(); render(); }
  function toggleSprintCheck(id) { const s = C().getState(); s.sprintChecked[id] = !s.sprintChecked[id]; C().saveState(); render(); }
  function formatTimer(sec) { return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; }
  function loadTimer(mins, lbl) {
    clearInterval(timerInt); timerInt = null; timerDef = mins * 60; timerSec = timerDef;
    const l = document.getElementById('sp-timer-lbl'), d = document.getElementById('sp-timer-disp'), b = document.getElementById('sp-timer-btn');
    if (l) l.textContent = lbl; if (d) d.textContent = formatTimer(timerSec); if (b) b.textContent = '開始';
  }
  function toggleTimer() {
    const b = document.getElementById('sp-timer-btn');
    if (timerInt) { clearInterval(timerInt); timerInt = null; if (b) b.textContent = '繼續'; }
    else {
      if (b) b.textContent = '暫停';
      timerInt = setInterval(() => {
        if (timerSec > 0) { timerSec--; const d = document.getElementById('sp-timer-disp'); if (d) d.textContent = formatTimer(timerSec); }
        else { clearInterval(timerInt); timerInt = null; if (b) b.textContent = '開始'; C().showToast('本段專注時間結束！'); }
      }, 1000);
    }
  }
  function resetTimer() {
    clearInterval(timerInt); timerInt = null; timerSec = timerDef;
    const d = document.getElementById('sp-timer-disp'), b = document.getElementById('sp-timer-btn');
    if (d) d.textContent = formatTimer(timerSec); if (b) b.textContent = '開始';
  }

  function saveTeacherPick() {
    const m = getActiveMission();
    if (!m?.s1?.fullEn) return;
    C().addSentenceFix({
      subtype: 'teacher',
      natural: m.s1.fullEn,
      formal: m.s3?.fallbackFormal || '',
      tip: `${m.s1.zh || ''}（今日必背萬用骨架）`,
      track: m.track || 'IELTS',
      level: m.level || 'B2',
      register: '老師畫重點',
      voiceMeta: {
        voiceName: (m.speaker?.accent || '').toLowerCase().startsWith('en-gb') ? 'Kore' : 'Puck',
        accent: m.speaker?.accent || 'en-US',
        stylePrompt: 'friendly 30-year-old native speaker having a natural casual conversation, warm and relaxed'
      }
    });
    C().showToast('👩‍🏫 已收藏這句老師畫重點到 SRS 複習池！');
    render();
  }

  function loadRecent(id) {
    const rec = C().getRecentHistory('speaking').find(x => x.id === id);
    if (!rec || !rec.data) return;
    const s = C().getState();
    s.customMission = JSON.parse(JSON.stringify(rec.data));
    s.stageDone = { 1: false, 2: false, 3: false };
    activeChunkPreview = null;
    C().saveState();
    s2Selected = [];
    resetStage3();
    activeQuestOpen = true;
    currentStage = 1;
    render();
    C().showToast(`已載入情境：「${rec.title}」`);
  }

  function togglePinRecent(id) {
    C().togglePinRecentHistory('speaking', id);
    render();
  }

  function deleteRecent(id) {
    if (C().deleteRecentHistory('speaking', id)) {
      render();
      C().showToast('🗑️ 已刪除該筆口說紀錄');
    }
  }

  return {
    render,
    previewChunk,
    previewFocusWord,
    revealFocusWord,
    resetS1Pass,
    micStage2OralFirst,
    openDrill,
    closeDrill,
    micRapidAnswer,
    nextRapidQuestion,
    toggleFluencyTimer,
    nextFluencyRound,
    pickHomeGrammarCheck,
    closeChunkPreview,
    saveTeacherPick,
    loadRecent,
    togglePinRecent,
    deleteRecent,
    openQuest,
    closeQuest,
    goStage,
    speakStage3Line,
    micShadowStage1,
    completeStage1,
    s2Add,
    s2Remove,
    completeStage2,
    toggleMsgZh,
    requestStarterChunks,
    insertStarter,
    micStage3Input,
    sendStage3,
    savePendingFixToSRS,
    runRespeakMic,
    checkRespeakTyped,
    overrideRespeak,
    skipRespeak,
    saveSelectedSettlementFixes,
    restartStage3,
    playStage3FullReplay,
    openCustomModal,
    fillCustomPreset,
    generateCustomScenario,
    cancelCustomScenario,
    clearCustomMission,
    switchDayMode,
    prepareAllToday,
    cancelPrepareAllToday,
    finishTodayAndAdvance,
    addExamDrill,
    toggleMock,
    setSprintPlan,
    toggleSprintCheck,
    loadTimer,
    toggleTimer,
    resetTimer
  };
})();
