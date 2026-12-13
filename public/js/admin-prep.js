document.addEventListener('DOMContentLoaded', () => {
  const dashboardSection = document.getElementById('dashboardSection');
  const tabJobsBtn = document.getElementById('tabJobsBtn');
  const tabPrepBtn = document.getElementById('tabPrepBtn');
  const jobsAdminPanel = document.getElementById('jobsAdminPanel');
  const prepAdminPanel = document.getElementById('prepAdminPanel');

  // Category UI
  const newCatNameInput = document.getElementById('newCatName');
  const newCatGroupSelect = document.getElementById('newCatGroup');
  const addCatBtn = document.getElementById('addCatBtn');
  const catStatus = document.getElementById('catStatus');
  const categoriesListWrap = document.getElementById('categoriesListWrap');

  // Prep Form UI
  const prepForm = document.getElementById('prepForm');
  const prepFormHeading = document.getElementById('prepFormHeading');
  const prepTitleInput = document.getElementById('prepTitle');
  const prepCategoryInput = document.getElementById('prepCategory');
  const prepCompanyInput = document.getElementById('prepCompany');
  const prepLogoInput = document.getElementById('prepLogo');
  const prepLogoPreview = document.getElementById('prepLogoPreview');
  const autoLogoBtn = document.getElementById('autoLogoBtn');

  const prepLinkPasteInput = document.getElementById('prepLinkPaste');
  const fetchLeetCodeBtn = document.getElementById('fetchLeetCodeBtn');
  const clearProblemsBtn = document.getElementById('clearProblemsBtn');
  const fetchStatus = document.getElementById('fetchStatus');
  const fetchedPreviewWrap = document.getElementById('fetchedPreviewWrap');
  const fetchedCount = document.getElementById('fetchedCount');
  const fetchedProblemsList = document.getElementById('fetchedProblemsList');

  const prepSubmitBtn = document.getElementById('prepSubmitBtn');
  const prepCancelEditBtn = document.getElementById('prepCancelEditBtn');
  const prepPostStatus = document.getElementById('prepPostStatus');
  const adminPrepList = document.getElementById('adminPrepList');

  if (!prepForm || !tabJobsBtn || !tabPrepBtn) return;

  let editingPrepId = null;
  let editingPrepSlug = '';
  let loadedOnce = false;
  let currentProblems = [];
  let cachedCategories = [];
  let userManuallyEditedPrepLogo = false;

  const KNOWN_DOMAINS = {
    juspay: 'juspay.in',
    groww: 'groww.in',
    cred: 'cred.club',
    zerodha: 'zerodha.com',
    zoho: 'zoho.com',
    tcs: 'tcs.com',
    hcl: 'hcltech.com',
    hcltech: 'hcltech.com',
    jpmorgan: 'jpmorganchase.com',
    'jp morgan': 'jpmorganchase.com',
    'bank of america': 'bankofamerica.com',
    'goldman sachs': 'goldmansachs.com',
    'morgan stanley': 'morganstanley.com',
    'de shaw': 'deshaw.com',
    'american express': 'americanexpress.com',
    ey: 'ey.com',
    pwc: 'pwc.com',
    kpmg: 'kpmg.com',
    ibm: 'ibm.com',
    ltimindtree: 'ltimindtree.com',
    'tech mahindra': 'techmahindra.com',
    atlan: 'atlan.com',
    agoda: 'agoda.com',
    nasdaq: 'nasdaq.com',
    virtusa: 'virtusa.com',
    synchrony: 'synchrony.com',
    walmart: 'walmart.com',
    flipkart: 'flipkart.com',
    amazon: 'amazon.com',
    google: 'google.com',
    microsoft: 'microsoft.com',
    meta: 'meta.com',
    apple: 'apple.com',
    netflix: 'netflix.com',
    nvidia: 'nvidia.com',
    adobe: 'adobe.com',
    oracle: 'oracle.com',
    salesforce: 'salesforce.com',
    atlassian: 'atlassian.com',
    swiggy: 'swiggy.com',
    zomato: 'zomato.com',
    razorpay: 'razorpay.com',
    phonepe: 'phonepe.com',
    paytm: 'paytm.com',
    meesho: 'meesho.com',
    uber: 'uber.com',
    paypal: 'paypal.com',
    intuit: 'intuit.com',
    cisco: 'cisco.com',
    qualcomm: 'qualcomm.com',
    samsung: 'samsung.com',
    intel: 'intel.com',
    deloitte: 'deloitte.com',
    accenture: 'accenture.com',
    cognizant: 'cognizant.com',
    infosys: 'infosys.com',
    wipro: 'wipro.com',
    capgemini: 'capgemini.com'
  };

  const buildFaviconUrl = (domain) =>
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;

  const resolvePrepFavicon = (companyName) => {
    const norm = String(companyName || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!norm) return '';
    if (KNOWN_DOMAINS[norm]) return buildFaviconUrl(KNOWN_DOMAINS[norm]);
    const slug = norm.replace(/[^a-z0-9]/g, '');
    return slug ? buildFaviconUrl(`${slug}.com`) : '';
  };

  const getAdminPw = () => sessionStorage.getItem('techupdates_admin_pw') || '';

  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const toSlug = (str) =>
    String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 90);

  const updateLogoPreview = () => {
    const val = (prepLogoInput.value || '').trim();
    if (!val) {
      prepLogoPreview.innerHTML = '<span style="font-size:0.75rem; color:#94a3b8;">Logo</span>';
      return;
    }
    const finalSrc = /^(https?:\/\/|\/)/i.test(val)
      ? val
      : val.includes('.')
        ? buildFaviconUrl(val.replace(/^www\./i, '').split('/')[0])
        : '';
    if (!finalSrc) {
      prepLogoPreview.innerHTML = '<span style="font-size:0.75rem; color:#94a3b8;">Logo</span>';
      return;
    }
    prepLogoPreview.innerHTML = `<img src="${escapeHtml(finalSrc)}" alt="Preview" onerror="this.parentElement.innerHTML='<span style=\\'font-size:0.7rem;color:#dc2626\\'>Invalid</span>'" />`;
  };

  prepLogoInput.addEventListener('input', () => {
    userManuallyEditedPrepLogo = Boolean(prepLogoInput.value.trim());
    updateLogoPreview();
  });

  prepCompanyInput.addEventListener('input', () => {
    if (userManuallyEditedPrepLogo) return;
    prepLogoInput.value = resolvePrepFavicon(prepCompanyInput.value);
    updateLogoPreview();
  });

  autoLogoBtn.addEventListener('click', () => {
    const raw = (prepLogoInput.value || '').trim();
    if (raw && !/^(https?:\/\/|\/)/i.test(raw) && raw.includes('.')) {
      const domain = raw.replace(/^www\./i, '').split('/')[0];
      prepLogoInput.value = buildFaviconUrl(domain);
      updateLogoPreview();
      return;
    }
    userManuallyEditedPrepLogo = false;
    const company = (prepCompanyInput.value || '').trim() || (prepTitleInput.value || '').split(' ')[0];
    if (!company) {
      alert('Enter a Company Name or domain (like amazon.com or juspay.in) first.');
      return;
    }
    prepLogoInput.value = resolvePrepFavicon(company);
    updateLogoPreview();
  });

  // ---------------- CATEGORIES ----------------

  const renderCategoriesUI = () => {
    const selectedBefore = prepCategoryInput.value;

    if (!cachedCategories.length) {
      categoriesListWrap.innerHTML = '<span style="color:#6b7280;">No categories yet. Add one above.</span>';
      prepCategoryInput.innerHTML = '<option value="company-dsa">Company Wise DSA</option>';
      return;
    }

    categoriesListWrap.innerHTML = cachedCategories
      .map(
        (cat) => `
        <span class="cat-chip">
          ${escapeHtml(cat.name)} <small>(${escapeHtml(cat.group)})</small>
          <button type="button" title="Remove category" onclick="deletePrepCategory('${cat._id}', '${escapeHtml(cat.name)}')">×</button>
        </span>
      `
      )
      .join('');

    prepCategoryInput.innerHTML = cachedCategories
      .map((cat) => `<option value="${escapeHtml(cat.slug)}">${escapeHtml(cat.name)}</option>`)
      .join('');

    if (selectedBefore && cachedCategories.some((c) => c.slug === selectedBefore)) {
      prepCategoryInput.value = selectedBefore;
    }
  };

  const loadCategories = async () => {
    try {
      const res = await fetch('/api/prep/categories');
      const data = await res.json();
      cachedCategories = Array.isArray(data) ? data : [];
      renderCategoriesUI();
    } catch {
      categoriesListWrap.innerHTML = '<span style="color:#dc2626;">Failed to load categories.</span>';
    }
  };

  addCatBtn.addEventListener('click', async () => {
    const name = newCatNameInput.value.trim();
    const group = newCatGroupSelect.value;
    if (!name) return;

    addCatBtn.disabled = true;
    catStatus.textContent = '';

    try {
      const res = await fetch('/api/prep/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': getAdminPw()
        },
        body: JSON.stringify({ name, group })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to add category');

      newCatNameInput.value = '';
      catStatus.style.color = '#16a34a';
      catStatus.textContent = `Category "${data.name}" added!`;
      await loadCategories();
      prepCategoryInput.value = data.slug;
    } catch (err) {
      catStatus.style.color = '#dc2626';
      catStatus.textContent = err.message;
    } finally {
      addCatBtn.disabled = false;
    }
  });

  window.deletePrepCategory = async (id, name) => {
    if (!confirm(`Remove category "${name}" from sidebar and dropdown?`)) return;
    try {
      const res = await fetch(`/api/prep/categories/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-admin-password': getAdminPw() }
      });
      if (res.ok) {
        catStatus.style.color = '#16a34a';
        catStatus.textContent = `Category "${name}" removed.`;
        loadCategories();
      } else {
        alert('Failed to delete category.');
      }
    } catch {
      alert('Error deleting category.');
    }
  };

  // ---------------- QUESTIONS PREVIEW & AUTO-FETCH ----------------

  const renderFetchedList = () => {
    fetchedCount.textContent = currentProblems.length;
    if (!currentProblems.length) {
      fetchedPreviewWrap.style.display = 'none';
      clearProblemsBtn.style.display = 'none';
      return;
    }

    fetchedPreviewWrap.style.display = 'block';
    clearProblemsBtn.style.display = 'inline-block';

    fetchedProblemsList.innerHTML = currentProblems
      .map((p, idx) => {
        const topicsText = Array.isArray(p.topics) && p.topics.length ? p.topics.join(', ') : p.topic || 'General';
        return `
          <div class="fetched-row">
            <div class="fetched-row-left">
              <strong style="font-size:0.9rem;">${idx + 1}. ${escapeHtml(p.title)}</strong>
              <span style="font-size:0.78rem; color:#6b7280;">Topics: ${escapeHtml(topicsText)}</span>
            </div>
            <div class="fetched-row-right">
              <select onchange="updateProblemDifficulty(${idx}, this.value)">
                <option value="Easy" ${p.difficulty === 'Easy' ? 'selected' : ''}>Easy</option>
                <option value="Medium" ${p.difficulty === 'Medium' ? 'selected' : ''}>Medium</option>
                <option value="Hard" ${p.difficulty === 'Hard' ? 'selected' : ''}>Hard</option>
              </select>
              <button type="button" class="btn-sm btn-danger" style="padding:5px 9px;" onclick="removeFetchedProblem(${idx})">×</button>
            </div>
          </div>
        `;
      })
      .join('');
  };

  window.updateProblemDifficulty = (idx, diff) => {
    if (currentProblems[idx]) currentProblems[idx].difficulty = diff;
  };

  window.removeFetchedProblem = (idx) => {
    currentProblems.splice(idx, 1);
    renderFetchedList();
  };

  clearProblemsBtn.addEventListener('click', () => {
    if (!confirm('Clear all questions from this draft?')) return;
    currentProblems = [];
    renderFetchedList();
  });

  const fetchPastedLinks = async () => {
    const text = (prepLinkPasteInput.value || '').trim();
    if (!text) return true;

    fetchLeetCodeBtn.disabled = true;
    fetchStatus.style.color = '#1d5ba7';
    fetchStatus.textContent = 'Fetching question titles, difficulties & topics from LeetCode...';

    try {
      const res = await fetch('/api/prep/fetch-leetcode', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': getAdminPw()
        },
        body: JSON.stringify({ text })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Auto-fetch failed');

      const existingLinks = new Set(
        currentProblems.map((p) => String(p.link || '').toLowerCase().replace(/\/+$/, ''))
      );

      let added = 0;
      let autoCount = 0;
      for (const prob of data.problems || []) {
        const key = String(prob.link || '').toLowerCase().replace(/\/+$/, '');
        if (key && existingLinks.has(key)) continue;
        if (key) existingLinks.add(key);
        currentProblems.push(prob);
        added += 1;
        if (prob.autoFetched) autoCount += 1;
      }

      prepLinkPasteInput.value = '';
      renderFetchedList();

      fetchStatus.style.color = '#16a34a';
      fetchStatus.textContent = `Added ${added} question(s) (${autoCount} auto-filled from LeetCode).`;
      return true;
    } catch (err) {
      fetchStatus.style.color = '#dc2626';
      fetchStatus.textContent = err.message;
      return false;
    } finally {
      fetchLeetCodeBtn.disabled = false;
    }
  };

  fetchLeetCodeBtn.addEventListener('click', fetchPastedLinks);

  // ---------------- TABS & FORM SUBMIT ----------------

  const switchTab = (tab) => {
    const isPrep = tab === 'prep';
    jobsAdminPanel.style.display = isPrep ? 'none' : 'block';
    prepAdminPanel.style.display = isPrep ? 'block' : 'none';
    tabJobsBtn.classList.toggle('active', !isPrep);
    tabPrepBtn.classList.toggle('active', isPrep);
    if (isPrep) {
      loadCategories();
      loadAdminPrepItems();
    }
  };

  tabJobsBtn.addEventListener('click', () => switchTab('jobs'));
  tabPrepBtn.addEventListener('click', () => switchTab('prep'));

  const resetPrepForm = () => {
    editingPrepId = null;
    editingPrepSlug = '';
    userManuallyEditedPrepLogo = false;
    currentProblems = [];
    prepForm.reset();
    updateLogoPreview();
    renderFetchedList();
    fetchStatus.textContent = '';
    prepFormHeading.textContent = 'Add New Prep Sheet';
    prepSubmitBtn.textContent = 'Publish Prep Sheet';
    prepCancelEditBtn.style.display = 'none';
  };

  prepCancelEditBtn.addEventListener('click', () => {
    prepPostStatus.textContent = '';
    resetPrepForm();
  });

  const loadAdminPrepItems = async () => {
    try {
      const res = await fetch('/api/prep');
      const items = await res.json();
      if (!Array.isArray(items) || !items.length) {
        adminPrepList.innerHTML = '<p style="color:#6b7280;">No prep sheets published yet.</p>';
        return;
      }

      adminPrepList.innerHTML = items
        .map((item) => {
          const url = `${window.location.origin}/prep/${item.slug}`;
          return `
            <div class="admin-job-item">
              <div>
                <strong>${escapeHtml(item.title)}</strong>
                <div style="font-size:0.82rem; color:#6b7280; margin-top:3px;">
                  Category: <strong>${escapeHtml(item.category)}</strong> &bull;
                  <strong>${item.problemCount || 0}</strong> Questions &bull;
                  <strong>${item.views || 0}</strong> Views
                </div>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" class="btn-sm btn-copy" onclick="copyPrepLink('${url}', this)">Copy Link</button>
                <button type="button" class="btn-sm btn-edit" onclick="startEditPrep('${item._id}')">Edit</button>
                <button type="button" class="btn-sm btn-danger" onclick="deletePrepItem('${item._id}')">Delete</button>
              </div>
            </div>
          `;
        })
        .join('');
    } catch {
      adminPrepList.innerHTML = '<p style="color:#dc2626;">Failed to load prep sheets.</p>';
    }
  };

  prepForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const isEditing = Boolean(editingPrepId);

    if ((prepLinkPasteInput.value || '').trim()) {
      const ok = await fetchPastedLinks();
      if (!ok) return;
    }

    prepSubmitBtn.disabled = true;
    prepSubmitBtn.textContent = isEditing ? 'Updating...' : 'Publishing...';
    prepPostStatus.textContent = '';

    const payload = {
      title: prepTitleInput.value.trim(),
      slug: editingPrepSlug || toSlug(prepTitleInput.value),
      category: prepCategoryInput.value,
      companyName: prepCompanyInput.value.trim(),
      logoUrl: prepLogoInput.value.trim(),
      problems: currentProblems
    };

    try {
      const url = isEditing ? `/api/prep/${editingPrepId}` : '/api/prep';
      const method = isEditing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': getAdminPw()
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Save failed');

      prepPostStatus.style.color = '#16a34a';
      prepPostStatus.textContent = isEditing
        ? `Updated! Live at /prep/${data.slug}`
        : `Published! Live at /prep/${data.slug}`;
      resetPrepForm();
      loadAdminPrepItems();
    } catch (err) {
      prepPostStatus.style.color = '#dc2626';
      prepPostStatus.textContent = err.message;
    } finally {
      prepSubmitBtn.disabled = false;
      prepSubmitBtn.textContent = editingPrepId ? 'Update Prep Sheet' : 'Publish Prep Sheet';
    }
  });

  window.copyPrepLink = (url, btn) => {
    navigator.clipboard.writeText(url);
    const prev = btn.textContent;
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = prev; }, 1500);
  };

  window.startEditPrep = async (id) => {
    try {
      await loadCategories();
      const res = await fetch(`/api/prep/${encodeURIComponent(id)}?byId=1&noTrack=1`);
      if (!res.ok) return alert('Failed to load prep sheet.');
      const item = await res.json();

      editingPrepId = item._id;
      editingPrepSlug = item.slug || '';
      prepTitleInput.value = item.title || '';
      if (!cachedCategories.some((c) => c.slug === item.category)) {
        const opt = document.createElement('option');
        opt.value = item.category;
        opt.textContent = item.category;
        prepCategoryInput.appendChild(opt);
      }
      prepCategoryInput.value = item.category || 'company-dsa';
      prepCompanyInput.value = item.companyName || '';
      prepLogoInput.value = item.logoUrl || '';
      userManuallyEditedPrepLogo = Boolean(item.logoUrl);
      updateLogoPreview();

      currentProblems = Array.isArray(item.problems)
        ? item.problems.map((p) => ({
            pid: p.pid,
            title: p.title,
            topic: p.topic || 'General',
            topics: Array.isArray(p.topics) && p.topics.length ? p.topics : [p.topic || 'General'],
            difficulty: p.difficulty || 'Medium',
            link: p.link || ''
          }))
        : [];
      prepLinkPasteInput.value = '';
      renderFetchedList();

      prepFormHeading.textContent = `Edit Prep Sheet: ${item.title}`;
      prepSubmitBtn.textContent = 'Update Prep Sheet';
      prepCancelEditBtn.style.display = 'inline-block';
      prepPostStatus.textContent = '';

      prepForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch {
      alert('Error loading prep sheet.');
    }
  };

  window.deletePrepItem = async (id) => {
    if (!confirm('Delete this prep sheet permanently?')) return;
    try {
      const res = await fetch(`/api/prep/${id}`, {
        method: 'DELETE',
        headers: { 'x-admin-password': getAdminPw() }
      });
      if (res.ok) {
        if (String(editingPrepId) === String(id)) resetPrepForm();
        loadAdminPrepItems();
      } else {
        alert('Failed to delete prep sheet.');
      }
    } catch {
      alert('Error deleting prep sheet.');
    }
  };

  const observer = new MutationObserver(() => {
    if (!loadedOnce && dashboardSection && dashboardSection.style.display !== 'none') {
      loadedOnce = true;
      loadCategories();
      loadAdminPrepItems();
    }
  });
  if (dashboardSection) {
    observer.observe(dashboardSection, { attributes: true, attributeFilter: ['style'] });
  }
});
