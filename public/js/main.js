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

  // Hide non-working Sign in button while signup/auth is not set up
  document.querySelectorAll('.nav-signin-pill').forEach((el) => {
    el.style.display = 'none';
  });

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

    const renderContent = (fullJob) => {
      const target = fullJob || summaryJob;
      const bodyText =
        target.content ||
        (Array.isArray(target.highlights) && target.highlights.length
          ? target.highlights.join('\n\n')
          : `${target.title} at ${target.company} (${target.location || 'India'}).`);

      detailPane.innerHTML = `
        <div class="pane-head">
          <div>
            <div class="jcard-company">${esc(target.company)} &middot; ${esc(target.location || 'India')}</div>
            <h2 class="pane-title">${esc(target.title)}</h2>
          </div>
          <span class="jcard-age">${formatRelativeAge(target.createdAt)}</span>
        </div>
        <div class="pane-body">${esc(bodyText)}</div>
        <div class="pane-footer">
          <div class="jcard-actions-left">
            <a href="/prep?category=company-dsa" class="btn-card-ghost">Practice DSA</a>
            <a href="${jobUrl}" class="btn-card-ghost">Open Full Page</a>
          </div>
          <a href="${esc(target.applyLink || jobUrl)}" target="_blank" rel="noopener noreferrer" class="btn-card-apply" data-track-click="${esc(id)}">Apply &rarr;</a>
        </div>
      `;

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
      renderContent(detailCache.get(id));
      return;
    }

    renderContent(summaryJob);

    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(id)}`);
      if (res.ok) {
        const full = await res.json();
        detailCache.set(id, full);
        if (String(selectedJobId) === id) renderContent(full);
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
        const delayMs = Math.min(idx * 22, 220);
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

    if (e.target.closest('[data-stop-bubble="1"]')) {
      return;
    }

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
