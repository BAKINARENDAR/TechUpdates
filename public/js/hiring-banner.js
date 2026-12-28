(() => {
  if (typeof window === 'undefined') return;
  if (/^\/(?:admin|signin)/i.test(window.location.pathname)) return;

  const CACHE_KEY = 'tu_live_hiring_banner_v1';
  const CACHE_TTL_MS = 3 * 60 * 1000;
  const MAX_CARDS = 24;

  const escapeHtml = (str) =>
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
    return raw ? `${raw}-${job._id}` : String(job._id || '');
  };

  const getInitials = (company) => {
    const clean = String(company || 'TU').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  };

  const resolveLogoUrl = (job) => {
    const raw = String(job.logoUrl || '').trim();
    if (raw) return raw;
    if (job.companyImage && job._id) return `/api/jobs/${job._id}/image`;
    return '';
  };

  const isRecentJob = (dateStr) => {
    const ts = new Date(dateStr).getTime();
    if (Number.isNaN(ts)) return true;
    return Date.now() - ts <= 72 * 60 * 60 * 1000;
  };

  const injectStyles = () => {
    if (document.getElementById('tuHiringBannerStyles')) return;
    const style = document.createElement('style');
    style.id = 'tuHiringBannerStyles';
    style.textContent = `
      .tu-hiring-strip {
        position: relative;
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        margin: 14px 0 18px;
        padding: 8px 12px;
        border-radius: 16px;
        border: 1px solid var(--border, #e2e8f0);
        background: linear-gradient(
          90deg,
          rgba(245, 146, 29, 0.08) 0%,
          var(--surface, #ffffff) 26%,
          var(--surface, #ffffff) 78%,
          rgba(29, 91, 167, 0.07) 100%
        );
        box-shadow: var(--shadow-sm, 0 2px 10px rgba(15, 23, 42, 0.05));
        overflow: hidden;
        font-family: 'Roboto', -apple-system, BlinkMacSystemFont, sans-serif;
        box-sizing: border-box;
      }

      [data-theme="dark"] .tu-hiring-strip {
        background: linear-gradient(
          90deg,
          rgba(245, 146, 29, 0.12) 0%,
          var(--surface, #111827) 26%,
          var(--surface, #111827) 78%,
          rgba(59, 130, 246, 0.12) 100%
        );
      }

      .tu-hiring-strip.is-standalone {
        max-width: 1200px;
        width: calc(100% - 32px);
        margin: 12px auto 6px;
      }

      .tu-hiring-lead {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 6px 11px;
        border-radius: 999px;
        background: rgba(22, 163, 74, 0.11);
        border: 1px solid rgba(22, 163, 74, 0.28);
        color: #15803d;
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        white-space: nowrap;
        flex-shrink: 0;
        z-index: 2;
      }

      [data-theme="dark"] .tu-hiring-lead {
        background: rgba(34, 197, 94, 0.16);
        border-color: rgba(74, 222, 128, 0.32);
        color: #4ade80;
      }

      .tu-hiring-pulse {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #16a34a;
        box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.55);
        animation: tuHiringPulse 1.9s infinite;
        flex-shrink: 0;
      }

      [data-theme="dark"] .tu-hiring-pulse {
        background: #4ade80;
      }

      @keyframes tuHiringPulse {
        0% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.55); }
        70% { box-shadow: 0 0 0 7px rgba(22, 163, 74, 0); }
        100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0); }
      }

      .tu-hiring-viewport {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        position: relative;
        -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 3%, #000 97%, transparent 100%);
        mask-image: linear-gradient(to right, transparent 0%, #000 3%, #000 97%, transparent 100%);
      }

      .tu-hiring-track {
        display: flex;
        align-items: center;
        gap: 10px;
        width: max-content;
        animation: tuHiringMarquee var(--tu-marquee-dur, 38s) linear infinite;
        will-change: transform;
      }

      .tu-hiring-strip:hover .tu-hiring-track,
      .tu-hiring-strip:focus-within .tu-hiring-track {
        animation-play-state: paused;
      }

      @keyframes tuHiringMarquee {
        0% { transform: translate3d(0, 0, 0); }
        100% { transform: translate3d(-50%, 0, 0); }
      }

      .tu-hiring-chip {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        padding: 5px 11px 5px 6px;
        border-radius: 999px;
        border: 1px solid var(--border, #e2e8f0);
        background: var(--bg, #f8fafc);
        color: var(--dark, #0f172a);
        text-decoration: none !important;
        white-space: nowrap;
        flex-shrink: 0;
        transition: border-color 0.16s ease, transform 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
      }

      .tu-hiring-chip:hover {
        border-color: var(--orange, #f5921d);
        background: var(--surface, #ffffff);
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(245, 146, 29, 0.14);
      }

      .tu-hiring-logo {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        border: 1px solid var(--border, #e2e8f0);
        background: #ffffff;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        flex-shrink: 0;
        padding: 3px;
        box-sizing: border-box;
      }

      .tu-hiring-logo img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }

      .tu-hiring-fallback {
        font-size: 0.68rem;
        font-weight: 800;
        color: var(--blue, #1d5ba7);
        letter-spacing: -0.02em;
      }

      .tu-hiring-meta {
        display: flex;
        align-items: baseline;
        gap: 6px;
        min-width: 0;
      }

      .tu-hiring-company {
        font-size: 0.82rem;
        font-weight: 800;
        color: var(--dark, #0f172a);
      }

      .tu-hiring-role {
        font-size: 0.77rem;
        font-weight: 500;
        color: var(--muted, #64748b);
        max-width: 150px;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .tu-hiring-tag {
        font-size: 0.66rem;
        font-weight: 800;
        letter-spacing: 0.03em;
        text-transform: uppercase;
        padding: 2px 8px;
        border-radius: 999px;
        flex-shrink: 0;
      }

      .tu-hiring-tag.is-hot {
        background: rgba(22, 163, 74, 0.13);
        color: #15803d;
        border: 1px solid rgba(22, 163, 74, 0.28);
      }

      .tu-hiring-tag.is-open {
        background: rgba(245, 146, 29, 0.14);
        color: #c2410c;
        border: 1px solid rgba(245, 146, 29, 0.32);
      }

      [data-theme="dark"] .tu-hiring-tag.is-hot {
        background: rgba(34, 197, 94, 0.16);
        color: #4ade80;
      }

      [data-theme="dark"] .tu-hiring-tag.is-open {
        background: rgba(245, 146, 29, 0.18);
        color: #fbbf24;
      }

      @media (max-width: 680px) {
        .tu-hiring-strip {
          padding: 7px 9px;
          gap: 8px;
          margin: 10px 0 14px;
          border-radius: 13px;
        }
        .tu-hiring-lead-text {
          display: none;
        }
        .tu-hiring-lead {
          padding: 5px 8px;
          font-size: 0.68rem;
        }
        .tu-hiring-role {
          max-width: 112px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .tu-hiring-track {
          animation: none;
        }
        .tu-hiring-viewport {
          overflow-x: auto;
          -webkit-mask-image: none;
          mask-image: none;
        }
      }
    `;
    document.head.appendChild(style);
  };

  const fetchActiveJobs = async () => {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.ts < CACHE_TTL_MS && Array.isArray(cached.jobs) && cached.jobs.length) {
        return cached;
      }
    } catch {}

    try {
      const res = await fetch('/api/jobs?limit=60', { cache: 'no-cache' });
      if (!res.ok) return null;
      const raw = await res.json();
      const list = Array.isArray(raw) ? raw : (raw.jobs || raw.items || raw.data || []);
      const active = list.filter((j) => j && j._id && j.isActive !== false && (j.company || j.title));
      if (!active.length) return null;

      // Prioritize unique companies first so a wide variety of brand logos scroll across
      const picked = [];
      const seenCompany = new Set();
      const remainder = [];

      for (const job of active) {
        const key = String(job.company || '').trim().toLowerCase();
        if (key && !seenCompany.has(key)) {
          seenCompany.add(key);
          picked.push(job);
        } else {
          remainder.push(job);
        }
      }

      for (const job of remainder) {
        if (picked.length >= MAX_CARDS) break;
        picked.push(job);
      }

      const compact = picked.slice(0, MAX_CARDS).map((j) => ({
        _id: String(j._id),
        company: String(j.company || 'TechUpdates').trim(),
        title: String(j.title || 'Hiring Now').trim(),
        logoUrl: resolveLogoUrl(j),
        createdAt: j.createdAt || ''
      }));

      const payload = { ts: Date.now(), totalActive: active.length, jobs: compact };
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(payload));
      } catch {}
      return payload;
    } catch {
      return null;
    }
  };

  const findMountTarget = () => {
    const path = window.location.pathname || '/';
    const isHome = path === '/' || path === '/index.html';

    // 1. Homepage: right below the hero subtitle ("Engineering internships & entry-level jobs")
    if (isHome) {
      const h1 = document.querySelector('h1');
      if (h1) {
        const nextEl = h1.nextElementSibling;
        if (nextEl && nextEl.tagName === 'P') {
          return { anchor: nextEl, position: 'afterend', standalone: false };
        }
        return { anchor: h1, position: 'afterend', standalone: false };
      }
    }

    // 2. Prep Hub: right below prep subtitle or heading
    const prepSub = document.getElementById('prepSubtitle');
    if (prepSub && prepSub.parentNode) {
      return { anchor: prepSub, position: 'afterend', standalone: false };
    }
    const prepHeading = document.getElementById('prepHeading');
    if (prepHeading && prepHeading.parentNode) {
      return { anchor: prepHeading, position: 'afterend', standalone: false };
    }

    // 3. Job detail / Experience article detail: right above the detail card
    const detailCard = document.querySelector('#jobDetailContainer, #expArticleContainer');
    if (detailCard && detailCard.parentNode) {
      return { anchor: detailCard, position: 'beforebegin', standalone: false };
    }

    // 4. Other pages (OA, Experiences, Calendar, Blog): right below page header or main H1 subtitle
    const pageHeader = document.querySelector('.tu-page-header, .page-hero, .hero-section');
    if (pageHeader && pageHeader.parentNode) {
      return { anchor: pageHeader, position: 'afterend', standalone: false };
    }

    const mainH1 = document.querySelector('main h1, .container h1, h1');
    if (mainH1 && mainH1.parentNode) {
      const nextEl = mainH1.nextElementSibling;
      if (nextEl && nextEl.tagName === 'P') {
        return { anchor: nextEl, position: 'afterend', standalone: false };
      }
      return { anchor: mainH1, position: 'afterend', standalone: false };
    }

    // 5. Fallback: directly below the top navbar
    const nav = document.querySelector('.navbar, header');
    if (nav && nav.parentNode) {
      return { anchor: nav, position: 'afterend', standalone: true };
    }

    return null;
  };

  const buildChipHtml = (job, isHome) => {
    const href = isHome ? `/#job-${encodeURIComponent(job._id)}` : `/job/${encodeURIComponent(createJobSlug(job))}`;
    const initials = getInitials(job.company);
    const hot = isRecentJob(job.createdAt);
    const tagLabel = hot ? 'Actively Hiring' : 'Open';
    const tagClass = hot ? 'is-hot' : 'is-open';

    const logoInner = job.logoUrl
      ? `<img src="${escapeHtml(job.logoUrl)}" alt="${escapeHtml(job.company)}" loading="lazy" data-initials="${escapeHtml(initials)}" />`
      : `<span class="tu-hiring-fallback">${escapeHtml(initials)}</span>`;

    return `
      <a href="${href}" class="tu-hiring-chip" title="${escapeHtml(job.company)} — ${escapeHtml(job.title)}">
        <span class="tu-hiring-logo">${logoInner}</span>
        <span class="tu-hiring-meta">
          <span class="tu-hiring-company">${escapeHtml(job.company)}</span>
          <span class="tu-hiring-role">${escapeHtml(job.title)}</span>
        </span>
        <span class="tu-hiring-tag ${tagClass}">${tagLabel}</span>
      </a>
    `;
  };

  const mountBanner = async () => {
    if (document.getElementById('tuLiveHiringBanner')) return;
    const mount = findMountTarget();
    if (!mount || !mount.anchor) return;

    const data = await fetchActiveJobs();
    if (!data || !data.jobs || !data.jobs.length) return;

    injectStyles();

    const path = window.location.pathname || '/';
    const isHome = path === '/' || path === '/index.html';

    // Ensure enough cards so the infinite track fills wide screens seamlessly
    let baseList = data.jobs.slice();
    while (baseList.length < 8) {
      baseList = baseList.concat(data.jobs);
    }

    const singleLoopHtml = baseList.map((j) => buildChipHtml(j, isHome)).join('');
    const durationSec = Math.max(24, Math.round(baseList.length * 3.1));

    const strip = document.createElement('section');
    strip.id = 'tuLiveHiringBanner';
    strip.className = `tu-hiring-strip${mount.standalone ? ' is-standalone' : ''}`;
    strip.setAttribute('aria-label', 'Actively hiring companies');
    strip.innerHTML = `
      <div class="tu-hiring-lead" title="${data.totalActive} active roles open now">
        <span class="tu-hiring-pulse" aria-hidden="true"></span>
        <span>Live</span>
        <span class="tu-hiring-lead-text">&middot; ${data.totalActive} Open</span>
      </div>
      <div class="tu-hiring-viewport">
        <div class="tu-hiring-track" style="--tu-marquee-dur:${durationSec}s;">
          ${singleLoopHtml}
          ${singleLoopHtml}
        </div>
      </div>
    `;

    strip.querySelectorAll('.tu-hiring-logo img').forEach((img) => {
      img.addEventListener('error', () => {
        const initials = img.getAttribute('data-initials') || 'TU';
        const span = document.createElement('span');
        span.className = 'tu-hiring-fallback';
        span.textContent = initials;
        img.replaceWith(span);
      });
    });

    mount.anchor.insertAdjacentElement(mount.position, strip);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountBanner);
  } else {
    mountBanner();
  }
})();
