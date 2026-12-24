(() => {
  const SESSION_KEY = 'tu_admin_session_v1';
  const NAV_PASS_KEY = 'tu_admin_nav_pass_v1';

  const NAV_GROUPS = [
    {
      label: 'Workspace',
      items: [{ key: 'overview', label: 'Overview', href: '/admin', ready: true }]
    },
    {
      label: 'Manage Content',
      items: [
        { key: 'categories', label: 'Categories & SEO', href: '/admin-categories.html', ready: true },
        { key: 'prep', label: 'Prep Hub & DSA', href: '/admin-prep.html', ready: true },
        { key: 'experiences', label: 'Experiences', href: '/admin-experiences.html', ready: true },
        { key: 'calendar', label: 'Placement Calendar', href: '/admin-calendar.html', ready: true },
        { key: 'oa', label: 'OA Questions', href: '/admin-oa.html', ready: true },
        { key: 'jobs', label: 'Jobs', href: '/admin-jobs.html', ready: true },
        { key: 'blog', label: 'Blog', href: '/admin-blog.html', ready: true }
      ]
    },
    {
      label: 'Live Site',
      items: [
        { key: 'live-home', label: 'View Jobs', href: '/', ready: true, external: true },
        { key: 'live-prep', label: 'View Prep Hub', href: '/prep', ready: true, external: true },
        { key: 'live-exp', label: 'View Experiences', href: '/experiences', ready: true, external: true },
        { key: 'live-cal', label: 'View Calendar', href: '/calendar', ready: true, external: true }
      ]
    }
  ];

  const COPY_ICON_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>' +
    '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>' +
    '</svg>';

  const CHECK_ICON_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polyline points="20 6 9 17 4 12"/>' +
    '</svg>';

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
      .slice(0, 110);

  const stripMarkdownToPlainText = (raw = '') => {
    const lines = String(raw || '')
      .replace(/\r\n?/g, '\n')
      .replace(/```[a-zA-Z0-9+#-]*\n?/g, '')
      .replace(/```/g, '')
      .split('\n');

    const cleaned = lines.map((rawLine) => {
      let line = rawLine.trim();
      if (!line) return '';
      if (/^[-*_]{3,}$/.test(line)) return '';
      line = line.replace(/^#{1,6}\s+/, '');
      line = line.replace(/^>\s+/, '');
      const isBullet = /^(?:[-*•▪▫▸►▻➤➢➔➜])\s+/.test(line);
      if (isBullet) {
        line = line.replace(/^(?:[-*•▪▫▸►▻➤➢➔➜])\s+/, '');
      }
      line = line
        .replace(/\[([^\]]+)\]\((?:https?:\/\/|\/)[^)]+\)/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/\*([^*\n]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      if (!line) return '';
      return isBullet ? '- ' + line : line;
    });

    return cleaned.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  };

  // ---- VS CODE DARK+ SYNTAX HIGHLIGHTER ----

  const CTRL_WORDS = new Set([
    'if', 'else', 'elif', 'for', 'while', 'do', 'switch', 'case', 'default',
    'break', 'continue', 'return', 'try', 'catch', 'finally', 'throw', 'throws',
    'except', 'raise', 'pass', 'yield', 'with', 'as', 'import', 'from', 'export',
    'await', 'async', 'goto', 'when', 'then', 'end'
  ]);

  const KW_WORDS = new Set([
    'class', 'struct', 'public', 'private', 'protected', 'static', 'const',
    'constexpr', 'virtual', 'override', 'new', 'delete', 'this', 'super',
    'extends', 'implements', 'interface', 'abstract', 'final', 'def', 'lambda',
    'function', 'var', 'let', 'typeof', 'instanceof', 'in', 'of', 'and', 'or',
    'not', 'is', 'None', 'True', 'False', 'true', 'false', 'null', 'nullptr',
    'undefined', 'using', 'namespace', 'template', 'typename', 'typedef', 'enum',
    'operator', 'sizeof', 'inline', 'mutable', 'extern', 'volatile', 'package',
    'boolean', 'synchronized', 'global', 'nonlocal'
  ]);

  const SQL_KW = new Set([
    'SELECT', 'FROM', 'WHERE', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER',
    'CROSS', 'ON', 'GROUP', 'BY', 'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'INSERT',
    'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE', 'INDEX',
    'VIEW', 'DROP', 'ALTER', 'ADD', 'DISTINCT', 'UNION', 'ALL', 'AS', 'AND', 'OR',
    'NOT', 'NULL', 'IS', 'IN', 'LIKE', 'ILIKE', 'BETWEEN', 'EXISTS', 'CASE',
    'WHEN', 'THEN', 'ELSE', 'END', 'ASC', 'DESC', 'PRIMARY', 'KEY', 'FOREIGN',
    'REFERENCES', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'WITH', 'OVER',
    'PARTITION', 'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'LAG', 'LEAD', 'CAST'
  ]);

  const TYPE_WORDS = new Set([
    'int', 'long', 'short', 'double', 'float', 'bool', 'boolean', 'char', 'byte',
    'void', 'auto', 'size_t', 'ssize_t', 'uint32_t', 'uint64_t', 'int64_t',
    'string', 'String', 'std', 'vector', 'pair', 'tuple', 'array', 'list',
    'deque', 'stack', 'queue', 'priority_queue', 'set', 'multiset',
    'unordered_set', 'map', 'multimap', 'unordered_map', 'bitset', 'List',
    'ArrayList', 'LinkedList', 'Map', 'HashMap', 'TreeMap', 'LinkedHashMap',
    'Set', 'HashSet', 'TreeSet', 'Queue', 'Deque', 'ArrayDeque', 'PriorityQueue',
    'Stack', 'Integer', 'Long', 'Boolean', 'Double', 'Float', 'Character',
    'Object', 'Arrays', 'Collections', 'Math', 'StringBuilder', 'Scanner',
    'dict', 'str', 'bytes', 'range', 'len', 'print', 'Promise', 'Array', 'Number',
    'BigInt', 'Record', 'Error', 'console', 'cout', 'cin', 'endl', 'System',
    'INT', 'VARCHAR', 'TEXT', 'BIGINT', 'DECIMAL', 'DATE', 'TIMESTAMP', 'BOOLEAN'
  ]);

  const normalizeLang = (lang) => {
    const l = String(lang || '').toLowerCase().trim();
    if (['c++', 'cpp', 'cc', 'cxx', 'hpp', 'h', 'c'].includes(l)) return l === 'c' ? 'c' : 'cpp';
    if (l === 'java') return 'java';
    if (['py', 'python', 'python3'].includes(l)) return 'python';
    if (['js', 'javascript', 'jsx', 'mjs'].includes(l)) return 'javascript';
    if (['ts', 'typescript', 'tsx'].includes(l)) return 'typescript';
    if (l === 'sql') return 'sql';
    if (l === 'json') return 'json';
    return l || 'code';
  };

  const detectCodeLang = (code) => {
    const s = String(code || '');
    if (/#include\s*<|using\s+namespace\s+std|vector\s*<|unordered_map\s*<|cout\s*<<|nullptr/.test(s)) return 'cpp';
    if (/public\s+(?:static\s+)?(?:class|void|int|boolean)|System\.out\.|ArrayList\s*<|HashMap\s*</.test(s)) return 'java';
    if (/^\s*def\s+\w+\s*\(|^\s*elif\s+|print\(|self\./m.test(s)) return 'python';
    if (/^\s*(?:SELECT|INSERT|UPDATE|DELETE|CREATE|WITH)\b[\s\S]+\b(?:FROM|INTO|SET|TABLE|AS)\b/i.test(s)) return 'sql';
    if (/\b(?:const|let)\s+\w+\s*=|=>|console\.log\(|function\s+\w+\s*\(/.test(s)) return 'javascript';
    if (/^\s*\{[\s\S]*\}\s*$/.test(s) && /"\w+"\s*:/.test(s)) return 'json';
    return 'code';
  };

  const highlightCode = (rawCode, langHint = '') => {
    const code = String(rawCode || '');
    let lang = normalizeLang(langHint);
    if (!lang || lang === 'code') lang = detectCodeLang(code);

    const isPy = lang === 'python';
    const isSql = lang === 'sql';
    const isJson = lang === 'json';
    const isCStyle = !isPy && !isSql && !isJson;

    let i = 0;
    const n = code.length;
    const out = [];
    const pushTok = (cls, text) => out.push('<span class="' + cls + '">' + esc(text) + '</span>');

    while (i < n) {
      const ch = code[i];
      const next = code[i + 1];

      if (isCStyle && ch === '/' && next === '/') {
        let end = code.indexOf('\n', i);
        if (end === -1) end = n;
        pushTok('tok-comment', code.slice(i, end));
        i = end;
        continue;
      }
      if ((isCStyle || isSql) && ch === '/' && next === '*') {
        let end = code.indexOf('*/', i + 2);
        end = end === -1 ? n : end + 2;
        pushTok('tok-comment', code.slice(i, end));
        i = end;
        continue;
      }
      if (isSql && ch === '-' && next === '-') {
        let end = code.indexOf('\n', i);
        if (end === -1) end = n;
        pushTok('tok-comment', code.slice(i, end));
        i = end;
        continue;
      }
      if (isPy && ((ch === '"' && code.slice(i, i + 3) === '"""') || (ch === "'" && code.slice(i, i + 3) === "'''"))) {
        const q3 = code.slice(i, i + 3);
        let end = code.indexOf(q3, i + 3);
        end = end === -1 ? n : end + 3;
        pushTok('tok-string', code.slice(i, end));
        i = end;
        continue;
      }
      if (isPy && ch === '#') {
        let end = code.indexOf('\n', i);
        if (end === -1) end = n;
        pushTok('tok-comment', code.slice(i, end));
        i = end;
        continue;
      }
      if ((lang === 'cpp' || lang === 'c') && ch === '#') {
        let end = code.indexOf('\n', i);
        if (end === -1) end = n;
        const line = code.slice(i, end);
        const m = line.match(/^(#\s*[a-zA-Z]+)(\s*)(.*)$/);
        if (m) {
          pushTok('tok-pre', m[1]);
          if (m[2]) out.push(esc(m[2]));
          if (m[3]) {
            if (/^<[^>]+>/.test(m[3]) || /^"[^"]+"/.test(m[3])) pushTok('tok-string', m[3]);
            else out.push(esc(m[3]));
          }
        } else {
          pushTok('tok-pre', line);
        }
        i = end;
        continue;
      }
      if (ch === '"' || ch === "'" || ((lang === 'javascript' || lang === 'typescript') && ch === '`')) {
        const quote = ch;
        let j = i + 1;
        while (j < n) {
          if (code[j] === '\\') { j += 2; continue; }
          if (code[j] === quote) { j += 1; break; }
          if (quote !== '`' && code[j] === '\n') break;
          j += 1;
        }
        const lit = code.slice(i, j);
        if (isJson && quote === '"') {
          let k = j;
          while (k < n && (code[k] === ' ' || code[k] === '\t')) k += 1;
          pushTok(code[k] === ':' ? 'tok-type' : 'tok-string', lit);
        } else {
          pushTok('tok-string', lit);
        }
        i = j;
        continue;
      }
      if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(code[i - 1]))) {
        let j = i;
        if (ch === '0' && (next === 'x' || next === 'X')) {
          j += 2;
          while (j < n && /[0-9a-fA-F]/.test(code[j])) j += 1;
        } else {
          while (j < n && /[0-9]/.test(code[j])) j += 1;
          if (code[j] === '.' && /[0-9]/.test(code[j + 1] || '')) {
            j += 1;
            while (j < n && /[0-9]/.test(code[j])) j += 1;
          }
        }
        while (j < n && /[uUlLfF]/.test(code[j])) j += 1;
        pushTok('tok-num', code.slice(i, j));
        i = j;
        continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        let j = i + 1;
        while (j < n && /[A-Za-z0-9_]/.test(code[j])) j += 1;
        const word = code.slice(i, j);
        let k = j;
        while (k < n && (code[k] === ' ' || code[k] === '\t')) k += 1;
        const isCall = code[k] === '(';

        if (isSql && SQL_KW.has(word.toUpperCase())) pushTok('tok-kw', word);
        else if (isJson && (word === 'true' || word === 'false' || word === 'null')) pushTok('tok-kw', word);
        else if (!isSql && !isJson && CTRL_WORDS.has(word)) pushTok('tok-ctrl', word);
        else if (!isSql && !isJson && KW_WORDS.has(word)) pushTok('tok-kw', word);
        else if (TYPE_WORDS.has(word)) pushTok('tok-type', word);
        else if (isCall && !isSql && !isJson) pushTok('tok-fn', word);
        else out.push(esc(word));
        i = j;
        continue;
      }
      out.push(esc(ch));
      i += 1;
    }
    return out.join('');
  };

  // ---- AUTO-CAPTURE CODE FROM PASTED TEXT ----

  const isStrongCodeStart = (line) => {
    const t = String(line || '').trim();
    if (!t) return false;
    return (
      /^#include\s*[<"]/.test(t) ||
      /^using\s+namespace\s+\w+\s*;/.test(t) ||
      /^import\s+(?:java\.|[\w.]+|\{)/.test(t) ||
      /^from\s+[\w.]+\s+import\s+/.test(t) ||
      /^(?:public|private|protected)\s+(?:static\s+)?(?:final\s+)?(?:class|interface|void|int|long|double|boolean|String|List|Map|int\[\])/.test(t) ||
      /^(?:def|async\s+def)\s+[A-Za-z_]\w*\s*\(.*\)\s*(?:->.*)?:\s*$/.test(t) ||
      /^(?:class|struct)\s+[A-Za-z_]\w*(?:\s*[:{<(]|$)/.test(t) ||
      /^(?:function\s+[A-Za-z_]\w*\s*\(|(?:const|let|var)\s+[A-Za-z_]\w*\s*=\s*(?:async\s*)?\([^)]*\)\s*=>)/.test(t) ||
      /^(?:vector|unordered_map|unordered_set|map|set|priority_queue|int|long\s+long|bool|string|void|auto)\s+[A-Za-z_]\w*\s*(?:\(|=|;|\[)/.test(t) ||
      /^(?:SELECT|WITH|INSERT\s+INTO|UPDATE\s+\w+|DELETE\s+FROM|CREATE\s+TABLE)\b/i.test(t)
    );
  };

  const scoreCodeLine = (line) => {
    const raw = String(line || '');
    const t = raw.trim();
    if (!t) return 0;
    if (/^(?:round|question|q|tip|note|step|verdict|role|company|ctc|stipend|batch|status)\s*\d*\s*[:\-]/i.test(t) && !/[;{}()=>]/.test(t)) return -3;
    if (/^\d+\.\s+[A-Z][a-z]+\s+[a-z]+\s+[a-z]+/.test(t) && !/[;{}()=<>]/.test(t)) return -3;
    if (/^[-*]\s+[A-Z]/.test(t) && !/[;{}()=<>`]|->|::/.test(t)) return -3;

    let score = 0;
    if (isStrongCodeStart(t)) score += 3;
    if (/[;{}]\s*$/.test(t)) score += 2;
    if (/^\s{2,}\S/.test(raw) || /^\t\S/.test(raw)) score += 1;
    if (/^(?:\/\/|\/\*|\*\/|#\s)/.test(t)) score += 1;
    if (/\b(?:return|if|else|elif|for|while|switch|case|break|continue|new|nullptr|console\.log|System\.out|cout\s*<<|cin\s*>>)\b/.test(t)) score += 2;
    if (/(?:==|!=|<=|>=|&&|\|\||->|::|=>|\+\+|--|\+=|-=)/.test(t)) score += 1;
    if (/^\s*[A-Za-z_]\w*(?:\[[^\]]+\])?\s*=\s*.+/.test(t) && !/\bwas\b|\bwere\b/i.test(t)) score += 1;
    if (/[A-Za-z_]\w*\s*\([^)]*\)/.test(t) && /[;:{]$|^\s*return\b|^\s*print\b/.test(t)) score += 1;
    if (/[.!?]\s*$/.test(t) && /^[A-Z][a-z]+\s+/.test(t) && !/[;{}()=<>]/.test(t)) score -= 3;
    return score;
  };

  const extractCodeFromPastedText = (rawInput = '') => {
    const src = String(rawInput || '');
    if (!src.trim()) return { cleanText: '', codeBlocks: [] };

    const codeBlocks = [];
    const makeMarker = (lang, code) => {
      const cleanCode = String(code || '').replace(/^\r?\n/, '').replace(/\s+$/, '');
      const finalLang = normalizeLang(lang) !== 'code' ? normalizeLang(lang) : detectCodeLang(cleanCode);
      codeBlocks.push({ lang: finalLang, code: cleanCode });
      return '\n[Code Snippet ' + codeBlocks.length + ': ' + finalLang + ']\n';
    };

    const working = src.replace(/```([a-zA-Z0-9+#-]*)\r?\n?([\s\S]*?)```/g, (_, lang, code) => {
      if (!String(code || '').trim()) return '';
      return makeMarker(lang, code);
    });

    const lines = working.split(/\r?\n/);
    const outLines = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      if (isStrongCodeStart(line)) {
        const buf = [line];
        let j = i + 1;
        let braceDepth = (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
        let blankStreak = 0;

        while (j < lines.length) {
          const nextLine = lines[j];
          if (!nextLine.trim()) {
            blankStreak += 1;
            if (braceDepth <= 0 && blankStreak >= 2) break;
            buf.push(nextLine);
            j += 1;
            continue;
          }
          const s = scoreCodeLine(nextLine);
          if (braceDepth > 0 || s >= 1 || (s === 0 && /^\s+/.test(nextLine))) {
            blankStreak = 0;
            braceDepth += (nextLine.match(/\{/g) || []).length - (nextLine.match(/\}/g) || []).length;
            buf.push(nextLine);
            j += 1;
            continue;
          }
          break;
        }

        while (buf.length && !buf[buf.length - 1].trim()) buf.pop();
        const nonEmptyCount = buf.filter((l) => l.trim()).length;
        const joined = buf.join('\n');
        const strongSignals = (joined.match(/;|{|\}|#include|public\s+static|\bdef\s+|\bSELECT\b[\s\S]+\bFROM\b|return\s+/gi) || []).length;

        if (nonEmptyCount >= 3 || (nonEmptyCount >= 2 && strongSignals >= 2)) {
          outLines.push(makeMarker('', joined).trim());
          i = j;
          continue;
        }
      }
      outLines.push(line);
      i += 1;
    }

    return {
      cleanText: outLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
      codeBlocks
    };
  };

  // ---- SESSION & NAV HELPERS ----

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
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(data)); } catch {}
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
          if (getSession()) sessionStorage.setItem(NAV_PASS_KEY, '1');
        }
      } catch {}
    });

    window.addEventListener('pageshow', (e) => {
      if (e.persisted && !getSession()) window.location.reload();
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

  // ---- MARKDOWN RENDERER WITH TABLES & VS CODE DARK+ CODE BLOCKS ----

  const isPipeTableLine = (line) => {
    const t = String(line || '').trim();
    return t.startsWith('|') && t.endsWith('|') && t.length > 2;
  };

  const formatRichText = (md) => {
    const blocks = [];
    const imgs = [];
    const safeMd = String(md || '').replace(/```([a-zA-Z0-9+#-]*)\r?\n?([\s\S]*?)```/g, (_, lang, code) => {
      const idx = blocks.length;
      const cleanCode = String(code || '').replace(/^\r?\n/, '').replace(/\s+$/, '');
      const cleanLang = normalizeLang(lang) !== 'code' ? normalizeLang(lang) : detectCodeLang(cleanCode);
      blocks.push(
        '<div class="tu-code-block"><div class="tu-code-head"><span>' +
          esc(cleanLang) +
          '</span><button type="button" class="tu-copy-btn" data-copy-code="1">Copy</button></div><pre><code>' +
          highlightCode(cleanCode, cleanLang) +
          '</code></pre></div>'
      );
      return '\n__TUCODE_' + idx + '__\n';
    });

    const escaped = esc(safeMd).replace(/!\[([^\]]*)\]\(\s*((?:https?:\/\/|\/)[^)\s]+)\s*\)/g, (_, alt, src) => {
      const idx = imgs.length;
      imgs.push('<img src="' + src + '" alt="' + (alt || 'Diagram') + '" loading="lazy" />');
      return '\n__TUIMG_' + idx + '__\n';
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

    const lines = escaped.split(/\r?\n/);
    const out = [];
    let inUl = false;
    let inOl = false;
    let tableRows = [];

    const closeLists = () => {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
    };

    const flushTable = () => {
      if (!tableRows.length) return;
      const parsed = tableRows.map((r) =>
        r.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
      );
      const nonDivider = parsed.filter((row) => !row.every((c) => /^:?-{2,}:?$/.test(c) || c === ''));
      if (!nonDivider.length) { tableRows = []; return; }
      const cols = Math.max(...nonDivider.map((r) => r.length));
      const norm = nonDivider.map((r) => {
        const copy = r.slice();
        while (copy.length < cols) copy.push('');
        return copy;
      });
      let html =
        '<div style="width:100%; overflow-x:auto; margin:10px 0 14px; border:1px solid var(--border); border-radius:10px;">' +
        '<table style="width:100%; border-collapse:collapse; font-size:0.84rem; text-align:left;"><thead><tr>' +
        norm[0].map((c) => '<th style="padding:7px 10px; background:var(--bg-soft); border-bottom:1px solid var(--border); color:var(--dark); font-weight:700;">' + inline(c) + '</th>').join('') +
        '</tr></thead>';
      if (norm.length > 1) {
        html += '<tbody>' + norm.slice(1).map((row) =>
          '<tr>' + row.map((c) => '<td style="padding:7px 10px; border-bottom:1px solid var(--border);">' + inline(c) + '</td>').join('') + '</tr>'
        ).join('') + '</tbody>';
      }
      html += '</table></div>';
      out.push(html);
      tableRows = [];
    };

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) { closeLists(); flushTable(); continue; }
      if (isPipeTableLine(line)) { closeLists(); tableRows.push(line); continue; }
      flushTable();

      if (/^__(?:TUCODE|TUIMG)_\d+__$/.test(line)) { closeLists(); out.push(line); }
      else if (/^---+$/.test(line)) { closeLists(); out.push('<hr style="border:0; border-top:1px solid var(--border); margin:14px 0;" />'); }
      else if (/^#{1,2}\s+/.test(line)) { closeLists(); out.push('<h2>' + inline(line.replace(/^#{1,2}\s+/, '')) + '</h2>'); }
      else if (/^###\s+/.test(line)) { closeLists(); out.push('<h3>' + inline(line.slice(4)) + '</h3>'); }
      else if (/^####\s+/.test(line)) { closeLists(); out.push('<h4>' + inline(line.slice(5)) + '</h4>'); }
      else if (/^&gt;\s+/.test(line)) { closeLists(); out.push('<blockquote style="margin:8px 0 12px; padding:8px 12px; border-left:3px solid var(--blue); background:var(--bg-soft); border-radius:0 8px 8px 0;">' + inline(line.slice(5)) + '</blockquote>'); }
      else if (/^[-*•]\s+/.test(line)) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (!inUl) { out.push('<ul>'); inUl = true; }
        out.push('<li>' + inline(line.replace(/^[-*•]\s+/, '')) + '</li>');
      } else if (/^\d+\.\s+/.test(line)) {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (!inOl) { out.push('<ol>'); inOl = true; }
        out.push('<li>' + inline(line.replace(/^\d+\.\s+/, '')) + '</li>');
      } else {
        closeLists();
        out.push('<p>' + inline(line) + '</p>');
      }
    }
    closeLists();
    flushTable();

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
      const codeEl = btn.closest('.tu-code-block')?.querySelector('pre code');
      if (!codeEl) return;
      navigator.clipboard?.writeText(codeEl.textContent || '').catch(() => {});
      btn.textContent = 'Copied';
      setTimeout(() => { btn.textContent = 'Copy'; }, 1200);
    });
  };

  const botTriggerHtml = ({ label = '', title = 'Ask TU Bot', iconOnly = false, compact = false, className = '' } = {}) =>
    '<button type="button" class="tu-bot-btn ' +
    (iconOnly ? 'is-icon-only ' : '') +
    (compact ? 'is-compact ' : '') +
    esc(className) +
    '" title="' + esc(title) + '" aria-label="' + esc(title) + '"><img src="/images/logo2.png" alt="TU Bot" />' +
    (iconOnly ? '' : '<span>' + esc(label || 'TU Bot') + '</span>') + '</button>';

  let botModalState = { onApply: null, lastResponse: null, lastCopyText: '', context: '', activeTab: 'text' };

  const syncBotSegSlider = () => {
    const track = document.getElementById('tuBotInputTrack');
    const slider = document.getElementById('tuBotSegSlider');
    const activeBtn = track && track.querySelector('.tu-seg-btn.active');
    if (!track || !slider || !activeBtn) return;
    slider.style.width = activeBtn.offsetWidth + 'px';
    slider.style.transform = 'translateX(' + (activeBtn.offsetLeft - 4) + 'px)';
  };

  const updateBotCodePreview = () => {
    const codeEl = document.getElementById('tuBotCode');
    const previewWrap = document.getElementById('tuBotCodePreview');
    const badgeEl = document.getElementById('tuBotCodeBadge');
    if (!codeEl || !previewWrap) return;

    const raw = codeEl.value.trim();
    if (!raw) {
      previewWrap.style.display = 'none';
      previewWrap.innerHTML = '';
      if (badgeEl) { badgeEl.style.display = 'none'; badgeEl.textContent = ''; }
      requestAnimationFrame(syncBotSegSlider);
      return;
    }

    const fenceMatches = [...raw.matchAll(/```([a-zA-Z0-9+#-]*)\r?\n?([\s\S]*?)```/g)];
    const count = fenceMatches.length || 1;
    if (badgeEl) {
      badgeEl.textContent = String(count);
      badgeEl.style.display = 'inline-flex';
    }

    if (fenceMatches.length) {
      previewWrap.innerHTML = fenceMatches
        .map((m) => {
          const cleanCode = String(m[2] || '').replace(/^\r?\n/, '').replace(/\s+$/, '');
          const lang = normalizeLang(m[1]) !== 'code' ? normalizeLang(m[1]) : detectCodeLang(cleanCode);
          return '<div class="tu-code-block" style="margin:8px 0 0;"><div class="tu-code-head"><span>' +
            esc(lang) + ' (VS Code Preview)</span><button type="button" class="tu-copy-btn" data-copy-code="1">Copy</button></div><pre><code>' +
            highlightCode(cleanCode, lang) + '</code></pre></div>';
        })
        .join('');
    } else {
      const lang = detectCodeLang(raw);
      previewWrap.innerHTML = '<div class="tu-code-block" style="margin:8px 0 0;"><div class="tu-code-head"><span>' +
        esc(lang) + ' (VS Code Preview)</span><button type="button" class="tu-copy-btn" data-copy-code="1">Copy</button></div><pre><code>' +
        highlightCode(raw, lang) + '</code></pre></div>';
    }
    previewWrap.style.display = 'block';
    requestAnimationFrame(syncBotSegSlider);
  };

  const setBotInputTab = (tab) => {
    const next = tab === 'code' ? 'code' : 'text';
    botModalState.activeTab = next;
    const textBtn = document.getElementById('tuBotTabText');
    const codeBtn = document.getElementById('tuBotTabCode');
    const textPanel = document.getElementById('tuBotTextPanel');
    const codePanel = document.getElementById('tuBotCodePanel');
    if (textBtn) textBtn.classList.toggle('active', next === 'text');
    if (codeBtn) codeBtn.classList.toggle('active', next === 'code');
    if (textPanel) textPanel.style.display = next === 'text' ? 'block' : 'none';
    if (codePanel) codePanel.style.display = next === 'code' ? 'block' : 'none';
    requestAnimationFrame(syncBotSegSlider);
  };

  const copyTextToClipboard = async (text) => {
    const str = String(text || '');
    if (!str) return false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(str);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  };

  const ensureBotModal = () => {
    let backdrop = document.getElementById('tuBotModalBackdrop');
    if (backdrop) return backdrop;

    backdrop = document.createElement('div');
    backdrop.id = 'tuBotModalBackdrop';
    backdrop.className = 'tu-bot-backdrop';
    backdrop.innerHTML = [
      '<div class="tu-bot-modal" role="dialog" aria-modal="true" aria-labelledby="tuBotModalTitle">',
      '  <div class="tu-bot-modal-head">',
      '    <div class="tu-bot-modal-brand">',
      '      <img src="/images/logo2.png" alt="TU Bot" />',
      '      <div>',
      '        <strong id="tuBotModalTitle">TU Bot Assistant</strong>',
      '        <span id="tuBotModalSub">Preserves every asked question &amp; adapts structure to your pasted report</span>',
      '      </div>',
      '    </div>',
      '    <button type="button" class="adm-btn-ghost adm-btn-sm" id="tuBotCloseBtn">Close</button>',
      '  </div>',
      '  <div class="tu-bot-modal-body">',
      '    <div class="tu-bot-grid-2">',
      '      <div>',
      '        <label class="adm-label" for="tuBotMode">Task Mode</label>',
      '        <select id="tuBotMode" class="adm-select">',
      '          <option value="original_experience">Original Experience Article (Adaptive SEO)</option>',
      '          <option value="analyze_experience">Analyze Interview Tags</option>',
      '          <option value="extract_job">Extract Job Details (Plain Text)</option>',
      '          <option value="clean_job">Clean Job Description (No Stars)</option>',
      '          <option value="explain_code">Explain Code (Easy Way)</option>',
      '          <option value="seo">Auto-Fill SEO &amp; Headings</option>',
      '          <option value="analyze_dsa">Analyze DSA / LeetCode Link</option>',
      '          <option value="general">General Assistant</option>',
      '        </select>',
      '      </div>',
      '      <div>',
      '        <label class="adm-label" for="tuBotModel">Model</label>',
      '        <select id="tuBotModel" class="adm-select">',
      '          <option value="gemini-3.5-flash-lite">Flash-Lite (Fast)</option>',
      '          <option value="gemini-3.5-flash">Flash (Better Writing)</option>',
      '        </select>',
      '      </div>',
      '    </div>',
      '    <div>',
      '      <label class="adm-label" for="tuBotUrl">Reference URL (optional — admin only, never published)</label>',
      '      <input type="url" id="tuBotUrl" class="adm-input" placeholder="https://..." autocomplete="off" />',
      '    </div>',
      '    <div class="tu-bot-switch-block">',
      '      <div class="tu-bot-switch-head">',
      '        <div class="tu-seg-track" id="tuBotInputTrack" role="tablist">',
      '          <div class="tu-seg-slider" id="tuBotSegSlider"></div>',
      '          <button type="button" class="tu-seg-btn active" id="tuBotTabText" data-tab="text">Text Only</button>',
      '          <button type="button" class="tu-seg-btn" id="tuBotTabCode" data-tab="code">',
      '            <span>Code</span>',
      '            <span id="tuBotCodeBadge" class="tu-seg-badge" style="display:none;">0</span>',
      '          </button>',
      '        </div>',
      '        <span id="tuBotCaptureHint" class="adm-hint" style="margin:0;">Code in pasted text auto-moves to Code</span>',
      '      </div>',
      '      <div id="tuBotTextPanel">',
      '        <textarea id="tuBotRawText" class="adm-textarea" style="min-height:132px;" placeholder="Paste the full interview experience or job text here. Every question asked is preserved and any code snippets auto-move into the Code tab..."></textarea>',
      '      </div>',
      '      <div id="tuBotCodePanel" style="display:none;">',
      '        <textarea id="tuBotCode" class="adm-textarea tu-bot-code-input" placeholder="Paste or review captured C++ / Java / Python / JS / SQL code here..."></textarea>',
      '        <div id="tuBotCodePreview" style="display:none;"></div>',
      '      </div>',
      '    </div>',
      '    <div>',
      '      <label class="adm-label" for="tuBotPrompt">Instruction (optional tweaks)</label>',
      '      <textarea id="tuBotPrompt" class="adm-textarea" style="min-height:58px;" placeholder="e.g. keep all 4 DSA questions with optimal approaches, or add a System Design breakdown"></textarea>',
      '    </div>',
      '    <div id="tuBotResult" class="tu-bot-result"></div>',
      '  </div>',
      '  <div class="tu-bot-modal-foot">',
      '    <span id="tuBotMeta" style="font-size:0.76rem; color:var(--muted);"></span>',
      '    <div style="display:flex; gap:8px; flex-wrap:wrap;">',
      '      <button type="button" id="tuBotCopyFootBtn" class="adm-btn-ghost" style="display:none; height:36px;">' + COPY_ICON_SVG + '<span>Copy</span></button>',
      '      <button type="button" id="tuBotApplyBtn" class="adm-btn-ghost" style="display:none; height:36px;">Apply to Form</button>',
      '      <button type="button" id="tuBotRunBtn" class="adm-btn-primary" style="height:36px;">Run TU Bot</button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');

    document.body.appendChild(backdrop);

    const closeModal = () => backdrop.classList.remove('open');
    document.getElementById('tuBotCloseBtn').addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && backdrop.classList.contains('open')) closeModal();
    });
    window.addEventListener('resize', () => {
      if (backdrop.classList.contains('open')) syncBotSegSlider();
    });

    document.getElementById('tuBotTabText').addEventListener('click', () => setBotInputTab('text'));
    document.getElementById('tuBotTabCode').addEventListener('click', () => setBotInputTab('code'));

    const rawTextEl = document.getElementById('tuBotRawText');
    const codeEl = document.getElementById('tuBotCode');
    const codePreviewEl = document.getElementById('tuBotCodePreview');
    const captureHintEl = document.getElementById('tuBotCaptureHint');
    const resultEl = document.getElementById('tuBotResult');
    const copyFootBtn = document.getElementById('tuBotCopyFootBtn');

    bindCopyButtons(resultEl);
    bindCopyButtons(codePreviewEl);
    codeEl.addEventListener('input', updateBotCodePreview);

    const handleCopyOutput = async (btn) => {
      const ok = await copyTextToClipboard(botModalState.lastCopyText);
      if (!ok) {
        toast('Nothing to copy');
        return;
      }
      if (btn) {
        const orig = btn.innerHTML;
        btn.innerHTML = CHECK_ICON_SVG + '<span>Copied</span>';
        setTimeout(() => { btn.innerHTML = orig; }, 1400);
      }
      toast('Generated output copied');
    };

    copyFootBtn.addEventListener('click', () => handleCopyOutput(copyFootBtn));
    resultEl.addEventListener('click', (e) => {
      const copyOutBtn = e.target.closest('[data-copy-all-output="1"]');
      if (copyOutBtn) handleCopyOutput(copyOutBtn);
    });

    // Auto-capture code blocks immediately on paste into Text Only
    rawTextEl.addEventListener('paste', () => {
      setTimeout(() => {
        const { cleanText, codeBlocks } = extractCodeFromPastedText(rawTextEl.value);
        if (!codeBlocks.length) return;
        rawTextEl.value = cleanText;
        const formatted = codeBlocks.map((b) => '```' + b.lang + '\n' + b.code + '\n```').join('\n\n');
        codeEl.value = codeEl.value.trim() ? codeEl.value.trim() + '\n\n' + formatted : formatted;
        updateBotCodePreview();
        if (captureHintEl) {
          captureHintEl.textContent = 'Captured ' + codeBlocks.length + ' code ' + (codeBlocks.length === 1 ? 'block' : 'blocks') + ' into Code tab';
        }
        toast('Captured ' + codeBlocks.length + ' code ' + (codeBlocks.length === 1 ? 'snippet' : 'snippets') + ' into Code tab');
      }, 30);
    });

    document.getElementById('tuBotRunBtn').addEventListener('click', async () => {
      const runBtn = document.getElementById('tuBotRunBtn');
      const applyBtn = document.getElementById('tuBotApplyBtn');
      const metaEl = document.getElementById('tuBotMeta');
      const mode = document.getElementById('tuBotMode').value;
      const model = document.getElementById('tuBotModel').value;
      const url = document.getElementById('tuBotUrl').value.trim();
      const rawText = rawTextEl.value.trim();
      const code = codeEl.value.trim();
      const instruction = document.getElementById('tuBotPrompt').value.trim();

      if (!url && !rawText && !code && !instruction && !botModalState.context) {
        toast('Paste text, a link, code, or an instruction first');
        return;
      }

      runBtn.disabled = true;
      runBtn.textContent = mode === 'original_experience' ? 'Extracting Questions & Writing...' : 'Running...';
      metaEl.textContent = '';
      applyBtn.style.display = 'none';
      copyFootBtn.style.display = 'none';
      botModalState.lastCopyText = '';
      resultEl.classList.add('has-content');
      resultEl.innerHTML = '<p style="color:var(--muted);">' +
        (mode === 'original_experience'
          ? 'Step 1: Extracting every question &amp; fact... Step 2: Writing adaptive original SEO article...'
          : 'Analyzing...') + '</p>';

      try {
        const res = await apiFetch('/api/admin-agent/assist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode,
            model,
            url,
            rawText,
            code,
            instruction,
            context: botModalState.context
          })
        });
        const data = await res.json();
        if (!res.ok) {
          resultEl.innerHTML = '<p><strong>Error:</strong> ' + esc(data.message || 'Request failed.') + '</p>';
          return;
        }

        const isPlainJobMode = mode === 'extract_job' || mode === 'clean_job';
        if (isPlainJobMode && data.text) {
          data.text = stripMarkdownToPlainText(data.text);
        }

        botModalState.lastResponse = data;

        if (data.extractedCode && !codeEl.value.trim()) {
          codeEl.value = data.extractedCode;
          updateBotCodePreview();
        }

        const warnLine = data.fetchError
          ? '<p style="font-size:0.8rem; color:var(--muted);"><strong>Link note:</strong> ' + esc(data.fetchError) + '</p>'
          : '';

        const resultBar =
          '<div class="tu-bot-result-bar">' +
          '  <span class="tu-bot-result-label">' +
          '    <img src="/images/logo2.png" alt="TU Bot" />' +
          '    <span>Generated Output</span>' +
          '  </span>' +
          '  <button type="button" class="tu-copy-output-btn" data-copy-all-output="1" title="Copy entire generated output">' +
               COPY_ICON_SVG + '<span>Copy</span>' +
          '  </button>' +
          '</div>';

        let preview = '';
        if (mode === 'original_experience' && data.data && data.data.content) {
          const d = data.data;
          botModalState.lastCopyText = String(d.content || '').trim();
          const badgeCls = d.verdict === 'Selected' ? 'ok' : d.verdict === 'Rejected' ? 'bad' : 'warn';
          const qCount = Number(d.questionsIncluded || data.extractedQuestionCount || 0);
          const metaPills = [
            d.verdict ? '<span class="adm-pill ' + badgeCls + '">' + esc(d.verdict) + '</span>' : '',
            d.role ? '<span class="adm-pill">' + esc(d.role) + '</span>' : '',
            d.offerType ? '<span class="adm-pill">' + esc(d.offerType) + '</span>' : '',
            d.batch ? '<span class="adm-pill">' + esc(d.batch) + '</span>' : '',
            d.source ? '<span class="adm-pill">Source: ' + esc(d.source) + '</span>' : '',
            qCount > 0 ? '<span class="adm-pill ok">' + qCount + ' Questions Captured</span>' : ''
          ].filter(Boolean).join(' ');
          preview =
            '<div style="margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid var(--border);">' +
            '<div style="font-weight:800; color:var(--dark); font-size:0.96rem; margin-bottom:6px;">' + esc(d.title) + '</div>' +
            '<div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:6px;">' + metaPills + '</div>' +
            '<div style="font-size:0.78rem; color:var(--muted);">Slug: <code>' + esc(d.articleSlug) + '</code> &middot; FAQs: ' + (Array.isArray(d.faqs) ? d.faqs.length : 0) + '</div>' +
            '</div>' +
            formatRichText(d.content);
        } else if (data.data) {
          botModalState.lastCopyText = JSON.stringify(data.data, null, 2);
          preview = '<div class="tu-code-block"><div class="tu-code-head"><span>Structured Output</span><button type="button" class="tu-copy-btn" data-copy-code="1">Copy</button></div><pre><code>' +
            highlightCode(botModalState.lastCopyText, 'json') + '</code></pre></div>';
        } else if (isPlainJobMode) {
          botModalState.lastCopyText = String(data.text || '').trim();
          preview = '<pre class="tu-bot-plain-out">' + esc(botModalState.lastCopyText) + '</pre>';
        } else {
          botModalState.lastCopyText = String(data.text || '').trim();
          preview = formatRichText(data.text || '');
        }

        resultEl.innerHTML = resultBar + warnLine + preview;
        metaEl.textContent = (data.usedModel || 'ready') + (data.fallbackUsed ? ' (fallback)' : '');
        if (botModalState.lastCopyText) copyFootBtn.style.display = 'inline-flex';
        if (typeof botModalState.onApply === 'function') applyBtn.style.display = 'inline-flex';
      } catch (err) {
        if (err && err.authExpired) { closeModal(); return; }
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
    subtitle = 'Preserves every asked question & adapts structure to your pasted report',
    mode = 'general',
    defaultUrl = '',
    defaultRawText = '',
    defaultCode = '',
    defaultPrompt = '',
    defaultTab = '',
    context = '',
    onApply = null
  } = {}) => {
    const backdrop = ensureBotModal();
    const mappedMode = mode === 'rewrite_experience' ? 'original_experience' : mode;
    botModalState = { onApply, lastResponse: null, lastCopyText: '', context, activeTab: 'text' };

    document.getElementById('tuBotModalTitle').textContent = title;
    document.getElementById('tuBotModalSub').textContent = subtitle;
    const modeSel = document.getElementById('tuBotMode');
    modeSel.value = [...modeSel.options].some((o) => o.value === mappedMode) ? mappedMode : 'general';
    document.getElementById('tuBotUrl').value = defaultUrl;
    document.getElementById('tuBotRawText').value = defaultRawText;
    document.getElementById('tuBotCode').value = defaultCode;
    document.getElementById('tuBotPrompt').value = defaultPrompt;
    document.getElementById('tuBotMeta').textContent = '';
    document.getElementById('tuBotApplyBtn').style.display = 'none';
    document.getElementById('tuBotCopyFootBtn').style.display = 'none';

    const captureHintEl = document.getElementById('tuBotCaptureHint');
    if (captureHintEl) captureHintEl.textContent = 'Code in pasted text auto-moves to Code';

    const resultEl = document.getElementById('tuBotResult');
    resultEl.innerHTML = '';
    resultEl.classList.remove('has-content');

    const session = getSession();
    const modelSel = document.getElementById('tuBotModel');
    if (session?.defaultModel && [...modelSel.options].some((o) => o.value === session.defaultModel)) {
      modelSel.value = session.defaultModel;
    }

    backdrop.classList.add('open');
    updateBotCodePreview();
    setBotInputTab(defaultTab || (mappedMode === 'explain_code' ? 'code' : 'text'));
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
      (grp) =>
        '<div class="adm-side-group"><div class="adm-side-label">' + esc(grp.label) + '</div>' +
        grp.items.map((item) => {
          if (!item.ready) {
            return '<span class="adm-side-link is-soon"><span>' + esc(item.label) + '</span>' +
              (item.badge ? '<span class="adm-pill">' + esc(item.badge) + '</span>' : '') + '</span>';
          }
          const active = item.key === activeKey ? 'active' : '';
          const target = item.external ? ' target="_blank" rel="noopener noreferrer"' : '';
          return '<a href="' + esc(item.href) + '" class="adm-side-link ' + active + '"' + target + '><span>' + esc(item.label) + '</span></a>';
        }).join('') +
        '</div>'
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
    stripMarkdownToPlainText,
    highlightCode,
    detectCodeLang,
    extractCodeFromPastedText,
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
