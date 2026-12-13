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

let adminPassword = sessionStorage.getItem('techupdates_admin_pw') || '';
let editingJobId = null;
let cachedJobs = [];
let trafficChart = null;
let userManuallyEditedJobLogo = false;

const KNOWN_COMPANY_DOMAINS = {
  juspay: 'juspay.in',
  groww: 'groww.in',
  cred: 'cred.club',
  zerodha: 'zerodha.com',
  zoho: 'zoho.com',
  tcs: 'tcs.com',
  'tata consultancy services': 'tcs.com',
  hcl: 'hcltech.com',
  hcltech: 'hcltech.com',
  jpmorgan: 'jpmorganchase.com',
  'jp morgan': 'jpmorganchase.com',
  'j.p. morgan': 'jpmorganchase.com',
  'jpmorgan chase': 'jpmorganchase.com',
  'j.p. morgan chase': 'jpmorganchase.com',
  'bank of america': 'bankofamerica.com',
  'goldman sachs': 'goldmansachs.com',
  'morgan stanley': 'morganstanley.com',
  'de shaw': 'deshaw.com',
  'd.e. shaw': 'deshaw.com',
  'american express': 'americanexpress.com',
  amex: 'americanexpress.com',
  ey: 'ey.com',
  pwc: 'pwc.com',
  kpmg: 'kpmg.com',
  ibm: 'ibm.com',
  ltimindtree: 'ltimindtree.com',
  'tech mahindra': 'techmahindra.com',
  nxtwave: 'ccbp.in',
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

const THIRD_PARTY_ATS_REGEX =
  /(myworkdayjobs\.com|greenhouse\.io|lever\.co|ashbyhq\.com|icims\.com|smartrecruiters\.com|workable\.com|bamboohr\.com|taleo\.net|successfactors\.com|zohorecruit\.|keka\.com|darwinbox\.|rippling\.com|jobvite\.com|eightfold\.ai|oraclecloud\.com|recruitee\.com|breezy\.hr|applytojob\.com|naukri\.com|linkedin\.com|indeed\.com|unstop\.com|internshala\.com|wellfound\.com|instahyre\.com|hirist\.|superset\.|forms\.gle|docs\.google\.com|typeform\.com|airtable\.com|bit\.ly|tinyurl\.com|linktr\.ee)/i;

const buildFaviconUrl = (domain) =>
  `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;

const resolveAutoJobFavicon = (company = '', applyLink = '') => {
  const norm = String(company || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (norm && KNOWN_COMPANY_DOMAINS[norm]) {
    return buildFaviconUrl(KNOWN_COMPANY_DOMAINS[norm]);
  }
  if (applyLink) {
    try {
      const host = new URL(applyLink).hostname.toLowerCase();
      if (host && !THIRD_PARTY_ATS_REGEX.test(host)) {
        const cleanedHost = host.replace(
          /^(www|careers|career|jobs|job|apply|talent|recruiting|hire|hiring|work|join|india|in|us|global)\./i,
          ''
        );
        if (cleanedHost.includes('.')) return buildFaviconUrl(cleanedHost);
      }
    } catch {
      // Fall back to company name
    }
  }
  const slug = norm.replace(/[^a-z0-9]/g, '');
  return slug ? buildFaviconUrl(`${slug}.com`) : '';
};

const renderJobLogoPreview = (src) => {
  if (!jobLogoPreview) return;
  const val = String(src || '').trim();
  if (!val) {
    jobLogoPreview.innerHTML = '<span style="font-size:0.75rem; color:#94a3b8;">Logo</span>';
    return;
  }
  const finalSrc = /^(https?:\/\/|\/)/i.test(val)
    ? val
    : val.includes('.')
      ? buildFaviconUrl(val.replace(/^www\./i, '').split('/')[0])
      : '';
  if (!finalSrc) {
    jobLogoPreview.innerHTML = '<span style="font-size:0.75rem; color:#94a3b8;">Logo</span>';
    return;
  }
  jobLogoPreview.innerHTML = `<img src="${finalSrc.replace(/"/g, '&quot;')}" alt="Logo preview" onerror="this.parentElement.innerHTML='<span style=\\'font-size:0.7rem;color:#dc2626\\'>Invalid</span>'" />`;
};

const syncAutoJobLogo = (force = false) => {
  if (!jobLogoUrlInput) return;
  if (!force && userManuallyEditedJobLogo) return;
  const autoUrl = resolveAutoJobFavicon(companyInput.value, applyLinkInput.value);
  jobLogoUrlInput.value = autoUrl;
  renderJobLogoPreview(autoUrl);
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
    syncAutoJobLogo(true);
  });
}

companyInput.addEventListener('input', () => syncAutoJobLogo(false));
applyLinkInput.addEventListener('input', () => syncAutoJobLogo(false));

const createJobSlug = (job) => {
  const raw = `${job.company || ''} ${job.title || ''}`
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
      const shareUrl = `${window.location.origin}/job/${createJobSlug(job)}`;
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
  userManuallyEditedJobLogo = false;
  jobForm.reset();
  renderJobLogoPreview('');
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

// Smart Paste-to-Autofill (Company, Title, Location, Apply Link + Auto Favicon)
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
  syncAutoJobLogo(true);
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
