(() => {
  const S = window.TUPrepShared;
  if (!S) return;

  const prepCatBar = document.getElementById('prepCatBar');
  const prepSplitWrap = document.getElementById('prepSplitWrap');
  const prepGrid = document.getElementById('prepGrid');
  const prepDetailPane = document.getElementById('prepDetailPane');
  const prepHeading = document.getElementById('prepHeading');
  const prepSubtitle = document.getElementById('prepSubtitle');
  const hubSheetCount = document.getElementById('hubSheetCount');
  const searchInput = document.getElementById('prepSearchInput');
  const overallProgressText = document.getElementById('overallProgressText');
  const overallProgressFill = document.getElementById('overallProgressFill');
  const streakBadge = document.getElementById('streakBadge');

  const hubStatsCard = hubSheetCount ? hubSheetCount.closest('.stats-banner-card') : null;
  const hubFilterCard = searchInput ? searchInput.closest('.filter-panel-card') || searchInput.parentElement : null;

  let directSheetWrap = document.getElementById('directSheetWrap');
  if (!directSheetWrap && prepSplitWrap && prepSplitWrap.parentNode) {
    directSheetWrap = document.createElement('div');
    directSheetWrap.id = 'directSheetWrap';
    directSheetWrap.style.display = 'none';
    prepSplitWrap.parentNode.insertBefore(directSheetWrap, prepSplitWrap.nextSibling);
  }

  const SITE_ORIGIN = 'https://techupdates.me';
  let sidebarGroups = [];
  let categories = [];
  let allItems = [];
  const fullSheetCache = new Map();
  const inFlightSheets = new Map();
  let progressMapLoaded = false;
  let progressMapPromise = null;
  let renderSeq = 0;
  let paneSeq = 0;
  let selectedSlug = null;
  let mobileSheetOpen = false;
  let activeGroup = 'Sheets';

  const params = new URLSearchParams(window.location.search);
  let activeCategory = params.get('category') || 'company-dsa';

  const isMobileSplit = () => window.innerWidth <= 960;

  const setMobileSheetState = (open) => {
    mobileSheetOpen = Boolean(open && isMobileSplit());
    if (prepDetailPane) prepDetailPane.classList.toggle('mobile-sheet-open', mobileSheetOpen);
    document.body.classList.toggle('job-sheet-open', mobileSheetOpen);
  };

  const closeMobileSheet = (updateUrl = true) => {
    setMobileSheetState(false);
    if (updateUrl && window.location.hash.startsWith('#prep-')) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const setMetaTag = (attrName, attrValue, content) => {
    let el = document.querySelector(`meta[${attrName}="${attrValue}"]`);
    if (!el) { el = document.createElement('meta'); el.setAttribute(attrName, attrValue); document.head.appendChild(el); }
    el.setAttribute('content', content);
  };

  const setCanonicalUrl = (href) => {
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) { link = document.createElement('link'); link.setAttribute('rel', 'canonical'); document.head.appendChild(link); }
    link.setAttribute('href', href);
  };

  const applyCategorySeo = (catObj) => {
    const isAll = activeCategory === 'all' || !catObj;
    const canonical = isAll
      ? `${SITE_ORIGIN}/prep?category=all`
      : catObj.seoCanonical || (catObj.slug === 'company-dsa' ? `${SITE_ORIGIN}/prep` : `${SITE_ORIGIN}/prep?category=${encodeURIComponent(catObj.slug)}`);
    const h1 = isAll ? 'All Prep Sheets' : catObj.h1 || catObj.name;
    const intro = isAll ? '' : catObj.intro || '';
    const seoTitle = isAll ? 'Prep Hub' : catObj.seoTitle || catObj.name;
    const seoDescription = isAll ? 'TechUpdates Prep Hub' : catObj.seoDescription || catObj.name;
    const ogTitle = isAll ? seoTitle : catObj.ogTitle || seoTitle;
    const ogDescription = isAll ? seoDescription : catObj.ogDescription || seoDescription;
    const ogImage = (!isAll && catObj.ogImage) || `${SITE_ORIGIN}/images/logo2.png`;

    prepHeading.innerHTML = S.formatAccentHeadingHtml(h1);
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

  const attachIdsFromFullDoc = (doc) => {
    if (!doc || !doc.slug) return;
    const item = allItems.find((i) => i.slug === doc.slug);
    if (!item || Array.isArray(item.problemIds)) return;
    const aptQs = Array.isArray(doc.aptitudeQuestions) ? doc.aptitudeQuestions : [];
    const probs = Array.isArray(doc.problems) ? doc.problems : [];
    item.problemIds = aptQs.length > 0
      ? aptQs.map((q) => q.qid).filter(Boolean)
      : probs.map((p) => p.pid).filter(Boolean);
  };

  const fetchSheetCached = (slug) => {
    if (!slug) return Promise.resolve(null);
    if (fullSheetCache.has(slug)) return Promise.resolve(fullSheetCache.get(slug));
    if (inFlightSheets.has(slug)) return inFlightSheets.get(slug);

    const p = fetch(`/api/prep/${encodeURIComponent(slug)}?noTrack=1`)
      .then((res) => (res.ok ? res.json() : null))
      .then((doc) => {
        if (doc) {
          fullSheetCache.set(slug, doc);
          attachIdsFromFullDoc(doc);
        }
        inFlightSheets.delete(slug);
        return doc;
      })
      .catch(() => {
        inFlightSheets.delete(slug);
        return null;
      });

    inFlightSheets.set(slug, p);
    return p;
  };

  const refreshCardProgressBadges = () => {
    const solvedSet = S.getSolvedSet();
    prepGrid.querySelectorAll('.job-card-compact[data-prep-slug]').forEach((card) => {
      const slug = card.getAttribute('data-prep-slug');
      const item = allItems.find((i) => i.slug === slug);
      if (!item || !Array.isArray(item.problemIds) || !item.problemCount) return;
      let done = 0;
      item.problemIds.forEach((pid) => { if (solvedSet.has(pid)) done += 1; });
      const actionsEl = card.querySelector('.jcard-actions');
      if (!actionsEl) return;
      let badge = actionsEl.querySelector('.prep-card-mini-prog');
      if (done > 0) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'prep-card-mini-prog';
          actionsEl.appendChild(badge);
        }
        badge.textContent = `${done}/${item.problemCount} Done`;
      } else if (badge) {
        badge.remove();
      }
    });
  };

  const ensureProgressMap = () => {
    if (progressMapLoaded || progressMapPromise) return;
    if (S.getSolvedSet().size === 0) return;

    progressMapPromise = fetch('/api/prep/progress-map')
      .then((res) => (res.ok ? res.json() : null))
      .then((map) => {
        progressMapLoaded = true;
        if (map && typeof map === 'object') {
          allItems.forEach((item) => {
            if (!Array.isArray(item.problemIds) && Array.isArray(map[item.slug])) {
              item.problemIds = map[item.slug];
            }
          });
          updateOverallProgress();
          refreshCardProgressBadges();
        }
      })
      .catch(() => { progressMapPromise = null; });
  };

  const updateOverallProgress = () => {
    const solvedSet = S.getSolvedSet();
    const scopeItems = activeCategory && activeCategory !== 'all' ? allItems.filter((i) => i.category === activeCategory) : allItems;
    const pool = scopeItems.length ? scopeItems : allItems;

    let total = 0;
    let solved = 0;
    const seen = new Set();

    pool.forEach((item) => {
      if (Array.isArray(item.problemIds) && item.problemIds.length) {
        item.problemIds.forEach((pid) => {
          if (seen.has(pid)) return;
          seen.add(pid);
          total += 1;
          if (solvedSet.has(pid)) solved += 1;
        });
      } else {
        total += Number(item.problemCount) || 0;
      }
    });

    const pct = total > 0 ? Math.round((solved / total) * 100) : 0;
    overallProgressText.textContent = `${solved} / ${total} Solved (${pct}%)`;
    overallProgressFill.style.width = `${pct}%`;
    const streak = S.getStreakCount();
    streakBadge.textContent = streak > 0 ? `${streak} Day Streak` : 'Start Streak';

    if (solvedSet.size > 0 && !progressMapLoaded) ensureProgressMap();
  };

  const wrapInSplitPane = (container, item, prefix, innerContent, { backLabel = 'All sheets', badgeText = '' } = {}) => {
    const pageUrl = `/prep/${encodeURIComponent(item.slug)}`;
    const fullShareUrl = `${window.location.origin}${pageUrl}`;
    const logoHtml = item.logoUrl
      ? `<img src="${S.escapeHtml(item.logoUrl)}" alt="${S.escapeHtml(item.companyName || item.title)}" onerror="this.parentElement.innerHTML='<span class=\\'jcard-logo-fallback\\'>${S.escapeHtml((item.companyName || item.title).slice(0, 2).toUpperCase())}</span>'" />`
      : `<span class="jcard-logo-fallback">${S.escapeHtml((item.companyName || item.title).slice(0, 2).toUpperCase())}</span>`;

    container.innerHTML = `
      <div class="pane-mobile-topbar">
        <button type="button" class="pane-back-btn" id="${prefix}CloseSheetBtn" aria-label="Back">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          <span>${S.escapeHtml(backLabel)}</span>
        </button>
        <div class="pane-head-actions">
          <button type="button" class="pane-icon-btn" data-copy-share="1" title="Copy link" aria-label="Copy link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
          </button>
          <a href="${pageUrl}" class="pane-icon-btn" title="Open full page" aria-label="Open full page">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          </a>
        </div>
      </div>
      <div class="pane-scroll-body" id="${prefix}ScrollBody">
        <div class="pane-head" style="margin-bottom:14px;">
          <div class="jcard-identity">
            <div class="jcard-logo pane-logo">${logoHtml}</div>
            <div>
              <div class="jcard-company">${S.escapeHtml(badgeText || item.companyName || 'Study Guide')}</div>
              <h2 class="pane-title">${S.escapeHtml(badgeText === 'Aptitude PYQs' ? (item.companyName || item.title) : item.title)}</h2>
            </div>
          </div>
          <div class="pane-head-actions pane-desktop-actions">
            <button type="button" class="pane-icon-btn" data-copy-share="1" title="Copy link" aria-label="Copy link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
            </button>
            <a href="${pageUrl}" class="pane-icon-btn" title="Open full page" aria-label="Open full page">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            </a>
          </div>
        </div>
        ${innerContent}
      </div>
    `;

    document.getElementById(`${prefix}CloseSheetBtn`)?.addEventListener('click', () => closeMobileSheet(true));
    container.querySelectorAll('[data-copy-share="1"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigator.clipboard.writeText(fullShareUrl).catch(() => {});
        btn.classList.add('copied');
        setTimeout(() => btn.classList.remove('copied'), 1200);
      });
    });
  };

  const mountInteractiveSheet = (container, item, { prefix, inSplitPane = false } = {}) => {
    attachIdsFromFullDoc(item);

    const hiringBanner =
      Array.isArray(item.matchingJobs) && item.matchingJobs.length
        ? `<div class="hiring-cross-banner"><div><strong style="font-size:0.88rem; color:var(--dark);">${S.escapeHtml(item.companyName)} is actively hiring on TechUpdates!</strong><div style="font-size:0.8rem; color:var(--muted);">Apply directly while you practice.</div></div><div class="hiring-cross-links">${item.matchingJobs.map((j) => `<a href="${S.escapeHtml(j.url)}" class="btn-orange" style="padding:7px 13px; font-size:0.8rem;"><span>${S.escapeHtml(j.title)}</span>${S.ARROW_RIGHT_SVG}</a>`).join('')}</div></div>`
        : '';

    if (item && (item.itemType === 'aptitude' || (Array.isArray(item.aptitudeQuestions) && item.aptitudeQuestions.length > 0))) {
      const inner = S.buildAptitudeMarkup(item, prefix, { defaultPatternOpen: false, hiringBanner });
      if (inSplitPane) wrapInSplitPane(container, item, prefix, inner, { backLabel: 'All companies', badgeText: 'Aptitude PYQs' });
      else container.innerHTML = inner;
      S.bindAptitudeInteractive(container, item, prefix, {
        scrollBody: document.getElementById(`${prefix}ScrollBody`),
        onProgressChange: () => { updateOverallProgress(); refreshCardProgressBadges(); }
      });
      return;
    }

    const problems = Array.isArray(item.problems) ? item.problems : [];
    const hasProblems = problems.length > 0;
    const isPatternWise = item.category === 'dsa-pattern-wise' || problems.some((p) => String(p.family || '').trim() && String(p.subtopic || '').trim());
    const guideHtml = S.renderMarkdown(item.content);

    const easyTotal = problems.filter((p) => p.difficulty === 'Easy').length;
    const medTotal = problems.filter((p) => p.difficulty === 'Medium').length;
    const hardTotal = problems.filter((p) => p.difficulty === 'Hard').length;

    const topicCounts = {};
    problems.forEach((p) => {
      (Array.isArray(p.topics) && p.topics.length ? p.topics : [p.topic || 'General']).forEach((t) => {
        const clean = String(t || '').trim();
        if (clean) topicCounts[clean] = (topicCounts[clean] || 0) + 1;
      });
    });

    const hasNum = Object.keys(topicCounts).some((t) => S.getLeadingPatternNum(t) !== null);
    const sortedTopics = (hasNum ? Object.entries(topicCounts).filter(([t]) => S.getLeadingPatternNum(t) !== null) : Object.entries(topicCounts)).sort((a, b) => {
      const numA = S.getLeadingPatternNum(a[0]);
      const numB = S.getLeadingPatternNum(b[0]);
      if (numA !== null && numB !== null) return numA - numB;
      if (numA !== null) return -1;
      if (numB !== null) return 1;
      return b[1] - a[1];
    });

    const statsCardHtml = hasProblems
      ? `<div class="stats-banner-card"><div class="diff-counts"><span class="c-easy">Easy <strong>${easyTotal}</strong></span><span class="c-medium">Medium <strong>${medTotal}</strong></span><span class="c-hard">Hard <strong>${hardTotal}</strong></span></div><div class="progress-inline-box"><div class="progress-top"><strong id="${prefix}ProgressText">0 / ${problems.length} Solved</strong><span class="streak-badge" id="${prefix}StreakBadge">${S.getStreakCount()} Day Streak</span></div><div class="progress-track"><div class="progress-fill" id="${prefix}ProgressFill"></div></div></div></div>`
      : '';

    const patternControlsHtml = isPatternWise
      ? `<div class="pattern-toolbar-actions"><button type="button" id="${prefix}ExpandAllBtn" class="pattern-ctrl-btn">Expand all</button><button type="button" id="${prefix}CollapseAllBtn" class="pattern-ctrl-btn">Collapse all</button></div>`
      : '';

    const filterAndListHtml = hasProblems
      ? `<div class="filter-panel-card"><div class="filter-row-top"><input type="text" id="${prefix}SearchInput" class="prep-search-input" placeholder="Search questions, e.g. Two Sum" autocomplete="off" /><div class="topics-dropdown-wrap"><button type="button" id="${prefix}TopicsBtn" class="btn-pill-outline"><span id="${prefix}TopicsLabel">Topics</span>${S.CHEVRON_DOWN_SVG}</button><div id="${prefix}TopicsMenu" class="topics-menu"><button type="button" class="topic-menu-item active" data-topic="All"><span>All Topics</span><span>${problems.length}</span></button>${
          isPatternWise
            ? S.buildPatternTree(problems).map((fam) => `<div class="topic-menu-group-label">${S.escapeHtml(fam.family)}</div>${fam.subs.map((sub) => `<button type="button" class="topic-menu-item" data-topic="${S.escapeHtml(sub.subtopic)}"><span>${S.escapeHtml(sub.subtopic)}</span><span>${sub.items.length}</span></button>`).join('')}`).join('')
            : sortedTopics.map(([topic, count]) => `<button type="button" class="topic-menu-item" data-topic="${S.escapeHtml(topic)}"><span>${S.escapeHtml(topic)}</span><span>${count}</span></button>`).join('')
        }</div></div><button type="button" id="${prefix}RandomBtn" class="btn-pill-outline" title="Open a random question">Random</button></div><div class="filter-row-bottom"><span class="filter-label">Difficulty</span><div class="pill-group" id="${prefix}DiffFilters"><button type="button" class="diff-tab-btn active" data-filter="All">All</button><button type="button" class="diff-tab-btn" data-filter="Easy">Easy</button><button type="button" class="diff-tab-btn" data-filter="Medium">Medium</button><button type="button" class="diff-tab-btn" data-filter="Hard">Hard</button><button type="button" class="diff-tab-btn" data-filter="Unsolved">Unsolved</button></div></div></div><div class="page-meta-row"><div class="page-meta-left"><span id="${prefix}PageInfo">Page 1 of 1</span><span>&middot;</span><span id="${prefix}FilteredCount">${problems.length} questions</span></div>${patternControlsHtml}</div><div class="${isPatternWise ? 'pattern-accordion-wrap' : 'questions-card'}" id="${prefix}QuestionsList"></div><div class="pagination-bar" id="${prefix}PaginationBar"></div>`
      : '';

    const innerContent = `${hiringBanner}${statsCardHtml}${filterAndListHtml}${guideHtml ? `<section class="guide-card">${guideHtml}</section>` : ''}`;

    if (inSplitPane) wrapInSplitPane(container, item, prefix, innerContent, { backLabel: 'All sheets' });
    else container.innerHTML = innerContent;

    S.bindCodeCopyButtons(container);
    if (!hasProblems) return;

    const listWrap = document.getElementById(`${prefix}QuestionsList`);
    const paginationBar = document.getElementById(`${prefix}PaginationBar`);
    const pageInfoText = document.getElementById(`${prefix}PageInfo`);
    const filteredCountText = document.getElementById(`${prefix}FilteredCount`);
    const probSearchInput = document.getElementById(`${prefix}SearchInput`);
    const topicsDropdownBtn = document.getElementById(`${prefix}TopicsBtn`);
    const topicsBtnLabel = document.getElementById(`${prefix}TopicsLabel`);
    const topicsMenu = document.getElementById(`${prefix}TopicsMenu`);
    const randomProbBtn = document.getElementById(`${prefix}RandomBtn`);
    const expandAllBtn = document.getElementById(`${prefix}ExpandAllBtn`);
    const collapseAllBtn = document.getElementById(`${prefix}CollapseAllBtn`);
    const sheetProgressText = document.getElementById(`${prefix}ProgressText`);
    const sheetProgressFill = document.getElementById(`${prefix}ProgressFill`);
    const detailStreakBadge = document.getElementById(`${prefix}StreakBadge`);
    const scrollBody = document.getElementById(`${prefix}ScrollBody`);

    const initialTree = S.buildPatternTree(problems);
    const accordionState = {
      openFamilies: new Set(initialTree[0] ? [initialTree[0].family] : []),
      openSubs: new Set(initialTree[0] && initialTree[0].subs[0] ? [`${initialTree[0].family}::${initialTree[0].subs[0].subtopic}`] : [])
    };

    let activeDiff = 'All';
    let activeTopic = 'All';
    let currentPage = 1;

    const updateProgressUI = () => {
      const solvedSet = S.getSolvedSet();
      const done = problems.filter((p) => solvedSet.has(p.pid)).length;
      const pct = Math.round((done / problems.length) * 100);
      sheetProgressText.textContent = `${done} / ${problems.length} Solved (${pct}%)`;
      sheetProgressFill.style.width = `${pct}%`;
      const streak = S.getStreakCount();
      detailStreakBadge.textContent = streak > 0 ? `${streak} Day Streak` : 'Start Streak';
      updateOverallProgress();
      refreshCardProgressBadges();
    };

    const getFilteredProblems = () => {
      const solvedSet = S.getSolvedSet();
      const q = (probSearchInput.value || '').trim().toLowerCase();
      return problems.filter((p) => {
        if (activeDiff === 'Unsolved' && solvedSet.has(p.pid)) return false;
        if (['Easy', 'Medium', 'Hard'].includes(activeDiff) && p.difficulty !== activeDiff) return false;
        if (activeTopic !== 'All') {
          const pTopics = Array.isArray(p.topics) && p.topics.length ? p.topics : [p.topic || 'General'];
          const sub = S.resolveProblemSubtopic(p);
          if (!pTopics.includes(activeTopic) && sub !== activeTopic) return false;
        }
        if (q) {
          const sub = S.resolveProblemSubtopic(p);
          const fam = S.resolveProblemFamily(p, sub);
          const hay = `${p.title} ${Array.isArray(p.topics) ? p.topics.join(' ') : p.topic || ''} ${fam} ${sub}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    };

    const autoExpandForActiveFilter = () => {
      if (!isPatternWise) return;
      if ((probSearchInput.value || '').trim() || activeDiff !== 'All' || activeTopic !== 'All') {
        const filteredTree = S.buildPatternTree(getFilteredProblems());
        accordionState.openFamilies = new Set(filteredTree.map((f) => f.family));
        accordionState.openSubs = new Set(filteredTree.flatMap((f) => f.subs.map((s) => `${f.family}::${s.subtopic}`)));
      } else {
        accordionState.openFamilies = new Set(initialTree[0] ? [initialTree[0].family] : []);
        accordionState.openSubs = new Set(initialTree[0] && initialTree[0].subs[0] ? [`${initialTree[0].family}::${initialTree[0].subs[0].subtopic}`] : []);
      }
    };

    const renderRows = () => {
      const solvedSet = S.getSolvedSet();
      const filtered = getFilteredProblems();

      if (isPatternWise) {
        const tree = S.buildPatternTree(filtered);
        const subCount = tree.reduce((acc, f) => acc + f.subs.length, 0);
        pageInfoText.textContent = `${tree.length} ${tree.length === 1 ? 'Pattern Group' : 'Pattern Groups'} · ${subCount} Sub-patterns`;
        filteredCountText.textContent = `${filtered.length} ${filtered.length === 1 ? 'question' : 'questions'}`;
        paginationBar.innerHTML = '';
        listWrap.innerHTML = filtered.length
          ? S.renderNestedAccordionRows(filtered, solvedSet, accordionState)
          : '<div class="questions-card" style="text-align:center; color:var(--muted); padding:28px;">No matching questions found.</div>';
        return;
      }

      const totalPages = Math.max(1, Math.ceil(filtered.length / S.PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      const startIdx = (currentPage - 1) * S.PAGE_SIZE;
      const pageItems = filtered.slice(startIdx, startIdx + S.PAGE_SIZE);

      pageInfoText.textContent = `Page ${currentPage} of ${totalPages}`;
      filteredCountText.textContent = `${filtered.length} ${filtered.length === 1 ? 'question' : 'questions'}`;

      if (!pageItems.length) {
        listWrap.innerHTML = '<div style="text-align:center; color:var(--muted); padding:28px;">No matching questions found.</div>';
        paginationBar.innerHTML = '';
        return;
      }

      listWrap.innerHTML = S.renderGroupedRows(pageItems, solvedSet);
      paginationBar.innerHTML = S.renderPaginationHtml(currentPage, totalPages);
    };

    listWrap.addEventListener('click', (e) => {
      const famTrig = e.target.closest('.pattern-fam-trigger');
      if (famTrig) {
        const famCard = famTrig.closest('.pattern-accordion-family');
        const famName = famCard?.dataset.fam;
        if (!famName) return;
        const nextOpen = !accordionState.openFamilies.has(famName);
        if (nextOpen) accordionState.openFamilies.add(famName);
        else accordionState.openFamilies.delete(famName);
        famCard.classList.toggle('is-open', nextOpen);
        famTrig.setAttribute('aria-expanded', String(nextOpen));
        return;
      }
      const subTrig = e.target.closest('.pattern-sub-trigger');
      if (subTrig) {
        const subCard = subTrig.closest('.pattern-accordion-sub');
        const subKey = subCard?.dataset.subKey;
        if (!subKey) return;
        const nextOpen = !accordionState.openSubs.has(subKey);
        if (nextOpen) accordionState.openSubs.add(subKey);
        else accordionState.openSubs.delete(subKey);
        subCard.classList.toggle('is-open', nextOpen);
        subTrig.setAttribute('aria-expanded', String(nextOpen));
      }
    });

    listWrap.addEventListener('change', (e) => {
      if (!e.target.classList.contains('circle-check')) return;
      const pid = e.target.getAttribute('data-pid');
      const solvedSet = S.getSolvedSet();
      if (e.target.checked) { solvedSet.add(pid); S.bumpStreak(); }
      else solvedSet.delete(pid);
      S.saveSolvedSet(solvedSet);
      updateProgressUI();
      renderRows();
    });

    expandAllBtn?.addEventListener('click', () => {
      const tree = S.buildPatternTree(getFilteredProblems());
      accordionState.openFamilies = new Set(tree.map((f) => f.family));
      accordionState.openSubs = new Set(tree.flatMap((f) => f.subs.map((s) => `${f.family}::${s.subtopic}`)));
      renderRows();
    });

    collapseAllBtn?.addEventListener('click', () => {
      accordionState.openFamilies.clear();
      accordionState.openSubs.clear();
      renderRows();
    });

    paginationBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-page]');
      if (!btn || btn.disabled) return;
      currentPage = Number(btn.getAttribute('data-page')) || 1;
      renderRows();
      if (scrollBody) scrollBody.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    container.querySelectorAll(`#${prefix}DiffFilters .diff-tab-btn`).forEach((btn) => {
      btn.addEventListener('click', () => {
        container.querySelectorAll(`#${prefix}DiffFilters .diff-tab-btn`).forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeDiff = btn.getAttribute('data-filter');
        currentPage = 1;
        autoExpandForActiveFilter();
        renderRows();
      });
    });

    topicsDropdownBtn.addEventListener('click', (e) => { e.stopPropagation(); topicsMenu.classList.toggle('open'); });
    topicsMenu.addEventListener('click', (e) => {
      const itemBtn = e.target.closest('[data-topic]');
      if (!itemBtn) return;
      topicsMenu.querySelectorAll('.topic-menu-item').forEach((b) => b.classList.remove('active'));
      itemBtn.classList.add('active');
      activeTopic = itemBtn.getAttribute('data-topic');
      topicsBtnLabel.textContent = activeTopic === 'All' ? 'Topics' : activeTopic;
      topicsDropdownBtn.classList.toggle('has-selection', activeTopic !== 'All');
      topicsMenu.classList.remove('open');
      currentPage = 1;
      autoExpandForActiveFilter();
      renderRows();
    });

    randomProbBtn.addEventListener('click', () => {
      const pool = getFilteredProblems().filter((p) => p.link);
      if (!pool.length) return alert('No practice links in current filter.');
      window.open(pool[Math.floor(Math.random() * pool.length)].link, '_blank', 'noopener,noreferrer');
    });

    probSearchInput.addEventListener('input', () => { currentPage = 1; autoExpandForActiveFilter(); renderRows(); });

    updateProgressUI();
    renderRows();
  };

  const loadSheetIntoPane = async (summaryItem) => {
    if (!prepDetailPane) return;
    const seq = ++paneSeq;
    if (!summaryItem) {
      prepDetailPane.innerHTML = '<div class="job-detail-placeholder"><strong>Select a sheet on the left</strong><span>Click any company or study guide to practice questions right here.</span></div>';
      return;
    }
    if (fullSheetCache.has(summaryItem.slug)) {
      mountInteractiveSheet(prepDetailPane, fullSheetCache.get(summaryItem.slug), { prefix: 'pane', inSplitPane: true });
      return;
    }
    prepDetailPane.innerHTML = '<div class="job-detail-placeholder"><strong>Loading sheet...</strong><span>Fetching questions and solutions.</span></div>';
    const fullDoc = await fetchSheetCached(summaryItem.slug);
    if (seq !== paneSeq) return;
    if (fullDoc) {
      mountInteractiveSheet(prepDetailPane, fullDoc, { prefix: 'pane', inSplitPane: true });
    } else {
      prepDetailPane.innerHTML = '<div class="job-detail-placeholder"><strong>Failed to load sheet</strong><span>Please try again or open the full page.</span></div>';
    }
  };

  const selectSheetCard = (slug, { openSheetOnMobile = true, pushHash = true } = {}) => {
    const item = allItems.find((i) => i.slug === slug);
    if (!item) return;
    selectedSlug = item.slug;
    prepGrid.querySelectorAll('.job-card-compact').forEach((card) => {
      card.classList.toggle('is-selected', card.getAttribute('data-prep-slug') === selectedSlug);
    });
    if (pushHash) {
      const nextHash = `#prep-${selectedSlug}`;
      if (window.location.hash !== nextHash) history.pushState({ prepSlug: selectedSlug }, '', nextHash);
    }
    loadSheetIntoPane(item);
    if (isMobileSplit() && openSheetOnMobile) setMobileSheetState(true);
  };

  const getOrderedGroups = () => {
    const grouped = new Map();
    categories.forEach((cat) => {
      const g = cat.group || 'Sheets';
      if (!grouped.has(g)) grouped.set(g, []);
      grouped.get(g).push(cat);
    });
    const preferred = sidebarGroups.length ? sidebarGroups.map((g) => g.name) : ['Sheets', 'Core CS & AI', 'System Design', 'Other'];
    const ordered = [];
    preferred.forEach((name) => {
      if (grouped.has(name) && grouped.get(name).length) { ordered.push({ name, items: grouped.get(name) }); grouped.delete(name); }
    });
    grouped.forEach((items, name) => { if (items.length) ordered.push({ name, items }); });
    return ordered;
  };

  const switchCategory = (nextCatSlug) => {
    activeCategory = nextCatSlug;
    searchInput.value = '';
    selectedSlug = null;
    closeMobileSheet(false);
    const catObj = categories.find((c) => c.slug === activeCategory);
    if (catObj) activeGroup = catObj.group || 'Sheets';
    else if (activeCategory === 'all') activeGroup = 'All';
    const nextUrl = activeCategory === 'company-dsa' ? '/prep' : `/prep?category=${encodeURIComponent(activeCategory)}`;
    window.history.replaceState({}, '', nextUrl);
    renderCategoryExplorer();
    updateOverallProgress();
    renderView();
  };

  const renderCategoryExplorer = () => {
    if (!prepCatBar) return;
    const groups = getOrderedGroups();
    if (!groups.length) { prepCatBar.innerHTML = ''; return; }
    if (activeGroup !== 'All' && !groups.some((g) => g.name === activeGroup)) {
      const currentCat = categories.find((c) => c.slug === activeCategory);
      activeGroup = currentCat ? currentCat.group || groups[0].name : groups[0].name;
    }
    const visibleCats = activeGroup === 'All' ? categories : (groups.find((g) => g.name === activeGroup)?.items || categories);
    const groupTabsHtml = [
      ...groups.map((g) => `<button type="button" class="prep-group-tab ${activeGroup === g.name ? 'active' : ''}" data-group="${S.escapeHtml(g.name)}">${S.escapeHtml(g.name)}</button>`),
      `<button type="button" class="prep-group-tab ${activeGroup === 'All' ? 'active' : ''}" data-group="All">All</button>`
    ].join('');
    const catPillsHtml = [
      ...visibleCats.map((c) => `<button type="button" class="prep-cat-pill ${activeCategory === c.slug ? 'active' : ''}" data-cat="${S.escapeHtml(c.slug)}"><span>${S.escapeHtml(c.name)}</span></button>`),
      activeGroup === 'All' ? `<button type="button" class="prep-cat-pill ${activeCategory === 'all' ? 'active' : ''}" data-cat="all"><span>All Prep Sheets</span></button>` : ''
    ].join('');

    prepCatBar.innerHTML = `<div class="prep-cat-group-row"><div class="prep-cat-groups">${groupTabsHtml}</div></div><div class="prep-cat-pills">${catPillsHtml}</div>`;

    prepCatBar.querySelectorAll('[data-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextGroup = btn.getAttribute('data-group');
        activeGroup = nextGroup;
        if (nextGroup === 'All') { renderCategoryExplorer(); return; }
        const grp = groups.find((g) => g.name === nextGroup);
        if (grp && grp.items.length && !grp.items.some((c) => c.slug === activeCategory)) { switchCategory(grp.items[0].slug); return; }
        renderCategoryExplorer();
      });
    });

    prepCatBar.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => switchCategory(btn.getAttribute('data-cat')));
    });
  };

  const buildCardHtml = (item, solvedSet, idx) => {
    const isSelected = item.slug === selectedSlug;
    const isAptitude = item.itemType === 'aptitude' || (Number(item.aptitudeCount) || 0) > 0;
    const logoHtml = item.logoUrl
      ? `<img src="${S.escapeHtml(item.logoUrl)}" alt="${S.escapeHtml(item.companyName || item.title)}" loading="lazy" onerror="this.parentElement.innerHTML='<span class=\\'jcard-logo-fallback\\'>${S.escapeHtml((item.companyName || item.title).slice(0, 2).toUpperCase())}</span>'" />`
      : `<span class="jcard-logo-fallback">${S.escapeHtml((item.companyName || item.title).slice(0, 2).toUpperCase())}</span>`;
    const countText = item.problemCount > 0 ? `${item.problemCount} Qs` : 'Guide';
    const cardTag = isAptitude ? 'Aptitude PYQs' : item.problemCount > 0 ? 'DSA Sheet' : 'Study Guide';
    const ctaText = isAptitude ? 'Practice PYQs' : item.problemCount > 0 ? 'Open Sheet' : 'Read Guide';
    const hiringBadge = item.isHiring ? '<span class="sidebar-pill-hiring">Hiring</span>' : '';
    let solvedCount = 0;
    if (Array.isArray(item.problemIds)) item.problemIds.forEach((pid) => { if (solvedSet.has(pid)) solvedCount += 1; });
    const progressLabel = item.problemCount > 0 && solvedCount > 0 ? `<span class="prep-card-mini-prog">${solvedCount}/${item.problemCount} Done</span>` : '';

    return `<article class="job-card-compact ${isSelected ? 'is-selected' : ''}" data-prep-slug="${S.escapeHtml(item.slug)}" style="animation-delay:${Math.min(idx * 18, 180)}ms;"><div class="jcard-head"><div class="jcard-identity"><div class="jcard-logo">${logoHtml}</div><div><div class="jcard-company">${S.escapeHtml(cardTag)}</div><h2 class="jcard-title">${S.escapeHtml(item.companyName || item.title)}</h2></div></div><div style="display:flex; align-items:center; gap:6px;">${hiringBadge}<span class="jcard-age">${S.escapeHtml(countText)}</span></div></div><p style="font-size:0.84rem; color:var(--muted); margin-top:9px; line-height:1.48;">${S.escapeHtml(item.summary || item.title)}</p><div class="jcard-actions"><span class="inline-arrow-link" style="font-size:0.83rem;"><span>${ctaText}</span>${S.ARROW_RIGHT_SVG}</span>${progressLabel}</div></article>`;
  };

  const renderView = async () => {
    const seq = ++renderSeq;
    const catObj = categories.find((c) => c.slug === activeCategory) || null;
    const isCoreCs = Boolean(catObj && catObj.group === 'Core CS & AI');
    applyCategorySeo(catObj);

    const solvedSet = S.getSolvedSet();
    const q = isCoreCs ? '' : (searchInput.value || '').trim().toLowerCase();
    const filtered = allItems.filter((item) => {
      const catMatch = q ? true : activeCategory === 'all' || item.category === activeCategory;
      const searchMatch = !q || `${item.title || ''} ${item.companyName || ''} ${item.summary || ''}`.toLowerCase().includes(q);
      return catMatch && searchMatch;
    });

    if (!q && activeCategory !== 'all' && filtered.length === 1) {
      const onlyItem = filtered[0];
      if (hubStatsCard) hubStatsCard.style.display = 'none';
      if (hubFilterCard) hubFilterCard.style.display = 'none';
      if (prepSplitWrap) prepSplitWrap.style.display = 'none';
      if (directSheetWrap) directSheetWrap.style.display = 'block';

      if (fullSheetCache.has(onlyItem.slug)) {
        mountInteractiveSheet(directSheetWrap, fullSheetCache.get(onlyItem.slug), { prefix: 'direct', inSplitPane: false });
        return;
      }
      directSheetWrap.innerHTML = '<div class="questions-card" style="padding:28px; text-align:center; color:var(--muted);">Loading content...</div>';
      const fullDoc = await fetchSheetCached(onlyItem.slug);
      if (seq !== renderSeq) return;
      if (fullDoc) {
        mountInteractiveSheet(directSheetWrap, fullDoc, { prefix: 'direct', inSplitPane: false });
        return;
      }
    }

    if (hubStatsCard) hubStatsCard.style.display = isCoreCs ? 'none' : '';
    if (hubFilterCard) hubFilterCard.style.display = isCoreCs ? 'none' : '';
    if (prepSplitWrap) prepSplitWrap.style.display = '';
    if (directSheetWrap) { directSheetWrap.style.display = 'none'; directSheetWrap.innerHTML = ''; }

    if (!isCoreCs && hubSheetCount) {
      const unit = activeCategory === 'company-aptitude' ? 'Companies' : filtered.length === 1 ? 'Sheet' : 'Sheets';
      hubSheetCount.textContent = `${filtered.length} ${unit} Available`;
    }

    if (!filtered.length) {
      prepGrid.innerHTML = `<div class="empty-feed-box"><p>${isCoreCs ? 'No Q&amp;A guides published in this category yet.' : 'No sheets published in this category yet.'}</p></div>`;
      loadSheetIntoPane(null);
      return;
    }

    if (!selectedSlug || !filtered.some((i) => i.slug === selectedSlug)) selectedSlug = filtered[0].slug;
    prepGrid.innerHTML = filtered.map((item, idx) => buildCardHtml(item, solvedSet, idx)).join('');
    if (!isMobileSplit() || mobileSheetOpen) {
      loadSheetIntoPane(filtered.find((i) => i.slug === selectedSlug) || filtered[0]);
      // Quietly prefetch the next card so switching sheets is instant
      if (filtered[1]) setTimeout(() => fetchSheetCached(filtered[1].slug), 500);
    }
  };

  prepGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.job-card-compact[data-prep-slug]');
    if (card) selectSheetCard(card.getAttribute('data-prep-slug'), { openSheetOnMobile: true, pushHash: true });
  });

  // Prefetch sheet JSON on hover or touchstart so clicking opens in 0ms
  const handleCardWarmup = (e) => {
    const card = e.target.closest('.job-card-compact[data-prep-slug]');
    if (!card) return;
    const slug = card.getAttribute('data-prep-slug');
    if (slug && !fullSheetCache.has(slug)) fetchSheetCached(slug);
  };
  prepGrid.addEventListener('pointerenter', handleCardWarmup, true);
  prepGrid.addEventListener('touchstart', handleCardWarmup, { passive: true });

  window.addEventListener('hashchange', () => {
    const match = window.location.hash.match(/^#prep-(.+)$/i);
    if (match) selectSheetCard(decodeURIComponent(match[1]), { openSheetOnMobile: true, pushHash: false });
    else if (mobileSheetOpen) setMobileSheetState(false);
  });

  window.addEventListener('resize', () => {
    if (!isMobileSplit() && mobileSheetOpen) setMobileSheetState(false);
    const activeItem = allItems.find((i) => i.slug === selectedSlug);
    if (activeItem && !isMobileSplit() && prepSplitWrap && prepSplitWrap.style.display !== 'none') loadSheetIntoPane(activeItem);
  });

  const hydrateAndRender = (cats, items, singleItem = null, groups = []) => {
    sidebarGroups = Array.isArray(groups) ? groups : [];
    categories = Array.isArray(cats) ? cats : [];
    allItems = Array.isArray(items) ? items : [];
    if (singleItem && singleItem.slug) {
      fullSheetCache.set(singleItem.slug, singleItem);
      attachIdsFromFullDoc(singleItem);
    }

    if (activeCategory !== 'all' && !categories.some((c) => c.slug === activeCategory) && categories.length) {
      activeCategory = categories[0].slug;
    }
    const activeCatObj = categories.find((c) => c.slug === activeCategory);
    activeGroup = activeCategory === 'all' ? 'All' : (activeCatObj?.group || 'Sheets');

    const hashMatch = window.location.hash.match(/^#prep-(.+)$/i);
    if (hashMatch) {
      const hashSlug = decodeURIComponent(hashMatch[1]);
      if (allItems.some((i) => i.slug === hashSlug)) selectedSlug = hashSlug;
    }

    renderCategoryExplorer();
    updateOverallProgress();
    renderView();

    if (hashMatch && isMobileSplit() && selectedSlug === decodeURIComponent(hashMatch[1])) {
      const target = allItems.find((i) => i.slug === selectedSlug);
      if (target) { loadSheetIntoPane(target); setMobileSheetState(true); }
    }
    document.documentElement.classList.remove('js-boot');
  };

  searchInput.addEventListener('input', renderView);
  window.addEventListener('pageshow', () => { if (allItems.length) { updateOverallProgress(); renderView(); } });

  const boot = window.__PREP_INITIAL_DATA__;
  if (boot && Array.isArray(boot.categories) && Array.isArray(boot.items)) {
    hydrateAndRender(boot.categories, boot.items, boot.singleItem || null, boot.groups || []);
    if (!Array.isArray(boot.groups) || !boot.groups.length) {
      fetch('/api/prep/groups').then((r) => (r.ok ? r.json() : [])).then((grps) => {
        if (Array.isArray(grps) && grps.length) { sidebarGroups = grps; renderCategoryExplorer(); }
      }).catch(() => {});
    }
  } else {
    Promise.all([fetch('/api/prep/categories'), fetch('/api/prep'), fetch('/api/prep/groups').catch(() => null)])
      .then(async ([catRes, itemsRes, grpRes]) => {
        hydrateAndRender(await catRes.json(), await itemsRes.json(), null, grpRes && grpRes.ok ? await grpRes.json() : []);
      })
      .catch(() => {
        prepGrid.innerHTML = '<div class="empty-feed-box"><p style="color:#dc2626;">Failed to load prep hub. Please refresh.</p></div>';
        document.documentElement.classList.remove('js-boot');
      });
  }
})();
