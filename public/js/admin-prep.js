document.addEventListener('DOMContentLoaded', () => {
  const dashboardSection = document.getElementById('dashboardSection');
  const tabJobsBtn = document.getElementById('tabJobsBtn');
  const tabPrepBtn = document.getElementById('tabPrepBtn');
  const jobsAdminPanel = document.getElementById('jobsAdminPanel');
  const prepAdminPanel = document.getElementById('prepAdminPanel');
  const navPrepCount = document.getElementById('navPrepCount');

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
  const prepSearchInput = document.getElementById('prepSearchInput');
  const prepFilterCategory = document.getElementById('prepFilterCategory');

  if (!prepForm || !tabJobsBtn || !tabPrepBtn) return;

  // Inject GitHub Direct Fetch + Pure Q&A Markdown Editor into Prep Form
  let prepContentInput = document.getElementById('prepContentInput');
  if (!prepContentInput && prepLinkPasteInput) {
    const linkGroup = prepLinkPasteInput.closest('.form-group') || prepLinkPasteInput.parentElement;
    const qaGroup = document.createElement('div');
    qaGroup.className = 'form-group full';
    qaGroup.style.marginTop = '12px';
    qaGroup.innerHTML = `
      <div style="padding:14px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; margin-bottom:12px;">
        <label for="prepGithubUrlInput" style="display:block; margin-bottom:6px; color:#1d5ba7; font-weight:700;">
          Import Study Notes from GitHub (.md File or Repo Folder URL)
        </label>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <input
            type="text"
            id="prepGithubUrlInput"
            placeholder="https://github.com/owner/repo/blob/main/OS.md  or  https://github.com/owner/repo/tree/main/Folder"
            style="flex:1; min-width:260px;"
          />
          <button type="button" id="fetchGithubBtn" class="btn-sm btn-edit" style="padding:8px 14px;">
            Fetch Markdown
          </button>
          <button type="button" id="bulkPublishGithubBtn" class="btn-sm btn-copy" style="padding:8px 14px;" title="Publishes each .md file in a GitHub folder as its own separate SEO page in the selected category">
            Bulk Publish Folder
          </button>
        </div>
        <div id="githubFetchStatus" style="font-size:0.82rem; font-weight:600; margin-top:6px;"></div>
      </div>

      <label for="prepContentInput">
        Study Notes / Markdown Content (Auto-filled from GitHub or editable directly)
      </label>
      <textarea
        id="prepContentInput"
        rows="10"
        placeholder="Fetched GitHub Markdown Q&A appears here (or paste Markdown directly)..."
        style="width:100%; font-family:inherit; line-height:1.55;"
      ></textarea>
    `;
    linkGroup.parentNode.insertBefore(qaGroup, linkGroup.nextSibling);
    prepContentInput = document.getElementById('prepContentInput');
  }

  const prepGithubUrlInput = document.getElementById('prepGithubUrlInput');
  const fetchGithubBtn = document.getElementById('fetchGithubBtn');
  const bulkPublishGithubBtn = document.getElementById('bulkPublishGithubBtn');
  const githubFetchStatus = document.getElementById('githubFetchStatus');

  const catCard = categoriesListWrap ? categoriesListWrap.closest('.panel-card') : null;
  let editingCatId = null;

  if (catCard && !document.getElementById('catSeoDrawer')) {
    const seoPanel = document.createElement('details');
    seoPanel.id = 'catSeoDrawer';
    seoPanel.style.cssText =
      'margin:12px 0; padding:12px 16px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px;';
    seoPanel.innerHTML = `
      <summary style="cursor:pointer; font-size:0.86rem; font-weight:700; color:#1d5ba7; outline:none;">
        <span id="catSeoModeLabel">Configure Category Heading &amp; &lt;head&gt; SEO Metadata</span>
      </summary>
      <div style="margin-top:14px;">
        <div style="display:flex; justify-content:flex-end; margin-bottom:8px;">
          <button type="button" id="cancelCatEditBtn" class="btn-sm btn-cancel" style="display:none;">Cancel Category Edit</button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label for="catH1Input">Page H1 Heading (&lt;h1&gt;)</label>
            <input type="text" id="catH1Input" placeholder="Main H1 heading displayed on this category page" />
          </div>
          <div class="form-group">
            <label for="catTargetKwInput">Target Keyword (Internal Note)</label>
            <input type="text" id="catTargetKwInput" placeholder="Target keyword for this category" />
          </div>
          <div class="form-group full">
            <label for="catIntroInput">Page Intro Subtitle (Below &lt;h1&gt;)</label>
            <input type="text" id="catIntroInput" placeholder="Introductory paragraph shown under the H1" />
          </div>
          <div class="form-group">
            <label for="catSeoTitleInput">SEO Title (&lt;title&gt;)</label>
            <input type="text" id="catSeoTitleInput" placeholder="Browser & Google search <title>" />
          </div>
          <div class="form-group">
            <label for="catSeoCanonicalInput">Canonical URL (&lt;link rel="canonical"&gt;)</label>
            <input type="text" id="catSeoCanonicalInput" placeholder="Leave blank for automatic category URL" />
          </div>
          <div class="form-group full">
            <label for="catSeoDescInput">Meta Description (&lt;meta name="description"&gt;)</label>
            <input type="text" id="catSeoDescInput" placeholder="Google search snippet description" />
          </div>
          <div class="form-group">
            <label for="catOgTitleInput">Open Graph Title (og:title — defaults to SEO Title)</label>
            <input type="text" id="catOgTitleInput" placeholder="Leave blank to mirror SEO Title" />
          </div>
          <div class="form-group">
            <label for="catOgImageInput">Open Graph Image (og:image)</label>
            <input type="text" id="catOgImageInput" placeholder="https://techupdates.me/images/logo2.png" />
          </div>
          <div class="form-group full">
            <label for="catOgDescInput">Open Graph Description (og:description — defaults to Meta Description)</label>
            <input type="text" id="catOgDescInput" placeholder="Leave blank to mirror Meta Description" />
          </div>
        </div>
        <details style="margin-top:8px;">
          <summary style="cursor:pointer; font-size:0.8rem; font-weight:700; color:#475569;">
            Preview Generated &lt;head&gt; SEO Tags
          </summary>
          <pre id="catHeadPreview" style="margin-top:8px; padding:10px 12px; background:#0f172a; color:#e2e8f0; border-radius:6px; font-size:0.75rem; line-height:1.5; overflow-x:auto; white-space:pre-wrap;"></pre>
        </details>
      </div>
    `;
    catCard.insertBefore(seoPanel, catStatus);

    document.getElementById('cancelCatEditBtn').addEventListener('click', () => {
      resetCategoryForm();
    });
  }

  const catSeoDrawer = document.getElementById('catSeoDrawer');
  const catSeoModeLabel = document.getElementById('catSeoModeLabel');
  const catH1Input = document.getElementById('catH1Input');
  const catTargetKwInput = document.getElementById('catTargetKwInput');
  const catIntroInput = document.getElementById('catIntroInput');
  const catSeoTitleInput = document.getElementById('catSeoTitleInput');
  const catSeoDescInput = document.getElementById('catSeoDescInput');
  const catSeoCanonicalInput = document.getElementById('catSeoCanonicalInput');
  const catOgTitleInput = document.getElementById('catOgTitleInput');
  const catOgDescInput = document.getElementById('catOgDescInput');
  const catOgImageInput = document.getElementById('catOgImageInput');
  const catHeadPreview = document.getElementById('catHeadPreview');
  const cancelCatEditBtn = document.getElementById('cancelCatEditBtn');

  let editingPrepId = null;
  let editingPrepSlug = '';
  let loadedOnce = false;
  let currentProblems = [];
  let cachedCategories = [];
  let cachedPrepItems = [];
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

  const updateCategoryHeadPreview = () => {
    if (!catHeadPreview) return;
    const rawName = (newCatNameInput.value || '').trim() || 'Category Name';
    const existingCat = editingCatId
      ? cachedCategories.find((c) => String(c._id) === String(editingCatId))
      : null;
    const slug = existingCat ? existingCat.slug : toSlug(rawName) || 'category-slug';
    const autoCanonical =
      slug === 'company-dsa'
        ? 'https://techupdates.me/prep'
        : `https://techupdates.me/prep?category=${slug}`;

    const title = (catSeoTitleInput?.value || '').trim() || `${rawName} | TechUpdates`;
    const desc = (catSeoDescInput?.value || '').trim() || `${rawName} | TechUpdates`;
    const canonical = (catSeoCanonicalInput?.value || '').trim() || autoCanonical;
    const ogTitle = (catOgTitleInput?.value || '').trim() || title;
    const ogDesc = (catOgDescInput?.value || '').trim() || desc;
    const ogImage = (catOgImageInput?.value || '').trim() || 'https://techupdates.me/images/logo2.png';

    catHeadPreview.textContent = [
      `<title>${title}</title>`,
      `<meta name="description" content="${desc}" />`,
      `<link rel="canonical" href="${canonical}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:title" content="${ogTitle}" />`,
      `<meta property="og:description" content="${ogDesc}" />`,
      `<meta property="og:url" content="${canonical}" />`,
      `<meta property="og:image" content="${ogImage}" />`
    ].join('\n');
  };

  [
    newCatNameInput,
    catSeoTitleInput,
    catSeoDescInput,
    catSeoCanonicalInput,
    catOgTitleInput,
    catOgDescInput,
    catOgImageInput
  ].forEach((el) => {
    if (el) el.addEventListener('input', updateCategoryHeadPreview);
  });

  const resetCategoryForm = () => {
    editingCatId = null;
    newCatNameInput.value = '';
    if (catH1Input) catH1Input.value = '';
    if (catTargetKwInput) catTargetKwInput.value = '';
    if (catIntroInput) catIntroInput.value = '';
    if (catSeoTitleInput) catSeoTitleInput.value = '';
    if (catSeoDescInput) catSeoDescInput.value = '';
    if (catSeoCanonicalInput) catSeoCanonicalInput.value = '';
    if (catOgTitleInput) catOgTitleInput.value = '';
    if (catOgDescInput) catOgDescInput.value = '';
    if (catOgImageInput) catOgImageInput.value = '';
    if (catSeoModeLabel) {
      catSeoModeLabel.textContent = 'Configure Category Heading & <head> SEO Metadata';
    }
    addCatBtn.textContent = 'Add Category';
    if (cancelCatEditBtn) cancelCatEditBtn.style.display = 'none';
    if (catSeoDrawer) catSeoDrawer.open = false;
    updateCategoryHeadPreview();
  };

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

  // ---------------- GITHUB DIRECT FETCH ----------------

  if (fetchGithubBtn) {
    fetchGithubBtn.addEventListener('click', async () => {
      const url = (prepGithubUrlInput?.value || '').trim();
      if (!url) {
        githubFetchStatus.style.color = '#b91c1c';
        githubFetchStatus.textContent = 'Paste a GitHub .md file or folder URL first.';
        return;
      }

      fetchGithubBtn.disabled = true;
      if (bulkPublishGithubBtn) bulkPublishGithubBtn.disabled = true;
      githubFetchStatus.style.color = '#1d5ba7';
      githubFetchStatus.textContent = 'Fetching Markdown directly from GitHub...';

      try {
        const res = await fetch('/api/prep/fetch-github', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-password': getAdminPw()
          },
          body: JSON.stringify({ url })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'GitHub fetch failed');

        const files = Array.isArray(data.files) ? data.files : [];
        if (!files.length) throw new Error('No content returned from GitHub.');

        if (!prepTitleInput.value.trim()) {
          prepTitleInput.value = files[0].title;
        }

        const combinedMd =
          files.length === 1
            ? files[0].content
            : files.map((f) => `## ${f.title}\n\n${f.content}`).join('\n\n');

        prepContentInput.value = prepContentInput.value.trim()
          ? `${prepContentInput.value.trim()}\n\n${combinedMd}`
          : combinedMd;

        githubFetchStatus.style.color = '#15803d';
        githubFetchStatus.textContent =
          files.length === 1
            ? `Loaded "${files[0].title}" from GitHub.`
            : `Merged ${files.length} GitHub files into the editor.`;
      } catch (err) {
        githubFetchStatus.style.color = '#b91c1c';
        githubFetchStatus.textContent = err.message;
      } finally {
        fetchGithubBtn.disabled = false;
        if (bulkPublishGithubBtn) bulkPublishGithubBtn.disabled = false;
      }
    });
  }

  if (bulkPublishGithubBtn) {
    bulkPublishGithubBtn.addEventListener('click', async () => {
      const url = (prepGithubUrlInput?.value || '').trim();
      const category = prepCategoryInput.value;
      if (!url) {
        githubFetchStatus.style.color = '#b91c1c';
        githubFetchStatus.textContent = 'Paste a GitHub folder/repo URL first.';
        return;
      }

      bulkPublishGithubBtn.disabled = true;
      if (fetchGithubBtn) fetchGithubBtn.disabled = true;
      githubFetchStatus.style.color = '#1d5ba7';
      githubFetchStatus.textContent = 'Fetching all .md files from GitHub folder...';

      try {
        const res = await fetch('/api/prep/fetch-github', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-password': getAdminPw()
          },
          body: JSON.stringify({ url })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'GitHub fetch failed');

        const files = Array.isArray(data.files) ? data.files : [];
        if (!files.length) throw new Error('No .md files found in that GitHub URL.');

        let published = 0;
        let skipped = 0;
        for (const f of files) {
          githubFetchStatus.textContent = `Publishing ${published + skipped + 1} / ${files.length}: ${f.title}...`;
          const saveRes = await fetch('/api/prep', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-admin-password': getAdminPw()
            },
            body: JSON.stringify({
              title: f.title,
              slug: f.slug,
              category,
              content: f.content,
              problems: []
            })
          });
          if (saveRes.ok) {
            published += 1;
          } else {
            skipped += 1;
          }
        }

        prepGithubUrlInput.value = '';
        githubFetchStatus.style.color = '#15803d';
        githubFetchStatus.textContent = `Bulk import complete: ${published} page(s) published under "${category}"${skipped ? ` (${skipped} already existed)` : ''}.`;
        loadAdminPrepItems();
      } catch (err) {
        githubFetchStatus.style.color = '#b91c1c';
        githubFetchStatus.textContent = err.message;
      } finally {
        bulkPublishGithubBtn.disabled = false;
        if (fetchGithubBtn) fetchGithubBtn.disabled = false;
      }
    });
  }

  // ---------------- CATEGORIES (ADD, EDIT SEO, REORDER, DELETE) ----------------

  const renderCategoriesUI = () => {
    const selectedBefore = prepCategoryInput.value;
    const filterBefore = prepFilterCategory ? prepFilterCategory.value : 'all';

    if (!cachedCategories.length) {
      categoriesListWrap.innerHTML = '<span style="color:#64748b;">No categories yet. Add one above.</span>';
      prepCategoryInput.innerHTML = '<option value="company-dsa">Company Wise DSA</option>';
      return;
    }

    categoriesListWrap.innerHTML = cachedCategories
      .map((cat, idx) => {
        const hasSeo = Boolean(
          cat.seoTitle || cat.seoDescription || cat.h1 || cat.intro || cat.seoCanonical
        );
        const seoTag = hasSeo
          ? ' <small style="color:#15803d; font-weight:700;">[SEO]</small>'
          : '';
        return `
          <span class="cat-chip">
            <span>${escapeHtml(cat.name)} <small>(${escapeHtml(cat.group)})</small>${seoTag}</span>
            <button type="button" title="Move left" style="color:#1d5ba7;" ${idx === 0 ? 'disabled' : ''} onclick="movePrepCategory(${idx}, -1)">&larr;</button>
            <button type="button" title="Move right" style="color:#1d5ba7;" ${idx === cachedCategories.length - 1 ? 'disabled' : ''} onclick="movePrepCategory(${idx}, 1)">&rarr;</button>
            <button type="button" title="Edit Category Heading & SEO" style="color:#0f766e; font-weight:700;" onclick="startEditCategory('${cat._id}')">SEO</button>
            <button type="button" title="Remove category" style="color:#b91c1c; font-weight:700;" onclick="deletePrepCategory('${cat._id}', '${escapeHtml(cat.name)}')">&times;</button>
          </span>
        `;
      })
      .join('');

    const optionsHtml = cachedCategories
      .map((cat) => `<option value="${escapeHtml(cat.slug)}">${escapeHtml(cat.name)}</option>`)
      .join('');

    prepCategoryInput.innerHTML = optionsHtml;
    if (selectedBefore && cachedCategories.some((c) => c.slug === selectedBefore)) {
      prepCategoryInput.value = selectedBefore;
    }

    if (prepFilterCategory) {
      prepFilterCategory.innerHTML = `<option value="all">All Categories (${cachedPrepItems.length})</option>${optionsHtml}`;
      if (filterBefore && (filterBefore === 'all' || cachedCategories.some((c) => c.slug === filterBefore))) {
        prepFilterCategory.value = filterBefore;
      }
    }
  };

  const loadCategories = async () => {
    try {
      const res = await fetch('/api/prep/categories');
      const data = await res.json();
      cachedCategories = Array.isArray(data) ? data : [];
      renderCategoriesUI();
      updateCategoryHeadPreview();
    } catch {
      categoriesListWrap.innerHTML = '<span style="color:#b91c1c;">Failed to load categories.</span>';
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
    if (catOgTitleInput) catOgTitleInput.value = cat.ogTitle || '';
    if (catOgDescInput) catOgDescInput.value = cat.ogDescription || '';
    if (catOgImageInput) catOgImageInput.value = cat.ogImage || '';

    if (catSeoModeLabel) {
      catSeoModeLabel.textContent = `Editing SEO & Headings: ${cat.name} (/prep${cat.slug === 'company-dsa' ? '' : `?category=${cat.slug}`})`;
    }
    addCatBtn.textContent = 'Save Category';
    if (cancelCatEditBtn) cancelCatEditBtn.style.display = 'inline-block';
    if (catSeoDrawer) catSeoDrawer.open = true;
    updateCategoryHeadPreview();
    if (catCard) catCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
        catStatus.style.color = '#15803d';
        catStatus.textContent = 'Category order saved.';
      }
    } catch {
      catStatus.style.color = '#b91c1c';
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
      seoCanonical: catSeoCanonicalInput ? catSeoCanonicalInput.value.trim() : '',
      ogTitle: catOgTitleInput ? catOgTitleInput.value.trim() : '',
      ogDescription: catOgDescInput ? catOgDescInput.value.trim() : '',
      ogImage: catOgImageInput ? catOgImageInput.value.trim() : ''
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

      const catHref =
        data.slug === 'company-dsa' ? '/prep' : `/prep?category=${encodeURIComponent(data.slug)}`;
      catStatus.style.color = '#15803d';
      catStatus.innerHTML = `
        Category "<strong>${escapeHtml(data.name)}</strong>" ${isEdit ? 'updated' : 'added'}.
        <button type="button" class="btn-sm btn-edit" style="margin-left:8px; padding:3px 9px;" onclick="jumpToCreateSheetInCategory('${escapeHtml(data.slug)}')">
          + Add Content
        </button>
        <a href="${catHref}" target="_blank" style="margin-left:8px; color:#1d5ba7; text-decoration:underline;">View Page</a>
      `;
    } catch (err) {
      catStatus.style.color = '#b91c1c';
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
        catStatus.style.color = '#15803d';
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
              <strong style="font-size:0.88rem;">${idx + 1}. ${escapeHtml(p.title)}</strong>
              <span style="font-size:0.76rem; color:#64748b;">Topics: ${escapeHtml(topicsText)}</span>
            </div>
            <div class="fetched-row-right">
              <select onchange="updateProblemDifficulty(${idx}, this.value)">
                <option value="Easy" ${p.difficulty === 'Easy' ? 'selected' : ''}>Easy</option>
                <option value="Medium" ${p.difficulty === 'Medium' ? 'selected' : ''}>Medium</option>
                <option value="Hard" ${p.difficulty === 'Hard' ? 'selected' : ''}>Hard</option>
              </select>
              <button type="button" class="btn-sm btn-danger" style="padding:4px 8px;" onclick="removeFetchedProblem(${idx})">&times;</button>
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
    fetchStatus.textContent = 'Fetching question details from LeetCode...';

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

      fetchStatus.style.color = '#15803d';
      fetchStatus.textContent = `Added ${added} question(s) (${autoCount} auto-filled).`;
      return true;
    } catch (err) {
      fetchStatus.style.color = '#b91c1c';
      fetchStatus.textContent = err.message;
      return false;
    } finally {
      fetchLeetCodeBtn.disabled = false;
    }
  };

  fetchLeetCodeBtn.addEventListener('click', fetchPastedLinks);

  // ---------------- TABS, DIRECTORY FILTER & FORM SUBMIT ----------------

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
    if (prepContentInput) prepContentInput.value = '';
    if (prepGithubUrlInput) prepGithubUrlInput.value = '';
    if (githubFetchStatus) githubFetchStatus.textContent = '';
    updateLogoPreview();
    renderFetchedList();
    fetchStatus.textContent = '';
    prepFormHeading.textContent = 'Create Prep Sheet / Study Guide';
    prepSubmitBtn.textContent = 'Publish Prep Resource';
    prepCancelEditBtn.style.display = 'none';
  };

  prepCancelEditBtn.addEventListener('click', () => {
    prepPostStatus.textContent = '';
    resetPrepForm();
  });

  const renderAdminPrepItems = () => {
    if (navPrepCount) navPrepCount.textContent = cachedPrepItems.length;

    const q = (prepSearchInput?.value || '').trim().toLowerCase();
    const catFilter = prepFilterCategory ? prepFilterCategory.value : 'all';

    const filtered = cachedPrepItems.filter((item) => {
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (!q) return true;
      return `${item.title || ''} ${item.companyName || ''} ${item.slug || ''} ${item.category || ''}`
        .toLowerCase()
        .includes(q);
    });

    if (!filtered.length) {
      adminPrepList.innerHTML = `<p style="color:#64748b; padding:14px 0;">${
        cachedPrepItems.length ? 'No matching prep resources found.' : 'No prep sheets published yet.'
      }</p>`;
      return;
    }

    adminPrepList.innerHTML = filtered
      .map((item) => {
        const url = `${window.location.origin}/prep/${item.slug}`;
        const countLabel =
          (item.problemCount || 0) > 0
            ? `<strong>${item.problemCount}</strong> Questions`
            : '<strong>Study Guide</strong>';
        return `
          <div class="admin-job-item">
            <div>
              <strong>${escapeHtml(item.title)}</strong>
              <div style="font-size:0.8rem; color:#64748b; margin-top:3px;">
                Category: <strong>${escapeHtml(item.category)}</strong> &bull;
                ${countLabel} &bull;
                <strong>${item.views || 0}</strong> Views
              </div>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn-sm btn-copy" onclick="copyPrepLink('${url}', this)">Copy Link</button>
              <button type="button" class="btn-sm btn-edit" onclick="startEditPrep('${item._id}')">Edit</button>
              <button type="button" class="btn-sm btn-danger" onclick="deletePrepItem('${item._id}')">Delete</button>
            </div>
          </div>
        `;
      })
      .join('');
  };

  if (prepSearchInput) prepSearchInput.addEventListener('input', renderAdminPrepItems);
  if (prepFilterCategory) prepFilterCategory.addEventListener('change', renderAdminPrepItems);

  const loadAdminPrepItems = async () => {
    try {
      const res = await fetch('/api/prep');
      const items = await res.json();
      cachedPrepItems = Array.isArray(items) ? items : [];
      renderCategoriesUI();
      renderAdminPrepItems();
    } catch {
      adminPrepList.innerHTML = '<p style="color:#b91c1c; padding:14px 0;">Failed to load prep resources.</p>';
    }
  };

  prepForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const isEditing = Boolean(editingPrepId);

    if ((prepLinkPasteInput.value || '').trim()) {
      const ok = await fetchPastedLinks();
      if (!ok) return;
    }

    const contentVal = prepContentInput ? prepContentInput.value : '';
    if (!currentProblems.length && !contentVal.trim()) {
      prepPostStatus.style.color = '#b91c1c';
      prepPostStatus.textContent = 'Add LeetCode links, fetch from GitHub, or enter study notes before publishing.';
      return;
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
      content: contentVal,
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

      prepPostStatus.style.color = '#15803d';
      prepPostStatus.textContent = isEditing
        ? `Updated! Live at /prep/${data.slug}`
        : `Published! Live at /prep/${data.slug}`;
      resetPrepForm();
      loadAdminPrepItems();
    } catch (err) {
      prepPostStatus.style.color = '#b91c1c';
      prepPostStatus.textContent = err.message;
    } finally {
      prepSubmitBtn.disabled = false;
      prepSubmitBtn.textContent = editingPrepId ? 'Update Prep Resource' : 'Publish Prep Resource';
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
      if (!res.ok) return alert('Failed to load prep resource.');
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

      if (prepContentInput) {
        prepContentInput.value = item.content || '';
      }
      if (prepGithubUrlInput) prepGithubUrlInput.value = '';
      if (githubFetchStatus) githubFetchStatus.textContent = '';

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

      prepFormHeading.textContent = `Edit Prep Resource: ${item.title}`;
      prepSubmitBtn.textContent = 'Update Prep Resource';
      prepCancelEditBtn.style.display = 'inline-block';
      prepPostStatus.textContent = '';

      prepForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch {
      alert('Error loading prep resource.');
    }
  };

  window.deletePrepItem = async (id) => {
    if (!confirm('Delete this prep resource permanently?')) return;
    try {
      const res = await fetch(`/api/prep/${id}`, {
        method: 'DELETE',
        headers: { 'x-admin-password': getAdminPw() }
      });
      if (res.ok) {
        if (String(editingPrepId) === String(id)) resetPrepForm();
        loadAdminPrepItems();
      } else {
        alert('Failed to delete prep resource.');
      }
    } catch {
      alert('Error deleting prep resource.');
    }
  };

  updateCategoryHeadPreview();

  // Preload prep count in background right after login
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
