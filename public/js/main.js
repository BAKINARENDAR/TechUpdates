(() => {
  const jobsContainer = document.getElementById('jobsContainer');
  const searchInput = document.getElementById('searchInput');
  const feedStatusCount = document.getElementById('feedStatusCount');
  const liveUpdatedBadge = document.getElementById('liveUpdatedBadge');

  const typeTrack = document.getElementById('typeFilterTrack');
  const typeSlider = document.getElementById('typePillSlider');
  const domainTrack = document.getElementById('domainFilterTrack');
  const domainSlider = document.getElementById('domainPillSlider');

  let allJobs = [];
  let activeType = 'all';
  let activeDomain = 'all';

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

    // Domain counts scoped to active role type (Internships vs Full-time vs All)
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
      return;
    }

    jobsContainer.innerHTML = filtered
      .map((job, idx) => {
        const jobUrl = `/job/${createJobSlug(job)}`;
        const age = formatRelativeAge(job.createdAt);
        const delayMs = Math.min(idx * 22, 220);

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

        const prepSearchUrl = `/prep?category=company-dsa`;

        return `
          <article class="job-card-compact" style="animation-delay:${delayMs}ms;">
            <div class="jcard-head">
              <div class="jcard-identity">
                <a href="${jobUrl}" class="jcard-logo" aria-label="${esc(job.company)}">${logoHtml}</a>
                <div>
                  <div class="jcard-company">${esc(job.company)}</div>
                  <h2 class="jcard-title"><a href="${jobUrl}">${esc(job.title)}</a></h2>
                  <div class="jcard-meta-line">${metaParts.map((m) => `<span>${esc(m)}</span>`).join('<span>&middot;</span>')}</div>
                </div>
              </div>
              <span class="jcard-age" title="Posted ${age} ago">${age}</span>
            </div>

            ${skillsHtml}
            ${bulletsHtml}

            <div class="jcard-actions">
              <div class="jcard-actions-left">
                <a href="${prepSearchUrl}" class="btn-card-ghost">Practice DSA</a>
                <a href="${jobUrl}" class="btn-card-ghost">Details</a>
              </div>
              <a href="${jobUrl}" class="btn-card-apply">Apply &rarr;</a>
            </div>
          </article>
        `;
      })
      .join('');
  };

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
  window.addEventListener('resize', syncAllSliders);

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
