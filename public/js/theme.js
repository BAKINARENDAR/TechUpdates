(() => {
  const THEME_KEY = 'techupdates_theme_v1';
  const root = document.documentElement;

  const getPreferredTheme = () => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {}
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  };

  const syncThemeUI = (mode) => {
    const isDark = mode === 'dark';
    document.querySelectorAll('[data-theme-label]').forEach((el) => {
      el.textContent = isDark ? 'Light theme' : 'Switch theme';
    });
    document.querySelectorAll('[data-theme-icon]').forEach((el) => {
      el.innerHTML = isDark
        ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
        : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    });
  };

  const applyTheme = (mode) => {
    const next = mode === 'dark' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
    syncThemeUI(next);
  };

  // Apply immediately before paint to prevent flicker
  applyTheme(getPreferredTheme());

  window.toggleTuTheme = () => {
    const cur = root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  };

  document.addEventListener('DOMContentLoaded', () => {
    syncThemeUI(root.getAttribute('data-theme') || 'light');

    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        window.toggleTuTheme();
      });
    });

    const menuBtn = document.getElementById('tuMenuToggleBtn');
    const menuPop = document.getElementById('tuMenuPopover');

    if (menuBtn && menuPop) {
      const closeMenu = () => {
        menuPop.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      };

      menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = !menuPop.classList.contains('open');
        menuPop.classList.toggle('open', willOpen);
        menuBtn.setAttribute('aria-expanded', String(willOpen));
      });

      document.addEventListener('click', (e) => {
        if (!menuPop.contains(e.target) && !menuBtn.contains(e.target)) {
          closeMenu();
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeMenu();
      });
    }
  });
})();
