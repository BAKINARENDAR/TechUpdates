(() => {
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const safeInitial = (name) => {
    const ch = String(name || 'E').trim().charAt(0).toUpperCase();
    return /^[A-Z0-9]$/.test(ch) ? ch : 'E';
  };

  if (!document.getElementById('expArticleReaderStyles')) {
    const styleEl = document.createElement('style');
    styleEl.id = 'expArticleReaderStyles';
    styleEl.textContent = `
      .exp-reader-head { display: flex; flex-direction: column; gap: 8px; padding-bottom: 14px; border-bottom: 1px solid var(--border); margin-bottom: 16px; }
      .exp-reader-back { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--border); background: var(--surface); color: var(--dark); font-family: inherit; font-size: 0.82rem; font-weight: 600; padding: 6px 12px; border-radius: 999px; cursor: pointer; align-self: flex-start; transition: border-color 0.16s ease, color 0.16s ease; }
      .exp-reader-back:hover { border-color: var(--blue); color: var(--blue); }
      .exp-reader-title { font-size: 1.28rem; font-weight: 800; color: var(--dark); line-height: 1.28; margin: 0; }
      .exp-reader-body { font-size: 0.94rem; line-height: 1.72; color: var(--text); }
      .exp-reader-body h2 { font-size: 1.12rem; font-weight: 800; color: var(--dark); margin: 22px 0 8px; padding-bottom: 5px; border-bottom: 1px solid var(--border); }
      .exp-reader-body h2:first-child { margin-top: 0; }
      .exp-reader-body h3, .exp-reader-body h4 { font-size: 0.98rem; font-weight: 700; color: var(--dark); margin: 16px 0 6px; }
      .exp-reader-body p { margin: 0 0 11px; }
      .exp-reader-body ul, .exp-reader-body ol { margin: 6px 0 14px 20px; }
      .exp-reader-body li { margin-bottom: 5px; }
      .exp-reader-body code { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 0.86em; background: var(--chip-bg); padding: 1px 5px; border-radius: 5px; }
      .tu-code-block { margin: 14px 0 18px; border-radius: 12px; background: #0f172a; border: 1px solid #1e293b; overflow: hidden; }
      .tu-code-head { display: flex; align-items: center; justify-content: space-between; padding: 7px 12px; background: #111827; border-bottom: 1px solid #1e293b; color: #cbd5e1; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
      .tu-copy-btn { border: 1px solid #334155; background: #1e293b; color: #f8fafc; font-family: inherit; font-size: 0.72rem; font-weight: 600; padding: 3px 10px; border-radius: 999px; cursor: pointer; transition: background-color 0.15s ease; }
      .tu-copy-btn:hover { background: #334155; }
      .tu-code-block pre { margin: 0; padding: 13px 14px; overflow-x: auto; color: #f1f5f9; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 0.83rem; line-height: 1.56; }
      .tu-code-block pre code { background: transparent; padding: 0; color: inherit; font-size: inherit; }
      .exp-read-btn { border: none; background: var(--orange); color: #ffffff; font-family: inherit; font-size: 0.82rem; font-weight: 700; padding: 7px 14px; border-radius: 999px; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; transition: background-color 0.16s ease, transform 0.16s ease; white-space: nowrap; }
      .exp-read-btn:hover { background: var(--orange-hover); transform: translateY(-1px); }
      .exp-soon-pill { font-size: 0.74rem; font-weight: 600; padding: 5px 11px; border-radius: 999px; background: var(--chip-bg); border: 1px solid var(--border); color: var(--muted); white-space: nowrap; }
      .exp-entry-clickable { cursor: pointer; }
    `;
    document.head.appendChild(styleEl);
  }

  const formatArticleHtml = (md) => {
    const blocks = [];
    let safe = esc(md).replace(/```([a-zA-Z0-9+#-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const idx = blocks.length;
      const cleanLang = (lang || 'code').toLowerCase();
      blocks.push(
        `<div class="tu-code-block"><div class="tu-code-head"><span>${esc(cleanLang)}</span><button type="button" class="tu-copy-btn" data-copy-code="1">Copy</button></div><pre><code>${code.trimEnd()}</code></pre></div>`
      );
      return `\n__EXP_CODE_${idx}__\n`;
    });

    const inline = (t) =>
      t
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>');

    const lines = safe.split(/\r?\n/);
    const out = [];
    let inUl = false;
    let inOl = false;
    const closeLists = () => {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
    };

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) { closeLists(); continue; }
      if (/^__EXP_CODE_\d+__$/.test(line)) { closeLists(); out.push(line); }
      else if (/^#{1,2}\s+/.test(line)) { closeLists(); out.push(`<h2>${inline(line.replace(/^#{1,2}\s+/, ''))}</h2>`); }
      else if (/^###\s+/.test(line)) { closeLists(); out.push(`<h3>${inline(line.slice(4))}</h3>`); }
      else if (/^####\s+/.test(line)) { closeLists(); out.push(`<h4>${inline(line.slice(5))}</h4>`); }
      else if (/^[-*•]\s+/.test(line)) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (!inUl) { out.push('<ul>'); inUl = true; }
        out.push(`<li>${inline(line.replace(/^[-*•]\s+/, ''))}</li>`);
      } else if (/^\d+\.\s+/.test(line)) {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (!inOl) { out.push('<ol>'); inOl = true; }
        out.push(`<li>${inline(line.replace(/^\d+\.\s+/, ''))}</li>`);
      } else {
        closeLists();
        out.push(`<p>${inline(line)}</p>`);
      }
    }
    closeLists();

    return out
      .join('\n')
      .replace(/__EXP_CODE_(\d+)__/g, (_, i) => blocks[Number(i)] || '');
  };

  const bindCopy = (root) => {
    if (!root || root.dataset.copyBound === '1') return;
    root.dataset.copyBound = '1';
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-copy-code="1"]');
      if (!btn) return;
      const codeEl = btn.closest('.tu-code-block')?.querySelector('pre code');
      if (!codeEl) return;
      navigator.clipboard?.writeText(codeEl.textContent || '').catch(() => {});
      btn.textContent = 'Copied';
      setTimeout(() => { btn.textContent = 'Copy'; }, 1200);
    });
  };

  const ARROW_RIGHT_SVG = '<svg class="inline-arrow-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>';
  const isMobileView = () => window.innerWidth <= 960;

  // 1. Split-Pane Company Experiences Hub (/experiences)
  const grid = document.getElementById('expPublicGrid');
  const detailPane = document.getElementById('expDetailPane');
  const statusCount = document.getElementById('expStatusCount');

  if (grid && detailPane) {
    bindCopy(detailPane);

    let companies = (window.__EXP_INITIAL_DATA__ && window.__EXP_INITIAL_DATA__.items) || [];
    let selectedSlug = null;
    let activeArticleIdx = null;
    let mobileSheetOpen = false;
    let pushedSheetHistory = false;

    const setMobileSheetState = (open) => {
      mobileSheetOpen = Boolean(open && isMobileView());
      detailPane.classList.toggle('mobile-sheet-open', mobileSheetOpen);
      document.body.classList.toggle('job-sheet-open', mobileSheetOpen);
      if (!mobileSheetOpen) pushedSheetHistory = false;
    };

    const closeMobileSheet = (updateUrl = true) => {
      const shouldPop = updateUrl && pushedSheetHistory && window.location.hash.startsWith('#exp-');
      setMobileSheetState(false);
      if (shouldPop) history.back();
      else if (updateUrl && window.location.hash.startsWith('#exp-')) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    };

    const renderDetailPane = (doc) => {
      if (!doc) {
        detailPane.innerHTML =
          '<div class="job-detail-placeholder"><strong>Select a company on the left</strong><span>Click any company card to read interview experiences on TechUpdates.</span></div>';
        return;
      }

      const links = Array.isArray(doc.links) ? doc.links : [];
      const pageUrl = `/experiences/${encodeURIComponent(doc.slug)}`;
      const fullShareUrl = `${window.location.origin}${pageUrl}`;
      const initial = safeInitial(doc.company);
      const logoHtml = doc.logoUrl
        ? `<img src="${esc(doc.logoUrl)}" alt="${esc(doc.company)}" onerror="this.parentElement.innerHTML='<span class=\\'jcard-logo-fallback\\'>${initial}</span>'" />`
        : `<span class="jcard-logo-fallback">${initial}</span>`;

      const topBar = `
        <div class="pane-mobile-topbar">
          <button type="button" class="pane-back-btn" id="expCloseSheetBtn" aria-label="Back to all companies">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            <span>All companies</span>
          </button>
          <div class="pane-head-actions">
            <button type="button" class="pane-icon-btn" data-copy-share="1" title="Copy link" aria-label="Copy link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
            </button>
            <a href="${pageUrl}" class="pane-icon-btn" title="Open full page" aria-label="Open full page">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            </a>
          </div>
        </div>`;

      const footerBar = `
        <div class="pane-footer">
          <a href="/prep?category=company-dsa" class="btn-card-ghost pane-footer-secondary">Practice DSA</a>
          <a href="${pageUrl}" class="btn-card-apply pane-footer-apply"><span>Full Page</span>${ARROW_RIGHT_SVG}</a>
        </div>`;

      // If an article is opened inside the pane, display it strictly on-platform
      if (activeArticleIdx !== null && links[activeArticleIdx]) {
        const art = links[activeArticleIdx];
        const verdictClass = esc((art.verdict || 'selected').toLowerCase());
        detailPane.innerHTML = `
          ${topBar}
          <div class="pane-scroll-body">
            <div class="exp-reader-head">
              <button type="button" class="exp-reader-back" id="expBackToListBtn">&larr; Back to ${esc(doc.company)} experiences</button>
              <h2 class="exp-reader-title">${esc(art.title)}</h2>
              <div class="hub-q-badges">
                <span class="hub-q-tag ${verdictClass}">${esc(art.verdict || 'Selected')}</span>
                <span class="hub-q-tag">${esc(art.role || 'SDE')}</span>
                <span class="hub-q-tag">${esc(art.offerType || 'Off-Campus')}</span>
                ${art.batch ? `<span class="hub-q-tag">${esc(art.batch)}</span>` : ''}
              </div>
            </div>
            <article class="exp-reader-body">${formatArticleHtml(art.content || '')}</article>
          </div>
          ${footerBar}
        `;
        detailPane.scrollTop = 0;
        const sb = detailPane.querySelector('.pane-scroll-body');
        if (sb) sb.scrollTop = 0;
        document.getElementById('expCloseSheetBtn')?.addEventListener('click', () => closeMobileSheet(true));
        document.getElementById('expBackToListBtn')?.addEventListener('click', () => {
          activeArticleIdx = null;
          renderDetailPane(doc);
        });
        detailPane.querySelectorAll('[data-copy-share="1"]').forEach((btn) => {
          btn.addEventListener('click', () => {
            navigator.clipboard?.writeText(fullShareUrl).catch(() => {});
            btn.classList.add('copied');
            setTimeout(() => btn.classList.remove('copied'), 1200);
          });
        });
        return;
      }

      const counts = {
        all: links.length,
        Selected: links.filter((l) => l.verdict === 'Selected').length,
        Rejected: links.filter((l) => l.verdict === 'Rejected').length,
        Pending: links.filter((l) => l.verdict === 'Pending').length
      };

      let activeVerdict = 'all';

      detailPane.innerHTML = `
        ${topBar}
        <div class="pane-scroll-body">
          <div class="pane-head">
            <div class="jcard-identity">
              <div class="jcard-logo pane-logo">${logoHtml}</div>
              <div>
                <div class="jcard-company">${esc(doc.company)}</div>
                <h2 class="pane-title">${esc(doc.title || `${doc.company} Interview Experiences`)}</h2>
              </div>
            </div>
            <div class="pane-head-actions pane-desktop-actions">
              <button type="button" class="pane-icon-btn" data-copy-share="1" title="Copy link" aria-label="Copy link">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
              </button>
              <a href="${pageUrl}" class="pane-icon-btn" title="Open full page" aria-label="Open full page">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              </a>
            </div>
          </div>

          <div class="pane-meta-grid">
            <span>${links.length} Experiences</span>
            <span>&middot;</span>
            <span>${esc(doc.summary || 'Structured candidate interview experiences')}</span>
          </div>

          <div class="hub-q-toolbar">
            <input type="text" id="expPaneSearch" class="hub-q-search" placeholder="Search role (SDE Intern, SDE-1) or title..." autocomplete="off" />
            <div class="hub-pill-row" id="expPaneVerdictPills">
              <button type="button" class="hub-filter-pill active" data-verdict="all">All (${counts.all})</button>
              <button type="button" class="hub-filter-pill" data-verdict="Selected">Selected (${counts.Selected})</button>
              <button type="button" class="hub-filter-pill" data-verdict="Rejected">Rejected (${counts.Rejected})</button>
              <button type="button" class="hub-filter-pill" data-verdict="Pending">Pending (${counts.Pending})</button>
            </div>
          </div>

          <div id="expPaneList" class="hub-q-list"></div>
        </div>
        ${footerBar}
      `;

      detailPane.scrollTop = 0;
      const scrollBody = detailPane.querySelector('.pane-scroll-body');
      if (scrollBody) scrollBody.scrollTop = 0;

      const listEl = document.getElementById('expPaneList');
      const searchEl = document.getElementById('expPaneSearch');

      const renderEntries = () => {
        const q = (searchEl?.value || '').trim().toLowerCase();
        const filtered = links
          .map((l, origIdx) => ({ l, origIdx }))
          .filter(({ l }) => {
            const matchV = activeVerdict === 'all' || l.verdict === activeVerdict;
            const matchQ =
              !q ||
              (l.title || '').toLowerCase().includes(q) ||
              (l.role || '').toLowerCase().includes(q) ||
              (l.offerType || '').toLowerCase().includes(q) ||
              (l.batch || '').toLowerCase().includes(q);
            return matchV && matchQ;
          });

        if (!filtered.length) {
          listEl.innerHTML = '<p style="color:var(--muted); padding:12px 0;">No interview experiences match your filter.</p>';
          return;
        }

        listEl.innerHTML = filtered
          .map(({ l, origIdx }) => {
            const hasArticle = Boolean(String(l.content || '').trim());
            const verdictClass = esc((l.verdict || 'selected').toLowerCase());
            return `
              <div class="hub-q-row ${hasArticle ? 'exp-entry-clickable' : ''}" ${hasArticle ? `data-open-article="${origIdx}"` : ''}>
                <div style="flex:1; min-width:190px;">
                  <div class="hub-q-title">${esc(l.title)}</div>
                  <div class="hub-q-badges">
                    <span class="hub-q-tag ${verdictClass}">${esc(l.verdict || 'Selected')}</span>
                    <span class="hub-q-tag">${esc(l.role || 'SDE')}</span>
                    <span class="hub-q-tag">${esc(l.offerType || 'Off-Campus')}</span>
                    ${l.batch ? `<span class="hub-q-tag">${esc(l.batch)}</span>` : ''}
                  </div>
                </div>
                <div class="exp-row-actions">
                  ${
                    hasArticle
                      ? `<button type="button" class="exp-read-btn" data-open-article="${origIdx}"><span>Read</span>${ARROW_RIGHT_SVG}</button>`
                      : '<span class="exp-soon-pill">Write-up soon</span>'
                  }
                </div>
              </div>`;
          })
          .join('');
      };

      listEl.addEventListener('click', (e) => {
        const trigger = e.target.closest('[data-open-article]');
        if (!trigger) return;
        activeArticleIdx = Number(trigger.getAttribute('data-open-article'));
        renderDetailPane(doc);
      });

      document.getElementById('expCloseSheetBtn')?.addEventListener('click', () => closeMobileSheet(true));
      detailPane.querySelectorAll('[data-copy-share="1"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          navigator.clipboard?.writeText(fullShareUrl).catch(() => {});
          btn.classList.add('copied');
          setTimeout(() => btn.classList.remove('copied'), 1200);
        });
      });

      document.getElementById('expPaneVerdictPills')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-verdict]');
        if (!btn) return;
        detailPane.querySelectorAll('#expPaneVerdictPills .hub-filter-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeVerdict = btn.getAttribute('data-verdict') || 'all';
        renderEntries();
      });

      searchEl?.addEventListener('input', renderEntries);
      renderEntries();
    };

    const selectCompany = (slug, { openSheetOnMobile = true, pushHash = true } = {}) => {
      const doc = companies.find((c) => c.slug === slug);
      if (!doc) return;
      selectedSlug = doc.slug;
      activeArticleIdx = null;

      grid.querySelectorAll('.job-card-compact').forEach((card) => {
        card.classList.toggle('is-selected', card.getAttribute('data-exp-slug') === selectedSlug);
      });

      if (pushHash) {
        const nextHash = `#exp-${selectedSlug}`;
        if (window.location.hash !== nextHash) {
          history.pushState({ expSlug: selectedSlug }, '', nextHash);
          pushedSheetHistory = isMobileView() && openSheetOnMobile;
        }
      }

      renderDetailPane(doc);

      if (isMobileView() && openSheetOnMobile) setMobileSheetState(true);
    };

    const renderGrid = () => {
      const q = (document.getElementById('expCompanySearch')?.value || '').trim().toLowerCase();
      const filtered = companies.filter(
        (c) =>
          !q ||
          (c.company || '').toLowerCase().includes(q) ||
          (c.title || '').toLowerCase().includes(q) ||
          (c.summary || '').toLowerCase().includes(q)
      );

      if (statusCount) {
        statusCount.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? 'company' : 'companies'}`;
      }

      if (!filtered.length) {
        grid.innerHTML = '<div class="empty-feed-box"><p>No matching company interview experiences found.</p></div>';
        renderDetailPane(null);
        return;
      }

      if (!selectedSlug || !filtered.some((c) => c.slug === selectedSlug)) {
        selectedSlug = filtered[0].slug;
        activeArticleIdx = null;
      }

      grid.innerHTML = filtered
        .map((c, idx) => {
          const count = c.experienceCount ?? (Array.isArray(c.links) ? c.links.length : 0);
          const isSelected = c.slug === selectedSlug;
          const delayMs = Math.min(idx * 18, 180);
          const initial = safeInitial(c.company);
          const logoHtml = c.logoUrl
            ? `<img src="${esc(c.logoUrl)}" alt="${esc(c.company)}" loading="lazy" onerror="this.parentElement.innerHTML='<span class=\\'jcard-logo-fallback\\'>${initial}</span>'" />`
            : `<span class="jcard-logo-fallback">${initial}</span>`;

          return `
            <article class="job-card-compact ${isSelected ? 'is-selected' : ''}" data-exp-slug="${esc(c.slug)}" style="animation-delay:${delayMs}ms;">
              <div class="jcard-head">
                <div class="jcard-identity">
                  <div class="jcard-logo">${logoHtml}</div>
                  <div>
                    <div class="jcard-company">Interview Experiences</div>
                    <h2 class="jcard-title">${esc(c.company)}</h2>
                  </div>
                </div>
                <span class="jcard-age">${count} Posts</span>
              </div>
              <p style="font-size:0.85rem; color:var(--muted); margin-top:10px; line-height:1.5;">${esc(c.summary || '')}</p>
              <div class="jcard-actions">
                <span class="inline-arrow-link" style="font-size:0.84rem;"><span>Read Experiences</span>${ARROW_RIGHT_SVG}</span>
              </div>
            </article>`;
        })
        .join('');

      if (!isMobileView() || mobileSheetOpen) {
        const activeDoc = filtered.find((c) => c.slug === selectedSlug) || filtered[0];
        renderDetailPane(activeDoc);
      }
    };

    grid.addEventListener('click', (e) => {
      const card = e.target.closest('.job-card-compact[data-exp-slug]');
      if (!card) return;
      selectCompany(card.getAttribute('data-exp-slug'), { openSheetOnMobile: true, pushHash: true });
    });

    window.addEventListener('hashchange', () => {
      const match = window.location.hash.match(/^#exp-(.+)$/i);
      if (match) selectCompany(decodeURIComponent(match[1]), { openSheetOnMobile: true, pushHash: false });
      else if (mobileSheetOpen) setMobileSheetState(false);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileSheetOpen) closeMobileSheet(true);
    });

    window.addEventListener('resize', () => {
      if (!isMobileView() && mobileSheetOpen) setMobileSheetState(false);
      const activeDoc = companies.find((c) => c.slug === selectedSlug);
      if (activeDoc && !isMobileView()) renderDetailPane(activeDoc);
    });

    document.getElementById('expCompanySearch')?.addEventListener('input', renderGrid);

    const bootList = (list) => {
      companies = Array.isArray(list) ? list : [];
      const hashMatch = window.location.hash.match(/^#exp-(.+)$/i);
      if (hashMatch) {
        const hashSlug = decodeURIComponent(hashMatch[1]);
        if (companies.some((c) => c.slug === hashSlug)) selectedSlug = hashSlug;
      }
      renderGrid();
      if (hashMatch && isMobileView() && selectedSlug === decodeURIComponent(hashMatch[1])) {
        const target = companies.find((c) => c.slug === selectedSlug);
        if (target) {
          renderDetailPane(target);
          setMobileSheetState(true);
        }
      }
    };

    if (companies.length) bootList(companies);
    else {
      fetch('/api/experiences')
        .then((r) => r.json())
        .then(bootList)
        .catch(() => {
          grid.innerHTML = '<div class="empty-feed-box"><p>Failed to load experiences.</p></div>';
        });
    }
  }

  // 2. Standalone Company Experiences Detail Page (/experiences/:slug)
  const detailBox = document.getElementById('expDetailContainer');
  if (detailBox && window.__EXP_DETAIL__) {
    bindCopy(detailBox);

    const doc = window.__EXP_DETAIL__;
    const links = Array.isArray(doc.links) ? doc.links : [];
    const breadcrumbEl = document.getElementById('expBreadcrumbCurrent');
    if (breadcrumbEl) breadcrumbEl.textContent = doc.company || 'Company';

    const initial = safeInitial(doc.company);
    const logoMarkup = doc.logoUrl
      ? `<img src="${esc(doc.logoUrl)}" alt="${esc(doc.company)}" class="exp-sheet-logo" onerror="this.outerHTML='<span class=\\'exp-sheet-logo-fallback\\'>${initial}</span>'" />`
      : `<span class="exp-sheet-logo-fallback">${initial}</span>`;

    let expandedIdx = links.length && String(links[0].content || '').trim() ? 0 : null;

    detailBox.innerHTML = `
      <div class="exp-sheet-header">
        <div class="exp-sheet-identity">
          ${logoMarkup}
          <div>
            <h1 style="font-size:1.5rem; margin:0 0 4px; color:var(--dark);">${esc(doc.title || `${doc.company} Interview Experiences`)}</h1>
            <p style="margin:0; color:var(--muted); font-size:0.9rem;">${esc(doc.summary || '')} &bull; <strong>${links.length} Experiences</strong></p>
          </div>
        </div>
        <a href="/experiences" class="btn-card-ghost" style="text-decoration:none;">&larr; All Companies</a>
      </div>

      <div class="exp-filter-row">
        <input type="text" id="expInnerSearch" placeholder="Search role (e.g., SDE Intern, SDE-1) or title..." />
        <select id="expInnerVerdict">
          <option value="all">All Verdicts (${links.length})</option>
          <option value="Selected">Selected</option>
          <option value="Rejected">Rejected</option>
          <option value="Pending">Pending</option>
        </select>
      </div>

      <div id="expLinksList" class="exp-detail-list"></div>
    `;

    const listEl = document.getElementById('expLinksList');

    const renderLinks = () => {
      const q = (document.getElementById('expInnerSearch')?.value || '').toLowerCase();
      const verdict = document.getElementById('expInnerVerdict')?.value || 'all';
      const filtered = links
        .map((l, origIdx) => ({ l, origIdx }))
        .filter(({ l }) => {
          const matchV = verdict === 'all' || l.verdict === verdict;
          const matchQ =
            !q ||
            (l.title || '').toLowerCase().includes(q) ||
            (l.role || '').toLowerCase().includes(q) ||
            (l.offerType || '').toLowerCase().includes(q) ||
            (l.batch || '').toLowerCase().includes(q);
          return matchV && matchQ;
        });

      if (!filtered.length) {
        listEl.innerHTML = '<p style="color:var(--muted);">No interview experiences match your filter.</p>';
        return;
      }

      listEl.innerHTML = filtered
        .map(({ l, origIdx }) => {
          const hasArticle = Boolean(String(l.content || '').trim());
          const isOpen = hasArticle && expandedIdx === origIdx;
          const verdictClass = esc((l.verdict || 'selected').toLowerCase());
          return `
            <div class="q-row" style="flex-direction:column; align-items:stretch;">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; width:100%;">
                <div style="flex:1; min-width:200px;">
                  <div class="q-row-title">${esc(l.title)}</div>
                  <div class="q-badges">
                    <span class="q-tag ${verdictClass}">${esc(l.verdict || 'Selected')}</span>
                    <span class="q-tag">${esc(l.role || 'SDE')}</span>
                    <span class="q-tag">${esc(l.offerType || 'Off-Campus')}</span>
                    ${l.batch ? `<span class="q-tag">${esc(l.batch)}</span>` : ''}
                  </div>
                </div>
                <div class="exp-row-actions">
                  ${
                    hasArticle
                      ? `<button type="button" class="exp-read-btn" data-toggle-art="${origIdx}"><span>${isOpen ? 'Close' : 'Read Article'}</span></button>`
                      : '<span class="exp-soon-pill">Write-up soon</span>'
                  }
                </div>
              </div>
              ${
                isOpen
                  ? `<article class="exp-reader-body" style="margin-top:14px; padding-top:14px; border-top:1px solid var(--border);">${formatArticleHtml(l.content)}</article>`
                  : ''
              }
            </div>`;
        })
        .join('');
    };

    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-art]');
      if (!btn) return;
      const idx = Number(btn.getAttribute('data-toggle-art'));
      expandedIdx = expandedIdx === idx ? null : idx;
      renderLinks();
    });

    document.getElementById('expInnerSearch')?.addEventListener('input', renderLinks);
    document.getElementById('expInnerVerdict')?.addEventListener('change', renderLinks);
    renderLinks();
  }
})();
