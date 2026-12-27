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
  let mobileSheetOpen = false;
  const detailCache = new Map();

  const ARROW_RIGHT_SVG = `<svg class="inline-arrow-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;

  const isMobileView = () => window.innerWidth <= 960;

  const trackHomepageView = () => {
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/jobs/track-view');
      } else {
        fetch('/api/jobs/track-view', { method: 'POST', keepalive: true }).catch(() => {});
      }
    } catch {}
  };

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

  const formatAppliedCount = (count) => {
    const n = Math.max(0, Number(count) || 0);
    if (n >= 1000) {
      const k = Math.floor(n / 100) / 10;
      const label = Number.isInteger(k) ? `${k}k+` : `${k}k+`;
      return `${label} applied`;
    }
    return `${n} applied`;
  };

  const syncAppliedBadges = (id, count) => {
    const cleanCount = Math.max(0, Number(count) || 0);
    const job = allJobs.find((j) => String(j._id) === String(id));
    if (job) job.applyClicks = cleanCount;
    if (detailCache.has(String(id))) {
      detailCache.get(String(id)).applyClicks = cleanCount;
    }
    const label = formatAppliedCount(cleanCount);
    document.querySelectorAll(`[data-applied-badge="${id}"]`).forEach((el) => {
      el.textContent = label;
    });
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
      /^(?:job\s*description|about\s*(?:the\s*)?(?:role|company|team|internship|job)|key\s*responsibilities|responsibilities|what\s*you(?:'ll|\s*will)\s*do|requirements|qualifications|eligibility|skills(?:\s*required)?|perks|benefits|compensation|stipend|overview)\s*:?$/i;

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        closeList();
        continue;
      }

      if (HEADING_RX.test(line)) {
        closeList();
        out.push(`<h3 class="pane-desc-heading">${esc(line.replace(/:$/, ''))}</h3>`);
        continue;
      }

      if (/^[•\-*▪▸]\s+/.test(line)) {
        if (!inList) {
          out.push('<ul class="pane-desc-list">');
          inList = true;
        }
        out.push(`<li>${esc(line.replace(/^[•\-*▪▸]\s+/, ''))}</li>`);
        continue;
      }

      closeList();
      out.push(`<p class="pane-desc-p">${esc(line)}</p>`);
    }

    closeList();
    return out.join('');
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

  const setMobileSheetState = (open) => {
    mobileSheetOpen = Boolean(open && isMobileView());
    if (detailPane) {
      detailPane.classList.toggle('mobile-sheet-open', mobileSheetOpen);
    }
    document.body.classList.toggle('job-sheet-open', mobileSheetOpen);
  };

  const closeMobileSheet = (updateUrl = true) => {
    setMobileSheetState(false);
    if (updateUrl && window.location.hash.startsWith('#job-')) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const renderDetailPane = async (summaryJob, { skipViewTrack = false } = {}) => {
    if (!detailPane) return;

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
      const appliedLabel = formatAppliedCount(target.applyClicks);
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
        ? `<div class="pane-skills">${skills.map((s) => `<span class="skill-chip">${esc(s)}</span>`).join('')}</div>`
        : '';

      const locText = [
        target.location || 'India',
        summaryJob.workMode && !String(target.location || '').toLowerCase().includes(summaryJob.workMode.toLowerCase())
          ? summaryJob.workMode
          : ''
      ]
        .filter(Boolean)
        .join(' · ');

      detailPane.innerHTML = `
        <div class="pane-mobile-topbar">
          <button type="button" class="pane-back-btn" id="paneCloseSheetBtn" aria-label="Back to all roles">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            <span>All roles</span>
          </button>
          <div class="pane-head-actions">
            <button type="button" class="pane-icon-btn" data-copy-share="1" title="Copy job link" aria-label="Copy job link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
            </button>
            <a href="${jobUrl}" class="pane-icon-btn" title="Open full page" aria-label="Open full page">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            </a>
          </div>
        </div>

        <div class="pane-scroll-body">
          <div class="pane-head">
            <div class="jcard-identity">
              <div class="jcard-logo pane-logo">${logoHtml}</div>
              <div>
                <div class="jcard-company">${esc(target.company)}</div>
                <h2 class="pane-title">${esc(target.title)}</h2>
              </div>
            </div>
            <div class="pane-head-actions pane-desktop-actions">
              <button type="button" class="pane-icon-btn" data-copy-share="1" title="Copy job link" aria-label="Copy job link">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
              </button>
              <a href="${jobUrl}" class="pane-icon-btn" title="Open full page" aria-label="Open full page">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              </a>
            </div>
          </div>

          <div class="pane-meta-grid">
            <span>${esc(locText)}</span>
            <span>&middot;</span>
            <span>${summaryJob.isIntern ? 'Internship' : 'Full-time'}</span>
            <span>&middot;</span>
            <span>Posted ${esc(age)} ago</span>
            <span>&middot;</span>
            <span class="applied-count-inline" data-applied-badge="${esc(id)}">${esc(appliedLabel)}</span>
          </div>

          ${skillsHtml}

          <div class="pane-prep-banner">
            <div>
              <strong>Preparing for ${esc(target.company)}?</strong>
              <span>Practice company-wise DSA sheets &amp; OA questions.</span>
            </div>
            <div class="pane-prep-links">
              <a href="/prep" class="inline-arrow-link"><span>DSA Hub</span>${ARROW_RIGHT_SVG}</a>
              <a href="/oa" class="inline-arrow-link"><span>OA</span>${ARROW_RIGHT_SVG}</a>
            </div>
          </div>

          <div class="pane-body">
            ${formatDescriptionHtml(rawBody)}
            ${isLoading ? '<p class="pane-desc-p" style="color:var(--muted);">Loading full description...</p>' : ''}
          </div>
        </div>

        <div class="pane-footer">
          <a href="/prep?category=company-dsa" class="btn-card-ghost pane-footer-secondary">Practice DSA</a>
          <a href="${esc(target.applyLink || jobUrl)}" target="_blank" rel="noopener noreferrer" class="btn-card-apply pane-footer-apply" data-track-click="${esc(id)}"><span>Apply</span>${ARROW_RIGHT_SVG}</a>
        </div>
      `;

      const closeBtn = document.getElementById('paneCloseSheetBtn');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => closeMobileSheet(true));
      }

      detailPane.querySelectorAll('[data-copy-share="1"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          navigator.clipboard.writeText(fullShareUrl).catch(() => {});
          btn.classList.add('copied');
          setTimeout(() => btn.classList.remove('copied'), 1200);
        });
      });

      const applyLinkEl = detailPane.querySelector('[data-track-click]');
      if (applyLinkEl) {
        applyLinkEl.addEventListener('click', () => {
          const currentClicks = Math.max(0, Number(summaryJob.applyClicks) || 0);
          syncAppliedBadges(id, currentClicks + 1);
          fetch(`/api/jobs/${encodeURIComponent(id)}/click`, {
            method: 'POST',
            keepalive: true
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d && typeof d.applyClicks === 'number') {
                syncAppliedBadges(id, d.applyClicks);
              }
            })
            .catch(() => {});
        });
      }
    };

    if (detailCache.has(id)) {
      paintPane(detailCache.get(id), false);
      return;
    }

    paintPane(summaryJob, true);

    try {
      const query = skipViewTrack ? '?noTrack=1' : '';
      const res = await fetch(`/api/jobs/${encodeURIComponent(id)}${query}`);
      if (res.ok) {
        const full = await res.json();
        detailCache.set(id, full);
        syncAppliedBadges(id, full.applyClicks);
        if (String(selectedJobId) === id) paintPane(full, false);
      }
    } catch {}
  };

  const selectCard = (jobId, { openSheetOnMobile = true, pushHash = true } = {}) => {
    const job = allJobs.find((j) => String(j._id) === String(jobId));
    if (!job) return;
    selectedJobId = String(job._id);

    jobsContainer.querySelectorAll('.job-card-compact').forEach((card) => {
      card.classList.toggle('is-selected', card.getAttribute('data-job-id') === selectedJobId);
    });

    if (pushHash) {
      const nextHash = `#job-${selectedJobId}`;
      if (window.location.hash !== nextHash) {
        history.pushState({ jobId: selectedJobId }, '', nextHash);
      }
    }

    renderDetailPane(job, { skipViewTrack: false });

    if (isMobileView() && openSheetOnMobile) {
      setMobileSheetState(true);
    }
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
        const appliedLabel = formatAppliedCount(job.applyClicks);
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
              </div>
              <a href="${esc(jobUrl)}" class="btn-card-apply" data-stop-bubble="1"><span>Apply</span>${ARROW_RIGHT_SVG}</a>
            </div>
            <div class="jcard-applied-row">
              <span class="jcard-applied-text" data-applied-badge="${esc(idStr)}">${esc(appliedLabel)}</span>
            </div>
          </article>
        `;
      })
      .join('');

    if (!isMobileView() || mobileSheetOpen) {
      const activeJob = filtered.find((j) => String(j._id) === selectedJobId) || filtered[0];
      renderDetailPane(activeJob, { skipViewTrack: true });
    }
  };

  jobsContainer.addEventListener('click', (e) => {
    const clickTracked = e.target.closest('[data-track-click]');
    if (clickTracked) {
      const id = clickTracked.getAttribute('data-track-click');
      const targetJob = allJobs.find((j) => String(j._id) === String(id));
      if (targetJob) syncAppliedBadges(id, (Number(targetJob.applyClicks) || 0) + 1);
      fetch(`/api/jobs/${encodeURIComponent(id)}/click`, {
        method: 'POST',
        keepalive: true
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && typeof d.applyClicks === 'number') syncAppliedBadges(id, d.applyClicks);
        })
        .catch(() => {});
    }

    if (e.target.closest('[data-stop-bubble="1"]')) return;

    const card = e.target.closest('.job-card-compact[data-job-id]');
    if (!card) return;
    selectCard(card.getAttribute('data-job-id'), { openSheetOnMobile: true, pushHash: true });
  });

  window.addEventListener('hashchange', () => {
    const match = window.location.hash.match(/^#job-([a-f0-9]{24})$/i);
    if (match) {
      selectCard(match[1], { openSheetOnMobile: true, pushHash: false });
    } else if (mobileSheetOpen) {
      setMobileSheetState(false);
    }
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
    if (!isMobileView() && mobileSheetOpen) {
      setMobileSheetState(false);
    }
    const current = allJobs.find((j) => String(j._id) === String(selectedJobId));
    if (current && !isMobileView()) renderDetailPane(current, { skipViewTrack: true });
  });

  const loadJobs = async () => {
    trackHomepageView();
    try {
      const res = await fetch('/api/jobs');
      const data = await res.json();
      allJobs = Array.isArray(data) ? data : [];

      if (liveUpdatedBadge && allJobs.length && allJobs[0].createdAt) {
        liveUpdatedBadge.textContent = `Updated ${formatRelativeAge(allJobs[0].createdAt)} ago`;
      }

      const hashMatch = window.location.hash.match(/^#job-([a-f0-9]{24})$/i);
      if (hashMatch && allJobs.some((j) => String(j._id) === hashMatch[1])) {
        selectedJobId = hashMatch[1];
      }

      updateCounts();
      renderJobs();

      if (hashMatch && isMobileView() && selectedJobId === hashMatch[1]) {
        const targetJob = allJobs.find((j) => String(j._id) === selectedJobId);
        if (targetJob) {
          renderDetailPane(targetJob, { skipViewTrack: false });
          setMobileSheetState(true);
        }
      }
    } catch {
      jobsContainer.innerHTML =
        '<div class="empty-feed-box"><p>Failed to load jobs. Please refresh the page.</p></div>';
    }
  };

  loadJobs();
})();
