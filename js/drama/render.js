/* ============================================================================
   Dual-Track English OS — Drama Modal Renderer (Broadcast, Acting & Sequel UI)
   ============================================================================ */
window.__DTDramaModules = window.__DTDramaModules || {};

window.__DTDramaModules.render = function createDramaRender(ctx) {
  const { C, V, st, SCENE_TAGS, LEVEL_SPECS } = ctx;

  function highlightWordsInText(text, words, bonusIdioms = []) {
    const src = String(text || '');
    const tokens = [];
    (words || []).forEach(w => {
      if (w) tokens.push({ type: 'target', phrase: String(w) });
    });
    (bonusIdioms || []).forEach((b, idx) => {
      if (b?.phrase) tokens.push({ type: 'bonus', phrase: String(b.phrase), idx });
    });
    if (!tokens.length) return C().escapeHtml(src);

    tokens.sort((a, b) => b.phrase.length - a.phrase.length);
    const re = new RegExp(`(${tokens.map(t => C().escapeRegex(t.phrase)).join('|')})`, 'gi');
    const parts = src.split(re);
    return parts.map((part, i) => {
      if (i % 2 === 0) return C().escapeHtml(part);
      const low = part.toLowerCase();
      const match = tokens.find(t => t.phrase.toLowerCase() === low);
      if (match?.type === 'bonus') {
        return `<button type="button" onclick="DTDrama.toggleBonusPopover(${match.idx})" class="font-semibold border-b border-dashed border-amber-400/80 hover:text-amber-300 transition-colors cursor-pointer" style="color:var(--fg);">${C().escapeHtml(part)}</button>`;
      }
      return `<mark class="px-1 rounded font-semibold" style="background:var(--accent-soft);color:var(--accent);">${C().escapeHtml(part)}</mark>`;
    }).join('');
  }

  function renderDramaUpgradeBtn() {
    if (st.isGeminiCached) {
      return `<span class="inline-flex items-center gap-1.5 text-[12px] font-semibold whitespace-nowrap" style="color:var(--success);">${C().icon('check', 'w-3.5 h-3.5')}<span>真人音質已就緒（重播 0 額度）</span></span>`;
    }
    if (!C().getApiKey()) return '';
    if (!V().isGeminiTTSEnabled('drama')) {
      return `<span class="text-[12px] font-medium whitespace-nowrap" style="color:var(--muted);">今日真人額度已用盡（系統語音）</span>`;
    }
    const rem = V().getRemainingTtsCount ? V().getRemainingTtsCount() : 0;
    if (st.isUpgradingAudio) {
      return `
        <div class="inline-flex items-center gap-2">
          <span id="drama-tts-upgrade-label" class="text-[12px] font-medium whitespace-nowrap" style="color:var(--accent-hover);">生成真人廣播中 ${st.dramaTtsElapsed}s</span>
          <button onclick="DTDrama.cancelTtsUpgrade()" class="btn-press text-[12px] font-semibold whitespace-nowrap hover:underline" style="color:var(--error);">取消</button>
        </div>
      `;
    }
    return `
      <button id="btn-drama-tts-upgrade" onclick="DTDrama.upgradeToGeminiAudio()"
        class="btn-press h-8 px-2 rounded-lg text-[12px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 hover:bg-white/[0.06] transition-colors"
        style="color:var(--accent-hover);">
        ${C().icon('sparkles', 'w-3.5 h-3.5')}
        <span>升級真人雙人廣播 (剩 ${rem} 次)</span>
      </button>
    `;
  }

  function renderSequelComposerCard() {
    const ep = st.episode;
    if (!ep) return '';
    const nextEp = (ep._extEp || 1) + 1;
    const summaryText = ep.episode_summary || '（將直接沿用本集角色與背景繼續推進）';
    return `
      <div class="p-3.5 rounded-2xl text-left space-y-2.5 border" style="background:var(--card);border-color:rgba(167,139,250,0.35);">
        <div class="text-[11px] leading-relaxed" style="color:var(--muted);">
          <span class="font-semibold" style="color:var(--accent-hover);">前情提要：</span>${C().escapeHtml(summaryText)}
        </div>
        <input id="drama-sequel-twist" type="text" value="${C().escapeAttr(st.sequelTwistInput)}"
          oninput="DTDrama.updateSequelTwist(this.value)"
          onkeydown="if(event.key==='Enter') DTDrama.continueExtensionEpisode()"
          placeholder="選填下一集新轉折（留空則由 AI 自然推進下一幕衝突）"
          class="w-full rounded-xl px-3 py-2 text-xs outline-none border border-white/10"
          style="background:var(--elevated);color:var(--fg);" />
        <div class="flex items-center justify-end gap-2">
          <button onclick="DTDrama.closeSequelComposer()" class="btn-press px-3 py-1.5 rounded-xl text-xs"
            style="background:var(--elevated);color:var(--muted);">取消</button>
          <button onclick="DTDrama.continueExtensionEpisode()" class="btn-press px-3.5 py-1.5 rounded-xl text-xs font-semibold"
            style="background:var(--accent);color:var(--accent-fg);">生成 EP ${nextEp}</button>
        </div>
      </div>
    `;
  }

  function renderBroadcastView(spkA, spkB, primaryOnPlayer = true) {
    const ep = st.episode;
    const primaryBg = primaryOnPlayer ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--card);color:var(--fg);border:1px solid rgba(255,255,255,0.12);';
    return `
      <div class="space-y-3">
        <div class="rounded-2xl overflow-hidden border border-white/[0.06]" style="background:var(--elevated);">
          <div class="relative min-h-[68px] px-3.5 py-3 flex items-center justify-between gap-2.5">
            ${!st.isPlaying ? `
              <button onclick="DTDrama.playCommute3Rounds()" class="btn-press flex-1 h-10 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                style="${primaryBg}">
                ${C().icon('play', 'w-3.5 h-3.5')}
                <span>通勤三輪洗腦</span>
              </button>
              <button onclick="DTDrama.playSinglePass()" class="btn-press h-10 px-3.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap border border-white/10"
                style="background:var(--card);color:var(--fg);">
                ${C().icon('play', 'w-3.5 h-3.5')}
                <span>單次播放</span>
              </button>
            ` : `
              <div class="min-w-0 flex-1 flex items-center gap-2.5">
                <span class="w-2.5 h-2.5 rounded-full shrink-0 ${st.isPaused ? '' : 'animate-pulse'}"
                  style="background:${st.isPaused ? 'var(--muted)' : 'var(--accent)'};"></span>
                <div class="min-w-0">
                  <div id="drama-player-counter" class="text-xs font-semibold truncate" style="color:var(--fg);">
                    ${st.isPaused ? `已暫停 · ${C().escapeHtml(st.playLineCounter || '第 1 句')}` : C().escapeHtml(st.playLineCounter || '準備播放...')}
                  </div>
                  <div id="drama-player-mode" class="text-[11px] truncate" style="color:var(--muted);">
                    ${C().escapeHtml(st.playRoundLabel || (st.playMode === 'commute' ? '通勤三輪洗腦 · 播放中' : '單次播放 · 播放中'))}
                  </div>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button onclick="DTDrama.togglePausePlayback()" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  style="${st.isPaused && primaryOnPlayer ? 'background:var(--accent);color:var(--accent-fg);' : (st.isPaused ? 'background:var(--accent-soft);color:var(--accent-hover);' : 'background:var(--card);color:var(--fg);border:1px solid rgba(255,255,255,0.1);')}">
                  ${st.isPaused ? C().icon('play', 'w-3.5 h-3.5') : C().icon('pause', 'w-3.5 h-3.5')}
                  <span>${st.isPaused ? '繼續' : '暫停'}</span>
                </button>
                <button onclick="DTDrama.resetPlayback()" title="重頭來過" aria-label="重頭來過"
                  class="btn-press w-9 h-9 rounded-xl inline-flex items-center justify-center bg-white/[0.05] hover:bg-white/[0.1]"
                  style="color:var(--muted);">
                  ${C().icon('reset', 'w-4 h-4')}
                </button>
              </div>
              <div class="absolute bottom-0 left-0 right-0 h-[2px] bg-white/[0.06]">
                <div id="drama-player-progress" class="h-full transition-all duration-300" style="width:${Math.max(4, st.playProgressPct)}%;background:var(--accent);"></div>
              </div>
            `}
          </div>

          <div class="px-3.5 py-2 flex items-center justify-between gap-2" style="border-top: 1px solid rgba(255,255,255,0.06);">
            <button onclick="DTDrama.toggleZh()" class="btn-press h-8 px-2 rounded-lg text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-white/[0.06] transition-colors whitespace-nowrap"
              style="color:var(--muted);">
              ${st.showZh ? C().icon('eyeOff', 'w-3.5 h-3.5') : C().icon('eye', 'w-3.5 h-3.5')}
              <span>${st.showZh ? '隱藏中文' : '顯示中文'}</span>
            </button>
            ${renderDramaUpgradeBtn()}
          </div>
        </div>

        ${st.dramaTtsError ? C().renderApiErrorBanner(st.dramaTtsError, {
          onRetry: 'DTDrama.upgradeToGeminiAudio()',
          onFallback: 'DTDrama.playSinglePass()',
          fallbackLabel: '改用系統語音'
        }) : ''}

        <div id="drama-broadcast-status" class="text-xs font-medium px-1" style="color:var(--muted);">
          ${!st.isPlaying ? '三輪節奏：① 0.85x 慢速（停頓 1.5 秒）→ ② 1.05x 原速 → ③ 目標字句雙倍洗腦' : C().escapeHtml(st.playRoundLabel)}
        </div>

        <div class="space-y-2 max-h-[42vh] overflow-y-auto pr-1">
          ${ep.dialogue.map((line, idx) => {
            const isB = line.speaker === 'B' || (spkB.name && line.speaker === spkB.name);
            const spk = isB ? spkB : spkA;
            const spkName = (spk && spk.name) ? spk.name : (isB ? 'Role B' : (line.speaker && line.speaker !== 'A' ? line.speaker : 'Role A'));
            const active = idx === st.activeTurnIdx;
            return `
              <div data-idx="${idx}" class="drama-line-card p-3 rounded-2xl transition-all"
                style="background:${active ? 'var(--accent-soft)' : 'var(--elevated)'};outline:${active ? '1.5px solid var(--accent)' : 'none'};">
                <div class="flex items-center justify-between gap-2 mb-1">
                  <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span class="font-semibold" style="color:${isB ? 'var(--accent)' : 'var(--sage)'};">${C().escapeHtml(spkName)} ${isB ? '(Role B)' : ''}</span>
                    ${line.beat_zh ? `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-semibold" style="background:rgba(167,139,250,0.16);color:var(--accent-hover);">${C().escapeHtml(line.beat_zh)}</span>` : ''}
                  </div>
                  <button onclick="DTDrama.speakLine(${idx})" class="px-2 py-1 rounded-lg inline-flex items-center" style="background:var(--card);color:var(--muted);" aria-label="播放此句">${C().icon('volume', 'w-3.5 h-3.5')}</button>
                </div>
                <p class="font-en text-sm leading-relaxed" style="color:var(--fg);">${highlightWordsInText(line.en, ep.target_words, ep.bonus_idioms)}</p>
                ${st.showZh ? `<p class="font-serif-zh text-xs mt-1" style="color:var(--muted);">${C().escapeHtml(line.zh)}</p>` : ''}
              </div>
            `;
          }).join('')}
        </div>

        <button onclick="DTDrama.setPracticeMode('acting')" class="btn-press w-full py-3 rounded-2xl text-sm font-semibold flex items-center justify-center gap-2"
          style="background:var(--accent);color:var(--accent-fg);">
          <span>🎭 進入演戲（輪流接 Role B 台詞）</span>
        </button>
        ${ep._isExtension ? `
          <div class="space-y-2">
            <button onclick="DTDrama.openSequelComposer()" class="btn-press w-full py-2.5 rounded-2xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-white/10"
              style="background:var(--elevated);color:var(--accent-hover);">
              <span>🎬 續拍下一集（EP ${(ep._extEp || 1) + 1}）</span>
            </button>
            ${st.showSequelComposer ? renderSequelComposerCard() : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderActingView(spkA, spkB) {
    const ep = st.episode;
    const total = ep.dialogue.length;
    const isBonus = st.actingIdx >= total && !st.actingComplete;
    const curLine = st.actingIdx < total ? ep.dialogue[st.actingIdx] : null;
    const prevLine = st.actingIdx > 0 && st.actingIdx <= total ? ep.dialogue[st.actingIdx - 1] : null;

    return `
      <div class="space-y-3">
        <div class="grid grid-cols-3 gap-1.5">
          ${[
            { id: 'L1', title: 'L1 照稿唸', sub: '含情緒提示' },
            { id: 'L2', title: 'L2 看中文接戲', sub: '遮英文留目標字' },
            { id: 'L3', title: 'L3 臨場加戲', sub: 'A 拋突襲題' }
          ].map(t => `
            <button onclick="DTDrama.setActingTier('${t.id}')" class="btn-press p-2 rounded-xl text-left"
              style="background:${st.actingTier === t.id ? 'var(--accent-soft)' : 'var(--elevated)'};outline:${st.actingTier === t.id ? '1.5px solid var(--accent)' : 'none'};">
              <div class="text-xs font-semibold" style="color:${st.actingTier === t.id ? 'var(--accent)' : 'var(--fg)'};">${t.title}</div>
              <div class="text-[10px]" style="color:var(--muted);">${t.sub}</div>
            </button>
          `).join('')}
        </div>

        ${st.actingComplete ? `
          <div class="p-4 rounded-2xl space-y-3 text-center" style="background:var(--success-bg);">
            <div class="text-lg font-bold" style="color:var(--sage);">🎬 殺青！角色 B 演出完成</div>
            <p class="text-xs font-serif-zh" style="color:var(--fg);">
              你點亮了 <strong>${st.hitTargetWords.size} / ${(ep.target_words || []).length}</strong> 個目標單字，並完成 ${st.actingLog.length} 句高頻開口輸出！
            </p>
            ${(() => {
              const diffs = st.actingLog.filter(l => l.diff && l.diff.missedWords && l.diff.missedWords.length > 0 && l.diff.missedWords.length < l.diff.total);
              if (!diffs.length) return '';
              return `
                <div class="p-3 rounded-xl text-left space-y-2 text-xs" style="background:var(--card);border:1px solid var(--border);">
                  <div class="font-bold" style="color:var(--warning);">🪞 口說漏字照妖鏡（紅字為未唸出或模糊處）</div>
                  ${diffs.slice(0, 3).map(d => `
                    <div class="space-y-0.5 pt-1 border-t border-white/[0.06]">
                      <div class="text-[10.5px]" style="color:var(--muted);">Turn ${d.turn} · 吻合度 ${Math.round((d.diff.score || 0) * 100)}%</div>
                      <div class="font-en leading-relaxed">${d.diff.html}</div>
                    </div>
                  `).join('')}
                </div>
              `;
            })()}
            ${st.l3Feedback ? `
              <div class="p-3.5 rounded-xl text-left space-y-2 text-xs" style="background:var(--card);">
                <div class="font-bold" style="color:var(--accent-hover);">🎙️ L3 臨場加戲 · AI 教練回饋</div>
                ${st.l3Feedback.loading ? `
                  <div style="color:var(--muted);">AI 教練正在檢核目標字與語氣契合度...</div>
                ` : `
                  <div><span class="font-semibold" style="color:var(--fg);">🎯 目標字檢核：</span><span style="color:var(--fg-soft);">${C().escapeHtml(st.l3Feedback.target_word_check || '')}</span></div>
                  <div><span class="font-semibold" style="color:var(--fg);">🎭 語氣契合度：</span><span style="color:var(--fg-soft);">${C().escapeHtml(st.l3Feedback.register_check || '')}</span></div>
                  ${st.l3Feedback.native_rewrite ? `
                    <div class="pt-1 border-t border-white/[0.06] flex items-center justify-between gap-2">
                      <div>
                        <span class="font-semibold" style="color:var(--sage);">✨ 母語者道地示範：</span>
                        <span class="font-en font-semibold" style="color:var(--fg);">${C().escapeHtml(st.l3Feedback.native_rewrite)}</span>
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        <button onclick="DTDrama.speakText('${C().escapeAttr(st.l3Feedback.native_rewrite)}', 'B')" class="px-2 py-1 rounded-lg" style="background:var(--elevated);color:var(--fg);" aria-label="播放示範">🔊</button>
                        ${window.DTChunkSRS ? `<button onclick="DTDrama.saveL3RewriteToSRS()" class="btn-press px-2 py-1 rounded-lg text-[11px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">+ 收進複習</button>` : ''}
                      </div>
                    </div>
                  ` : ''}
                `}
              </div>
            ` : ''}
            <div class="flex flex-wrap justify-center gap-2">
              <button onclick="DTDrama.setActingTier('L2'); DTDrama.startActing();" class="btn-press px-3.5 py-2 rounded-xl text-xs font-semibold"
                style="background:var(--accent);color:var(--accent-fg);">升級 L2 再演一次</button>
              <button onclick="DTDrama.flipPerspectiveReplay()" class="btn-press px-3.5 py-2 rounded-xl text-xs font-semibold"
                style="background:var(--accent-soft);color:var(--accent-hover);">🔄 同主題換立場再練一次</button>
              ${ep._isExtension ? `
                <button onclick="DTDrama.openSequelComposer()" class="btn-press px-3.5 py-2 rounded-xl text-xs font-semibold border border-white/10"
                  style="background:var(--elevated);color:var(--accent-hover);">🎬 續拍下一集</button>
              ` : ''}
              <button onclick="DTDrama.startActing()" class="btn-press px-3.5 py-2 rounded-xl text-xs"
                style="background:var(--elevated);color:var(--fg);">重頭開演</button>
            </div>
            ${ep._isExtension && st.showSequelComposer ? renderSequelComposerCard() : ''}
            ${C().renderCoachPicksBox ? C().renderCoachPicksBox(ep.curated_picks, { boxId: 'drama_' + (ep.id || 'cur'), sourceLabel: '微短劇' }) : ''}
          </div>
        ` : `
          ${st.actingIdx === 0 && !st.waitingForUser && st.actingLog.length === 0 ? `
            <div class="p-4 rounded-2xl text-center space-y-2" style="background:var(--elevated);">
              <p class="text-xs font-serif-zh" style="color:var(--muted);">系統會先播 ${C().escapeHtml(spkA.name)} 的台詞，播畢後自動接棒提示你唸出 ${C().escapeHtml(spkB.name)}（Role B）！</p>
              <button onclick="DTDrama.startActing()" class="btn-press px-5 py-2.5 rounded-2xl text-sm font-semibold"
                style="background:var(--accent);color:var(--accent-fg);">🎬 Action！開始對戲</button>
            </div>
          ` : `
            ${isBonus && ep.bonus_improv_line ? `
              <div class="p-3.5 rounded-2xl space-y-1.5" style="background:var(--elevated);border-left:3px solid var(--coral);">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-semibold" style="color:var(--coral);">🔥 L3 臨場加戲 · ${C().escapeHtml(spkA.name)} 突然拋球！</span>
                  <button onclick="DTDrama.replayLastRoleA()" class="px-2 py-0.5 rounded-lg" style="background:var(--card);color:var(--muted);">🔊 重聽</button>
                </div>
                <p class="font-en text-sm font-semibold" style="color:var(--fg);">${C().escapeHtml(ep.bonus_improv_line.en)}</p>
                <p class="font-serif-zh text-xs" style="color:var(--muted);">${C().escapeHtml(ep.bonus_improv_line.zh)}</p>
              </div>
            ` : (prevLine && prevLine.speaker === 'A') || (curLine && curLine.speaker === 'A') ? `
              ${(() => {
                const aLine = (curLine && curLine.speaker === 'A') ? curLine : prevLine;
                return `
                  <div class="p-3.5 rounded-2xl space-y-1" style="background:var(--elevated);border-left:3px solid var(--sage);">
                    <div class="flex items-center justify-between text-xs">
                      <span class="font-semibold" style="color:var(--sage);">${C().escapeHtml(spkA.name)}</span>
                      <button onclick="DTDrama.replayLastRoleA()" class="px-2 py-0.5 rounded-lg inline-flex items-center gap-1" style="background:var(--card);color:var(--muted);">${C().icon('volume', 'w-3 h-3')}<span>重聽</span></button>
                    </div>
                    <p class="font-en text-sm" style="color:var(--fg);">${C().escapeHtml(aLine.en)}</p>
                    <p class="font-serif-zh text-xs" style="color:var(--muted);">${C().escapeHtml(aLine.zh)}</p>
                  </div>
                `;
              })()}
            ` : ''}

            ${st.waitingForUser ? `
              <div class="p-4 rounded-2xl space-y-3" style="background:var(--accent-soft);outline:1.5px solid var(--accent);">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-bold inline-flex items-center gap-1.5" style="color:var(--accent);">${C().icon('mic', 'w-3.5 h-3.5')}<span>輪到你接演 ${C().escapeHtml(spkB.name)}（Role B）</span></span>
                  ${!isBonus && curLine?.beat_zh ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold" style="background:var(--card);color:var(--accent-hover);">🎯 本句目標：${C().escapeHtml(curLine.beat_zh)}</span>` : ''}
                </div>

                ${isBonus ? `
                  <p class="text-xs font-serif-zh" style="color:var(--fg);">即興用 1–2 句自然英文接招，試著塞入至少 1 個上方目標字！</p>
                ` : st.actingTier === 'L1' || st.actingPeek ? `
                  <div class="p-3 rounded-xl space-y-1.5" style="background:var(--card);">
                    ${(curLine?.acting_cue_zh || curLine?.emotion_zh) ? `
                      <div class="text-[11px] font-semibold" style="color:var(--accent-hover);">🎭 情緒提示：${C().escapeHtml(curLine.acting_cue_zh || curLine.emotion_zh)}</div>
                    ` : ''}
                    <p class="font-en text-sm font-semibold leading-relaxed" style="color:var(--fg);">${highlightWordsInText(curLine.en, ep.target_words, ep.bonus_idioms)}</p>
                    <p class="font-serif-zh text-xs" style="color:var(--muted);">${C().escapeHtml(curLine.zh)}</p>
                  </div>
                ` : `
                  <div class="p-3 rounded-xl space-y-1.5" style="background:var(--card);">
                    <div class="text-xs font-serif-zh" style="color:var(--fg);">中文意思：${C().escapeHtml(curLine.zh)}</div>
                    ${curLine.used_target_words?.length ? `<div class="text-xs">必用目標字：${curLine.used_target_words.map(w => `<span class="font-en font-bold mx-0.5" style="color:var(--accent);">${C().escapeHtml(w)}</span>`).join('、')}</div>` : ''}
                    ${curLine.used_target_idioms?.length ? `<div class="text-xs font-semibold" style="color:var(--warning);">🎯 請套用目標慣用語回答：${curLine.used_target_idioms.map(w => `<span class="font-en font-bold mx-0.5">${C().escapeHtml(w)}</span>`).join('、')}</div>` : ''}
                    ${(() => { const m = C().getActiveGrammarMission?.(); return (m && (curLine.has_target_grammar || ep._targetGrammar)) ? `<div class="text-xs font-semibold" style="color:var(--accent-hover);">💡 請套用 [${C().escapeHtml(m.nodeId)} ${C().escapeHtml(m.title)}] 結構回答</div>` : ''; })()}
                    ${curLine.l2_anti_literal_hint ? `<div class="text-[11px] px-2.5 py-1.5 rounded-lg" style="background:var(--elevated);color:var(--fg-soft);">💡 語感加分詞與骨架：${C().escapeHtml(curLine.l2_anti_literal_hint)}</div>` : ''}
                    <button onclick="DTDrama.toggleActingPeek()" class="text-[11px] underline" style="color:var(--muted);">偷看原台詞</button>
                  </div>
                `}

                <button id="btn-acting-mic" onclick="DTDrama.micRoleB()" class="btn-press w-full py-3 rounded-xl text-xs font-bold"
                  style="background:${st.isMicActive ? 'var(--error)' : 'var(--accent)'};color:var(--accent-fg);">${st.isMicActive ? '🔴 錄音中…點擊結束（或放開 Space）' : '🎤 點擊開始錄音（或按住 Space 說話）'}</button>

                <div class="flex gap-2">
                  <input id="acting-input" type="text" placeholder="或直接輸入你的英文台詞..." onkeydown="if(event.key==='Enter') DTDrama.submitRoleBInput()"
                    class="flex-1 rounded-xl px-3 py-2 text-xs font-en outline-none" style="background:var(--card);color:var(--fg);" />
                  <button onclick="DTDrama.submitRoleBInput()" class="btn-press px-3.5 py-2 rounded-xl text-xs font-semibold"
                    style="background:var(--card);color:var(--accent);">送出</button>
                </div>
                ${isBonus ? `<div class="text-right"><button onclick="DTDrama.skipBonusImprov()" class="text-[11px] underline" style="color:var(--muted);">略過加戲直接殺青</button></div>` : ''}
              </div>
            ` : `
              <div class="p-3 rounded-2xl text-center text-xs" style="background:var(--elevated);color:var(--muted);">
                🔊 ${C().escapeHtml(spkA.name)} 正在說台詞，說完將自動輪到你...
              </div>
            `}
          `}
        `}
      </div>
    `;
  }

  function render() {
    const body = document.getElementById('drama-body');
    const modal = document.getElementById('modal-drama');
    if (!body || (modal && modal.classList.contains('hidden'))) return;
    const ep = st.episode;
    const s = C().getState();
    const spec = LEVEL_SPECS[st.selectedLevel] || LEVEL_SPECS.B2;
    const previewTargets = ctx.pickTargetWords(st.selectedLevel);
    const spkA = ep?.speakers?.A || { name: 'Role A', accent_label: '🇺🇸 美國' };
    const spkB = ep?.speakers?.B || { name: 'Role B', accent_label: '🇬🇧 英國' };
    const nextEpNum = (s.sitcomHistory?.length || 0) + 1;
    const recentList = C().getRecentHistory('drama');
    const sitcomRecent = recentList.filter(r => r.data && r.data.mode === 'sitcom');
    const latestSitcomSpk = sitcomRecent[0]?.data?.speakers;
    const sitcomCastLabel = (ep?.mode === 'sitcom' && ep?.speakers?.A?.name && ep?.speakers?.B?.name)
      ? `${ep.speakers.A.name} & ${ep.speakers.B.name}`
      : (latestSitcomSpk?.A?.name && latestSitcomSpk?.B?.name
        ? `${latestSitcomSpk.A.name} & ${latestSitcomSpk.B.name}`
        : '連續劇雙主角');

    const recentHtml = recentList.length ? `
      <hr style="border-color:var(--elevated);" />
      <div id="drama-history-section" class="space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-1 text-[12px]">
          <span class="font-semibold inline-flex items-center gap-1.5" style="color:var(--fg-soft);">
            ${C().icon('history', 'w-3.5 h-3.5')}
            <span>微短劇歷史紀錄（共 ${recentList.length} 集）</span>
          </span>
          <span style="color:var(--muted);">點擊重開 · 已升級音檔 0 額度</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px]">
          ${recentList.map(rec => `
            <div class="rounded-xl bg-white/[0.04] hover:bg-white/[0.07] transition px-3 py-2 flex items-center justify-between gap-2 ${rec.pinned ? 'ring-1 ring-amber-400/35' : ''}">
              <button onclick="DTDrama.loadRecent('${C().escapeAttr(rec.id)}')" class="flex-1 min-w-0 text-left space-y-0.5 py-0.5 hover:opacity-95">
                <div class="flex flex-wrap items-center gap-1.5 text-[11px]" style="color:var(--muted);">
                  <span>${C().escapeHtml(rec.track || '單集')} · ${C().escapeHtml(rec.level || 'B2')}</span>
                  <span class="tabular-nums">${C().escapeHtml(rec.savedAt || '')}</span>
                  ${(rec._isExtension || rec.data?._isExtension || String(rec._sourceLabel || rec.data?._sourceLabel || '').startsWith('延伸微短劇')) ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:rgba(167,139,250,0.2);color:var(--accent-hover);">🔗 延伸微短劇${rec.data?._extEp ? ` · EP ${rec.data._extEp}` : ''}</span>` : ''}
                  ${rec.hasAudio ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:var(--success-bg);color:var(--success);">真人音質</span>` : ''}
                </div>
                <div class="font-semibold truncate" style="color:var(--fg);">${C().escapeHtml(rec.title)}</div>
              </button>
              <div class="flex items-center gap-0.5 shrink-0">
                <button onclick="DTDrama.togglePinRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-9 grid place-items-center rounded-xl"
                  style="color:${rec.pinned ? 'var(--warning)' : 'var(--muted)'};" title="${rec.pinned ? '取消置頂' : '置頂保留'}" aria-label="${rec.pinned ? '取消置頂' : '置頂保留'}">
                  ${rec.pinned ? C().icon('starFilled', 'w-4 h-4') : C().icon('star', 'w-4 h-4')}
                </button>
                <button onclick="DTDrama.deleteRecent('${C().escapeAttr(rec.id)}')" class="btn-press size-9 grid place-items-center rounded-xl"
                  style="color:var(--muted);" title="刪除此紀錄" aria-label="刪除此紀錄">${C().icon('trash', 'w-4 h-4')}</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';

    const playedSitcomCount = s.sitcomHistory?.length || 0;
    const isCondOpen = !ep || Boolean(st.condExpanded[st.dramaMode]) || st.isGenerating;
    const primaryOnPlayer = Boolean(ep) && !isCondOpen;
    const currentSceneLabel = (SCENE_TAGS.find(sc => sc.id === st.selectedScene) || SCENE_TAGS[0]).label;
    const collapsedSummary = st.dramaMode === 'single'
      ? `${currentSceneLabel} · ${st.selectedLevel} · ${previewTargets.length}字`
      : `${sitcomCastLabel} · 第 ${playedSitcomCount > 0 ? playedSitcomCount : 1} 集`;

    const waitingCardHtml = st.isGenerating ? `
      <div class="rounded-2xl p-3.5 space-y-2.5 border border-white/[0.08]" style="background:var(--elevated);">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-2 h-2 rounded-full animate-pulse shrink-0" style="background:var(--accent);"></span>
            <span id="drama-gen-wait-text" class="text-xs font-medium truncate" style="color:var(--fg);">${C().escapeHtml(C().getWaitingStageText(st.genElapsedSec, 'drama'))}</span>
          </div>
          <span id="drama-gen-elapsed" class="text-xs font-mono tabular-nums shrink-0" style="color:var(--muted);">${st.genElapsedSec}s</span>
        </div>
        <div class="flex items-center justify-end">
          <button onclick="DTDrama.cancelGeneration()" class="btn-press h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1]" style="color:var(--fg-soft);">
            ${C().icon('close', 'w-3.5 h-3.5')}
            <span>取消生成</span>
          </button>
        </div>
      </div>
    ` : '';

    body.innerHTML = `
      <div class="space-y-4">
        <div class="grid grid-cols-2 gap-1 p-1 rounded-2xl" style="background:var(--elevated);">
          <button onclick="DTDrama.setDramaMode('sitcom')" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold transition-colors truncate"
            style="background:${st.dramaMode === 'sitcom' ? 'var(--card)' : 'transparent'};color:${st.dramaMode === 'sitcom' ? 'var(--fg)' : 'var(--muted)'};box-shadow:${st.dramaMode === 'sitcom' ? '0 1px 2px rgba(0,0,0,0.35)' : 'none'};">
            連續劇 · 已播 ${playedSitcomCount} 集
          </button>
          <button onclick="DTDrama.setDramaMode('single')" class="btn-press h-9 px-3 rounded-xl text-xs font-semibold transition-colors truncate"
            style="background:${st.dramaMode === 'single' ? 'var(--card)' : 'transparent'};color:${st.dramaMode === 'single' ? 'var(--fg)' : 'var(--muted)'};box-shadow:${st.dramaMode === 'single' ? '0 1px 2px rgba(0,0,0,0.35)' : 'none'};">
            單集快刷
          </button>
        </div>

        ${!isCondOpen ? `
          <button onclick="DTDrama.toggleCondExpanded()" class="btn-press w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left border border-white/[0.06]"
            style="background:var(--elevated);">
            <span class="text-xs font-medium truncate" style="color:var(--fg-soft);">${C().escapeHtml(collapsedSummary)}</span>
            <span class="text-xs font-semibold inline-flex items-center gap-1 shrink-0" style="color:var(--accent-hover);">
              <span>${st.dramaMode === 'single' ? '換主題' : '寫下一集'}</span>
              ${C().icon('chevronDown', 'w-3.5 h-3.5')}
            </span>
          </button>
        ` : `
          <div class="rounded-2xl p-3.5 space-y-3 border border-white/[0.06]" style="background:rgba(28, 28, 40, 0.55);">
            ${ep ? `
              <div class="flex items-center justify-between gap-2 pb-1 border-b border-white/[0.06]">
                <span class="text-[11px] font-medium" style="color:var(--muted);">${st.dramaMode === 'single' ? '設定新單集條件' : '設定下一集條件'}</span>
                <button onclick="DTDrama.toggleCondExpanded()" class="btn-press text-[11px] font-semibold inline-flex items-center gap-1" style="color:var(--muted);">
                  <span>收合</span>
                  ${C().icon('chevronUp', 'w-3.5 h-3.5')}
                </button>
              </div>
            ` : ''}

            ${st.dramaMode === 'single' ? `
              <div class="grid grid-cols-2 gap-2">
                ${SCENE_TAGS.map(sc => `
                  <button onclick="DTDrama.setScene('${C().escapeAttr(sc.id)}')" class="btn-press h-10 px-3 rounded-xl text-xs font-medium text-center truncate"
                    style="${st.selectedScene === sc.id ? 'background:var(--accent-soft);color:var(--accent-hover);box-shadow:inset 0 0 0 1px rgba(167,139,250,0.45);' : 'background:var(--elevated);color:var(--fg-soft);'}">
                    ${C().escapeHtml(sc.label)}
                  </button>
                `).join('')}
              </div>
            ` : `
              <div class="p-3 rounded-xl space-y-2" style="background:var(--elevated);">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-semibold" style="color:var(--accent-hover);">${C().escapeHtml(sitcomCastLabel)} · 季播記憶（保留近 3 集）</span>
                  <button onclick="DTDrama.resetSeason()" class="btn-press px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1" style="background:var(--card);color:var(--muted);">
                    ${C().icon('refresh', 'w-3 h-3')}
                    <span>新一季</span>
                  </button>
                </div>
                ${s.sitcomHistory && s.sitcomHistory.length ? `
                  <ul class="space-y-1 text-[11px] font-serif-zh" style="color:var(--muted);">
                    ${s.sitcomHistory.map((h, i) => `<li>• 前情 ${i + 1}：${C().escapeHtml(h)}</li>`).join('')}
                  </ul>
                ` : `<p class="text-[11px] font-serif-zh" style="color:var(--muted);">尚無前情紀錄，點下方生成按鈕開播第 1 集。</p>`}
                ${sitcomRecent.length ? `
                  <div class="pt-1.5 border-t border-white/[0.06] flex flex-wrap items-center gap-1.5">
                    <span class="text-[11px]" style="color:var(--muted);">切換舊集數：</span>
                    ${sitcomRecent.slice(0, 4).map(rec => `
                      <button onclick="DTDrama.loadRecent('${C().escapeAttr(rec.id)}')" class="btn-press px-2 py-0.5 rounded-md text-[11px] bg-white/[0.06] hover:bg-white/[0.1] truncate max-w-[140px]" style="color:var(--fg-soft);">
                        ${C().escapeHtml(rec.title)}
                      </button>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
            `}

            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-1.5">
                <span style="color:var(--muted);">難度：</span>
                ${['A2+', 'B1', 'B2', 'C1'].map(lv => `
                  <button onclick="DTDrama.setLevel('${lv}')" class="btn-press h-8 px-2.5 sm:px-3 rounded-xl font-mono font-semibold whitespace-nowrap"
                    style="${st.selectedLevel === lv ? 'background:var(--accent-soft);color:var(--accent-hover);box-shadow:inset 0 0 0 1px rgba(167,139,250,0.45);' : 'background:var(--elevated);color:var(--muted);'}">${lv}</button>
                `).join('')}
                <span class="text-[11px] ml-1" style="color:var(--muted);">${spec.wordCount}字 · ${spec.turns}回合</span>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span style="color:var(--muted);">本集目標字（點擊單字可替換）：</span>
                <button onclick="DTDrama.rerollTargetWords()" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/[0.05] hover:bg-white/[0.09] inline-flex items-center gap-1"
                  style="color:var(--accent-hover);">
                  ${C().icon('shuffle', 'w-3 h-3')}
                  <span>換一批</span>
                </button>
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${previewTargets.map((w, idx) => `
                  <button onclick="DTDrama.swapTargetWord(${idx})" title="點擊替換「${C().escapeAttr(w.word)}」"
                    class="btn-press px-2.5 py-1 rounded-full text-xs font-en font-semibold bg-white/[0.06] hover:bg-violet-400/15 inline-flex items-center gap-1"
                    style="color:var(--fg);">
                    <span>${C().escapeHtml(w.word)}</span>
                    ${C().icon('refresh', 'w-3 h-3 opacity-60')}
                  </button>
                `).join('')}
              </div>
            </div>

            ${C().renderDiversityControls ? C().renderDiversityControls('drama') : ''}

            ${st.genError ? C().renderApiErrorBanner(st.genError, {
              onRetry: 'DTDrama.generateEpisode()',
              onHistory: recentList.length ? 'DTDrama.scrollToHistory()' : ''
            }) : ''}

            ${st.isGenerating ? waitingCardHtml : `
              <button id="btn-gen-drama" onclick="DTDrama.generateEpisode()" ${st.isGenerating ? 'disabled' : ''}
                class="btn-press w-full h-11 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                style="background:var(--accent);color:var(--accent-fg);">
                ${C().icon('sparkles', 'w-4 h-4')}
                <span>${st.dramaMode === 'sitcom' ? `生成第 ${nextEpNum} 集` : '生成獨立短劇'}</span>
              </button>
            `}
          </div>
        `}

        ${ep ? `
          <hr style="border-color:var(--elevated);" />

          <div class="space-y-3">
            ${C().renderGrammarMissionBar ? C().renderGrammarMissionBar('DTDrama.clearGrammarMission()') : ''}
            <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div class="min-w-0 sm:flex-1">
                <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h4 class="font-en text-base font-bold leading-snug" style="color:var(--fg);">${C().escapeHtml(ep.episode_title)}</h4>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap"
                    style="background:var(--accent-soft);color:var(--accent-hover);">
                    ${ep.mode === 'sitcom' && ep._epNum ? `EP ${ep._epNum}` : (ep._scene ? C().escapeHtml(ep._scene) : 'AI 短劇')}${ep._level ? ` · ${C().escapeHtml(ep._level)}` : ''}
                  </span>
                  ${ep.register_tone ? `<span class="text-[11px] font-medium" style="color:var(--muted);">${C().escapeHtml(ep.register_tone)}</span>` : ''}
                  ${C().renderFallbackBadge?.(ep) || ''}
                </div>
                ${(st.externalConfig || ep._externalSource || ep._isExtension) ? `
                  <div class="mt-1.5 px-2.5 py-1.5 rounded-xl flex flex-wrap items-center justify-between gap-2 text-[11px]"
                    style="background:var(--accent-soft);border:1px solid rgba(167,139,250,0.3);">
                    <span style="color:var(--accent-hover);">${(ep._isExtension || st.externalConfig?.isExtension || String(ep._sourceLabel || '').startsWith('延伸微短劇')) ? `🔗 延伸微短劇${ep._extEp ? ` · EP ${ep._extEp}` : ''}（來源：《${C().escapeHtml(ep._sourceTitle || st.externalConfig?.sourceTitle || ep._externalSource || '')}》）` : `🎯 特訓模式（來源：${C().escapeHtml(st.externalConfig?.sourceLabel || ep._externalSource)}）`}</span>
                    <button onclick="DTDrama.clearExternalConfig()" class="px-2 py-0.5 rounded-lg font-semibold hover:opacity-90"
                      style="background:var(--card);color:var(--fg);">切回日常隨機詞庫</button>
                  </div>
                ` : ''}
                <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1.5 text-[11px]" style="color:var(--muted);">
                  <span>A: ${C().escapeHtml(spkA.name)} (${C().escapeHtml(spkA.accent_label || '美國')})</span>
                  <span>·</span>
                  <span>B (你演): ${C().escapeHtml(spkB.name)} (${C().escapeHtml(spkB.accent_label || '英國')})</span>
                </div>
                ${(() => {
                  const brief = ep._scene_brief || (ep._scene_card ? [ep._scene_card.relationship, ep._scene_card.friction_or_goal].filter(Boolean).join(' ｜ ') : '');
                  return brief ? `<div class="mt-2 px-2.5 py-1.5 rounded-lg text-[11px] leading-relaxed" style="background:var(--elevated);color:var(--muted);">🎭 ${C().escapeHtml(brief)}</div>` : '';
                })()}
              </div>
              <div class="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl shrink-0 w-full sm:w-auto" style="background:var(--elevated);">
                <button onclick="DTDrama.setPracticeMode('broadcast')" class="btn-press px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  style="background:${st.practiceMode === 'broadcast' ? 'var(--accent-soft)' : 'transparent'};color:${st.practiceMode === 'broadcast' ? 'var(--accent-hover)' : 'var(--muted)'};">
                  ${C().icon('volume', 'w-3.5 h-3.5')}
                  <span>廣播模式</span>
                </button>
                <button onclick="DTDrama.setPracticeMode('acting')" class="btn-press px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  style="background:${st.practiceMode === 'acting' ? 'var(--accent-soft)' : 'transparent'};color:${st.practiceMode === 'acting' ? 'var(--accent-hover)' : 'var(--muted)'};">
                  ${C().icon('mic', 'w-3.5 h-3.5')}
                  <span>演戲模式</span>
                </button>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-1.5">
              ${(ep.target_words && ep.target_words.length) ? `
                <span class="text-[11px]" style="color:var(--muted);">🎯 目標單字：</span>
                ${ep.target_words.map(tw => {
                  const hit = st.hitTargetWords.has(tw);
                  return `<span class="px-2.5 py-0.5 rounded-full text-xs font-en font-semibold transition-all inline-flex items-center gap-1"
                    style="background:${hit ? 'var(--success-bg)' : 'var(--elevated)'};color:${hit ? 'var(--success)' : 'var(--accent)'};outline:${hit ? '1px solid var(--success)' : 'none'};">
                    ${hit ? C().icon('check', 'w-3 h-3') : ''}${C().escapeHtml(tw)}
                  </span>`;
                }).join('')}
              ` : ''}
              ${ep._targetGrammar ? `
                <span class="text-[11px]" style="color:var(--muted);">🎯 目標文法：</span>
                <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold inline-flex items-center gap-1"
                  style="background:var(--accent-soft);color:var(--accent-hover);">
                  ${C().escapeHtml(ep._targetGrammar)}
                </span>
              ` : ''}
              ${(ep.target_idioms && ep.target_idioms.length) ? `
                <span class="text-[11px] ml-1" style="color:var(--muted);">🎯 目標慣用語：</span>
                ${ep.target_idioms.map(ti => {
                  const hit = st.hitTargetIdioms.has(ti);
                  return `<span class="px-2.5 py-0.5 rounded-full text-xs font-en font-semibold transition-all inline-flex items-center gap-1"
                    style="background:${hit ? 'var(--success-bg)' : 'var(--warning-bg)'};color:${hit ? 'var(--success)' : 'var(--warning)'};outline:${hit ? '1px solid var(--success)' : 'none'};">
                    ${hit ? C().icon('check', 'w-3 h-3') : ''}${C().escapeHtml(ti)}
                  </span>`;
                }).join('')}
              ` : ''}
              ${(() => {
                const ciPhrase = ep.core_idiom?.phrase || ep.bonus_idioms?.[0]?.phrase || '';
                if (!ciPhrase) return '';
                const saved = C().hasIdiomVaultItem?.(ciPhrase);
                return `<button onclick="DTDrama.saveCoreIdiomToVault()" class="btn-press px-2.5 py-0.5 rounded-full text-[11px] font-semibold sm:ml-auto" style="${saved ? 'background:var(--success-bg);color:var(--success);' : 'background:var(--warning-bg);color:var(--warning);'}">${saved ? `✓ 已收語塊 (${C().escapeHtml(ciPhrase)})` : `+ 收藏至口語語塊：${C().escapeHtml(ciPhrase)}`}</button>`;
              })()}
            </div>

            ${st.activeBonusIdiom ? (C().renderVocabCard ? C().renderVocabCard({
              word: st.activeBonusIdiom.phrase,
              pos: 'idiom',
              level: ep._level || 'B2',
              zh_def: st.activeBonusIdiom.nuance_zh || '',
              register_contrast: st.activeBonusIdiom.plain_alt ? `普通平替：${st.activeBonusIdiom.plain_alt}` : '',
              collocation_chunk: st.activeBonusIdiom.collocation_chunk || ''
            }, {
              compact: true,
              headerRightHtml: `<button onclick="DTDrama.closeBonusPopover()" class="px-2 py-0.5 rounded-lg text-[11px] shrink-0" style="background:var(--elevated);color:var(--muted);">關閉</button>`
            }) : `
              <div class="p-3 rounded-xl flex items-start justify-between gap-2 text-xs"
                style="background:var(--elevated);border:1px solid rgba(251,191,36,0.35);">
                <div class="space-y-1">
                  <div class="font-en font-bold text-amber-300">✨ 順便偷學：${C().escapeHtml(st.activeBonusIdiom.phrase)}</div>
                  <div class="font-serif-zh" style="color:var(--fg);">${C().escapeHtml(st.activeBonusIdiom.nuance_zh || '')}</div>
                </div>
                <button onclick="DTDrama.closeBonusPopover()" class="px-2 py-0.5 rounded-lg text-[11px] shrink-0" style="background:var(--card);color:var(--muted);">關閉</button>
              </div>
            `) : ''}

            ${st.practiceMode === 'broadcast' ? renderBroadcastView(spkA, spkB, primaryOnPlayer) : renderActingView(spkA, spkB)}
          </div>
        ` : ''}
        ${recentHtml}
      </div>
    `;
  }

  return {
    highlightWordsInText,
    renderDramaUpgradeBtn,
    renderBroadcastView,
    renderActingView,
    renderSequelComposerCard,
    render
  };
};
