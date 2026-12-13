document.addEventListener('DOMContentLoaded', async () => {
  const main = document.getElementById('prepDetailMain');
  const SOLVED_KEY = 'techupdates_prep_solved_v1';
  const STREAK_KEY = 'techupdates_prep_streak_v1';

  const CATEGORY_LABELS = {
    'company-dsa': 'Company Wise DSA',
    'dsa-patterns': '20 DSA Patterns',
    sql: 'SQL Sheet',
    'system-design': 'System Design',
    os: 'Operating Systems',
    dbms: 'DBMS',
    cn: 'Computer Networks',
    oops: 'OOPS',
    'genai-ml': 'GenAI & ML'
  };

  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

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

  // Safe lightweight Markdown -> HTML renderer
  const renderMarkdown = (md) => {
    if (!md || !md.trim()) return '';
    const codeBlocks = [];
    let safe = escapeHtml(md).replace(/```([a-zA-Z0-9+#-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push(`<pre><code class="lang-${lang}">${code.trimEnd()}</code></pre>`);
      return `__CODEBLOCK_${idx}__`;
    });

    const formatInline = (text) =>
      text
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" style="color:#1d5ba7; text-decoration:underline;">$1</a>');

    const lines = safe.split(/\r?\n/);
    const out = [];
    let inUl = false;
    let inOl = false;

    const closeLists = () => {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        closeLists();
        continue;
      }
      if (/^__CODEBLOCK_\d+__$/.test(line)) {
        closeLists();
        out.push(line);
      } else if (line.startsWith('### ')) {
        closeLists();
        out.push(`<h3>${formatInline(line.slice(4))}</h3>`);
      } else if (line.startsWith('## ')) {
        closeLists();
        out.push(`<h2>${formatInline(line.slice(3))}</h2>`);
      } else if (line.startsWith('&gt; ')) {
        closeLists();
        out.push(`<blockquote>${formatInline(line.slice(5))}</blockquote>`);
      } else if (/^[-*]\s+/.test(line)) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (!inUl) { out.push('<ul>'); inUl = true; }
        out.push(`<li>${formatInline(line.replace(/^[-*]\s+/, ''))}</li>`);
      } else if (/^\d+\.\s+/.test(line)) {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (!inOl) { out.push('<ol>'); inOl = true; }
        out.push(`<li>${formatInline(line.replace(/^\d+\.\s+/, ''))}</li>`);
      } else {
        closeLists();
        out.push(`<p>${formatInline(line)}</p>`);
      }
    }
    closeLists();

    return out.join('\n').replace(/__CODEBLOCK_(\d+)__/g, (_, i) => codeBlocks[Number(i)] || '');
  };

  const slugMatch = window.location.pathname.match(/\/prep\/([^/?#]+)/i);
  const slug = slugMatch ? decodeURIComponent(slugMatch[1]) : '';

  if (!slug) {
    main.innerHTML = '<p>Invalid prep link. <a href="/prep" style="color:#1d5ba7;">Back to Prep Hub</a></p>';
    return;
  }

  try {
    const res = await fetch(`/api/prep/${encodeURIComponent(slug)}`);
    if (!res.ok) throw new Error('Not found');
    const item = await res.json();

    document.title = `${item.title} | TechUpdates Prep Hub`;

    // Highlight active sidebar category
    document.querySelectorAll('.prep-sidebar [data-cat]').forEach((a) => {
      a.classList.toggle('active', a.getAttribute('data-cat') === item.category);
    });

    const catLabel = CATEGORY_LABELS[item.category] || 'Prep Hub';
    const problems = Array.isArray(item.problems) ? item.problems : [];
    const hasProblems = problems.length > 0;
    const guideHtml = renderMarkdown(item.content);

    const hiringBanner =
      Array.isArray(item.matchingJobs) && item.matchingJobs.length
        ? `
          <div class="hiring-cross-banner">
            <div>
              <strong>${escapeHtml(item.companyName)} is actively hiring on TechUpdates!</strong>
              <div style="font-size:0.84rem; color:#4b5563;">Apply directly to open roles while you practice this sheet.</div>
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

    const progressWidgetHtml = hasProblems
      ? `
        <div class="progress-widget">
          <div class="progress-top">
            <strong id="sheetProgressText">0 / ${problems.length} Solved</strong>
            <span class="streak-badge" id="detailStreakBadge">${getStreakCount()} Day Streak</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="sheetProgressFill"></div>
          </div>
          <div class="progress-pct" id="sheetProgressPct">0% Completed</div>
        </div>
      `
      : '';

    const tableSectionHtml = hasProblems
      ? `
        <div class="filter-bar">
          <div class="filter-chips" id="diffFilters">
            <button class="filter-chip active" data-filter="All">All (${problems.length})</button>
            <button class="filter-chip" data-filter="Easy">Easy</button>
            <button class="filter-chip" data-filter="Medium">Medium</button>
            <button class="filter-chip" data-filter="Hard">Hard</button>
            <button class="filter-chip" data-filter="Unsolved">Unsolved</button>
          </div>
          <input
            type="text"
            id="probSearchInput"
            class="prep-search-input"
            style="max-width:280px; padding:8px 12px; font-size:0.88rem;"
            placeholder="Filter question or topic..."
          />
        </div>

        <div class="sheet-table-wrap">
          <table class="sheet-table">
            <thead>
              <tr>
                <th style="width:52px;">Done</th>
                <th>Problem</th>
                <th>Topic / Pattern</th>
                <th>Difficulty</th>
                <th style="width:110px;">Practice</th>
              </tr>
            </thead>
            <tbody id="problemsTableBody"></tbody>
          </table>
        </div>
      `
      : '';

    const guideSectionHtml = guideHtml
      ? `<section class="guide-card">${guideHtml}</section>`
      : '';

    main.innerHTML = `
      <div class="prep-breadcrumb">
        <a href="/prep">Prep Hub</a>
        <span>&rsaquo;</span>
        <a href="/prep?category=${encodeURIComponent(item.category)}">${escapeHtml(catLabel)}</a>
        <span>&rsaquo;</span>
        <span>${escapeHtml(item.companyName || item.title)}</span>
      </div>

      <div class="prep-hero-bar">
        <div class="prep-hero-title">
          <h1>${escapeHtml(item.title)}</h1>
          <p>${escapeHtml(item.summary || '')}</p>
        </div>
        ${progressWidgetHtml}
      </div>

      ${hiringBanner}
      ${tableSectionHtml}
      ${guideSectionHtml}
    `;

    if (hasProblems) {
      const tbody = document.getElementById('problemsTableBody');
      const probSearchInput = document.getElementById('probSearchInput');
      const sheetProgressText = document.getElementById('sheetProgressText');
      const sheetProgressFill = document.getElementById('sheetProgressFill');
      const sheetProgressPct = document.getElementById('sheetProgressPct');
      const detailStreakBadge = document.getElementById('detailStreakBadge');
      let activeFilter = 'All';

      const updateProgressUI = () => {
        const solvedSet = getSolvedSet();
        const done = problems.filter((p) => solvedSet.has(p.pid)).length;
        const pct = Math.round((done / problems.length) * 100);
        sheetProgressText.textContent = `${done} / ${problems.length} Solved`;
        sheetProgressFill.style.width = `${pct}%`;
        sheetProgressPct.textContent = `${pct}% Completed`;
        const streak = getStreakCount();
        detailStreakBadge.textContent = streak > 0 ? `${streak} Day Streak` : 'Start Streak';
      };

      const renderRows = () => {
        const solvedSet = getSolvedSet();
        const q = (probSearchInput.value || '').trim().toLowerCase();

        const visible = problems.filter((p) => {
          const isSolved = solvedSet.has(p.pid);
          if (activeFilter === 'Unsolved' && isSolved) return false;
          if (['Easy', 'Medium', 'Hard'].includes(activeFilter) && p.difficulty !== activeFilter) {
            return false;
          }
          if (q) {
            const hay = `${p.title} ${p.topic} ${p.note || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        if (!visible.length) {
          tbody.innerHTML =
            '<tr><td colspan="5" style="text-align:center; color:#6b7280; padding:24px;">No matching questions found.</td></tr>';
          return;
        }

        tbody.innerHTML = visible
          .map((p) => {
            const checked = solvedSet.has(p.pid);
            const actionBtn = p.link
              ? `<a href="${escapeHtml(p.link)}" target="_blank" rel="noopener noreferrer" class="btn-solve">Solve &rarr;</a>`
              : '<span style="color:#9ca3af; font-size:0.82rem;">Conceptual</span>';
            return `
              <tr class="${checked ? 'is-solved' : ''}">
                <td>
                  <input type="checkbox" class="prob-check" data-pid="${escapeHtml(p.pid)}" ${checked ? 'checked' : ''} aria-label="Mark ${escapeHtml(p.title)} solved" />
                </td>
                <td>
                  <span class="prob-title">${escapeHtml(p.title)}</span>
                  ${p.note ? `<span class="prob-note">${escapeHtml(p.note)}</span>` : ''}
                </td>
                <td><span class="topic-pill">${escapeHtml(p.topic || 'General')}</span></td>
                <td><span class="diff-pill diff-${escapeHtml(p.difficulty)}">${escapeHtml(p.difficulty)}</span></td>
                <td>${actionBtn}</td>
              </tr>
            `;
          })
          .join('');
      };

      tbody.addEventListener('change', (e) => {
        if (!e.target.classList.contains('prob-check')) return;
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

      document.querySelectorAll('#diffFilters .filter-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          document.querySelectorAll('#diffFilters .filter-chip').forEach((c) => c.classList.remove('active'));
          chip.classList.add('active');
          activeFilter = chip.getAttribute('data-filter');
          renderRows();
        });
      });

      probSearchInput.addEventListener('input', renderRows);

      updateProgressUI();
      renderRows();
    }
  } catch {
    main.innerHTML =
      '<div class="guide-card"><p>Prep resource not found. <a href="/prep" style="color:#1d5ba7; text-decoration:underline;">Return to Prep Hub</a></p></div>';
  }
});
