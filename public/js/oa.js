(() => {
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const ARROW_RIGHT_SVG = `<svg class="inline-arrow-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;
  const ARROW_UP_RIGHT_SVG = `<svg class="inline-arrow-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>`;

  const isMobileView = () => window.innerWidth <= 960;

  // 1. Split-Pane Company OA Hub (/oa)
  const grid = document.getElementById('oaPublicGrid');
  const detailPane = document.getElementById('oaDetailPane');
  const statusCount = document.getElementById('oaStatusCount');

  if (grid && detailPane) {
    let companies = (window.__OA_INITIAL_DATA__ && window.__OA_INITIAL_DATA__.items) || [];
    let selectedSlug = null;
    let mobileSheetOpen = false;

    const setMobileSheetState = (open) => {
      mobileSheetOpen = Boolean(open && isMobileView());
      detailPane.classList.toggle('mobile-sheet-open', mobileSheetOpen);
      document.body.classList.toggle('job-sheet-open', mobileSheetOpen);
    };

    const closeMobileSheet = (updateUrl = true) => {
      setMobileSheetState(false);
      if (updateUrl && window.location.hash.startsWith('#oa-')) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    };

    const renderDetailPane = (doc) => {
      if (!doc) {
        detailPane.innerHTML =
          '<div class="job-detail-placeholder"><strong>Select a company on the left</strong><span>Click any company card to view its OA questions here.</span></div>';
        return;
      }

      const links = Array.isArray(doc.links) ? doc.links : [];
      const pageUrl = `/oa/${encodeURIComponent(doc.slug)}`;
      const fullShareUrl = `${window.location.origin}${pageUrl}`;
      const logoHtml = doc.logoUrl
        ? `<img src="${esc(doc.logoUrl)}" alt="${esc(doc.company)}" onerror="this.parentElement.innerHTML='<span class=\\'jcard-logo-fallback\\'>${esc((doc.company || 'O').charAt(0).toUpperCase())}</span>'" />`
        : `<span class="jcard-logo-fallback">${esc((doc.company || 'O').charAt(0).toUpperCase())}</span>`;

      let activeDiff = 'all';

      detailPane.innerHTML = `
        <div class="pane-mobile-topbar">
          <button type="button" class="pane-back-btn" id="oaCloseSheetBtn" aria-label="Back to all companies">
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
        </div>

        <div class="pane-scroll-body">
          <div class="pane-head">
            <div class="jcard-identity">
              <div class="jcard-logo pane-logo">${logoHtml}</div>
              <div>
                <div class="jcard-company">${esc(doc.company)}</div>
                <h2 class="pane-title">${esc(doc.title || `${doc.company} OA Questions`)}</h2>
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
            <span>${links.length} Curated OA Questions</span>
            <span>&middot;</span>
            <span>${esc(doc.summary || 'Verified online assessment coding problems')}</span>
          </div>

          <div class="hub-q-toolbar">
            <input type="text" id="oaPaneSearch" class="hub-q-search" placeholder="Search problem title, exam (NQT, SP), or topic..." autocomplete="off" />
            <div class="hub-pill-row" id="oaPaneDiffPills">
              <button type="button" class="hub-filter-pill active" data-diff="all">All (${links.length})</button>
              <button type="button" class="hub-filter-pill" data-diff="Easy">Easy</button>
              <button type="button" class="hub-filter-pill" data-diff="Medium">Medium</button>
              <button type="button" class="hub-filter-pill" data-diff="Hard">Hard</button>
            </div>
          </div>

          <div id="oaPaneList" class="hub-q-list"></div>
        </div>
      `;

      const listEl = document.getElementById('oaPaneList');
      const searchEl = document.getElementById('oaPaneSearch');

      const renderQuestions = () => {
        const q = (searchEl?.value || '').trim().toLowerCase();
        const filtered = links.filter((l) => {
          const matchD = activeDiff === 'all' || l.difficulty === activeDiff;
          const matchQ =
            !q ||
            (l.title || '').toLowerCase().includes(q) ||
            (l.examName || '').toLowerCase().includes(q) ||
            (l.topic || '').toLowerCase().includes(q) ||
            (l.source || '').toLowerCase().includes(q);
          return matchD && matchQ;
        });

        if (!filtered.length) {
          listEl.innerHTML = '<p style="color:var(--muted); padding:12px 0;">No questions match your filter.</p>';
          return;
        }

        listEl.innerHTML = filtered
          .map(
            (l) => `
          <div class="hub-q-row">
            <div style="flex:1; min-width:190px;">
              <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="hub-q-title">${esc(l.title)}</a>
              <div class="hub-q-badges">
                <span class="hub-q-tag src">${esc(l.source || 'External')}</span>
                <span class="hub-q-tag ${(l.difficulty || 'medium').toLowerCase()}">${esc(l.difficulty || 'Medium')}</span>
                <span class="hub-q-tag">${esc(l.examName || 'OA')}</span>
                <span class="hub-q-tag">${esc(l.topic || 'DSA')}</span>
              </div>
            </div>
            <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="btn-card-apply" style="padding:7px 14px; font-size:0.82rem;"><span>Solve</span>${ARROW_UP_RIGHT_SVG}</a>
          </div>`
          )
          .join('');
      };

      document.getElementById('oaCloseSheetBtn')?.addEventListener('click', () => closeMobileSheet(true));
      detailPane.querySelectorAll('[data-copy-share="1"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          navigator.clipboard.writeText(fullShareUrl).catch(() => {});
          btn.classList.add('copied');
          setTimeout(() => btn.classList.remove('copied'), 1200);
        });
      });

      document.getElementById('oaPaneDiffPills')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-diff]');
        if (!btn) return;
        detailPane.querySelectorAll('#oaPaneDiffPills .hub-filter-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeDiff = btn.getAttribute('data-diff') || 'all';
        renderQuestions();
      });

      searchEl?.addEventListener('input', renderQuestions);
      renderQuestions();
    };

    const selectCompany = (slug, { openSheetOnMobile = true, pushHash = true } = {}) => {
      const doc = companies.find((c) => c.slug === slug);
      if (!doc) return;
      selectedSlug = doc.slug;

      grid.querySelectorAll('.job-card-compact').forEach((card) => {
        card.classList.toggle('is-selected', card.getAttribute('data-oa-slug') === selectedSlug);
      });

      if (pushHash) {
        const nextHash = `#oa-${selectedSlug}`;
        if (window.location.hash !== nextHash) {
          history.pushState({ oaSlug: selectedSlug }, '', nextHash);
        }
      }

      renderDetailPane(doc);

      if (isMobileView() && openSheetOnMobile) {
        setMobileSheetState(true);
      }
    };

    const renderGrid = () => {
      const q = (document.getElementById('oaCompanySearch')?.value || '').trim().toLowerCase();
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
        grid.innerHTML = '<div class="empty-feed-box"><p>No matching companies found.</p></div>';
        renderDetailPane(null);
        return;
      }

      if (!selectedSlug || !filtered.some((c) => c.slug === selectedSlug)) {
        selectedSlug = filtered[0].slug;
      }

      grid.innerHTML = filtered
        .map((c, idx) => {
          const count = c.questionCount ?? (Array.isArray(c.links) ? c.links.length : 0);
          const isSelected = c.slug === selectedSlug;
          const delayMs = Math.min(idx * 18, 180);
          const logoHtml = c.logoUrl
            ? `<img src="${esc(c.logoUrl)}" alt="${esc(c.company)}" loading="lazy" onerror="this.parentElement.innerHTML='<span class=\\'jcard-logo-fallback\\'>${esc((c.company || 'O').charAt(0).toUpperCase())}</span>'" />`
            : `<span class="jcard-logo-fallback">${esc((c.company || 'O').charAt(0).toUpperCase())}</span>`;

          return `
            <article class="job-card-compact ${isSelected ? 'is-selected' : ''}" data-oa-slug="${esc(c.slug)}" style="animation-delay:${delayMs}ms;">
              <div class="jcard-head">
                <div class="jcard-identity">
                  <div class="jcard-logo">${logoHtml}</div>
                  <div>
                    <div class="jcard-company">Online Assessment Sheet</div>
                    <h2 class="jcard-title">${esc(c.company)}</h2>
                  </div>
                </div>
                <span class="jcard-age">${count} Qs</span>
              </div>
              <p style="font-size:0.85rem; color:var(--muted); margin-top:10px; line-height:1.5;">${esc(c.summary || '')}</p>
              <div class="jcard-actions">
                <span class="inline-arrow-link" style="font-size:0.84rem;"><span>View OA Questions</span>${ARROW_RIGHT_SVG}</span>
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
      const card = e.target.closest('.job-card-compact[data-oa-slug]');
      if (!card) return;
      selectCompany(card.getAttribute('data-oa-slug'), { openSheetOnMobile: true, pushHash: true });
    });

    window.addEventListener('hashchange', () => {
      const match = window.location.hash.match(/^#oa-(.+)$/i);
      if (match) {
        selectCompany(decodeURIComponent(match[1]), { openSheetOnMobile: true, pushHash: false });
      } else if (mobileSheetOpen) {
        setMobileSheetState(false);
      }
    });

    window.addEventListener('resize', () => {
      if (!isMobileView() && mobileSheetOpen) setMobileSheetState(false);
      const activeDoc = companies.find((c) => c.slug === selectedSlug);
      if (activeDoc && !isMobileView()) renderDetailPane(activeDoc);
    });

    document.getElementById('oaCompanySearch')?.addEventListener('input', renderGrid);

    const bootList = (list) => {
      companies = Array.isArray(list) ? list : [];
      const hashMatch = window.location.hash.match(/^#oa-(.+)$/i);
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

    if (companies.length) {
      bootList(companies);
    } else {
      fetch('/api/oa')
        .then((r) => r.json())
        .then(bootList)
        .catch(() => {
          grid.innerHTML = '<div class="empty-feed-box"><p>Failed to load OA questions.</p></div>';
        });
    }
  }

  // 2. Standalone Company OA Detail Page (/oa/:slug)
  const detailBox = document.getElementById('oaDetailContainer');
  if (detailBox && window.__OA_DETAIL__) {
    const doc = window.__OA_DETAIL__;
    const links = Array.isArray(doc.links) ? doc.links : [];

    detailBox.innerHTML = `
      <div class="sheet-header">
        ${doc.logoUrl ? `<img src="${esc(doc.logoUrl)}" alt="${esc(doc.company)}" class="sheet-logo" />` : ''}
        <div>
          <h1 style="font-size:1.55rem; margin:0 0 4px; color:var(--dark);">${esc(doc.title)}</h1>
          <p style="margin:0; color:var(--muted); font-size:0.92rem;">${esc(doc.summary || '')} &bull; <strong>${links.length} Questions</strong></p>
        </div>
      </div>

      <div class="filter-row">
        <input type="text" id="oaInnerSearch" placeholder="Search problem title, exam (e.g., NQT, SP), or topic..." />
        <select id="oaInnerDiff">
          <option value="all">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
      </div>

      <div id="oaLinksList"></div>
    `;

    const renderLinks = () => {
      const q = (document.getElementById('oaInnerSearch')?.value || '').toLowerCase();
      const diff = document.getElementById('oaInnerDiff')?.value || 'all';
      const filtered = links.filter((l) => {
        const matchD = diff === 'all' || l.difficulty === diff;
        const matchQ =
          !q ||
          (l.title || '').toLowerCase().includes(q) ||
          (l.examName || '').toLowerCase().includes(q) ||
          (l.topic || '').toLowerCase().includes(q) ||
          (l.source || '').toLowerCase().includes(q);
        return matchD && matchQ;
      });

      const listEl = document.getElementById('oaLinksList');
      if (!filtered.length) {
        listEl.innerHTML = '<p style="color:var(--muted);">No questions match your filter.</p>';
        return;
      }

      listEl.innerHTML = filtered
        .map(
          (l) => `
        <div class="q-row">
          <div>
            <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" style="font-size:1.02rem; font-weight:700; color:var(--dark); text-decoration:none;">
              ${esc(l.title)}
            </a>
            <div class="q-badges">
              <span class="q-tag src">${esc(l.source || 'External')}</span>
              <span class="q-tag ${(l.difficulty || 'medium').toLowerCase()}">${esc(l.difficulty || 'Medium')}</span>
              <span class="q-tag">${esc(l.examName || 'OA')}</span>
              <span class="q-tag">${esc(l.topic || 'DSA')}</span>
            </div>
          </div>
          <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="btn-solve inline-arrow-link" style="color:#ffffff;"><span>Solve / View</span>${ARROW_UP_RIGHT_SVG}</a>
        </div>`
        )
        .join('');
    };

    document.getElementById('oaInnerSearch')?.addEventListener('input', renderLinks);
    document.getElementById('oaInnerDiff')?.addEventListener('change', renderLinks);
    renderLinks();
  }
})();
