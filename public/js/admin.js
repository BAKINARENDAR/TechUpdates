const loginSection = document.getElementById('loginSection');
const dashboardSection = document.getElementById('dashboardSection');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const logoutBtn = document.getElementById('logoutBtn');

const statTotalJobs = document.getElementById('statTotalJobs');
const navJobsCount = document.getElementById('navJobsCount');
const statViewsToday = document.getElementById('statViewsToday');
const statClicksToday = document.getElementById('statClicksToday');
const viewsTrendBadge = document.getElementById('viewsTrendBadge');
const clicksTrendBadge = document.getElementById('clicksTrendBadge');
const statSelectedViews = document.getElementById('statSelectedViews');
const statSelectedClicks = document.getElementById('statSelectedClicks');
const statMonthlyViews = document.getElementById('statMonthlyViews');
const statMonthlyClicks = document.getElementById('statMonthlyClicks');
const statOverallViews = document.getElementById('statOverallViews');
const statOverallClicks = document.getElementById('statOverallClicks');
const viewDatePicker = document.getElementById('viewDatePicker');

const formHeading = document.getElementById('formHeading');
const jobForm = document.getElementById('jobForm');
const contentInput = document.getElementById('content');
const applyLinkInput = document.getElementById('applyLink');
const companyInput = document.getElementById('company');
const titleInput = document.getElementById('title');
const locationInput = document.getElementById('location');
const jobLogoUrlInput = document.getElementById('jobLogoUrl');
const jobLogoPreview = document.getElementById('jobLogoPreview');
const jobAutoLogoBtn = document.getElementById('jobAutoLogoBtn');
const submitBtn = document.getElementById('submitBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const postStatus = document.getElementById('postStatus');
const shareLinkBox = document.getElementById('shareLinkBox');
const directJobLink = document.getElementById('directJobLink');
const copyDirectLinkBtn = document.getElementById('copyDirectLinkBtn');
const adminJobsList = document.getElementById('adminJobsList');
const jobSearchInput = document.getElementById('jobSearchInput');

// Always clear any old stored password on page load/refresh so login is strictly enforced
sessionStorage.removeItem('techupdates_admin_pw');
localStorage.removeItem('techupdates_admin_pw');

let adminPassword = '';
window.getAdminPassword = () => adminPassword;

let editingJobId = null;
let cachedJobs = [];
let trafficChart = null;
let userManuallyEditedJobLogo = false;
let jobLogoDebounce = null;
let jobLogoReqSeq = 0;

const buildFaviconUrl = (domain) =>
  `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;

const renderJobLogoPreview = (src, placeholderText = 'Logo') => {
  if (!jobLogoPreview) return;
  const val = String(src || '').trim();
  if (!val) {
    jobLogoPreview.innerHTML = `<span style="font-size:0.72rem; color:#94a3b8;">${placeholderText}</span>`;
    return;
  }
  const finalSrc = /^(https?:\/\/|\/)/i.test(val)
    ? val
    : val.includes('.')
      ? buildFaviconUrl(val.replace(/^www\./i, '').split('/')[0])
      : '';
  if (!finalSrc) {
    jobLogoPreview.innerHTML = `<span style="font-size:0.72rem; color:#94a3b8;">${placeholderText}</span>`;
    return;
  }
  jobLogoPreview.innerHTML = `<img src="${finalSrc.replace(/"/g, '&quot;')}" alt="Logo preview" onerror="this.parentElement.innerHTML='<span style=\\'font-size:0.7rem;color:#dc2626\\'>None</span>'" />`;
};

