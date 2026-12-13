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

  // Inject Category SEO Settings UI dynamically right under the Category add row
  const catCard = categoriesListWrap ? categoriesListWrap.closest('.admin-card') : null;
  let editingCatId = null;

  if (catCard && !document.getElementById('catSeoDrawer')) {
    const seoPanel = document.createElement('div');
    seoPanel.id = 'catSeoDrawer';
    seoPanel.style.cssText = 'margin-bottom:14px; padding:12px 14px; background:#f8fafc; border:1px solid var(--border); border-radius:10px;';
    seoPanel.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <button type="button" id="toggleCatSeoBtn" style="background:transparent; border:none; color:var(--blue); font-weight:700; font-size:0.86rem; cursor:pointer; padding:0;">
          + Category SEO Fields (Optional — leave blank to set later) &#9662;
        </button>
        <button type="button" id="cancelCatEditBtn" class="btn-sm btn-cancel" style="display:none;">Cancel Category Edit</button>
      </div>
      <div id="catSeoFields" style="display:none; margin-top:12px;">
        <div class="form-grid">
          <div class="form-group">
            <label for="catSeoTitleInput">SEO Title</label>
            <input type="text" id="catSeoTitleInput" placeholder="Custom <title> tag for this category" />
          </div>
          <div class="form-group">
            <label for="catTargetKwInput">Target Keyword</label>
            <input type="text" id="catTargetKwInput" placeholder="Primary keyword reference" />
          </div>
          <div class="form-group full">
            <label for="catSeoDescInput">SEO Meta Description</label>
            <input type="text" id="catSeoDescInput" placeholder="Custom meta description for this category" />
          </div>
          <div class="form-group">
            <label for="catH1Input">Page H1 Heading</label>
            <input type="text" id="catH1Input" placeholder="Custom H1 shown on the category page" />
          </div>
          <div class="form-group">
            <label for="catSeoCanonicalInput">Canonical URL (Optional)</label>
            <input type="text" id="catSeoCanonicalInput" placeholder="Leave blank for automatic category URL" />
          </div>
          <div class="form-group full">
            <label for="catIntroInput">Intro Subtitle</label>
            <input type="text" id="catIntroInput" placeholder="Custom intro paragraph shown below H1" />
          </div>
        </div>
      </div>
    `;
    catCard.insertBefore(seoPanel, catStatus);

    document.getElementById('toggleCatSeoBtn').addEventListener('click', () => {
      const box = document.getElementById('catSeoFields');
      box.style.display = box.style.display === 'none' ? 'block' : 'none';
    });

    document.getElementById('cancelCatEditBtn').addEventListener('click', () => {
      resetCategoryForm();
    });
  }

  const catH1Input = document.getElementById('catH1Input');
  const catTargetKwInput = document.getElementById('catTargetKwInput');
  const catIntroInput = document.getElementById('catIntroInput');
  const catSeoTitleInput = document.getElementById('catSeoTitleInput');
  const catSeoDescInput = document.getElementById('catSeoDescInput');
  const catSeoCanonicalInput = document.getElementById('catSeoCanonicalInput');
  const cancelCatEditBtn = document.getElementById('cancelCatEditBtn');

  const resetCategoryForm = () => {
    editingCatId = null;
    newCatNameInput.value = '';
    if (catH1Input) catH1Input.value = '';
    if (catTargetKwInput) catTargetKwInput.value = '';
    if (catIntroInput) catIntroInput.value = '';
    if (catSeoTitleInput) catSeoTitleInput.value = '';
    if (catSeoDescInput) catSeoDescInput.value = '';
    if (catSeoCanonicalInput) catSeoCanonicalInput.value = '';
    addCatBtn.textContent = '+ Add Category';
    if (cancelCatEditBtn) cancelCatEditBtn.style.display = 'none';
  };

  let editingPrepId = null;
  let editingPrepSlug = '';
  let loadedOnce = false;
  let currentProblems = [];
  let cachedCategories = [];
  let userManuallyEditedPrepLogo = false;
  let prepLogoDebounce = null;
  let prepLogoReqSeq = 0;

  const buildFaviconUrl = (domain) =>
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;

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

  const updateLogoPreview = (placeholderText = 'Logo') => {
    const val = (prepLogoInput.value || '').trim();
    if (!val) {
      prepLogoPreview.innerHTML = `<span style="font-size:0.72rem; color:#94a3b8;">${placeholderText}</span>`;
      return;
    }
    const finalSrc = /^(https?:\/\/|\/)/i.test(val)
      ? val
      : val.includes('.')
        ? buildFaviconUrl(val.replace(/^www\./i, '').split('/')[0])
        : '';
    if (!finalSrc) {
      prepLogoPreview.innerHTML = `<span style="font-size:0.72rem; color:#94a3b8;">${placeholderText}</span>`;
      return;
    }
    prepLogoPreview.innerHTML = `<img src="${escapeHtml(finalSrc)}" alt="Preview" onerror="this.parentElement.innerHTML='<span style=\\'font-size:0.7rem;color:#dc2626\\'>None</span>'" />`;
  };

  const fetchLivePrepLogo = async (force = false) => {
    if (!force && userManuallyEditedPrepLogo) return;
    const company = (prepCompanyInput.value || '').trim();
    if (!company) {
      prepLogoInput.value = '';
      updateLogoPreview('Logo');
      return;
    }

    const reqId = ++prepLogoReqSeq;
    prepLogoPreview.innerHTML = '<span style="font-size:0.72rem; color:#94a3b8;">...</span>';

    try {
      const res = await fetch(`/api/logo/resolve?company=${encodeURIComponent(company)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (reqId !== prepLogoReqSeq) return;
      if (!force && userManuallyEditedPrepLogo) return;

      prepLogoInput.value = data.logoUrl || '';
      updateLogoPreview('Auto');
    } catch {
      if (reqId === prepLogoReqSeq) updateLogoPreview('Logo');
    }
  };

  prepLogoInput.addEventListener('input', () => {
    userManuallyEditedPrepLogo = Boolean(prepLogoInput.value.trim());
    updateLogoPreview();
  });

  prepCompanyInput.addEventListener('input', () => {
    clearTimeout(prepLogoDebounce);
    prepLogoDebounce = setTimeout(() => fetchLivePrepLogo(false), 450);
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
    if (!prepCompanyInput.value.trim() && prepTitleInput.value.trim()) {
      prepCompanyInput.value = prepTitleInput.value.trim().split(' ')[0];
    }
    fetchLivePrepLogo(true);
  });

  // ---------------- CATEGORIES (ADD, EDIT SEO, REORDER, DELETE) ----------------

  const renderCategoriesUI = () => {
    const selectedBefore = prepCategoryInput.value;

    if (!cachedCategories.length) {
      categoriesListWrap.innerHTML = '<span style="color:#6b7280;">No categories yet. Add one above.</span>';
      prepCategoryInput.innerHTML = '<option value="company-dsa">Company Wise DSA</option>';
      return;
    }

    categoriesListWrap.innerHTML = cachedCategories
      .map((cat, idx) => {
        const hasSeo = Boolean(
          cat.seoTitle || cat.seoDescription || cat.h1 || cat.intro || cat.seoCanonical
        );
        const seoTag = hasSeo
          ? ' <small style="color:#16a34a; font-weight:700;">[SEO]</small>'
          : '';
        return `
          <span class="cat-chip" style="gap:6px;">
            <span>${escapeHtml(cat.name)} <small>(${escapeHtml(cat.group)})</small>${seoTag}</span>
            <button type="button" title="Move left / up" style="color:#1d5ba7; font-size:0.78rem;" ${idx === 0 ? 'disabled' : ''} onclick="movePrepCategory(${idx}, -1)">&#9664;</button>
            <button type="button" title="Move right / down" style="color:#1d5ba7; font-size:0.78rem;" ${idx === cachedCategories.length - 1 ? 'disabled' : ''} onclick="movePrepCategory(${idx}, 1)">&#9654;</button>
            <button type="button" title="Edit Category & SEO" style="color:#0f766e; font-size:0.82rem;" onclick="startEditCategory('${cat._id}')">&#9998;</button>
            <button type="button" title="Remove category" onclick="deletePrepCategory('${cat._id}', '${escapeHtml(cat.name)}')">×</button>
          </span>
        `;
      })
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

  window.startEditCategory = (id) => {
    const cat = cachedCategories.find((c) => String(c._id) === String(id));
    if (!cat) return;
    editingCatId = cat._id;
    newCatNameInput.value = cat.name || '';
    newCatGroupSelect.value = cat.group || 'Sheets';
    if (catH1Input) catH1Input.value = cat.h1 || '';
    if (catTargetKwInput) catTargetKwInput.value = cat.targetKeyword || '';
    if (catIntroInput) catIntroInput.value = cat.intro || '';
    if (catSeoTitleInput) catSeoTitleInput.value = cat.seoTitle || '';
    if (catSeoDescInput) catSeoDescInput.value = cat.seoDescription || '';
    if (catSeoCanonicalInput) catSeoCanonicalInput.value = cat.seoCanonical || '';

    const fieldsBox = document.getElementById('catSeoFields');
    if (fieldsBox) fieldsBox.style.display = 'block';
    addCatBtn.textContent = 'Save Category';
    if (cancelCatEditBtn) cancelCatEditBtn.style.display = 'inline-block';
    newCatNameInput.focus();
  };

  window.movePrepCategory = async (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= cachedCategories.length) return;
    const copy = [...cachedCategories];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    cachedCategories = copy;
    renderCategoriesUI();

    try {
      const res = await fetch('/api/prep/categories/reorder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': getAdminPw()
        },
        body: JSON.stringify({ orderedIds: copy.map((c) => c._id) })
      });
      if (res.ok) {
        cachedCategories = await res.json();
        renderCategoriesUI();
        catStatus.style.color = '#16a34a';
        catStatus.textContent = 'Category order saved (synced with sidebar & footer).';
      }
    } catch {
      catStatus.style.color = '#dc2626';
      catStatus.textContent = 'Failed to save category order.';
    }
  };

  window.jumpToCreateSheetInCategory = (slug) => {
    resetPrepForm();
    prepCategoryInput.value = slug;
    prepForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    prepTitleInput.focus();
  };

  addCatBtn.addEventListener('click', async () => {
    const name = newCatNameInput.value.trim();
    const group = newCatGroupSelect.value;
    if (!name) return;

    addCatBtn.disabled = true;
    catStatus.textContent = '';

    const payload = {
      name,
      group,
      h1: catH1Input ? catH1Input.value.trim() : '',
      targetKeyword: catTargetKwInput ? catTargetKwInput.value.trim() : '',
      intro: catIntroInput ? catIntroInput.value.trim() : '',
      seoTitle: catSeoTitleInput ? catSeoTitleInput.value.trim() : '',
      seoDescription: catSeoDescInput ? catSeoDescInput.value.trim() : '',
      seoCanonical: catSeoCanonicalInput ? catSeoCanonicalInput.value.trim() : ''
    };

    try {
      const isEdit = Boolean(editingCatId);
      const url = isEdit
        ? `/api/prep/categories/${encodeURIComponent(editingCatId)}`
        : '/api/prep/categories';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': getAdminPw()
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to save category');

      resetCategoryForm();
      await loadCategories();
      prepCategoryInput.value = data.slug;

      const catHref = data.slug === 'company-dsa' ? '/prep' : `/prep?category=${encodeURIComponent(data.slug)}`;
      catStatus.style.color = '#16a34a';
      catStatus.innerHTML = `
        Category "<strong>${escapeHtml(data.name)}</strong>" ${isEdit ? 'updated' : 'added'}!
        <button type="button" class="btn-sm btn-edit" style="margin-left:8px; padding:4px 10px;" onclick="jumpToCreateSheetInCategory('${escapeHtml(data.slug)}')">
          + Add Sheet in "${escapeHtml(data.name)}"
        </button>
        <a href="${catHref}" target="_blank" style="margin-left:8px; color:#1d5ba7; text-decoration:underline;">View Page &rarr;</a>
      `;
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
        if (String(editingCatId) === String(id)) resetCategoryForm();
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
    clearTimeout(prepLogoDebounce);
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
            family: p.family || '',
            subtopic: p.subtopic || '',
            difficulty: p.difficulty || 'Medium',
            link: p.link || '',
            note: p.note || ''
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
