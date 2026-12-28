(() => {
  if (typeof window === 'undefined') return;
  if (/^\/(?:admin|signin)/i.test(window.location.pathname)) return;

  const CACHE_KEY = 'tu_live_hiring_banner_v2';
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
        flex-direction: column;
        gap: 12px;
        width: 100%;
        margin: 18px 0 22px;
        padding: 14px 16px 16px;
        border-radius: 18px;
        border: 1px solid var(--border, #e2e8f0);
        background: linear-gradient(
          105deg,
          rgba(245, 146, 29, 0.09) 0%,
          var(--surface, #ffffff) 32%,
          var(--surface, #ffffff) 74%,
          rgba(29, 91, 167, 0.08) 100%
        );
        box-shadow: var(--shadow-sm, 0 4px 18px rgba(15, 23, 42, 0.06));
        overflow: hidden;
        font-family: 'Roboto', -apple-system, BlinkMacSystemFont, sans-serif;
        box-sizing: border-box;
      }

      [data-theme="dark"] .tu-hiring-strip {
        background: linear-gradient(
          105deg,
          rgba(245, 146, 29, 0.14) 0%,
          var(--surface, #111827) 32%,
          var(--surface, #111827) 74%,
          rgba(59, 130, 246, 0.14) 100%
        );
      }

      .tu-hiring-strip.is-standalone {
        max-width: 1200px;
        width: calc(100% - 32px);
        margin: 16px auto 10px;
      }

      .tu-hiring-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }

      .tu-hiring-header-left {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }

      .tu-hiring-lead {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 5px 12px;
        border-radius: 999px;
        background: rgba(22, 163, 74, 0.12);
        border: 1px solid rgba(22, 163, 74, 0.3);
        color: #15803d;
        font-size: 0.75rem;
        font-weight: 800;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        white-space: nowrap;
        flex-shrink: 0;
      }

      [data-theme="dark"] .tu-hiring-lead {
        background: rgba(34, 197, 94, 0.16);
        border-color: rgba(74, 222, 128, 0.34);
        color: #4ade80;
      }

      .tu-hiring-pulse {
        width: 8px;
        height: 8px;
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

      .tu-hiring-count {
        font-size: 0.86rem;
        font-weight: 700;
        color: var(--dark, #0f172a);
        white-space: nowrap;
      }

      .tu-hiring-hint {
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--muted, #64748b);
        white-space: nowrap;
      }

      .tu-hiring-viewport {
        width: 100%;
        overflow: hidden;
        position: relative;
        padding: 3px 0 4px;
        -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 2.5%, #000 97.5%, transparent 100%);
        mask-image: linear-gradient(to right, transparent 0%, #000 2.5%, #000 97.5%, transparent 100%);
      }

      .tu-hiring-track {
        display: flex;
        align-items: stretch;
        gap: 14px;
        width: max-content;
        animation: tuHiringMarquee var(--tu-marquee-dur, 44s) linear infinite;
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

      .tu-hiring-card {
        display: inline-flex;
        align-items: center;
        gap: 13px;
        min-width: 275px;
        max-width: 340px;
        padding: 11px 15px;
        border-radius: 14px;
        border: 1px solid var(--border, #e2e8f0);
        background: var(--bg, #f8fafc);
        color: var(--dark, #0f172a);
        text-decoration: none !important;
        flex-shrink: 0;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
        transition: border-color 0.18s ease, transform 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease;
        box-sizing: border-box;
      }

      .tu-hiring-card:hover {
        border-color: var(--orange, #f5921d);
        background: var(--surface, #ffffff);
        transform: translateY(-2px);
        box-shadow: 0 8px 20px rgba(245, 146, 29, 0.15);
      }

      .tu-hiring-logo {
        width: 48px;
        height: 48px;
        border-radius: 12px;
        border: 1px solid var(--border, #e2e8f0);
        background: #ffffff;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        flex-shrink: 0;
        padding: 5px;
        box-sizing: border-box;
      }

      .tu-hiring-logo img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }

      .tu-hiring-fallback {
        font-size: 0.92rem;
        font-weight: 800;
        color: var(--blue, #1d5ba7);
        letter-spacing: -0.02em;
      }

      .tu-hiring-info {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
        flex: 1;
      }

      .tu-hiring-top-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-width: 0;
      }

      .tu-hiring-company {
        font-size: 0.96rem;
        font-weight: 800;
        color: var(--dark, #0f172a);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        line-height: 1.2;
      }

      .tu-hiring-role {
        font-size: 0.84rem;
        font-weight: 500;
        color: var(--muted, #64748b);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        line-height: 1.25;
      }

      .tu-hiring-tag {
        font-size: 0.67rem;
        font-weight: 800;
        letter-spacing: 0.03em;
        text-transform: uppercase;
        padding: 3px 9px;
        border-radius: 999px;
        white-space: nowrap;
        flex-shrink: 0;
      }

      .tu-hiring-tag.is-hot {
        background: rgba(22, 163, 74, 0.13);
        color: #15803d;
        border: 1px solid rgba(22, 163, 74, 0.3);
      }

      .tu-hiring-tag.is-open {
        background: rgba(245, 146, 29, 0.15);
        color: #c2410c;
        border: 1px solid rgba(245, 146, 29, 0.34);
      }

      [data-theme="dark"] .tu-hiring-tag.is-hot {
        background: rgba(34, 197, 94, 0.18);
        color: #4ade80;
      }

      [data-theme="dark"] .tu-hiring-tag.is-open {
        background: rgba(245, 146, 29, 0.2);
        color: #fbbf24;
      }

      @media (max-width: 680px) {
        .tu-hiring-strip {
          padding: 12px 12px 14px;
          gap: 10px;
          margin: 14px 0 18px;
          border-radius: 15px;
        }
        .tu-hiring-hint {
          display: none;
        }
        .tu-hiring-count {
          font-size: 0.81rem;
        }
        .tu-hiring-card {
          min-width: 240px;
          max-width: 285px;
          padding: 10px 12px;
          gap: 10px;
        }
        .tu-hiring-logo {
          width: 42px;
          height: 42px;
          border-radius: 10px;
        }
        .tu-hiring-company {
          font-size: 0.9rem;
        }
        .tu-hiring-role {
          font-size: 0.8rem;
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
        location: String(j.location || '').trim(),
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

    const prepSub = document.getElementById('prepSubtitle');
    if (prepSub && prepSub.parentNode) {
      return { anchor: prepSub, position: 'afterend', standalone: false };
    }
    const prepHeading = document.getElementById('prepHeading');
    if (prepHeading && prepHeading.parentNode) {
      return { anchor: prepHeading, position: 'afterend', standalone: false };
    }

    const detailCard = document.querySelector('#jobDetailContainer, #expArticleContainer');
    if (detailCard && detailCard.parentNode) {
      return { anchor: detailCard, position: 'beforebegin', standalone: false };
    }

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

    const nav = document.querySelector('.navbar, header');
    if (nav && nav.parentNode) {
      return { anchor: nav, position: 'afterend', standalone: true };
    }

    return null;
  };

  const buildCardHtml = (job, isHome) => {
    const href = isHome ? `/#job-${encodeURIComponent(job._id)}` : `/job/${encodeURIComponent(createJobSlug(job))}`;
    const initials = getInitials(job.company);
    const hot = isRecentJob(job.createdAt);
    const tagLabel = hot ? 'Actively Hiring' : 'Open';
    const tagClass = hot ? 'is-hot' : 'is-open';

    const logoInner = job.logoUrl
      ? `<img src="${escapeHtml(job.logoUrl)}" alt="${escapeHtml(job.company)}" loading="lazy" data-initials="${escapeHtml(initials)}" />`
      : `<span class="tu-hiring-fallback">${escapeHtml(initials)}</span>`;

    return `
      <a href="${href}" class="tu-hiring-card" title="${escapeHtml(job.company)} — ${escapeHtml(job.title)}">
        <span class="tu-hiring-logo">${logoInner}</span>
        <span class="tu-hiring-info">
          <span class="tu-hiring-top-row">
            <span class="tu-hiring-company">${escapeHtml(job.company)}</span>
            <span class="tu-hiring-tag ${tagClass}">${tagLabel}</span>
          </span>
          <span class="tu-hiring-role">${escapeHtml(job.title)}</span>
        </span>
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

    let baseList = data.jobs.slice();
    while (baseList.length < 8) {
      baseList = baseList.concat(data.jobs);
    }

    const singleLoopHtml = baseList.map((j) => buildCardHtml(j, isHome)).join('');
    const durationSec = Math.max(28, Math.round(baseList.length * 3.8));

    const strip = document.createElement('section');
    strip.id = 'tuLiveHiringBanner';
    strip.className = `tu-hiring-strip${mount.standalone ? ' is-standalone' : ''}`;
    strip.setAttribute('aria-label', 'Actively hiring companies');
    strip.innerHTML = `
      <div class="tu-hiring-header">
        <div class="tu-hiring-header-left">
          <span class="tu-hiring-lead">
            <span class="tu-hiring-pulse" aria-hidden="true"></span>
            <span>Actively Hiring</span>
          </span>
          <span class="tu-hiring-count">${data.totalActive} Verified Openings Live</span>
        </div>
        <span class="tu-hiring-hint">Click any role to apply &rarr;</span>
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
