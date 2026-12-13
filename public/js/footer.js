(() => {
  const footer = document.querySelector('footer.footer-blue');
  if (!footer) return;

  const CACHE_KEY = 'techupdates_footer_cats_v1';

  const DEFAULT_CATEGORIES = [
    { name: 'Company Wise DSA', slug: 'company-dsa', group: 'Sheets' },
    { name: '20 DSA Patterns', slug: 'dsa-patterns', group: 'Sheets' },
    { name: 'SQL Sheet', slug: 'sql', group: 'Sheets' },
    { name: 'System Design', slug: 'system-design', group: 'Sheets' },
    { name: 'Operating Systems', slug: 'os', group: 'Core CS & AI' },
    { name: 'DBMS', slug: 'dbms', group: 'Core CS & AI' },
    { name: 'Computer Networks', slug: 'cn', group: 'Core CS & AI' },
    { name: 'OOPS', slug: 'oops', group: 'Core CS & AI' },
    { name: 'GenAI & ML', slug: 'genai-ml', group: 'Core CS & AI' }
  ];

  const SOCIAL_LINKS = [
    {
      title: 'WhatsApp Channel',
      href: 'https://whatsapp.com/channel/0029VbEJ93iIN9if0LgnBk3N',
      img: '/images/whatsapp.png',
      external: true
    },
    {
      title: 'Telegram Channel',
      href: 'https://t.me/TechUpdates949',
      img: '/images/telegram.png',
      external: true
    },
    {
      title: 'YouTube Channel',
      href: 'https://www.youtube.com/@techupdates-x2t',
      img: '/images/youtube.png',
      external: true
    },
    {
      title: 'LinkedIn',
      href: 'https://www.linkedin.com/in/bakinarendar/',
      img: '/images/linkedin.png',
      external: true
    },
    {
      title: 'Topmate',
      href: 'https://topmate.io/bakinarendar',
      img: '/images/topmate.png',
      external: true
    },
    {
      title: 'Email Us',
      href: 'mailto:bakinarendar@gmail.com',
      img: '/images/gmail.png',
      external: false
    }
  ];

  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const injectStyles = () => {
    if (document.getElementById('tu-dynamic-footer-styles')) return;
    const style = document.createElement('style');
    style.id = 'tu-dynamic-footer-styles';
    style.textContent = `
      footer.footer-blue.tu-footer-enhanced {
        text-align: left;
        padding: 46px 24px 26px;
      }
      .tu-footer-inner {
        max-width: 1180px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: 1.45fr 0.9fr 1fr 1fr;
        gap: 32px;
      }
      .tu-footer-brand img.tu-footer-logo {
        height: 46px;
        width: auto;
        margin-bottom: 12px;
        display: block;
      }
      .tu-footer-desc {
        color: rgba(255, 255, 255, 0.86);
        font-size: 0.9rem;
        line-height: 1.55;
        margin: 0 0 16px;
        max-width: 320px;
      }
      .tu-footer-socials {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin-bottom: 14px;
      }
      .tu-footer-social-tile {
        width: 42px;
        height: 42px;
        border-radius: 12px;
        background: #ffffff;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 7px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.14);
        transition: transform 0.16s ease, box-shadow 0.16s ease;
      }
      .tu-footer-social-tile:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 18px rgba(0, 0, 0, 0.22);
      }
      .tu-footer-social-tile img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }
      .tu-footer-email {
        font-size: 0.84rem;
        color: rgba(255, 255, 255, 0.82);
        margin: 0;
      }
      .tu-footer-email a {
        color: #ffffff;
        font-weight: 600;
        text-decoration: underline;
        text-underline-offset: 3px;
      }
      .tu-footer-col h4 {
        color: #ffffff;
        font-size: 0.86rem;
        font-weight: 700;
        letter-spacing: 0.6px;
        text-transform: uppercase;
        margin: 0 0 14px;
        padding-bottom: 6px;
        border-bottom: 2px solid rgba(245, 146, 29, 0.75);
        display: inline-block;
      }
      .tu-footer-list {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 9px;
      }
      .tu-footer-list a {
        color: rgba(255, 255, 255, 0.86);
        font-size: 0.9rem;
        font-weight: 500;
        transition: color 0.15s, padding-left 0.15s;
        display: inline-block;
      }
      .tu-footer-list a:hover {
        color: #fbbf24;
        padding-left: 3px;
      }
      .tu-footer-bottom {
        max-width: 1180px;
        margin: 34px auto 0;
        padding-top: 18px;
        border-top: 1px solid rgba(255, 255, 255, 0.18);
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 10px;
        font-size: 0.85rem;
        color: rgba(255, 255, 255, 0.82);
      }
      .tu-footer-bottom strong {
        color: #f5921d;
      }
      @media (max-width: 960px) {
        .tu-footer-inner {
          grid-template-columns: repeat(2, 1fr);
          gap: 28px;
        }
      }
      @media (max-width: 580px) {
        footer.footer-blue.tu-footer-enhanced {
          padding: 36px 18px 22px;
        }
        .tu-footer-inner {
          grid-template-columns: 1fr;
          gap: 24px;
        }
        .tu-footer-bottom {
          flex-direction: column;
          text-align: center;
        }
      }
    `;
    document.head.appendChild(style);
  };

  const categoryHref = (slug) =>
    slug === 'company-dsa' ? '/prep' : `/prep?category=${encodeURIComponent(slug)}`;

  const renderFooter = (categories) => {
    const safeCats = Array.isArray(categories) && categories.length ? categories : [];

    const sheetsCats = safeCats.filter((c) => (c.group || 'Sheets') === 'Sheets');
    const coreCats = safeCats.filter((c) => c.group === 'Core CS & AI');
    const otherCats = safeCats.filter((c) => c.group && c.group !== 'Sheets' && c.group !== 'Core CS & AI');

    // Merge "Other" categories into the shorter dynamic column so every admin category displays cleanly
    const col3Cats = sheetsCats.length <= coreCats.length ? [...sheetsCats, ...otherCats] : [...sheetsCats];
    const col4Cats = sheetsCats.length <= coreCats.length ? [...coreCats] : [...coreCats, ...otherCats];

    const socialHtml = SOCIAL_LINKS.map((s) => {
      const targetAttr = s.external ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `
        <a href="${escapeHtml(s.href)}"${targetAttr} class="tu-footer-social-tile" title="${escapeHtml(s.title)}" aria-label="${escapeHtml(s.title)}">
          <img src="${escapeHtml(s.img)}" alt="${escapeHtml(s.title)}" loading="lazy" />
        </a>
      `;
    }).join('');

    const col3Html = col3Cats.length
      ? col3Cats
          .map((c) => `<li><a href="${categoryHref(c.slug)}">${escapeHtml(c.name)}</a></li>`)
          .join('')
      : '<li><a href="/prep">Explore Prep Hub</a></li>';

    const col4Html = col4Cats.length
      ? col4Cats
          .map((c) => `<li><a href="${categoryHref(c.slug)}">${escapeHtml(c.name)}</a></li>`)
          .join('')
      : '<li><a href="/prep?category=all">All Prep Resources</a></li>';

    injectStyles();
    footer.classList.add('tu-footer-enhanced');

    footer.innerHTML = `
      <div class="tu-footer-inner">
        <div class="tu-footer-brand">
          <a href="/">
            <img src="/images/logo2.png" alt="TechUpdates" class="tu-footer-logo" />
          </a>
          <p class="tu-footer-desc">
            Daily Verified Tech Jobs, Internships, Off-Campus Drives &amp; Company-Wise Interview Prep Hub for students across India.
          </p>
          <div class="tu-footer-socials">${socialHtml}</div>
          <p class="tu-footer-email">
            Email: <a href="mailto:bakinarendar@gmail.com">bakinarendar@gmail.com</a>
          </p>
        </div>

        <div class="tu-footer-col">
          <h4>Quick Links</h4>
          <ul class="tu-footer-list">
            <li><a href="/">Home</a></li>
            <li><a href="/jobs.html">Live Tech Jobs</a></li>
            <li><a href="/prep">Prep Hub</a></li>
            <li><a href="/about.html">About Us</a></li>
            <li><a href="/contact.html">Contact Us</a></li>
            <li><a href="/privacy.html">Privacy Policy</a></li>
          </ul>
        </div>

        <div class="tu-footer-col">
          <h4>Prep Sheets</h4>
          <ul class="tu-footer-list">
            ${col3Html}
            <li><a href="/prep?category=all">All Prep Resources</a></li>
          </ul>
        </div>

        <div class="tu-footer-col">
          <h4>Core CS &amp; AI</h4>
          <ul class="tu-footer-list">
            ${col4Html}
          </ul>
        </div>
      </div>

      <div class="tu-footer-bottom">
        <span>Made with love by <strong>TechUpdates</strong> &copy; 2026</span>
        <span>One Community. Opportunities Across India.</span>
      </div>
    `;
  };

  // 1. Instant zero-flash render using inline Prep data or session cache
  const boot = window.__PREP_INITIAL_DATA__;
  if (boot && Array.isArray(boot.categories)) {
    renderFooter(boot.categories);
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(boot.categories));
    } catch {
      // Ignore storage quota errors
    }
    return;
  }

  let cached = null;
  try {
    const raw = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
    if (Array.isArray(raw) && raw.length) cached = raw;
  } catch {
    cached = null;
  }
  renderFooter(cached || DEFAULT_CATEGORIES);

  // 2. Always fetch live categories from MongoDB so Admin additions/removals reflect immediately
  fetch('/api/prep/categories', { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((freshCats) => {
      if (!Array.isArray(freshCats)) return;
      renderFooter(freshCats);
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(freshCats));
      } catch {
        // Ignore storage quota errors
      }
    })
    .catch(() => {});
})();
