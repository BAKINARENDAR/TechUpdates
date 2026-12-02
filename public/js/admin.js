const loginSection = document.getElementById('loginSection');
const dashboardSection = document.getElementById('dashboardSection');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const logoutBtn = document.getElementById('logoutBtn');

const statTotalJobs = document.getElementById('statTotalJobs');
const statViewsToday = document.getElementById('statViewsToday');
const statViewsSelectedDate = document.getElementById('statViewsSelectedDate');
const viewDatePicker = document.getElementById('viewDatePicker');
const statViewsMonthly = document.getElementById('statViewsMonthly');
const statTotalViews = document.getElementById('statTotalViews');
const statTotalClicks = document.getElementById('statTotalClicks');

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

const getDailyMap = (job) => {
  if (!job || !job.dailyViews) return {};
  if (job.dailyViews instanceof Map) {
    return Object.fromEntries(job.dailyViews.entries());
  }
  if (typeof job.dailyViews === 'object') {
    return job.dailyViews;
  }
  return {};
};

const getJobViewBreakdown = (job, selectedDateKey) => {
  const todayKey = getISTDateKey(0);
  const monthPrefix = todayKey.slice(0, 7);
  const daily = getDailyMap(job);

  let today = 0;
  let selectedDate = 0;
  let monthly = 0;

  for (const [dateKey, count] of Object.entries(daily)) {
    const n = Number(count) || 0;
    if (dateKey === todayKey) today += n;
    if (selectedDateKey && dateKey === selectedDateKey) selectedDate += n;
    if (dateKey.startsWith(monthPrefix)) monthly += n;
  }

  return {
    today,
    selectedDate,
    monthly,
    overall: Number(job.views) || 0
  };
};

const renderStatsAndJobs = () => {
  const selectedDateKey = viewDatePicker ? viewDatePicker.value : getISTDateKey(0);

  let viewsToday = 0;
  let viewsSelectedDate = 0;
  let viewsMonthly = 0;
  const totalViews = cachedJobs.reduce((sum, j) => sum + (j.views || 0), 0);
  const totalClicks = cachedJobs.reduce((sum, j) => sum + (j.applyClicks || 0), 0);

  for (const job of cachedJobs) {
    const v = getJobViewBreakdown(job, selectedDateKey);
    viewsToday += v.today;
    viewsSelectedDate += v.selectedDate;
    viewsMonthly += v.monthly;
  }

  statTotalJobs.textContent = cachedJobs.length;
  statViewsToday.textContent = viewsToday;
  statViewsSelectedDate.textContent = viewsSelectedDate;
  statViewsMonthly.textContent = viewsMonthly;
  statTotalViews.textContent = totalViews;
  statTotalClicks.textContent = totalClicks;

  if (!cachedJobs.length) {
    adminJobsList.innerHTML = '<p style="color:#52525b;">No jobs posted yet.</p>';
    return;
  }

  adminJobsList.innerHTML = cachedJobs
    .map((job) => {
      const shareUrl = `${window.location.origin}/job?id=${job._id}`;
      const v = getJobViewBreakdown(job, selectedDateKey);
      return `
        <div class="admin-job-item">
          <div>
            <strong>${job.company}</strong> &mdash; ${job.title}
            <div style="font-size: 0.82rem; color: #71717a; margin-top: 2px;">
              ${job.location} &bull; Today: <strong>${v.today}</strong> &bull; ${selectedDateKey}: <strong>${v.selectedDate}</strong> &bull; Month: <strong>${v.monthly}</strong> &bull; <strong>${job.views || 0}</strong> Views &bull; <strong>${job.applyClicks || 0}</strong> Apply Clicks
            </div>
          </div>
          <div style="display:flex; gap:8px;">
            <button class="btn-whatsapp" style="border:none; cursor:pointer; padding:6px 10px; font-size:0.82rem;" onclick="copyJobLink('${shareUrl}', this)">Copy Direct Link</button>
            <button class="btn-primary" style="padding:6px 10px; font-size:0.82rem;" onclick="startEditJob('${job._id}')">Edit</button>
            <button class="btn-danger" onclick="deleteJob('${job._id}')">Delete</button>
          </div>
        </div>
      `;
    })
    .join('');
};

if (viewDatePicker) {
  viewDatePicker.addEventListener('change', renderStatsAndJobs);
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
    if (res.ok) {
      showDashboard();
    } else {
      showLogin();
    }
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
  if (!isEditing) {
    shareLinkBox.style.display = 'none';
  }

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

    const rawText = await res.text();
    let data = {};
    try {
      data = JSON.parse(rawText);
    } catch {
      throw new Error(`Non-JSON response (${res.status}): ${rawText.slice(0, 140)}`);
    }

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
    renderStatsAndJobs();
  } catch {
    adminJobsList.innerHTML = '<p>Failed to load jobs.</p>';
  }
};

window.startEditJob = (id) => {
  const job = cachedJobs.find((j) => String(j._id) === String(id));
  if (!job) return;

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
  if (!confirm('Delete this job post?')) return;
  try {
    const res = await fetch(`/api/jobs/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-password': adminPassword }
    });
    if (res.ok) {
      if (String(editingJobId) === String(id)) {
        resetFormMode();
      }
      loadAdminJobs();
    } else {
      alert('Failed to delete job.');
    }
  } catch {
    alert('Error deleting job.');
  }
};

verifyStoredPassword();