const fetchLiveJobLogo = async (force = false) => {
  if (!jobLogoUrlInput) return;
  if (!force && userManuallyEditedJobLogo) return;

  const company = companyInput.value.trim();
  const applyLink = applyLinkInput.value.trim();
  if (!company && !applyLink) {
    jobLogoUrlInput.value = '';
    renderJobLogoPreview('');
    return;
  }

  const reqId = ++jobLogoReqSeq;
  renderJobLogoPreview('', '...');

  try {
    const params = new URLSearchParams();
    if (company) params.set('company', company);
    if (applyLink) params.set('applyLink', applyLink);
    const res = await fetch(`/api/logo/resolve?${params.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    if (reqId !== jobLogoReqSeq) return;
    if (!force && userManuallyEditedJobLogo) return;

    jobLogoUrlInput.value = data.logoUrl || '';
    renderJobLogoPreview(data.logoUrl || '', 'Auto');
  } catch {
    if (reqId === jobLogoReqSeq) renderJobLogoPreview('', 'Logo');
  }
};

const scheduleJobLogoLookup = (delayMs = 450) => {
  clearTimeout(jobLogoDebounce);
  jobLogoDebounce = setTimeout(() => fetchLiveJobLogo(false), delayMs);
};

if (jobLogoUrlInput) {
  jobLogoUrlInput.addEventListener('input', () => {
    userManuallyEditedJobLogo = Boolean(jobLogoUrlInput.value.trim());
    renderJobLogoPreview(jobLogoUrlInput.value);
  });
}

if (jobAutoLogoBtn) {
  jobAutoLogoBtn.addEventListener('click', () => {
    const raw = (jobLogoUrlInput.value || '').trim();
    if (raw && !/^(https?:\/\/|\/)/i.test(raw) && raw.includes('.')) {
      const domain = raw.replace(/^www\./i, '').split('/')[0];
      jobLogoUrlInput.value = buildFaviconUrl(domain);
      renderJobLogoPreview(jobLogoUrlInput.value);
      return;
    }
    userManuallyEditedJobLogo = false;
    fetchLiveJobLogo(true);
  });
}

companyInput.addEventListener('input', () => scheduleJobLogoLookup(450));
applyLinkInput.addEventListener('input', () => scheduleJobLogoLookup(450));

const createJobSlug = (job) => {
  const raw = `${job.company || ''}${job.title || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return raw ? `${raw}-${job._id}` : String(job._id);
};

const getISTDateKey = (offsetDays = 0) => {
  const now = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);
};

if (viewDatePicker && !viewDatePicker.value) {
  viewDatePicker.value = getISTDateKey(0);
}

const renderTrendBadge = (el, todayVal, yesterdayVal) => {
  const diff = todayVal - yesterdayVal;
  if (diff > 0) {
    const pct = yesterdayVal > 0 ? Math.round((diff / yesterdayVal) * 100) : 100;
    el.className = 'trend-badge trend-up';
    el.textContent = `+${diff} (+${pct}%) vs Yesterday`;
  } else if (diff < 0) {
    const pct = yesterdayVal > 0 ? Math.round((Math.abs(diff) / yesterdayVal) * 100) : 0;
    el.className = 'trend-badge trend-down';
    el.textContent = `${diff} (-${pct}%) vs Yesterday`;
  } else {
    el.className = 'trend-badge trend-flat';
    el.textContent = `Same as Yesterday (${yesterdayVal})`;
  }
};

const renderTradingChart = (history, todayViews, yesterdayViews) => {
  const canvas = document.getElementById('trafficChart');
  if (!canvas || typeof Chart === 'undefined') return;

  const isUp = todayViews >= yesterdayViews;
  const lineColor = isUp ? '#15803d' : '#b91c1c';
  const fillColor = isUp ? 'rgba(21, 128, 61, 0.12)' : 'rgba(185, 28, 28, 0.12)';

  const labels = history.map((d) => d.date.slice(5));
  const viewsData = history.map((d) => d.views);
  const clicksData = history.map((d) => d.clicks);

  if (trafficChart) {
    trafficChart.destroy();
  }

  trafficChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Page Views',
          data: viewsData,
          borderColor: lineColor,
          backgroundColor: fillColor,
          borderWidth: 2.2,
          tension: 0.25,
          fill: true,
          pointRadius: 3.5,
          pointBackgroundColor: lineColor
        },
        {
          label: 'Apply Clicks',
          data: clicksData,
          borderColor: '#f5921d',
          backgroundColor: 'rgba(245, 146, 29, 0.12)',
          borderWidth: 2,
          tension: 0.25,
          fill: false,
          pointRadius: 3,
          pointBackgroundColor: '#f5921d'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'top' } },
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
    }
  });
};

