(() => {
  const jobsContainer = document.getElementById('jobsContainer');
  const detailPane = document.getElementById('jobDetailPane');
  const searchInput = document.getElementById('searchInput');
  const feedStatusCount = document.getElementById('feedStatusCount');
  const liveUpdatedBadge = document.getElementById('liveUpdatedBadge');

  const typeTrack = document.getElementById('typeFilterTrack');
  const typeSlider = document.getElementById('typePillSlider');
  const domainTrack = document.getElementById('domainFilterTrack');
  const domainSlider = document.getElementById('domainPillSlider');

  let allJobs = [];
  let selectedJobId = null;
  let activeType = 'all';
  let activeDomain = 'all';
  const detailCache = new Map();

  const esc = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const createJobSlug = (job) => {
    const raw = `${job.company || ''} ${job.title || ''}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
    return raw ? `${raw}-${job._id}` : String(job._id);
  };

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
        /join\s+techupdates\s+for\s+more/i.test(cleaned) ||
        /(?:whatsapp\.com\/channel|chat\.whatsapp\.com|t\.me\/techupdates|youtube\.com\/@techupdates|linkedin\.com\/in\/bakinarendar)/i.test(
          trimmed
        )
      ) {
        continue;
      }

      result.push(rawLine);
    }

    return result.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  };

  const moveSlider = (track, slider) => {
    if (!track || !slider) return;
    const activeBtn = track.querySelector('.seg-pill.active');
    if (!activeBtn) return;
    slider.style.width = `${activeBtn.offsetWidth}px`;
    slider.style.transform = `translateX(${activeBtn.offsetLeft - 4}px)`;
  };

  const syncAllSliders = () => {
    moveSlider(typeTrack, typeSlider);
    moveSlider(domainTrack, domainSlider);
  };

  const matchesType = (job, typeKey) => {
    if (typeKey === 'intern') return Boolean(job.isIntern);
    if (typeKey === 'fulltime') return !job.isIntern;
    return true;
  };

  const matchesDomain = (job, domainKey) => {
    if (domainKey === 'all') return true;
    return (job.domainCategory || 'software') === domainKey;
  };

  const updateCounts = () => {
    const internCount = allJobs.filter((j) => j.isIntern).length;
    const fulltimeCount = allJobs.length - internCount;

    const elAll = document.getElementById('countAll');
    const elIntern = document.getElementById('countIntern');
    const elFulltime = document.getElementById('countFulltime');
    if (elAll) elAll.textContent = allJobs.length;
    if (elIntern) elIntern.textContent = internCount;
    if (elFulltime) elFulltime.textContent = fulltimeCount;

    const typeScoped = allJobs.filter((j) => matchesType(j, activeType));
    const swCount = typeScoped.filter((j) => (j.domainCategory || 'software') === 'software').length;
    const aiCount = typeScoped.filter((j) => j.domainCategory === 'ai-data').length;
    const miscCount = typeScoped.filter((j) => j.domainCategory === 'misc').length;

    const elDomAll = document.getElementById('countDomAll');
    const elSw = document.getElementById('countSoftware');
    const elAi = document.getElementById('countAiData');
    const elMisc = document.getElementById('countMisc');
    if (elDomAll) elDomAll.textContent = typeScoped.length;
    if (elSw) elSw.textContent = swCount;
    if (elAi) elAi.textContent = aiCount;
    if (elMisc) elMisc.textContent = miscCount;

    requestAnimationFrame(syncAllSliders);
  };

  const renderDetailPane = async (summaryJob) => {
    if (!detailPane || window.innerWidth <= 960) return;

    if (!summaryJob) {
      detailPane.innerHTML =
        '<div class="job-detail-placeholder"><strong>Select a role on the left</strong><span>Click any job card to view full details here.</span></div>';
      return;
    }

    const id = String(summaryJob._id);
    const jobUrl = `/job/${createJobSlug(summaryJob)}`;
    const fullShareUrl = `${window.location.origin}${jobUrl}`;

    const paintPane = (fullJob, isLoading = false) => {
      const target = fullJob || summaryJob;
      const age = formatRelativeAge(target.createdAt);
      const rawBody = target.content
        ? cleanJobContent(target.content, target.applyLink)
        : Array.isArray(target.highlights) && target.highlights.length
          ? target.highlights.join('\n\n')
          : `${target.title} at ${target.company} (${target.location || 'India'}).`;

      const logoHtml = target.companyImage
        ? `<img src="${esc(target.companyImage)}" alt="${esc(target.company)}" onerror="this.parentElement.innerHTML='<span class=\\'jcard-logo-fallback\\'>${esc((target.company || 'T').charAt(0).toUpperCase())}</span>'" />`
        : `<span class="jcard-logo-fallback">${esc((target.company || 'T').charAt(0).toUpperCase())}</span>`;

      const skills = Array.isArray(summaryJob.skills) ? summaryJob.skills : [];
      const skillsHtml = skills.length
        ? `<div class="jcard-skills" style="margin-top:12px;">${skills.map((s) => `<span class="skill-chip">${esc(s)}</span>`).join('')}</div>`
        : '';

      const metaParts = [target.location || 'India'];
      if (summaryJob.workMode && !String(target.location || '').toLowerCase().includes(summaryJob.workMode.toLowerCase())) {
        metaParts.push(summaryJob.workMode);
      }
      metaParts.push(summaryJob.isIntern ? 'Internship' : 'Full-time');
      metaParts.push(`Posted ${age} ago`);

      detailPane.innerHTML = `
        <div class="pane-head">
          <div class="jcard-identity">
            <div class="jcard-logo pane-logo">${logoHtml}</div>
            <div>
              <div class="jcard-company">${esc(target.company)}</div>
              <h2 class="pane-title">${esc(target.title)}</h2>
              <div class="jcard-meta-line">${metaParts.map((m) => `<span>${esc(m)}</span>`).join('<span>&middot;</span>')}</div>
            </div>
          </div>
          <div class="pane-head-actions">
            <button type="button" class="pane-icon-btn" id="paneCopyLinkBtn" title="Copy job link" aria-label="Copy job link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
            </button>
            <a href="${jobUrl}" class="pane-icon-btn" title="Open full page" aria-label="Open full page">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            </a>
          </div>
        </div>

        ${skillsHtml}

        <div class="pane-prep-banner">
          <div>
            <strong>Preparing for ${esc(target.company)}?</strong>
            <span>Practice company-wise DSA sheets, OA questions, and real interview experiences.</span>
          </div>
          <div class="pane-prep-links">
            <a href="/prep">DSA Hub &rarr;</a>
            <a href="/oa">OA &rarr;</a>
          </div>
        </div>

        <div class="pane-section-label">Job description</div>
        <div class="pane-body">${esc(rawBody)}${isLoading ? '\n\nLoading full description...' : ''}</div>

        <div class="pane-footer">
          <div class="jcard-actions-left">
            <a href="/experiences" class="btn-card-ghost">Experiences</a>
            <a href="${jobUrl}" class="btn-card-ghost">Full Page</a>
          </div>
          <a href="${esc(target.applyLink || jobUrl)}" target="_blank" rel="noopener noreferrer" class="btn-card-apply" data-track-click="${esc(id)}">Apply &rarr;</a>
        </div>
      `;

      const copyBtn = document.getElementById('paneCopyLinkBtn');
      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          navigator.clipboard.writeText(fullShareUrl).catch(() => {});
          copyBtn.classList.add('copied');
          setTimeout(() => copyBtn.classList.remove('copied'), 1200);
        });
      }

      const applyLinkEl = detailPane.querySelector('[data-track-click]');
      if (applyLinkEl) {
        applyLinkEl.addEventListener('click', () => {
          fetch(`/api/jobs/${encodeURIComponent(id)}/click`, {
            method: 'POST',
            keepalive: true
          }).catch(() => {});
        });
      }
    };

    if (detailCache.has(id)) {
      paintPane(detailCache.get(id), false);
      return;
    }

    paintPane(summaryJob, true);

    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(id)}`);
      if (res.ok) {
        const full = await res.json();
        detailCache.set(id, full);
        if (String(selectedJobId) === id) paintPane(full, false);
      }
    } catch {}
  };

  const selectCard = (jobId, { navigateOnMobile = true } = {}) => {
    const job = allJobs.find((j) => String(j._id) === String(jobId));
    if (!job) return;
    selectedJobId = String(job._id);

    jobsContainer.querySelectorAll('.job-card-compact').forEach((card) => {
      card.classList.toggle('is-selected', card.getAttribute('data-job-id') === selectedJobId);
    });

    if (window.innerWidth <= 960 && navigateOnMobile) {
      window.location.href = `/job/${createJobSlug(job)}`;
      return;
    }

    renderDetailPane(job);
  };

  const renderJobs = () => {
    const q = (searchInput?.value || '').trim().toLowerCase();

    const filtered = allJobs.filter((job) => {
      if (!matchesType(job, activeType)) return false;
      if (!matchesDomain(job, activeDomain)) return false;
      if (!q) return true;
      const skillsStr = Array.isArray(job.skills) ? job.skills.join(' ') : '';
      const hlStr = Array.isArray(job.highlights) ? job.highlights.join(' ') : '';
      const hay = `${job.company || ''} ${job.title || ''} ${job.location || ''} ${job.workMode || ''} ${skillsStr} ${hlStr}`.toLowerCase();
      return hay.includes(q);
    });

    if (feedStatusCount) {
      feedStatusCount.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? 'role' : 'roles'}`;
    }

    if (!filtered.length) {
      jobsContainer.innerHTML =
        '<div class="empty-feed-box"><p>No openings match your current filter. Try switching categories or clearing search.</p></div>';
      renderDetailPane(null);
      return;
    }

    if (!selectedJobId || !filtered.some((j) => String(j._id) === String(selectedJobId))) {
      selectedJobId = String(filtered[0]._id);
    }

    jobsContainer.innerHTML = filtered
      .map((job, idx) => {
        const idStr = String(job._id);
        const jobUrl = `/job/${createJobSlug(job)}`;
        const age = formatRelativeAge(job.createdAt);
        const delayMs = Math.min(idx * 20, 200);
        const isSelected = idStr === selectedJobId;

        const logoHtml = job.companyImage
          ? `<img src="${esc(job.companyImage)}" alt="${esc(job.company)}" loading="lazy" onerror="this.parentElement.innerHTML='<span class=\\'jcard-logo-fallback\\'>${esc((job.company || 'T').charAt(0).toUpperCase())}</span>'" />`
          : `<span class="jcard-logo-fallback">${esc((job.company || 'T').charAt(0).toUpperCase())}</span>`;

        const metaParts = [job.location || 'India'];
        if (job.workMode && !String(job.location || '').toLowerCase().includes(job.workMode.toLowerCase())) {
          metaParts.push(job.workMode);
        }
        metaParts.push(job.isIntern ? 'Internship' : 'Full-time');

        const skillsHtml =
          Array.isArray(job.skills) && job.skills.length
            ? `<div class="jcard-skills">${job.skills
                .map((s) => `<span class="skill-chip">${esc(s)}</span>`)
                .join('')}</div>`
            : '';

        const bulletsHtml =
          Array.isArray(job.highlights) && job.highlights.length
            ? `<ul class="jcard-bullets">${job.highlights
                .map((b) => `<li>${esc(b)}</li>`)
                .join('')}</ul>`
            : '';

        return `
          <article class="job-card-compact ${isSelected ? 'is-selected' : ''}" data-job-id="${esc(idStr)}" style="animation-delay:${delayMs}ms;">
            <div class="jcard-head">
              <div class="jcard-identity">
                <div class="jcard-logo" aria-label="${esc(job.company)}">${logoHtml}</div>
                <div>
                  <div class="jcard-company">${esc(job.company)}</div>
                  <h2 class="jcard-title">${esc(job.title)}</h2>
                  <div class="jcard-meta-line">${metaParts.map((m) => `<span>${esc(m)}</span>`).join('<span>&middot;</span>')}</div>
                </div>
              </div>
              <span class="jcard-age" title="Posted ${age} ago">${age}</span>
            </div>

            ${skillsHtml}
            ${bulletsHtml}

            <div class="jcard-actions">
              <div class="jcard-actions-left">
                <a href="/prep?category=company-dsa" class="btn-card-ghost" data-stop-bubble="1">Practice DSA</a>
                <a href="${jobUrl}" class="btn-card-ghost" data-stop-bubble="1">Details</a>
              </div>
              <a href="${esc(job.applyLink || jobUrl)}" target="_blank" rel="noopener noreferrer" class="btn-card-apply" data-stop-bubble="1" data-track-click="${esc(idStr)}">Apply &rarr;</a>
            </div>
          </article>
        `;
      })
      .join('');

    const activeJob = filtered.find((j) => String(j._id) === selectedJobId) || filtered[0];
    renderDetailPane(activeJob);
  };

  jobsContainer.addEventListener('click', (e) => {
    const clickTracked = e.target.closest('[data-track-click]');
    if (clickTracked) {
      const id = clickTracked.getAttribute('data-track-click');
      fetch(`/api/jobs/${encodeURIComponent(id)}/click`, {
        method: 'POST',
        keepalive: true
      }).catch(() => {});
    }

    if (e.target.closest('[data-stop-bubble="1"]')) return;

    const card = e.target.closest('.job-card-compact[data-job-id]');
    if (!card) return;
    selectCard(card.getAttribute('data-job-id'), { navigateOnMobile: true });
  });

  if (typeTrack) {
    typeTrack.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-pill');
      if (!btn) return;
      typeTrack.querySelectorAll('.seg-pill').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeType = btn.getAttribute('data-type') || 'all';
      updateCounts();
      renderJobs();
    });
  }

  if (domainTrack) {
    domainTrack.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-pill');
      if (!btn) return;
      domainTrack.querySelectorAll('.seg-pill').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeDomain = btn.getAttribute('data-domain') || 'all';
      moveSlider(domainTrack, domainSlider);
      renderJobs();
    });
  }

  searchInput?.addEventListener('input', renderJobs);
  window.addEventListener('resize', () => {
    syncAllSliders();
    const current = allJobs.find((j) => String(j._id) === String(selectedJobId));
    if (current) renderDetailPane(current);
  });

  const loadJobs = async () => {
    try {
      const res = await fetch('/api/jobs');
      const data = await res.json();
      allJobs = Array.isArray(data) ? data : [];

      if (liveUpdatedBadge && allJobs.length && allJobs[0].createdAt) {
        liveUpdatedBadge.textContent = `Updated ${formatRelativeAge(allJobs[0].createdAt)} ago`;
      }

      updateCounts();
      renderJobs();
    } catch {
      jobsContainer.innerHTML =
        '<div class="empty-feed-box"><p>Failed to load jobs. Please refresh the page.</p></div>';
    }
  };

  loadJobs();
})();
