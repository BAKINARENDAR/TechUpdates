const loginSection = document.getElementById('loginSection');
const dashboardSection = document.getElementById('dashboardSection');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const logoutBtn = document.getElementById('logoutBtn');

const statTotalJobs = document.getElementById('statTotalJobs');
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
const imageInput = document.getElementById('image');
const submitBtn = document.getElementById('submitBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const postStatus = document.getElementById('postStatus');
const shareLinkBox = document.getElementById('shareLinkBox');
const directJobLink = document.getElementById('directJobLink');
const copyDirectLinkBtn = document.getElementById('copyDirectLinkBtn');
const adminJobsList = document.getElementById('adminJobsList');

let adminPassword = sessionStorage.getItem('techupdates_admin_pw') || '';
let editingJobId = null;
let cachedJobs = [];
let trafficChart = null;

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
    el.textContent = `▲ +${diff} (+${pct}%) vs Yesterday`;
  } else if (diff < 0) {
    const pct = yesterdayVal > 0 ? Math.round((Math.abs(diff) / yesterdayVal) * 100) : 0;
    el.className = 'trend-badge trend-down';
    el.textContent = `▼ ${diff} (-${pct}%) vs Yesterday`;
  } else {
    el.className = 'trend-badge trend-flat';
    el.textContent = `— Same as Yesterday (${yesterdayVal})`;
  }
};

const renderTradingChart = (history, todayViews, yesterdayViews) => {
  const canvas = document.getElementById('trafficChart');
  if (!canvas || typeof Chart === 'undefined') return;

  const isUp = todayViews >= yesterdayViews;
  const lineColor = isUp ? '#16a34a' : '#dc2626';
  const fillColor = isUp ? 'rgba(22, 163, 74, 0.14)' : 'rgba(220, 38, 38, 0.14)';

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
          borderWidth: 2.5,
          tension: 0.3,
          fill: true,
          pointRadius: 4,
          pointBackgroundColor: lineColor
        },
        {
          label: 'Apply Clicks',
          data: clicksData,
          borderColor: '#f5921d',
          backgroundColor: 'rgba(245, 146, 29, 0.12)',
          borderWidth: 2,
          tension: 0.3,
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
      plugins: {
        legend: { position: 'top' }
      },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 } }
      }
    }
  });
};

const loadPersistentStats = async () => {
  const selectedDate = viewDatePicker ? viewDatePicker.value : getISTDateKey(0);
  try {
    const res = await fetch(`/api/jobs/stats?date=${encodeURIComponent(selectedDate)}`, {
      headers: { 'x-admin-password': adminPassword }
    });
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

  if (!cachedJobs.length) {
    adminJobsList.innerHTML = '<p style="color:#6b7280;">No jobs posted yet.</p>';
    return;
  }

  adminJobsList.innerHTML = cachedJobs
    .map((job) => {
      const shareUrl = `${window.location.origin}/job?id=${job._id}`;
      return `
        <div class="admin-job-item">
          <div>
            <strong>${job.company}</strong> &mdash; ${job.title}
            <div style="font-size: 0.82rem; color: #6b7280; margin-top: 3px;">
              ${job.location} &bull; <strong>${job.views || 0}</strong> Views &bull; <strong>${job.applyClicks || 0}</strong> Apply Clicks
            </div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn-sm btn-copy" onclick="copyJobLink('${shareUrl}', this)">Copy Link</button>
            <button class="btn-sm btn-edit" onclick="startEditJob('${job._id}')">Edit</button>
            <button class="btn-sm btn-danger" onclick="deleteJob('${job._id}')">Delete</button>
          </div>
        </div>
      `;
    })
    .join('');
};

if (viewDatePicker) {
  viewDatePicker.addEventListener('change', loadPersistentStats);
}

const resetFormMode = () => {
  editingJobId = null;
  jobForm.reset();
  if (formHeading) formHeading.textContent = 'Post a New Job';
  submitBtn.textContent = 'Publish Job';
  if (cancelEditBtn) cancelEditBtn.style.display = 'none';
};

const showDashboard = () => {
  loginSection.style.display = 'none';
  dashboardSection.style.display = 'block';
  logoutBtn.style.display = 'inline-block';
  loadPersistentStats();
  loadAdminJobs();
};

const showLogin = () => {
  sessionStorage.removeItem('techupdates_admin_pw');
  adminPassword = '';
  resetFormMode();
  loginSection.style.display = 'block';
  dashboardSection.style.display = 'none';
  logoutBtn.style.display = 'none';
};

const verifyStoredPassword = async () => {
  if (!adminPassword) return;
  try {
    const res = await fetch('/api/jobs/verify-admin', {
      method: 'POST',
      headers: { 'x-admin-password': adminPassword }
    });
    if (res.ok) showDashboard();
    else showLogin();
  } catch {
    showLogin();
  }
};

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

// Paste-to-autofill
contentInput.addEventListener('input', () => {
  if (editingJobId) return;
  const text = contentInput.value;

  if (!text.trim()) {
    applyLinkInput.value = '';
    companyInput.value = '';
    titleInput.value = '';
    locationInput.value = '';
    return;
  }

  const urls = text.match(/(https?:\/\/[^\s]+)/gi) || [];
  const jobUrl = urls.find((u) => !/whatsapp\.com/i.test(u));
  applyLinkInput.value = jobUrl || '';

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 0 && lines[0].includes('|')) {
    const [comp, role] = lines[0].split('|').map((s) => s.trim());
    companyInput.value = comp || '';
    titleInput.value = role || '';
  }

  const locLine = lines.find((l) => /^location\s*:/i.test(l));
  if (locLine) {
    locationInput.value = locLine.replace(/^location\s*:/i, '').trim();
  }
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

  if (imageInput.files[0]) {
    formData.append('image', imageInput.files[0]);
  }

  const url = isEditing ? `/api/jobs/${editingJobId}` : '/api/jobs';
  const method = isEditing ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: { 'x-admin-password': adminPassword },
      body: formData
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || (isEditing ? 'Failed to update job' : 'Failed to publish job'));
    }

    const directUrl = `${window.location.origin}/job?id=${data._id || editingJobId}`;
    directJobLink.value = directUrl;
    shareLinkBox.style.display = 'block';

    postStatus.style.color = '#16a34a';
    postStatus.textContent = isEditing ? 'Job updated successfully!' : 'Job published successfully!';
    resetFormMode();
    loadAdminJobs();
  } catch (err) {
    postStatus.style.color = '#dc2626';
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
    adminJobsList.innerHTML = '<p>Failed to load jobs.</p>';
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
    imageInput.value = '';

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

verifyStoredPassword();