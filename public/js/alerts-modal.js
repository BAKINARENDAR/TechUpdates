(() => {
  if (typeof window === 'undefined') return;
  if (/^\/(?:admin|signin)/i.test(window.location.pathname)) return;

  const WHATSAPP_URL = 'https://whatsapp.com/channel/0029VbEJ93iIN9if0LgnBk3N';
  const LINKEDIN_URL = 'https://www.linkedin.com/in/bakinarendar';
  const DESKTOP_GIF = '/images/cheetah_desktop.gif';
  const MOBILE_GIF = '/images/cheetah_mobile.gif';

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
        max-width: 530px;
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
        position: relative;
        border: 1px solid var(--border, #e2e8f0);
        border-radius: 15px;
        overflow: hidden;
        background: #e8eff6;
        margin-bottom: 16px;
      }

      .tu-am-stage {
        position: relative;
        width: 100%;
        height: 144px;
        background: #e8eff6;
        overflow: hidden;
      }

      .tu-am-gif-pic {
        display: block;
        width: 100%;
        height: 100%;
      }

      .tu-am-gif {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: left center;
        display: block;
      }
      [data-theme="dark"] .tu-am-gif {
        filter: brightness(0.94);
      }

      .tu-am-close {
        position: absolute;
        top: 10px;
        right: 10px;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 1px solid rgba(15, 23, 42, 0.12);
        background: rgba(255, 255, 255, 0.94);
        color: #475569;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        z-index: 4;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.12);
        transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
      }
      .tu-am-close:hover {
        color: #0f172a;
        border-color: #0f172a;
        background: #ffffff;
      }

      .tu-am-target-pill {
        position: absolute;
        right: 16px;
        bottom: 24px;
        z-index: 3;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 8px 14px;
        border-radius: 999px;
        background: var(--orange, #f5921d);
        color: #ffffff;
        font-size: 0.74rem;
        font-weight: 800;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        white-space: nowrap;
        box-shadow: 0 6px 16px rgba(245, 146, 29, 0.32);
      }

      .tu-am-cap {
        padding: 8px 14px;
        font-size: 0.76rem;
        color: #475569;
        background: #dde7f2;
        border-top: 1px solid rgba(15, 23, 42, 0.06);
        font-weight: 500;
      }
      [data-theme="dark"] .tu-am-cap {
        color: #cbd5e1;
        background: #162032;
        border-top-color: var(--border, #263042);
      }

      .tu-am-body { display: block; }

      .tu-am-kicker {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 11px;
        border-radius: 999px;
        border: 1px solid var(--border, #e2e8f0);
        background: var(--bg-soft, #f8fafc);
        color: var(--dark, #0f172a);
        font-size: 0.69rem;
        font-weight: 800;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        margin-bottom: 9px;
      }

      .tu-am-pulse {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #16a34a;
        flex-shrink: 0;
      }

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
        }

        .tu-am-stage {
          height: 112px;
          display: flex;
          align-items: stretch;
        }

        .tu-am-gif-pic {
          position: relative;
          width: 64%;
          height: 100%;
          flex-shrink: 0;
        }
        .tu-am-gif-pic::after {
          content: "";
          position: absolute;
          top: 0;
          right: 0;
          bottom: 0;
          width: 26px;
          background: linear-gradient(90deg, rgba(232, 239, 246, 0), #e8eff6);
          pointer-events: none;
        }

        .tu-am-target-pill {
          right: 12px;
          bottom: 14px;
          padding: 6px 11px;
          font-size: 0.68rem;
        }

        .tu-am-cap,
        .tu-am-kicker,
        .tu-am-sub-desktop,
        .tu-am-s-sub,
        .tu-am-s-ext {
          display: none;
        }

        .tu-am-body {
          padding: 14px 16px calc(16px + env(safe-area-inset-bottom, 0px));
        }

        .tu-am-title { font-size: 1.22rem; margin-bottom: 4px; }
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

    const overlay = document.createElement('div');
    overlay.id = 'tuAlertsModalOverlay';
    overlay.className = 'tu-am-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'tuAmHeading');

    overlay.innerHTML = `
      <div class="tu-am-dialog">
        <div class="tu-am-banner">
          <button type="button" class="tu-am-close" id="tuAmCloseBtn" aria-label="Close alerts popup">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>

          <div class="tu-am-stage" aria-hidden="true">
            <picture class="tu-am-gif-pic">
              <source media="(max-width: 640px)" srcset="${MOBILE_GIF}" />
              <img src="${DESKTOP_GIF}" alt="" class="tu-am-gif" />
            </picture>
            <span class="tu-am-target-pill">
              <span>First to Apply</span>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            </span>
          </div>

          <div class="tu-am-cap">Live footage of you applying before the portal closes</div>
        </div>

        <div class="tu-am-body">
          <div class="tu-am-kicker">
            <span class="tu-am-pulse" aria-hidden="true"></span>
            <span>Daily Job Alerts</span>
          </div>

          <h2 class="tu-am-title" id="tuAmHeading">Beat the crowd to <span>good tech roles.</span></h2>
          <p class="tu-am-sub tu-am-sub-desktop">Verified software internships, off-campus drives, and company-wise DSA &amp; Aptitude updates — before portals close.</p>
          <p class="tu-am-sub tu-am-sub-mobile">Daily verified internships &amp; off-campus drives.</p>

          <div class="tu-am-socials">
            <a href="${WHATSAPP_URL}" target="_blank" rel="noopener noreferrer" class="tu-am-social-card">
              <span class="tu-am-s-icon is-wa" aria-hidden="true">
                <svg width='22' height='22' viewBox='0 0 24 24' fill='currentColor'><path d='M12.031 2C6.51 2 2.02 6.49 2.02 12.01c0 1.76.46 3.48 1.34 5L2 22l5.12-1.34a9.97 9.97 0 0 0 4.91 1.29h.01c5.52 0 10.01-4.49 10.01-10.01A9.95 9.95 0 0 0 19.12 4.9 9.94 9.94 0 0 0 12.03 2Zm0 18.25h-.01a8.29 8.29 0 0 1-4.22-1.15l-.3-.18-3.04.8.81-2.96-.2-.31a8.25 8.25 0 0 1-1.27-4.44c0-4.56 3.71-8.27 8.28-8.27 2.21 0 4.29.86 5.85 2.43a8.22 8.22 0 0 1 2.42 5.85c0 4.56-3.71 8.23-8.32 8.23Zm4.54-6.19c-.25-.12-1.47-.73-1.7-.81-.23-.08-.39-.12-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.13-.56-1.35-.77-1.85-.2-.49-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.13.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.07-.1-.23-.16-.48-.29Z'/></svg>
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

    const closeModal = () => {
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
