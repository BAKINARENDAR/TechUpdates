const loginSection = document.getElementById('loginSection');
const dashboardSection = document.getElementById('dashboardSection');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const logoutBtn = document.getElementById('logoutBtn');

const statTotalJobs = document.getElementById('statTotalJobs');
const statTotalViews = document.getElementById('statTotalViews');
const statTotalClicks = document.getElementById('statTotalClicks');

const jobForm = document.getElementById('jobForm');
const contentInput = document.getElementById('content');
const applyLinkInput = document.getElementById('applyLink');
const companyInput = document.getElementById('company');
const titleInput = document.getElementById('title');
const locationInput = document.getElementById('location');
const imageInput = document.getElementById('image');
const submitBtn = document.getElementById('submitBtn');
const postStatus = document.getElementById('postStatus');
const shareLinkBox = document.getElementById('shareLinkBox');
const directJobLink = document.getElementById('directJobLink');
const copyDirectLinkBtn = document.getElementById('copyDirectLinkBtn');
const adminJobsList = document.getElementById('adminJobsList');

let adminPassword = sessionStorage.getItem('techupdates_admin_pw') || '';

const showDashboard = () => {
  loginSection.style.display = 'none';
  dashboardSection.style.display = 'block';
  logoutBtn.style.display = 'inline-block';
  loadAdminJobs();
};

const showLogin = () => {
  sessionStorage.removeItem('techupdates_admin_pw');
  adminPassword = '';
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

contentInput.addEventListener('input', () => {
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
  submitBtn.disabled = true;
  submitBtn.textContent = 'Publishing...';
  postStatus.textContent = '';
  shareLinkBox.style.display = 'none';

  const formData = new FormData();
  formData.append('title', titleInput.value.trim());
  formData.append('company', companyInput.value.trim());
  formData.append('location', locationInput.value.trim() || 'India / Remote');
  formData.append('content', contentInput.value.trim());
  formData.append('applyLink', applyLinkInput.value.trim());

  if (imageInput.files[0]) {
    formData.append('image', imageInput.files[0]);
  }

  try {
    const res = await fetch('/api/jobs', {
      method: 'POST',
      headers: { 'x-admin-password': adminPassword },
      body: formData
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Failed to publish job');
    }

    const directUrl = `${window.location.origin}/job?id=${data._id}`;
    directJobLink.value = directUrl;
    shareLinkBox.style.display = 'block';

    postStatus.style.color = '#16a34a';
    postStatus.textContent = 'Job published successfully!';
    jobForm.reset();
    loadAdminJobs();
  } catch (err) {
    postStatus.style.color = '#dc2626';
    postStatus.textContent = err.message;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Publish Job';
  }
});

const loadAdminJobs = async () => {
  try {
    const res = await fetch('/api/jobs');
    const jobs = await res.json();

    const totalViews = jobs.reduce((sum, j) => sum + (j.views || 0), 0);
    const totalClicks = jobs.reduce((sum, j) => sum + (j.applyClicks || 0), 0);

    statTotalJobs.textContent = jobs.length;
    statTotalViews.textContent = totalViews;
    statTotalClicks.textContent = totalClicks;

    if (!jobs.length) {
      adminJobsList.innerHTML = '<p style="color:#52525b;">No jobs posted yet.</p>';
      return;
    }

    adminJobsList.innerHTML = jobs
      .map((job) => {
        const shareUrl = `${window.location.origin}/job?id=${job._id}`;
        return `
          <div class="admin-job-item">
            <div>
              <strong>${job.company}</strong> &mdash; ${job.title}
              <div style="font-size: 0.82rem; color: #71717a; margin-top: 2px;">
                ${job.location} &bull; <strong>${job.views || 0}</strong> Views &bull; <strong>${job.applyClicks || 0}</strong> Apply Clicks
              </div>
            </div>
            <div style="display:flex; gap:8px;">
              <button class="btn-whatsapp" style="border:none; cursor:pointer; padding:6px 10px; font-size:0.82rem;" onclick="copyJobLink('${shareUrl}', this)">Copy Direct Link</button>
              <button class="btn-danger" onclick="deleteJob('${job._id}')">Delete</button>
            </div>
          </div>
        `;
      })
      .join('');
  } catch {
    adminJobsList.innerHTML = '<p>Failed to load jobs.</p>';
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
  if (!confirm('Delete this job post?')) return;
  try {
    const res = await fetch(`/api/jobs/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-password': adminPassword }
    });
    if (res.ok) {
      loadAdminJobs();
    } else {
      alert('Failed to delete job.');
    }
  } catch {
    alert('Error deleting job.');
  }
};

verifyStoredPassword();