document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('jobDetailContainer');
  if (!container) return;

  const ARROW_RIGHT_SVG =
    '<svg class="inline-arrow-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>';

  const SKILL_MATCHERS = [
    ['Python', /\bpython\b/i],
    ['Java', /\bjava\b(?!script)/i],
    ['C++', /(?:^|[\s,/(])c\+\+(?:$|[\s,/.)])/i],
    ['JavaScript', /\b(?:javascript|js)\b/i],
    ['TypeScript', /\b(?:typescript|ts)\b/i],
    ['React', /\breact(?:\.?js)?\b/i],
    ['Node.js', /\bnode(?:\.?js)?\b/i],
    ['Next.js', /\bnext(?:\.?js)?\b/i],
    ['SQL', /\b(?:sql|mysql|postgresql|postgres)\b/i],
    ['MongoDB', /\bmongodb\b/i],
    ['AWS', /\baws\b/i],
    ['Docker', /\bdocker\b/i],
    ['Kubernetes', /\b(?:kubernetes|k8s)\b/i],
    ['Git', /\bgit\b/i],
    ['Go', /\bgolang\b/i],
    ['Spring Boot', /\bspring\s*boot\b/i],
    ['GenAI / ML', /\b(?:genai|llm|machine learning|deep learning|pytorch|tensorflow|nlp|\bai\b)\b/i],
    ['APIs', /\b(?:rest\s*api|graphql|apis?)\b/i],
    ['DSA', /\b(?:dsa|data structures|algorithms)\b/i],
    ['Cloud', /\b(?:gcp|azure|cloud)\b/i],
    ['Testing', /\b(?:selenium|qa|automation testing|manual testing)\b/i]
  ];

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

  const formatRelativeAge = (dateStr) => {
    const ts = new Date(dateStr).getTime();
    if (isNaN(ts)) return 'New';
    const diffMs = Math.max(0, Date.now() - ts);
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return `${Math.max(1, mins)}m`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d`;
    return `${Math.floor(days / 30)}mo`;
  };

  const formatAppliedCount = (count) => {
    const n = Math.max(0, Number(count) || 0);
    if (n >= 1000) {
      const k = Math.floor(n / 100) / 10;
      const label = Number.isInteger(k) ? `${k}k+` : `${k}k+`;
      return `${label} applied`;
    }
    return `${n} applied`;
  };

  let currentAppliedClicks = 0;

  const updateAppliedBadge = (count) => {
    currentAppliedClicks = Math.max(0, Number(count) || 0);
    const label = formatAppliedCount(currentAppliedClicks);
    let badge = document.getElementById('jdAppliedBadge');
    if (badge) {
      badge.textContent = label;
      return;
    }
    const metaLine = container.querySelector('.jd-meta-line');
    if (metaLine) {
      const sep = document.createElement('span');
      sep.innerHTML = '&middot;';
      badge = document.createElement('span');
      badge.id = 'jdAppliedBadge';
      badge.className = 'applied-count-inline';
      badge.textContent = label;
      metaLine.appendChild(sep);
      metaLine.appendChild(badge);
    }
  };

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
      if (skipNextStandaloneUrl) skipNextStandaloneUrl = false;

      const lowerTrimmed = trimmed.replace(/\/+$/, '').toLowerCase();
      if (normalizedApply && lowerTrimmed.includes(normalizedApply)) continue;

      if (
        /^(?:apply(?:\s*now|\s*here|\s*link)?|direct\s*apply(?:\s*link)?|official\s*apply(?:\s*link)?|application\s*link|registration\s*link)\s*[:\-–—]?\s*(?:https?:\/\/\S+)?$/i.test(
          cleaned
        )
      ) {
        if (!/https?:\/\//i.test(cleaned)) skipNextStandaloneUrl = true;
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

    return result.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  };

  const formatDescriptionHtml = (text) => {
    const lines = String(text || '').split(/\r?\n/);
    const out = [];
    let inList = false;

    const closeList = () => {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
    };

    const HEADING_RX =
      /^(?:job\s*description|about\s*(?:the\s*)?(?:role|company|team|internship|job)|key\s*responsibilities|responsibilities|what\s*you(?:'ll|\s*will)\s*do|requirements|qualifications|basic\s*qualifications|preferred\s*qualifications|eligibility|skills(?:\s*required)?|perks|benefits|compensation|stipend|overview|how\s*to\s*apply)\s*:?$/i;

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        closeList();
        continue;
      }

      if (HEADING_RX.test(line)) {
        closeList();
        out.push(`<h3 class="pane-desc-heading">${escapeHtml(line.replace(/:$/, ''))}</h3>`);
        continue;
      }

      if (/^[•\-*▪▸]\s+/.test(line)) {
        if (!inList) {
          out.push('<ul class="pane-desc-list">');
          inList = true;
        }
        out.push(`<li>${escapeHtml(line.replace(/^[•\-*▪▸]\s+/, ''))}</li>`);
        continue;
      }

      closeList();
      out.push(`<p class="pane-desc-p">${escapeHtml(line)}</p>`);
    }

    closeList();
    return out.join('');
  };

  const extractMeta = (job, cleanedContent) => {
    const title = String(job.title || '');
    const loc = String(job.location || '');
    const combined = `${title} ${loc} ${cleanedContent}`;

    const isIntern =
      typeof job.isIntern === 'boolean'
        ? job.isIntern
        : /\b(intern|internship|trainee|apprentice)\b/i.test(`${title} ${cleanedContent.slice(0, 260)}`);

    let workMode = String(job.workMode || '').trim();
    if (!workMode) {
      if (/\b(remote|work from home|wfh)\b/i.test(combined)) workMode = 'Remote';
      else if (/\bhybrid\b/i.test(combined)) workMode = 'Hybrid';
      else if (/\b(on[\s-]?site|in[\s-]?office|office)\b/i.test(combined)) workMode = 'On-site';
    }

    let skills = Array.isArray(job.skills) ? job.skills.filter(Boolean) : [];
    if (!skills.length) {
      for (const [label, regex] of SKILL_MATCHERS) {
        if (regex.test(combined)) {
          skills.push(label);
          if (skills.length >= 6) break;
        }
      }
    }

    return { isIntern, workMode, skills };
  };

  const bindInteractiveControls = (jobId) => {
    const shareBtn = document.getElementById('jdShareBtn');
    if (shareBtn && shareBtn.dataset.bound !== '1') {
      shareBtn.dataset.bound = '1';
      shareBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(window.location.href).catch(() => {});
        shareBtn.classList.add('copied');
        setTimeout(() => shareBtn.classList.remove('copied'), 1200);
      });
    }

    container.querySelectorAll('[data-track-apply="1"]').forEach((btn) => {
      if (btn.dataset.bound === '1') return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', () => {
        updateAppliedBadge(currentAppliedClicks + 1);
        fetch(`/api/jobs/${encodeURIComponent(jobId)}/click`, {
          method: 'POST',
          keepalive: true
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d && typeof d.applyClicks === 'number') {
              updateAppliedBadge(d.applyClicks);
            }
          })
          .catch(() => {});
      });
    });
  };

  const jobId = getJobId();

  // If SSR already rendered the exact popup-matched layout, bind immediately with zero flash/repaint
  if (window.__JOB_DETAIL__ && container.querySelector('.jd-topbar')) {
    const ssrId = String(window.__JOB_DETAIL__._id || jobId || '');
    updateAppliedBadge(window.__JOB_DETAIL__.applyClicks);
    bindInteractiveControls(ssrId);
    if (ssrId) {
      fetch(`/api/jobs/${encodeURIComponent(ssrId)}`, { keepalive: true })
        .then((r) => (r.ok ? r.json() : null))
        .then((fresh) => {
          if (fresh && typeof fresh.applyClicks === 'number') {
            updateAppliedBadge(fresh.applyClicks);
          }
        })
        .catch(() => {});
    }
    return;
  }

  if (!jobId) {
    container.innerHTML =
      '<div class="jd-content-inner"><p>Invalid job link. <a href="/" style="color:var(--blue); text-decoration:underline;">View all jobs</a></p></div>';
    return;
  }

  try {
    const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
    if (!res.ok) throw new Error('Job not found');
    const job = await res.json();

    document.title = `${job.company} Hiring ${job.title}`;
    currentAppliedClicks = Math.max(0, Number(job.applyClicks) || 0);

    const cleanedContent = cleanJobContent(job.content, job.applyLink);
    const { isIntern, workMode, skills } = extractMeta(job, cleanedContent);
    const age = formatRelativeAge(job.createdAt);
    const appliedLabel = formatAppliedCount(currentAppliedClicks);
    const postedDate = new Date(job.createdAt).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    const initial = escapeHtml((job.company || 'T').charAt(0).toUpperCase());
    const logoHtml = job.companyImage
      ? `<img src="${escapeHtml(job.companyImage)}" alt="${escapeHtml(job.company)}" onerror="this.parentElement.innerHTML='<span class=\\'jd-logo-fallback\\'>${initial}</span>'" />`
      : `<span class="jd-logo-fallback">${initial}</span>`;

    const metaParts = [job.location || 'India'];
    if (workMode && !String(job.location || '').toLowerCase().includes(workMode.toLowerCase())) {
      metaParts.push(workMode);
    }
    metaParts.push(isIntern ? 'Internship' : 'Full-time');
    metaParts.push(`Posted ${age} ago`);

    const skillsHtml = skills.length
      ? `<div class="jd-skills">${skills.map((s) => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('')}</div>`
      : '';

    container.innerHTML = `
      <div class="jd-topbar">
        <a href="/" class="jd-back-link">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
          <span>All roles</span>
        </a>
        <div class="jd-top-actions">
          <button type="button" class="jd-icon-btn" id="jdShareBtn" title="Copy job link" aria-label="Copy job link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
          </button>
        </div>
      </div>

      <div class="jd-content-inner">
        <div class="jd-head">
          <div class="jd-identity">
            <div class="jd-logo">${logoHtml}</div>
            <div>
              <div class="jd-company">${escapeHtml(job.company)}</div>
              <h1 class="jd-title">${escapeHtml(job.title)}</h1>
            </div>
          </div>

          <div class="jd-desktop-cta">
            <a href="/prep?category=company-dsa" class="jd-btn-ghost">Practice DSA</a>
            <a id="applyNowBtn" href="${escapeHtml(job.applyLink)}" target="_blank" rel="noopener noreferrer" class="jd-btn-apply" data-track-apply="1">
              <span>Apply</span>${ARROW_RIGHT_SVG}
            </a>
          </div>
        </div>

        <div class="jd-meta-line" title="Posted on ${escapeHtml(postedDate)}">
          ${metaParts.map((m) => `<span>${escapeHtml(m)}</span>`).join('<span>&middot;</span>')}
          <span>&middot;</span>
          <span class="applied-count-inline" id="jdAppliedBadge">${escapeHtml(appliedLabel)}</span>
        </div>

        ${skillsHtml}

        <div class="jd-prep-banner">
          <div>
            <strong>Preparing for ${escapeHtml(job.company)}?</strong>
            <span>Practice company-wise DSA sheets &amp; OA questions.</span>
          </div>
          <div class="jd-prep-links">
            <a href="/prep"><span>DSA Hub</span>${ARROW_RIGHT_SVG}</a>
            <a href="/oa"><span>OA</span>${ARROW_RIGHT_SVG}</a>
          </div>
        </div>

        <div class="jd-body">
          ${formatDescriptionHtml(cleanedContent)}
        </div>

        <a href="https://whatsapp.com/channel/0029VbEJ93iIN9if0LgnBk3N" target="_blank" rel="noopener noreferrer" class="jd-whatsapp-row">
          <div class="jd-whatsapp-left">
            <span class="jd-whatsapp-icon"><img src="/images/whatsapp.png" alt="WhatsApp" /></span>
            <div>
              <strong>WhatsApp Job Alerts</strong>
              <span class="jd-wa-sub">Daily verified tech internships &amp; off-campus drives</span>
            </div>
          </div>
          <span class="jd-whatsapp-cta"><span>Join Channel</span>${ARROW_RIGHT_SVG}</span>
        </a>
      </div>

      <div class="jd-mobile-sticky-bar">
        <a href="/prep?category=company-dsa" class="jd-btn-ghost">Practice DSA</a>
        <a href="${escapeHtml(job.applyLink)}" target="_blank" rel="noopener noreferrer" class="jd-btn-apply" data-track-apply="1">
          <span>Apply</span>${ARROW_RIGHT_SVG}
        </a>
      </div>
    `;

    bindInteractiveControls(jobId);
  } catch {
    container.innerHTML =
      '<div class="jd-content-inner"><p>Job not found or has been removed. <a href="/" style="color:var(--blue); text-decoration:underline;">View all jobs</a></p></div>';
  }
});
