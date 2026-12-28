/* ============================================================================
   DTListening Sub-module: examLong — Weekend Long-Passage Listening Mode
   ============================================================================ */
window.__DTListeningModules = window.__DTListeningModules || {};
window.__DTListeningModules.examLong = (ctx) => {
  const C = () => window.DTCore;
  const V = () => window.DTVoice;

  // Owned ExamLong UI state
  let examLongRecId = null;
  let examLongSetIdx = 0;
  let examLongSegIdx = 0;
  let examLongPlaying = false;
  let examLongPaused = false;
  let examLongSubmitted = false;
  let examLongTranscriptOpen = false;
  let examLongMobileTab = 'questions'; // 'questions' | 'transcript'
  let examLongTranscriptSetIdx = 0;
  let examLongSentenceNote = null;
  let examLongOpenGists = new Set();
  let examLongPlaySeq = 0;
  let examLongFlagged = new Set();
  let examLongAttributions = {};
  let examLongRuleSummary = '';
  let examLongDrillSessionId = null;

  function initForPack(recId) {
    examLongRecId = recId || null;
    examLongSetIdx = 0;
    examLongSegIdx = 0;
    examLongPlaying = false;
    examLongPaused = false;
    examLongSubmitted = false;
    examLongTranscriptOpen = false;
    examLongMobileTab = 'questions';
    examLongTranscriptSetIdx = 0;
    examLongSentenceNote = null;
    examLongOpenGists = new Set();
    examLongPlaySeq += 1;
    examLongFlagged = new Set();
    examLongAttributions = {};
    examLongRuleSummary = '';
    examLongDrillSessionId = null;
  }

  function stopPlayback() {
    examLongPlaySeq += 1;
    examLongPlaying = false;
    examLongPaused = false;
  }

  function setExamLongRecId(id) { examLongRecId = id || null; }

  function getExamLongState() {
    return {
      examLongRecId, examLongSetIdx, examLongSegIdx, examLongPlaying, examLongPaused,
      examLongSubmitted, examLongTranscriptOpen, examLongMobileTab,
      examLongTranscriptSetIdx, examLongSentenceNote, examLongOpenGists,
      examLongFlagged, examLongAttributions, examLongRuleSummary, examLongDrillSessionId
    };
  }

  function assignExamLongVoices(data) {
    if (!data || !Array.isArray(data.sets)) return;
    const track = data.examType === 'toeic_sets' ? 'TOEIC' : 'IELTS';
    const userStrat = 'ai_random';
    const baseAccent = data.accent === 'GB' ? 'en-GB' : 'en-US';
    data.sets.forEach(set => {
      if (!Array.isArray(set.speakers) || !set.speakers.length) {
        set.speakers = [{ id: 'A', name: 'Speaker A', accent: baseAccent }];
      }
      const usedNationalities = new Set();
      const usedRoles = new Set();
      const usedVoices = new Set();
      set.speakers.forEach((spk, idx) => {
        if (spk.voiceName && spk.casting) {
          if (spk.casting.nationalityId) usedNationalities.add(spk.casting.nationalityId);
          if (spk.casting.role) usedRoles.add(spk.casting.role);
          usedVoices.add(spk.voiceName);
          return;
        }
        const mixedAccents = ['en-US', 'en-GB', 'en-AU'];
        const prefAccent = data.accent === 'mixed'
          ? (spk.accent || mixedAccents[idx % mixedAccents.length])
          : baseAccent;
        const strat = data.accent === 'mixed' ? (userStrat === 'locked_single' ? 'exam_pool' : userStrat) : 'exam_pool';
        const cast = V().rollSequentialPersona({
          strategy: strat,
          track,
          preferredAccent: prefAccent,
          speakerName: spk.name || spk.id,
          speakerIndex: idx,
          age: spk.age,
          personaHint: spk.role || set.scene_note || '',
          usedNationalities,
          usedRoles,
          usedVoices
        });
        spk.casting = cast;
        spk.voiceName = cast.voiceName;
        spk.accent = data.accent === 'mixed' ? cast.accent : baseAccent;
        spk.gender = cast.gender;
        spk.stylePrompt = cast.styleBase;
      });
    });
  }

  function buildExamLongSetBlocks(set, baseRate) {
    if (!set) return [];
    const spkList = Array.isArray(set.speakers) ? set.speakers : [];
    const segs = Array.isArray(set.segments) ? set.segments : [];
    if (!segs.length) return [];
    const pace = ctx.getPaceSpec();
    const rate = Number(baseRate) || pace.rate || 0.92;

    const findSpeakerObj = (segSpk) => {
      const idx = Math.max(0, spkList.findIndex(sp => sp.id === segSpk || sp.name === segSpk));
      const spk = spkList[idx] || spkList[0] || {};
      const cast = spk.casting || {};
      return {
        alias: spk.id || spk.name || String(segSpk || (idx === 0 ? 'A' : 'B')),
        voiceName: spk.voiceName || cast.voiceName || (idx % 2 === 0 ? 'Kore' : 'Puck'),
        accent: spk.accent || cast.accent || 'en-US',
        style: spk.stylePrompt || cast.styleBase || pace.styleHint
      };
    };

    const blocks = [];
    let curSegs = [];
    let curStart = 0;
    let curKeys = [];

    const flush = (endIdx) => {
      if (!curSegs.length) return;
      const spec = (curKeys.length === 2 && curSegs.length >= 2)
        ? {
            module: 'listening',
            speakers: curKeys.map(k => findSpeakerObj(k)),
            turns: curSegs.map(s => ({ speaker: s.speaker, text: s.text })),
            playbackRate: rate
          }
        : null;
      blocks.push({
        segStartIdx: curStart,
        segEndIdx: endIdx,
        segments: curSegs,
        speakerKeys: curKeys,
        spec
      });
    };

    segs.forEach((seg, idx) => {
      const spkKey = String(seg.speaker || 'A');
      if (!curKeys.includes(spkKey) && curKeys.length >= 2) {
        flush(idx - 1);
        curSegs = [seg];
        curStart = idx;
        curKeys = [spkKey];
      } else {
        curSegs.push(seg);
        if (!curKeys.includes(spkKey)) curKeys.push(spkKey);
      }
    });
    flush(segs.length - 1);
    return blocks;
  }

  function buildExamLongSetSpec(set, baseRate) {
    const blocks = buildExamLongSetBlocks(set, baseRate);
    return blocks.length === 1 ? blocks[0].spec : null;
  }

  function getExamLongSpeakOpts(set, seg, baseRate, allowGemini = ctx.getUseGeminiAudio()) {
    const spkList = Array.isArray(set?.speakers) ? set.speakers : [];
    const spkIdx = Math.max(0, spkList.findIndex(sp => sp.id === seg?.speaker || sp.name === seg?.speaker));
    const spk = spkList[spkIdx] || spkList[0] || {};
    const cast = spk.casting || {};
    const useGem = Boolean(allowGemini && V().isGeminiTTSEnabled?.('listening'));
    return {
      module: 'listening',
      useGeminiTTS: useGem,
      voiceName: spk.voiceName || cast.voiceName || (spkIdx % 2 === 0 ? 'Kore' : 'Puck'),
      accent: spk.accent || cast.accent || (ctx.getPack()?.accent === 'GB' ? 'en-GB' : 'en-US'),
      gender: spk.gender || cast.gender || (V().inferGenderFromName ? V().inferGenderFromName(spk.name, spkIdx) : null),
      speakerIndex: spkIdx,
      stylePrompt: spk.stylePrompt || cast.styleBase || '',
      rate: baseRate,
      playbackRate: baseRate
    };
  }

  /* ---- Exam Long Listening Mode (Read-Only from Imported Packs) ---- */
  function startExamLongPlay(fromSet = examLongSetIdx, fromSeg = examLongSegIdx, forceGemini) {
    if (!ctx.getPack()?._examLong) return;
    if (typeof forceGemini === 'boolean') ctx.setUseGeminiAudio(forceGemini);
    V().unlockAudio?.();
    const sets = ctx.getPack().sets || [];
    if (!sets.length) return;
    examLongPlaySeq++;
    const seq = examLongPlaySeq;
    examLongPlaying = true;
    examLongPaused = false;
    examLongSetIdx = fromSet;
    examLongSegIdx = fromSeg;
    ctx.render();

    const baseRate = Number(ctx.getPack().baseRate) || 0.92;
    const useGemini = Boolean(ctx.getUseGeminiAudio() && V().isGeminiTTSEnabled?.('listening'));

    const prefetchBlock = (sIdx, bIdx) => {
      if (!useGemini) return;
      const setObj = sets[sIdx];
      if (!setObj) return;
      const blocks = buildExamLongSetBlocks(setObj, baseRate);
      let targetSet = setObj;
      let targetBlock = blocks[bIdx];
      if (!targetBlock && sIdx + 1 < sets.length) {
        targetSet = sets[sIdx + 1];
        targetBlock = buildExamLongSetBlocks(targetSet, baseRate)[0];
      }
      if (!targetBlock) return;
      if (targetBlock.spec && V().upgradeMultiSpeakerAudio) {
        V().upgradeMultiSpeakerAudio(targetBlock.spec);
      } else if (targetBlock.segments?.length && V().synthesizeGeminiTTS) {
        const combined = targetBlock.segments.map(s => s.text).join(' ');
        V().synthesizeGeminiTTS(combined, getExamLongSpeakOpts(targetSet, targetBlock.segments[0], baseRate, true));
      }
    };

    const playSetSystem = (sIdx, gIdx) => {
      if (seq !== examLongPlaySeq || !ctx.getPack()?._examLong) return;
      if (sIdx >= sets.length) {
        examLongPlaying = false;
        examLongPaused = false;
        C().showToast('🎧 全部連播完成！請確認答案後交卷');
        ctx.render();
        return;
      }
      const curSet = sets[sIdx];
      const segs = curSet.segments || [];
      if (gIdx >= segs.length) {
        const nextSet = sIdx + 1;
        if (nextSet < sets.length) {
          examLongSetIdx = nextSet;
          examLongSegIdx = 0;
          C().showToast(`第 ${nextSet + 1} 組開始`);
          ctx.render();
          setTimeout(() => playSet(nextSet, 0), 1800);
        } else {
          playSet(nextSet, 0);
        }
        return;
      }
      examLongSetIdx = sIdx;
      examLongSegIdx = gIdx;
      ctx.render();
      const seg = segs[gIdx];
      const curOpts = getExamLongSpeakOpts(curSet, seg, baseRate, false);
      V().speak(seg.text, {
        ...curOpts,
        onEnd: () => {
          if (seq !== examLongPlaySeq) return;
          setTimeout(() => playSetSystem(sIdx, gIdx + 1), 350);
        }
      });
    };

    const playBlock = (sIdx, bIdx) => {
      if (seq !== examLongPlaySeq || !ctx.getPack()?._examLong) return;
      if (sIdx >= sets.length) {
        examLongPlaying = false;
        examLongPaused = false;
        C().showToast('🎧 全部連播完成！請確認答案後交卷');
        ctx.render();
        return;
      }
      const curSet = sets[sIdx];
      const blocks = buildExamLongSetBlocks(curSet, baseRate);
      if (bIdx >= blocks.length) {
        const nextSet = sIdx + 1;
        if (nextSet < sets.length) {
          examLongSetIdx = nextSet;
          examLongSegIdx = 0;
          C().showToast(`第 ${nextSet + 1} 組開始`);
          ctx.render();
          setTimeout(() => playSet(nextSet, 0), 1800);
        } else {
          playBlock(nextSet, 0);
        }
        return;
      }

      const blk = blocks[bIdx];
      examLongSetIdx = sIdx;
      examLongSegIdx = blk.segStartIdx;
      ctx.render();

      const advanceBlock = () => {
        if (seq !== examLongPlaySeq) return;
        if (bIdx + 1 < blocks.length) {
          setTimeout(() => playBlock(sIdx, bIdx + 1), 300);
        } else {
          playBlock(sIdx, bIdx + 1);
        }
      };

      if (blk.spec && V().playMultiSpeakerDialogue) {
        const fallbackItems = blk.segments.map(seg => ({
          ...getExamLongSpeakOpts(curSet, seg, baseRate, false),
          text: seg.text,
          pauseAfterMs: 350
        }));
        V().playMultiSpeakerDialogue(blk.spec, {
          pauseMs: 350,
          fallbackItems,
          onPreparing: () => {
            const el = document.getElementById('exam-long-status');
            if (el) el.textContent = `✨ 第 ${sIdx + 1} 組 AI 真人配音準備中...`;
          },
          onReady: () => {
            if (seq !== examLongPlaySeq) return;
            ctx.getIsGeminiCached() = true;
            const el = document.getElementById('exam-long-status');
            if (el) el.textContent = `播放中：✨ ${curSet.contextLabel || `Set ${sIdx + 1}`}`;
            prefetchBlock(sIdx, bIdx + 1);
          },
          onComplete: advanceBlock
        });
        return;
      }

      const combinedText = blk.segments.map(s => s.text).join(' ');
      const monoOpts = getExamLongSpeakOpts(curSet, blk.segments[0], baseRate, true);
      prefetchBlock(sIdx, bIdx + 1);
      V().speak(combinedText, {
        ...monoOpts,
        onEnd: advanceBlock
      });
    };

    const playSet = (sIdx, gIdx = 0) => {
      if (seq !== examLongPlaySeq || !ctx.getPack()?._examLong) return;
      if (sIdx >= sets.length) {
        examLongPlaying = false;
        examLongPaused = false;
        C().showToast('🎧 全部連播完成！請確認答案後交卷');
        ctx.render();
        return;
      }
      const curSet = sets[sIdx];
      const segs = curSet.segments || [];
      if (!segs.length) {
        playSet(sIdx + 1, 0);
        return;
      }
      if (useGemini) {
        const blocks = buildExamLongSetBlocks(curSet, baseRate);
        const startBlkIdx = Math.max(0, blocks.findIndex(b => gIdx >= b.segStartIdx && gIdx <= b.segEndIdx));
        playBlock(sIdx, startBlkIdx);
        return;
      }
      playSetSystem(sIdx, gIdx);
    };

    playSet(fromSet, fromSeg);
  }

  function togglePauseExamLong() {
    if (examLongPlaying) {
      examLongPlaySeq++;
      V().stopAll();
      examLongPlaying = false;
      examLongPaused = true;
      ctx.render();
    } else {
      startExamLongPlay(examLongSetIdx, examLongSegIdx);
    }
  }

  function toggleExamLongFlag(qId) {
    if (examLongSubmitted) return;
    const key = String(qId);
    if (examLongFlagged.has(key)) examLongFlagged.delete(key);
    else examLongFlagged.add(key);
    ctx.render();
  }

  function buildListeningDrillPayload() {
    const sets = ctx.getPack()?.sets || [];
    const allQs = sets.flatMap(st => st.questions || []);
    const cardId = allQs.find(q => q?.strategy_card_id)?.strategy_card_id
      || ctx.getPack()?.strategy_card_id
      || window.DTStrategy?.pickWeeklyCard?.()?.id
      || (ctx.getPack()?.examType === 'toeic_sets' ? 'T-P34-01' : 'I-L-01');
    const items = allQs.map(q => {
      const correct = q.type === 'blank' ? ctx.gradeLongBlankAnswer(ctx.getUserAnswers()[q.id], q) : ctx.getUserAnswers()[q.id] === q.answerIndex;
      return {
        q_id: String(q.id || ''),
        correct,
        sec: Number(q.time_budget_sec || 40),
        flagged: examLongFlagged.has(String(q.id)),
        overBudget: false,
        trap_type: q.trap_type || null,
        attribution: examLongAttributions[q.id] || null,
        question: q.prompt || '',
        userAnswer: q.type === 'blank' ? String(ctx.getUserAnswers()[q.id] || '') : (ctx.getUserAnswers()[q.id] !== undefined ? (q.options?.[ctx.getUserAnswers()[q.id]] || '') : '(未作答)'),
        correctAnswer: q.type === 'blank' ? String(q.answerText || '') : (q.options?.[q.answerIndex] || '')
      };
    });
    return {
      id: examLongDrillSessionId || (examLongDrillSessionId = `DRL-L-${Date.now().toString(36)}`),
      cardId,
      qType: allQs.find(q => q?.type)?.type || ctx.getPack()?.examType || 'listening_long',
      source: 'weekend_drill',
      totalQ: allQs.length,
      correctQ: items.filter(i => i.correct).length,
      budgetSec: 40,
      items
    };
  }

  function setExamLongAttribution(qId, attr) {
    examLongAttributions[qId] = attr;
    const allQs = (ctx.getPack()?.sets || []).flatMap(st => st.questions || []);
    const q = allQs.find(item => String(item.id) === String(qId));
    if (attr === 'vocab' && q && window.DTChunkSRS?.addCard) {
      const phrase = q.paraphrase_pair?.option_phrase || q.answerText || q.options?.[q.answerIndex] || '';
      if (phrase) {
        window.DTChunkSRS.addCard({
          prompt_zh: q.explanationZh || '長篇聽力錯題關鍵詞',
          answer_en: String(phrase).slice(0, 80),
          source: 'strategy_drill'
        });
        C().showToast?.('✅ 已將關鍵詞加入語塊卡候選清單');
      }
    }
    if (window.DTStrategy?.recordDrillSession) {
      const res = window.DTStrategy.recordDrillSession(buildListeningDrillPayload());
      examLongRuleSummary = res?.summary || examLongRuleSummary;
    }
    ctx.render();
  }

  function setExamLongAns(qId, val) {
    if (examLongSubmitted) return;
    ctx.getUserAnswers()[qId] = val;
    if (typeof val === 'number') ctx.render();
  }

  function submitExamLongQuiz() {
    examLongPlaySeq++;
    V().stopAll();
    examLongPlaying = false;
    examLongPaused = false;
    examLongSubmitted = true;
    if (window.DTStrategy?.recordDrillSession) {
      const res = window.DTStrategy.recordDrillSession(buildListeningDrillPayload());
      examLongRuleSummary = res?.summary || '';
    }
    C().touchStreakToday();
    ctx.render();
  }

  function playExamLongSegment(sIdx, gIdx) {
    if (!ctx.getPack()?._examLong) return;
    const set = (ctx.getPack().sets || [])[sIdx];
    const seg = set?.segments?.[gIdx];
    if (!seg) return;
    examLongPlaySeq++;
    V().stopAll();
    examLongPlaying = false;
    const baseRate = Number(ctx.getPack().baseRate) || 0.92;
    const useGem = Boolean(ctx.getUseGeminiAudio() && V().isGeminiTTSEnabled?.('listening'));
    if (useGem) {
      const blocks = buildExamLongSetBlocks(set, baseRate);
      const hitBlk = blocks.find(b => gIdx >= b.segStartIdx && gIdx <= b.segEndIdx);
      if (hitBlk?.spec && V().playMultiSpeakerSegment) {
        const localTurnIdx = gIdx - hitBlk.segStartIdx;
        V().playMultiSpeakerSegment(hitBlk.spec, localTurnIdx, {
          playbackRate: baseRate,
          onFallback: () => V().speak(seg.text, getExamLongSpeakOpts(set, seg, baseRate, false))
        });
        return;
      }
      if (hitBlk?.segments?.length && V().playCachedSegment) {
        const localTurnIdx = gIdx - hitBlk.segStartIdx;
        const combinedText = hitBlk.segments.map(s => s.text).join(' ');
        const monoOpts = getExamLongSpeakOpts(set, hitBlk.segments[0], baseRate, true);
        V().playCachedSegment(combinedText, hitBlk.segments, localTurnIdx, {
          ...monoOpts,
          playbackRate: baseRate,
          onFallback: () => V().speak(seg.text, getExamLongSpeakOpts(set, seg, baseRate, true))
        });
        return;
      }
      V().speak(seg.text, getExamLongSpeakOpts(set, seg, baseRate, true));
      return;
    }
    V().speak(seg.text, getExamLongSpeakOpts(set, seg, baseRate, false));
  }

  function toggleExamLongGist(sIdx) {
    if (examLongOpenGists.has(sIdx)) examLongOpenGists.delete(sIdx);
    else examLongOpenGists.add(sIdx);
    ctx.render();
  }

  function scrollToExamLongNote() {
    setTimeout(() => {
      const el = document.getElementById('exam-long-note-box');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 40);
  }

  function setExamLongMobileTab(tab) {
    examLongMobileTab = tab === 'transcript' ? 'transcript' : 'questions';
    ctx.render();
  }

  function setExamLongTranscriptSet(idx) {
    examLongTranscriptSetIdx = Math.max(0, Number(idx) || 0);
    ctx.render();
  }

  function toggleExamLongTranscript() {
    examLongTranscriptOpen = !examLongTranscriptOpen;
    ctx.render();
  }

  function saveExamLongLineToVocab(sIdx, gIdx) {
    const seg = ctx.getPack()?.sets?.[sIdx]?.segments?.[gIdx];
    if (!seg) return;
    const res = C().addSentenceFix({
      subtype: 'listening',
      natural: seg.text,
      tip: `長篇聽力精選句（${ctx.getPack().title || ''}）`,
      track: 'TOEIC',
      level: ctx.getPack().level || 'A2+',
      register: '口說'
    });
    if (res?.record) {
      res.record.sources = ['listening'];
      res.record.context_sentence = seg.text;
      C().saveState();
    }
    C().showToast('✓ 已收藏此句至詞庫（來源：精聽）');
    ctx.render();
  }

  async function explainExamLongSentence(sentence, sIdx = null, gIdx = null) {
    const sent = String(sentence || '').trim();
    if (!sent || !ctx.getPack()) return;
    if (!ctx.getPack()._sentenceNotes) ctx.getPack()._sentenceNotes = {};
    const norm = (str) => C().normalizeKey ? C().normalizeKey(str) : String(str || '').toLowerCase().trim();
    const sentNorm = norm(sent);
    const key = sentNorm.slice(0, 80);

    // 1. Check pre-generated set-level and top-level notes first (0 API!)
    const segObj = (sIdx !== null && gIdx !== null) ? ctx.getPack().sets?.[sIdx]?.segments?.[gIdx] : null;
    const segId = segObj?.seg_id || null;
    const segZh = String(segObj?.zh || '').trim();
    if (sIdx !== null && gIdx !== null) {
      const matchedKs = (ctx.getPack().sets?.[sIdx]?.keySentences || []).find(ks => Number(ks.segIndex) === Number(gIdx));
      const bd = window.DTExamLongShared.formatBreakdownToNote(matchedKs, segZh);
      if (bd && (bd.zh || bd.key_vocab || bd.grammar_tip)) {
        examLongSentenceNote = { key, sentence: sent, loading: false, fromCache: true, data: bd };
        ctx.render();
        return;
      }
    }

    // 1b. Check top-level weekend ctx.getPack().keySentences, xray_highlights & connected_speech (0 API!)
    const topKeySentences = Array.isArray(ctx.getPack().keySentences) ? ctx.getPack().keySentences : [];
    const matchedTopKs = topKeySentences.filter(ks => {
      const ksNorm = norm(ks?.sentence || '');
      return ksNorm && (ksNorm === sentNorm || sentNorm.includes(ksNorm) || ksNorm.includes(sentNorm));
    });
    const topXrays = Array.isArray(ctx.getPack().xray_highlights) ? ctx.getPack().xray_highlights : [];
    const matchedXrays = topXrays.filter(xh => {
      if (segId && xh?.seg_id && String(xh.seg_id) === String(segId)) return true;
      const qNorm = norm(xh?.exact_quote || '');
      return qNorm && sentNorm.includes(qNorm);
    });
    const topSpeech = Array.isArray(ctx.getPack().connected_speech) ? ctx.getPack().connected_speech : [];
    const matchedSpeech = topSpeech.filter(cs => {
      const pNorm = norm(cs?.phrase || '');
      return pNorm && sentNorm.includes(pNorm);
    });
    if (matchedTopKs.length || matchedXrays.length || matchedSpeech.length) {
      const vocabParts = [];
      matchedXrays.forEach(xh => {
        if (xh.exact_quote) vocabParts.push(xh.exact_quote);
      });
      matchedSpeech.forEach(cs => {
        const hint = cs.sound_hint ? ` ${cs.sound_hint}` : '';
        if (cs.phrase) vocabParts.push(`連音 ${cs.phrase}${hint}`);
      });
      const tipParts = [];
      matchedTopKs.forEach(ks => {
        const line = [ks.grammar, ks.tip].filter(Boolean).join(' — ');
        if (line) tipParts.push(line);
      });
      matchedXrays.forEach(xh => {
        const note = String(xh.note_zh || xh.tip_zh || '').trim();
        if (note) tipParts.push(note);
      });
      matchedSpeech.forEach(cs => {
        const note = String(cs.tip_zh || '').trim();
        if (note) tipParts.push(note);
      });
      examLongSentenceNote = {
        key,
        sentence: sent,
        loading: false,
        fromCache: true,
        data: {
          zh: segZh || String(matchedTopKs[0]?.zh || '').trim(),
          key_vocab: vocabParts.join('；'),
          grammar_tip: tipParts.join(' / ')
        }
      };
      ctx.render();
      return;
    }

    // 2. Check IndexedDB cached _sentenceNotes (0 API!)
    if (ctx.getPack()._sentenceNotes[key]) {
      examLongSentenceNote = { key, sentence: sent, loading: false, fromCache: true, data: ctx.getPack()._sentenceNotes[key] };
      ctx.render();
      return;
    }
    if (!C().getApiKey()) {
      C().showToast('請先設定 Gemini API Key 才能使用單句深度拆解');
      return;
    }
    examLongSentenceNote = { key, sentence: sent, loading: true, data: null };
    ctx.render();
    try {
      const prompt = `Explain this spoken English line concisely for a Taiwanese learner (${ctx.getPack().level || 'A2+'}):
<spoken_line>
${sent}
</spoken_line>
Return ONLY pure JSON:
{"zh":"自然流暢繁中翻譯","key_vocab":"1-2個核心字詞或連音提示","grammar_tip":"1句點出語氣或考點重點（40字內）"}`;
      const res = await C().callGeminiJSON(prompt, {
        thinkingLevel: 'low',
        maxOutputTokens: 2048,
        coachProfile: 'min'
      });
      ctx.getPack()._sentenceNotes[key] = res;
      if (examLongRecId) {
        await C().saveIdbHistoryPatch?.('listening', examLongRecId, ctx.getPack());
      }
      examLongSentenceNote = { key, sentence: sent, loading: false, data: res };
    } catch (e) {
      examLongSentenceNote = null;
      C().showToast('單句解析失敗：' + (C().mapApiError?.(e)?.title || e.message));
    }
    ctx.render();
  }

  function finishExamLongListening() {
    C().markWeekendStep?.('longListening', true);
    C().showToast('✓ 已完成長篇聽力實戰');
    ctx.backToSetup();
  }

  function renderExamLong() {
    const sets = ctx.getPack().sets || [];
    const curSet = sets[Math.min(examLongSetIdx, Math.max(0, sets.length - 1))] || { segments: [], questions: [] };
    const tSetIdx = Math.min(examLongTranscriptSetIdx, Math.max(0, sets.length - 1));
    const curTSet = sets[tSetIdx] || { segments: [], questions: [] };
    const allQs = sets.flatMap((st, sIdx) => (st.questions || []).map(q => ({ ...q, _sIdx: sIdx })));
    const answeredCount = allQs.filter(q => q.type === 'blank' ? String(ctx.getUserAnswers()[q.id] || '').trim().length > 0 : ctx.getUserAnswers()[q.id] !== undefined).length;
    const isQCorrect = (q) => {
      if (q.type === 'blank') {
        return ctx.gradeLongBlankAnswer(ctx.getUserAnswers()[q.id], q);
      }
      return ctx.getUserAnswers()[q.id] === q.answerIndex;
    };
    const correctCount = allQs.filter(isQCorrect).length;

    const transcriptPanelHtml = !examLongSubmitted ? `
      <div class="v5-card p-5 sm:p-6 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="font-en text-lg font-bold leading-snug" style="color:var(--fg);">${C().escapeHtml(ctx.getPack().title || '長篇聽力實戰')}</div>
          ${C().renderFallbackBadge?.(ctx.getPack()) || ''}
        </div>
        <div class="p-4 rounded-2xl space-y-2 text-xs" style="background:var(--elevated);color:var(--fg-soft);">
          <div class="font-semibold" style="color:var(--accent-hover);">🎧 專注盲聽作答中（共 ${sets.length} 組音檔）</div>
          <p class="leading-relaxed" style="color:var(--muted);">點擊上方「開始播放」後會連續播放全部題組，建議邊聽邊在右側直接選答；交卷後此區將自動解鎖完整逐字稿、組別大意與單句深度拆解。</p>
        </div>
        ${sets.length > 1 ? `
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            ${sets.map((st, sIdx) => `
              <div class="p-2.5 rounded-xl text-xs border" style="background:${sIdx === examLongSetIdx && examLongPlaying ? 'var(--accent-soft)' : 'var(--elevated)'};border-color:${sIdx === examLongSetIdx && examLongPlaying ? 'var(--accent)' : 'var(--border)'};">
                <div class="font-semibold truncate" style="color:${sIdx === examLongSetIdx && examLongPlaying ? 'var(--accent-hover)' : 'var(--fg-soft)'};">${C().escapeHtml(st.contextLabel || `Set ${sIdx + 1}`)}</div>
                <div class="text-[11px] mt-0.5" style="color:var(--muted);">${(st.questions || []).length} 題 ${sIdx === examLongSetIdx && examLongPlaying ? '· ● 播放中' : ''}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    ` : `
      <div class="v5-card p-5 sm:p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="space-y-0.5 min-w-0">
            <div class="text-[11px] font-semibold" style="color:var(--muted);">${C().escapeHtml(curTSet.contextLabel || `Set ${tSetIdx + 1}`)}</div>
            <h2 class="font-en text-lg font-bold leading-snug" style="color:var(--fg);">${C().escapeHtml(ctx.getPack().title || '長篇聽力實戰')}</h2>
          </div>
          ${C().renderFallbackBadge?.(ctx.getPack()) || ''}
        </div>

        ${sets.length > 1 ? `
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            ${sets.map((st, sIdx) => `
              <button type="button" onclick="DTListening.setExamLongTranscriptSet(${sIdx})" class="btn-press h-8 px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
                style="${tSetIdx === sIdx ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--elevated);color:var(--muted);'}">
                🎧 ${C().escapeHtml(st.contextLabel || `Set ${sIdx + 1}`)}
              </button>
            `).join('')}
          </div>
        ` : ''}

        ${curTSet.setGistZh ? (() => {
          const gistOpen = examLongOpenGists.has(tSetIdx);
          return `
            <div class="space-y-1.5">
              <button type="button" onclick="DTListening.toggleExamLongGist(${tSetIdx})"
                class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                style="background:${gistOpen ? 'var(--accent-soft)' : 'var(--elevated)'};color:var(--accent-hover);">
                💡 ${gistOpen ? '收合本組大意' : '看本組大意'}
              </button>
              ${gistOpen ? `
                <div class="p-2.5 rounded-xl font-zh text-xs leading-relaxed" style="background:var(--elevated);color:var(--fg-soft);border-left:2px solid var(--accent);">
                  ${C().escapeHtml(curTSet.setGistZh)}
                </div>
              ` : ''}
            </div>
          `;
        })() : ''}

        <div class="space-y-2.5">
          ${(curTSet.segments || []).map((seg, gIdx) => `
            <div class="p-3 rounded-xl space-y-2 text-xs" style="background:var(--elevated);">
              <div class="font-en text-[14px] leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(seg.text)}</div>
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="DTListening.playExamLongSegment(${tSetIdx}, ${gIdx})" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-medium" style="background:var(--card);color:var(--accent-hover);">🔊 重聽</button>
                <button type="button" onclick="DTListening.saveExamLongLineToVocab(${tSetIdx}, ${gIdx})" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-medium" style="background:var(--card);color:var(--fg-soft);">+ 收藏</button>
                <button type="button" onclick="DTListening.explainExamLongSentence('${C().escapeAttr(seg.text)}', ${tSetIdx}, ${gIdx}); DTListening.scrollToExamLongNote?.()" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-medium" style="background:var(--card);color:var(--warning);">💡 深度拆解這句</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    const attrBtns = [
      ['trap', '中陷阱'],
      ['vocab', '單字不會'],
      ['misread', '聽錯'],
      ['time', '跟不上'],
      ['guess', '純猜']
    ];

    const questionsPanelHtml = `
      <div class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold" style="color:var(--accent-hover);">${C().escapeHtml(curTSet.contextLabel || `Set ${tSetIdx + 1}`)}</span>
          ${!examLongSubmitted && tSetIdx === examLongSetIdx && examLongPlaying ? `<span class="text-[11px] font-semibold" style="color:var(--success);">● 播放中</span>` : ''}
        </div>
        ${(curTSet.questions || []).map((q, qIdx) => {
          const ok = isQCorrect(q);
          const picked = ctx.getUserAnswers()[q.id];
          const isFlagged = examLongFlagged.has(String(q.id));
          const trapLabel = q.trap_type ? (window.DTStrategy?.getTrapLabel?.(q.trap_type) || q.trap_type) : '';
          const curAttr = examLongAttributions[q.id] || '';
          return `
            <div class="v5-elevated p-3.5 space-y-2.5 text-xs" style="${isFlagged && !examLongSubmitted ? 'border:1px solid rgba(245,158,11,0.6);' : ''}">
              <div class="flex items-start justify-between gap-2">
                <div class="font-en font-semibold text-[13px] leading-snug" style="color:var(--fg);">${qIdx + 1}. ${C().escapeHtml(q.prompt)}</div>
                <div class="shrink-0 flex items-center gap-1.5">
                  ${!examLongSubmitted ? `
                    <button type="button" onclick="DTListening.toggleExamLongFlag('${C().escapeAttr(String(q.id))}')"
                      class="px-2 py-0.5 rounded-lg text-[11px] font-semibold transition"
                      style="${isFlagged ? 'background:rgba(245,158,11,0.22);color:#fbbf24;' : 'background:var(--card);color:var(--muted);'}">
                      ${isFlagged ? '🚩 已標記' : '🏳️ 標記'}
                    </button>
                  ` : `<span class="font-bold" style="color:${ok ? 'var(--success)' : 'var(--error)'};">${ok ? '✓ 對' : '✕ 錯'}</span>`}
                </div>
              </div>
              ${q.type === 'blank' ? `
                <input type="text" ${examLongSubmitted ? 'disabled' : ''} value="${C().escapeAttr(picked || '')}"
                  oninput="DTListening.setExamLongAns('${C().escapeAttr(String(q.id))}', this.value)"
                  placeholder="輸入關鍵字..." class="dt-field w-full px-3 py-2 text-xs font-en outline-none" />
                ${examLongSubmitted ? `<div class="text-[11px]" style="color:var(--success);">正解：${C().escapeHtml(q.answerText || '')}</div>` : ''}
              ` : `
                <div class="space-y-1.5">
                  ${(q.options || []).map((opt, oIdx) => {
                    let stCss = 'background:var(--card);color:var(--fg-soft);border:1px solid var(--border);';
                    if (examLongSubmitted) {
                      if (oIdx === q.answerIndex) stCss = 'background:var(--success-bg);color:var(--success);border:1px solid var(--success);font-weight:600;';
                      else if (picked === oIdx) stCss = 'background:var(--error-bg);color:var(--error);border:1px solid var(--error);';
                    } else if (picked === oIdx) {
                      stCss = 'background:var(--accent-soft);color:var(--accent-hover);border:1px solid var(--accent);font-weight:600;';
                    }
                    return `
                      <button type="button" ${examLongSubmitted ? 'disabled' : ''} onclick="DTListening.setExamLongAns('${C().escapeAttr(String(q.id))}', ${oIdx})"
                        class="btn-press w-full text-left px-3 py-2 rounded-xl font-en text-xs transition" style="${stCss}">
                        ${C().escapeHtml(opt)}
                      </button>
                    `;
                  }).join('')}
                </div>
              `}
              ${examLongSubmitted ? `
                <div class="pt-2 border-t border-white/[0.06] space-y-1.5">
                  ${trapLabel ? `<div class="flex flex-wrap items-center gap-1.5"><span class="px-2 py-0.5 rounded text-[10.5px] font-bold" style="background:rgba(244,63,94,0.16);color:#fda4af;">🎯 陷阱：${C().escapeHtml(trapLabel)}</span>${q.strategy_card_id ? `<button type="button" onclick="window.DTStrategy?.open('card','${C().escapeAttr(q.strategy_card_id)}')" class="px-2 py-0.5 rounded text-[10.5px] font-mono underline" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(q.strategy_card_id)}</button>` : ''}</div>` : ''}
                  <div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(q.explanationZh || '')}</div>
                  ${q.paraphrase_pair?.text_quote ? `<div class="font-en text-[11px]" style="color:var(--accent-hover);">🔁 同義替換："${C().escapeHtml(q.paraphrase_pair.text_quote)}" → "${C().escapeHtml(q.paraphrase_pair.option_phrase || '')}"</div>` : ''}
                  ${Array.isArray(q.distractor_rationale) && q.distractor_rationale.length ? `
                    <div class="p-2 rounded-lg space-y-1 text-[11px]" style="background:var(--card);">
                      <div class="font-bold" style="color:var(--muted);">🧲 誘答選項拆解：</div>
                      ${q.distractor_rationale.map(dr => `<div class="font-zh" style="color:var(--fg-soft);">• 選項 ${Number(dr.option_idx) + 1}：${C().escapeHtml(dr.why_tempting_zh || '')}</div>`).join('')}
                    </div>
                  ` : ''}
                  ${!ok ? `
                    <div class="p-2 rounded-lg space-y-1.5" style="background:rgba(244,63,94,0.08);border:1px solid rgba(244,63,94,0.25);">
                      <div class="text-[11px] font-bold" style="color:#fda4af;">1 秒錯題歸因${curAttr ? '（已記錄 ✓）' : '（點選寫入策略追蹤）'}：</div>
                      <div class="flex flex-wrap gap-1.5">
                        ${attrBtns.map(([ak, albl]) => `
                          <button type="button" onclick="DTListening.setExamLongAttribution('${C().escapeAttr(String(q.id))}', '${ak}')"
                            class="px-2 py-1 rounded-lg text-[11px] font-semibold transition"
                            style="${curAttr === ak ? 'background:#e11d48;color:#fff;' : 'background:var(--card);color:var(--fg-soft);border:1px solid var(--border);'}">
                            ${albl}
                          </button>
                        `).join('')}
                      </div>
                    </div>
                  ` : ''}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}

        ${sets.length > 1 ? `
          <div class="flex items-center justify-between gap-2 pt-1">
            <button type="button" ${tSetIdx === 0 ? 'disabled' : ''} onclick="DTListening.setExamLongTranscriptSet(${tSetIdx - 1})"
              class="btn-press h-8 px-3 rounded-xl text-xs font-semibold ${tSetIdx === 0 ? 'opacity-40 cursor-not-allowed' : ''}"
              style="background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);">← 上一組</button>
            <span class="text-[11px] tabular-nums" style="color:var(--muted);">Set ${tSetIdx + 1} / ${sets.length}</span>
            <button type="button" ${tSetIdx >= sets.length - 1 ? 'disabled' : ''} onclick="DTListening.setExamLongTranscriptSet(${tSetIdx + 1})"
              class="btn-press h-8 px-3 rounded-xl text-xs font-semibold ${tSetIdx >= sets.length - 1 ? 'opacity-40 cursor-not-allowed' : ''}"
              style="background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);">下一組 →</button>
          </div>
        ` : ''}

        ${!examLongSubmitted ? `
          <button type="button" onclick="DTListening.submitExamLongQuiz()" class="btn-press w-full py-3 rounded-2xl text-sm font-semibold"
            style="background:var(--accent);color:var(--accent-fg);">交卷對答案（總進度 ${answeredCount} / ${allQs.length}${examLongFlagged.size ? ` · 🚩${examLongFlagged.size}` : ''}）</button>
        ` : ''}
      </div>
    `;

    return `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button onclick="DTListening.backToSetup()" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold bg-white/[0.06]" style="color:var(--fg);">← 返回選單</button>
          <span class="px-2.5 py-1 rounded-full text-xs font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">
            🎧 長篇聽力 · ${C().escapeHtml(ctx.getPack().level || 'B2')} · 第 ${Math.min(examLongSetIdx + 1, sets.length)} / ${sets.length} 組
          </span>
        </div>

        <!-- Top Playback Bar -->
        <div class="v5-card p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
          <div class="min-w-0">
            <div class="font-en text-sm font-bold truncate" style="color:var(--fg);">${C().escapeHtml(ctx.getPack().title || '長篇聽力實戰')}</div>
            <div id="exam-long-status" class="text-[11px] truncate" style="color:var(--muted);">
              ${examLongSubmitted ? `已交卷 · 答對 ${correctCount} / ${allQs.length} 題${examLongRuleSummary ? ` · ${C().escapeHtml(examLongRuleSummary)}` : ''}` : (examLongPlaying ? `播放中：${C().escapeHtml(curSet.contextLabel || `Set ${examLongSetIdx + 1}`)}` : (examLongPaused ? '已暫停（點擊繼續）' : '選擇語音模式後開始連播測驗'))}
            </div>
          </div>
          ${!examLongSubmitted ? `
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              ${!examLongPlaying && !examLongPaused ? `
                <button type="button" onclick="DTListening.startExamLongPlay(0, 0, false)" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap bg-white/[0.06] hover:bg-white/[0.1]"
                  style="color:var(--fg);">▶ 系統語音開始（0 額度）</button>
                ${V().isGeminiTTSEnabled?.('listening') ? `
                  <button type="button" onclick="DTListening.startExamLongPlay(0, 0, true)" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                    style="background:var(--accent);color:var(--accent-fg);">✨ 真人多口音開始（每組 1 次 · 剩 ${ctx.getRemainingTtsCount()}）</button>
                ` : ''}
              ` : `
                <button type="button" onclick="DTListening.togglePauseExamLong()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                  style="background:${examLongPlaying ? 'var(--elevated)' : 'var(--accent)'};color:${examLongPlaying ? 'var(--fg)' : 'var(--accent-fg)'};border:1px solid var(--border);">
                  ${examLongPlaying ? '⏸ 暫停' : '▶ 繼續'}
                </button>
              `}
            </div>
          ` : ''}
        </div>

        ${examLongSubmitted ? `
          <div class="p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-2.5" style="background:var(--success-bg);border:1px solid rgba(52,211,153,0.35);">
            <div>
              <div class="text-sm font-bold" style="color:var(--success);">得分 ${correctCount} / ${allQs.length} 題</div>
              <div class="text-[11px]" style="color:var(--fg-soft);">左側（或切換逐字稿分頁）可重聽與查看大意</div>
            </div>
            <button type="button" onclick="DTListening.finishExamLongListening()" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap"
              style="background:var(--success);color:#fff;">完成本次長篇聽力 ✓</button>
          </div>
        ` : ''}

        ${examLongSentenceNote ? `
          <div id="exam-long-note-box" class="p-3.5 rounded-2xl space-y-1.5 border text-xs fade-in" style="background:var(--elevated);border-color:rgba(167,139,250,0.45);box-shadow:0 4px 16px rgba(0,0,0,0.22);">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="font-bold" style="color:var(--accent-hover);">💡 單句深度拆解</span>
                ${examLongSentenceNote.fromCache ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-medium" style="background:rgba(52,211,153,0.16);color:#6ee7b7;">已快取 · 0 額度</span>` : ''}
              </div>
              <button type="button" onclick="DTListening.clearExamLongNote()" class="btn-press px-2 py-0.5 rounded-lg text-[11px]" style="background:var(--card);color:var(--muted);">✕ 關閉</button>
            </div>
            <div class="font-en italic" style="color:var(--fg);">"${C().escapeHtml(examLongSentenceNote.sentence)}"</div>
            ${examLongSentenceNote.loading ? `<div style="color:var(--muted);">解析中...</div>` : `
              <div class="font-zh leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(examLongSentenceNote.data?.zh || '')}</div>
              ${examLongSentenceNote.data?.key_vocab ? `<div class="font-zh" style="color:var(--warning);">🔑 ${C().escapeHtml(examLongSentenceNote.data.key_vocab)}</div>` : ''}
              ${examLongSentenceNote.data?.grammar_tip ? `<div class="font-zh" style="color:var(--muted);">📐 ${C().escapeHtml(examLongSentenceNote.data.grammar_tip)}</div>` : ''}
            `}
          </div>
        ` : ''}

        ${sets.length > 1 ? `
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            ${sets.map((st, sIdx) => {
              const setAns = (st.questions || []).filter(q => q.type === 'blank' ? String(ctx.getUserAnswers()[q.id] || '').trim().length > 0 : ctx.getUserAnswers()[q.id] !== undefined).length;
              const setTot = (st.questions || []).length;
              return `
                <button type="button" onclick="DTListening.setExamLongTranscriptSet(${sIdx})" class="btn-press h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
                  style="${tSetIdx === sIdx ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--elevated);color:var(--muted);'}">
                  🎧 ${C().escapeHtml(st.contextLabel || `Set ${sIdx + 1}`)} <span class="opacity-75">(${setAns}/${setTot})</span>
                </button>
              `;
            }).join('')}
          </div>
        ` : ''}

        ${examLongSubmitted ? `
          <!-- Mobile Segmented View Switcher (PC uses 2-column split below) -->
          <div class="lg:hidden grid grid-cols-2 gap-1 p-1 rounded-xl border border-white/[0.06]" style="background:var(--elevated);">
            <button type="button" onclick="DTListening.setExamLongMobileTab('questions')"
              class="btn-press py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
              style="${examLongMobileTab === 'questions' ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,0.25);' : 'color:var(--muted);'}">
              📝 題目詳解 (${correctCount}/${allQs.length})
            </button>
            <button type="button" onclick="DTListening.setExamLongMobileTab('transcript')"
              class="btn-press py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
              style="${examLongMobileTab === 'transcript' ? 'background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,0.25);' : 'color:var(--muted);'}">
              📄 逐字稿與大意
            </button>
          </div>
        ` : ''}

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div class="${examLongSubmitted && examLongMobileTab === 'transcript' ? 'block' : 'hidden'} lg:block lg:col-span-7 lg:sticky lg:top-4">
            ${transcriptPanelHtml}
          </div>

          <div class="${!examLongSubmitted || examLongMobileTab === 'questions' ? 'block' : 'hidden'} lg:block lg:col-span-5 space-y-3">
            <div class="v5-card p-4 sm:p-5">
              ${questionsPanelHtml}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function clearExamLongNote() {
    examLongSentenceNote = null;
    ctx.render();
  }

  return {
    initForPack,
    stopPlayback,
    setExamLongRecId,
    getExamLongState,
    assignExamLongVoices,
    buildExamLongSetBlocks,
    buildExamLongSetSpec,
    getExamLongSpeakOpts,
    startExamLongPlay,
    togglePauseExamLong,
    toggleExamLongFlag,
    buildListeningDrillPayload,
    setExamLongAttribution,
    setExamLongAns,
    submitExamLongQuiz,
    playExamLongSegment,
    toggleExamLongGist,
    scrollToExamLongNote,
    setExamLongMobileTab,
    setExamLongTranscriptSet,
    toggleExamLongTranscript,
    saveExamLongLineToVocab,
    explainExamLongSentence,
    finishExamLongListening,
    renderExamLong,
    clearExamLongNote
  };
};
