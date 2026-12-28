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
          <p>Tech jobs, DSA sheets, OA questions, and interview notes.</p>
        </div>
        <div class="tu-footer-col">
          <h4>Platform</h4>
          <a href="/">Jobs</a>
          <a href="/prep">Prep Hub</a>
          <a href="/oa">OA Questions</a>
          <a href="/experiences">Experiences</a>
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

  const loadScriptOnce = (id, src) => {
    if (document.getElementById(id)) return;
    const s = document.createElement('script');
    s.id = id;
    s.src = src;
    s.defer = true;
    document.body.appendChild(s);
  };

  const loadGlobalWidgets = () => {
    if (/^\/(?:admin|signin)/i.test(window.location.pathname)) return;
    loadScriptOnce('tuPushAlertsScript', '/js/push-alerts.js?v=2');
    loadScriptOnce('tuHiringBannerScript', '/js/hiring-banner.js?v=2');
  };

  const boot = () => {
    renderFooter();
    loadGlobalWidgets();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
