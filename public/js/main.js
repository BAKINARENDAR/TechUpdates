const jobsContainer = document.getElementById('jobsContainer');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');

const createJobSlug = (job) => {
  const raw = `${job.company || ''} ${job.title || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return raw ? `${raw}-${job._id}` : String(job._id);
};

const formatDate = (dateStr) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const loadJobs = async (query = '') => {
  try {
    jobsContainer.innerHTML = '<p>Loading jobs...</p>';
    const url = query ? `/api/jobs?search=${encodeURIComponent(query)}` : '/api/jobs';
    const res = await fetch(url);
    const jobs = await res.json();

    if (!jobs.length) {
      jobsContainer.innerHTML = '<p>No jobs found. Check back soon!</p>';
      return;
    }

    jobsContainer.innerHTML = jobs
      .map((job) => {
        const logoHtml = job.companyImage
          ? `<img src="${job.companyImage}" alt="${job.company}" loading="lazy" style="width:100%; height:100%; object-fit:contain; padding:4px;" />`
          : `<div class="card-logo-placeholder">${job.company.charAt(0).toUpperCase()}</div>`;

        const snippetHtml = job.content
          ? `<p class="job-snippet">${job.content}</p>`
          : '';

        const jobUrl = `/job/${createJobSlug(job)}`;

        return `
          <article class="job-card">
            <div>
              <div class="card-top">
                <div class="card-logo-thumb">${logoHtml}</div>
                <div>
                  <h2 class="job-title">${job.title}</h2>
                  <p class="job-company">${job.company}</p>
                </div>
              </div>
              <div class="job-meta">
                <span class="badge">${job.location}</span>
                <span class="badge">${formatDate(job.createdAt)}</span>
              </div>
              ${snippetHtml}
            </div>
            <a href="${jobUrl}" class="btn-primary">View Details &amp; Apply &rarr;</a>
          </article>
        `;
      })
      .join('');
  } catch (err) {
    jobsContainer.innerHTML = '<p>Failed to load jobs. Please refresh.</p>';
  }
};

searchBtn.addEventListener('click', () => loadJobs(searchInput.value.trim()));
searchInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') loadJobs(searchInput.value.trim());
});

loadJobs();
