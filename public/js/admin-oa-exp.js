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

  tabs.oa?.addEventListener('click', () => switchWorkspaceTab('oa'));
  tabs.exp?.addEventListener('click', () => switchWorkspaceTab('exp'));
  [tabs.jobs, tabs.prep].forEach((btn) =>
    btn?.addEventListener('click', () => {
      if (panels.oa) panels.oa.style.display = 'none';
      if (panels.exp) panels.exp.style.display = 'none';
      tabs.oa?.classList.remove('active');
      tabs.exp?.classList.remove('active');
    })
  );

  // Auto-detect Company Name from pasted titles or URL slugs
  const detectCompanyFromText = (rawText) => {
    const firstLine = String(rawText || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean);
    if (!firstLine) return '';

    // 1. Check custom title prefix before "|" (e.g. "Amazon Interview Experience...")
    const titlePart = firstLine.split('|')[0].trim();
    if (titlePart && !/^https?:\/\//i.test(titlePart)) {
      const m = titlePart.match(/^([A-Za-z0-9.&+-]+(?:\s+[A-Za-z0-9.&+-]+)?)\s+(?:Interview|SWE|SDE|OA|Online|Off-Campus|On-Campus)/i);
      if (m && m[1]) return m[1].trim();
      const firstWord = titlePart.split(/\s+/)[0];
      if (firstWord && firstWord.length > 1) return firstWord;
    }

    // 2. Fallback: extract first slug word from URL (e.g. .../amazon-interview-experience...)
    const urlMatch = firstLine.match(/https?:\/\/[^\s|]+/i);
    if (urlMatch) {
      try {
        const u = new URL(urlMatch[0]);
        const parts = u.pathname.split('/').filter(Boolean);
        const slug = parts[parts.length - 1] || '';
        const slugWord = slug.split('-')[0];
        if (slugWord && slugWord.length > 1 && !['problems', 'discuss', 'article'].includes(slugWord.toLowerCase())) {
          return slugWord.charAt(0).toUpperCase() + slugWord.slice(1);
        }
      } catch {}
    }
    return '';
  };

  // Turn any URL slug into a clean human-readable title if no custom title was given
  const titleFromUrl = (url, fallback) => {
    try {
      const u = new URL(url);
      const parts = u.pathname.split('/').filter(Boolean);
      const slug = parts[parts.length - 1] || '';
      const clean = slug
        .replace(/\.[a-z0-9]+$/i, '')
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .trim();
      return clean.length > 3 ? clean : fallback;
    } catch {
      return fallback;
    }
  };

  // Parse bulk lines: supports "https://..." OR "Title | https://... | Tag"
  const parseBulkLines = (rawText, defaults = {}) =>
    String(rawText || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split('|').map((p) => p.trim());
        if (parts.length === 1 && /^https?:\/\//i.test(parts[0])) {
          return {
            ...defaults,
            url: parts[0],
            title: titleFromUrl(parts[0], defaults.defaultTitle || 'Curated Resource')
          };
        }
        const urlPart = parts.find((p) => /^https?:\/\//i.test(p));
        if (!urlPart) return null;
        const titlePart = parts[0] !== urlPart ? parts[0] : titleFromUrl(urlPart, defaults.defaultTitle || 'Curated Resource');
        const extraPart = parts[2] || '';
        return {
          ...defaults,
          title: titlePart,
          url: urlPart,
          ...(extraPart ? { topic: extraPart, role: extraPart } : {})
        };
      })
      .filter(Boolean);

  // --- OA PANEL FOR BULK COMPANY LINKS ---
  const oaPanel = document.getElementById('oaAdminPanel');
  if (oaPanel) {
    oaPanel.innerHTML = `
      <div class="ws-topbar">
        <div>
          <h1 class="ws-page-title">Company-Wise OA Links Studio</h1>
          <p class="ws-page-sub">Paste LeetCode, GeeksforGeeks, Codeforces, or HackerRank OA links to build each company's OA sheet.</p>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <div>
            <h2>Add / Append Company OA Question Links</h2>
            <p>Paste 1 URL per line, or format as: <strong>Problem Title | https://link... | Topic</strong></p>
          </div>
        </div>
        <form id="oaBulkForm">
          <div class="form-grid">
            <div class="form-group">
              <label>Company Name *</label>
              <input type="text" id="oaBulkCompany" placeholder="Auto-detected on paste (or type e.g. Amazon, Juspay)" required />
            </div>
            <div class="form-group">
              <label>Drive / Exam Tag</label>
              <input type="text" id="oaBulkExam" placeholder="e.g., TCS NQT / Amazon SDE OA" value="Online Assessment" />
            </div>
            <div class="form-group">
              <label>Default Difficulty</label>
              <select id="oaBulkDiff">
                <option value="Easy">Easy</option>
                <option value="Medium" selected>Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
            <div class="form-group">
              <label>Custom Sheet Title (Optional)</label>
              <input type="text" id="oaBulkTitle" placeholder="Leave blank for: [Company] Online Assessment (OA) Questions (2026-27)" />
            </div>
            <div class="form-group full">
              <label>Paste OA Question Links (1 per line) *</label>
              <textarea id="oaBulkLinks" rows="7" placeholder="https://leetcode.com/problems/trapping-rain-water/&#10;Minimum Operations to Equalize | https://www.geeksforgeeks.org/... | DP" required></textarea>
            </div>
          </div>
          <button type="submit" class="btn-accent-solid">Save &amp; Append to Company OA Hub</button>
          <p id="oaBulkStatus" style="margin-top:10px; font-weight:600; font-size:0.86rem;"></p>
        </form>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <div>
            <h2>Published Company OA Hubs</h2>
            <p>Click Copy URL to share a company's complete OA hub on WhatsApp or Telegram.</p>
          </div>
        </div>
        <div class="directory-scroll">
          <div id="adminOaList"><p style="color:var(--ink-muted); padding:14px 0;">Loading...</p></div>
        </div>
      </div>
    `;

    document.getElementById('oaBulkLinks').addEventListener('input', (e) => {
      const compInput = document.getElementById('oaBulkCompany');
      if (!compInput.value.trim()) {
        const detected = detectCompanyFromText(e.target.value);
        if (detected) compInput.value = detected;
      }
    });

    document.getElementById('oaBulkForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const statusEl = document.getElementById('oaBulkStatus');
      statusEl.textContent = 'Saving...';
      const company = document.getElementById('oaBulkCompany').value.trim();
      const links = parseBulkLines(document.getElementById('oaBulkLinks').value, {
        examName: document.getElementById('oaBulkExam').value.trim() || 'Online Assessment',
        difficulty: document.getElementById('oaBulkDiff').value,
        defaultTitle: `${company} OA Question`
      });

      const res = await fetch('/api/oa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': getPass() },
        body: JSON.stringify({
          company,
          title: document.getElementById('oaBulkTitle').value.trim(),
          links
        })
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.style.color = 'var(--red)';
        statusEl.textContent = data.message || 'Error saving OA links';
        return;
      }
      statusEl.style.color = 'var(--green)';
      statusEl.textContent = `Saved ${data.links.length} links under https://techupdates.me/oa/${data.slug}`;
      document.getElementById('oaBulkLinks').value = '';
      document.getElementById('oaBulkCompany').value = '';
      loadAdminOa();
    });
  }

  // --- EXPERIENCES PANEL FOR BULK COMPANY LINKS + PENDING APPROVAL ---
  const expPanel = document.getElementById('expAdminPanel');
  if (expPanel) {
    expPanel.innerHTML = `
      <div class="ws-topbar">
        <div>
          <h1 class="ws-page-title">Company-Wise Interview Experiences Studio</h1>
          <p class="ws-page-sub">Gather links from GeeksforGeeks, LeetCode Discuss, Medium, and LinkedIn into company hubs.</p>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <div>
            <h2>Add / Append Company Interview Experience Links</h2>
            <p>Paste 1 URL per line, or format as: <strong>Title | https://link... | Role</strong></p>
          </div>
        </div>
        <form id="expBulkForm">
          <div class="form-grid">
            <div class="form-group">
              <label>Company Name *</label>
              <input type="text" id="expBulkCompany" placeholder="Auto-detected on paste (or type e.g. Amazon, Google)" required />
            </div>
            <div class="form-group">
              <label>Default Role</label>
              <input type="text" id="expBulkRole" value="SDE / Intern" />
            </div>
            <div class="form-group">
              <label>Default Verdict</label>
              <select id="expBulkVerdict">
                <option value="Selected">Selected</option>
                <option value="Rejected">Rejected</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
            <div class="form-group">
              <label>Drive Type</label>
              <select id="expBulkOfferType">
                <option value="Off-Campus">Off-Campus</option>
                <option value="On-Campus">On-Campus</option>
                <option value="Referral">Referral</option>
              </select>
            </div>
            <div class="form-group full">
              <label>Paste Interview Experience Links (1 per line) *</label>
              <textarea id="expBulkLinks" rows="7" placeholder="https://www.geeksforgeeks.org/juspay-interview-experience-...&#10;Amazon SDE-1 Off-Campus (Selected) | https://leetcode.com/discuss/interview-experience/... | SDE-1" required></textarea>
            </div>
          </div>
          <button type="submit" class="btn-accent-solid">Save &amp; Append to Company Experiences Hub</button>
          <p id="expBulkStatus" style="margin-top:10px; font-weight:600; font-size:0.86rem;"></p>
        </form>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <div>
            <h2>Published Company Experience Hubs &amp; Student Submissions</h2>
            <p>Approve community-submitted links in 1 click or copy company hub URLs.</p>
          </div>
        </div>
        <div class="directory-scroll">
          <div id="adminExpList"><p style="color:var(--ink-muted); padding:14px 0;">Loading...</p></div>
        </div>
      </div>
    `;

    document.getElementById('expBulkLinks').addEventListener('input', (e) => {
      const text = e.target.value;
      const compInput = document.getElementById('expBulkCompany');
      if (!compInput.value.trim()) {
        const detected = detectCompanyFromText(text);
        if (detected) compInput.value = detected;
      }
      const offerSelect = document.getElementById('expBulkOfferType');
      if (/on-campus/i.test(text) && !/off-campus/i.test(text)) {
        offerSelect.value = 'On-Campus';
      } else if (/off-campus/i.test(text)) {
        offerSelect.value = 'Off-Campus';
      }
    });

    document.getElementById('expBulkForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const statusEl = document.getElementById('expBulkStatus');
      statusEl.textContent = 'Saving...';
      const company = document.getElementById('expBulkCompany').value.trim();
      const links = parseBulkLines(document.getElementById('expBulkLinks').value, {
        role: document.getElementById('expBulkRole').value.trim() || 'SDE / Intern',
        verdict: document.getElementById('expBulkVerdict').value,
        offerType: document.getElementById('expBulkOfferType').value,
        defaultTitle: `${company} Interview Experience`
      });

      const res = await fetch('/api/experiences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': getPass() },
        body: JSON.stringify({ company, links })
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.style.color = 'var(--red)';
        statusEl.textContent = data.message || 'Error saving experience links';
        return;
      }
      statusEl.style.color = 'var(--green)';
      statusEl.textContent = `Saved ${data.links.length} links under https://techupdates.me/experiences/${data.slug}`;
      document.getElementById('expBulkLinks').value = '';
      document.getElementById('expBulkCompany').value = '';
      loadAdminExp();
    });
  }

  const loadAdminOa = async () => {
    try {
      const res = await fetch('/api/oa');
      const items = await res.json();
      const countEl = document.getElementById('navOaCount');
      if (countEl) countEl.textContent = Array.isArray(items) ? items.length : 0;
      const wrap = document.getElementById('adminOaList');
      if (!wrap) return;
      if (!items.length) {
        wrap.innerHTML = '<p style="color:var(--ink-muted); padding:14px 0;">No company OA hubs yet.</p>';
        return;
      }
      wrap.innerHTML = items
        .map(
          (c) => `
        <div class="admin-job-item">
          <div>
            <strong>${esc(c.company)}</strong> — ${c.questionCount || (c.links || []).length} OA Questions
            <div style="font-size:0.8rem; color:var(--ink-muted);">/oa/${esc(c.slug)}</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn-sm btn-copy" onclick="navigator.clipboard.writeText('https://techupdates.me/oa/${esc(c.slug)}'); this.textContent='Copied!';">Copy URL</button>
            <button type="button" class="btn-sm btn-danger" onclick="window.__delOaHub('${c._id}')">Delete</button>
          </div>
        </div>`
        )
        .join('');
    } catch (e) {
      console.error(e);
    }
  };

  const loadAdminExp = async () => {
    try {
      const res = await fetch('/api/experiences/admin/all', {
        headers: { 'x-admin-password': getPass() }
      });
      const items = await res.json();
      const countEl = document.getElementById('navExpCount');
      if (countEl) countEl.textContent = Array.isArray(items) ? items.length : 0;
      const wrap = document.getElementById('adminExpList');
      if (!wrap || !Array.isArray(items)) return;
      if (!items.length) {
        wrap.innerHTML = '<p style="color:var(--ink-muted); padding:14px 0;">No company experience hubs yet.</p>';
        return;
      }
      wrap.innerHTML = items
        .map((c) => {
          const pendingLinks = (c.links || []).filter((l) => l.status === 'pending');
          const pendingHtml = pendingLinks
            .map(
              (pl) => `
              <div style="margin-top:6px; padding:6px 10px; background:#fffbeb; border:1px solid #fde68a; border-radius:6px; font-size:0.8rem; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <span>Pending: <a href="${esc(pl.url)}" target="_blank">${esc(pl.title)}</a></span>
                <button type="button" class="btn-sm btn-copy" onclick="window.__approveExpLink('${c._id}', '${pl._id}')">Approve</button>
              </div>`
            )
            .join('');
          return `
          <div class="admin-job-item" style="align-items:flex-start;">
            <div style="flex:1;">
              <strong>${esc(c.company)}</strong> — ${(c.links || []).length} Experiences
              <div style="font-size:0.8rem; color:var(--ink-muted);">/experiences/${esc(c.slug)}</div>
              ${pendingHtml}
            </div>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn-sm btn-copy" onclick="navigator.clipboard.writeText('https://techupdates.me/experiences/${esc(c.slug)}'); this.textContent='Copied!';">Copy URL</button>
              <button type="button" class="btn-sm btn-danger" onclick="window.__delExpHub('${c._id}')">Delete</button>
            </div>
          </div>`;
        })
        .join('');
    } catch (e) {
      console.error(e);
    }
  };

  window.__delOaHub = async (id) => {
    if (!confirm('Delete this company OA hub?')) return;
    await fetch(`/api/oa/${id}`, { method: 'DELETE', headers: { 'x-admin-password': getPass() } });
    loadAdminOa();
  };

  window.__delExpHub = async (id) => {
    if (!confirm('Delete this company experiences hub?')) return;
    await fetch(`/api/experiences/${id}`, { method: 'DELETE', headers: { 'x-admin-password': getPass() } });
    loadAdminExp();
  };

  window.__approveExpLink = async (hubId, linkId) => {
    await fetch(`/api/experiences/${hubId}/approve/${linkId}`, {
      method: 'PATCH',
      headers: { 'x-admin-password': getPass() }
    });
    loadAdminExp();
  };

  setTimeout(() => {
    if (getPass()) {
      loadAdminOa();
      loadAdminExp();
    }
  }, 800);
})();