const loadPersistentStats = async () => {
  const selectedDate = viewDatePicker ? viewDatePicker.value : getISTDateKey(0);
  try {
    const res = await fetch(`/api/jobs/stats?date=${encodeURIComponent(selectedDate)}`, {
      headers: { 'x-admin-password': adminPassword }
    });
    if (res.status === 401) {
      showLogin();
      return;
    }
    if (!res.ok) return;
    const data = await res.json();

    statViewsToday.textContent = data.today.views;
    statClicksToday.textContent = data.today.clicks;
    renderTrendBadge(viewsTrendBadge, data.today.views, data.yesterday.views);
    renderTrendBadge(clicksTrendBadge, data.today.clicks, data.yesterday.clicks);

    statSelectedViews.textContent = data.selected.views;
    statSelectedClicks.textContent = data.selected.clicks;
    statMonthlyViews.textContent = data.monthly.views;
    statMonthlyClicks.textContent = data.monthly.clicks;
    statOverallViews.textContent = data.overall.views;
    statOverallClicks.textContent = data.overall.clicks;

    renderTradingChart(data.history, data.today.views, data.yesterday.views);
  } catch (err) {
    console.error('Failed to load persistent stats:', err);
  }
};

const renderJobsList = () => {
  statTotalJobs.textContent = cachedJobs.length;
  if (navJobsCount) navJobsCount.textContent = cachedJobs.length;

  const q = (jobSearchInput?.value || '').trim().toLowerCase();
  const filtered = q
    ? cachedJobs.filter((job) =>
        `${job.company || ''} ${job.title || ''} ${job.location || ''}`
          .toLowerCase()
          .includes(q)
      )
    : cachedJobs;

  if (!filtered.length) {
    adminJobsList.innerHTML = `<p style="color:#64748b; padding:14px 0;">${
      cachedJobs.length ? 'No matching jobs found.' : 'No jobs posted yet.'
    }</p>`;
    return;
  }

  adminJobsList.innerHTML = filtered
    .map((job) => {
      const shareUrl = `${window.location.origin}/job/${createJobSlug(job)}`;
      return `
        <div class="admin-job-item">
          <div>
            <strong>${job.company}</strong> &mdash; ${job.title}
            <div style="font-size: 0.8rem; color: #64748b; margin-top: 3px;">
              ${job.location} &bull; <strong>${job.views || 0}</strong> Views &bull; <strong>${job.applyClicks || 0}</strong> Apply Clicks
            </div>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn-sm btn-copy" onclick="copyJobLink('${shareUrl}', this)">Copy Link</button>
            <button class="btn-sm btn-edit" onclick="startEditJob('${job._id}')">Edit</button>
            <button class="btn-sm btn-danger" onclick="deleteJob('${job._id}')">Delete</button>
          </div>
        </div>
      `;
    })
    .join('');
};

if (jobSearchInput) {
  jobSearchInput.addEventListener('input', renderJobsList);
}

if (viewDatePicker) {
  viewDatePicker.addEventListener('change', loadPersistentStats);
}

const resetFormMode = () => {
  editingJobId = null;
  userManuallyEditedJobLogo = false;
  clearTimeout(jobLogoDebounce);
  jobForm.reset();
  renderJobLogoPreview('');
  if (formHeading) formHeading.textContent = 'Post a New Job';
  submitBtn.textContent = 'Publish Job';
  if (cancelEditBtn) cancelEditBtn.style.display = 'none';
};

const showDashboard = () => {
  loginSection.style.display = 'none';
  dashboardSection.style.display = 'block';
  logoutBtn.style.display = 'block';
  loadPersistentStats();
  loadAdminJobs();
  window.dispatchEvent(new CustomEvent('tu:admin-authenticated', { detail: { password: adminPassword } }));
};

const showLogin = () => {
  sessionStorage.removeItem('techupdates_admin_pw');
  localStorage.removeItem('techupdates_admin_pw');
  adminPassword = '';
  resetFormMode();
  loginSection.style.display = 'flex';
  dashboardSection.style.display = 'none';
  logoutBtn.style.display = 'none';
};

window.forceAdminLogout = showLogin;

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';
  const pw = document.getElementById('adminPassword').value.trim();

  try {
    const res = await fetch('/api/jobs/verify-admin', {
      method: 'POST',
      headers: { 'x-admin-password': pw }
    });
    if (res.ok) {
      adminPassword = pw;
      sessionStorage.setItem('techupdates_admin_pw', pw);
      document.getElementById('adminPassword').value = '';
      showDashboard();
    } else {
      loginError.textContent = 'Invalid admin password.';
    }
  } catch {
    loginError.textContent = 'Server error. Make sure backend is running.';
  }
});

