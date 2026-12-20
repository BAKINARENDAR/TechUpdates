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

  const ARROW_RIGHT_SVG = `<svg class="inline-arrow-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;
  const ARROW_UP_RIGHT_SVG = `<svg class="inline-arrow-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>`;

  const isMobileView = () => window.innerWidth <= 960;

  // 1. Split-Pane Company Experiences Hub (/experiences)
  const grid = document.getElementById('expPublicGrid');
  const detailPane = document.getElementById('expDetailPane');
  const statusCount = document.getElementById('expStatusCount');

  if (grid && detailPane) {
    let companies = (window.__EXP_INITIAL_DATA__ && window.__EXP_INITIAL_DATA__.items) || [];
    let selectedSlug = null;
    let mobileSheetOpen = false;
    let pushedSheetHistory = false;

    const setMobileSheetState = (open) => {
      mobileSheetOpen = Boolean(open && isMobileView());
      detailPane.classList.toggle('mobile-sheet-open', mobileSheetOpen);
      document.body.classList.toggle('job-sheet-open', mobileSheetOpen);
      if (!mobileSheetOpen) {
        pushedSheetHistory = false;
      }
    };

    const closeMobileSheet = (updateUrl = true) => {
      const shouldPop = updateUrl && pushedSheetHistory && window.location.hash.startsWith('#exp-');
      setMobileSheetState(false);
      if (shouldPop) {
        history.back();
      } else if (updateUrl && window.location.hash.startsWith('#exp-')) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    };

    const renderDetailPane = (doc) => {
      if (!doc) {
        detailPane.innerHTML =
          '<div class="job-detail-placeholder"><strong>Select a company on the left</strong><span>Click any company card to read curated interview experiences here.</span></div>';
        return;
      }

      const links = Array.isArray(doc.links) ? doc.links : [];
      const pageUrl = `/experiences/${encodeURIComponent(doc.slug)}`;
      const fullShareUrl = `${window.location.origin}${pageUrl}`;
      const encodedCompany = encodeURIComponent(doc.company || '');

      const counts = {
        all: links.length,
        Selected: links.filter((l) => l.verdict === 'Selected').length,
        Rejected: links.filter((l) => l.verdict === 'Rejected').length,
        Pending: links.filter((l) => l.verdict === 'Pending').length
      };

      const gfgHubUrl = `https://www.geeksforgeeks.org/interview-experiences/?search=${encodedCompany}`;
      const lcSearchUrl = `https://leetcode.com/discuss/interview-experience?currentPage=1&orderBy=hot&query=${encodedCompany}`;
      const googleSiteUrl = `https://www.google.com/search?q=${encodeURIComponent(
        `"${doc.company}" interview experience site:geeksforgeeks.org OR site:leetcode.com/discuss`
      )}`;

      const initial = safeInitial(doc.company);
      const logoHtml = doc.logoUrl
        ? `<img src="${esc(doc.logoUrl)}" alt="${esc(doc.company)}" onerror="this.parentElement.innerHTML='<span class=\\'jcard-logo-fallback\\'>${initial}</span>'" />`
        : `<span class="jcard-logo-fallback">${initial}</span>`;

      let activeVerdict = 'all';

      detailPane.innerHTML = `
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
        </div>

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
            <span>${links.length} Curated Write-ups</span>
            <span>&middot;</span>
            <span>${esc(doc.summary || 'Verified candidate interview experiences')}</span>
          </div>

          <div class="exp-archive-strip">
            <span class="exp-archive-label">Live Archives:</span>
            <a href="${gfgHubUrl}" target="_blank" rel="nofollow noopener noreferrer" class="exp-archive-pill"><span>GeeksforGeeks</span>${ARROW_UP_RIGHT_SVG}</a>
            <a href="${lcSearchUrl}" target="_blank" rel="nofollow noopener noreferrer" class="exp-archive-pill"><span>LeetCode Discuss</span>${ARROW_UP_RIGHT_SVG}</a>
            <a href="${googleSiteUrl}" target="_blank" rel="nofollow noopener noreferrer" class="exp-archive-pill"><span>All Write-ups</span>${ARROW_UP_RIGHT_SVG}</a>
          </div>

          <div class="hub-q-toolbar">
            <input type="text" id="expPaneSearch" class="hub-q-search" placeholder="Search role (SDE Intern, SDE-1), source (GFG, Medium), or title..." autocomplete="off" />
            <div class="hub-pill-row" id="expPaneVerdictPills">
              <button type="button" class="hub-filter-pill active" data-verdict="all">All (${counts.all})</button>
              <button type="button" class="hub-filter-pill" data-verdict="Selected">Selected (${counts.Selected})</button>
              <button type="button" class="hub-filter-pill" data-verdict="Rejected">Rejected (${counts.Rejected})</button>
              <button type="button" class="hub-filter-pill" data-verdict="Pending">Pending (${counts.Pending})</button>
            </div>
          </div>

          <div id="expPaneList" class="hub-q-list"></div>
        </div>

        <div class="pane-footer">
          <a href="/prep?category=company-dsa" class="btn-card-ghost pane-footer-secondary">Practice DSA</a>
          <a href="${pageUrl}" class="btn-card-apply pane-footer-apply"><span>Full Page</span>${ARROW_RIGHT_SVG}</a>
        </div>
      `;

      detailPane.scrollTop = 0;
      const scrollBody = detailPane.querySelector('.pane-scroll-body');
      if (scrollBody) scrollBody.scrollTop = 0;

      const listEl = document.getElementById('expPaneList');
      const searchEl = document.getElementById('expPaneSearch');

      const renderEntries = () => {
        const q = (searchEl?.value || '').trim().toLowerCase();
        const filtered = links.filter((l) => {
          const matchV = activeVerdict === 'all' || l.verdict === activeVerdict;
          const matchQ =
            !q ||
            (l.title || '').toLowerCase().includes(q) ||
            (l.role || '').toLowerCase().includes(q) ||
            (l.source || '').toLowerCase().includes(q) ||
            (l.offerType || '').toLowerCase().includes(q);
          return matchV && matchQ;
        });

        if (!filtered.length) {
          listEl.innerHTML = '<p style="color:var(--muted); padding:12px 0;">No interview experiences match your filter.</p>';
          return;
        }

        listEl.innerHTML = filtered
          .map((l) => {
            const fallbackSearch = `https://www.google.com/search?q=${encodeURIComponent(
              `${l.title} ${l.source || ''}`
            )}`;
            const verdictClass = esc((l.verdict || 'selected').toLowerCase());
            return `
              <div class="hub-q-row">
                <div style="flex:1; min-width:190px;">
                  <a href="${esc(l.url)}" target="_blank" rel="nofollow noopener noreferrer" class="hub-q-title">${esc(l.title)}</a>
                  <div class="hub-q-badges">
                    <span class="hub-q-tag src">${esc(l.source || 'External')}</span>
                    <span class="hub-q-tag ${verdictClass}">${esc(l.verdict || 'Selected')}</span>
                    <span class="hub-q-tag">${esc(l.role || 'SDE')}</span>
                    <span class="hub-q-tag">${esc(l.offerType || 'Off-Campus')}</span>
                  </div>
                </div>
                <div class="exp-row-actions">
                  <a href="${esc(fallbackSearch)}" target="_blank" rel="nofollow noopener noreferrer" class="btn-card-ghost"><span>Search</span>${ARROW_UP_RIGHT_SVG}</a>
                  <a href="${esc(l.url)}" target="_blank" rel="nofollow noopener noreferrer" class="btn-card-apply"><span>Read</span>${ARROW_UP_RIGHT_SVG}</a>
                </div>
              </div>`;
          })
          .join('');
      };

      document.getElementById('expCloseSheetBtn')?.addEventListener('click', () => closeMobileSheet(true));
      detailPane.querySelectorAll('[data-copy-share="1"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(fullShareUrl).catch(() => {});
          }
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

      if (isMobileView() && openSheetOnMobile) {
        setMobileSheetState(true);
      }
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
      if (match) {
        selectCompany(decodeURIComponent(match[1]), { openSheetOnMobile: true, pushHash: false });
      } else if (mobileSheetOpen) {
        setMobileSheetState(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileSheetOpen) {
        closeMobileSheet(true);
      }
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

    if (companies.length) {
      bootList(companies);
    } else {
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
    const doc = window.__EXP_DETAIL__;
    const links = Array.isArray(doc.links) ? doc.links : [];
    const encodedCompany = encodeURIComponent(doc.company || '');
    const breadcrumbEl = document.getElementById('expBreadcrumbCurrent');
    if (breadcrumbEl) breadcrumbEl.textContent = doc.company || 'Company';

    const gfgHubUrl = `https://www.geeksforgeeks.org/interview-experiences/?search=${encodedCompany}`;
    const lcSearchUrl = `https://leetcode.com/discuss/interview-experience?currentPage=1&orderBy=hot&query=${encodedCompany}`;
    const googleSiteUrl = `https://www.google.com/search?q=${encodeURIComponent(
      `"${doc.company}" interview experience site:geeksforgeeks.org OR site:leetcode.com/discuss`
    )}`;

    const initial = safeInitial(doc.company);
    const logoMarkup = doc.logoUrl
      ? `<img src="${esc(doc.logoUrl)}" alt="${esc(doc.company)}" class="exp-sheet-logo" onerror="this.outerHTML='<span class=\\'exp-sheet-logo-fallback\\'>${initial}</span>'" />`
      : `<span class="exp-sheet-logo-fallback">${initial}</span>`;

    detailBox.innerHTML = `
      <div class="exp-sheet-header">
        <div class="exp-sheet-identity">
          ${logoMarkup}
          <div>
            <h1 style="font-size:1.5rem; margin:0 0 4px; color:var(--dark);">${esc(doc.title || `${doc.company} Interview Experiences`)}</h1>
            <p style="margin:0; color:var(--muted); font-size:0.9rem;">${esc(doc.summary || '')} &bull; <strong>${links.length} Curated Topics</strong></p>
          </div>
        </div>
        <a href="/experiences" class="btn-card-ghost" style="text-decoration:none;">&larr; All Companies</a>
      </div>

      <div class="exp-archive-bar">
        <span class="exp-archive-label">Live Archives:</span>
        <a href="${gfgHubUrl}" target="_blank" rel="nofollow noopener noreferrer" class="exp-archive-pill"><span>GeeksforGeeks (${esc(doc.company)})</span>${ARROW_UP_RIGHT_SVG}</a>
        <a href="${lcSearchUrl}" target="_blank" rel="nofollow noopener noreferrer" class="exp-archive-pill"><span>LeetCode Discuss (${esc(doc.company)})</span>${ARROW_UP_RIGHT_SVG}</a>
        <a href="${googleSiteUrl}" target="_blank" rel="nofollow noopener noreferrer" class="exp-archive-pill"><span>All Write-ups</span>${ARROW_UP_RIGHT_SVG}</a>
      </div>

      <div class="exp-filter-row">
        <input type="text" id="expInnerSearch" placeholder="Search role (e.g., SDE Intern, SDE-1), source (GFG, Medium), or title..." />
        <select id="expInnerVerdict">
          <option value="all">All Verdicts (${links.length})</option>
          <option value="Selected">Selected</option>
          <option value="Rejected">Rejected</option>
          <option value="Pending">Pending</option>
        </select>
      </div>

      <div id="expLinksList" class="exp-detail-list"></div>
    `;

    const renderLinks = () => {
      const q = (document.getElementById('expInnerSearch')?.value || '').toLowerCase();
      const verdict = document.getElementById('expInnerVerdict')?.value || 'all';
      const filtered = links.filter((l) => {
        const matchV = verdict === 'all' || l.verdict === verdict;
        const matchQ =
          !q ||
          (l.title || '').toLowerCase().includes(q) ||
          (l.role || '').toLowerCase().includes(q) ||
          (l.source || '').toLowerCase().includes(q) ||
          (l.offerType || '').toLowerCase().includes(q);
        return matchV && matchQ;
      });

      const listEl = document.getElementById('expLinksList');
      if (!filtered.length) {
        listEl.innerHTML = '<p style="color:var(--muted);">No interview experiences match your filter.</p>';
        return;
      }

      listEl.innerHTML = filtered
        .map((l) => {
          const fallbackSearch = `https://www.google.com/search?q=${encodeURIComponent(
            `${l.title} ${l.source || ''}`
          )}`;
          const verdictClass = esc((l.verdict || 'selected').toLowerCase());
          return `
            <div class="q-row">
              <div style="flex:1; min-width:200px;">
                <a href="${esc(l.url)}" target="_blank" rel="nofollow noopener noreferrer" class="q-row-title">
                  ${esc(l.title)}
                </a>
                <div class="q-badges">
                  <span class="q-tag src">${esc(l.source || 'External')}</span>
                  <span class="q-tag ${verdictClass}">${esc(l.verdict || 'Selected')}</span>
                  <span class="q-tag">${esc(l.role || 'SDE')}</span>
                  <span class="q-tag">${esc(l.offerType || 'Off-Campus')}</span>
                </div>
              </div>
              <div class="exp-row-actions">
                <a href="${esc(fallbackSearch)}" target="_blank" rel="nofollow noopener noreferrer" class="btn-card-ghost"><span>Search</span>${ARROW_UP_RIGHT_SVG}</a>
                <a href="${esc(l.url)}" target="_blank" rel="nofollow noopener noreferrer" class="btn-card-apply"><span>Direct Link</span>${ARROW_UP_RIGHT_SVG}</a>
              </div>
            </div>`;
        })
        .join('');
    };

    document.getElementById('expInnerSearch')?.addEventListener('input', renderLinks);
    document.getElementById('expInnerVerdict')?.addEventListener('change', renderLinks);
    renderLinks();
  }
})();
