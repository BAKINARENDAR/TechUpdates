(() => {
  const getPass = () => sessionStorage.getItem('tu_admin_pass') || localStorage.getItem('adminPassword') || '';
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const panels = {
    jobs: document.getElementById('jobsAdminPanel'),
    prep: document.getElementById('prepAdminPanel'),
    oa: document.getElementById('oaAdminPanel'),
    exp: document.getElementById('expAdminPanel')
  };
  const tabs = {
    jobs: document.getElementById('tabJobsBtn'),
    prep: document.getElementById('tabPrepBtn'),
    oa: document.getElementById('tabOaBtn'),
    exp: document.getElementById('tabExpBtn')
  };

  const switchWorkspaceTab = (target) => {
    Object.keys(panels).forEach((k) => {
      if (panels[k]) panels[k].style.display = k === target ? 'block' : 'none';
      if (tabs[k]) tabs[k].classList.toggle('active', k === target);
    });
    if (target === 'oa') loadAdminOa();
    if (target === 'exp') loadAdminExp();
  };

  if (tabs.oa) tabs.oa.addEventListener('click', () => switchWorkspaceTab('oa'));
  if (tabs.exp) tabs.exp.addEventListener('click', () => switchWorkspaceTab('exp'));
  if (tabs.jobs) tabs.jobs.addEventListener('click', () => {
    if (panels.oa) panels.oa.style.display = 'none';
    if (panels.exp) panels.exp.style.display = 'none';
    tabs.oa?.classList.remove('active');
    tabs.exp?.classList.remove('active');
  });
  if (tabs.prep) tabs.prep.addEventListener('click', () => {
    if (panels.oa) panels.oa.style.display = 'none';
    if (panels.exp) panels.exp.style.display = 'none';
    tabs.oa?.classList.remove('active');
    tabs.exp?.classList.remove('active');
  });

  // --- OA QUESTIONS LOGIC ---
  let allOa = [];
  let editingOaId = null;

  const loadAdminOa = async () => {
    try {
      const res = await fetch('/api/oa');
      allOa = await res.json();
      const countEl = document.getElementById('navOaCount');
      if (countEl) countEl.textContent = allOa.length;
      renderOaList();
    } catch (e) {
      console.error(e);
    }
  };

  const renderOaList = () => {
    const wrap = document.getElementById('adminOaList');
    if (!wrap) return;
    const q = (document.getElementById('oaSearchInput')?.value || '').toLowerCase();
    const filtered = allOa.filter(
      (i) =>
        !q ||
        i.company.toLowerCase().includes(q) ||
        i.title.toLowerCase().includes(q) ||
        (i.examName || '').toLowerCase().includes(q)
    );
    if (!filtered.length) {
      wrap.innerHTML = '<p style="color:var(--ink-muted); padding:14px 0;">No OA questions yet.</p>';
      return;
    }
    wrap.innerHTML = filtered
      .map(
        (item) => `
      <div class="admin-job-item">
        <div>
          <strong>${esc(item.company)}</strong> — ${esc(item.title)}
          <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:3px;">
            ${esc(item.examName)} &bull; ${esc(item.topic)} &bull; ${esc(item.difficulty)} &bull; ${item.views || 0} views
          </div>
        </div>
        <div style="display:flex; gap:6px;">
          <button type="button" class="btn-sm btn-copy" onclick="navigator.clipboard.writeText('https://techupdates.me/oa/${esc(item.slug)}'); this.textContent='Copied!';">Copy URL</button>
          <button type="button" class="btn-sm btn-edit" onclick="window.__editOa('${esc(item.slug)}')">Edit</button>
          <button type="button" class="btn-sm btn-danger" onclick="window.__deleteOa('${item._id}')">Delete</button>
        </div>
      </div>`
      )
      .join('');
  };

  document.getElementById('oaSearchInput')?.addEventListener('input', renderOaList);

  window.__editOa = async (slug) => {
    const res = await fetch(`/api/oa/${slug}`);
    const item = await res.json();
    editingOaId = item._id;
    document.getElementById('oaFormHeading').textContent = 'Edit OA Question';
    document.getElementById('oaSubmitBtn').textContent = 'Update OA Question';
    document.getElementById('oaCancelBtn').style.display = 'inline-block';
    document.getElementById('oaCompany').value = item.company || '';
    document.getElementById('oaExamName').value = item.examName || '';
    document.getElementById('oaTitle').value = item.title || '';
    document.getElementById('oaTopic').value = item.topic || '';
    document.getElementById('oaDifficulty').value = item.difficulty || 'Medium';
    document.getElementById('oaBatch').value = item.batch || '2026 / 2027';
    document.getElementById('oaLanguage').value = item.language || 'C++';
    document.getElementById('oaStatement').value = item.statement || '';
    document.getElementById('oaConstraints').value = item.constraints || '';
    document.getElementById('oaSampleIO').value = item.sampleIO || '';
    document.getElementById('oaApproach').value = item.approach || '';
    document.getElementById('oaSolutionCode').value = item.solutionCode || '';
    document.getElementById('oaForm').scrollIntoView({ behavior: 'smooth' });
  };

  window.__deleteOa = async (id) => {
    if (!confirm('Delete this OA question?')) return;
    await fetch(`/api/oa/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-password': getPass() }
    });
    loadAdminOa();
  };

  document.getElementById('oaCancelBtn')?.addEventListener('click', () => {
    editingOaId = null;
    document.getElementById('oaForm').reset();
    document.getElementById('oaFormHeading').textContent = 'Publish OA Question';
    document.getElementById('oaSubmitBtn').textContent = 'Publish OA Question';
    document.getElementById('oaCancelBtn').style.display = 'none';
  });

  document.getElementById('oaForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById('oaStatus');
    statusEl.textContent = 'Saving...';
    const payload = {
      company: document.getElementById('oaCompany').value,
      examName: document.getElementById('oaExamName').value,
      title: document.getElementById('oaTitle').value,
      topic: document.getElementById('oaTopic').value,
      difficulty: document.getElementById('oaDifficulty').value,
      batch: document.getElementById('oaBatch').value,
      language: document.getElementById('oaLanguage').value,
      statement: document.getElementById('oaStatement').value,
      constraints: document.getElementById('oaConstraints').value,
      sampleIO: document.getElementById('oaSampleIO').value,
      approach: document.getElementById('oaApproach').value,
      solutionCode: document.getElementById('oaSolutionCode').value
    };
    const url = editingOaId ? `/api/oa/${editingOaId}` : '/api/oa';
    const method = editingOaId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-admin-password': getPass() },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      statusEl.style.color = 'var(--red)';
      statusEl.textContent = data.message || 'Error saving';
      return;
    }
    statusEl.style.color = 'var(--green)';
    statusEl.textContent = editingOaId ? 'Updated!' : `Published: https://techupdates.me/oa/${data.slug}`;
    document.getElementById('oaCancelBtn').click();
    loadAdminOa();
  });

  // --- INTERVIEW EXPERIENCES LOGIC ---
  let allExp = [];
  let editingExpId = null;

  const parseRoundsText = (raw) =>
    String(raw || '')
      .split(/\n-{3,}\n/)
      .map((block, idx) => {
        const lines = block.trim().split('\n');
        if (!lines.length || !lines[0].trim()) return null;
        if (lines.length === 1) {
          return { roundName: `Round ${idx + 1}`, details: lines[0].trim() };
        }
        return {
          roundName: lines[0].trim(),
          details: lines.slice(1).join('\n').trim()
        };
      })
      .filter(Boolean);

  document.getElementById('expSmartParseBtn')?.addEventListener('click', () => {
    const raw = document.getElementById('expRawPaste').value.trim();
    if (!raw) return;
    const formatted = raw.replace(/(?:^|\n)(Round\s*\d+[^\n]*|Technical\s*Round[^\n]*|HR\s*Round[^\n]*|Online\s*Assessment[^\n]*)/gi, '\n---\n$1');
    document.getElementById('expRoundsText').value = formatted.replace(/^\n---\n/, '').trim();
  });

  const loadAdminExp = async () => {
    try {
      const res = await fetch('/api/experiences/admin/all', {
        headers: { 'x-admin-password': getPass() }
      });
      allExp = await res.json();
      const countEl = document.getElementById('navExpCount');
      if (countEl) countEl.textContent = Array.isArray(allExp) ? allExp.length : 0;
      renderExpList();
    } catch (e) {
      console.error(e);
    }
  };

  const renderExpList = () => {
    const wrap = document.getElementById('adminExpList');
    if (!wrap || !Array.isArray(allExp)) return;
    const q = (document.getElementById('expSearchInput')?.value || '').toLowerCase();
    const filtered = allExp.filter(
      (i) =>
        !q ||
        i.company.toLowerCase().includes(q) ||
        i.role.toLowerCase().includes(q) ||
        i.verdict.toLowerCase().includes(q)
    );
    if (!filtered.length) {
      wrap.innerHTML = '<p style="color:var(--ink-muted); padding:14px 0;">No experiences yet.</p>';
      return;
    }
    wrap.innerHTML = filtered
      .map(
        (item) => `
      <div class="admin-job-item">
        <div>
          <strong>${esc(item.company)}</strong> — ${esc(item.role)}
          <span style="font-size:0.74rem; padding:2px 7px; border-radius:4px; margin-left:6px; background:${item.status === 'pending' ? '#fef3c7' : '#dcfce7'}; color:${item.status === 'pending' ? '#b45309' : '#15803d'};">
            ${item.status === 'pending' ? 'PENDING REVIEW' : esc(item.verdict)}
          </span>
          <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:3px;">
            ${esc(item.offerType)} &bull; Batch ${esc(item.batch)} &bull; By ${esc(item.candidateName)}
          </div>
        </div>
        <div style="display:flex; gap:6px;">
          ${item.status === 'pending' ? `<button type="button" class="btn-sm btn-copy" onclick="window.__approveExp('${item._id}')">Approve &amp; Publish</button>` : `<button type="button" class="btn-sm btn-copy" onclick="navigator.clipboard.writeText('https://techupdates.me/experiences/${esc(item.slug)}'); this.textContent='Copied!';">Copy URL</button>`}
          <button type="button" class="btn-sm btn-edit" onclick="window.__editExp('${item._id}')">Edit</button>
          <button type="button" class="btn-sm btn-danger" onclick="window.__deleteExp('${item._id}')">Delete</button>
        </div>
      </div>`
      )
      .join('');
  };

  document.getElementById('expSearchInput')?.addEventListener('input', renderExpList);

  window.__approveExp = async (id) => {
    await fetch(`/api/experiences/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-admin-password': getPass() },
      body: JSON.stringify({ status: 'published' })
    });
    loadAdminExp();
  };

  window.__editExp = (id) => {
    const item = allExp.find((e) => e._id === id);
    if (!item) return;
    editingExpId = item._id;
    document.getElementById('expFormHeading').textContent = 'Edit Interview Experience';
    document.getElementById('expSubmitBtn').textContent = 'Update Experience';
    document.getElementById('expCancelBtn').style.display = 'inline-block';
    document.getElementById('expCompany').value = item.company || '';
    document.getElementById('expRole').value = item.role || '';
    document.getElementById('expVerdict').value = item.verdict || 'Selected';
    document.getElementById('expOfferType').value = item.offerType || 'Off-Campus';
    document.getElementById('expCtc').value = item.ctcOrStipend || '';
    document.getElementById('expCandidate').value = item.candidateName || '';
    document.getElementById('expBatch').value = item.batch || '2026';
    document.getElementById('expTitle').value = item.title || '';
    document.getElementById('expTips').value = item.tips || '';
    document.getElementById('expRoundsText').value = (item.rounds || [])
      .map((r) => `${r.roundName}\n${r.details}`)
      .join('\n---\n');
    document.getElementById('expForm').scrollIntoView({ behavior: 'smooth' });
  };

  window.__deleteExp = async (id) => {
    if (!confirm('Delete this interview experience?')) return;
    await fetch(`/api/experiences/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-password': getPass() }
    });
    loadAdminExp();
  };

  document.getElementById('expCancelBtn')?.addEventListener('click', () => {
    editingExpId = null;
    document.getElementById('expForm').reset();
    document.getElementById('expFormHeading').textContent = 'Publish Interview Experience';
    document.getElementById('expSubmitBtn').textContent = 'Publish Experience';
    document.getElementById('expCancelBtn').style.display = 'none';
  });

  document.getElementById('expForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById('expStatus');
    statusEl.textContent = 'Saving...';
    const rounds = parseRoundsText(document.getElementById('expRoundsText').value);
    const payload = {
      company: document.getElementById('expCompany').value,
      role: document.getElementById('expRole').value,
      verdict: document.getElementById('expVerdict').value,
      offerType: document.getElementById('expOfferType').value,
      ctcOrStipend: document.getElementById('expCtc').value,
      candidateName: document.getElementById('expCandidate').value,
      batch: document.getElementById('expBatch').value,
      title: document.getElementById('expTitle').value,
      tips: document.getElementById('expTips').value,
      rounds,
      status: 'published'
    };
    const url = editingExpId ? `/api/experiences/${editingExpId}` : '/api/experiences';
    const method = editingExpId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-admin-password': getPass() },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      statusEl.style.color = 'var(--red)';
      statusEl.textContent = data.message || 'Error saving';
      return;
    }
    statusEl.style.color = 'var(--green)';
    statusEl.textContent = editingExpId ? 'Updated!' : `Published: https://techupdates.me/experiences/${data.slug}`;
    document.getElementById('expCancelBtn').click();
    loadAdminExp();
  });

  // Initial badge count load once logged in
  setTimeout(() => {
    if (getPass()) {
      loadAdminOa();
      loadAdminExp();
    }
  }, 800);
})();
