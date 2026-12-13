(() => {
  const prepApp = document.getElementById('prepApp');
  const closeSidebarBtn = document.getElementById('closeSidebarBtn');
  const openSidebarBtn = document.getElementById('openSidebarBtn');
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');
  const dynamicSidebarNav = document.getElementById('dynamicSidebarNav');
  const main = document.getElementById('prepDetailMain');

  if (!document.getElementById('qaGuideDynamicStyles')) {
    const styleEl = document.createElement('style');
    styleEl.id = 'qaGuideDynamicStyles';
    styleEl.textContent = `
      .guide-card { line-height: 1.75; color: #1f2937; }
      .guide-card h2 { font-size: 1.32rem; font-weight: 800; color: #0f172a; margin: 28px 0 12px; padding-bottom: 6px; border-bottom: 1px solid #e2e8f0; }
      .guide-card h2:first-child { margin-top: 0; }
      .guide-card h3.qa-question { font-size: 1.08rem; font-weight: 800; color: #0f172a; margin: 24px 0 10px; }
      .guide-card h4.qa-subhead { font-size: 0.98rem; font-weight: 700; color: #1e293b; margin: 16px 0 6px; }
      .guide-card p { margin: 0 0 14px; }
      .guide-card ul, .guide-card ol { margin: 8px 0 16px 22px; }
      .guide-card li { margin-bottom: 6px; }
      .guide-card figure.qa-diagram { margin: 22px 0; padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; text-align: center; }
      .guide-card figure.qa-diagram img { max-width: 100%; height: auto; border-radius: 6px; display: inline-block; }
      .guide-card .qa-example-box { margin: 12px 0 16px; padding: 12px 15px; background: #f8fafc; border-left: 3px solid #1d5ba7; border-radius: 0 8px 8px 0; }
    `;
    document.head.appendChild(styleEl);
  }

  const SOLVED_KEY = 'techupdates_prep_solved_v1';
  const STREAK_KEY = 'techupdates_prep_streak_v1';
  const PAGE_SIZE = 20;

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

  const getLeadingPatternNum = (label) => {
    const m = String(label || '').trim().match(/^(\d+)\.\s+/);
    return m ? Number(m[1]) : null;
  };

  const LEETCODE_SVG = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.94-.207a1.384 1.384 0 0 0-.207-1.943l-3.5-2.831c-.8-.647-1.766-1.045-2.774-1.202l2.015-2.158A1.384 1.384 0 0 0 13.483 0z" fill="#FFA116"/>
      <path d="M10.172 13.09a1.26 1.26 0 0 0 0 2.52h8.625a1.26 1.26 0 0 0 0-2.52h-8.625z" fill="#1F2937"/>
    </svg>
  `;

  const EXTERNAL_SVG = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1d5ba7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
      <polyline points="15 3 21 3 21 9"></polyline>
      <line x1="10" y1="14" x2="21" y2="3"></line>
    </svg>
  `;

  const getTodayKey = () =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());

  const getSolvedSet = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(SOLVED_KEY) || '[]');
      return new Set(Array.isArray(raw) ? raw : []);
    } catch {
      return new Set();
    }
  };

  const saveSolvedSet = (set) => {
    localStorage.setItem(SOLVED_KEY, JSON.stringify([...set]));
  };

  const bumpStreak = () => {
    const today = getTodayKey();
    try {
      const prev = JSON.parse(localStorage.getItem(STREAK_KEY) || '{}');
      if (prev.lastDate === today) return prev.count || 1;
      const yesterday = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date(Date.now() - 86400000));
      const count = prev.lastDate === yesterday ? (Number(prev.count) || 0) + 1 : 1;
      localStorage.setItem(STREAK_KEY, JSON.stringify({ lastDate: today, count }));
      return count;
    } catch {
      localStorage.setItem(STREAK_KEY, JSON.stringify({ lastDate: today, count: 1 }));
      return 1;
    }
  };

  const getStreakCount = () => {
    try {
      return Number(JSON.parse(localStorage.getItem(STREAK_KEY) || '{}').count) || 0;
    } catch {
      return 0;
    }
  };

  const isStructuralLine = (line) => {
    if (!line) return true;
    if (/^__(?:CODEBLOCK|IMGBLOCK)_\d+__$/.test(line)) return true;
    if (/^#{1,4}\s+/.test(line)) return true;
    if (/^\|.+\|$/.test(line)) return true;
    if (/^(?:[-*•▪▸►➤]|&gt;)\s+/.test(line)) return true;
    if (/^\d+\.\s+/.test(line)) return true;
    if (/^(?:Q\d+[\.\):]|Question\s*\d*[:\.\)])\s+/i.test(line)) return true;
    if (/^(?:Ans(?:wer)?|Example)\s*[:\.\-]?\s*/i.test(line)) return true;
    if (line.endsWith('?') && line.length <= 150) return true;
    if (line.endsWith(':') && line.length <= 85 && !/[.!?]/.test(line.slice(0, -1))) return true;
    if (
      line.length <= 65 &&
      !/[.!?,;]$/.test(line) &&
      /^[A-Z0-9]/.test(line) &&
      line.split(/\s+/).length <= 8
    ) {
      return true;
    }
    return false;
  };

  const renderMarkdown = (md) => {
    if (!md || !md.trim()) return '';
    const codeBlocks = [];
    const imgBlocks = [];

    let safe = escapeHtml(md).replace(/```([a-zA-Z0-9+#-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push(`<pre><code class="lang-${lang}">${code.trimEnd()}</code></pre>`);
      return `\n__CODEBLOCK_${idx}__\n`;
    });

    safe = safe.replace(/!\[([^\]]*)\]\(\s*((?:https?:\/\/|\/)[^)\s]+)\s*\)/g, (_, alt, src) => {
      const idx = imgBlocks.length;
      const cleanAlt = alt.trim() || 'Study Diagram';
      imgBlocks.push(
        `<figure class="qa-diagram"><img src="${src}" alt="${cleanAlt}" loading="lazy" /></figure>`
      );
      return `\n__IMGBLOCK_${idx}__\n`;
    });

    const formatInline = (text) =>
      text
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(
          /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
          '<a href="$2" target="_blank" rel="noopener noreferrer" style="color:#1d5ba7; text-decoration:underline;">$1</a>'
        );

    const rawLines = safe.split(/\r?\n/);
    const lines = [];
    for (let i = 0; i < rawLines.length; i++) {
      const cur = rawLines[i].trim();
      if (!cur) {
        lines.push('');
        continue;
      }
      if (isStructuralLine(cur)) {
        lines.push(cur);
        continue;
      }
      let merged = cur;
      while (i + 1 < rawLines.length) {
        const nxt = rawLines[i + 1].trim();
        if (!nxt || isStructuralLine(nxt)) break;
        if (/[.!?]$/.test(merged) && /^[A-Z]/.test(nxt) && merged.length > 90) break;
        merged += merged.endsWith('-') ? nxt : ` ${nxt}`;
        i += 1;
      }
      lines.push(merged);
    }

    const out = [];
    let inUl = false;
    let inOl = false;
    let tableRows = [];

    const closeLists = () => {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
    };

    const flushTable = () => {
      if (!tableRows.length) return;
      const parsed = tableRows.map((r) =>
        r.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
      );
      const hasDivider = parsed.length > 1 && parsed[1].every((c) => /^:?-{3,}:?$/.test(c));
      const headCells = parsed[0];
      const bodyRows = hasDivider ? parsed.slice(2) : parsed.slice(1);

      let tbl = '<div style="overflow-x:auto; margin:16px 0;"><table style="width:100%; border-collapse:collapse; font-size:0.9rem;">';
      tbl += '<thead><tr>' + headCells.map((c) => `<th style="text-align:left; padding:9px 12px; background:#f1f5f9; border:1px solid #e2e8f0; font-weight:700;">${formatInline(c)}</th>`).join('') + '</tr></thead>';
      if (bodyRows.length) {
        tbl += '<tbody>' + bodyRows.map((row) => '<tr>' + row.map((c) => `<td style="padding:8px 12px; border:1px solid #e2e8f0; vertical-align:top;">${formatInline(c)}</td>`).join('') + '</tr>').join('') + '</tbody>';
      }
      tbl += '</table></div>';
      out.push(tbl);
      tableRows = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) {
        closeLists();
        flushTable();
        continue;
      }
      if (/^\|.+\|$/.test(line)) {
        closeLists();
        tableRows.push(line);
        continue;
      }
      flushTable();

      if (/^__(?:CODEBLOCK|IMGBLOCK)_\d+__$/.test(line)) {
        closeLists();
        out.push(line);
      } else if (line.startsWith('#### ')) {
        closeLists();
        out.push(`<h4 class="qa-subhead">${formatInline(line.slice(5))}</h4>`);
      } else if (line.startsWith('### ')) {
        closeLists();
        out.push(`<h3 class="qa-question">${formatInline(line.slice(4))}</h3>`);
      } else if (line.startsWith('## ')) {
        closeLists();
        out.push(`<h2>${formatInline(line.slice(3))}</h2>`);
      } else if (line.startsWith('# ')) {
        closeLists();
        out.push(`<h2>${formatInline(line.slice(2))}</h2>`);
      } else if (
        /^(?:Q\d+[\.\):]|Question\s*\d*[:\.\)])\s+/i.test(line) ||
        (line.endsWith('?') && line.length <= 150)
      ) {
        closeLists();
        out.push(`<h3 class="qa-question">${formatInline(line)}</h3>`);
      } else if (/^(?:Ans(?:wer)?)\s*[:\.\-]\s+/i.test(line)) {
        closeLists();
        const ansBody = line.replace(/^(?:Ans(?:wer)?)\s*[:\.\-]\s+/i, '');
        out.push(`<p><strong>Answer:</strong> ${formatInline(ansBody)}</p>`);
      } else if (/^Example\s*[:\-]?\s*$/i.test(line)) {
        closeLists();
        const nextLine = i + 1 < lines.length ? lines[i + 1] : '';
        if (nextLine && !isStructuralLine(nextLine)) {
          out.push(`<div class="qa-example-box"><strong>Example:</strong> ${formatInline(nextLine)}</div>`);
          i += 1;
        } else {
          out.push('<p><strong>Example:</strong></p>');
        }
      } else if (/^Example\s*[:\-]\s+/i.test(line)) {
        closeLists();
        const exBody = line.replace(/^Example\s*[:\-]\s+/i, '');
        out.push(`<div class="qa-example-box"><strong>Example:</strong> ${formatInline(exBody)}</div>`);
      } else if (/^Example\s+[A-Z]/.test(line)) {
        closeLists();
        const exBody = line.replace(/^Example\s+/, '');
        out.push(`<div class="qa-example-box"><strong>Example:</strong> ${formatInline(exBody)}</div>`);
      } else if (line.startsWith('&gt; ')) {
        closeLists();
        out.push(`<blockquote>${formatInline(line.slice(5))}</blockquote>`);
      } else if (/^[-*•▪▸►➤]\s+/.test(line)) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (!inUl) { out.push('<ul>'); inUl = true; }
        out.push(`<li>${formatInline(line.replace(/^[-*•▪▸►➤]\s+/, ''))}</li>`);
      } else if (/^\d+\.\s+/.test(line)) {
        const rest = line.replace(/^\d+\.\s+/, '');
        if (rest.length <= 65 && !/[.!?]$/.test(rest)) {
          closeLists();
          out.push(`<h4 class="qa-subhead">${formatInline(line)}</h4>`);
        } else {
          if (inUl) { out.push('</ul>'); inUl = false; }
          if (!inOl) { out.push('<ol>'); inOl = true; }
          out.push(`<li>${formatInline(rest)}</li>`);
        }
      } else if (line.endsWith(':') && line.length <= 85 && !/[.!?]/.test(line.slice(0, -1))) {
        closeLists();
        out.push(`<h4 class="qa-subhead">${formatInline(line)}</h4>`);
      } else if (
        line.length <= 65 &&
        !/[.!?,;]$/.test(line) &&
        /^[A-Z]/.test(line) &&
        line.split(/\s+/).length <= 8
      ) {
        closeLists();
        out.push(`<h2>${formatInline(line)}</h2>`);
      } else {
        closeLists();
        out.push(`<p>${formatInline(line)}</p>`);
      }
    }
    closeLists();
    flushTable();
    return out
      .join('\n')
      .replace(/__CODEBLOCK_(\d+)__/g, (_, i) => codeBlocks[Number(i)] || '')
      .replace(/__IMGBLOCK_(\d+)__/g, (_, i) => imgBlocks[Number(i)] || '');
  };

  const renderSidebar = (categories, activeCatSlug) => {
    const grouped = {};
    categories.forEach((cat) => {
      const g = cat.group || 'Sheets';
      if (!grouped[g]) grouped[g] = [];
      grouped[g].push(cat);
    });

    const htmlParts = [];
    ['Sheets', 'Core CS & AI', 'Other'].forEach((gName) => {
      const list = grouped[gName];
      if (!list || !list.length) return;
      htmlParts.push(`
        <div class="sidebar-group">
          <div class="sidebar-label">${escapeHtml(gName)}</div>
          ${list
            .map(
              (c) => `
              <a href="/prep?category=${encodeURIComponent(c.slug)}" class="sidebar-link ${activeCatSlug === c.slug ? 'active' : ''}">
                <span>${escapeHtml(c.name)}</span>
              </a>
            `
            )
            .join('')}
        </div>
      `);
    });

    htmlParts.push(`
      <div class="sidebar-group">
        <div class="sidebar-label">Explore</div>
        <a href="/prep?category=all" class="sidebar-link"><span>All Prep Sheets</span></a>
      </div>
    `);

    dynamicSidebarNav.innerHTML = htmlParts.join('');
  };

  const buildPageRange = (current, total) => {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const pages = [1];
    if (current > 3) pages.push('...');
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (current < total - 2) pages.push('...');
    pages.push(total);
    return pages;
  };

  const renderSingleRow = (p, solvedSet) => {
    const checked = solvedSet.has(p.pid);
    const hasLink = Boolean(p.link);
    const isLeetCode = /leetcode\.com/i.test(p.link || '');
    const solveControls = hasLink
      ? `
        <a href="${escapeHtml(p.link)}" target="_blank" rel="noopener noreferrer" class="btn-solve-pill">Solve</a>
        <a href="${escapeHtml(p.link)}" target="_blank" rel="noopener noreferrer" class="platform-icon-link" title="${isLeetCode ? 'Open on LeetCode' : 'Open Problem'}">
          ${isLeetCode ? LEETCODE_SVG : EXTERNAL_SVG}
        </a>
      `
      : '<span style="color:#9ca3af; font-size:0.84rem;">Conceptual</span>';

    return `
      <div class="question-row ${checked ? 'is-solved' : ''}">
        <div class="question-left">
          <input type="checkbox" class="circle-check" data-pid="${escapeHtml(p.pid)}" ${checked ? 'checked' : ''} aria-label="Mark ${escapeHtml(p.title)} solved" />
          <span class="question-title">${escapeHtml(p.title)}</span>
        </div>
        <div class="question-right">
          <span class="diff-text diff-text-${escapeHtml(p.difficulty)}">${escapeHtml(p.difficulty)}</span>
          ${solveControls}
        </div>
      </div>
    `;
  };

  const renderGroupedRows = (pageItems, solvedSet) => {
    const hasHierarchy = pageItems.some((p) => p.family || p.subtopic);
    if (!hasHierarchy) {
      return pageItems.map((p) => renderSingleRow(p, solvedSet)).join('');
    }

    const groups = [];
    const familyMap = new Map();

    pageItems.forEach((p) => {
      const famName = p.family || 'DSA Patterns';
      const subName = p.subtopic || p.topic || 'General';

      if (!familyMap.has(famName)) {
        const famObj = { family: famName, subMap: new Map(), subs: [] };
        familyMap.set(famName, famObj);
        groups.push(famObj);
      }
      const famObj = familyMap.get(famName);

      if (!famObj.subMap.has(subName)) {
        const subObj = { subtopic: subName, items: [] };
        famObj.subMap.set(subName, subObj);
        famObj.subs.push(subObj);
      }
      famObj.subMap.get(subName).items.push(p);
    });

    return groups
      .map(
        (g) => `
        <div class="pattern-family-block">
          <div class="pattern-family-heading">${escapeHtml(g.family)}</div>
          ${g.subs
            .map(
              (s) => `
              <div class="pattern-subtopic-block">
                <div class="pattern-subtopic-heading">${escapeHtml(s.subtopic)}</div>
                ${s.items.map((p) => renderSingleRow(p, solvedSet)).join('')}
              </div>
            `
            )
            .join('')}
        </div>
      `
      )
      .join('');
  };

  const renderDetail = (categories, item) => {
    const safeCats = Array.isArray(categories) ? categories : [];

    if (!item) {
      renderSidebar(safeCats, '');
      main.innerHTML =
        '<div class="guide-card"><p>Prep resource not found. <a href="/prep" style="color:#1d5ba7; text-decoration:underline;">Return to Prep Hub</a></p></div>';
      document.documentElement.classList.remove('js-boot');
      return;
    }

    renderSidebar(safeCats, item.category);
    document.title = `${item.title} | TechUpdates Prep Hub`;

    const catObj = safeCats.find((c) => c.slug === item.category);
    const backLabel =
      item.category === 'company-dsa'
        ? 'All companies'
        : `All ${catObj ? catObj.name : 'Prep Sheets'}`;
    const backHref =
      item.category === 'company-dsa' ? '/prep' : `/prep?category=${encodeURIComponent(item.category)}`;

    const problems = Array.isArray(item.problems) ? item.problems : [];
    const hasProblems = problems.length > 0;
    const guideHtml = renderMarkdown(item.content);

    const easyTotal = problems.filter((p) => p.difficulty === 'Easy').length;
    const medTotal = problems.filter((p) => p.difficulty === 'Medium').length;
    const hardTotal = problems.filter((p) => p.difficulty === 'Hard').length;

    const topicCounts = {};
    problems.forEach((p) => {
      const list = Array.isArray(p.topics) && p.topics.length ? p.topics : [p.topic || 'General'];
      list.forEach((t) => {
        const clean = String(t || '').trim();
        if (!clean) return;
        topicCounts[clean] = (topicCounts[clean] || 0) + 1;
      });
    });

    const hasNumberedPatterns = Object.keys(topicCounts).some((t) => getLeadingPatternNum(t) !== null);
    const filteredTopicEntries = hasNumberedPatterns
      ? Object.entries(topicCounts).filter(([t]) => getLeadingPatternNum(t) !== null)
      : Object.entries(topicCounts);

    const sortedTopics = filteredTopicEntries.sort((a, b) => {
      const numA = getLeadingPatternNum(a[0]);
      const numB = getLeadingPatternNum(b[0]);
      if (numA !== null && numB !== null) return numA - numB;
      if (numA !== null) return -1;
      if (numB !== null) return 1;
      return b[1] - a[1];
    });

    const displayHeading = item.companyName || item.title;
    const displaySub =
      hasProblems && item.companyName
        ? `${problems.length} coding questions asked in ${item.companyName} interviews.`
        : item.summary || (hasProblems ? `${problems.length} curated interview questions.` : '');

    const hiringBanner =
      Array.isArray(item.matchingJobs) && item.matchingJobs.length
        ? `
          <div class="hiring-cross-banner">
            <div>
              <strong>${escapeHtml(item.companyName)} is actively hiring on TechUpdates!</strong>
              <div style="font-size:0.84rem; color:#4b5563;">Apply directly to open roles while you practice.</div>
            </div>
            <div class="hiring-cross-links">
              ${item.matchingJobs
                .map(
                  (j) =>
                    `<a href="${escapeHtml(j.url)}" class="btn-orange" style="padding:8px 14px; font-size:0.84rem;">${escapeHtml(j.title)} &rarr;</a>`
                )
                .join('')}
            </div>
          </div>
        `
        : '';

    const statsCardHtml = hasProblems
      ? `
        <div class="stats-banner-card">
          <div class="diff-counts">
            <span class="c-easy">Easy <strong>${easyTotal}</strong></span>
            <span class="c-medium">Medium <strong>${medTotal}</strong></span>
            <span class="c-hard">Hard <strong>${hardTotal}</strong></span>
          </div>
          <div class="progress-inline-box">
            <div class="progress-top">
              <strong id="sheetProgressText">0 / ${problems.length} Solved</strong>
              <span class="streak-badge" id="detailStreakBadge">${getStreakCount()} Day Streak</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" id="sheetProgressFill"></div>
            </div>
          </div>
        </div>
      `
      : '';

    const filterAndListHtml = hasProblems
      ? `
        <div class="filter-panel-card">
          <div class="filter-row-top">
            <input
              type="text"
              id="probSearchInput"
              class="prep-search-input"
              placeholder="Search questions, e.g. Two Sum"
            />

            <div class="topics-dropdown-wrap">
              <button type="button" id="topicsDropdownBtn" class="btn-pill-outline">
                <span id="topicsBtnLabel">Topics</span>
                <span>&#9662;</span>
              </button>
              <div id="topicsMenu" class="topics-menu">
                <button type="button" class="topic-menu-item active" data-topic="All">
                  <span>All Topics</span>
                  <span>${problems.length}</span>
                </button>
                ${sortedTopics
                  .map(
                    ([topic, count]) => `
                    <button type="button" class="topic-menu-item" data-topic="${escapeHtml(topic)}">
                      <span>${escapeHtml(topic)}</span>
                      <span>${count}</span>
                    </button>
                  `
                  )
                  .join('')}
              </div>
            </div>

            <button type="button" id="randomProbBtn" class="btn-pill-outline" title="Open a random question">
              Random
            </button>
          </div>

          <div class="filter-row-bottom">
            <span class="filter-label">Difficulty</span>
            <div class="pill-group" id="diffFilters">
              <button type="button" class="diff-tab-btn active" data-filter="All">All</button>
              <button type="button" class="diff-tab-btn" data-filter="Easy">Easy</button>
              <button type="button" class="diff-tab-btn" data-filter="Medium">Medium</button>
              <button type="button" class="diff-tab-btn" data-filter="Hard">Hard</button>
              <button type="button" class="diff-tab-btn" data-filter="Unsolved">Unsolved</button>
            </div>
          </div>
        </div>

        <div class="page-meta-row">
          <span id="pageInfoText">Page 1 of 1</span>
          <span id="filteredCountText">${problems.length} questions</span>
        </div>

        <div class="questions-card" id="questionsListWrap"></div>
        <div class="pagination-bar" id="paginationBar"></div>
      `
      : '';

    const guideSectionHtml = guideHtml ? `<section class="guide-card">${guideHtml}</section>` : '';

    main.innerHTML = `
      <a href="${backHref}" class="back-to-all">&larr; ${escapeHtml(backLabel)}</a>
      <h1 class="prep-page-title">${escapeHtml(displayHeading)}</h1>
      ${displaySub ? `<p class="prep-page-subtitle">${escapeHtml(displaySub)}</p>` : ''}

      ${hiringBanner}
      ${statsCardHtml}
      ${filterAndListHtml}
      ${guideSectionHtml}
    `;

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
        const solvedSet = getSolvedSet();
        const done = problems.filter((p) => solvedSet.has(p.pid)).length;
        const pct = Math.round((done / problems.length) * 100);
        sheetProgressText.textContent = `${done} / ${problems.length} Solved (${pct}%)`;
        sheetProgressFill.style.width = `${pct}%`;
        const streak = getStreakCount();
        detailStreakBadge.textContent = streak > 0 ? `${streak} Day Streak` : 'Start Streak';
      };

      const getFilteredProblems = () => {
        const solvedSet = getSolvedSet();
        const q = (probSearchInput.value || '').trim().toLowerCase();

        return problems.filter((p) => {
          const isSolved = solvedSet.has(p.pid);
          if (activeDiff === 'Unsolved' && isSolved) return false;
          if (['Easy', 'Medium', 'Hard'].includes(activeDiff) && p.difficulty !== activeDiff) {
            return false;
          }
          if (activeTopic !== 'All') {
            const pTopics = Array.isArray(p.topics) && p.topics.length ? p.topics : [p.topic || 'General'];
            if (!pTopics.includes(activeTopic)) return false;
          }
          if (q) {
            const pTopics = Array.isArray(p.topics) ? p.topics.join(' ') : p.topic || '';
            const hay = `${p.title} ${pTopics} ${p.family || ''} ${p.subtopic || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
      };

      const renderPagination = (totalPages) => {
        if (totalPages <= 1) {
          paginationBar.innerHTML = '';
          return;
        }

        const range = buildPageRange(currentPage, totalPages);
        const btns = [];

        btns.push(
          `<button type="button" class="page-btn" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>&lsaquo; Previous</button>`
        );

        range.forEach((p) => {
          if (p === '...') {
            btns.push('<span class="page-ellipsis">...</span>');
          } else {
            btns.push(
              `<button type="button" class="page-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`
            );
          }
        });

        btns.push(
          `<button type="button" class="page-btn" data-page="${currentPage + 1}" ${currentPage === totalPages ? 'disabled' : ''}>Next &rsaquo;</button>`
        );

        paginationBar.innerHTML = btns.join('');
      };

      const renderRows = () => {
        const solvedSet = getSolvedSet();
        const filtered = getFilteredProblems();
        const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
        if (currentPage > totalPages) currentPage = totalPages;

        const startIdx = (currentPage - 1) * PAGE_SIZE;
        const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

        pageInfoText.textContent = `Page ${currentPage} of ${totalPages}`;
        filteredCountText.textContent = `${filtered.length} ${filtered.length === 1 ? 'question' : 'questions'}`;

        if (!pageItems.length) {
          listWrap.innerHTML =
            '<div style="text-align:center; color:#6b7280; padding:32px;">No matching questions found.</div>';
          paginationBar.innerHTML = '';
          return;
        }

        listWrap.innerHTML = renderGroupedRows(pageItems, solvedSet);
        renderPagination(totalPages);
      };

      listWrap.addEventListener('change', (e) => {
        if (!e.target.classList.contains('circle-check')) return;
        const pid = e.target.getAttribute('data-pid');
        const solvedSet = getSolvedSet();
        if (e.target.checked) {
          solvedSet.add(pid);
          bumpStreak();
        } else {
          solvedSet.delete(pid);
        }
        saveSolvedSet(solvedSet);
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

      topicsDropdownBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        topicsMenu.classList.toggle('open');
      });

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

      document.addEventListener('click', () => topicsMenu.classList.remove('open'));

      randomProbBtn.addEventListener('click', () => {
        const pool = getFilteredProblems().filter((p) => p.link);
        if (!pool.length) return alert('No practice links in current filter.');
        const pick = pool[Math.floor(Math.random() * pool.length)];
        window.open(pick.link, '_blank', 'noopener,noreferrer');
      });

      probSearchInput.addEventListener('input', () => {
        currentPage = 1;
        renderRows();
      });

      updateProgressUI();
      renderRows();
    }

    document.documentElement.classList.remove('js-boot');
  };

  // Instant zero-flash render from server-embedded data
  const boot = window.__PREP_INITIAL_DATA__;
  if (boot && Array.isArray(boot.categories)) {
    renderDetail(boot.categories, boot.item);
  } else {
    const slugMatch = window.location.pathname.match(/\/prep\/([^/?#]+)/i);
    const slug = slugMatch ? decodeURIComponent(slugMatch[1]) : '';
    if (!slug) {
      renderDetail([], null);
      return;
    }
    Promise.all([fetch('/api/prep/categories'), fetch(`/api/prep/${encodeURIComponent(slug)}`)])
      .then(async ([catRes, itemRes]) => {
        const cats = catRes.ok ? await catRes.json() : [];
        const item = itemRes.ok ? await itemRes.json() : null;
        renderDetail(cats, item);
      })
      .catch(() => renderDetail([], null));
  }
})();
