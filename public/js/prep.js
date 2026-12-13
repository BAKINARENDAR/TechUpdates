(() => {
  const prepApp = document.getElementById('prepApp');
  const closeSidebarBtn = document.getElementById('closeSidebarBtn');
  const openSidebarBtn = document.getElementById('openSidebarBtn');
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');
  const dynamicSidebarNav = document.getElementById('dynamicSidebarNav');

  const prepGrid = document.getElementById('prepGrid');
  const prepHeading = document.getElementById('prepHeading');
  const prepSubtitle = document.getElementById('prepSubtitle');
  const hubSheetCount = document.getElementById('hubSheetCount');
  const searchInput = document.getElementById('prepSearchInput');
  const overallProgressText = document.getElementById('overallProgressText');
  const overallProgressFill = document.getElementById('overallProgressFill');
  const streakBadge = document.getElementById('streakBadge');

  const SOLVED_KEY = 'techupdates_prep_solved_v1';
  const STREAK_KEY = 'techupdates_prep_streak_v1';
  const SITE_ORIGIN = 'https://techupdates.me';

  let categories = [];
  let allItems = [];
  const params = new URLSearchParams(window.location.search);
  let activeCategory = params.get('category') || 'company-dsa';

  const isMobile = () => window.innerWidth <= 920;

  const toggleSidebar = (forceOpen = null) => {
    if (isMobile()) {
      const open = forceOpen !== null ? forceOpen : !prepApp.classList.contains('mobile-open');
      prepApp.classList.toggle('mobile-open', open);
    } else {
      const collapse = forceOpen !== null ? !forceOpen : !prepApp.classList.contains('sidebar-collapsed');
      prepApp.classList.toggle('sidebar-collapsed', collapse);
    }
  };

  if (closeSidebarBtn) closeSidebarBtn.addEventListener('click', () => toggleSidebar(false));
  if (openSidebarBtn) openSidebarBtn.addEventListener('click', () => toggleSidebar(true));
  if (sidebarBackdrop) sidebarBackdrop.addEventListener('click', () => toggleSidebar(false));

  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const setMetaTag = (attrName, attrValue, content) => {
    let el = document.querySelector(`meta[${attrName}="${attrValue}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attrName, attrValue);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  const setCanonicalUrl = (href) => {
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', href);
  };

  const applyCategorySeo = (catObj) => {
    const isAll = activeCategory === 'all' || !catObj;

    const canonical = isAll
      ? `${SITE_ORIGIN}/prep?category=all`
      : catObj.seoCanonical ||
        (catObj.slug === 'company-dsa'
          ? `${SITE_ORIGIN}/prep`
          : `${SITE_ORIGIN}/prep?category=${encodeURIComponent(catObj.slug)}`);

    const h1 = isAll ? 'All Prep Sheets' : catObj.h1 || catObj.name;
    const intro = isAll ? '' : catObj.intro || '';
    const seoTitle = isAll
      ? 'Prep Hub | TechUpdates'
      : catObj.seoTitle || `${catObj.name} | TechUpdates`;
    const seoDescription = isAll
      ? 'TechUpdates Prep Hub'
      : catObj.seoDescription || `${catObj.name} | TechUpdates`;
    const ogTitle = isAll ? seoTitle : catObj.ogTitle || seoTitle;
    const ogDescription = isAll ? seoDescription : catObj.ogDescription || seoDescription;
    const ogImage = (!isAll && catObj.ogImage) || `${SITE_ORIGIN}/images/logo2.png`;

    prepHeading.textContent = h1;
    prepSubtitle.textContent = intro;
    prepSubtitle.style.display = intro ? '' : 'none';
    document.title = seoTitle;

    setMetaTag('name', 'description', seoDescription);
    setCanonicalUrl(canonical);
    setMetaTag('property', 'og:type', 'website');
    setMetaTag('property', 'og:site_name', 'TechUpdates');
    setMetaTag('property', 'og:title', ogTitle);
    setMetaTag('property', 'og:description', ogDescription);
    setMetaTag('property', 'og:url', canonical);
    setMetaTag('property', 'og:image', ogImage);
    setMetaTag('name', 'twitter:card', 'summary');
    setMetaTag('name', 'twitter:title', ogTitle);
    setMetaTag('name', 'twitter:description', ogDescription);
  };

  const getSolvedSet = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(SOLVED_KEY) || '[]');
      return new Set(Array.isArray(raw) ? raw : []);
    } catch {
      return new Set();
    }
  };

  const getStreakCount = () => {
    try {
      return Number(JSON.parse(localStorage.getItem(STREAK_KEY) || '{}').count) || 0;
    } catch {
      return 0;
    }
  };

  const updateOverallProgress = () => {
    const solvedSet = getSolvedSet();
    const allPids = new Set();
    allItems.forEach((item) => {
      (item.problemIds || []).forEach((pid) => allPids.add(pid));
    });

    const total = allPids.size;
    let solved = 0;
    allPids.forEach((pid) => {
      if (solvedSet.has(pid)) solved += 1;
    });

    const pct = total > 0 ? Math.round((solved / total) * 100) : 0;
    overallProgressText.textContent = `${solved} / ${total} Solved (${pct}%)`;
    overallProgressFill.style.width = `${pct}%`;

    const streak = getStreakCount();
    streakBadge.textContent = streak > 0 ? `${streak} Day Streak` : 'Start Streak';
  };

  const renderSidebar = () => {
    const grouped = {};
    categories.forEach((cat) => {
      const g = cat.group || 'Sheets';
      if (!grouped[g]) grouped[g] = [];
      grouped[g].push(cat);
    });

    const groupOrder = ['Sheets', 'Core CS & AI', 'Other'];
    const htmlParts = [];

    groupOrder.forEach((gName) => {
      const list = grouped[gName];
      if (!list || !list.length) return;
      htmlParts.push(`
        <div class="sidebar-group">
          <div class="sidebar-label">${escapeHtml(gName)}</div>
          ${list
            .map(
              (c) => `
              <button type="button" class="sidebar-link ${activeCategory === c.slug ? 'active' : ''}" data-cat="${escapeHtml(c.slug)}">
                <span>${escapeHtml(c.name)}</span>
              </button>
            `
            )
            .join('')}
        </div>
      `);
    });

    htmlParts.push(`
      <div class="sidebar-group">
        <div class="sidebar-label">Explore</div>
        <button type="button" class="sidebar-link ${activeCategory === 'all' ? 'active' : ''}" data-cat="all">
          <span>All Prep Sheets</span>
        </button>
      </div>
    `);

    dynamicSidebarNav.innerHTML = htmlParts.join('');

    dynamicSidebarNav.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-cat');
        searchInput.value = '';
        const nextUrl =
          activeCategory === 'company-dsa' ? '/prep' : `/prep?category=${encodeURIComponent(activeCategory)}`;
        window.history.replaceState({}, '', nextUrl);
        renderSidebar();
        renderView();
        if (isMobile()) toggleSidebar(false);
      });
    });
  };

  const buildCardHtml = (item, solvedSet) => {
    const iconInner = item.logoUrl
      ? `<img src="${escapeHtml(item.logoUrl)}" alt="${escapeHtml(item.companyName || item.title)}" loading="lazy" />`
      : escapeHtml((item.companyName || item.title).slice(0, 2).toUpperCase());

    const countText =
      item.problemCount > 0 ? `${item.problemCount} Questions` : 'Study Resource';

    const hiringBadge = item.isHiring
      ? '<span class="sidebar-pill-hiring">Hiring</span>'
      : '';

    let solvedCount = 0;
    if (Array.isArray(item.problemIds)) {
      item.problemIds.forEach((pid) => {
        if (solvedSet.has(pid)) solvedCount += 1;
      });
    }

    const progressLabel =
      item.problemCount > 0 && solvedCount > 0
        ? `<span class="prep-card-mini-prog">${solvedCount}/${item.problemCount} Done</span>`
        : '';

    return `
      <a href="/prep/${escapeHtml(item.slug)}" class="prep-card">
        <div>
          <div class="prep-card-top">
            <div class="prep-card-identity">
              <div class="prep-card-icon">${iconInner}</div>
              <div>
                <div class="prep-card-name">${escapeHtml(item.companyName || item.title)}</div>
                <div class="prep-card-count">${escapeHtml(countText)}</div>
              </div>
            </div>
            ${hiringBadge}
          </div>
          <p class="prep-card-summary" style="margin-top:10px;">${escapeHtml(item.summary || item.title)}</p>
        </div>
        <div class="prep-card-foot">
          <span class="prep-card-cta">View Sheet</span>
          ${progressLabel}
        </div>
      </a>
    `;
  };

  const renderView = () => {
    const catObj = categories.find((c) => c.slug === activeCategory) || null;
    applyCategorySeo(catObj);

    const solvedSet = getSolvedSet();
    const q = (searchInput.value || '').trim().toLowerCase();

    const filtered = allItems.filter((item) => {
      const catMatch = q ? true : activeCategory === 'all' || item.category === activeCategory;
      const searchMatch =
        !q ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.companyName || '').toLowerCase().includes(q) ||
        (item.summary || '').toLowerCase().includes(q);
      return catMatch && searchMatch;
    });

    hubSheetCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'Sheet' : 'Sheets'} Available`;

    if (!filtered.length) {
      prepGrid.innerHTML =
        '<p style="color:#6b7280; grid-column:1/-1;">No sheets published in this category yet.</p>';
      return;
    }

    prepGrid.innerHTML = filtered.map((item) => buildCardHtml(item, solvedSet)).join('');
  };

  const hydrateAndRender = (cats, items) => {
    categories = Array.isArray(cats) ? cats : [];
    allItems = Array.isArray(items) ? items : [];

    if (activeCategory !== 'all' && !categories.some((c) => c.slug === activeCategory) && categories.length) {
      activeCategory = categories[0].slug;
    }

    renderSidebar();
    updateOverallProgress();
    renderView();
    document.documentElement.classList.remove('js-boot');
  };

  searchInput.addEventListener('input', renderView);

  window.addEventListener('pageshow', () => {
    if (allItems.length) {
      updateOverallProgress();
      renderView();
    }
  });

  const boot = window.__PREP_INITIAL_DATA__;
  if (boot && Array.isArray(boot.categories) && Array.isArray(boot.items)) {
    hydrateAndRender(boot.categories, boot.items);
  } else {
    Promise.all([fetch('/api/prep/categories'), fetch('/api/prep')])
      .then(async ([catRes, itemsRes]) => {
        hydrateAndRender(await catRes.json(), await itemsRes.json());
      })
      .catch(() => {
        prepGrid.innerHTML = '<p style="color:#dc2626;">Failed to load prep hub. Please refresh.</p>';
        document.documentElement.classList.remove('js-boot');
      });
  }
})();
