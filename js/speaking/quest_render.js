/* ============================================================================
   Dual-Track English OS — Speaking Stage 1-3 Quest & Settlement Renderer
   ============================================================================ */
window.__DTSpeakingModules = window.__DTSpeakingModules || {};

window.__DTSpeakingModules.questRender = function createSpeakingQuestRender(ctx) {
  const { C, st } = ctx;

  function renderSettlementCard(data) {
    const s = C().getState();
    const spokenToday = s.todaySpokenCount || 0;
    const fixCount = st.s3FixesCollected.length;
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
        ${data.splitChunks && data.hitChunks.length >= 4 ? (() => {
          const core = data.hitChunks.slice(0, 3);
          const bonus = data.hitChunks.slice(3);
          const coreHits = core.filter(x => x.hit).length;
          const bonusHits = bonus.filter(x => x.hit).length;
          return `
            <div class="space-y-2 text-xs">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-semibold" style="color:var(--accent-hover);">主攻 ${coreHits}/${core.length}</span>
                ${bonusHits > 0 ? `<span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold" style="background:var(--success-bg);color:var(--success);">+${bonusHits} 加分 ✨</span>` : ''}
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${core.map(h => `
                  <span class="px-2.5 py-1 rounded-lg font-en font-medium border"
                    style="${h.hit ? 'background:var(--chunk-soft);border-color:transparent;color:var(--chunk-fg);' : 'background:transparent;border-color:var(--border-strong);color:var(--muted);'}">
                    ${h.hit ? '✓' : '○'} ${C().escapeHtml(h.chunk)}
                  </span>
                `).join('')}
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${bonus.map(h => `
                  <span class="px-2 py-0.5 rounded-lg font-en text-[11px] border border-dashed"
                    style="${h.hit ? 'background:var(--success-bg);border-color:var(--success);color:var(--success);' : 'background:transparent;border-color:var(--border);color:var(--muted);'}">
                    ${h.hit ? '★' : '·'} ${C().escapeHtml(h.chunk)} <span class="opacity-70">加分</span>
                  </span>
                `).join('')}
              </div>
            </div>
          `;
        })() : `
          <div class="flex flex-wrap gap-1.5 text-xs">
            ${data.hitChunks.map(h => `
              <span class="px-2.5 py-1 rounded-lg font-en font-medium border"
                style="${h.hit ? 'background:var(--chunk-soft);border-color:transparent;color:var(--chunk-fg);' : 'background:transparent;border-color:var(--border-strong);color:var(--muted);'}">
                ${h.hit ? '✓' : '○'} ${C().escapeHtml(h.chunk)}
              </span>
            `).join('')}
          </div>
        `}

        <div class="space-y-2 pt-1">
          <div class="text-xs font-semibold" style="color: var(--muted);">精選高分修正句（預設勾選，一鍵存入錯句本）：</div>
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
              style="background: var(--accent); color: var(--accent-fg);">一鍵存入錯句本</button>
            <button onclick="DTSpeaking.closeQuest()" class="btn-press px-4 py-2.5 rounded-xl text-xs font-semibold border"
              style="background: var(--card); border-color: var(--border); color: var(--fg);">回今日任務 →</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderStageInner(m) {
    if (st.currentStage === 1) {
      const partsHtml = (m.s1.parts || []).map(pt => {
        if (pt.type === 'pattern') {
          return `<span class="px-1.5 py-0.5 rounded-lg" style="background: var(--accent-soft); color: var(--accent);">${st.s1PassCount >= 2 ? '___' : C().escapeHtml(pt.text)}</span>`;
        }
        if (pt.type === 'chunk') {
          return `<span class="px-1.5 py-0.5 rounded-lg mx-0.5" style="background: var(--chunk-soft); color: var(--chunk-fg);">${st.s1PassCount >= 2 ? '___' : C().escapeHtml(pt.text)}</span>`;
        }
        return `<span>${st.s1PassCount >= 1 ? '···' : C().escapeHtml(pt.text)}</span>`;
      }).join(' ');
      const isS1Saved = (C().getState().words || []).some(w => w.normKey === C().normalizeKey(m.s1.fullEn));
      return `
        <div class="flex items-start justify-between gap-2">
          <div class="space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-medium" style="color: var(--muted);">第 1 關 · ${C().escapeHtml(m.s1.title)}</span>
              <span class="px-2 py-0.5 rounded-md text-[11px] font-semibold" style="background:var(--warning-bg);color:var(--warning);">漸進遮蔽：${st.s1PassCount === 0 ? '全句顯示' : (st.s1PassCount === 1 ? '僅留語塊' : '僅留中文')}</span>
            </div>
            <h2 class="text-base font-bold">跟讀暖身，邊唸邊把文字遮起來</h2>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${st.s1PassCount > 0 ? `<button onclick="DTSpeaking.resetS1Pass()" class="btn-press px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06]" style="color:var(--muted);">顯示全文</button>` : ''}
            <button onclick="DTSpeaking.saveTeacherPick()" class="btn-press px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap"
              style="${isS1Saved ? 'background:var(--success-bg);color:var(--success);' : 'background:var(--warning-bg);color:var(--warning);'}">
              ${isS1Saved ? '✓ 已收藏' : '★ 收藏必背句'}
            </button>
          </div>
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

    if (st.currentStage === 2) {
      const answerArr = Array.isArray(m.s2.answer) ? m.s2.answer : [];
      const chipsArr = Array.isArray(m.s2.chips) ? m.s2.chips : [];
      const distractorCount = Math.max(0, chipsArr.length - answerArr.length);
      const curArr = st.s2Selected.map(i => chipsArr[i]);
      const isFull = curArr.length === answerArr.length;
      const isAllRight = isFull && curArr.every((v, i) => v === answerArr[i]);
      const fullAnswer = answerArr.join(' ');

      const builtHtml = st.s2Selected.length
        ? st.s2Selected.map((chipIdx, pos) => {
            const txt = chipsArr[chipIdx];
            const showCheck = isFull || pos < st.s2HintCount;
            const isCorrectPos = txt === answerArr[pos];
            const style = !showCheck
              ? 'background: var(--accent-soft); color: var(--accent); border: 1px solid transparent;'
              : (isCorrectPos
                  ? 'background: var(--chunk-soft); color: var(--chunk-fg); border: 1px solid var(--success);'
                  : 'background: var(--warning-bg); color: var(--warning); border: 1px dashed var(--warning);');
            const badge = showCheck ? (isCorrectPos ? ' ✓' : ' ✗') : '';
            return `<button onclick="DTSpeaking.s2Remove(${pos})" class="btn-press px-3 py-1.5 rounded-xl font-en text-sm font-semibold fade-in" style="${style}">${C().escapeHtml(txt)}${badge}</button>`;
          }).join('')
        : `<span class="text-xs" style="color: var(--muted);">依序點擊下方積木拼出完整句子（需選 ${answerArr.length} 塊${distractorCount > 0 ? `，另有 ${distractorCount} 個干擾塊` : ''}；點錯可點上方退回）</span>`;

      const poolHtml = chipsArr.map((txt, idx) => {
        const used = st.s2Selected.includes(idx);
        return `<button ${used ? 'disabled' : ''} onclick="DTSpeaking.s2Add(${idx})" class="btn-press v5-elevated px-3.5 py-2.5 font-en text-sm font-medium ${used ? 'opacity-20' : ''}">${C().escapeHtml(txt)}</button>`;
      }).join('');

      let fbHtml = '';
      if (isAllRight) {
        fbHtml = `
          <div class="p-4 rounded-2xl space-y-2 fade-in" style="background: var(--chunk-soft); border: 1px solid var(--success);">
            <div class="flex items-center justify-between gap-2">
              <div class="text-xs font-bold" style="color: var(--chunk-fg);">✓ 拼對了！請跟著大聲唸一遍</div>
              <div class="flex items-center gap-1.5">
                <button onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(fullAnswer)}', 0.8)" class="btn-press px-2 py-1 rounded-lg text-[11px] font-mono" style="background:var(--card);color:var(--muted);">0.8x</button>
                <button onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(fullAnswer)}', 0.96)" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1" style="background:var(--card);color:var(--fg);">${C().icon('volume', 'w-3 h-3')}<span>重聽</span></button>
              </div>
            </div>
            <div class="font-en text-base font-bold leading-relaxed">${C().escapeHtml(fullAnswer)}</div>
          </div>
          <button onclick="DTSpeaking.completeStage2()" class="btn-press w-full py-3.5 rounded-2xl text-sm font-semibold" style="background: var(--accent); color: var(--accent-fg);">我唸完了 · 前往第 3 關迷你對話 →</button>
        `;
      } else if (isFull) {
        const wrongCount = curArr.filter((v, i) => v !== answerArr[i]).length;
        fbHtml = `
          <div class="p-3 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs fade-in" style="background: var(--warning-bg); color: var(--warning);">
            <span>還有 <strong>${wrongCount}</strong> 塊位置不對或選到干擾塊（標記 ✗ 的積木點一下即可退回）。</span>
            <button onclick="DTSpeaking.s2HintNext()" class="btn-press px-2.5 py-1 rounded-lg font-semibold" style="background:var(--card);color:var(--fg);">自動修正下一塊</button>
          </div>
        `;
      }

      const answerCardHtml = st.s2ShowAnswer && !isAllRight ? `
        <div class="p-4 rounded-2xl space-y-2 fade-in" style="background: var(--elevated); border: 1px solid var(--border-strong);">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold" style="color: var(--accent-hover);">📖 正確答案</span>
            <div class="flex items-center gap-1.5">
              <button onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(fullAnswer)}', 0.85)" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1" style="background:var(--card);color:var(--fg);">${C().icon('volume', 'w-3 h-3')}<span>慢速唸</span></button>
              <button onclick="DTSpeaking.s2ApplyAnswer()" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">一鍵套用</button>
            </div>
          </div>
          <div class="font-en text-[15px] font-bold leading-relaxed">${C().escapeHtml(fullAnswer)}</div>
          <div class="font-zh text-xs" style="color: var(--muted);">正確積木順序：${answerArr.map((a, i) => `${i + 1}. ${C().escapeHtml(a)}`).join(' → ')}</div>
        </div>
      ` : '';

      return `
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-medium" style="color: var(--muted);">第 2 關 · ${C().escapeHtml(m.s2.title)}</span>
              <span class="px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums" style="background:var(--elevated);color:var(--fg-soft);">已選 ${st.s2Selected.length} / ${answerArr.length}${distractorCount > 0 ? ` · ${distractorCount} 干擾` : ''}</span>
            </div>
            <button onclick="DTSpeaking.micStage2OralFirst()" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">🎤 先口說試講 → 再拼積木</button>
          </div>
          <h2 class="font-zh text-base sm:text-lg font-semibold leading-relaxed">${C().escapeHtml(m.s2.zhPrompt)}</h2>
        </div>

        <div class="v5-elevated p-4 min-h-[88px] flex flex-wrap gap-2 items-start content-start">${builtHtml}</div>

        <div class="flex flex-wrap gap-2">${poolHtml}</div>

        ${!isAllRight ? `
          <div class="flex flex-wrap items-center gap-2 pt-1 border-t v5-divider">
            <button onclick="DTSpeaking.s2HintNext()" class="btn-press v5-elevated px-3 py-2 text-xs font-semibold" style="color:var(--accent-hover);">💡 提示下一塊</button>
            <button onclick="DTSpeaking.s2ToggleAnswer()" class="btn-press v5-elevated px-3 py-2 text-xs font-semibold" style="color:var(--fg-soft);">${st.s2ShowAnswer ? '🙈 隱藏答案' : '👀 看正確答案'}</button>
            <button onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(fullAnswer)}', 0.92)" class="btn-press v5-elevated px-3 py-2 text-xs font-semibold inline-flex items-center gap-1" style="color:var(--fg-soft);">${C().icon('volume', 'w-3 h-3')}<span>聽音提示</span></button>
            ${st.s2Selected.length > 0 ? `<button onclick="DTSpeaking.s2Clear()" class="btn-press px-3 py-2 rounded-xl text-xs font-medium ml-auto" style="color:var(--muted);">↺ 清空重拼</button>` : ''}
          </div>
        ` : ''}

        ${answerCardHtml}
        <div class="space-y-2.5">${fbHtml}</div>
      `;
    }

    const chatHtml = st.s3Messages.map((msg, idx) => `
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

    const fixCardHtml = st.s3PendingFix ? `
      <div class="p-4 rounded-2xl space-y-3 fade-in" style="background: var(--elevated); border: 1px solid var(--accent-soft);">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold" style="color: var(--accent);">教練即時修正（唸對一遍解鎖下一輪）</span>
          <button onclick="DTSpeaking.savePendingFixToSRS()" class="btn-press px-2.5 py-1 rounded-lg text-xs font-semibold"
            style="${st.s3PendingFix.saved ? 'background:var(--chunk-soft);color:var(--success);' : 'background:var(--card);color:var(--accent);'}">
            ${st.s3PendingFix.saved ? '✓ 已加入間隔複習' : '+ 加入間隔複習'}
          </button>
        </div>
        <div class="space-y-1.5 text-xs">
          <div style="color: var(--muted);">原句：<span class="line-through font-en">${C().escapeHtml(st.s3PendingFix.original)}</span></div>
          <div class="flex items-start justify-between gap-2">
            <div class="font-en text-[15px] font-bold leading-relaxed">${C().escapeHtml(st.s3PendingFix.natural)}</div>
            <button onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(st.s3PendingFix.natural)}', 0.92)" class="shrink-0 px-2 py-1 rounded-lg inline-flex items-center" style="background:var(--card);color:var(--accent);" aria-label="朗讀">${C().icon('volume', 'w-3.5 h-3.5')}</button>
          </div>
          ${st.s3PendingFix.tip ? `<div class="font-zh" style="color: var(--muted);">${C().escapeHtml(st.s3PendingFix.tip)}</div>` : ''}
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

    const ideasHtml = !st.s3Settled && !st.s3PendingFix && st.s3Ideas.length ? `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 fade-in">
        ${st.s3Ideas.map(it => `
          <button onclick="DTSpeaking.insertStarter('${C().escapeAttr(it.en)}')" class="btn-press v5-elevated p-2.5 text-left space-y-0.5">
            <div class="font-zh text-xs" style="color: var(--muted);">${C().escapeHtml(it.zh)}</div>
            <div class="font-en text-xs font-semibold" style="color: var(--accent);">${C().escapeHtml(it.en)}</div>
          </button>
        `).join('')}
      </div>
    ` : '';

    const locked = !!st.s3PendingFix;
    const learnedTargets = ctx.getS3LearnedTargets();
    const targetsBarHtml = (!st.s3Settled && learnedTargets.length) ? `
      <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span style="color:var(--muted);">加分挑戰（用出今日詞）：</span>
        ${learnedTargets.map(w => {
          const hit = st.s3HitTargets.has(w.normKey);
          return `<span class="px-2 py-0.5 rounded-full font-en font-medium inline-flex items-center gap-1"
            style="background:${hit ? 'var(--success-bg)' : 'var(--elevated)'};color:${hit ? 'var(--success)' : 'var(--fg-soft)'};">
            ${hit ? C().icon('check', 'w-3 h-3') : ''}${C().escapeHtml(w.word)}
          </span>`;
        }).join('')}
      </div>
    ` : '';

    const fillerChips = st.s3StarterChips.length ? st.s3StarterChips : ctx.pickStage3Starters();
    const ringText = st.s3RingLeft > 0 ? `⏱ 3秒起口：${st.s3RingLeft}s` : (st.s3LastLatencyMs ? `⚡ 上次反應：${st.s3LastLatencyMs} ms` : '⏱ 聽完立刻接話');
    const ringHtml = !st.s3Settled ? `
      <div class="space-y-2 pt-2 border-t v5-divider">
        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span id="s3-ring-badge" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono font-semibold"
            style="background:${st.s3RingLeft > 0 ? 'var(--warning-bg)' : 'var(--elevated)'};color:${st.s3RingLeft > 0 ? 'var(--warning)' : 'var(--muted)'};">
            ${ringText}
          </span>
          <button id="btn-s3-ideas" onclick="DTSpeaking.requestStarterChunks()" class="btn-press px-2.5 py-1 rounded-lg text-xs font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">
            💡 不知怎麼回？給我 2 個靈感
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span style="color:var(--muted);">點一下填入開頭：</span>
          ${fillerChips.map(fc => `<button onclick="DTSpeaking.insertStarter('${C().escapeAttr(fc)}')" class="btn-press px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] font-en" style="color:var(--fg-soft);">${C().escapeHtml(fc)}</button>`).join('')}
        </div>
      </div>
    ` : '';

    const inputHtml = !st.s3Settled ? `
      ${ringHtml}
      <div class="flex items-center gap-2 ${locked ? 'opacity-40 pointer-events-none' : ''}">
        <button onclick="DTSpeaking.micStage3Input()" title="按我開口說" aria-label="語音輸入" class="btn-press v5-elevated p-3 shrink-0 inline-flex items-center gap-1 text-xs font-semibold" style="color: var(--accent);">${C().icon('mic', 'w-4 h-4')}<span class="hidden sm:inline">口說</span></button>
        <input id="s3-chat-input" type="text" ${locked ? 'disabled' : ''}
          placeholder="${locked ? '請先完成上方修正重說以解鎖...' : '輸入或口說你的英文回覆（卡詞可直接夾中文）'}"
          onkeydown="if(event.key==='Enter') DTSpeaking.sendStage3()"
          class="v5-elevated flex-1 px-3.5 py-3 text-sm outline-none" style="color: var(--fg);" />
        <button id="s3-send-btn" onclick="DTSpeaking.sendStage3()" ${locked ? 'disabled' : ''}
          class="btn-press px-4 py-3 rounded-2xl text-sm font-semibold shrink-0"
          style="background: var(--accent); color: var(--accent-fg);">送出</button>
      </div>
    ` : '';

    const settlementHtml = st.s3Settled && st.s3SettlementData ? renderSettlementCard(st.s3SettlementData) : '';

    return `
      <div class="space-y-3">
        <div class="flex items-start justify-between gap-2">
          <div class="space-y-0.5">
            <div class="text-xs font-medium" style="color: var(--muted);">第 3 關 · ${C().escapeHtml(m.s3.roleDesc || '2 回合情境對話')}</div>
            <h2 class="text-base sm:text-lg font-bold">${C().escapeHtml(m.s3.title)}</h2>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="v5-elevated px-2.5 py-1 text-xs font-semibold tabular-nums" style="color: var(--fg-soft);">
              ${st.s3Settled ? '✓ 已完成' : `回合 ${st.s3Turn} / 2`}
            </span>
            ${!st.s3Settled && st.s3Messages.length > 1 ? `<button onclick="DTSpeaking.restartStage3()" class="btn-press px-2 py-1 rounded-lg text-[11px]" style="color:var(--muted);" title="重新開始對話">↺</button>` : ''}
          </div>
        </div>
        ${!st.s3Settled ? `
          <div class="px-3 py-2 rounded-xl text-xs leading-relaxed" style="background:var(--elevated);color:var(--muted);">
            怎麼玩：先聽對方第一句（看不懂點「顯示翻譯」），再用 <strong>🎤 口說</strong> 或 <strong>打字</strong> 回 1–2 句，卡詞可直接夾中文或點下方開頭語塊。
          </div>
        ` : ''}
      </div>
      <div class="space-y-3">${chatHtml}</div>
      ${fixCardHtml}
      ${ideasHtml}
      ${targetsBarHtml}
      ${inputHtml}
      ${settlementHtml}
    `;
  }

  function renderQuestView(root, s, m) {
    const stageTitles = { 1: '1. 萬用骨架', 2: '2. 積木拼句', 3: '3. 迷你對話' };
    const nextStageNum = st.currentStage < 3 ? st.currentStage + 1 : null;
    root.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <button onclick="DTSpeaking.closeQuest()" class="btn-press text-xs font-medium flex items-center gap-1" style="color: var(--muted);">
              ← 返回今日任務
            </button>
            ${(m._isExtension || String(m._sourceLabel || '').startsWith('延伸口說')) ? `<span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold whitespace-nowrap" style="background:rgba(167,139,250,0.2);color:var(--accent-hover);">🔗 延伸口說</span>` : ''}
          </div>
          <span class="text-xs" style="color: var(--muted);">
            ${C().escapeHtml(m.speaker?.accent_label || '')} ${C().escapeHtml(m.speaker?.name || 'Alex')}
          </span>
        </div>

        <div class="grid grid-cols-3 gap-2 text-xs">
          ${[1, 2, 3].map(i => `
            <button onclick="DTSpeaking.goStage(${i})" class="btn-press py-2.5 rounded-2xl font-semibold text-center border"
              style="${st.currentStage === i ? 'background:var(--card);border-color:var(--accent);color:var(--fg);' : (s.stageDone[i] ? 'background:transparent;border-color:var(--border);color:var(--success);' : 'background:transparent;border-color:var(--border);color:var(--muted);')}">
              ${s.stageDone[i] ? '✓ ' : ''}${stageTitles[i]}
            </button>
          `).join('')}
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div id="speak-stage-body" class="v5-card p-5 sm:p-6 space-y-5 lg:col-span-8">
            ${renderStageInner(m)}
          </div>

          <aside class="space-y-3 lg:col-span-4">
            <div class="v5-card p-4 space-y-2.5">
              ${m._splitChunks && (m.chunks || []).length >= 4 ? `
                <div class="text-xs font-bold" style="color:var(--accent-hover);">🎯 主攻語塊（3 個 · 我方武器）</div>
                <div class="flex flex-wrap gap-1.5">
                  ${(m.chunks || []).slice(0, 3).map(ch => `
                    <button type="button" onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(ch)}', 0.94)"
                      class="btn-press px-2.5 py-1 rounded-xl text-xs font-en font-semibold inline-flex items-center gap-1"
                      style="background:var(--accent-soft);color:var(--accent-hover);border:1px solid rgba(167,139,250,0.4);">
                      <span>${C().escapeHtml(ch)}</span>
                      <span class="opacity-70">${C().icon('volume', 'w-3 h-3')}</span>
                    </button>
                  `).join('')}
                </div>
                <div class="pt-1 space-y-1.5 border-t border-white/[0.06]">
                  <div class="text-[11px] font-semibold" style="color:var(--muted);">🎧 加分語塊（對方背景／選用接球）</div>
                  <div class="flex flex-wrap gap-1.5">
                    ${(m.chunks || []).slice(3).map(ch => `
                      <button type="button" onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(ch)}', 0.94)"
                        class="btn-press px-2.5 py-1 rounded-xl text-[11px] font-en inline-flex items-center gap-1"
                        style="background:var(--elevated);color:var(--muted);border:1px dashed var(--border-strong);">
                        <span>${C().escapeHtml(ch)}</span>
                        <span class="opacity-60">${C().icon('volume', 'w-3 h-3')}</span>
                      </button>
                    `).join('')}
                  </div>
                </div>
                <p class="text-[11px] leading-relaxed" style="color:var(--muted);">第 3 關優先用出主攻語塊（T1 1 個、T2 2 個）；加分語塊通常會由對方先講到，有餘裕再順口接球即可。</p>
              ` : `
                <div class="text-xs font-bold" style="color:var(--accent-hover);">🎯 今日目標語塊</div>
                <div class="flex flex-wrap gap-1.5">
                  ${(m.chunks || []).map(ch => `
                    <button type="button" onclick="DTSpeaking.speakStage3Line('${C().escapeAttr(ch)}', 0.94)"
                      class="btn-press px-2.5 py-1 rounded-xl text-xs font-en font-semibold inline-flex items-center gap-1"
                      style="background:var(--elevated);color:var(--fg);border:1px solid var(--border);">
                      <span>${C().escapeHtml(ch)}</span>
                      <span class="opacity-65">${C().icon('volume', 'w-3 h-3')}</span>
                    </button>
                  `).join('')}
                </div>
                <p class="text-[11px] leading-relaxed" style="color:var(--muted);">點擊任意語塊可聽發音，第 3 關盡量用出 1–2 個。</p>
              `}
            </div>

            <div class="v5-card p-4 space-y-2">
              ${st.currentStage === 1 ? `
                <div class="text-xs font-bold" style="color:var(--fg-soft);">💡 第 1 關怎麼練</div>
                <p class="text-[11px] leading-relaxed" style="color:var(--muted);">先聽示範 → 按「跟著唸一遍」，每唸過一次會遮掉一層文字，幫你從「看字唸」練到「看中文脫口而出」。</p>
              ` : st.currentStage === 2 ? `
                <div class="text-xs font-bold" style="color:var(--fg-soft);">🧩 拼句進度與提示</div>
                <div class="text-xs font-semibold tabular-nums" style="color:var(--fg);">已選 ${st.s2Selected.length} / ${(m.s2.answer || []).length} 塊${(m.s2.chips || []).length > (m.s2.answer || []).length ? `（含 ${(m.s2.chips || []).length - (m.s2.answer || []).length} 個干擾塊）` : ''}</div>
                <p class="text-[11px] leading-relaxed" style="color:var(--muted);">干擾塊通常是書面語（如 Moreover）或語意相反的詞。卡關可隨時點「提示下一塊」或「看正確答案」。</p>
              ` : `
                <div class="text-xs font-bold" style="color:var(--fg-soft);">💬 迷你對話怎麼玩</div>
                <ul class="text-[11px] space-y-1 leading-relaxed list-disc pl-4" style="color:var(--muted);">
                  <li>聽完對方的英文（可點「翻譯」看中義）</li>
                  <li>用 <strong>🎤 口說</strong> 或 <strong>打字</strong> 回覆 1–2 句，卡詞可直接夾中文</li>
                  <li>共 2 回合，結束可聽雙人合併真人回放與存錯句本</li>
                </ul>
              `}
            </div>

            ${nextStageNum ? `
              <div class="v5-card p-4 space-y-2">
                <div class="text-[11px] font-semibold" style="color:var(--muted);">下一關預覽</div>
                <div class="text-xs font-semibold" style="color:var(--fg);">${stageTitles[nextStageNum]}</div>
                <button type="button" onclick="DTSpeaking.goStage(${nextStageNum})"
                  class="btn-press w-full py-2 rounded-xl text-xs font-semibold"
                  style="background:var(--elevated);color:var(--accent-hover);border:1px solid var(--border);">
                  跳至第 ${nextStageNum} 關 →
                </button>
              </div>
            ` : ''}
          </aside>
        </div>
      </div>
    `;
  }

  return { renderQuestView, renderStageInner, renderSettlementCard };
};
