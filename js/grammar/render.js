/* ============================================================================
   Dual-Track English OS — Grammar Lab Renderer (Map / Drill / Surgery / Radar)
   ============================================================================ */
window.__DTGrammarModules = window.__DTGrammarModules || {};

window.__DTGrammarModules.render = function createGrammarRender(ctx) {
  const { C, D, st, LESSONS } = ctx;

  function renderDailyPackDrillsSection() {
    if (!Array.isArray(st.dailyPackDrills) || !st.dailyPackDrills.length) return '';
    return `
      <div class="v5-elevated p-4 space-y-3 border border-purple-400/25">
        <div class="flex items-center justify-between gap-2">
          <div class="text-xs font-bold" style="color:var(--accent-hover);">📌 今日教材連動改錯實戰（${st.dailyPackDrills.length} 個文法節點）</div>
          <span class="text-[10.5px]" style="color:var(--muted);">與今日精讀／精聽／微短劇同步</span>
        </div>
        ${st.dailyPackDrills.map((gd, gi) => `
          <div class="p-3 rounded-xl space-y-2.5 text-xs" style="background:var(--card);">
            <div class="flex flex-wrap items-center justify-between gap-1.5">
              <div class="flex items-center gap-1.5">
                <span class="px-2 py-0.5 rounded font-mono font-bold text-[11px]" style="background:var(--accent-soft);color:var(--accent-hover);">${C().escapeHtml(gd.grammar_id)}</span>
                <strong style="color:var(--fg);">${C().escapeHtml(gd.mnemonic_zh || '')}</strong>
              </div>
              ${(gd.linked_refs || []).slice(0, 1).map(ref => `
                <button type="button" onclick="DTGrammar.jumpToLinkedRef('${C().escapeAttr(ref.module || 'reading')}', ${Number(ref.index || 0)})" class="text-[11px] underline" style="color:var(--accent-hover);">跳回今日原句 →</button>
              `).join('')}
            </div>
            <div class="font-zh text-[11.5px]" style="color:var(--muted);">${C().escapeHtml(gd.logic_zh || '')}</div>
            <div class="space-y-2">
              ${(gd.items || []).map((it, ii) => {
                const key = `${gi}_${ii}`;
                const res = st.dailyDrillResults[key];
                if (it.type === 'choose') {
                  return `
                    <div class="p-2.5 rounded-lg space-y-1.5" style="background:var(--elevated);">
                      <div class="font-en" style="color:var(--fg);">${C().escapeHtml(it.stem_en)}</div>
                      <div class="grid grid-cols-2 gap-1.5">
                        ${(it.options || []).map((opt, oi) => `
                          <button type="button" onclick="DTGrammar.submitDailyDrillChoose(${gi}, ${ii}, ${oi})" class="px-2.5 py-1.5 rounded-lg text-left font-en text-[11.5px]"
                            style="background:${res ? (oi === it.answerIndex ? 'rgba(52,211,153,0.18)' : (res.picked === oi ? 'rgba(248,113,113,0.18)' : 'var(--card)')) : 'var(--card)'};color:var(--fg);">
                            ${String.fromCharCode(65 + oi)}. ${C().escapeHtml(opt)}
                          </button>
                        `).join('')}
                      </div>
                      ${res ? `<div class="font-zh text-[11px]" style="color:${res.ok ? 'var(--ok)' : 'var(--warning)'};">${res.ok ? '✓ 答對！' : '✗ 解析：'}${C().escapeHtml(it.why_zh || '')}</div>` : ''}
                    </div>
                  `;
                }
                const promptText = it.type === 'fix' ? `✗ 找出並修正：${it.wrong_en}` : `改寫（${it.target_pattern}）：${it.source_en}`;
                const expected = it.type === 'fix' ? it.correct_en : it.answer_en;
                return `
                  <div class="p-2.5 rounded-lg space-y-1.5" style="background:var(--elevated);">
                    <div class="font-en" style="color:${it.type === 'fix' ? 'var(--danger)' : 'var(--fg)'};">${C().escapeHtml(promptText)}</div>
                    <div class="flex gap-1.5">
                      <input id="gd-inp-${key}" type="text" value="${C().escapeAttr(st.dailyDrillAnswers[key] || '')}" placeholder="輸入修正後的正確句子..."
                        onkeydown="if(event.key==='Enter') DTGrammar.submitDailyDrillText(${gi}, ${ii})"
                        class="flex-1 rounded-lg px-2.5 py-1.5 font-en text-xs outline-none" style="background:var(--card);color:var(--fg);" />
                      <button type="button" onclick="DTGrammar.submitDailyDrillText(${gi}, ${ii})" class="px-3 py-1 rounded-lg font-semibold text-xs" style="background:var(--accent);color:var(--accent-fg);">檢查</button>
                    </div>
                    ${res ? `
                      <div class="text-[11px] space-y-0.5">
                        <div style="color:${res.ok ? 'var(--ok)' : 'var(--warning)'};">${res.ok ? '✓ 正確！' : '參考寫法：'}<span class="font-en">${C().escapeHtml(expected)}</span></div>
                        ${it.why_zh ? `<div class="font-zh" style="color:var(--muted);">${C().escapeHtml(it.why_zh)}</div>` : ''}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function render() {
    const body = document.getElementById('grammar-lab-body');
    if (!body) return;
    const tags = D().GRAMMAR_TAGS || Object.keys(LESSONS);

    const aiBannerHtml = `
      ${st.aiError ? C().renderApiErrorBanner(st.aiError, { onRetry: 'DTGrammar.retryLastAI()' }) : ''}
      ${st.isGeneratingAI ? `
        <div class="rounded-xl p-3 flex items-center justify-between gap-2 border border-white/[0.08]" style="background:var(--elevated);">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2 h-2 rounded-full animate-pulse shrink-0" style="background:var(--accent);"></span>
            <span class="text-xs font-medium truncate" style="color:var(--fg);">正在生成文法練習與解析...</span>
          </div>
          <button onclick="DTGrammar.cancelAI()" class="btn-press h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-white/[0.06] hover:bg-white/[0.1] shrink-0" style="color:var(--fg-soft);">取消</button>
        </div>
      ` : ''}
    `;

    const masterNodes = C().GRAMMAR_MASTER_NODES || [];
    const totalNodesCount = (C().ALL_GRAMMAR_NODES || masterNodes).length || 30;
    const tabsHtml = `
      <div class="grid grid-cols-4 gap-1 p-1 rounded-2xl border text-xs" style="background:var(--elevated);border-color:var(--border);">
        ${[
          { id: 'map', lbl: `${totalNodesCount}節點總地圖` },
          { id: 'drill', lbl: '專項秒殺' },
          { id: 'surgery', lbl: '手術/合併' },
          { id: 'radar', lbl: '弱點雷達' }
        ].map(t => `
          <button onclick="DTGrammar.setTab('${t.id}')" class="btn-press py-2 px-1 rounded-xl font-semibold truncate"
            style="${st.activeTab === t.id ? 'background:var(--accent);color:var(--accent-fg);' : 'color:var(--muted);'}">${t.lbl}</button>
        `).join('')}
      </div>
      ${aiBannerHtml}
    `;

    let contentHtml = '';

    if (st.activeTab === 'map') {
      const nodes = masterNodes;
      const mapState = C().getGrammarMapState ? C().getGrammarMapState() : {};
      const sum = C().getGrammarMapSummary ? C().getGrammarMapSummary() : { total: nodes.length || 27, output: 0, input: 0, concept: 0, unseen: nodes.length || 27, blindspot: 0 };

      const filteredNodes = nodes.filter(n => {
        const ns = mapState[n.id] || { status: 'unseen', blindspot: false };
        if (st.mapFilter === 'lv1') return n.level === 1;
        if (st.mapFilter === 'toeic') return n.isToeic;
        if (st.mapFilter === 'ielts') return n.isIelts;
        if (st.mapFilter === 'blindspot') return Boolean(ns.blindspot);
        return true;
      });

      const activeNode = nodes.find(n => n.id === st.selectedNodeId) || filteredNodes[0] || nodes[0];
      const activeSt = activeNode && C().getGrammarNodeState ? C().getGrammarNodeState(activeNode.id) : { status: 'unseen', inputCount: 0, outputCount: 0, blindspot: false };
      const qState = activeNode ? st.nodeQuizState[activeNode.id] : null;

      const levels = [
        { lv: 1, title: 'Lv.1 英文總文法句型（G01–G08）' },
        { lv: 2, title: 'Lv.2 多益精準考點（G09–G16, G25）' },
        { lv: 3, title: 'Lv.3 雅思高分結構（G17–G24, G26–G27）' }
      ];

      const gridHtml = levels.map(sec => {
        const list = filteredNodes.filter(n => n.level === sec.lv);
        if (!list.length) return '';
        return `
          <div class="space-y-2">
            <div class="text-[11px] font-bold tracking-wide" style="color:var(--muted);">${sec.title}</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              ${list.map(n => {
                const ns = mapState[n.id] || { status: 'unseen', blindspot: false };
                const isSel = activeNode && activeNode.id === n.id;
                let ledCls = 'bg-white/15';
                let stLbl = '未解鎖';
                if (ns.blindspot) { ledCls = 'bg-rose-500 animate-pulse'; stLbl = '🔥 盲區'; }
                else if (ns.status === 'output') { ledCls = 'bg-emerald-400'; stLbl = '已內化'; }
                else if (ns.status === 'input') { ledCls = 'bg-purple-400'; stLbl = '實戰中'; }
                else if (ns.status === 'concept') { ledCls = 'bg-sky-400'; stLbl = '概念'; }
                const cardStyle = isSel
                  ? 'background:rgba(139,92,246,0.14);border:1px solid rgba(139,92,246,0.45);box-shadow:0 0 18px rgba(139,92,246,0.16);'
                  : 'background:var(--elevated);border:1px solid rgba(255,255,255,0.06);';
                return `
                  <button type="button" onclick="DTGrammar.selectMapNode('${n.id}')"
                          class="btn-press text-left rounded-xl p-2.5 space-y-1.5 transition-all hover:bg-white/[0.04]"
                          style="${cardStyle}">
                    <div class="flex items-center justify-between gap-1.5">
                      <div class="flex items-center gap-1.5">
                        <span class="w-2 h-2 rounded-full shrink-0 ${ledCls}"></span>
                        <span class="text-[10.5px] font-bold font-mono" style="color:${isSel ? 'var(--accent-hover)' : 'var(--muted)'};">${n.id}</span>
                      </div>
                      <div class="flex items-center gap-1">
                        ${n.examTags.slice(0, 1).map(t => `<span class="text-[9.5px] px-1.5 py-0.5 rounded-full" style="background:rgba(255,255,255,0.06);color:var(--fg-soft);">${C().escapeHtml(t)}</span>`).join('')}
                        <span class="text-[9.5px]" style="color:${ns.blindspot ? '#fda4af' : 'var(--muted)'};">${stLbl}</span>
                      </div>
                    </div>
                    <div class="text-xs font-semibold leading-snug font-zh truncate" style="color:var(--fg);">${C().escapeHtml(n.title)}</div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('') || `<div class="v5-elevated p-6 text-center text-xs" style="color:var(--muted);">目前篩選條件下無文法節點（${st.mapFilter === 'blindspot' ? '太棒了，目前沒有實戰盲區！' : '請切換其他篩選'}）</div>`;

      const enrich = ctx.getNodeEnrichment(activeNode);
      const cp = enrich.contrastPair;
      const diagPanelHtml = activeNode ? `
        <div class="v5-elevated p-4 space-y-3 sticky top-0">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5 text-[11px] mb-1">
                <span class="px-2 py-0.5 rounded-full font-bold" style="background:var(--accent-soft);color:var(--accent-hover);">${activeNode.id} · ${C().escapeHtml(activeNode.levelLabel)}</span>
                ${activeNode.examTags.slice(0, 2).map(t => `<span class="px-2 py-0.5 rounded-full" style="background:var(--card);color:var(--fg-soft);">${C().escapeHtml(t)}</span>`).join('')}
                ${activeSt.blindspot ? `<span class="px-2 py-0.5 rounded-full font-semibold" style="background:rgba(248,113,113,0.16);color:var(--error);">🔥 實戰盲區</span>` : ''}
              </div>
              <h4 class="text-base font-bold font-zh" style="color:var(--fg);">${C().escapeHtml(activeNode.title)}</h4>
            </div>
            <button type="button" onclick="DTGrammar.generateAINodeRefresh('${activeNode.id}')" ${st.isGeneratingAI ? 'disabled' : ''}
              class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
              style="background:var(--accent-soft);color:var(--accent-hover);">
              ${C().icon('sparkles', 'w-3 h-3')}<span>AI 換新例句</span>
            </button>
          </div>

          <div class="rounded-xl p-2.5 space-y-1 text-xs" style="background:var(--card);border:1px solid var(--border);">
            <div class="font-en font-semibold" style="color:var(--accent-hover);">公式：${C().escapeHtml(activeNode.formula)}</div>
            <div class="font-zh text-[11.5px] leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(activeNode.logicZh)}</div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div class="p-2.5 rounded-xl space-y-1" style="background:var(--info-bg);">
              <div class="font-bold text-[11px]" style="color:var(--info);">TOEIC 3 秒秒殺眼</div>
              <div class="leading-relaxed text-[11.5px]" style="color:var(--fg-soft);">${C().escapeHtml(enrich.toeicEye)}</div>
            </div>
            <div class="p-2.5 rounded-xl space-y-1" style="background:var(--success-bg);">
              <div class="font-bold text-[11px]" style="color:var(--success);">IELTS / 口說高分升級</div>
              <div class="leading-relaxed font-en text-[11.5px]" style="color:var(--fg-soft);">${C().escapeHtml(enrich.ieltsUpgrade)}</div>
            </div>
          </div>

          <div class="p-2.5 rounded-xl text-xs space-y-1" style="background:var(--error-bg);">
            <div class="font-en text-[11.5px]" style="color:var(--error);">❌ ${C().escapeHtml(activeNode.wrongEn)}</div>
            <div class="font-en text-[11.5px] font-medium" style="color:var(--success);">✅ ${C().escapeHtml(activeNode.rightEn)}</div>
            <div class="pt-1 border-t border-white/[0.08] font-zh text-[11px]" style="color:var(--warning);">💡 中式思維盲點：${C().escapeHtml(enrich.chinglishBlindspot)}</div>
          </div>

          ${cp ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div class="p-2.5 rounded-xl space-y-1 border" style="background:var(--card);border-color:rgba(111,198,255,0.22);">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[10.5px] font-semibold" style="color:var(--info);">${C().escapeHtml(cp.labelA)}</span>
                  <button type="button" onclick="DTGrammar.speakExample('${C().escapeAttr(cp.enA)}')" class="px-1 py-0.5 rounded" style="color:var(--accent);" aria-label="朗讀">${C().icon('volume', 'w-3 h-3')}</button>
                </div>
                <div class="font-en text-[11.5px]" style="color:var(--fg);">${C().escapeHtml(cp.enA)}</div>
                <div class="font-zh text-[10.5px]" style="color:var(--muted);">${C().escapeHtml(cp.zhA)}</div>
              </div>
              <div class="p-2.5 rounded-xl space-y-1 border" style="background:var(--card);border-color:rgba(74,222,128,0.22);">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[10.5px] font-semibold" style="color:var(--success);">${C().escapeHtml(cp.labelB)}</span>
                  <button type="button" onclick="DTGrammar.speakExample('${C().escapeAttr(cp.enB)}')" class="px-1 py-0.5 rounded" style="color:var(--accent);" aria-label="朗讀">${C().icon('volume', 'w-3 h-3')}</button>
                </div>
                <div class="font-en text-[11.5px]" style="color:var(--fg);">${C().escapeHtml(cp.enB)}</div>
                <div class="font-zh text-[10.5px]" style="color:var(--muted);">${C().escapeHtml(cp.zhB)}</div>
              </div>
            </div>
          ` : ''}

          ${activeNode.quiz ? `
            <div class="rounded-xl p-2.5 space-y-2 text-xs" style="background:var(--card);border:1px solid var(--border);">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-[11px]" style="color:var(--fg);">⚡ 即時微檢核</span>
                <button type="button" onclick="DTGrammar.open('drill', '${activeNode.id}')" class="btn-press px-2 py-0.5 rounded-lg text-[10.5px] font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">專項刷題 →</button>
              </div>
              <div class="font-en text-[11.5px] leading-relaxed" style="color:var(--fg-soft);">${C().escapeHtml(activeNode.quiz.q)}</div>
              <div class="grid grid-cols-2 gap-1.5">
                ${activeNode.quiz.opts.map(opt => {
                  const answered = Boolean(qState);
                  const isPicked = qState?.picked === opt;
                  const isAns = opt === activeNode.quiz.ans;
                  let optSty = 'background:var(--elevated);color:var(--fg-soft);border:1px solid var(--border);';
                  if (answered) {
                    if (isAns) optSty = 'background:var(--success-bg);color:var(--success);border:1px solid var(--success);';
                    else if (isPicked) optSty = 'background:var(--error-bg);color:var(--error);border:1px solid var(--error);';
                  }
                  return `<button type="button" onclick="DTGrammar.answerMapNodeQuiz('${activeNode.id}','${C().escapeAttr(opt)}')" class="btn-press py-1 px-2 rounded-lg font-en text-left text-[11.5px] font-medium" style="${optSty}">${C().escapeHtml(opt)}</button>`;
                }).join('')}
              </div>
              ${qState ? `<div class="text-[11px] font-zh" style="color:${qState.correct ? 'var(--success)' : 'var(--error)'};">${qState.correct ? '✓ 答對！' : '✕ 答錯（已標記盲區）。'}${C().escapeHtml(activeNode.quiz.tip)}</div>` : ''}
            </div>
          ` : ''}

          <div class="rounded-xl p-2.5 space-y-2" style="background:rgba(139,92,246,0.08);border:1px solid rgba(139,92,246,0.28);">
            <div class="text-xs font-bold" style="color:var(--accent-hover);">🚀 帶著這個文法去實戰</div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              <button type="button" onclick="DTGrammar.launchMissionToModule('${activeNode.id}','reading')" class="btn-press py-2 px-2 rounded-xl text-[11px] font-semibold text-center" style="background:var(--card);color:var(--fg);border:1px solid var(--border);">📖 去精讀感受</button>
              <button type="button" onclick="DTGrammar.launchMissionToModule('${activeNode.id}','listening')" class="btn-press py-2 px-2 rounded-xl text-[11px] font-semibold text-center" style="background:var(--card);color:var(--fg);border:1px solid var(--border);">🎧 去精聽感受</button>
              <button type="button" onclick="DTGrammar.launchMissionToModule('${activeNode.id}','drama')" class="btn-press py-2 px-2 rounded-xl text-[11px] font-semibold text-center" style="background:var(--accent);color:var(--accent-fg);">🎭 微短劇開口用</button>
            </div>
          </div>
        </div>
      ` : '';

      const microNodes = C().MICRO_TRAP_NODES || [];
      const errEntries = (C().getErrorLog?.()?.entries) || [];
      const microSectionHtml = microNodes.length ? `
        <details ${st.microExpanded ? 'open' : ''} class="v5-elevated p-3 border rounded-2xl" style="border-color:rgba(245,158,11,0.32);background:rgba(245,158,11,0.05);">
          <summary class="cursor-pointer select-none flex flex-wrap items-center justify-between gap-2 text-xs font-bold" style="color:var(--warning);">
            <span>🛡️ 防扣分微觀地雷（M01–M03）</span>
            <span class="text-[11px] font-normal" style="color:var(--muted);">獨立於 ${nodes.length} 節點進度 · 專供寫作抓錯與速查</span>
          </summary>
          <div class="mt-3 grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            ${microNodes.map(m => {
              const hitCount = errEntries.filter(e => String(e?.grammar_id || '').toUpperCase() === m.id).length;
              const isFocused = st.focusedMicroId === m.id;
              return `
                <div class="rounded-xl p-3 space-y-2 border transition-colors" style="background:${isFocused ? 'rgba(245,158,11,0.12)' : 'var(--card)'};border-color:${isFocused ? 'var(--warning)' : 'var(--border)'};${isFocused ? 'box-shadow:0 0 0 1px rgba(245,158,11,0.4);' : ''}">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-bold" style="color:var(--fg);">${C().escapeHtml(m.id)} · ${C().escapeHtml(m.title)}</span>
                    <span class="px-1.5 py-0.5 rounded-full text-[10px] font-semibold" style="background:${hitCount ? 'rgba(248,113,113,0.16)' : 'rgba(255,255,255,0.06)'};color:${hitCount ? 'var(--error)' : 'var(--muted)'};">錯題 ${hitCount}</span>
                  </div>
                  <div class="font-en text-[11px] leading-snug" style="color:var(--accent-hover);">${C().escapeHtml(m.formula)}</div>
                  <ul class="space-y-1 text-[11px] leading-relaxed list-disc pl-4" style="color:var(--fg-soft);">
                    ${(m.traps || []).map(t => `<li>${C().escapeHtml(t)}</li>`).join('')}
                  </ul>
                </div>
              `;
            }).join('')}
          </div>
        </details>
      ` : '';

      contentHtml = `
        <div class="space-y-3.5">
          <div class="v5-elevated p-3 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span class="font-bold" style="color:var(--fg);">${nodes.length} 節點文法總進度</span>
              <div class="flex flex-wrap items-center gap-2 text-[11px]">
                <span style="color:var(--success);">已掌握 ${sum.output}</span>
                <span style="color:var(--warning);">實戰中 ${sum.input}</span>
                <span style="color:var(--info);">概念 ${sum.concept}</span>
                <span style="color:var(--muted);">未解鎖 ${sum.unseen}</span>
                <span style="color:var(--error);">🔥 盲區 ${sum.blindspot}</span>
              </div>
            </div>
            <div class="h-2 rounded-full overflow-hidden flex" style="background:var(--card);">
              <div style="width:${(sum.output / sum.total) * 100}%;background:var(--success);"></div>
              <div style="width:${(sum.input / sum.total) * 100}%;background:var(--warning);"></div>
              <div style="width:${(sum.concept / sum.total) * 100}%;background:var(--info);"></div>
            </div>
          </div>

          <div class="flex flex-wrap gap-1.5">
            ${[
              { id: 'ALL', lbl: `全部 (${nodes.length})` },
              { id: 'lv1', lbl: 'Lv.1 總文法' },
              { id: 'toeic', lbl: '🎯 多益考點' },
              { id: 'ielts', lbl: '🏆 雅思高分' },
              { id: 'blindspot', lbl: `🔥 實戰盲區 (${sum.blindspot})` }
            ].map(f => `
              <button type="button" onclick="DTGrammar.setMapFilter('${f.id}')" class="btn-press px-2.5 py-1 rounded-full text-[11px] font-semibold border"
                style="${st.mapFilter === f.id ? 'background:var(--accent-soft);border-color:var(--accent);color:var(--accent-hover);' : 'background:var(--elevated);border-color:var(--border);color:var(--muted);'}">${f.lbl}</button>
            `).join('')}
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
            <div class="lg:col-span-7 space-y-3.5">${gridHtml}</div>
            <div class="lg:col-span-5">${diagPanelHtml}</div>
          </div>

          ${microSectionHtml}
        </div>
      `;
    } else if (st.activeTab === 'drill') {
      const done = st.drillIdx >= st.drillItems.length;
      const cur = st.drillItems[st.drillIdx];
      const curTag = cur?.grammarTag || st.selectedTag;
      const curHint = LESSONS[curTag]?.toeicEye || '觀察空格前後詞性、時態訊號與固定介係詞搭配。';
      contentHtml = `
        <div class="space-y-3.5">
          ${renderDailyPackDrillsSection()}
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-1.5 flex-wrap">
              <select onchange="DTGrammar.selectTag(this.value);DTGrammar.startDrill(this.value, false)" class="v5-elevated px-2.5 py-1.5 text-xs outline-none" style="color:var(--fg);">
                <option value="ALL">全部 8 大文法</option>
                ${tags.map(t => `<option value="${C().escapeAttr(t)}" ${st.selectedTag === t ? 'selected' : ''}>${C().escapeHtml(t)}</option>`).join('')}
              </select>
              <button onclick="DTGrammar.toggleDrillTimed()" class="btn-press px-2.5 py-1.5 rounded-xl border text-[11px]"
                style="${st.drillTimed ? 'background:var(--warning-bg);border-color:var(--warning);color:var(--warning);' : 'background:var(--elevated);border-color:var(--border);color:var(--muted);'}">
                ${st.drillTimed ? '15s 限時開' : '不限時'}
              </button>
            </div>
            <button id="btn-grammar-ai-drill" onclick="DTGrammar.generateAIDrill()" ${st.isGeneratingAI ? 'disabled' : ''}
              class="btn-press px-3 py-1.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
              style="background:var(--accent-soft);color:var(--accent);">
              ${C().icon('sparkles', 'w-3 h-3')}
              <span>AI 專項出 3 題</span>
            </button>
          </div>

          ${done ? `
            <div class="v5-elevated p-6 text-center space-y-3">
              <div class="text-2xl font-bold" style="color:var(--accent);">🏆 本輪完成：${st.drillScore} / ${st.drillItems.length}</div>
              <p class="text-xs" style="color:var(--muted);">答題紀錄已自動寫入「弱點雷達」熟練度統計。</p>
              <button onclick="DTGrammar.startDrill('${C().escapeAttr(st.selectedTag)}', false)" class="btn-press px-4 py-2 rounded-xl text-xs font-semibold"
                style="background:var(--accent);color:var(--accent-fg);">再刷一輪</button>
            </div>
          ` : cur ? `
            <div class="v5-elevated p-4 space-y-3">
              <div class="flex items-center justify-between text-xs">
                <span class="px-2 py-0.5 rounded-full font-semibold" style="background:var(--info-bg);color:var(--info);">${C().escapeHtml(curTag)}</span>
                <div class="flex items-center gap-2 font-mono">
                  ${st.drillPicked === null ? `<button onclick="DTGrammar.toggleDrillHint()" class="px-2 py-0.5 rounded-lg border text-[10.5px] font-sans" style="background:var(--card);border-color:var(--border);color:var(--muted);">💡 ${st.drillHintShown ? '收起提示' : '看提示'}</button>` : ''}
                  ${st.drillTimed && st.drillPicked === null ? `<span id="gr-drill-timer" style="color:var(--warning);">${st.drillSec}s</span>` : ''}
                  <span style="color:var(--muted);">${st.drillIdx + 1} / ${st.drillItems.length}</span>
                </div>
              </div>
              ${st.drillHintShown && st.drillPicked === null ? `
                <div class="p-2.5 rounded-xl text-[11px] leading-relaxed" style="background:var(--info-bg);color:var(--fg-soft);">
                  💡 <strong style="color:var(--info);">解題提示：</strong>${C().escapeHtml(curHint)}
                </div>
              ` : ''}
              <div class="font-en text-base font-medium leading-relaxed" style="color:var(--fg);">${C().escapeHtml(cur.question)}</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                ${(cur.options || []).map(opt => {
                  let sty = 'background:var(--card);border-color:var(--border);color:var(--fg-soft);';
                  if (st.drillPicked !== null) {
                    if (opt === cur.answer) sty = 'background:var(--success-bg);border-color:var(--success);color:var(--success);font-weight:700;';
                    else if (opt === st.drillPicked) sty = 'background:var(--error-bg);border-color:var(--error);color:var(--error);';
                  }
                  return `<button onclick="DTGrammar.pickDrillAnswer('${C().escapeAttr(opt)}')" ${st.drillPicked !== null ? 'disabled' : ''}
                    class="btn-press p-3 rounded-xl border text-left font-en" style="${sty}">${C().escapeHtml(opt)}</button>`;
                }).join('')}
              </div>
              ${st.drillPicked !== null ? `
                <div class="p-3 rounded-xl text-xs space-y-2" style="background:var(--card);border:1px solid var(--border);">
                  <div class="flex items-center justify-between gap-2">
                    <div style="color:${st.drillPicked === cur.answer ? 'var(--success)' : 'var(--error)'};font-weight:700;">
                      ${st.drillPicked === cur.answer ? '✓ 答對！' : (st.drillPicked === '__TIMEOUT__' ? `⏰ 時間到！正解：${cur.answer}` : `✗ 正解：${cur.answer}`)}
                    </div>
                    <button onclick="DTGrammar.speakExample('${C().escapeAttr(String(cur.question || '').replace(/_{3,}/, cur.answer))}')" class="px-2 py-0.5 rounded-lg text-xs" style="background:var(--elevated);color:var(--accent);" title="系統語音朗讀">🔊</button>
                  </div>
                  <div style="color:var(--fg-soft);">${C().escapeHtml(cur.tip_zh || '')}</div>
                  ${cur.casual_spoken_alt ? `
                    <div class="px-2.5 py-1.5 rounded-lg text-[11px]" style="background:var(--elevated);color:var(--sage);">
                      💬 真實職場／日常口語平替：<span class="font-en font-semibold">${C().escapeHtml(cur.casual_spoken_alt)}</span>
                    </div>
                  ` : ''}
                  <div class="flex items-center justify-between pt-1">
                    <button onclick="DTGrammar.saveDrillToSRS()" class="btn-press px-2.5 py-1 rounded-lg text-[11px]" style="background:var(--elevated);color:var(--accent);">📝 加入間隔複習</button>
                    <button onclick="DTGrammar.nextDrill()" class="btn-press px-3.5 py-1.5 rounded-lg text-xs font-semibold" style="background:var(--accent);color:var(--accent-fg);">下一題 →</button>
                  </div>
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>
      `;
    } else if (st.activeTab === 'surgery') {
      const list = ctx.getSurgeryList();
      const cur = list[st.surgeryIdx];
      contentHtml = `
        <div class="space-y-3.5">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="inline-flex p-0.5 rounded-xl border" style="background:var(--elevated);border-color:var(--border);">
              <button onclick="DTGrammar.setSurgeryMode('spot')" class="px-3 py-1 rounded-lg font-medium"
                style="${st.surgeryMode === 'spot' ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">改錯實戰 (揪錯)</button>
              <button onclick="DTGrammar.setSurgeryMode('combine')" class="px-3 py-1 rounded-lg font-medium"
                style="${st.surgeryMode === 'combine' ? 'background:var(--card);color:var(--fg);' : 'color:var(--muted);'}">句型合併 (IELTS)</button>
            </div>
            <button id="btn-gr-surgery-ai" onclick="DTGrammar.generateAISurgery()" ${st.isGeneratingAI ? 'disabled' : ''}
              class="btn-press px-3 py-1.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
              style="background:var(--accent-soft);color:var(--accent);">
              ${C().icon('sparkles', 'w-3 h-3')}
              <span>AI 出新題</span>
            </button>
          </div>

          ${cur ? `
            <div class="v5-elevated p-4 space-y-3">
              <div class="flex items-center justify-between text-xs">
                <div class="flex items-center gap-1.5">
                  <span class="px-2 py-0.5 rounded-full font-semibold" style="background:var(--info-bg);color:var(--info);">${C().escapeHtml(cur.tag)}</span>
                  ${cur.isRealFix ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold" style="background:var(--warning-bg);color:var(--warning);">你的真實錯句</span>` : ''}
                </div>
                <div class="flex items-center gap-2">
                  ${!st.surgeryResult ? `<button onclick="DTGrammar.toggleSurgeryHint()" class="px-2 py-0.5 rounded-lg border text-[10.5px]" style="background:var(--card);border-color:var(--border);color:var(--muted);">${st.surgeryHintShown ? '收起提示' : '看提示'}</button>` : ''}
                  <span class="font-mono" style="color:var(--muted);">${st.surgeryIdx + 1} / ${list.length}</span>
                </div>
              </div>

              ${st.surgeryHintShown && !st.surgeryResult ? `
                <div class="p-2.5 rounded-xl text-[11px]" style="background:var(--info-bg);color:var(--fg-soft);">
                  <strong style="color:var(--info);">線索：</strong>${st.surgeryMode === 'spot' ? `留意「${C().escapeHtml(cur.errorPart || cur.tag)}」附近的結構。` : `試著使用「${C().escapeHtml((cur.keywords || [cur.tag])[0])}」來連接兩句。`}
                </div>
              ` : ''}

              ${st.surgeryMode === 'spot' ? `
                <div class="text-xs" style="color:var(--muted);">${cur.isRealFix ? '這是你先前在練習中出現的句子，請改寫成更自然正確的英文：' : '以下句子藏有 1 個文法錯誤，請直接改寫成正確的完整英文句子：'}</div>
                <div class="p-3 rounded-xl font-en text-sm leading-relaxed" style="background:var(--card);border:1px solid var(--border);color:var(--fg);">
                  ${C().escapeHtml(cur.sentence)}
                </div>
              ` : `
                <div class="text-xs" style="color:var(--muted);">${C().escapeHtml(cur.promptHint)}</div>
                <div class="p-3 rounded-xl font-en text-sm space-y-1" style="background:var(--card);border:1px solid var(--border);color:var(--fg);">
                  <div>① ${C().escapeHtml(cur.s1)}</div>
                  <div>② ${C().escapeHtml(cur.s2)}</div>
                </div>
              `}

              <textarea id="gr-surgery-input" rows="2" oninput="DTGrammar.setSurgeryInput(this.value)" placeholder="輸入或用語音說出你的完整英文句子..."
                class="w-full rounded-xl p-3 font-en text-sm outline-none border"
                style="background:var(--card);border-color:var(--border-strong);color:var(--fg);">${C().escapeHtml(st.surgeryInput)}</textarea>

              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5">
                  <button onclick="DTGrammar.micSurgeryInput()" class="btn-press h-8 px-2.5 rounded-xl text-xs inline-flex items-center gap-1"
                    style="${st.isListeningMic ? 'background:var(--error-bg);color:var(--error);' : 'background:var(--card);color:var(--fg-soft);'}">
                    ${C().icon('mic', 'w-3.5 h-3.5')}
                    <span>${st.isListeningMic ? '停止錄音' : '語音輸入'}</span>
                  </button>
                  <button onclick="DTGrammar.nextSurgery()" class="btn-press h-8 px-3 rounded-xl text-xs" style="background:var(--card);color:var(--muted);">換一題 →</button>
                </div>
                <button id="btn-gr-surgery-submit" onclick="DTGrammar.submitSurgery()" class="btn-press h-8 px-4 rounded-xl text-xs font-semibold"
                  style="background:var(--accent);color:var(--accent-fg);">檢核送出</button>
              </div>

              ${st.surgeryResult ? `
                <div class="p-3 rounded-xl text-xs space-y-1.5" style="background:${st.surgeryResult.passed ? 'var(--success-bg)' : 'var(--warning-bg)'};">
                  <div class="flex items-center justify-between gap-2">
                    <div class="font-bold" style="color:${st.surgeryResult.passed ? 'var(--success)' : 'var(--warning)'};">
                      ${st.surgeryResult.passed ? '✓ 結構正確' : '參考建議'}
                    </div>
                    <button onclick="DTGrammar.speakExample('${C().escapeAttr(st.surgeryResult.better)}')" class="px-2 py-1 rounded-lg inline-flex items-center" style="background:var(--card);color:var(--accent);" title="系統語音朗讀" aria-label="朗讀">${C().icon('volume', 'w-3.5 h-3.5')}</button>
                  </div>
                  <div style="color:var(--fg-soft);">📐 <strong>規則診斷：</strong>${C().escapeHtml(st.surgeryResult.rule_diagnosis_zh || st.surgeryResult.feedback || '')}</div>
                  ${st.surgeryResult.anti_literal_register_zh ? `<div style="color:var(--fg-soft);">🛡️ <strong>防直譯與語氣：</strong>${C().escapeHtml(st.surgeryResult.anti_literal_register_zh)}</div>` : ''}
                  <div class="font-en font-semibold pt-1" style="color:var(--fg);">✨ 母語者示範：${C().escapeHtml(st.surgeryResult.better)}</div>
                  <div class="pt-1">
                    <button onclick="DTGrammar.saveSurgeryToSRS()" class="btn-press px-2.5 py-1 rounded-lg text-[11px]" style="background:var(--card);color:var(--accent);">加入間隔複習</button>
                  </div>
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>
      `;
    } else if (st.activeTab === 'radar') {
      const stats = C().getGrammarMasteryStats();
      const statusMeta = {
        weak: { lbl: '🔴 急需補強', bg: 'var(--error-bg)', fg: 'var(--error)' },
        practicing: { lbl: '🟡 鞏固中', bg: 'var(--warning-bg)', fg: 'var(--warning)' },
        mastered: { lbl: '🟢 已內化', bg: 'var(--success-bg)', fg: 'var(--success)' },
        unstarted: { lbl: '⚪ 待檢測', bg: 'var(--card)', fg: 'var(--muted)' }
      };
      const p5 = C().getLearningDashboardStats ? C().getLearningDashboardStats().part5Matrix : { fastOk: 0, slowOk: 0, fastErr: 0, slowErr: 0 };
      contentHtml = `
        <div class="space-y-4">
          <div class="v5-elevated p-3.5 space-y-2 border border-white/[0.06]">
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold" style="color:var(--fg);">Part 5 速度 × 準確率四象限（10 秒門檻）</span>
              <span class="text-[11px]" style="color:var(--muted);">快錯＝粗心 / 慢錯＝文法缺口</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div class="p-2.5 rounded-xl" style="background:var(--success-bg);">
                <div class="text-[10.5px]" style="color:var(--success);">快且對 (≤10s)</div>
                <div class="font-mono font-bold text-base" style="color:var(--success);">${p5.fastOk || 0}</div>
              </div>
              <div class="p-2.5 rounded-xl" style="background:var(--info-bg);">
                <div class="text-[10.5px]" style="color:var(--info);">慢但對 (>10s)</div>
                <div class="font-mono font-bold text-base" style="color:var(--info);">${p5.slowOk || 0}</div>
              </div>
              <div class="p-2.5 rounded-xl" style="background:var(--warning-bg);">
                <div class="text-[10.5px]" style="color:var(--warning);">快卻錯 (≤10s)</div>
                <div class="font-mono font-bold text-base" style="color:var(--warning);">${p5.fastErr || 0}</div>
              </div>
              <div class="p-2.5 rounded-xl" style="background:var(--error-bg);">
                <div class="text-[10.5px]" style="color:var(--error);">慢且錯 (>10s)</div>
                <div class="font-mono font-bold text-base" style="color:var(--error);">${p5.slowErr || 0}</div>
              </div>
            </div>
          </div>

          <div class="text-xs" style="color:var(--muted);">彙整「專項快刷 + 手術台 + 錯句本待複習」自動計算 8 大文法掌握度：</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            ${stats.map(gs => {
              const sm = statusMeta[gs.status] || statusMeta.unstarted;
              const pct = gs.accuracy !== null ? gs.accuracy : 0;
              return `
                <div class="v5-elevated p-3.5 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-bold" style="color:var(--fg);">${C().escapeHtml(gs.tag)}</span>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold" style="background:${sm.bg};color:${sm.fg};">${sm.lbl}</span>
                  </div>
                  <div class="w-full h-1.5 rounded-full overflow-hidden" style="background:var(--card);">
                    <div class="h-full rounded-full" style="width:${gs.accuracy !== null ? Math.max(8, pct) : 4}%;background:${sm.fg};"></div>
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]" style="color:var(--muted);">
                    <span>${gs.accuracy !== null ? `正確率 ${pct}% (${gs.correct}對/${gs.wrong}錯)` : '尚未測驗'} ${gs.activeFixes > 0 ? `· 錯句 ${gs.activeFixes}` : ''}</span>
                    <div class="flex items-center gap-2">
                      ${gs.status === 'weak' ? `<button onclick="DTGrammar.sendWeaknessToDrama('${C().escapeAttr(gs.tag)}')" class="px-2 py-0.5 rounded-lg font-semibold" style="background:var(--accent-soft);color:var(--accent-hover);">🎬 生成弱點情境微短劇</button>` : ''}
                      <button onclick="DTGrammar.open('map', '${C().escapeAttr(gs.tag)}')" class="font-semibold underline" style="color:var(--accent);">去補強 →</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    body.innerHTML = `${tabsHtml}${contentHtml}`;
  }

  return { render };
};