logoutBtn.addEventListener('click', showLogin);

if (cancelEditBtn) {
  cancelEditBtn.addEventListener('click', () => {
    postStatus.textContent = '';
    resetFormMode();
  });
}

// Smart Paste-to-Autofill
const parsePastedJobMatter = (text) => {
  const isIgnoredUrl = (url) =>
    /(whatsapp\.com|wa\.me|t\.me|telegram\.(?:me|org|dog)|youtube\.com|youtu\.be|instagram\.com|techupdates\.me|techupdatesprep\.blogspot\.com|linkedin\.com\/in\/bakinarendar)/i.test(
      url
    );

  const cleanUrl = (url) => url.replace(/[.,;)>\]"']+$/, '');

  const stripDecor = (line) =>
    line
      .replace(/^[\s\p{Emoji}\p{Extended_Pictographic}\uFE0F\u200D•▪▫▸►▻➤➢➔➜\-*#_=|>]+/gu, '')
      .replace(/\*/g, '')
      .trim();

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let company = '';
  let title = '';
  let location = '';
  let applyLink = '';

  for (let i = 0; i < lines.length; i++) {
    const cleanLine = stripDecor(lines[i]);

    if (!company) {
      const m = cleanLine.match(
        /^(?:company(?:\s*name)?|organization|organisation|employer|hiring\s*company)\s*[:\-–—]\s*(.+)$/i
      );
      if (m) company = m[1].trim();
    }

    if (!title) {
      const m = cleanLine.match(
        /^(?:job\s*title|job\s*role|role|title|position|profile|designation|opening)\s*[:\-–—]\s*(.+)$/i
      );
      if (m) title = m[1].trim();
    }

    if (!location) {
      const m = cleanLine.match(
        /^(?:(?:job|work)\s*)?locations?\s*[:\-–—]\s*(.+)$/i
      );
      if (m) location = m[1].trim();
    }

    if (
      !applyLink &&
      /^(?:apply(?:\s*now|\s*here|\s*link)?|direct\s*apply(?:\s*link)?|official\s*apply(?:\s*link)?|application\s*link|registration\s*link)\b/i.test(
        cleanLine
      )
    ) {
      const sameLineUrl = lines[i].match(/https?:\/\/[^\s<>"')]+/i);
      const nextLineUrl = lines[i + 1] ? lines[i + 1].match(/https?:\/\/[^\s<>"')]+/i) : null;
      const candidate = sameLineUrl
        ? cleanUrl(sameLineUrl[0])
        : nextLineUrl
          ? cleanUrl(nextLineUrl[0])
          : '';
      if (candidate && !isIgnoredUrl(candidate)) {
        applyLink = candidate;
      }
    }
  }

  if ((!company || !title) && lines.length > 0 && lines[0].includes('|')) {
    const [comp, role] = stripDecor(lines[0]).split('|').map((s) => s.trim());
    if (!company && comp) company = comp;
    if (!title && role) title = role;
  }

  if ((!company || !title) && lines.length > 0) {
    const headline = stripDecor(lines[0]);
    const m = headline.match(/^(.+?)\s+(?:is\s+)?hiring\s+(?:for\s+)?(.+?)(?:\s*[!|].*)?$/i);
    if (m) {
      if (!company) company = m[1].trim();
      if (!title) title = m[2].trim();
    }
  }

  if (!applyLink) {
    const allUrls = (text.match(/https?:\/\/[^\s<>"')]+/gi) || []).map(cleanUrl);
    applyLink = allUrls.find((u) => !isIgnoredUrl(u)) || '';
  }

  return { company, title, location, applyLink };
};

contentInput.addEventListener('input', () => {
  if (editingJobId) return;
  const text = contentInput.value;

  if (!text.trim()) {
    applyLinkInput.value = '';
    companyInput.value = '';
    titleInput.value = '';
    locationInput.value = '';
    if (jobLogoUrlInput) jobLogoUrlInput.value = '';
    userManuallyEditedJobLogo = false;
    renderJobLogoPreview('');
    return;
  }

  const parsed = parsePastedJobMatter(text);
  companyInput.value = parsed.company;
  titleInput.value = parsed.title;
  locationInput.value = parsed.location;
  applyLinkInput.value = parsed.applyLink;
  userManuallyEditedJobLogo = false;
  scheduleJobLogoLookup(200);
});

copyDirectLinkBtn.addEventListener('click', () => {
  navigator.clipboard.writeText(directJobLink.value);
  copyDirectLinkBtn.textContent = 'Copied!';
  setTimeout(() => {
    copyDirectLinkBtn.textContent = 'Copy Link';
  }, 1500);
});

jobForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const isEditing = Boolean(editingJobId);

  submitBtn.disabled = true;
  submitBtn.textContent = isEditing ? 'Updating...' : 'Publishing...';
  postStatus.textContent = '';
  if (!isEditing) shareLinkBox.style.display = 'none';

  const formData = new FormData();
  formData.append('title', titleInput.value.trim());
  formData.append('company', companyInput.value.trim());
  formData.append('location', locationInput.value.trim() || 'India / Remote');
  formData.append('content', contentInput.value.trim());
  formData.append('applyLink', applyLinkInput.value.trim());

  const logoVal = jobLogoUrlInput ? jobLogoUrlInput.value.trim() : '';
  if (logoVal) {
    formData.append('logoUrl', logoVal);
  }

  const url = isEditing ? `/api/jobs/${editingJobId}` : '/api/jobs';
  const method = isEditing ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: { 'x-admin-password': adminPassword },
      body: formData
    });

    if (res.status === 401) {
      showLogin();
      return;
    }

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || (isEditing ? 'Failed to update job' : 'Failed to publish job'));
    }

    const slugJob = {
      _id: data._id || editingJobId,
      company: data.company || companyInput.value.trim(),
      title: data.title || titleInput.value.trim()
    };
    const directUrl = `${window.location.origin}/job/${createJobSlug(slugJob)}`;
    directJobLink.value = directUrl;
    shareLinkBox.style.display = 'block';

    postStatus.style.color = '#15803d';
    postStatus.textContent = isEditing ? 'Job updated successfully.' : 'Job published successfully.';
    resetFormMode();
    loadAdminJobs();
  } catch (err) {
    postStatus.style.color = '#b91c1c';
    postStatus.textContent = err.message;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = editingJobId ? 'Update Job' : 'Publish Job';
  }
});

const loadAdminJobs = async () => {
  try {
    const res = await fetch('/api/jobs');
    const jobs = await res.json();
    cachedJobs = Array.isArray(jobs) ? jobs : [];
    renderJobsList();
  } catch {
    adminJobsList.innerHTML = '<p style="padding:14px 0;">Failed to load jobs.</p>';
  }
};

window.startEditJob = async (id) => {
  try {
    const res = await fetch(`/api/jobs/${encodeURIComponent(id)}?noTrack=1`);
    if (!res.ok) return alert('Failed to load job details for editing.');
    const job = await res.json();

    editingJobId = job._id;
    companyInput.value = job.company || '';
    titleInput.value = job.title || '';
    locationInput.value = job.location || '';
    applyLinkInput.value = job.applyLink || '';
    contentInput.value = job.content || '';

    if (jobLogoUrlInput) {
      jobLogoUrlInput.value = job.logoUrl || '';
      userManuallyEditedJobLogo = Boolean(job.logoUrl);
      renderJobLogoPreview(job.logoUrl || job.companyImage || '');
    }

    if (formHeading) formHeading.textContent = `Edit Job: ${job.company} — ${job.title}`;
    submitBtn.textContent = 'Update Job';
    if (cancelEditBtn) cancelEditBtn.style.display = 'inline-block';
    postStatus.textContent = '';

    jobForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch {
    alert('Error loading job for edit.');
  }
};

window.copyJobLink = (url, btn) => {
  navigator.clipboard.writeText(url);
  const original = btn.textContent;
  btn.textContent = 'Copied!';
  setTimeout(() => {
    btn.textContent = original;
  }, 1500);
};

window.deleteJob = async (id) => {
  if (!confirm('Delete this job post? (Your daily & total analytics will be preserved.)')) return;
  try {
    const res = await fetch(`/api/jobs/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-password': adminPassword }
    });
    if (res.status === 401) {
      showLogin();
      return;
    }
    if (res.ok) {
      if (String(editingJobId) === String(id)) resetFormMode();
      loadAdminJobs();
      loadPersistentStats();
    } else {
      alert('Failed to delete job.');
    }
  } catch {
    alert('Error deleting job.');
  }
};
