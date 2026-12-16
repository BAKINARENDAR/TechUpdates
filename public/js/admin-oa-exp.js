(() => {
  const getPass = () =>
    (typeof window.getAdminPassword === 'function' && window.getAdminPassword()) ||
    sessionStorage.getItem('techupdates_admin_pw') ||
    '';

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

    const titlePart = firstLine.split('|')[0].trim();
    if (titlePart && !/^https?:\/\//i.test(titlePart)) {
      const m = titlePart.match(/^([A-Za-z0-9.&+-]+(?:\s+[A-Za-z0-9.&+-]+)?)\s+(?:Interview|SWE|SDE|OA|Online|Off-Campus|On-Campus)/i);
      if (m && m[1]) return m[1].trim();
      const firstWord = titlePart.split(/\s+/)[0];
      if (firstWord && firstWord.length > 1) return firstWord;
    }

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

  // Per-line Drive Type detector (handles mixed On-Campus + Off-Campus pastes line-by-line)
  const detectLineOfferType = (lineText, fallbackOfferType) => {
    if (/\boff[\s-]*campus\b/i.test(lineText)) return 'Off-Campus';
    if (/\bon[\s-]*campus\b/i.test(lineText)) return 'On-Campus';
    if (/\breferral\b/i.test(lineText)) return 'Referral';
    return fallbackOfferType || 'Off-Campus';
  };

  // Per-line Verdict detector
  const detectLineVerdict = (lineText, fallbackVerdict) => {
    if (/\brejected\b/i.test(lineText)) return 'Rejected';
    if (/\bpending\b/i.test(lineText)) return 'Pending';
    if (/\b(selected|offer|accepted)\b/i.test(lineText)) return 'Selected';
    return fallbackVerdict || 'Selected';
  };

  // Parse bulk lines: supports "https://..." OR "Title | https://... | Tag"
  const parseBulkLines = (rawText, defaults = {}) =>
    String(rawText || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split('|').map((p) => p.trim());
        const urlPart = parts.find((p) => /^https?:\/\//i.test(p));
        if (!urlPart) return null;

        const titlePart =
          parts.length > 1 && parts[0] !== urlPart
            ? parts[0]
            : titleFromUrl(urlPart, defaults.defaultTitle || 'Curated Resource');

        const extraPart = parts.find((p, idx) => idx > 0 && p !== urlPart) || '';
        const combinedLine = `${titlePart} ${urlPart} ${extraPart}`;

        return {
          ...defaults,
          title: titlePart,
          url: urlPart,
          offerType: detectLineOfferType(combinedLine, defaults.offerType),
          verdict: detectLineVerdict(combinedLine, defaults.verdict),
          ...(extraPart ? { topic: extraPart, role: extraPart } : {})
        };
      })
      .filter(Boolean);

  // --- OA PANEL ---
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
      if (res.status === 401 && typeof window.forceAdminLogout === 'function') {
        window.forceAdminLogout();
        return;
      }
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

  // --- EXPERIENCES PANEL ---
  const expPanel = document.getElementById('expAdminPanel');
  if (expPanel) {
    expPanel.innerHTML = `
      <div class="ws-topbar">
        <div>
          <h1 class="ws-page-title">Company-Wise Interview Experiences Studio</h1>
          <p class="ws-page-sub">Each pasted line automatically detects Off-Campus, On-Campus, or Referral from its title/URL (falling back to Drive Type below).</p>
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
              <label>Fallback Role (if not in line)</label>
              <input type="text" id="expBulkRole" value="SDE / Intern" />
            </div>
            <div class="form-group">
              <label>Fallback Verdict</label>
              <select id="expBulkVerdict">
                <option value="Selected">Selected</option>
                <option value="Rejected">Rejected</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
            <div class="form-group">
              <label>Fallback Drive Type (for lines without Off/On-Campus)</label>
              <select id="expBulkOfferType">
                <option value="Off-Campus">Off-Campus</option>
                <option value="On-Campus">On-Campus</option>
                <option value="Referral">Referral</option>
              </select>
            </div>
            <div class="form-group full">
              <label>Paste Interview Experience Links (1 per line) *</label>
              <textarea id="expBulkLinks" rows="7" placeholder="Amazon SDE-1 Off-Campus | https://www.geeksforgeeks.org/... | SDE-1&#10;Amazon SDE Intern On-Campus | https://www.geeksforgeeks.org/... | SDE Intern" required></textarea>
              <p id="expLiveDetectHint" class="helper-note"></p>
            </div>
          </div>
          <button type="submit" class="btn-accent-solid">Save &amp; Append to Company Experiences Hub</button>
          <p id="expBulkStatus" style="margin-top:10px; font-weight:600; font-size:0.86rem;"></p>
        </form>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <div>
            <h2>Published Company Experience Hubs</h2>
            <p>Copy company hub URLs to share on WhatsApp or Telegram.</p>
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
      const hintEl = document.getElementById('expLiveDetectHint');
      const hasOff = /\boff[\s-]*campus\b/i.test(text);
      const hasOn = /\bon[\s-]*campus\b/i.test(text);

      if (hasOff && hasOn) {
        hintEl.textContent = 'Mixed batch detected: each line will be tagged individually as Off-Campus or On-Campus based on its title/URL.';
      } else if (hasOn) {
        offerSelect.value = 'On-Campus';
        hintEl.textContent = 'Detected On-Campus links.';
      } else if (hasOff) {
        offerSelect.value = 'Off-Campus';
        hintEl.textContent = 'Detected Off-Campus links.';
      } else {
        hintEl.textContent = '';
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
      if (res.status === 401 && typeof window.forceAdminLogout === 'function') {
        window.forceAdminLogout();
        return;
      }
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
      document.getElementById('expLiveDetectHint').textContent = '';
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
    const pass = getPass();
    if (!pass) return;
    try {
      const res = await fetch('/api/experiences/admin/all', {
        headers: { 'x-admin-password': pass }
      });
      if (!res.ok) return;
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
        .map(
          (c) => `
          <div class="admin-job-item">
            <div>
              <strong>${esc(c.company)}</strong> — ${(c.links || []).length} Experiences
              <div style="font-size:0.8rem; color:var(--ink-muted);">/experiences/${esc(c.slug)}</div>
            </div>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn-sm btn-copy" onclick="navigator.clipboard.writeText('https://techupdates.me/experiences/${esc(c.slug)}'); this.textContent='Copied!';">Copy URL</button>
              <button type="button" class="btn-sm btn-danger" onclick="window.__delExpHub('${c._id}')">Delete</button>
            </div>
          </div>`
        )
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

  window.addEventListener('tu:admin-authenticated', () => {
    loadAdminOa();
    loadAdminExp();
  });
})();
