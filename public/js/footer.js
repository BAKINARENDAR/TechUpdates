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

  const normalizePrepNavLink = () => {
    const link = document.querySelector('.nav-links > a[href="/prep"]');
    if (link) link.textContent = 'Prep';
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
    normalizePrepNavLink();
    loadGlobalWidgets();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
