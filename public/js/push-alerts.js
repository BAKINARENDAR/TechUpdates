(() => {
  if (typeof window === 'undefined') return;
  if (/^\/(?:admin|signin)/i.test(window.location.pathname)) return;
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
  if (!window.isSecureContext && window.location.hostname !== 'localhost') return;

  const PROMPT_SEEN_KEY = 'tu_push_prompt_shown_v1';
  const SESSION_SYNC_KEY = 'tu_push_synced_session_v1';

  let cachedVapidKey = null;
  let swRegPromise = null;

  const injectStyles = () => {
    if (document.getElementById('tuPushStyles')) return;
    const style = document.createElement('style');
    style.id = 'tuPushStyles';
    style.textContent = `
      .tu-push-card {
        position: fixed;
        right: 20px;
        bottom: 22px;
        z-index: 1450;
        width: min(372px, calc(100vw - 24px));
        background: var(--surface-glass-strong, #ffffff);
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        border: 1px solid var(--border, #e2e8f0);
        border-radius: 18px;
        padding: 16px 16px 14px;
        box-shadow: 0 18px 42px rgba(15, 23, 42, 0.18);
        font-family: 'Roboto', -apple-system, BlinkMacSystemFont, sans-serif;
        color: var(--text, #1e293b);
        opacity: 0;
        transform: translateY(14px) scale(0.98);
        transition: opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1), transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .tu-push-card.is-open {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
      .tu-push-top {
        display: flex;
        align-items: flex-start;
        gap: 12px;
      }
      .tu-push-icon {
        width: 42px;
        height: 42px;
        border-radius: 12px;
        border: 1px solid var(--border, #e2e8f0);
        background: var(--surface, #ffffff);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        padding: 6px;
      }
      .tu-push-icon img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }
      .tu-push-copy {
        flex: 1;
        min-width: 0;
      }
      .tu-push-title {
        font-size: 0.94rem;
        font-weight: 800;
        color: var(--dark, #0f172a);
        line-height: 1.28;
        margin-bottom: 4px;
      }
      .tu-push-desc {
        font-size: 0.82rem;
        color: var(--muted, #64748b);
        line-height: 1.46;
      }
      .tu-push-close {
        border: none;
        background: transparent;
        color: var(--muted, #64748b);
        width: 26px;
        height: 26px;
        border-radius: 50%;
        font-size: 1.15rem;
        line-height: 1;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        margin: -2px -4px 0 0;
      }
      .tu-push-close:hover {
        background: var(--chip-bg, #f1f5f9);
        color: var(--dark, #0f172a);
      }
      .tu-push-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 13px;
      }
      .tu-push-later {
        height: 35px;
        padding: 0 14px;
        border-radius: 999px;
        border: 1px solid var(--border, #e2e8f0);
        background: var(--surface, #ffffff);
        color: var(--muted, #64748b);
        font-family: inherit;
        font-size: 0.81rem;
        font-weight: 600;
        cursor: pointer;
      }
      .tu-push-later:hover {
        color: var(--dark, #0f172a);
        border-color: var(--blue, #1d5ba7);
      }
      .tu-push-allow {
        height: 35px;
        padding: 0 16px;
        border-radius: 999px;
        border: none;
        background: var(--orange, #f5921d);
        color: #ffffff;
        font-family: inherit;
        font-size: 0.82rem;
        font-weight: 700;
        cursor: pointer;
        transition: background-color 0.16s ease, transform 0.15s ease;
      }
      .tu-push-allow:hover:not(:disabled) {
        background: var(--orange-hover, #df7d0b);
        transform: translateY(-1px);
      }
      .tu-push-allow:disabled {
        opacity: 0.65;
        cursor: not-allowed;
      }
      .tu-push-toast {
        position: fixed;
        right: 20px;
        bottom: 22px;
        z-index: 1500;
        background: var(--dark, #0f172a);
        color: var(--bg, #f8fafc);
        padding: 10px 16px;
        border-radius: 999px;
        font-family: 'Roboto', -apple-system, BlinkMacSystemFont, sans-serif;
        font-size: 0.83rem;
        font-weight: 600;
        box-shadow: 0 12px 30px rgba(15, 23, 42, 0.24);
        opacity: 0;
        transform: translateY(10px);
        transition: opacity 0.2s ease, transform 0.2s ease;
        pointer-events: none;
      }
      .tu-push-toast.is-open {
        opacity: 1;
        transform: translateY(0);
      }
      .tu-bell-active {
        border-color: rgba(34, 197, 94, 0.45) !important;
        color: #16a34a !important;
      }
      [data-theme="dark"] .tu-bell-active {
        color: #4ade80 !important;
      }
      @media (max-width: 820px) {
        .tu-push-card {
          top: 68px;
          bottom: auto;
          left: 12px;
          right: 12px;
          width: auto;
          transform: translateY(-10px) scale(0.98);
        }
        .tu-push-toast {
          bottom: 84px;
          left: 14px;
          right: 14px;
          text-align: center;
        }
      }
    `;
    document.head.appendChild(style);
  };

  const showToast = (msg) => {
    injectStyles();
    let toast = document.getElementById('tuPushToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'tuPushToast';
      toast.className = 'tu-push-toast';
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    requestAnimationFrame(() => toast.classList.add('is-open'));
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove('is-open'), 3200);
  };

  const urlBase64ToUint8Array = (base64String) => {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const output = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      output[i] = rawData.charCodeAt(i);
    }
    return output;
  };

  const fetchVapidKey = async () => {
    if (cachedVapidKey !== null) return cachedVapidKey;
    try {
      const res = await fetch('/api/push/vapid-key', { cache: 'no-store' });
      if (!res.ok) return '';
      const data = await res.json();
      cachedVapidKey = data && data.enabled && data.publicKey ? data.publicKey : '';
      return cachedVapidKey;
    } catch {
      return '';
    }
  };

  const getRegistration = () => {
    if (!swRegPromise) {
      swRegPromise = navigator.serviceWorker.register('/sw.js', { scope: '/' });
    }
    return swRegPromise;
  };

  const updateBellUI = (subscribed) => {
    const bells = findBellButtons();
    bells.forEach((btn) => {
      btn.classList.toggle('tu-bell-active', Boolean(subscribed));
      btn.setAttribute(
        'title',
        subscribed ? 'Job alerts enabled on this device' : 'Enable instant job alerts'
      );
    });
  };

  const subscribeCurrentDevice = async ({ silent = false } = {}) => {
    const publicKey = await fetchVapidKey();
    if (!publicKey) {
      if (!silent) showToast('Job alerts are being set up. Try again shortly.');
      return false;
    }

    const reg = await getRegistration();
    await navigator.serviceWorker.ready;

    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      });
    }

    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription })
    });

    if (res.ok) {
      try {
        localStorage.setItem(PROMPT_SEEN_KEY, '1');
        sessionStorage.setItem(SESSION_SYNC_KEY, '1');
      } catch {}
      updateBellUI(true);
      if (!silent) showToast('Job alerts enabled! You will get notified when new roles drop.');
      return true;
    }
    return false;
  };

  const requestAndSubscribe = async (buttonEl = null) => {
    if (buttonEl) {
      buttonEl.disabled = true;
      buttonEl.textContent = 'Enabling...';
    }
    try {
      localStorage.setItem(PROMPT_SEEN_KEY, '1');
    } catch {}

    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        await subscribeCurrentDevice({ silent: false });
        return true;
      }
      if (permission === 'denied') {
        showToast('Notifications blocked in browser settings.');
      }
      return false;
    } catch {
      showToast('Could not enable alerts on this browser.');
      return false;
    } finally {
      if (buttonEl) {
        buttonEl.disabled = false;
        buttonEl.textContent = 'Allow Alerts';
      }
    }
  };

  const findBellButtons = () => {
    const found = new Set();
    document.querySelectorAll('#tuNotifBtn, [data-push-toggle]').forEach((el) => found.add(el));
    document.querySelectorAll('.navbar .nav-icon-btn').forEach((btn) => {
      if (btn.id === 'tuMenuToggleBtn') return;
      const aria = `${btn.getAttribute('aria-label') || ''} ${btn.getAttribute('title') || ''}`.toLowerCase();
      if (/notif|alert|bell/.test(aria)) {
        found.add(btn);
        return;
      }
      const svgHtml = btn.innerHTML || '';
      if (/M18\s+8A6\s+6/i.test(svgHtml)) {
        found.add(btn);
      }
    });
    return [...found];
  };

  const bindBellButtons = () => {
    const bells = findBellButtons();
    bells.forEach((btn) => {
      if (btn.dataset.pushBound === '1') return;
      btn.dataset.pushBound = '1';
      btn.addEventListener('click', async (e) => {
        if (btn.tagName === 'A') e.preventDefault();
        if (Notification.permission === 'denied') {
          showToast('Alerts are blocked. Enable notifications in your browser site settings.');
          return;
        }
        if (Notification.permission === 'granted') {
          const ok = await subscribeCurrentDevice({ silent: true });
          showToast(ok ? 'Instant job alerts are active on this device.' : 'Could not verify alerts.');
          return;
        }
        await requestAndSubscribe();
      });
    });
  };

  const showOneTimePrompt = async () => {
    try {
      if (localStorage.getItem(PROMPT_SEEN_KEY) === '1') return;
    } catch {
      return;
    }

    const publicKey = await fetchVapidKey();
    if (!publicKey) return;

    // Mark seen immediately so refreshing or closing never triggers it a second time on this device
    try {
      localStorage.setItem(PROMPT_SEEN_KEY, '1');
    } catch {}

    injectStyles();

    const card = document.createElement('aside');
    card.id = 'tuPushPrompt';
    card.className = 'tu-push-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Job alert notifications');
    card.innerHTML = `
      <div class="tu-push-top">
        <div class="tu-push-icon">
          <img src="/images/logo2.png" alt="TechUpdates" />
        </div>
        <div class="tu-push-copy">
          <div class="tu-push-title">Get Instant Job &amp; Internship Alerts</div>
          <div class="tu-push-desc">Receive a direct mobile/Chrome notification with the company logo &amp; role the moment a verified drive goes live.</div>
        </div>
        <button type="button" class="tu-push-close" aria-label="Dismiss">&times;</button>
      </div>
      <div class="tu-push-actions">
        <button type="button" class="tu-push-later">Not now</button>
        <button type="button" class="tu-push-allow">Allow Alerts</button>
      </div>
    `;

    document.body.appendChild(card);
    requestAnimationFrame(() => card.classList.add('is-open'));

    const closeCard = () => {
      card.classList.remove('is-open');
      setTimeout(() => card.remove(), 240);
    };

    card.querySelector('.tu-push-close').addEventListener('click', closeCard);
    card.querySelector('.tu-push-later').addEventListener('click', closeCard);
    card.querySelector('.tu-push-allow').addEventListener('click', async (e) => {
      await requestAndSubscribe(e.currentTarget);
      closeCard();
    });
  };

  const init = async () => {
    bindBellButtons();

    if (Notification.permission === 'granted') {
      try {
        localStorage.setItem(PROMPT_SEEN_KEY, '1');
      } catch {}
      updateBellUI(true);
      try {
        if (sessionStorage.getItem(SESSION_SYNC_KEY) !== '1') {
          await subscribeCurrentDevice({ silent: true });
        }
      } catch {}
      return;
    }

    if (Notification.permission === 'denied') {
      try {
        localStorage.setItem(PROMPT_SEEN_KEY, '1');
      } catch {}
      return;
    }

    // Default state: show the one-time prompt smoothly after page settles
    try {
      if (localStorage.getItem(PROMPT_SEEN_KEY) === '1') return;
    } catch {
      return;
    }

    setTimeout(showOneTimePrompt, 2500);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
