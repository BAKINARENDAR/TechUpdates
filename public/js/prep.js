document.addEventListener('DOMContentLoaded', () => {
  const prepGrid = document.getElementById('prepGrid');
  const coreGuidesStrip = document.getElementById('coreGuidesStrip');
  const coreGuidesGrid = document.getElementById('coreGuidesGrid');
  const prepHeading = document.getElementById('prepHeading');
  const prepSubtitle = document.getElementById('prepSubtitle');
  const breadcrumbCategory = document.getElementById('breadcrumbCategory');
  const searchInput = document.getElementById('prepSearchInput');
  const overallProgressText = document.getElementById('overallProgressText');
  const overallProgressFill = document.getElementById('overallProgressFill');
  const overallProgressPct = document.getElementById('overallProgressPct');
  const streakBadge = document.getElementById('streakBadge');

  const SOLVED_KEY = 'techupdates_prep_solved_v1';
  const STREAK_KEY = 'techupdates_prep_streak_v1';

  const CATEGORY_META = {
    'company-dsa': {
      label: 'Company Wise DSA',
      title: 'Company Wise DSA Sheet (2026-27)',
      sub: 'Practice real DSA interview questions asked by top tech companies.'
    },
    'dsa-patterns': {
      label: '20 DSA Patterns',
      title: '20 Essential DSA Patterns (2026-27)',
      sub: 'Master reusable coding patterns covering 90% of technical interviews.'
    },
    sql: {
      label: 'SQL Sheet',
      title: 'SQL Interview Sheet (2026-27)',
      sub: 'Joins, window functions, CTEs, and query optimization asked in interviews.'
    },
    'system-design': {
      label: 'System Design',
      title: 'System Design Sheet (HLD & LLD)',
      sub: 'Scalable architecture, caching, sharding, and machine coding questions.'
    },
    os: {
      label: 'Operating Systems',
      title: 'Operating Systems Interview Notes',
      sub: 'Processes, threads, CPU scheduling, deadlocks, and virtual memory.'
    },
    dbms: {
      label: 'DBMS',
      title: 'DBMS Interview Notes & Concepts',
      sub: 'Normalization, ACID transactions, indexing, B+ trees, and concurrency.'
    },
    cn: {
      label: 'Computer Networks',
      title: 'Computer Networks Interview Guide',
      sub: 'OSI & TCP/IP, HTTP/HTTPS, DNS, TLS handshake, and load balancing.'
    },
    oops: {
      label: 'OOPS',
      title: 'Object-Oriented Programming & SOLID',
      sub: 'Pillars of OOP, design principles, and language-agnostic interview Q&As.'
    },
    'genai-ml': {
      label: 'GenAI & ML',
      title: 'Generative AI, LLM & ML Interview Hub',
      sub: 'Transformers, RAG pipelines, embeddings, fine-tuning, and ML fundamentals.'
    },
    all: {
      label: 'All Prep Resources',
      title: 'All DSA Sheets & CS Study Guides (2026-27)',
      sub: 'Browse every company sheet, DSA pattern, CS core guide, and GenAI resource.'
    }
  };

  let allItems = [];
  const params = new URLSearchParams(window.location.search);
  let activeCategory = CATEGORY_META[params.get('category')] ? params.get('category') : 'company-dsa';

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
      const data = JSON.parse(localStorage.getItem(STREAK_KEY) || '{}');
      return Number(data.count) || 0;
    } catch {
      return 0;
    }
  };

  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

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
    overallProgressText.textContent = `Overall Progress: ${solved} / ${total} Solved`;
    overallProgressFill.style.width = `${pct}%`;
    overallProgressPct.textContent = `${pct}% Completed • Saved automatically in your browser`;

    const streak = getStreakCount();
    streakBadge.textContent = streak > 0 ? `${streak} Day Streak` : 'Start Streak';
  };

  const buildCardHtml = (item, solvedSet) => {
    const iconInner = item.logoUrl
      ? `<img src="${escapeHtml(item.logoUrl)}" alt="${escapeHtml(item.companyName || item.title)}" loading="lazy" />`
      : escapeHtml((item.companyName || item.title).slice(0, 2).toUpperCase());

    const countText =
      item.problemCount > 0
        ? `${item.problemCount} Questions`
        : item.itemType === 'guide'
          ? 'Interview Study Guide'
          : 'Curated Sheet';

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

    const ctaText = item.itemType === 'guide' ? 'Read Guide &rarr;' : 'View Sheet &rarr;';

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
          <span class="prep-card-cta">${ctaText}</span>
          ${progressLabel}
        </div>
      </a>
    `;
  };

  const setActiveNav = (cat) => {
    document.querySelectorAll('[data-cat]').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-cat') === cat);
    });
    const meta = CATEGORY_META[cat] || CATEGORY_META.all;
    breadcrumbCategory.textContent = meta.label;
    prepHeading.textContent = meta.title;
    prepSubtitle.textContent = meta.sub;
  };

  const renderView = () => {
    setActiveNav(activeCategory);
    const solvedSet = getSolvedSet();
    const q = (searchInput.value || '').trim().toLowerCase();

    const filtered = allItems.filter((item) => {
      const catMatch = q ? true : activeCategory === 'all' || item.category === activeCategory;
      const searchMatch =
        !q ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.companyName || '').toLowerCase().includes(q) ||
        (item.summary || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q);
      return catMatch && searchMatch;
    });

    if (!filtered.length) {
      prepGrid.innerHTML =
        '<p style="color:#6b7280; grid-column:1/-1;">No sheets or guides found for this selection yet.</p>';
    } else {
      prepGrid.innerHTML = filtered.map((item) => buildCardHtml(item, solvedSet)).join('');
    }

    // Show Core CS & GenAI strip below Company Wise DSA when not searching
    if (activeCategory === 'company-dsa' && !q) {
      const coreCats = new Set(['os', 'dbms', 'cn', 'oops', 'system-design', 'genai-ml']);
      const coreItems = allItems.filter((i) => coreCats.has(i.category)).slice(0, 8);
      if (coreItems.length) {
        coreGuidesStrip.style.display = 'block';
        coreGuidesGrid.innerHTML = coreItems.map((item) => buildCardHtml(item, solvedSet)).join('');
      } else {
        coreGuidesStrip.style.display = 'none';
      }
    } else {
      coreGuidesStrip.style.display = 'none';
    }
  };

  document.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.getAttribute('data-cat');
      searchInput.value = '';
      const nextUrl =
        activeCategory === 'company-dsa' ? '/prep' : `/prep?category=${encodeURIComponent(activeCategory)}`;
      window.history.replaceState({}, '', nextUrl);
      renderView();
    });
  });

  searchInput.addEventListener('input', renderView);

  const loadAllPrep = async () => {
    try {
      const res = await fetch('/api/prep');
      const data = await res.json();
      allItems = Array.isArray(data) ? data : [];
      updateOverallProgress();
      renderView();
    } catch {
      prepGrid.innerHTML = '<p style="color:#dc2626;">Failed to load prep hub. Please refresh.</p>';
    }
  };

  loadAllPrep();
});
