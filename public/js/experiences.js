(() => {
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  // 1. Company Grid (/experiences)
  const grid = document.getElementById('expPublicGrid');
  if (grid) {
    let companies = (window.__EXP_INITIAL_DATA__ && window.__EXP_INITIAL_DATA__.items) || [];

    const renderGrid = () => {
      const q = (document.getElementById('expCompanySearch')?.value || '').trim().toLowerCase();
      const filtered = companies.filter(
        (c) =>
          !q ||
          (c.company || '').toLowerCase().includes(q) ||
          (c.title || '').toLowerCase().includes(q)
      );

      if (!filtered.length) {
        grid.innerHTML =
          '<p style="color:var(--muted);">No matching company interview experiences found.</p>';
        return;
      }

      grid.innerHTML = filtered
        .map((c) => {
          const count = c.experienceCount ?? (Array.isArray(c.links) ? c.links.length : 0);
          return `
            <a href="/experiences/${esc(c.slug)}" class="comp-card">
              <div>
                <div class="comp-card-head">
                  ${c.logoUrl ? `<img src="${esc(c.logoUrl)}" alt="${esc(c.company)}" class="comp-card-logo" loading="lazy" />` : ''}
                  <div>
                    <strong style="font-size:1.06rem; color:var(--dark); display:block;">${esc(c.company)}</strong>
                    <span style="font-size:0.8rem; color:var(--muted);">Interview Experiences</span>
                  </div>
                </div>
                <p style="font-size:0.85rem; color:var(--text); margin:0; line-height:1.5;">${esc(c.summary || '')}</p>
              </div>
              <div>
                <span class="comp-count-pill">${count} Curated Write-ups &rarr;</span>
              </div>
            </a>`;
        })
        .join('');
    };

    document.getElementById('expCompanySearch')?.addEventListener('input', renderGrid);
    if (companies.length) {
      renderGrid();
    } else {
      fetch('/api/experiences')
        .then((r) => r.json())
        .then((d) => {
          companies = Array.isArray(d) ? d : [];
          renderGrid();
        })
        .catch(() => {
          grid.innerHTML = '<p style="color:var(--muted);">Failed to load experiences.</p>';
        });
    }
  }

  // 2. Company Experiences Link Directory (/experiences/:slug)
  const detailBox = document.getElementById('expDetailContainer');
  if (detailBox && window.__EXP_DETAIL__) {
    const doc = window.__EXP_DETAIL__;
    const links = Array.isArray(doc.links) ? doc.links : [];
    const encodedCompany = encodeURIComponent(doc.company || '');

    const gfgHubUrl = `https://www.geeksforgeeks.org/interview-experiences/?search=${encodedCompany}`;
    const lcSearchUrl = `https://leetcode.com/discuss/interview-experience?currentPage=1&orderBy=hot&query=${encodedCompany}`;
    const googleSiteUrl = `https://www.google.com/search?q=${encodeURIComponent(
      `"${doc.company}" interview experience site:geeksforgeeks.org OR site:leetcode.com/discuss`
    )}`;

    detailBox.innerHTML = `
      <div class="sheet-header">
        ${doc.logoUrl ? `<img src="${esc(doc.logoUrl)}" alt="${esc(doc.company)}" class="sheet-logo" />` : ''}
        <div>
          <h1 style="font-size:1.55rem; margin:0 0 4px; color:var(--dark);">${esc(doc.title)}</h1>
          <p style="margin:0; color:var(--muted); font-size:0.92rem;">${esc(doc.summary || '')} &bull; <strong>${links.length} Curated Topics</strong></p>
        </div>
      </div>

      <div class="archive-bar">
        <span style="font-size:0.85rem; font-weight:700; color:var(--dark);">Verified Live Archives:</span>
        <a href="${gfgHubUrl}" target="_blank" rel="noopener noreferrer" class="btn-read" style="font-size:0.82rem; padding:6px 12px;">GeeksforGeeks (${esc(doc.company)}) &nearr;</a>
        <a href="${lcSearchUrl}" target="_blank" rel="noopener noreferrer" class="btn-read" style="font-size:0.82rem; padding:6px 12px;">LeetCode Discuss (${esc(doc.company)}) &nearr;</a>
        <a href="${googleSiteUrl}" target="_blank" rel="noopener noreferrer" class="btn-read" style="font-size:0.82rem; padding:6px 12px;">All Verified Write-ups &nearr;</a>
      </div>

      <div class="filter-row">
        <input type="text" id="expInnerSearch" placeholder="Search role (e.g., SDE Intern, SDE-1), source (GFG, Medium), or title..." />
        <select id="expInnerVerdict">
          <option value="all">All Verdicts</option>
          <option value="Selected">Selected</option>
          <option value="Rejected">Rejected</option>
          <option value="Pending">Pending</option>
        </select>
      </div>

      <div id="expLinksList"></div>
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
          (l.source || '').toLowerCase().includes(q);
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
            `${l.title}${l.source || ''}`
          )}`;
          return `
            <div class="q-row">
              <div>
                <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" style="font-size:1.02rem; font-weight:700; color:var(--dark); text-decoration:none;">
                  ${esc(l.title)}
                </a>
                <div class="q-badges">
                  <span class="q-tag src">${esc(l.source || 'External')}</span>
                  <span class="q-tag ${(l.verdict || 'selected').toLowerCase()}">${esc(l.verdict || 'Selected')}</span>
                  <span class="q-tag">${esc(l.role || 'SDE')}</span>
                  <span class="q-tag">${esc(l.offerType || 'Off-Campus')}</span>
                </div>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <a href="${esc(fallbackSearch)}" target="_blank" rel="noopener noreferrer" class="btn-card-ghost">Find Exact Post &nearr;</a>
                <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="btn-read">Direct Link &nearr;</a>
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
