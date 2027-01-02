/* ============================================================================
   英語實戰 v7.0 — Built-in Handout Reader Modal (List, Sidebar & Iframe Shell)
   Registers window.DTHandoutReader (delegated by window.DTApp)
   ============================================================================ */
window.DTHandoutReader = (() => {
  let _cache = null;
  let _activeId = null;

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escJsAttr(s) {
    return String(s ?? '')
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  async function openHandouts() {
    const modal = document.getElementById('modal-handout');
    if (!modal) return;
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    showHandoutList();
    const body = document.getElementById('handout-list-body');
    if (!body) return;
    if (!_cache) {
      body.innerHTML = '<div class="text-sm py-8 text-center" style="color:var(--muted);">載入講義清單中…</div>';
    }
    try {
      const res = await fetch('data/handout/manifest.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const manifest = await res.json();
      _cache = Array.isArray(manifest.items) ? manifest.items : [];
      renderHandoutList(_cache);
      renderHandoutSidebar(_cache);
    } catch (err) {
      body.innerHTML = `<div class="v5-card p-5 text-sm" style="color:var(--coral);">無法載入講義清單（${escHtml(err?.message || err)}）。請透過 HTTPS 或本地伺服器開啟。</div>`;
    }
  }

  function groupByDate(items) {
    const groups = {};
    items.forEach(it => {
      const d = it.date || '未分類';
      if (!groups[d]) groups[d] = [];
      groups[d].push(it);
    });
    return { groups, dates: Object.keys(groups).sort((a, b) => b.localeCompare(a)) };
  }

  function renderHandoutList(items) {
    const body = document.getElementById('handout-list-body');
    const sub = document.getElementById('handout-modal-sub');
    if (!body) return;
    if (sub) sub.textContent = `共 ${items.length} 份講義 · 純 JSON 動態渲染`;
    if (!items.length) {
      body.innerHTML = '<div class="v5-card p-5 text-sm" style="color:var(--muted);">目前尚未收錄任何講義。</div>';
      return;
    }
    const { groups, dates } = groupByDate(items);
    body.innerHTML = dates.map(date => {
      const cards = groups[date].map(it => {
        const accent = it.kind === 'rw' ? '#38bdf8' : '#34d399';
        const wk = it.isWeekend ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0" style="background:rgba(251,191,36,0.16);color:#fbbf24;">週末</span>' : '';
        const safeId = escJsAttr(it.id);
        const subTitle = it.title ? `<span class="block text-[11px] truncate mt-0.5 font-normal" style="color:var(--muted);">${escHtml(it.title)}</span>` : '';
        return `<button onclick="DTApp.openHandoutItem('${safeId}')" class="btn-press w-full flex items-center gap-2.5 px-4 py-3.5 rounded-xl text-left border border-white/[0.06]" style="background:var(--card);border-left:3.5px solid ${accent};color:var(--fg);">
          <span class="flex-1 min-w-0">
            <span class="block text-sm font-semibold truncate">${escHtml(it.label)}</span>
            ${subTitle}
          </span>
          ${wk}
          <span class="text-xs shrink-0" style="color:var(--muted);">→</span>
        </button>`;
      }).join('');
      return `<section class="space-y-2.5">
        <h4 class="text-xs font-bold tracking-wider px-1" style="color:var(--muted);">${escHtml(date)}</h4>
        <div class="grid gap-2.5 sm:grid-cols-2">${cards}</div>
      </section>`;
    }).join('');
  }

  function renderHandoutSidebar(items) {
    const side = document.getElementById('handout-sidebar-body');
    if (!side) return;
    if (!Array.isArray(items) || !items.length) { side.innerHTML = ''; return; }
    const { groups, dates } = groupByDate(items);
    side.innerHTML = dates.map(date => {
      const rows = groups[date].map(it => {
        const accent = it.kind === 'rw' ? '#38bdf8' : '#34d399';
        const isActive = it.id === _activeId;
        const safeAttrId = escJsAttr(it.id);
        const safeDataId = escHtml(it.id);
        return `<button type="button" data-hid="${safeDataId}" onclick="DTApp.openHandoutItem('${safeAttrId}')"
          class="handout-side-item ${isActive ? 'is-active' : ''} w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-[13px] leading-snug border border-transparent"
          style="color:${isActive ? 'var(--fg)' : 'var(--fg-soft)'};">
          <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${accent};"></span>
          <span class="truncate font-medium">${escHtml(it.label)}</span>
        </button>`;
      }).join('');
      return `<div class="space-y-1">
        <div class="text-[10.5px] font-bold px-2 tracking-wide" style="color:var(--muted);">${escHtml(date)}</div>
        <div class="space-y-0.5">${rows}</div>
      </div>`;
    }).join('');
  }

  function openHandoutItem(id) {
    const it = (_cache || []).find(x => x.id === id);
    if (!it) return;
    _activeId = it.id;
    const tpl = it.kind === 'rw' ? 'tools/handout/rw_template.html' : 'tools/handout/speaking_template.html';
    const ver = '20270102a';
    const embedUrl = `${tpl}?id=${encodeURIComponent(it.id)}&embed=1&v=${ver}`;
    const tabUrl = `${tpl}?id=${encodeURIComponent(it.id)}&v=${ver}`;
    const iframe = document.getElementById('handout-iframe');
    const listView = document.getElementById('handout-list-view');
    const frameView = document.getElementById('handout-frame-view');
    const backBtn = document.getElementById('handout-back-btn');
    const sideToggle = document.getElementById('handout-sidebar-toggle');
    const openTab = document.getElementById('handout-open-tab');
    const title = document.getElementById('handout-modal-title');
    const sub = document.getElementById('handout-modal-sub');
    if (iframe) iframe.src = embedUrl;
    if (listView) listView.classList.add('hidden');
    if (frameView) frameView.classList.remove('hidden');
    if (backBtn) backBtn.classList.remove('hidden');
    // Keep `hidden` on mobile so sidebar toggle only shows on lg+ desktop where the sidebar exists
    if (sideToggle) { sideToggle.classList.add('hidden', 'lg:inline-flex'); }
    if (openTab) { openTab.href = tabUrl; openTab.classList.remove('hidden'); }
    if (title) title.textContent = `${it.date} · ${it.label}`;
    if (sub) sub.textContent = it.title || '';
    renderHandoutSidebar(_cache || []);
  }

  function showHandoutList() {
    const listView = document.getElementById('handout-list-view');
    const frameView = document.getElementById('handout-frame-view');
    const backBtn = document.getElementById('handout-back-btn');
    const sideToggle = document.getElementById('handout-sidebar-toggle');
    const openTab = document.getElementById('handout-open-tab');
    const title = document.getElementById('handout-modal-title');
    const sub = document.getElementById('handout-modal-sub');
    if (listView) listView.classList.remove('hidden');
    if (frameView) frameView.classList.add('hidden');
    if (backBtn) backBtn.classList.add('hidden');
    if (sideToggle) { sideToggle.classList.add('hidden'); sideToggle.classList.remove('lg:inline-flex'); }
    if (openTab) openTab.classList.add('hidden');
    if (title) title.textContent = '英文講義目錄';
    if (sub && _cache) sub.textContent = `共 ${_cache.length} 份講義 · 純 JSON 動態渲染`;
  }

  function toggleHandoutSidebar() {
    const modal = document.getElementById('modal-handout');
    if (modal) modal.classList.toggle('handout-sidebar-closed');
  }

  function toggleHandoutWide() {
    const modal = document.getElementById('modal-handout');
    const lbl = document.getElementById('handout-wide-label');
    if (!modal) return;
    const isWide = modal.classList.toggle('handout-wide');
    if (lbl) lbl.textContent = isWide ? '置中' : '滿版';
  }

  function closeHandouts() {
    const modal = document.getElementById('modal-handout');
    const iframe = document.getElementById('handout-iframe');
    if (modal) modal.classList.add('hidden');
    if (iframe) iframe.src = 'about:blank';
    document.body.style.overflow = '';
  }

  return {
    openHandouts,
    openHandoutItem,
    showHandoutList,
    toggleHandoutSidebar,
    toggleHandoutWide,
    closeHandouts
  };
})();
