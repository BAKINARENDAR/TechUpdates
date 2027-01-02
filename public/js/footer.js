(() => {
  const renderFooter = () => {
    const existing =
      document.getElementById('tuCompactFooter') ||
      document.querySelector('footer.footer-blue') ||
      document.querySelector('footer');

    if (!existing) return;

    const html = `
      <div class="tu-footer-inner">
        <div class="tu-footer-brand">
          <a href="/"><img src="/images/logo1.png" alt="TechUpdates" /></a>
          <p>Tech jobs, DSA sheets, aptitude PYQs, OA questions, and interview notes.</p>
        </div>
        <div class="tu-footer-col">
          <h4>Platform</h4>
          <a href="/">Jobs</a>
          <a href="/prep">Prep</a>
          <a href="/oa">OA Questions</a>
          <a href="/experiences">Experiences</a>
          <a href="/calendar">Calendar</a>
        </div>
        <div class="tu-footer-col">
          <h4>Resources</h4>
          <a href="/blog">Blog</a>
          <a href="https://whatsapp.com/channel/0029VbEJ93iIN9if0LgnBk3N" target="_blank" rel="noopener noreferrer">WhatsApp Alerts</a>
          <a href="/signin">Sign in</a>
        </div>
        <div class="tu-footer-col">
          <h4>Info</h4>
          <a href="/about.html">About</a>
          <a href="/contact.html">Contact</a>
          <a href="/privacy.html">Privacy</a>
          <a href="/terms.html">Terms</a>
        </div>
      </div>
      <div class="tu-footer-bottom">
        <span>TechUpdates &copy; 2026</span>
        <span>techupdates.me</span>
      </div>
    `;

    existing.className = 'tu-footer';
    existing.id = 'tuCompactFooter';
    existing.innerHTML = html;
  };

  const injectPrepDropdownStyles = () => {
    if (document.getElementById('tuPrepNavDdStyles')) return;
    const style = document.createElement('style');
    style.id = 'tuPrepNavDdStyles';
    style.textContent = `
      .navbar, .nav-container, .prep-top-bar, .prep-top-inner, .nav-links {
        overflow: visible !important;
      }
      .tu-prep-dd {
        position: relative;
        display: inline-flex;
        align-items: center;
      }
      .tu-prep-dd-trigger {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        background: transparent;
        border: 0;
        font: inherit;
        color: inherit;
        cursor: pointer;
        padding: 7px 11px;
        border-radius: 9px;
        font-size: 0.9rem;
        font-weight: 500;
        color: var(--muted, #475569);
        transition: color 0.15s ease, background-color 0.15s ease;
      }
      .tu-prep-dd-trigger:hover,
      .tu-prep-dd.is-open .tu-prep-dd-trigger,
      .tu-prep-dd-trigger.active {
        color: var(--dark, #0f172a);
        background: var(--bg-soft, #f1f5f9);
      }
      .tu-prep-dd-trigger.active {
        font-weight: 700;
      }
      .tu-prep-dd-chev {
        transition: transform 0.18s ease;
        flex-shrink: 0;
      }
      .tu-prep-dd.is-open .tu-prep-dd-chev {
        transform: rotate(180deg);
      }
      .tu-prep-dd-panel {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        width: 540px;
        max-width: calc(100vw - 32px);
        background: var(--surface, #ffffff);
        border: 1px solid var(--border, #e2e8f0);
        border-radius: 16px;
        box-shadow: 0 22px 54px rgba(15, 23, 42, 0.16);
        z-index: 2300;
        opacity: 0;
        visibility: hidden;
        transform: translateY(6px);
        transition: opacity 0.16s ease, transform 0.16s ease, visibility 0.16s ease;
        pointer-events: none;
        overflow: hidden;
      }
      .tu-prep-dd-panel::before {
        content: "";
        position: absolute;
        top: -12px;
        left: 0;
        right: 0;
        height: 12px;
      }
      .tu-prep-dd.is-open .tu-prep-dd-panel {
        opacity: 1;
        visibility: visible;
        transform: translateY(0);
        pointer-events: auto;
      }
      .tu-prep-dd-cols {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .tu-prep-dd-col {
        padding: 16px 14px 12px;
      }
      .tu-prep-dd-col + .tu-prep-dd-col {
        border-left: 1px solid var(--border, #e2e8f0);
      }
      .tu-prep-dd-heading {
        padding: 0 10px 8px;
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--muted, #64748b);
      }
      .tu-prep-dd-item {
        display: block !important;
        padding: 8px 10px !important;
        border-radius: 10px !important;
        text-decoration: none !important;
        background: transparent !important;
        transition: background-color 0.14s ease !important;
      }
      .tu-prep-dd-item:hover {
        background: var(--bg-soft, #f8fafc) !important;
      }
      .tu-prep-dd-title {
        display: block;
        font-size: 0.88rem;
        font-weight: 700;
        color: var(--dark, #0f172a);
        line-height: 1.25;
      }
      .tu-prep-dd-item:hover .tu-prep-dd-title {
        color: var(--blue, #1d5ba7);
      }
      .tu-prep-dd-sub {
        display: block;
        font-size: 0.75rem;
        color: var(--muted, #64748b);
        margin-top: 2px;
        line-height: 1.3;
      }
      .tu-prep-dd-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 11px 22px;
        background: var(--bg-soft, #f8fafc);
        border-top: 1px solid var(--border, #e2e8f0);
        font-size: 0.8rem;
      }
      .tu-prep-dd-all-link {
        font-weight: 700;
        color: var(--orange, #f5921d) !important;
        text-decoration: none !important;
        padding: 0 !important;
        background: transparent !important;
      }
      .tu-prep-dd-all-link:hover {
        color: var(--blue, #1d5ba7) !important;
      }
      .tu-prep-dd-tagline {
        color: var(--muted, #64748b);
        font-size: 0.76rem;
      }
    `;
    document.head.appendChild(style);
  };

  const initPrepNavbarDropdown = () => {
    const prepLink = document.querySelector('.nav-links > a[href="/prep"]');
    if (!prepLink || prepLink.closest('.tu-prep-dd')) return;

    injectPrepDropdownStyles();

    const isActive =
      prepLink.classList.contains('active') ||
      window.location.pathname === '/prep' ||
      window.location.pathname.startsWith('/prep/');

    const wrap = document.createElement('div');
    wrap.className = 'tu-prep-dd';

    const leftItems = [
      { title: 'All Prep', sub: 'Browse all sheets & core CS guides', href: '/prep' },
      { title: 'Company Wise DSA', sub: '260+ top company coding sheets', href: '/prep?category=company-dsa' },
      { title: 'DSA Pattern Wise', sub: '99 essential patterns & 477 questions', href: '/prep?category=dsa-pattern-wise' },
      { title: 'Company Wise Aptitude', sub: '1,318+ solved campus placement PYQs', href: '/prep?category=company-aptitude' },
      { title: 'NeetCode 250', sub: 'Complete product-company DSA roadmap', href: '/prep?category=neetcode-250' },
      { title: 'Blind 75', sub: 'High-yield 75 interview problems', href: '/prep?category=blind-75' }
    ];

    const rightItems = [
      { title: 'DBMS', sub: 'Normalization, ACID & indexing', href: '/prep?category=dbms' },
      { title: 'SQL', sub: 'Joins, queries & OA practice', href: '/prep?category=sql' },
      { title: 'OOPS', sub: 'Core principles & interview FAQs', href: '/prep?category=oops' },
      { title: 'Computer Networks', sub: 'OSI, TCP/IP, HTTP & protocols', href: '/prep?category=computer-networks' },
      { title: 'Operating System', sub: 'Processes, deadlock & memory', href: '/prep?category=operating-system' },
      { title: 'Low-Level Design (LLD)', sub: 'SOLID, patterns & machine coding', href: '/prep?category=low-level-design-lld' }
    ];

    const renderList = (list) =>
      list
        .map(
          (i) => `
          <a href="${i.href}" class="tu-prep-dd-item">
            <span class="tu-prep-dd-title">${i.title}</span>
            <span class="tu-prep-dd-sub">${i.sub}</span>
          </a>`
        )
        .join('');

    wrap.innerHTML = `
      <button type="button" class="tu-prep-dd-trigger ${isActive ? 'active' : ''}" aria-expanded="false" aria-haspopup="true">
        <span>Prep</span>
        <svg class="tu-prep-dd-chev" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
      <div class="tu-prep-dd-panel" role="menu">
        <div class="tu-prep-dd-cols">
          <div class="tu-prep-dd-col">
            <div class="tu-prep-dd-heading">Practice Sheets</div>
            ${renderList(leftItems)}
          </div>
          <div class="tu-prep-dd-col">
            <div class="tu-prep-dd-heading">Core CS &amp; Design</div>
            ${renderList(rightItems)}
          </div>
        </div>
        <div class="tu-prep-dd-foot">
          <a href="/prep" class="tu-prep-dd-all-link">Start practicing &rarr;</a>
          <span class="tu-prep-dd-tagline">Free sheets &amp; notes for placements</span>
        </div>
      </div>
    `;

    prepLink.replaceWith(wrap);

    const trigger = wrap.querySelector('.tu-prep-dd-trigger');
    let closeTimer = null;

    const setOpen = (open) => {
      wrap.classList.toggle('is-open', open);
      trigger.setAttribute('aria-expanded', String(open));
    };

    wrap.addEventListener('mouseenter', () => {
      if (window.matchMedia('(hover: hover)').matches) {
        clearTimeout(closeTimer);
        setOpen(true);
      }
    });

    wrap.addEventListener('mouseleave', () => {
      if (window.matchMedia('(hover: hover)').matches) {
        closeTimer = setTimeout(() => setOpen(false), 140);
      }
    });

    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setOpen(!wrap.classList.contains('is-open'));
    });

    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) setOpen(false);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setOpen(false);
    });
  };

  const injectSpeculationRules = () => {
    if (document.getElementById('tuSpeculationRules')) return;
    if (typeof HTMLScriptElement === 'undefined' || !HTMLScriptElement.supports || !HTMLScriptElement.supports('speculationrules')) {
      return;
    }
    const rules = {
      prerender: [
        {
          where: {
            and: [
              { href_matches: '/*' },
              { not: { href_matches: '/admin*' } },
              { not: { href_matches: '/signin*' } },
              { not: { href_matches: '/api/*' } },
              { not: { href_matches: '/job/*' } },
              { not: { selector_matches: '[target="_blank"]' } }
            ]
          },
          eagerness: 'moderate'
        }
      ],
      prefetch: [
        {
          where: {
            and: [
              { href_matches: '/job/*' },
              { not: { selector_matches: '[target="_blank"]' } }
            ]
          },
          eagerness: 'moderate'
        }
      ]
    };
    const s = document.createElement('script');
    s.id = 'tuSpeculationRules';
    s.type = 'speculationrules';
    s.textContent = JSON.stringify(rules);
    document.head.appendChild(s);
  };

  const loadScriptOnce = (id, src) => {
    if (document.getElementById(id)) return;
    const s = document.createElement('script');
    s.id = id;
    s.src = src;
    s.defer = true;
    document.body.appendChild(s);
  };

  const loadGlobalWidgets = () => {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    if (/^\/(?:admin|signin)/i.test(path)) return;
    injectSpeculationRules();
    if (path === '/' || path === '/index.html') {
      loadScriptOnce('tuAlertsModalScript', '/js/alerts-modal.js?v=9');
    }
  };

  const boot = () => {
    renderFooter();
    initPrepNavbarDropdown();
    loadGlobalWidgets();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
