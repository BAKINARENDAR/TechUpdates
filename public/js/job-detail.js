document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('jobDetailContainer');

  const getJobId = () => {
    const pathMatch = window.location.pathname.match(/\/job\/.*?([a-f0-9]{24})\/?$/i);
    if (pathMatch) return pathMatch[1];
    const params = new URLSearchParams(window.location.search);
    return params.get('id');
  };

  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const cleanJobContent = (rawContent, applyLink = '') => {
    const normalizedApply = String(applyLink || '').trim().replace(/\/+$/, '').toLowerCase();
    const lines = String(rawContent || '').split(/\r?\n/);
    const result = [];
    let skipNextStandaloneUrl = false;

    const stripDecor = (line) =>
      line
        .replace(/^[\s\p{Emoji}\p{Extended_Pictographic}\uFE0F\u200D•▪▫▸►▻➤➢➔➜\-*#_=|>]+/gu, '')
        .replace(/\*/g, '')
        .trim();

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      const cleaned = stripDecor(trimmed);

      if (!trimmed) {
        result.push('');
        continue;
      }

      if (skipNextStandaloneUrl && /^https?:\/\/\S+$/i.test(trimmed)) {
        skipNextStandaloneUrl = false;
        continue;
      }
      if (skipNextStandaloneUrl) {
        skipNextStandaloneUrl = false;
      }

      const lowerTrimmed = trimmed.replace(/\/+$/, '').toLowerCase();
      if (normalizedApply && lowerTrimmed.includes(normalizedApply)) {
        continue;
      }

      if (
        /^(?:apply(?:\s*now|\s*here|\s*link)?|direct\s*apply(?:\s*link)?|official\s*apply(?:\s*link)?|application\s*link|registration\s*link)\s*[:\-–—]?\s*(?:https?:\/\/\S+)?$/i.test(
          cleaned
        )
      ) {
        if (!/https?:\/\//i.test(cleaned)) {
          skipNextStandaloneUrl = true;
        }
        continue;
      }

      if (
        /^(?:join|follow|subscribe)\s+(?:techupdates|our\s+(?:whatsapp|telegram|youtube|linkedin|community))/i.test(
          cleaned
        ) ||
        /join\s+techupdates\s+for\s+more/i.test(cleaned)
      ) {
        continue;
      }

      if (
        /(?:whatsapp\.com\/channel|chat\.whatsapp\.com|t\.me\/techupdates|youtube\.com\/@techupdates|linkedin\.com\/in\/bakinarendar)/i.test(
          trimmed
        ) ||
        /^(?:whatsapp|telegram|youtube|linkedin)(?:\s*channel)?\s*[:\-–—]\s*https?:\/\//i.test(cleaned)
      ) {
        continue;
      }

      result.push(rawLine);
    }

    return result
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  };

  const jobId = getJobId();

  if (!jobId) {
    container.innerHTML =
      '<p>Invalid job link. <a href="/jobs.html" style="color:#1d5ba7; text-decoration:underline;">View all jobs</a></p>';
    return;
  }

  try {
    const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
    if (!res.ok) throw new Error('Job not found');
    const job = await res.json();

    document.title = `${job.company} Hiring ${job.title} | TechUpdates`;

    const logoBlock = job.companyImage
      ? `<div class="detail-logo-wrap"><img src="${escapeHtml(job.companyImage)}" alt="${escapeHtml(job.company)}" /></div>`
      : '';

    const postedDate = new Date(job.createdAt).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    const cleanedContent = cleanJobContent(job.content, job.applyLink);

    container.innerHTML = `
      ${logoBlock}
      <div class="detail-header">
        <h1 style="font-size: 1.65rem; margin-bottom: 6px;">${escapeHtml(job.title)}</h1>
        <p style="color: #1d5ba7; font-weight: 700;">${escapeHtml(job.company)} &bull; ${escapeHtml(job.location || 'India / Remote')}</p>
        <p style="font-size: 0.85rem; color: #6b7280; margin-top: 4px;">Posted on ${escapeHtml(postedDate)}</p>
      </div>

      <div class="detail-content">${escapeHtml(cleanedContent)}</div>

      <div class="apply-box">
        <p style="font-weight: 600;">Ready to apply for this role at ${escapeHtml(job.company)}?</p>
        <a id="applyNowBtn" href="${escapeHtml(job.applyLink)}" target="_blank" rel="noopener noreferrer" class="btn-apply">
          Apply Now &rarr;
        </a>
      </div>

      <div class="community-box">
        <div class="community-header">
          <h3>Join TechUpdates for Daily Hiring Alerts</h3>
          <p>Get instant off-campus drives, internship links, and placement updates directly on your favorite platform.</p>
        </div>
                <div class="community-actions">
          <a href="https://whatsapp.com/channel/0029VbEJ93iIN9if0LgnBk3N" target="_blank" rel="noopener noreferrer" class="community-logo-link" title="WhatsApp Channel">
            <img src="/images/whatsapp.png" alt="WhatsApp Channel" />
          </a>
          <a href="https://t.me/TechUpdates949" target="_blank" rel="noopener noreferrer" class="community-logo-link" title="Telegram Channel">
            <img src="/images/telegram.png" alt="Telegram Channel" />
          </a>
          <a href="https://www.youtube.com/@techupdates-x2t" target="_blank" rel="noopener noreferrer" class="community-logo-link" title="YouTube Channel">
            <img src="/images/youtube.png" alt="YouTube Channel" />
          </a>
          <a href="https://www.linkedin.com/in/bakinarendar/" target="_blank" rel="noopener noreferrer" class="community-logo-link" title="LinkedIn">
            <img src="/images/linkedin.png" alt="LinkedIn" />
          </a>
        </div>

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
    container.innerHTML =
      '<p>Job not found or has been removed. <a href="/jobs.html" style="color:#1d5ba7; text-decoration:underline;">View all jobs</a></p>';
  }
});
