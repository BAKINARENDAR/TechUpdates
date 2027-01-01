(() => {
  if (typeof window === 'undefined') return;
  if (/^\/(?:admin|signin)/i.test(window.location.pathname)) return;

  const WHATSAPP_URL = 'https://whatsapp.com/channel/0029VbEJ93iIN9if0LgnBk3N';
  const LINKEDIN_URL = 'https://www.linkedin.com/in/bakinarendar';

  const SAMPLE_ALERTS = [
    {
      role: 'SDE Intern — Off-Campus Drive',
      meta: 'Official career portal · Just now',
      tag: 'Live'
    },
    {
      role: 'Software Engineer (Fresher / 2027)',
      meta: 'Direct company apply link · 2m ago',
      tag: 'New'
    },
    {
      role: 'Company-Wise DSA & Aptitude PYQs',
      meta: 'TCS, Infosys, Amazon & more · Updated',
      tag: 'Prep'
    }
  ];

  const injectStyles = () => {
    if (document.getElementById('tuAlertsModalStyles')) return;
    const style = document.createElement('style');
    style.id = 'tuAlertsModalStyles';
    style.textContent = `
      .tu-am-overlay {
        position: fixed;
        inset: 0;
        z-index: 2600;
        background: rgba(15, 23, 42, 0.54);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        opacity: 0;
        transition: opacity 0.2s ease;
        font-family: 'Roboto', -apple-system, BlinkMacSystemFont, sans-serif;
      }
      .tu-am-overlay.is-open { opacity: 1; }

      .tu-am-dialog {
        position: relative;
        width: 100%;
        max-width: 520px;
        max-height: 92vh;
        overflow-y: auto;
        background: var(--surface, #ffffff);
        color: var(--text, #1e293b);
        border: 1px solid var(--border, #e2e8f0);
        border-radius: 22px;
        padding: 18px 20px 18px;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.24);
        transform: translateY(12px) scale(0.98);
        transition: transform 0.22s ease;
        box-sizing: border-box;
      }
      .tu-am-overlay.is-open .tu-am-dialog { transform: translateY(0) scale(1); }

      .tu-am-banner {
        border: 1px solid var(--border, #e2e8f0);
        border-radius: 15px;
        background: linear-gradient(135deg, rgba(29, 91, 167, 0.07) 0%, rgba(245, 146, 29, 0.06) 100%), var(--bg-soft, #f8fafc);
        padding: 12px 14px 14px;
        margin-bottom: 16px;
      }
      [data-theme="dark"] .tu-am-banner {
        background: linear-gradient(135deg, rgba(59, 130, 246, 0.12) 0%, rgba(245, 146, 29, 0.08) 100%), var(--bg-soft, #0f172a);
      }

      .tu-am-banner-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 11px;
      }

      .tu-am-live-badge {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 4px 10px;
        border-radius: 999px;
        background: var(--surface, #ffffff);
        border: 1px solid var(--border, #e2e8f0);
        color: var(--dark, #0f172a);
        font-size: 0.7rem;
        font-weight: 800;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }

      .tu-am-pulse {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #16a34a;
        box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.55);
        animation: tuAmPulse 1.8s infinite;
        flex-shrink: 0;
      }
      @keyframes tuAmPulse {
        0% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.5); }
        70% { box-shadow: 0 0 0 6px rgba(22, 163, 74, 0); }
        100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0); }
      }

      .tu-am-close {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 1px solid var(--border, #e2e8f0);
        background: var(--surface, #ffffff);
        color: var(--muted, #64748b);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        flex-shrink: 0;
        transition: color 0.15s ease, border-color 0.15s ease;
      }
      .tu-am-close:hover {
        color: var(--dark, #0f172a);
        border-color: var(--dark, #0f172a);
      }

      .tu-am-preview-card {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 13px;
        border-radius: 12px;
        background: var(--surface, #ffffff);
        border: 1px solid var(--border, #e2e8f0);
        box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);
        transition: opacity 0.22s ease, transform 0.22s ease;
      }
      .tu-am-preview-card.is-switching {
        opacity: 0;
        transform: translateY(4px);
      }

      .tu-am-preview-logo {
        width: 38px;
        height: 38px;
        border-radius: 10px;
        border: 1px solid var(--border, #e2e8f0);
        background: var(--bg-soft, #f8fafc);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        flex-shrink: 0;
        padding: 5px;
        box-sizing: border-box;
        font-size: 0.78rem;
        font-weight: 900;
        color: var(--blue, #1d5ba7);
      }
      .tu-am-preview-logo img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }

      .tu-am-preview-text { flex: 1; min-width: 0; }
      .tu-am-preview-role {
        font-size: 0.88rem;
        font-weight: 700;
        color: var(--dark, #0f172a);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        line-height: 1.3;
      }
      .tu-am-preview-meta {
        font-size: 0.75rem;
        color: var(--muted, #64748b);
        margin-top: 2px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .tu-am-preview-tag {
        padding: 4px 10px;
        border-radius: 999px;
        background: rgba(29, 91, 167, 0.1);
        color: var(--blue, #1d5ba7);
        font-size: 0.72rem;
        font-weight: 700;
        flex-shrink: 0;
      }
      [data-theme="dark"] .tu-am-preview-tag {
        background: rgba(96, 165, 250, 0.16);
        color: #60a5fa;
      }

      .tu-am-dots {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        margin-top: 10px;
      }
      .tu-am-dots span {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: var(--border, #cbd5e1);
        transition: width 0.2s ease, background-color 0.2s ease;
      }
      .tu-am-dots span.active {
        width: 18px;
        background: var(--blue, #1d5ba7);
      }

      .tu-am-body { display: block; }

      .tu-am-title {
        margin: 0 0 6px;
        font-size: 1.48rem;
        font-weight: 900;
        line-height: 1.18;
        letter-spacing: -0.02em;
        color: var(--dark, #0f172a);
      }
      .tu-am-title span { color: var(--orange, #f5921d); }

      .tu-am-sub {
        margin: 0 0 16px;
        font-size: 0.89rem;
        line-height: 1.5;
        color: var(--muted, #64748b);
      }
      .tu-am-sub-mobile { display: none; }

      .tu-am-socials {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        margin-bottom: 12px;
      }

      .tu-am-social-card {
        display: flex;
        align-items: center;
        gap: 11px;
        padding: 12px 13px;
        border-radius: 13px;
        border: 1px solid var(--border, #e2e8f0);
        background: var(--bg-soft, #f8fafc);
        text-decoration: none !important;
        color: var(--dark, #0f172a);
        transition: border-color 0.15s ease, background-color 0.15s ease;
      }
      .tu-am-social-card:hover {
        border-color: var(--dark, #0f172a);
        background: var(--surface, #ffffff);
      }

      .tu-am-s-icon {
        width: 38px;
        height: 38px;
        border-radius: 10px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        color: #ffffff;
      }
      .tu-am-s-icon.is-wa { background: #22c55e; }
      .tu-am-s-icon.is-li { background: #0a66c2; }

      .tu-am-s-body { flex: 1; min-width: 0; }
      .tu-am-s-title {
        display: block;
        font-size: 0.85rem;
        font-weight: 700;
        color: var(--dark, #0f172a);
        line-height: 1.25;
      }
      .tu-am-s-title-short { display: none; }
      .tu-am-s-sub {
        display: block;
        font-size: 0.74rem;
        color: var(--muted, #64748b);
        line-height: 1.35;
        margin-top: 2px;
      }

      .tu-am-s-ext {
        color: var(--muted, #64748b);
        flex-shrink: 0;
        display: inline-flex;
      }

      .tu-am-ignore {
        text-align: center;
        font-size: 0.75rem;
        color: var(--muted, #64748b);
        margin: 0;
      }

      @media (max-width: 640px) {
        .tu-am-overlay {
          align-items: flex-end;
          justify-content: center;
          padding: 0;
        }
        .tu-am-dialog {
          max-width: 100%;
          max-height: 85vh;
          border-radius: 22px 22px 0 0;
          border-left: 0;
          border-right: 0;
          border-bottom: 0;
          padding: 0;
          transform: translateY(100%);
        }
        .tu-am-overlay.is-open .tu-am-dialog { transform: translateY(0); }

        .tu-am-banner {
          margin: 0;
          border: 0;
          border-bottom: 1px solid var(--border, #e2e8f0);
          border-radius: 22px 22px 0 0;
          padding: 12px 14px;
        }
        .tu-am-banner-top { margin-bottom: 9px; }
        .tu-am-preview-card { padding: 10px 11px; gap: 10px; }
        .tu-am-preview-logo { width: 34px; height: 34px; }
        .tu-am-preview-role { font-size: 0.83rem; }
        .tu-am-dots { margin-top: 8px; }

        .tu-am-body {
          padding: 14px 16px calc(16px + env(safe-area-inset-bottom, 0px));
        }
        .tu-am-title { font-size: 1.22rem; margin-bottom: 4px; }
        .tu-am-sub-desktop,
        .tu-am-s-sub,
        .tu-am-s-ext { display: none; }
        .tu-am-sub-mobile {
          display: block;
          margin: 0 0 13px;
          font-size: 0.83rem;
          line-height: 1.4;
        }

        .tu-am-socials {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          margin-bottom: 10px;
        }
        .tu-am-social-card {
          justify-content: center;
          padding: 10px 12px;
          gap: 9px;
          border-radius: 12px;
          background: var(--surface, #ffffff);
        }
        .tu-am-s-icon { width: 28px; height: 28px; border-radius: 8px; }
        .tu-am-s-icon svg { width: 16px; height: 16px; }
        .tu-am-s-body { flex: 0 1 auto; }
        .tu-am-s-title-full { display: none; }
        .tu-am-s-title-short { display: block; font-size: 0.88rem; }
        .tu-am-ignore { font-size: 0.72rem; }
      }
    `;
    document.head.appendChild(style);
  };

  const openModal = () => {
    if (document.getElementById('tuAlertsModalOverlay')) return;
    injectStyles();

    const first = SAMPLE_ALERTS[0];
    const overlay = document.createElement('div');
    overlay.id = 'tuAlertsModalOverlay';
    overlay.className = 'tu-am-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'tuAmHeading');

    overlay.innerHTML = `
      <div class="tu-am-dialog">
        <div class="tu-am-banner">
          <div class="tu-am-banner-top">
            <span class="tu-am-live-badge">
              <span class="tu-am-pulse" aria-hidden="true"></span>
              <span>Daily Job Alerts</span>
            </span>
            <button type="button" class="tu-am-close" id="tuAmCloseBtn" aria-label="Close alerts popup">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>

          <div class="tu-am-preview-card" id="tuAmPreviewCard" aria-hidden="true">
            <span class="tu-am-preview-logo">
              <img src="/images/logo2.png" alt="" onerror="this.parentElement.textContent='TU'" />
            </span>
            <div class="tu-am-preview-text">
              <div class="tu-am-preview-role" id="tuAmPrevRole">${first.role}</div>
              <div class="tu-am-preview-meta" id="tuAmPrevMeta">${first.meta}</div>
            </div>
            <span class="tu-am-preview-tag" id="tuAmPrevTag">${first.tag}</span>
          </div>

          <div class="tu-am-dots" id="tuAmDots" aria-hidden="true">
            ${SAMPLE_ALERTS.map((_, i) => `<span class="${i === 0 ? 'active' : ''}"></span>`).join('')}
          </div>
        </div>

        <div class="tu-am-body">
          <h2 class="tu-am-title" id="tuAmHeading">Beat the crowd to <span>good tech roles.</span></h2>
          <p class="tu-am-sub tu-am-sub-desktop">Verified software internships, off-campus drives, and company-wise DSA &amp; Aptitude updates — before portals close.</p>
          <p class="tu-am-sub tu-am-sub-mobile">Daily verified internships &amp; off-campus drives.</p>

          <div class="tu-am-socials">
            <a href="${WHATSAPP_URL}" target="_blank" rel="noopener noreferrer" class="tu-am-social-card">
              <span class="tu-am-s-icon is-wa" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
              </span>
              <span class="tu-am-s-body">
                <span class="tu-am-s-title tu-am-s-title-full">WhatsApp Channel</span>
                <span class="tu-am-s-title tu-am-s-title-short">WhatsApp</span>
                <span class="tu-am-s-sub">Instant alerts on your phone</span>
              </span>
              <span class="tu-am-s-ext" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              </span>
            </a>

            <a href="${LINKEDIN_URL}" target="_blank" rel="noopener noreferrer" class="tu-am-social-card">
              <span class="tu-am-s-icon is-li" aria-hidden="true">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.16 8.22C14.37 8.22 13.48 9.2 13.02 9.93V8.5H9.65C9.7 9.48 9.65 19.5 9.65 19.5H13.02V13.36C13.02 13.02 13.05 12.69 13.15 12.45C13.42 11.78 14.03 11.09 15.07 11.09C16.41 11.09 17.06 12.11 17.06 13.6V19.5H20.44V13.02Z"/></svg>
              </span>
              <span class="tu-am-s-body">
                <span class="tu-am-s-title tu-am-s-title-full">Follow on LinkedIn</span>
                <span class="tu-am-s-title tu-am-s-title-short">LinkedIn</span>
                <span class="tu-am-s-sub">Verified roles &amp; prep notes</span>
              </span>
              <span class="tu-am-s-ext" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>
              </span>
            </a>
          </div>

          <p class="tu-am-ignore">Already joined? Just close this and continue.</p>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('is-open'));

    const cardEl = document.getElementById('tuAmPreviewCard');
    const roleEl = document.getElementById('tuAmPrevRole');
    const metaEl = document.getElementById('tuAmPrevMeta');
    const tagEl = document.getElementById('tuAmPrevTag');
    const dotEls = overlay.querySelectorAll('#tuAmDots span');
    let idx = 0;

    const cycleTimer = setInterval(() => {
      idx = (idx + 1) % SAMPLE_ALERTS.length;
      const next = SAMPLE_ALERTS[idx];
      if (!cardEl) return;
      cardEl.classList.add('is-switching');
      setTimeout(() => {
        if (!roleEl || !metaEl || !tagEl) return;
        roleEl.textContent = next.role;
        metaEl.textContent = next.meta;
        tagEl.textContent = next.tag;
        dotEls.forEach((d, i) => d.classList.toggle('active', i === idx));
        cardEl.classList.remove('is-switching');
      }, 200);
    }, 2600);

    const closeModal = () => {
      clearInterval(cycleTimer);
      overlay.classList.remove('is-open');
      setTimeout(() => overlay.remove(), 200);
      document.removeEventListener('keydown', onKeyDown);
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', onKeyDown);

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
    document.getElementById('tuAmCloseBtn')?.addEventListener('click', closeModal);
  };

  const boot = () => {
    setTimeout(openModal, 900);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
