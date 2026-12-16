(() => {
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // Hub Page (/experiences)
  const grid = document.getElementById('expPublicGrid');
  if (grid) {
    let items = (window.__EXP_INITIAL_DATA__ && window.__EXP_INITIAL_DATA__.items) || [];

    const render = () => {
      const q = (document.getElementById('expPublicSearch')?.value || '').toLowerCase();
      const verdict = document.getElementById('expVerdictFilter')?.value || 'all';
      const filtered = items.filter((item) => {
        const matchV = verdict === 'all' || item.verdict === verdict;
        const matchText =
          !q ||
          (item.company || '').toLowerCase().includes(q) ||
          (item.role || '').toLowerCase().includes(q) ||
          (item.title || '').toLowerCase().includes(q);
        return matchV && matchText;
      });

      if (!filtered.length) {
        grid.innerHTML = '<p style="color:#64748b;">No interview experiences published yet. Be the first to share yours!</p>';
        return;
      }

      grid.innerHTML = filtered
        .map((item) => {
          const vClass = `verdict-${(item.verdict || 'selected').toLowerCase()}`;
          return `
          <a href="/experiences/${esc(item.slug)}" class="exp-card">
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
                <div style="display:flex; align-items:center; gap:10px;">
                  ${item.logoUrl ? `<img src="${esc(item.logoUrl)}" alt="${esc(item.company)}" style="width:36px;height:36px;border-radius:8px;border:1px solid #e2e8f0;object-fit:contain;padding:4px;" />` : ''}
                  <div>
                    <strong style="color:#0f172a; display:block;">${esc(item.company)}</strong>
                    <span style="font-size:0.8rem; color:#64748b;">${esc(item.role)}</span>
                  </div>
                </div>
                <span class="verdict-pill ${vClass}">${esc(item.verdict)}</span>
              </div>
              <h3 style="font-size:1.02rem; margin:0 0 8px; color:#1e293b;">${esc(item.title)}</h3>
              <p style="font-size:0.86rem; color:#475569; margin:0 0 12px; line-height:1.5;">${esc(item.summary || '')}</p>
            </div>
            <div style="font-size:0.78rem; color:#64748b; border-top:1px solid #f1f5f9; padding-top:8px;">
              ${esc(item.offerType)} &bull; Batch ${esc(item.batch)} &bull; ${(item.rounds || []).length} Rounds
            </div>
          </a>`;
        })
        .join('');
    };

    document.getElementById('expPublicSearch')?.addEventListener('input', render);
    document.getElementById('expVerdictFilter')?.addEventListener('change', render);

    if (items.length) {
      render();
    } else {
      fetch('/api/experiences')
        .then((r) => r.json())
        .then((data) => {
          items = Array.isArray(data) ? data : [];
          render();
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

      const rounds = String(document.getElementById('stRounds').value || '')
        .split(/\n-{3,}\n/)
        .map((blk, idx) => {
          const lines = blk.trim().split('\n');
          if (!lines.length || !lines[0].trim()) return null;
          return lines.length === 1
            ? { roundName: `Round ${idx + 1}`, details: lines[0].trim() }
            : { roundName: lines[0].trim(), details: lines.slice(1).join('\n').trim() };
        })
        .filter(Boolean);

      const res = await fetch('/api/experiences/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company: document.getElementById('stCompany').value,
          role: document.getElementById('stRole').value,
          verdict: document.getElementById('stVerdict').value,
          offerType: document.getElementById('stOfferType').value,
          candidateName: document.getElementById('stName').value,
          batch: document.getElementById('stBatch').value,
          rounds,
          tips: document.getElementById('stTips').value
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

  // Detail Page (/experiences/:slug)
  const detailBox = document.getElementById('expDetailContainer');
  if (detailBox && window.__EXP_DETAIL__) {
    const item = window.__EXP_DETAIL__;
    detailBox.innerHTML = `
      <div style="display:flex; align-items:center; gap:14px; margin-bottom:12px;">
        ${item.logoUrl ? `<img src="${esc(item.logoUrl)}" alt="${esc(item.company)}" style="width:48px;height:48px;border-radius:10px;border:1px solid #e2e8f0;object-fit:contain;padding:4px;" />` : ''}
        <div>
          <h1 style="font-size:1.55rem; margin:0; color:#0f172a;">${esc(item.title)}</h1>
          <div style="font-size:0.86rem; color:#475569; margin-top:4px;">
            <strong>${esc(item.company)}</strong> &bull; ${esc(item.role)} &bull; ${esc(item.offerType)} &bull; Batch ${esc(item.batch)}
            ${item.ctcOrStipend ? ` &bull; <strong>${esc(item.ctcOrStipend)}</strong>` : ''}
          </div>
        </div>
      </div>

      <div style="margin:18px 0;">
        ${(item.rounds || [])
          .map(
            (r) => `
          <div class="round-card">
            <h2>${esc(r.roundName)}</h2>
            <p>${esc(r.details)}</p>
          </div>`
          )
          .join('')}
      </div>

      ${
        item.tips
          ? `<div class="tips-box">
              <strong style="color:#c2410c; display:block; margin-bottom:6px;">Preparation Tips for Candidates</strong>
              <p style="margin:0; white-space:pre-wrap; color:#1e293b; line-height:1.6;">${esc(item.tips)}</p>
            </div>`
          : ''
      }
    `;
  }
})();
