(() => {
  const SAVED_KEY = 'tu_calendar_saved_v1';

  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const safeInitial = (name) => {
    const ch = String(name || 'C').trim().charAt(0).toUpperCase();
    return /^[A-Z0-9]$/.test(ch) ? ch : 'C';
  };

  const toSlug = (str) =>
    String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const getCurrentMonthKey = () => {
    const m = new Date().getMonth() + 1;
    if (m === 12 || m === 1) return 'dec-jan';
    if (m === 2) return 'feb';
    if (m === 3) return 'mar';
    if (m === 4 || m === 5) return 'apr-may';
    if (m === 6) return 'jun';
    if (m === 7) return 'jul';
    if (m === 8) return 'aug';
    if (m === 9) return 'sep';
    if (m === 10) return 'oct';
    return 'nov-dec';
  };

  const getSavedSet = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  };

  const persistSavedSet = (set) => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify([...set]));
    } catch {}
  };

  const buildGcalUrl = (ev) => {
    const year = ev.monthKey === 'dec-jan' && /dec/i.test(ev.dateLabel || '') ? 2026 : 2027;
    const mm = String(ev.gcalMonth || 1).padStart(2, '0');
    const dd = String(ev.gcalDay || 1).padStart(2, '0');
    const nextDay = String(Math.min((ev.gcalDay || 1) + 1, 28)).padStart(2, '0');
    const dates = `${year}${mm}${dd}/${year}${mm}${nextDay}`;
    const title = `${ev.company} — ${ev.program}`;
    const details = [
      `Track: ${ev.typeLabel || ev.track}`,
      `Eligible Batch: ${ev.batchLabel}`,
      `Platform: ${ev.platform}`,
      `Stipend / CTC: ${ev.stipend}`,
      ev.notes ? `Notes: ${ev.notes}` : '',
      `Tracked via TechUpdates Placement Calendar: https://techupdates.me/calendar`
    ]
      .filter(Boolean)
      .join('\n');

    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: title,
      dates,
      details,
      location: ev.platform || 'Online'
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  };

  const statusClass = (status) => {
    const s = String(status || '').toLowerCase();
    if (s === 'open now') return 'open-now';
    if (s === 'confirmed') return 'confirmed';
    if (s === 'closed') return 'closed';
    return '';
  };

  const logoMarkup = (ev, cls = 'cal-logo') => {
    const initial = safeInitial(ev.company);
    if (ev.logoUrl) {
      return `<div class="${cls}"><img src="${esc(ev.logoUrl)}" alt="${esc(ev.company)}" loading="lazy" onerror="this.parentElement.innerHTML='<span class=\\'cal-logo-fallback\\'>${initial}</span>'" /></div>`;
    }
    return `<div class="${cls}"><span class="cal-logo-fallback">${initial}</span></div>`;
  };

  const viewport = document.getElementById('calViewport');
  const monthRail = document.getElementById('calMonthRail');
  const searchInput = document.getElementById('calSearchInput');
  const batchFilters = document.getElementById('calBatchFilters');
  const trackFilters = document.getElementById('calTrackFilters');
  const toggleConfirmedBtn = document.getElementById('calToggleConfirmed');
  const toggleHighPayBtn = document.getElementById('calToggleHighPay');
  const toggleSavedBtn = document.getElementById('calToggleSaved');
  const resultMeta = document.getElementById('calResultMeta');
  const openNowCountEl = document.getElementById('calOpenNowCount');
  const totalCountPill = document.getElementById('calTotalCountPill');
  const savedCountPill = document.getElementById('calSavedCountPill');
  const liveJumpBtn = document.getElementById('calLiveJumpBtn');
  const viewSwitch = document.getElementById('calViewSwitch');
  const viewSlider = document.getElementById('calViewSlider');

  const drawerBackdrop = document.getElementById('calDrawerBackdrop');
  const drawerCloseBtn = document.getElementById('calDrawerCloseBtn');
  const drawerBody = document.getElementById('calDrawerBody');
  const drawerFoot = document.getElementById('calDrawerFoot');

  if (!viewport || !monthRail) return;

  const currentMonthKey = getCurrentMonthKey();
  let monthsMeta = {};
  let allEvents = [];
  let savedSet = getSavedSet();
  let activeMonth = 'all';
  let activeBatch = 'all';
  let activeTrack = 'all';
  let onlyConfirmed = false;
  let onlyHighPay = false;
  let onlySaved = false;
  let activeView = 'timeline';
  let activeDrawerId = null;

  const syncViewSlider = () => {
    if (!viewSwitch || !viewSlider) return;
    const activeBtn = viewSwitch.querySelector('.cal-view-btn.active');
    if (!activeBtn) return;
    viewSlider.style.width = `${activeBtn.offsetWidth}px`;
    viewSlider.style.transform = `translateX(${activeBtn.offsetLeft - 4}px)`;
  };

  const updateTopStats = () => {
    const openNowCount = allEvents.filter((e) => e.status === 'Open Now').length;
    const confirmedCount = allEvents.filter((e) => e.status === 'Confirmed').length;
    if (openNowCountEl) {
      openNowCountEl.textContent =
        openNowCount > 0
          ? `${openNowCount} Open Now · ${confirmedCount} Confirmed`
          : `${confirmedCount} Confirmed Dates`;
    }
    if (totalCountPill) totalCountPill.textContent = `${allEvents.length} Programs`;
    if (savedCountPill) savedCountPill.textContent = `Saved: ${savedSet.size}`;
  };

  const matchesNonMonthFilters = (ev) => {
    if (activeBatch !== 'all') {
      const batches = Array.isArray(ev.batches) ? ev.batches : [];
      if (!batches.includes(activeBatch)) return false;
    }
    if (activeTrack !== 'all' && ev.track !== activeTrack) return false;
    if (onlyConfirmed && ev.status !== 'Open Now' && ev.status !== 'Confirmed') return false;
    if (onlyHighPay && !ev.highPay) return false;
    if (onlySaved && !savedSet.has(ev.slug)) return false;

    const q = (searchInput?.value || '').trim().toLowerCase();
    if (q) {
      const hay = `${ev.company} ${ev.program} ${ev.platform} ${ev.stipend} ${ev.batchLabel} ${ev.track} ${ev.typeLabel} ${ev.notes}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  const renderMonthRail = () => {
    const orderedKeys = Object.keys(monthsMeta).sort(
      (a, b) => (monthsMeta[a].order || 99) - (monthsMeta[b].order || 99)
    );
    const baseFiltered = allEvents.filter(matchesNonMonthFilters);

    const pills = [
      `<button type="button" class="cal-month-chip ${activeMonth === 'all' ? 'active' : ''}" data-month="all">
        <span>All Months</span>
        <span class="cal-chip-count">${baseFiltered.length}</span>
      </button>`
    ];

    orderedKeys.forEach((key) => {
      const m = monthsMeta[key];
      const cnt = baseFiltered.filter((e) => e.monthKey === key).length;
      const isCur = key === currentMonthKey;
      pills.push(`
        <button type="button" class="cal-month-chip ${activeMonth === key ? 'active' : ''} ${isCur ? 'is-current' : ''}" data-month="${esc(key)}">
          <span>${esc(m.short)}</span>
          <span class="cal-chip-count">${cnt}</span>
        </button>
      `);
    });

    monthRail.innerHTML = pills.join('');
  };

  const renderCardHtml = (ev) => {
    const isSaved = savedSet.has(ev.slug);
    const gcalHref = buildGcalUrl(ev);
    const stCls = statusClass(ev.status);

    return `
      <article class="cal-card" data-ev-slug="${esc(ev.slug)}">
        <div class="cal-card-top">
          <div class="cal-card-identity">
            ${logoMarkup(ev)}
            <div style="min-width:0;">
              <div class="cal-company">${esc(ev.company)}</div>
              <h3 class="cal-program">${esc(ev.program)}</h3>
            </div>
          </div>
          <span class="cal-status-pill ${stCls}">${esc(ev.status)}</span>
        </div>

        <div class="cal-stipend-line ${ev.highPay ? 'is-high' : ''}">
          ${esc(ev.stipend)}
        </div>

        <div class="cal-badges">
          <span class="cal-badge is-track">${esc(ev.typeLabel || ev.track)}</span>
          <span class="cal-badge">Batch: ${esc(ev.batchLabel)}</span>
          <span class="cal-badge">${esc(ev.platform)}</span>
        </div>

        <div class="cal-card-foot">
          <span class="cal-date-text">${esc(ev.dateLabel)}</span>
          <div class="cal-card-actions">
            <button type="button" class="cal-icon-act ${isSaved ? 'is-saved' : ''}" data-save-slug="${esc(ev.slug)}" title="Save to watchlist">
              <span>${isSaved ? '★ Saved' : '☆ Save'}</span>
            </button>
            <a href="${esc(gcalHref)}" target="_blank" rel="noopener noreferrer" class="cal-icon-act" data-stop-card="1" title="Add reminder to Google Calendar">
              <span>+ GCal</span>
            </a>
          </div>
        </div>
      </article>
    `;
  };

  const renderViewport = () => {
    const filtered = allEvents.filter(
      (ev) => (activeMonth === 'all' || ev.monthKey === activeMonth) && matchesNonMonthFilters(ev)
    );

    if (resultMeta) {
      resultMeta.textContent = `Showing ${filtered.length} of ${allEvents.length} programs`;
    }

    if (!filtered.length) {
      viewport.innerHTML =
        '<div class="empty-feed-box"><p>No drives match your current filters. Try switching Batch, Track, or clearing search.</p></div>';
      return;
    }

    if (activeView === 'table') {
      viewport.innerHTML = `
        <div class="cal-table-wrap">
          <table class="cal-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Company &amp; Program</th>
                <th>Batch</th>
                <th>Platform</th>
                <th>Stipend / CTC</th>
                <th>Window</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${filtered
                .map((ev) => {
                  const mShort = (monthsMeta[ev.monthKey] && monthsMeta[ev.monthKey].short) || ev.monthKey;
                  const isSaved = savedSet.has(ev.slug);
                  const stCls = statusClass(ev.status);
                  const logoImg = ev.logoUrl
                    ? `<img src="${esc(ev.logoUrl)}" alt="${esc(ev.company)}" class="cal-tbl-logo" loading="lazy" onerror="this.style.display='none'" />`
                    : '';
                  return `
                    <tr data-ev-slug="${esc(ev.slug)}">
                      <td style="white-space:nowrap; font-weight:700; color:var(--dark);">${esc(mShort)}</td>
                      <td>
                        <div class="cal-tbl-comp">
                          ${logoImg}
                          <div>
                            <div style="font-weight:800; color:var(--dark);">${esc(ev.company)}</div>
                            <div style="font-size:0.8rem; color:var(--muted);">${esc(ev.program)}</div>
                          </div>
                        </div>
                      </td>
                      <td style="white-space:nowrap;">${esc(ev.batchLabel)}</td>
                      <td>${esc(ev.platform)}</td>
                      <td style="font-weight:700; color:${ev.highPay ? 'var(--cal-amber-text)' : 'var(--dark)'};">${esc(ev.stipend)}</td>
                      <td>
                        <span class="cal-status-pill ${stCls}" style="display:inline-block; margin-bottom:4px;">${esc(ev.status)}</span>
                        <div style="font-size:0.77rem; color:var(--muted);">${esc(ev.dateLabel)}</div>
                      </td>
                      <td style="white-space:nowrap;">
                        <button type="button" class="cal-icon-act ${isSaved ? 'is-saved' : ''}" data-save-slug="${esc(ev.slug)}">${isSaved ? '★' : '☆'}</button>
                      </td>
                    </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    const orderedKeys = Object.keys(monthsMeta).sort(
      (a, b) => (monthsMeta[a].order || 99) - (monthsMeta[b].order || 99)
    );

    const sectionsHtml = orderedKeys
      .map((key) => {
        const items = filtered.filter((e) => e.monthKey === key);
        if (!items.length) return '';
        const m = monthsMeta[key];
        const isCur = key === currentMonthKey;
        return `
          <section class="cal-month-section ${isCur ? 'is-current' : ''}" id="month-${esc(key)}">
            <span class="cal-month-dot" aria-hidden="true"></span>
            <div class="cal-month-head">
              <div class="cal-month-title-wrap">
                <h2>${esc(m.label)}</h2>
                <span class="cal-month-tag">${esc(m.tag)}</span>
              </div>
              <span class="cal-month-count">${items.length} ${items.length === 1 ? 'Drive' : 'Drives'}</span>
            </div>
            <div class="cal-cards-grid">
              ${items.map(renderCardHtml).join('')}
            </div>
          </section>
        `;
      })
      .filter(Boolean)
      .join('');

    viewport.innerHTML = `<div class="cal-timeline">${sectionsHtml}</div>`;
  };

  const openDrawer = (slug) => {
    const ev = allEvents.find((x) => x.slug === slug);
    if (!ev || !drawerBackdrop) return;
    activeDrawerId = slug;

    const mLabel = (monthsMeta[ev.monthKey] && monthsMeta[ev.monthKey].label) || ev.monthKey;
    const isSaved = savedSet.has(ev.slug);
    const stCls = statusClass(ev.status);
    const gcalHref = buildGcalUrl(ev);
    const primaryCompany = String(ev.company || '').split('/')[0].trim();
    const companyQuery = encodeURIComponent(primaryCompany);

    drawerBody.innerHTML = `
      <div class="cal-card-identity">
        ${logoMarkup(ev)}
        <div>
          <div class="cal-company">${esc(ev.company)}</div>
          <h2 id="calDrawerTitle" style="font-size:1.2rem; font-weight:900; color:var(--dark); margin:2px 0 0; line-height:1.25;">${esc(ev.program)}</h2>
        </div>
      </div>

      <div style="display:flex; gap:7px; flex-wrap:wrap; align-items:center;">
        <span class="cal-status-pill ${stCls}">${esc(ev.status)}</span>
        <span class="cal-badge is-track">${esc(ev.typeLabel || ev.track)}</span>
        <span class="cal-badge">${esc(mLabel)}</span>
      </div>

      <div class="cal-stipend-line ${ev.highPay ? 'is-high' : ''}">
        Stipend / CTC: ${esc(ev.stipend)}
      </div>

      <div class="cal-drawer-grid">
        <div class="cal-drawer-kv">
          <span>Eligible Batch</span>
          <strong>${esc(ev.batchLabel)}</strong>
        </div>
        <div class="cal-drawer-kv">
          <span>Application Window</span>
          <strong>${esc(ev.dateLabel)}</strong>
        </div>
        <div class="cal-drawer-kv">
          <span>Platform</span>
          <strong>${esc(ev.platform)}</strong>
        </div>
        <div class="cal-drawer-kv">
          <span>Hiring Track</span>
          <strong>${esc(ev.track)}</strong>
        </div>
      </div>

      ${
        ev.notes
          ? `<div style="padding:12px 14px; border-radius:12px; border:1px solid var(--border); background:var(--bg-soft); font-size:0.88rem; color:var(--text); line-height:1.6;">
              <strong style="display:block; color:var(--dark); margin-bottom:4px; font-size:0.82rem; text-transform:uppercase; letter-spacing:0.04em;">Strategy &amp; Notes</strong>
              ${esc(ev.notes)}
            </div>`
          : ''
      }

      <div style="padding:13px 14px; border-radius:12px; border:1px solid var(--border); background:var(--bg-soft);">
        <strong style="display:block; color:var(--dark); font-size:0.86rem; margin-bottom:8px;">Prepare for ${esc(primaryCompany)} on TechUpdates</strong>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a href="/prep?category=company-dsa" class="cal-icon-act" style="height:32px;">Company DSA Sheets →</a>
          <a href="/oa" class="cal-icon-act" style="height:32px;">OA Questions →</a>
          <a href="/experiences" class="cal-icon-act" style="height:32px;">Interview Experiences →</a>
          <a href="/?search=${companyQuery}" class="cal-icon-act" style="height:32px;">Check Live Jobs →</a>
        </div>
      </div>
    `;

    const primaryCta = ev.applyUrl
      ? `<a href="${esc(ev.applyUrl)}" target="_blank" rel="nofollow noopener noreferrer" class="btn-card-apply">Apply / Official Portal →</a>`
      : `<a href="${esc(gcalHref)}" target="_blank" rel="noopener noreferrer" class="btn-card-apply">+ Add to Google Calendar</a>`;

    drawerFoot.innerHTML = `
      <button type="button" class="btn-card-ghost" id="calDrawerSaveBtn">${isSaved ? '★ Saved in Watchlist' : '☆ Save to Watchlist'}</button>
      ${primaryCta}
    `;

    document.getElementById('calDrawerSaveBtn')?.addEventListener('click', () => {
      toggleSave(ev.slug);
      openDrawer(ev.slug);
    });

    drawerBackdrop.classList.add('open');
    drawerBackdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };

  const closeDrawer = () => {
    if (!drawerBackdrop) return;
    drawerBackdrop.classList.remove('open');
    drawerBackdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    activeDrawerId = null;
  };

  const toggleSave = (slug) => {
    if (savedSet.has(slug)) savedSet.delete(slug);
    else savedSet.add(slug);
    persistSavedSet(savedSet);
    updateTopStats();
    renderMonthRail();
    renderViewport();
  };

  // ---- EVENTS ----

  monthRail.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-month]');
    if (!btn) return;
    activeMonth = btn.dataset.month || 'all';
    renderMonthRail();
    renderViewport();
  });

  batchFilters?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-batch]');
    if (!btn) return;
    batchFilters.querySelectorAll('.cal-pill-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    activeBatch = btn.dataset.batch || 'all';
    renderMonthRail();
    renderViewport();
  });

  trackFilters?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-track]');
    if (!btn) return;
    trackFilters.querySelectorAll('.cal-pill-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    activeTrack = btn.dataset.track || 'all';
    renderMonthRail();
    renderViewport();
  });

  toggleConfirmedBtn?.addEventListener('click', () => {
    onlyConfirmed = !onlyConfirmed;
    toggleConfirmedBtn.classList.toggle('active', onlyConfirmed);
    renderMonthRail();
    renderViewport();
  });

  toggleHighPayBtn?.addEventListener('click', () => {
    onlyHighPay = !onlyHighPay;
    toggleHighPayBtn.classList.toggle('active', onlyHighPay);
    renderMonthRail();
    renderViewport();
  });

  toggleSavedBtn?.addEventListener('click', () => {
    onlySaved = !onlySaved;
    toggleSavedBtn.classList.toggle('active', onlySaved);
    renderMonthRail();
    renderViewport();
  });

  liveJumpBtn?.addEventListener('click', () => {
    onlyConfirmed = true;
    toggleConfirmedBtn?.classList.add('active');
    activeMonth = 'all';
    renderMonthRail();
    renderViewport();
  });

  searchInput?.addEventListener('input', () => {
    renderMonthRail();
    renderViewport();
  });

  viewSwitch?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-view]');
    if (!btn) return;
    viewSwitch.querySelectorAll('.cal-view-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    activeView = btn.dataset.view || 'timeline';
    syncViewSlider();
    renderViewport();
  });

  viewport.addEventListener('click', (e) => {
    const saveBtn = e.target.closest('[data-save-slug]');
    if (saveBtn) {
      e.stopPropagation();
      toggleSave(saveBtn.dataset.saveSlug);
      return;
    }
    if (e.target.closest('[data-stop-card="1"]')) return;
    const card = e.target.closest('[data-ev-slug]');
    if (card) openDrawer(card.dataset.evSlug);
  });

  drawerCloseBtn?.addEventListener('click', closeDrawer);
  drawerBackdrop?.addEventListener('click', (e) => {
    if (e.target === drawerBackdrop) closeDrawer();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeDrawerId) closeDrawer();
  });
  window.addEventListener('resize', syncViewSlider);

  // ---- BOOT ----

  const boot = (payload) => {
    monthsMeta = payload.months || {};
    allEvents = Array.isArray(payload.events) ? payload.events : [];
    updateTopStats();
    renderMonthRail();
    renderViewport();
    requestAnimationFrame(syncViewSlider);
  };

  if (window.__CALENDAR_INITIAL_DATA__ && Array.isArray(window.__CALENDAR_INITIAL_DATA__.events)) {
    boot(window.__CALENDAR_INITIAL_DATA__);
  } else {
    fetch('/api/calendar')
      .then((r) => r.json())
      .then(boot)
      .catch(() => {
        viewport.innerHTML = '<div class="empty-feed-box"><p>Failed to load placement calendar. Please refresh.</p></div>';
      });
  }
})();
