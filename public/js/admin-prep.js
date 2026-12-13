document.addEventListener('DOMContentLoaded', () => {
  const dashboardSection = document.getElementById('dashboardSection');
  const tabJobsBtn = document.getElementById('tabJobsBtn');
  const tabPrepBtn = document.getElementById('tabPrepBtn');
  const jobsAdminPanel = document.getElementById('jobsAdminPanel');
  const prepAdminPanel = document.getElementById('prepAdminPanel');

  const prepForm = document.getElementById('prepForm');
  const prepFormHeading = document.getElementById('prepFormHeading');
  const prepTitleInput = document.getElementById('prepTitle');
  const prepSlugInput = document.getElementById('prepSlug');
  const prepCategoryInput = document.getElementById('prepCategory');
  const prepTypeInput = document.getElementById('prepType');
  const prepCompanyInput = document.getElementById('prepCompany');
  const prepLogoInput = document.getElementById('prepLogo');
  const prepOrderInput = document.getElementById('prepOrder');
  const prepSummaryInput = document.getElementById('prepSummary');
  const prepBulkProblemsInput = document.getElementById('prepBulkProblems');
  const prepContentInput = document.getElementById('prepContent');
  const prepSubmitBtn = document.getElementById('prepSubmitBtn');
  const prepCancelEditBtn = document.getElementById('prepCancelEditBtn');
  const prepPostStatus = document.getElementById('prepPostStatus');
  const adminPrepList = document.getElementById('adminPrepList');

  if (!prepForm || !tabJobsBtn || !tabPrepBtn) return;

  let editingPrepId = null;
  let loadedOnce = false;

  const getAdminPw = () => sessionStorage.getItem('techupdates_admin_pw') || '';

  const toSlug = (str) =>
    String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 90);

  const parseBulkProblems = (raw) => {
    return String(raw || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split('|').map((s) => s.trim());
        return {
          title: parts[0] || '',
          topic: parts[1] || 'General',
          difficulty: parts[2] || 'Medium',
          link: parts[3] || '',
          note: parts[4] || ''
        };
      })
      .filter((p) => p.title);
  };

  const formatProblemsToBulk = (problems) => {
    if (!Array.isArray(problems) || !problems.length) return '';
    return problems
      .map((p) =>
        [p.title, p.topic || 'General', p.difficulty || 'Medium', p.link || '', p.note || '']
          .join(' | ')
          .replace(/( \| )+$/, '')
      )
      .join('\n');
  };

  const switchTab = (tab) => {
    const isPrep = tab === 'prep';
    jobsAdminPanel.style.display = isPrep ? 'none' : 'block';
    prepAdminPanel.style.display = isPrep ? 'block' : 'none';
    tabJobsBtn.classList.toggle('active', !isPrep);
    tabPrepBtn.classList.toggle('active', isPrep);
    if (isPrep) loadAdminPrepItems();
  };

  tabJobsBtn.addEventListener('click', () => switchTab('jobs'));
  tabPrepBtn.addEventListener('click', () => switchTab('prep'));

  prepTitleInput.addEventListener('input', () => {
    if (!editingPrepId) {
      prepSlugInput.value = toSlug(prepTitleInput.value);
    }
  });

  const resetPrepForm = () => {
    editingPrepId = null;
    prepForm.reset();
    prepOrderInput.value = '100';
    prepFormHeading.textContent = 'Add New Prep Sheet / Study Guide';
    prepSubmitBtn.textContent = 'Publish Prep Resource';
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
        adminPrepList.innerHTML = '<p style="color:#6b7280;">No prep sheets or guides published yet.</p>';
        return;
      }

      adminPrepList.innerHTML = items
        .map((item) => {
          const url = `${window.location.origin}/prep/${item.slug}`;
          return `
            <div class="admin-job-item">
              <div>
                <strong>${item.title}</strong>
                <div style="font-size:0.82rem; color:#6b7280; margin-top:3px;">
                  Category: <strong>${item.category}</strong> &bull;
                  Type: ${item.itemType} &bull;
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
      adminPrepList.innerHTML = '<p style="color:#dc2626;">Failed to load prep resources.</p>';
    }
  };

  prepForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const isEditing = Boolean(editingPrepId);
    prepSubmitBtn.disabled = true;
    prepSubmitBtn.textContent = isEditing ? 'Updating...' : 'Publishing...';
    prepPostStatus.textContent = '';

    const payload = {
      title: prepTitleInput.value.trim(),
      slug: prepSlugInput.value.trim() || toSlug(prepTitleInput.value),
      category: prepCategoryInput.value,
      itemType: prepTypeInput.value,
      companyName: prepCompanyInput.value.trim(),
      logoUrl: prepLogoInput.value.trim(),
      order: Number(prepOrderInput.value) || 100,
      summary: prepSummaryInput.value.trim(),
      problems: parseBulkProblems(prepBulkProblemsInput.value),
      content: prepContentInput.value.trim()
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
      const res = await fetch(`/api/prep/${encodeURIComponent(id)}?byId=1&noTrack=1`);
      if (!res.ok) return alert('Failed to load prep item.');
      const item = await res.json();

      editingPrepId = item._id;
      prepTitleInput.value = item.title || '';
      prepSlugInput.value = item.slug || '';
      prepCategoryInput.value = item.category || 'company-dsa';
      prepTypeInput.value = item.itemType || 'sheet';
      prepCompanyInput.value = item.companyName || '';
      prepLogoInput.value = item.logoUrl || '';
      prepOrderInput.value = item.order ?? 100;
      prepSummaryInput.value = item.summary || '';
      prepBulkProblemsInput.value = formatProblemsToBulk(item.problems);
      prepContentInput.value = item.content || '';

      prepFormHeading.textContent = `Edit Prep Resource: ${item.title}`;
      prepSubmitBtn.textContent = 'Update Prep Resource';
      prepCancelEditBtn.style.display = 'inline-block';
      prepPostStatus.textContent = '';

      prepForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch {
      alert('Error loading prep item.');
    }
  };

  window.deletePrepItem = async (id) => {
    if (!confirm('Delete this prep sheet/guide permanently?')) return;
    try {
      const res = await fetch(`/api/prep/${id}`, {
        method: 'DELETE',
        headers: { 'x-admin-password': getAdminPw() }
      });
      if (res.ok) {
        if (String(editingPrepId) === String(id)) resetPrepForm();
        loadAdminPrepItems();
      } else {
        alert('Failed to delete prep item.');
      }
    } catch {
      alert('Error deleting prep item.');
    }
  };

  // Load prep items once dashboard becomes visible after login
  const observer = new MutationObserver(() => {
    if (!loadedOnce && dashboardSection && dashboardSection.style.display !== 'none') {
      loadedOnce = true;
      loadAdminPrepItems();
    }
  });
  if (dashboardSection) {
    observer.observe(dashboardSection, { attributes: true, attributeFilter: ['style'] });
  }
});
