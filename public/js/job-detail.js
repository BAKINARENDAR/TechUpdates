document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('jobDetailContainer');
  const params = new URLSearchParams(window.location.search);
  const jobId = params.get('id');

  if (!jobId) {
    container.innerHTML = '<p>Invalid job link. <a href="/jobs.html" style="color:#1d5ba7; text-decoration:underline;">View all jobs</a></p>';
    return;
  }

  try {
    const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
    if (!res.ok) throw new Error('Job not found');
    const job = await res.json();

    document.title = `${job.company} - ${job.title} | TechUpdates`;

    const logoBlock = job.companyImage
      ? `<div class="detail-logo-wrap"><img src="${job.companyImage}" alt="${job.company}" /></div>`
      : '';

    const postedDate = new Date(job.createdAt).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    container.innerHTML = `
      ${logoBlock}
      <div class="detail-header">
        <h1 style="font-size: 1.65rem; margin-bottom: 6px;">${job.title}</h1>
        <p style="color: #1d5ba7; font-weight: 700;">${job.company} &bull; ${job.location}</p>
        <p style="font-size: 0.85rem; color: #6b7280; margin-top: 4px;">Posted on ${postedDate}</p>
      </div>

      <div class="detail-content">${job.content}</div>

      <div class="apply-box">
        <p style="font-weight: 600;">Ready to apply for this role at ${job.company}?</p>
        <a id="applyNowBtn" href="${job.applyLink}" target="_blank" rel="noopener noreferrer" class="btn-apply">
          Apply Now &rarr;
        </a>
      </div>
    `;

    const applyBtn = document.getElementById('applyNowBtn');
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        fetch(`/api/jobs/${encodeURIComponent(jobId)}/click`, {
          method: 'POST',
          keepalive: true
        }).catch(() => {});
      });
    }
  } catch (err) {
    container.innerHTML = '<p>Job not found or has been removed. <a href="/jobs.html" style="color:#1d5ba7; text-decoration:underline;">View all jobs</a></p>';
  }
});