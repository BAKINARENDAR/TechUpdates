(() => {
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // Hub Page Renderer (/oa)
  const grid = document.getElementById('oaPublicGrid');
  if (grid) {
    let items = (window.__OA_INITIAL_DATA__ && window.__OA_INITIAL_DATA__.items) || [];

    const render = () => {
      const q = (document.getElementById('oaPublicSearch')?.value || '').toLowerCase();
      const diff = document.getElementById('oaDiffFilter')?.value || 'all';
      const filtered = items.filter((item) => {
        const matchDiff = diff === 'all' || item.difficulty === diff;
        const matchText =
          !q ||
          (item.company || '').toLowerCase().includes(q) ||
          (item.title || '').toLowerCase().includes(q) ||
          (item.examName || '').toLowerCase().includes(q) ||
          (item.topic || '').toLowerCase().includes(q);
        return matchDiff && matchText;
      });

      if (!filtered.length) {
        grid.innerHTML = '<p style="color:#64748b;">No Online Assessment questions found matching your filter.</p>';
        return;
      }

      grid.innerHTML = filtered
        .map(
          (item) => `
        <a href="/oa/${esc(item.slug)}" class="oa-card">
          <div>
            <div class="oa-card-top">
              ${item.logoUrl ? `<img src="${esc(item.logoUrl)}" alt="${esc(item.company)}" class="oa-card-logo" />` : ''}
              <div>
                <div style="font-size:0.82rem; font-weight:700; color:#1d5ba7;">${esc(item.company)}</div>
                <div style="font-size:0.78rem; color:#64748b;">${esc(item.examName || 'Online Assessment')}</div>
              </div>
            </div>
            <h3 style="font-size:1.05rem; margin:0 0 8px; color:#0f172a;">${esc(item.title)}</h3>
          </div>
          <div class="oa-badges">
            <span class="oa-badge ${(item.difficulty || 'medium').toLowerCase()}">${esc(item.difficulty || 'Medium')}</span>
            <span class="oa-badge">${esc(item.topic || 'DSA')}</span>
            <span class="oa-badge">Batch ${esc(item.batch || '2026')}</span>
          </div>
        </a>`
        )
        .join('');
    };

    document.getElementById('oaPublicSearch')?.addEventListener('input', render);
    document.getElementById('oaDiffFilter')?.addEventListener('change', render);

    if (items.length) {
      render();
    } else {
      fetch('/api/oa')
        .then((r) => r.json())
        .then((data) => {
          items = Array.isArray(data) ? data : [];
          render();
        });
    }
  }

  // Detail Page Renderer (/oa/:slug)
  const detailBox = document.getElementById('oaDetailContainer');
  if (detailBox && window.__OA_DETAIL__) {
    const item = window.__OA_DETAIL__;
    detailBox.innerHTML = `
      <div style="display:flex; align-items:center; gap:14px;">
        ${item.logoUrl ? `<img src="${esc(item.logoUrl)}" alt="${esc(item.company)}" style="width:46px;height:46px;border-radius:10px;border:1px solid #e2e8f0;object-fit:contain;padding:4px;" />` : ''}
        <div>
          <div style="color:#1d5ba7; font-weight:800; font-size:0.92rem;">${esc(item.company)} &bull; ${esc(item.examName)}</div>
          <h1 style="font-size:1.55rem; margin:4px 0 0; color:#0f172a;">${esc(item.title)}</h1>
        </div>
      </div>

      <div class="oa-meta-row">
        <span class="oa-tag">${esc(item.difficulty)}</span>
        <span class="oa-tag">${esc(item.topic)}</span>
        <span class="oa-tag">Batch: ${esc(item.batch)}</span>
        <span class="oa-tag">${item.views || 0} Views</span>
      </div>

      <div class="oa-sec-title">Problem Statement</div>
      <div class="oa-pre">${esc(item.statement)}</div>

      ${item.constraints ? `<div class="oa-sec-title">Constraints</div><div class="oa-pre" style="font-family:monospace;">${esc(item.constraints)}</div>` : ''}
      ${item.sampleIO ? `<div class="oa-sec-title">Sample Input &amp; Output</div><div class="oa-pre" style="font-family:monospace;">${esc(item.sampleIO)}</div>` : ''}
      ${item.approach ? `<div class="oa-sec-title">Approach &amp; Complexity</div><div class="oa-pre">${esc(item.approach)}</div>` : ''}

      ${
        item.solutionCode
          ? `<div class="oa-sec-title">Optimal Solution (${esc(item.language || 'C++')})
               <button type="button" class="copy-code-btn" id="copyOaCodeBtn">Copy Code</button>
             </div>
             <pre class="oa-code"><code id="oaCodeBlock">${esc(item.solutionCode)}</code></pre>`
          : ''
      }
    `;

    document.getElementById('copyOaCodeBtn')?.addEventListener('click', function () {
      navigator.clipboard.writeText(item.solutionCode || '');
      this.textContent = 'Copied!';
      setTimeout(() => (this.textContent = 'Copy Code'), 2000);
    });
  }
})();
