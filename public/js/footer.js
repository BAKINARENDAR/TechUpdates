(() => {
  const styleId = 'tu-compact-footer-style';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      .tu-footer {
        background: var(--surface);
        border-top: 1px solid var(--border);
        padding: 28px 20px 84px;
        color: var(--muted);
        font-size: 0.86rem;
      }
      .tu-footer-inner {
        max-width: 1040px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: 1.4fr repeat(3, minmax(0, 1fr));
        gap: 24px;
        align-items: start;
      }
      .tu-footer-brand img {
        height: 28px;
        width: auto;
        display: block;
        margin-bottom: 8px;
      }
      .tu-footer-brand p {
        max-width: 260px;
        line-height: 1.5;
        font-size: 0.83rem;
      }
      .tu-footer-col h4 {
        font-size: 0.78rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--dark);
        margin-bottom: 8px;
      }
      .tu-footer-col a {
        display: block;
        color: var(--muted);
        padding: 3px 0;
        font-size: 0.84rem;
        transition: color 0.15s ease;
      }
      .tu-footer-col a:hover {
        color: var(--blue);
      }
      .tu-footer-bottom {
        max-width: 1040px;
        margin: 18px auto 0;
        padding-top: 14px;
        border-top: 1px solid var(--border);
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        font-size: 0.78rem;
      }
      @media (max-width: 760px) {
        .tu-footer-inner {
          grid-template-columns: 1fr 1fr;
        }
        .tu-footer-brand {
          grid-column: 1 / -1;
        }
      }
    `;
    document.head.appendChild(style);
  }

  const renderFooter = () => {
    const existing = document.getElementById('tuCompactFooter') || document.querySelector('footer.footer-blue') || document.querySelector('footer');
    const html = `
      <div class="tu-footer-inner">
        <div class="tu-footer-brand">
          <a href="/"><img src="/images/logo1.png" alt="TechUpdates" /></a>
          <p>Verified tech jobs, DSA sheets, OA questions, and interview notes.</p>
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
          <a href="/blog">Guides</a>
          <a href="https://whatsapp.com/channel/0029VbEJ93iIN9if0LgnBk3N" target="_blank" rel="noopener noreferrer">WhatsApp Alerts</a>
          <a href="/signin">Sign in</a>
        </div>
        <div class="tu-footer-col">
          <h4>Info</h4>
          <a href="/about.html">About</a>
          <a href="/contact.html">Contact</a>
          <a href="/privacy.html">Privacy</a>
        </div>
      </div>
      <div class="tu-footer-bottom">
        <span>TechUpdates &copy; 2026</span>
        <span>Hyderabad, India</span>
      </div>
    `;

    if (existing) {
      existing.className = 'tu-footer';
      existing.id = 'tuCompactFooter';
      existing.innerHTML = html;
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderFooter);
  } else {
    renderFooter();
  }
})();
