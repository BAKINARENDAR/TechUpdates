(() => {
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // 1. Company Grid (/oa)
  const grid = document.getElementById('oaPublicGrid');
  if (grid) {
    let companies = (window.__OA_INITIAL_DATA__ && window.__OA_INITIAL_DATA__.items) || [];

    const renderGrid = () => {
      const q = (document.getElementById('oaCompanySearch')?.value || '').toLowerCase();
      const filtered = companies.filter(
        (c) => !q || (c.company || '').toLowerCase().includes(q) || (c.title || '').toLowerCase().includes(q)
      );
      if (!filtered.length) {
        grid.innerHTML = '<p style="color:#64748b;">No companies added yet. Add company OA links from Admin Workspace.</p>';
        return;
      }
      grid.innerHTML = filtered
        .map((c) => {
          const count = c.questionCount ?? (Array.isArray(c.links) ? c.links.length : 0);
          return `
          <a href="/oa/${esc(c.slug)}" class="comp-card">
            <div>
              <div class="comp-card-head">
                ${c.logoUrl ? `<img src="${esc(c.logoUrl)}" alt="${esc(c.company)}" class="comp-card-logo" />` : ''}
                <div>
                  <strong style="font-size:1.1rem; color:#0f172a; display:block;">${esc(c.company)}</strong>
                  <span style="font-size:0.8rem; color:#64748b;">Online Assessment Sheet</span>
                </div>
              </div>
              <p style="font-size:0.85rem; color:#475569; margin:0; line-height:1.5;">${esc(c.summary || '')}</p>
            </div>
            <div>
              <span class="comp-count-pill">${count} Curated OA Questions &rarr;</span>
            </div>
          </a>`;
        })
        .join('');
    };

    document.getElementById('oaCompanySearch')?.addEventListener('input', renderGrid);
    if (companies.length) renderGrid();
    else {
      fetch('/api/oa')
        .then((r) => r.json())
        .then((d) => {
          companies = Array.isArray(d) ? d : [];
          renderGrid();
        });
    }
  }

  // 2. Company OA Question List (/oa/:slug)
  const detailBox = document.getElementById('oaDetailContainer');
  if (detailBox && window.__OA_DETAIL__) {
    const doc = window.__OA_DETAIL__;
    const links = Array.isArray(doc.links) ? doc.links : [];

    detailBox.innerHTML = `
      <div class="sheet-header">
        ${doc.logoUrl ? `<img src="${esc(doc.logoUrl)}" alt="${esc(doc.company)}" class="sheet-logo" />` : ''}
        <div>
          <h1 style="font-size:1.55rem; margin:0 0 4px; color:#0f172a;">${esc(doc.title)}</h1>
          <p style="margin:0; color:#475569; font-size:0.92rem;">${esc(doc.summary || '')} &bull; <strong>${links.length} Questions</strong></p>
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
        listEl.innerHTML = '<p style="color:#64748b;">No questions match your filter.</p>';
        return;
      }

      listEl.innerHTML = filtered
        .map(
          (l) => `
        <div class="q-row">
          <div>
            <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" style="font-size:1.02rem; font-weight:700; color:#0f172a; text-decoration:none;">
              ${esc(l.title)}
            </a>
            <div class="q-badges">
              <span class="q-tag src">${esc(l.source || 'External')}</span>
              <span class="q-tag ${(l.difficulty || 'medium').toLowerCase()}">${esc(l.difficulty || 'Medium')}</span>
              <span class="q-tag">${esc(l.examName || 'OA')}</span>
              <span class="q-tag">${esc(l.topic || 'DSA')}</span>
            </div>
          </div>
          <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="btn-solve">Solve / View &nearr;</a>
        </div>`
        )
        .join('');
    };

    document.getElementById('oaInnerSearch')?.addEventListener('input', renderLinks);
    document.getElementById('oaInnerDiff')?.addEventListener('change', renderLinks);
    renderLinks();
  }
})();
