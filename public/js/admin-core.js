(() => {
  const SESSION_KEY = 'tu_admin_session_v1';
  const NAV_PASS_KEY = 'tu_admin_nav_pass_v1';

  const NAV_GROUPS = [
    {
      label: 'Workspace',
      items: [
        { key: 'overview', label: 'Overview', href: '/admin', ready: true }
      ]
    },
    {
      label: 'Manage Content',
      items: [
        { key: 'categories', label: 'Categories & SEO', href: '/admin-categories.html', ready: true },
        { key: 'prep', label: 'Prep Hub & DSA', href: '/admin-prep.html', ready: true },
        { key: 'experiences', label: 'Experiences', href: '/admin-experiences.html', ready: true },
        { key: 'oa', label: 'OA Questions', href: '/admin-oa.html', ready: false, badge: 'Soon' },
        { key: 'jobs', label: 'Jobs', href: '/admin-jobs.html', ready: false, badge: 'Soon' },
        { key: 'blog', label: 'Blog', href: '/admin-blog.html', ready: false, badge: 'Soon' }
      ]
    },
    {
      label: 'Live Site',
      items: [
        { key: 'live-home', label: 'View Jobs', href: '/', ready: true, external: true },
        { key: 'live-prep', label: 'View Prep Hub', href: '/prep', ready: true, external: true },
        { key: 'live-exp', label: 'View Experiences', href: '/experiences', ready: true, external: true }
      ]
    }
  ];

  const esc = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const safeHref = (url) => {
    const u = String(url || '').trim();
    return /^(?:https?:\/\/|\/)/i.test(u) ? u : '';
  };

  const toSlug = (str) =>
    String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 90);

  const isAdminPath = (pathname) => /^\/admin(?:[-/].*|\.html)?$/i.test(String(pathname || ''));

  const getNavType = () => {
    try {
      const entries = performance.getEntriesByType && performance.getEntriesByType('navigation');
      if (entries && entries.length) return entries[0].type;
      if (performance.navigation) {
        if (performance.navigation.type === 1) return 'reload';
        if (performance.navigation.type === 2) return 'back_forward';
      }
    } catch {}
    return 'navigate';
  };

  const getSession = () => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.token ? parsed : null;
    } catch {
      return null;
    }
  };

  const setSession = (data) => {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
    } catch {}
  };

  const clearSession = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(NAV_PASS_KEY);
    } catch {}
  };

  const bindAdminNavPass = () => {
    if (document.documentElement.dataset.admNavBound === '1') return;
    document.documentElement.dataset.admNavBound = '1';

    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href]');
      if (!link || link.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
      try {
        const targetUrl = new URL(link.getAttribute('href'), window.location.origin);
        if (targetUrl.origin === window.location.origin && isAdminPath(targetUrl.pathname)) {
          if (getSession()) {
            sessionStorage.setItem(NAV_PASS_KEY, '1');
          }
        }
      } catch {}
    });

    window.addEventListener('pageshow', (e) => {
      if (e.persisted && !getSession()) {
        window.location.reload();
      }
    });
  };

  const toast = (message) => {
    let el = document.getElementById('admToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'admToast';
      el.className = 'adm-toast';
      document.body.appendChild(el);
    }
    el.textContent = String(message || 'Done');
    el.classList.add('open');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('open'), 2400);
  };

  const formatRichText = (md) => {
    const blocks = [];
    const imgs = [];
    let safe = esc(md).replace(/```([a-zA-Z0-9+#-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const idx = blocks.length;
      const cleanLang = (lang || 'code').toLowerCase();
      blocks.push(
        `<div class="tu-code-block"><div class="tu-code-head"><span>${esc(cleanLang)}</span><button type="button" class="tu-copy-btn" data-copy-code="1">Copy</button></div><pre><code>${code.trimEnd()}</code></pre></div>`
      );
      return `\n__TUCODE_${idx}__\n`;
    });

    safe = safe.replace(/!\[([^\]]*)\]\(\s*((?:https?:\/\/|\/)[^)\s]+)\s*\)/g, (_, alt, src) => {
      const idx = imgs.length;
      imgs.push(`<img src="${src}" alt="${alt || 'Diagram'}" loading="lazy" />`);
      return `\n__TUIMG_${idx}__\n`;
    });

    const inline = (t) =>
      t
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(
          /\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g,
          '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
        );

    const lines = safe.split(/\r?\n/);
    const out = [];
    let inUl = false;
    let inOl = false;
    const closeLists = () => {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
    };

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) { closeLists(); continue; }
      if (/^__(?:TUCODE|TUIMG)_\d+__$/.test(line)) { closeLists(); out.push(line); }
      else if (/^#{1,2}\s+/.test(line)) { closeLists(); out.push(`<h2>${inline(line.replace(/^#{1,2}\s+/, ''))}</h2>`); }
      else if (/^###\s+/.test(line)) { closeLists(); out.push(`<h3>${inline(line.slice(4))}</h3>`); }
      else if (/^####\s+/.test(line)) { closeLists(); out.push(`<h4>${inline(line.slice(5))}</h4>`); }
      else if (/^[-*•]\s+/.test(line)) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (!inUl) { out.push('<ul>'); inUl = true; }
        out.push(`<li>${inline(line.replace(/^[-*•]\s+/, ''))}</li>`);
      } else if (/^\d+\.\s+/.test(line)) {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (!inOl) { out.push('<ol>'); inOl = true; }
        out.push(`<li>${inline(line.replace(/^\d+\.\s+/, ''))}</li>`);
      } else {
        closeLists();
        out.push(`<p>${inline(line)}</p>`);
      }
    }
    closeLists();

    return out
      .join('\n')
      .replace(/__TUCODE_(\d+)__/g, (_, i) => blocks[Number(i)] || '')
      .replace(/__TUIMG_(\d+)__/g, (_, i) => imgs[Number(i)] || '');
  };

  const bindCopyButtons = (root) => {
    if (!root || root.dataset.copyBound === '1') return;
    root.dataset.copyBound = '1';
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-copy-code="1"]');
      if (!btn) return;
      const block = btn.closest('.tu-code-block');
      const codeEl = block ? block.querySelector('pre code') : null;
      if (!codeEl) return;
      navigator.clipboard?.writeText(codeEl.textContent || '').catch(() => {});
      btn.textContent = 'Copied';
      setTimeout(() => { btn.textContent = 'Copy'; }, 1200);
    });
  };

  const botTriggerHtml = ({ label = '', title = 'Ask TU Bot', iconOnly = false, compact = false, className = '' } = {}) =>
    `<button type="button" class="tu-bot-btn ${iconOnly ? 'is-icon-only' : ''} ${compact ? 'is-compact' : ''} ${esc(className)}" title="${esc(title)}" aria-label="${esc(title)}"><img src="/images/logo2.png" alt="TU Bot" />${iconOnly ? '' : `<span>${esc(label || 'TU Bot')}</span>`}</button>`;

  let botModalState = { onApply: null, lastResponse: null, context: '' };

  const ensureBotModal = () => {
    let backdrop = document.getElementById('tuBotModalBackdrop');
    if (backdrop) return backdrop;

    backdrop = document.createElement('div');
    backdrop.id = 'tuBotModalBackdrop';
    backdrop.className = 'tu-bot-backdrop';
    backdrop.innerHTML = `
      <div class="tu-bot-modal" role="dialog" aria-modal="true" aria-labelledby="tuBotModalTitle">
        <div class="tu-bot-modal-head">
          <div class="tu-bot-modal-brand">
            <img src="/images/logo2.png" alt="TU Bot" />
            <div>
              <strong id="tuBotModalTitle">TU Bot Assistant</strong>
              <span id="tuBotModalSub">Paste a link, code, or simple instruction</span>
            </div>
          </div>
          <button type="button" class="adm-btn-ghost adm-btn-sm" id="tuBotCloseBtn">Close</button>
        </div>
        <div class="tu-bot-modal-body">
          <div class="tu-bot-grid-2">
            <div>
              <label class="adm-label" for="tuBotMode">Task Mode</label>
              <select id="tuBotMode" class="adm-select">
                <option value="general">General Assistant</option>
                <option value="explain_code">Explain Code (Easy Way)</option>
                <option value="seo">Auto-Fill SEO &amp; Headings</option>
                <option value="analyze_dsa">Analyze DSA / LeetCode Link</option>
                <option value="analyze_experience">Analyze Interview Link Tags</option>
                <option value="rewrite_experience">Rewrite Experience Article</option>
              </select>
            </div>
            <div>
              <label class="adm-label" for="tuBotModel">Model</label>
              <select id="tuBotModel" class="adm-select">
                <option value="gemini-3.5-flash-lite">Flash-Lite (Fast)</option>
                <option value="gemini-3.5-flash">Flash (Better Writing)</option>
              </select>
            </div>
          </div>

          <div>
            <label class="adm-label" for="tuBotUrl">Link URL (optional)</label>
            <input type="url" id="tuBotUrl" class="adm-input" placeholder="https://..." autocomplete="off" />
          </div>

          <div>
            <label class="adm-label" for="tuBotCode">Code (optional — dark block preview)</label>
            <textarea id="tuBotCode" class="adm-textarea tu-bot-code-input" placeholder="Paste your C++ / Java / Python / JS code here..."></textarea>
          </div>

          <div>
            <label class="adm-label" for="tuBotPrompt">Instruction</label>
            <textarea id="tuBotPrompt" class="adm-textarea" style="min-height:70px;" placeholder="e.g. analyse the code and write the explanation in easy way"></textarea>
          </div>

          <div id="tuBotResult" class="tu-bot-result"></div>
        </div>
        <div class="tu-bot-modal-foot">
          <span id="tuBotMeta" style="font-size:0.76rem; color:var(--muted);"></span>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" id="tuBotApplyBtn" class="adm-btn-ghost" style="display:none; height:36px;">Apply to Form</button>
            <button type="button" id="tuBotRunBtn" class="adm-btn-primary" style="height:36px;">Run TU Bot</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);

    const closeModal = () => backdrop.classList.remove('open');
    document.getElementById('tuBotCloseBtn').addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && backdrop.classList.contains('open')) closeModal();
    });

    const resultEl = document.getElementById('tuBotResult');
    bindCopyButtons(resultEl);

    document.getElementById('tuBotRunBtn').addEventListener('click', async () => {
      const runBtn = document.getElementById('tuBotRunBtn');
      const applyBtn = document.getElementById('tuBotApplyBtn');
      const metaEl = document.getElementById('tuBotMeta');
      const mode = document.getElementById('tuBotMode').value;
      const model = document.getElementById('tuBotModel').value;
      const url = document.getElementById('tuBotUrl').value.trim();
      const code = document.getElementById('tuBotCode').value.trim();
      const instruction = document.getElementById('tuBotPrompt').value.trim();

      if (!url && !code && !instruction) {
        toast('Paste a link, code, or instruction first');
        return;
      }

      runBtn.disabled = true;
      runBtn.textContent = 'Running...';
      metaEl.textContent = '';
      applyBtn.style.display = 'none';
      resultEl.classList.add('has-content');
      resultEl.innerHTML = '<p style="color:var(--muted);">Analyzing...</p>';

      try {
        const res = await apiFetch('/api/admin-agent/assist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode, model, url, code, instruction, context: botModalState.context })
        });
        const data = await res.json();
        if (!res.ok) {
          resultEl.innerHTML = `<p><strong>Error:</strong> ${esc(data.message || 'Request failed.')}</p>`;
          return;
        }

        botModalState.lastResponse = data;
        const warnLine = data.fetchError
          ? `<p style="font-size:0.8rem; color:var(--muted);"><strong>Link note:</strong> ${esc(data.fetchError)}</p>`
          : '';
        const preview = data.data
          ? `<div class="tu-code-block"><div class="tu-code-head"><span>Structured Output</span><button type="button" class="tu-copy-btn" data-copy-code="1">Copy</button></div><pre><code>${esc(JSON.stringify(data.data, null, 2))}</code></pre></div>`
          : formatRichText(data.text || '');

        resultEl.innerHTML = warnLine + preview;
        metaEl.textContent = `${data.usedModel || 'ready'}${data.fallbackUsed ? ' (fallback)' : ''}`;
        if (typeof botModalState.onApply === 'function') {
          applyBtn.style.display = 'inline-flex';
        }
      } catch (err) {
        if (err && err.authExpired) {
          closeModal();
          return;
        }
        resultEl.innerHTML = '<p><strong>Error:</strong> Network error while calling TU Bot.</p>';
      } finally {
        runBtn.disabled = false;
        runBtn.textContent = 'Run TU Bot';
      }
    });

    document.getElementById('tuBotApplyBtn').addEventListener('click', () => {
      if (typeof botModalState.onApply === 'function' && botModalState.lastResponse) {
        const ok = botModalState.onApply(botModalState.lastResponse);
        if (ok !== false) backdrop.classList.remove('open');
      }
    });

    return backdrop;
  };

  const openBotPopup = ({
    title = 'TU Bot Assistant',
    subtitle = 'Paste a link, code, or simple instruction',
    mode = 'general',
    defaultUrl = '',
    defaultCode = '',
    defaultPrompt = '',
    context = '',
    onApply = null
  } = {}) => {
    const backdrop = ensureBotModal();
    botModalState = { onApply, lastResponse: null, context };

    document.getElementById('tuBotModalTitle').textContent = title;
    document.getElementById('tuBotModalSub').textContent = subtitle;
    document.getElementById('tuBotMode').value = mode;
    document.getElementById('tuBotUrl').value = defaultUrl;
    document.getElementById('tuBotCode').value = defaultCode;
    document.getElementById('tuBotPrompt').value = defaultPrompt;
    document.getElementById('tuBotMeta').textContent = '';
    document.getElementById('tuBotApplyBtn').style.display = 'none';

    const resultEl = document.getElementById('tuBotResult');
    resultEl.innerHTML = '';
    resultEl.classList.remove('has-content');

    const session = getSession();
    const modelSel = document.getElementById('tuBotModel');
    if (session?.defaultModel && [...modelSel.options].some((o) => o.value === session.defaultModel)) {
      modelSel.value = session.defaultModel;
    }

    backdrop.classList.add('open');
  };

  const apiFetch = async (url, options = {}) => {
    const session = getSession();
    const headers = {
      ...(options.headers || {}),
      'x-admin-token': session ? session.token : ''
    };
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401) {
      clearSession();
      window.location.href = '/admin';
      const err = new Error('Unauthorized');
      err.authExpired = true;
      throw err;
    }
    return res;
  };

  const renderSidebar = (activeKey) => {
    const el = document.getElementById('admSidebar');
    if (!el) return;
    el.innerHTML = NAV_GROUPS.map(
      (grp) => `
      <div class="adm-side-group">
        <div class="adm-side-label">${esc(grp.label)}</div>
        ${grp.items
          .map((item) => {
            if (!item.ready) {
              return `<span class="adm-side-link is-soon"><span>${esc(item.label)}</span>${item.badge ? `<span class="adm-pill">${esc(item.badge)}</span>` : ''}</span>`;
            }
            const active = item.key === activeKey ? 'active' : '';
            const target = item.external ? ' target="_blank" rel="noopener noreferrer"' : '';
            return `<a href="${esc(item.href)}" class="adm-side-link ${active}"${target}><span>${esc(item.label)}</span></a>`;
          })
          .join('')}
      </div>`
    ).join('');

    const shell = document.getElementById('admShell');
    const menuBtn = document.getElementById('admMobileMenuBtn');
    const backdrop = document.getElementById('admSideBackdrop');
    if (menuBtn && shell) menuBtn.addEventListener('click', () => shell.classList.toggle('side-open'));
    if (backdrop && shell) backdrop.addEventListener('click', () => shell.classList.remove('side-open'));
  };

  const bindLockForm = (onUnlocked) => {
    bindAdminNavPass();

    const lockStage = document.getElementById('admLockStage');
    const shell = document.getElementById('admShell');
    const form = document.getElementById('unlockForm');
    const passInput = document.getElementById('adminPassInput');
    const togglePassBtn = document.getElementById('togglePassBtn');
    const totpInput = document.getElementById('totpInput');
    const totpHint = document.getElementById('totpHint');
    const submitBtn = document.getElementById('unlockSubmitBtn');
    const errBox = document.getElementById('unlockErr');
    const lockBtn = document.getElementById('lockAdminBtn');

    if (lockBtn) {
      lockBtn.addEventListener('click', () => {
        clearSession();
        if (shell) shell.classList.remove('is-open');
        if (lockStage) lockStage.style.display = 'flex';
        lockBtn.style.display = 'none';
      });
    }

    let hasNavPass = false;
    try {
      hasNavPass = sessionStorage.getItem(NAV_PASS_KEY) === '1';
      sessionStorage.removeItem(NAV_PASS_KEY);
    } catch {}

    const navType = getNavType();
    let fromAdminReferrer = false;
    try {
      if (document.referrer) {
        const refUrl = new URL(document.referrer);
        fromAdminReferrer = refUrl.origin === window.location.origin && isAdminPath(refUrl.pathname);
      }
    } catch {}

    const shouldForceLock =
      navType === 'reload' ||
      (!hasNavPass && !(navType === 'back_forward' && fromAdminReferrer));

    if (shouldForceLock) clearSession();

    const existing = getSession();
    if (existing) {
      if (lockStage) lockStage.style.display = 'none';
      if (shell) shell.classList.add('is-open');
      if (lockBtn) lockBtn.style.display = 'inline-flex';
      onUnlocked(existing);
      return;
    }

    if (!form) return;

    fetch('/api/admin-agent/auth-config')
      .then((r) => r.json())
      .then((cfg) => {
        if (cfg && cfg.totpRequired) {
          totpInput.required = true;
          totpHint.textContent = 'Required';
        } else {
          totpInput.required = false;
          totpHint.textContent = 'Optional until ADMIN_TOTP_SECRET is set';
        }
      })
      .catch(() => {});

    togglePassBtn?.addEventListener('click', () => {
      const isPass = passInput.type === 'password';
      passInput.type = isPass ? 'text' : 'password';
      togglePassBtn.textContent = isPass ? 'Hide' : 'Show';
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.style.display = 'none';
      submitBtn.disabled = true;
      submitBtn.textContent = 'Verifying...';

      try {
        const res = await fetch('/api/admin-agent/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: passInput.value, totp: totpInput.value.trim() })
        });
        const data = await res.json();
        if (!res.ok) {
          errBox.textContent = data.message || 'Verification failed.';
          errBox.style.display = 'block';
          return;
        }

        setSession(data);
        passInput.value = '';
        totpInput.value = '';
        if (lockStage) lockStage.style.display = 'none';
        if (shell) shell.classList.add('is-open');
        if (lockBtn) lockBtn.style.display = 'inline-flex';
        onUnlocked(data);
      } catch {
        errBox.textContent = 'Network error. Please try again.';
        errBox.style.display = 'block';
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Verify & Unlock';
      }
    });
  };

  window.TUAdmin = {
    esc,
    safeHref,
    toSlug,
    getSession,
    setSession,
    clearSession,
    apiFetch,
    toast,
    formatRichText,
    bindCopyButtons,
    botTriggerHtml,
    openBotPopup,
    renderSidebar,
    bindLockForm
  };
})();
