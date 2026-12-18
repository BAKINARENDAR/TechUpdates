(() => {
  const THEME_KEY = 'techupdates_theme_v1';

  const getInitialTheme = () => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {}
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  };

  const SUN_SVG =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

  const MOON_SVG =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  const applyTheme = (theme) => {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}

    document.querySelectorAll('[data-theme-icon]').forEach((el) => {
      el.innerHTML = next === 'dark' ? SUN_SVG : MOON_SVG;
    });
    document.querySelectorAll('[data-theme-label]').forEach((el) => {
      el.textContent = next === 'dark' ? 'Light mode' : 'Dark mode';
    });
  };

  // Apply immediately in <head> to prevent theme flash
  applyTheme(getInitialTheme());

  document.addEventListener('DOMContentLoaded', () => {
    // Sync toggle button icons/labels once DOM is ready
    applyTheme(document.documentElement.getAttribute('data-theme') || getInitialTheme());

    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') || 'light';
        applyTheme(current === 'dark' ? 'light' : 'dark');
      });
    });

    // Navbar hamburger menu popover
    const menuBtn = document.getElementById('tuMenuToggleBtn');
    const menuPopover = document.getElementById('tuMenuPopover');

    if (menuBtn && menuPopover) {
      menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = menuPopover.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(isOpen));
      });

      document.addEventListener('click', (e) => {
        if (!menuPopover.contains(e.target) && !menuBtn.contains(e.target)) {
          menuPopover.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          menuPopover.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    // Hydrate signed-in state in navbar across all pages
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || !data.user) return;
        const firstName = String(data.user.name || 'Account').split(' ')[0];
        document.querySelectorAll('.nav-signin-pill').forEach((el) => {
          el.textContent = `${firstName} · Sign out`;
          el.setAttribute('href', '#logout');
          el.addEventListener('click', async (ev) => {
            ev.preventDefault();
            await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
            window.location.reload();
          });
        });

        // Merge cloud-synced DSA progress into localStorage
        if (Array.isArray(data.user.solvedProblems) && data.user.solvedProblems.length) {
          try {
            const local = JSON.parse(localStorage.getItem('techupdates_prep_solved_v1') || '[]');
            const merged = [...new Set([...(Array.isArray(local) ? local : []), ...data.user.solvedProblems])];
            localStorage.setItem('techupdates_prep_solved_v1', JSON.stringify(merged));
          } catch {}
        }
      })
      .catch(() => {});
  });
})();
