(() => {
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // 1. Company Grid (/experiences)
  const grid = document.getElementById('expPublicGrid');
  if (grid) {
    let companies = (window.__EXP_INITIAL_DATA__ && window.__EXP_INITIAL_DATA__.items) || [];

    const renderGrid = () => {
      const q = (document.getElementById('expCompanySearch')?.value || '').toLowerCase();
      const filtered = companies.filter(
        (c) => !q || (c.company || '').toLowerCase().includes(q) || (c.title || '').toLowerCase().includes(q)
      );
      if (!filtered.length) {
        grid.innerHTML = '<p style="color:#64748b;">No company interview experiences added yet.</p>';
        return;
      }
      grid.innerHTML = filtered
        .map((c) => {
          const count = c.experienceCount ?? (Array.isArray(c.links) ? c.links.length : 0);
          return `
          <a href="/experiences/${esc(c.slug)}" class="comp-card">
            <div>
              <div class="comp-card-head">
                ${c.logoUrl ? `<img src="${esc(c.logoUrl)}" alt="${esc(c.company)}" class="comp-card-logo" />` : ''}
                <div>
                  <strong style="font-size:1.1rem; color:#0f172a; display:block;">${esc(c.company)}</strong>
                  <span style="font-size:0.8rem; color:#64748b;">Interview Experiences</span>
                </div>
              </div>
              <p style="font-size:0.85rem; color:#475569; margin:0; line-height:1.5;">${esc(c.summary || '')}</p>
            </div>
            <div>
              <span class="comp-count-pill">${count} Curated Experiences &rarr;</span>
            </div>
          </a>`;
        })
        .join('');
    };

    document.getElementById('expCompanySearch')?.addEventListener('input', renderGrid);
    if (companies.length) renderGrid();
    else {
      fetch('/api/experiences')
        .then((r) => r.json())
        .then((d) => {
          companies = Array.isArray(d) ? d : [];
          renderGrid();
        });
    }

    // Modal handlers
    const modal = document.getElementById('shareExpModal');
    document.getElementById('openShareExpBtn')?.addEventListener('click', () => (modal.style.display = 'flex'));
    document.getElementById('closeShareExpBtn')?.addEventListener('click', () => (modal.style.display = 'none'));

    document.getElementById('studentExpForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const statusEl = document.getElementById('stSubmitStatus');
      statusEl.textContent = 'Submitting...';
      const res = await fetch('/api/experiences/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company: document.getElementById('stCompany').value,
          title: document.getElementById('stTitle').value,
          url: document.getElementById('stUrl').value,
          role: document.getElementById('stRole').value,
          verdict: document.getElementById('stVerdict').value
        })
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.style.color = '#b91c1c';
        statusEl.textContent = data.message || 'Submission failed';
        return;
      }
      statusEl.style.color = '#15803d';
      statusEl.textContent = data.message;
      document.getElementById('studentExpForm').reset();
    });
  }

  // 2. Company Experiences Link Directory (/experiences/:slug)
  const detailBox = document.getElementById('expDetailContainer');
  if (detailBox && window.__EXP_DETAIL__) {
    const doc = window.__EXP_DETAIL__;
    const links = Array.isArray(doc.links) ? doc.links : [];

    detailBox.innerHTML = `
      <div class="sheet-header">
        ${doc.logoUrl ? `<img src="${esc(doc.logoUrl)}" alt="${esc(doc.company)}" class="sheet-logo" />` : ''}
        <div>
          <h1 style="font-size:1.55rem; margin:0 0 4px; color:#0f172a;">${esc(doc.title)}</h1>
          <p style="margin:0; color:#475569; font-size:0.92rem;">${esc(doc.summary || '')} &bull; <strong>${links.length} Experiences</strong></p>
        </div>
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
        listEl.innerHTML = '<p style="color:#64748b;">No interview experiences match your filter.</p>';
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
              <span class="q-tag ${(l.verdict || 'selected').toLowerCase()}">${esc(l.verdict || 'Selected')}</span>
              <span class="q-tag">${esc(l.role || 'SDE')}</span>
              <span class="q-tag">${esc(l.offerType || 'Off-Campus')}</span>
            </div>
          </div>
          <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="btn-read">Read Experience &nearr;</a>
        </div>`
        )
        .join('');
    };

    document.getElementById('expInnerSearch')?.addEventListener('input', renderLinks);
    document.getElementById('expInnerVerdict')?.addEventListener('change', renderLinks);
    renderLinks();
  }
})();
