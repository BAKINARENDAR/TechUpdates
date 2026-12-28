(() => {
  const S = window.TUPrepShared;
  if (!S) return;

  const prepDetailCatBar = document.getElementById('prepDetailCatBar');
  const main = document.getElementById('prepDetailMain');

  const renderDetailSwitcher = (categories, activeCatSlug) => {
    if (!prepDetailCatBar || !Array.isArray(categories) || !categories.length) return;
    const grouped = new Map();
    categories.forEach((cat) => {
      const g = cat.group || 'Sheets';
      if (!grouped.has(g)) grouped.set(g, []);
      grouped.get(g).push(cat);
    });
    const orderedGroups = [];
    ['Sheets', 'Core CS & AI', 'System Design', 'Other'].forEach((name) => {
      if (grouped.has(name) && grouped.get(name).length) { orderedGroups.push({ name, items: grouped.get(name) }); grouped.delete(name); }
    });
    grouped.forEach((items, name) => { if (items.length) orderedGroups.push({ name, items }); });

    const activeCatObj = categories.find((c) => c.slug === activeCatSlug);
    let selectedGroup = activeCatObj ? activeCatObj.group || orderedGroups[0].name : orderedGroups[0].name;

    const drawBody = () => {
      const visibleCats = selectedGroup === 'All' ? categories : (orderedGroups.find((g) => g.name === selectedGroup)?.items || categories);
      const groupTabsHtml = [
        ...orderedGroups.map((g) => `<button type="button" class="prep-group-tab ${selectedGroup === g.name ? 'active' : ''}" data-sw-group="${S.escapeHtml(g.name)}">${S.escapeHtml(g.name)}</button>`),
        `<button type="button" class="prep-group-tab ${selectedGroup === 'All' ? 'active' : ''}" data-sw-group="All">All (${categories.length})</button>`
      ].join('');
      const pillsHtml = visibleCats.map((c) => {
        const href = c.slug === 'company-dsa' ? '/prep' : `/prep?category=${encodeURIComponent(c.slug)}`;
        return `<a href="${href}" class="prep-cat-pill ${activeCatSlug === c.slug ? 'active' : ''}"><span>${S.escapeHtml(c.name)}</span>${c.slug === 'company-aptitude' ? '<span class="prep-cat-pill-badge">New</span>' : ''}</a>`;
      }).join('');

      const bodyEl = prepDetailCatBar.querySelector('.prep-detail-switcher-body');
      if (!bodyEl) return;
      bodyEl.innerHTML = `<div class="prep-cat-group-row"><div class="prep-cat-groups">${groupTabsHtml}</div><a href="/" class="prep-cat-live-link">Live Tech Jobs &rarr;</a></div><div class="prep-cat-pills">${pillsHtml}</div>`;
      bodyEl.querySelectorAll('[data-sw-group]').forEach((btn) => {
        btn.addEventListener('click', () => { selectedGroup = btn.getAttribute('data-sw-group'); drawBody(); });
      });
    };

    const currentLabel = activeCatObj ? activeCatObj.name : 'Prep Hub';
    prepDetailCatBar.innerHTML = `<button type="button" class="prep-detail-switcher-head" aria-expanded="false"><span class="pattern-trig-left">${S.CHEVRON_SVG}<span>Switch Subject &middot; ${S.escapeHtml(currentLabel)}</span></span><span style="font-size:0.76rem; font-weight:600; color:var(--muted);">All Prep Topics</span></button><div class="prep-detail-switcher-body"></div>`;
    drawBody();

    const headBtn = prepDetailCatBar.querySelector('.prep-detail-switcher-head');
    headBtn?.addEventListener('click', () => {
      const open = prepDetailCatBar.classList.toggle('is-open');
      headBtn.setAttribute('aria-expanded', String(open));
    });
  };

  const renderDetail = (categories, item) => {
    const safeCats = Array.isArray(categories) ? categories : [];
    if (!item) {
      renderDetailSwitcher(safeCats, '');
      main.innerHTML = '<div class="guide-card"><p>Prep resource not found. <a href="/prep">Return to Prep Hub</a></p></div>';
      document.documentElement.classList.remove('js-boot');
      return;
    }

    renderDetailSwitcher(safeCats, item.category);
    document.title = item.title;

    const catObj = safeCats.find((c) => c.slug === item.category);
    const backLabel = item.category === 'company-dsa' ? 'All companies' : `All ${catObj ? catObj.name : 'Prep Sheets'}`;
    const backHref = item.category === 'company-dsa' ? '/prep' : `/prep?category=${encodeURIComponent(item.category)}`;

    const hiringBanner =
      Array.isArray(item.matchingJobs) && item.matchingJobs.length
        ? `<div class="hiring-cross-banner"><div><strong>${S.escapeHtml(item.companyName)} is actively hiring on TechUpdates!</strong><div style="font-size:0.84rem; color:var(--muted);">Apply directly to open roles while you practice.</div></div><div class="hiring-cross-links">${item.matchingJobs.map((j) => `<a href="${S.escapeHtml(j.url)}" class="btn-orange" style="padding:8px 14px; font-size:0.84rem;">${S.escapeHtml(j.title)} &rarr;</a>`).join('')}</div></div>`
        : '';

    if (item.itemType === 'aptitude' || (Array.isArray(item.aptitudeQuestions) && item.aptitudeQuestions.length > 0)) {
      main.innerHTML = `<a href="${backHref}" class="back-to-all">&larr; ${S.escapeHtml(backLabel)}</a><h1 class="prep-page-title">${S.escapeHtml(item.title)}</h1>${item.summary ? `<p class="prep-page-subtitle">${S.escapeHtml(item.summary)}</p>` : ''}${S.buildAptitudeMarkup(item, 'detail', { defaultPatternOpen: true, hiringBanner })}`;
      S.bindAptitudeInteractive(main, item, 'detail');
      document.documentElement.classList.remove('js-boot');
      return;
    }

    const problems = Array.isArray(item.problems) ? item.problems : [];
    const hasProblems = problems.length > 0;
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

    const displayHeading = item.companyName || item.title;
    const displaySub = hasProblems && item.companyName
      ? `${problems.length} coding questions asked in ${item.companyName} interviews.`
      : item.summary || (hasProblems ? `${problems.length} curated interview questions.` : '');

    const statsCardHtml = hasProblems
      ? `<div class="stats-banner-card"><div class="diff-counts"><span class="c-easy">Easy <strong>${easyTotal}</strong></span><span class="c-medium">Medium <strong>${medTotal}</strong></span><span class="c-hard">Hard <strong>${hardTotal}</strong></span></div><div class="progress-inline-box"><div class="progress-top"><strong id="sheetProgressText">0 / ${problems.length} Solved</strong><span class="streak-badge" id="detailStreakBadge">${S.getStreakCount()} Day Streak</span></div><div class="progress-track"><div class="progress-fill" id="sheetProgressFill"></div></div></div></div>`
      : '';

    const filterAndListHtml = hasProblems
      ? `<div class="filter-panel-card"><div class="filter-row-top"><input type="text" id="probSearchInput" class="prep-search-input" placeholder="Search questions, e.g. Two Sum" /><div class="topics-dropdown-wrap"><button type="button" id="topicsDropdownBtn" class="btn-pill-outline"><span id="topicsBtnLabel">Topics</span><span>&#9662;</span></button><div id="topicsMenu" class="topics-menu"><button type="button" class="topic-menu-item active" data-topic="All"><span>All Topics</span><span>${problems.length}</span></button>${sortedTopics.map(([topic, count]) => `<button type="button" class="topic-menu-item" data-topic="${S.escapeHtml(topic)}"><span>${S.escapeHtml(topic)}</span><span>${count}</span></button>`).join('')}</div></div><button type="button" id="randomProbBtn" class="btn-pill-outline" title="Open a random question">Random</button></div><div class="filter-row-bottom"><span class="filter-label">Difficulty</span><div class="pill-group" id="diffFilters"><button type="button" class="diff-tab-btn active" data-filter="All">All</button><button type="button" class="diff-tab-btn" data-filter="Easy">Easy</button><button type="button" class="diff-tab-btn" data-filter="Medium">Medium</button><button type="button" class="diff-tab-btn" data-filter="Hard">Hard</button><button type="button" class="diff-tab-btn" data-filter="Unsolved">Unsolved</button></div></div></div><div class="page-meta-row"><span id="pageInfoText">Page 1 of 1</span><span id="filteredCountText">${problems.length} questions</span></div><div class="questions-card" id="questionsListWrap"></div><div class="pagination-bar" id="paginationBar"></div>`
      : '';

    main.innerHTML = `<a href="${backHref}" class="back-to-all">&larr; ${S.escapeHtml(backLabel)}</a><h1 class="prep-page-title">${S.escapeHtml(displayHeading)}</h1>${displaySub ? `<p class="prep-page-subtitle">${S.escapeHtml(displaySub)}</p>` : ''}${hiringBanner}${statsCardHtml}${filterAndListHtml}${guideHtml ? `<section class="guide-card">${guideHtml}</section>` : ''}`;
    S.bindCodeCopyButtons(main);

    if (hasProblems) {
      const listWrap = document.getElementById('questionsListWrap');
      const paginationBar = document.getElementById('paginationBar');
      const pageInfoText = document.getElementById('pageInfoText');
      const filteredCountText = document.getElementById('filteredCountText');
      const probSearchInput = document.getElementById('probSearchInput');
      const topicsDropdownBtn = document.getElementById('topicsDropdownBtn');
      const topicsBtnLabel = document.getElementById('topicsBtnLabel');
      const topicsMenu = document.getElementById('topicsMenu');
      const randomProbBtn = document.getElementById('randomProbBtn');
      const sheetProgressText = document.getElementById('sheetProgressText');
      const sheetProgressFill = document.getElementById('sheetProgressFill');
      const detailStreakBadge = document.getElementById('detailStreakBadge');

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
      };

      const getFilteredProblems = () => {
        const solvedSet = S.getSolvedSet();
        const q = (probSearchInput.value || '').trim().toLowerCase();
        return problems.filter((p) => {
          if (activeDiff === 'Unsolved' && solvedSet.has(p.pid)) return false;
          if (['Easy', 'Medium', 'Hard'].includes(activeDiff) && p.difficulty !== activeDiff) return false;
          if (activeTopic !== 'All') {
            const pTopics = Array.isArray(p.topics) && p.topics.length ? p.topics : [p.topic || 'General'];
            if (!pTopics.includes(activeTopic)) return false;
          }
          if (q && !`${p.title} ${Array.isArray(p.topics) ? p.topics.join(' ') : p.topic || ''} ${p.family || ''} ${p.subtopic || ''}`.toLowerCase().includes(q)) return false;
          return true;
        });
      };

      const renderRows = () => {
        const solvedSet = S.getSolvedSet();
        const filtered = getFilteredProblems();
        const totalPages = Math.max(1, Math.ceil(filtered.length / S.PAGE_SIZE));
        if (currentPage > totalPages) currentPage = totalPages;
        const startIdx = (currentPage - 1) * S.PAGE_SIZE;
        const pageItems = filtered.slice(startIdx, startIdx + S.PAGE_SIZE);

        pageInfoText.textContent = `Page ${currentPage} of ${totalPages}`;
        filteredCountText.textContent = `${filtered.length} ${filtered.length === 1 ? 'question' : 'questions'}`;

        if (!pageItems.length) {
          listWrap.innerHTML = '<div style="text-align:center; color:var(--muted); padding:32px;">No matching questions found.</div>';
          paginationBar.innerHTML = '';
          return;
        }
        listWrap.innerHTML = S.renderGroupedRows(pageItems, solvedSet);
        if (totalPages <= 1) { paginationBar.innerHTML = ''; return; }
        const btns = [`<button type="button" class="page-btn" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>&lsaquo; Previous</button>`];
        S.buildPageRange(currentPage, totalPages).forEach((p) => {
          btns.push(p === '...' ? '<span class="page-ellipsis">...</span>' : `<button type="button" class="page-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`);
        });
        btns.push(`<button type="button" class="page-btn" data-page="${currentPage + 1}" ${currentPage === totalPages ? 'disabled' : ''}>Next &rsaquo;</button>`);
        paginationBar.innerHTML = btns.join('');
      };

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

      paginationBar.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-page]');
        if (!btn || btn.disabled) return;
        currentPage = Number(btn.getAttribute('data-page')) || 1;
        renderRows();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      document.querySelectorAll('#diffFilters .diff-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#diffFilters .diff-tab-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          activeDiff = btn.getAttribute('data-filter');
          currentPage = 1;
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
        renderRows();
      });

      randomProbBtn.addEventListener('click', () => {
        const pool = getFilteredProblems().filter((p) => p.link);
        if (!pool.length) return alert('No practice links in current filter.');
        window.open(pool[Math.floor(Math.random() * pool.length)].link, '_blank', 'noopener,noreferrer');
      });

      probSearchInput.addEventListener('input', () => { currentPage = 1; renderRows(); });
      updateProgressUI();
      renderRows();
    }

    document.documentElement.classList.remove('js-boot');
  };

  const boot = window.__PREP_INITIAL_DATA__;
  if (boot && Array.isArray(boot.categories)) {
    renderDetail(boot.categories, boot.item);
  } else {
    const slugMatch = window.location.pathname.match(/\/prep\/([^/?#]+)/i);
    const slug = slugMatch ? decodeURIComponent(slugMatch[1]) : '';
    if (!slug) { renderDetail([], null); return; }
    Promise.all([fetch('/api/prep/categories'), fetch(`/api/prep/${encodeURIComponent(slug)}`)])
      .then(async ([catRes, itemRes]) => {
        renderDetail(catRes.ok ? await catRes.json() : [], itemRes.ok ? await itemRes.json() : null);
      })
      .catch(() => renderDetail([], null));
  }
})();
