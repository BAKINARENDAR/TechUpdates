(() => {
  const prepDetailCatBar = document.getElementById('prepDetailCatBar');
  const main = document.getElementById('prepDetailMain');

  const SOLVED_KEY = 'techupdates_prep_solved_v1';
  const STREAK_KEY = 'techupdates_prep_streak_v1';
  const PAGE_SIZE = 20;

  const CHEVRON_SVG = `<svg class="pattern-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>`;

  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const getLeadingPatternNum = (label) => {
    const m = String(label || '').trim().match(/^(\d+)\.\s+/);
    return m ? Number(m[1]) : null;
  };

  const LEETCODE_SVG = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.94-.207a1.384 1.384 0 0 0-.207-1.943l-3.5-2.831c-.8-.647-1.766-1.045-2.774-1.202l2.015-2.158A1.384 1.384 0 0 0 13.483 0z" fill="#FFA116"/>
      <path d="M10.172 13.09a1.26 1.26 0 0 0 0 2.52h8.625a1.26 1.26 0 0 0 0-2.52h-8.625z" fill="#1F2937"/>
    </svg>
  `;

  const EXTERNAL_SVG = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
      <polyline points="15 3 21 3 21 9"></polyline>
      <line x1="10" y1="14" x2="21" y2="3"></line>
    </svg>
  `;

  const getTodayKey = () =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());

  const getSolvedSet = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(SOLVED_KEY) || '[]');
      return new Set(Array.isArray(raw) ? raw : []);
    } catch {
      return new Set();
    }
  };

  const saveSolvedSet = (set) => {
    localStorage.setItem(SOLVED_KEY, JSON.stringify([...set]));
  };

  const bumpStreak = () => {
    const today = getTodayKey();
    try {
      const prev = JSON.parse(localStorage.getItem(STREAK_KEY) || '{}');
      if (prev.lastDate === today) return prev.count || 1;
      const yesterday = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date(Date.now() - 86400000));
      const count = prev.lastDate === yesterday ? (Number(prev.count) || 0) + 1 : 1;
      localStorage.setItem(STREAK_KEY, JSON.stringify({ lastDate: today, count }));
      return count;
    } catch {
      localStorage.setItem(STREAK_KEY, JSON.stringify({ lastDate: today, count: 1 }));
      return 1;
    }
  };

  const getStreakCount = () => {
    try {
      return Number(JSON.parse(localStorage.getItem(STREAK_KEY) || '{}').count) || 0;
    } catch {
      return 0;
    }
  };

  /* ---------------- AUTO-DETECT + SINGLE-PASS SYNTAX HIGHLIGHTER ---------------- */
  const SQL_KW = new Set([
    'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE',
    'CREATE', 'ALTER', 'DROP', 'TRUNCATE', 'RENAME', 'TABLE', 'DATABASE', 'VIEW', 'INDEX',
    'TRIGGER', 'PROCEDURE', 'FUNCTION', 'USER', 'COLUMN', 'ADD', 'MODIFY', 'PRIMARY',
    'FOREIGN', 'KEY', 'REFERENCES', 'UNIQUE', 'NOT', 'NULL', 'CHECK', 'DEFAULT',
    'AUTO_INCREMENT', 'CONSTRAINT', 'ON', 'CASCADE', 'RESTRICT', 'ACTION', 'NO', 'GRANT',
    'REVOKE', 'PRIVILEGES', 'TO', 'SHOW', 'GRANTS', 'START', 'TRANSACTION', 'BEGIN',
    'COMMIT', 'ROLLBACK', 'SAVEPOINT', 'RELEASE', 'AS', 'DISTINCT', 'AND', 'OR', 'IN',
    'BETWEEN', 'LIKE', 'IS', 'ORDER', 'BY', 'ASC', 'DESC', 'LIMIT', 'OFFSET', 'TOP',
    'FETCH', 'FIRST', 'ROWS', 'ONLY', 'GROUP', 'HAVING', 'CASE', 'WHEN', 'THEN', 'ELSE',
    'END', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'NATURAL', 'UNION',
    'ALL', 'INTERSECT', 'EXCEPT', 'MINUS', 'EXISTS', 'ANY', 'WITH', 'RECURSIVE', 'OVER',
    'PARTITION', 'EXPLAIN', 'DELIMITER', 'BEFORE', 'AFTER', 'FOR', 'EACH', 'ROW', 'IF',
    'SIGNAL', 'SQLSTATE', 'MESSAGE_TEXT', 'DECLARE', 'EXIT', 'CONTINUE', 'HANDLER',
    'SQLEXCEPTION', 'FOUND', 'RESIGNAL', 'CALL', 'RETURNS', 'RETURN', 'DETERMINISTIC',
    'CURSOR', 'OPEN', 'LOOP', 'LEAVE', 'CLOSE', 'IDENTIFIED', 'USING'
  ]);

  const SQL_TYPES = new Set([
    'INT', 'INTEGER', 'BIGINT', 'SMALLINT', 'TINYINT', 'DECIMAL', 'NUMERIC', 'FLOAT',
    'DOUBLE', 'CHAR', 'VARCHAR', 'TEXT', 'DATE', 'DATETIME', 'TIMESTAMP', 'BOOLEAN',
    'BOOL', 'ENUM', 'BLOB', 'JSON'
  ]);

  const SQL_FUNCS = new Set([
    'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'ROUND', 'COALESCE', 'IFNULL', 'NULLIF',
    'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'LAG', 'LEAD', 'NTILE', 'FIRST_VALUE',
    'LAST_VALUE', 'CONCAT', 'SUBSTRING', 'LENGTH', 'UPPER', 'LOWER', 'NOW', 'CURDATE',
    'CURRENT_TIMESTAMP'
  ]);

  const C_LIKE_KW = new Set([
    'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue',
    'return', 'class', 'struct', 'interface', 'enum', 'record', 'extends', 'implements',
    'public', 'private', 'protected', 'static', 'final', 'const', 'let', 'var', 'void',
    'new', 'this', 'super', 'try', 'catch', 'finally', 'throw', 'throws', 'import',
    'package', 'export', 'from', 'async', 'await', 'function', 'virtual', 'override',
    'friend', 'using', 'namespace', 'template', 'typename', 'sizeof', 'volatile',
    'synchronized', 'abstract', 'true', 'false', 'null', 'nullptr', 'undefined', 'typeof',
    'goto'
  ]);

  const C_LIKE_TYPES = new Set([
    'int', 'long', 'short', 'double', 'float', 'char', 'bool', 'boolean', 'byte', 'auto',
    'size_t', 'uint32_t', 'pid_t', 'ssize_t', 'String', 'List', 'Map', 'Set', 'Queue',
    'Deque', 'ArrayList', 'HashMap', 'HashSet', 'ConcurrentHashMap', 'Optional', 'Thread',
    'ExecutorService', 'Future', 'AtomicInteger', 'AtomicReference', 'ReentrantLock',
    'BlockingQueue', 'string', 'vector', 'map', 'set', 'pair'
  ]);

  const PY_KW = new Set([
    'def', 'class', 'if', 'elif', 'else', 'for', 'while', 'in', 'not', 'and', 'or', 'is',
    'return', 'yield', 'import', 'from', 'as', 'try', 'except', 'finally', 'raise', 'with',
    'pass', 'break', 'continue', 'lambda', 'async', 'await', 'True', 'False', 'None',
    'global', 'nonlocal', 'assert', 'del'
  ]);

  const PY_TYPES = new Set([
    'int', 'float', 'str', 'bool', 'list', 'dict', 'set', 'tuple', 'range', 'len',
    'print', 'enumerate', 'zip', 'map', 'filter', 'sum', 'min', 'max', 'sorted', 'open'
  ]);

  const PSEUDO_KW = new Set([
    'IF', 'ELSE', 'ELSEIF', 'THEN', 'END', 'WHILE', 'FOR', 'DO', 'EACH', 'FROM', 'TO',
    'FUNCTION', 'RETURN', 'SET', 'READ', 'INPUT', 'PRINT', 'DISPLAY', 'WRITE', 'OTHERWISE',
    'AND', 'OR', 'NOT', 'EQUALS', 'MOD', 'SWAP', 'TRUE', 'FALSE', 'NULL', 'BREAK', 'CONTINUE'
  ]);

  const PSEUDO_TYPES = new Set([
    'INTEGER', 'INT', 'STRING', 'CHAR', 'FLOAT', 'DOUBLE', 'BOOLEAN', 'ARRAY', 'VOID'
  ]);

  const detectCodeLanguage = (hint, code) => {
    const h = String(hint || '').trim().toLowerCase();
    const raw = String(code || '');

    if (h === 'output' || h === 'terminal') return 'output';
    if (h === 'pseudocode' || h === 'pseudo') return 'pseudocode';
    if (h === 'text' || h === 'txt' || h === 'plain') {
      if (/^(?:ERROR\b|Traceback\b|Exception\b|\+[-+]+\+)/m.test(raw)) return 'output';
      return 'text';
    }
    if (['sql', 'mysql', 'postgresql', 'postgres', 'sqlite'].includes(h)) return 'sql';
    if (['cpp', 'c++', 'cc', 'cxx'].includes(h)) return 'cpp';
    if (h === 'c') return 'c';
    if (h === 'java') return 'java';
    if (['py', 'python'].includes(h)) return 'python';
    if (['js', 'javascript', 'ts', 'typescript', 'jsx', 'tsx'].includes(h)) return 'javascript';
    if (['sh', 'bash', 'shell', 'cmd'].includes(h)) return 'bash';
    if (h === 'json') return 'json';

    if (/^(?:ERROR\s+\d+|ERROR:|Traceback|Exception\b)/m.test(raw)) return 'output';
    if (/\b(?:SELECT\s+[\s\S]+?\bFROM\b|CREATE\s+(?:TABLE|VIEW|INDEX|TRIGGER|PROCEDURE|FUNCTION|USER)\b|ALTER\s+TABLE\b|INSERT\s+INTO\b|UPDATE\s+\w+\s+SET\b|DELETE\s+FROM\b|TRUNCATE\s+TABLE\b|START\s+TRANSACTION\b|GRANT\s+\w+|REVOKE\s+\w+)\b/i.test(raw)) {
      return 'sql';
    }
    if (/#include\s*<|std::|\bcout\s*<<|\bcin\s*>>/.test(raw)) return 'cpp';
    if (/\bprintf\s*\(|\bint\s+main\s*\(/.test(raw)) return 'c';
    if (/\bpublic\s+class\b|\bSystem\.out\.print|\bimplements\s+\w+/.test(raw)) return 'java';
    if (/^\s*def\s+\w+\s*\(|^\s*import\s+\w+|^\s*from\s+\w+\s+import\b/m.test(raw)) return 'python';
    if (/\b(?:const|let|async)\s+\w+|=>|console\.log\(/.test(raw)) return 'javascript';
    if (/\b(?:End\s+(?:While|If|Function)|Integer\s+\w+|Set\s+\w+|Read\s+\w+|EQUALS|NOT\s+EQUALS)\b/i.test(raw)) {
      return 'pseudocode';
    }
    return h || 'code';
  };

  const formatLangLabel = (lang, explicitLabel = '') => {
    if (explicitLabel) return explicitLabel;
    const map = {
      sql: 'SQL · MySQL 8',
      cpp: 'C++',
      c: 'C',
      java: 'Java',
      python: 'Python',
      javascript: 'JavaScript',
      pseudocode: 'Pseudocode',
      bash: 'Shell',
      json: 'JSON',
      text: 'Text',
      code: 'Code'
    };
    return map[lang] || lang.toUpperCase();
  };

  const highlightCode = (code, lang) => {
    const src = String(code || '');
    if (!src) return '';

    if (lang === 'sql') {
      const rx = /(--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`[^`]+`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
      let out = '';
      let last = 0;
      let m;
      while ((m = rx.exec(src)) !== null) {
        if (m.index > last) out += escapeHtml(src.slice(last, m.index));
        const tok = m[0];
        if (tok.startsWith('--') || tok.startsWith('/*')) {
          out += `<span class="tok-cmt">${escapeHtml(tok)}</span>`;
        } else if (tok.startsWith("'") || tok.startsWith('"') || tok.startsWith('`')) {
          out += `<span class="tok-str">${escapeHtml(tok)}</span>`;
        } else if (/^\d/.test(tok)) {
          out += `<span class="tok-num">${escapeHtml(tok)}</span>`;
        } else {
          const upper = tok.toUpperCase();
          const nextChar = src[rx.lastIndex] || '';
          if (SQL_KW.has(upper)) {
            out += `<span class="tok-kw">${escapeHtml(tok)}</span>`;
          } else if (SQL_TYPES.has(upper)) {
            out += `<span class="tok-type">${escapeHtml(tok)}</span>`;
          } else if (SQL_FUNCS.has(upper) || nextChar === '(') {
            out += `<span class="tok-fn">${escapeHtml(tok)}</span>`;
          } else {
            out += escapeHtml(tok);
          }
        }
        last = rx.lastIndex;
      }
      if (last < src.length) out += escapeHtml(src.slice(last));
      return out;
    }

    if (lang === 'pseudocode') {
      const rx = /(\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
      let out = '';
      let last = 0;
      let m;
      while ((m = rx.exec(src)) !== null) {
        if (m.index > last) out += escapeHtml(src.slice(last, m.index));
        const tok = m[0];
        if (tok.startsWith('//')) {
          out += `<span class="tok-cmt">${escapeHtml(tok)}</span>`;
        } else if (tok.startsWith("'") || tok.startsWith('"')) {
          out += `<span class="tok-str">${escapeHtml(tok)}</span>`;
        } else if (/^\d/.test(tok)) {
          out += `<span class="tok-num">${escapeHtml(tok)}</span>`;
        } else {
          const upper = tok.toUpperCase();
          if (PSEUDO_KW.has(upper)) {
            out += `<span class="tok-kw">${escapeHtml(tok)}</span>`;
          } else if (PSEUDO_TYPES.has(upper)) {
            out += `<span class="tok-type">${escapeHtml(tok)}</span>`;
          } else if (src[rx.lastIndex] === '(') {
            out += `<span class="tok-fn">${escapeHtml(tok)}</span>`;
          } else {
            out += escapeHtml(tok);
          }
        }
        last = rx.lastIndex;
      }
      if (last < src.length) out += escapeHtml(src.slice(last));
      return out;
    }

    if (lang === 'python') {
      const rx = /(#[^\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
      let out = '';
      let last = 0;
      let m;
      while ((m = rx.exec(src)) !== null) {
        if (m.index > last) out += escapeHtml(src.slice(last, m.index));
        const tok = m[0];
        if (tok.startsWith('#')) {
          out += `<span class="tok-cmt">${escapeHtml(tok)}</span>`;
        } else if (tok.startsWith('"') || tok.startsWith("'")) {
          out += `<span class="tok-str">${escapeHtml(tok)}</span>`;
        } else if (/^\d/.test(tok)) {
          out += `<span class="tok-num">${escapeHtml(tok)}</span>`;
        } else if (PY_KW.has(tok)) {
          out += `<span class="tok-kw">${escapeHtml(tok)}</span>`;
        } else if (PY_TYPES.has(tok) || src[rx.lastIndex] === '(') {
          out += `<span class="tok-fn">${escapeHtml(tok)}</span>`;
        } else {
          out += escapeHtml(tok);
        }
        last = rx.lastIndex;
      }
      if (last < src.length) out += escapeHtml(src.slice(last));
      return out;
    }

    if (['c', 'cpp', 'java', 'javascript', 'json'].includes(lang)) {
      const rx = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|^\s*#[a-zA-Z_]+[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?[fFlLuU]?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm;
      let out = '';
      let last = 0;
      let m;
      while ((m = rx.exec(src)) !== null) {
        if (m.index > last) out += escapeHtml(src.slice(last, m.index));
        const tok = m[0];
        if (tok.startsWith('//') || tok.startsWith('/*')) {
          out += `<span class="tok-cmt">${escapeHtml(tok)}</span>`;
        } else if (/^\s*#/.test(tok)) {
          out += `<span class="tok-kw">${escapeHtml(tok)}</span>`;
        } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) {
          out += `<span class="tok-str">${escapeHtml(tok)}</span>`;
        } else if (/^\d/.test(tok)) {
          out += `<span class="tok-num">${escapeHtml(tok)}</span>`;
        } else if (C_LIKE_KW.has(tok)) {
          out += `<span class="tok-kw">${escapeHtml(tok)}</span>`;
        } else if (C_LIKE_TYPES.has(tok)) {
          out += `<span class="tok-type">${escapeHtml(tok)}</span>`;
        } else if (src[rx.lastIndex] === '(') {
          out += `<span class="tok-fn">${escapeHtml(tok)}</span>`;
        } else {
          out += escapeHtml(tok);
        }
        last = rx.lastIndex;
      }
      if (last < src.length) out += escapeHtml(src.slice(last));
      return out;
    }

    return escapeHtml(src);
  };

  const renderCodeEditorHtml = (rawCode, langHint = '', explicitLabel = '') => {
    const cleanBody = String(rawCode || '').replace(/\r\n/g, '\n').replace(/\n+$/, '');
    const bodyLines = cleanBody.split('\n');
    const detectedLang = detectCodeLanguage(langHint, cleanBody);

    if (detectedLang === 'output') {
      const outHtml = bodyLines
        .map((l) =>
          /^ERROR\b|Exception\b|Traceback\b/i.test(l.trim())
            ? `<span class="tu-out-err">${escapeHtml(l)}</span>`
            : escapeHtml(l)
        )
        .join('\n');
      return `<div class="tu-output-wrap">
        <div class="tu-output-head">${escapeHtml(explicitLabel || 'Output Terminal')}</div>
        <pre><code>${outHtml}</code></pre>
      </div>`;
    }

    const displayLabel = formatLangLabel(detectedLang, explicitLabel);
    const gutterHtml = bodyLines.map((_, idx) => `<span>${idx + 1}</span>`).join('');
    const highlighted = highlightCode(cleanBody, detectedLang);

    return `<div class="tu-code-wrap">
      <div class="tu-code-head">
        <div class="tu-code-head-left">
          <span class="tu-code-dots" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="tu-code-lang">${escapeHtml(displayLabel)}</span>
        </div>
        <button type="button" class="tu-code-copy">Copy</button>
      </div>
      <div class="tu-code-body">
        <div class="tu-code-gutter" aria-hidden="true">${gutterHtml}</div>
        <pre><code class="lang-${escapeHtml(detectedLang)}">${highlighted}</code></pre>
      </div>
    </div>`;
  };

  const isPipeTableLine = (line) => {
    const t = String(line || '').trim();
    return t.startsWith('|') && t.endsWith('|') && t.length > 2;
  };

  const isStructuralLine = (line) => {
    if (!line) return true;
    if (/^__BLOCK_\d+__$/.test(line)) return true;
    if (/^#{1,4}\s+/.test(line)) return true;
    if (isPipeTableLine(line)) return true;
    if (/^---+$/.test(line)) return true;
    if (/^(?:[-*•▪▸►➤]|&gt;)\s+/.test(line)) return true;
    if (/^\d+\.\s+/.test(line)) return true;
    if (/^(?:Q\d+[\.\):]|Question\s*\d*[:\.\)])\s+/i.test(line)) return true;
    if (/^(?:Ans(?:wer)?|Example)\s*[:\.\-]?\s*/i.test(line)) return true;
    if (/^\*\*Output(?:\s*\([^)]*\))?:\*\*$/i.test(line)) return true;
    if (line.endsWith('?') && line.length <= 150) return true;
    if (line.endsWith(':') && line.length <= 85 && !/[.!?]/.test(line.slice(0, -1))) return true;
    return false;
  };

  const formatInline = (text) =>
    text
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(
        /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
      );

  const renderSpecialBlock = (headerInfo, rawBody) => {
    const info = String(headerInfo || '').trim();
    const parts = info.split(/\s+/);
    const rawKind = (parts[0] || '').toLowerCase();
    const labelRest = parts.slice(1).join(' ').trim();
    const cleanBody = String(rawBody || '').replace(/\r\n/g, '\n').replace(/\n+$/, '');
    const bodyLines = cleanBody.split('\n');

    const extractMeta = (lines) => {
      let title = labelRest;
      let note = '';
      const content = [];
      for (const l of lines) {
        const t = l.trim();
        if (!t) continue;
        if (/^title\s*:/i.test(t)) {
          title = t.replace(/^title\s*:/i, '').trim();
        } else if (/^note\s*:/i.test(t)) {
          note = t.replace(/^note\s*:/i, '').trim();
        } else {
          content.push(t);
        }
      }
      return { title, note, content };
    };

    if (rawKind === 'flow' || rawKind === 'diagram') {
      const { title, note, content } = extractMeta(bodyLines);
      const rowsHtml = content
        .map((row) => {
          const tokens = row.split(/\s*(<->|->|<-|→|↔)\s*/).filter(Boolean);
          const cells = tokens
            .map((tok) => {
              if (/^(?:<->|->|<-|→|↔)$/.test(tok)) {
                const sym = tok === '<->' ? '&#8596;' : tok === '<-' ? '&#8592;' : '&#8594;';
                return `<span class="tu-flow-arrow" aria-hidden="true">${sym}</span>`;
              }
              let cls = 'tu-flow-node';
              let clean = tok.trim();
              if (clean.startsWith('!')) {
                cls += ' is-accent';
                clean = clean.slice(1).trim();
              } else if (clean.startsWith('*')) {
                cls += ' is-primary';
                clean = clean.slice(1).trim();
              }
              const [mainTxt, subTxt] = clean.split(/\s*::\s*/);
              return `<div class="${cls}">${formatInline(escapeHtml(mainTxt))}${subTxt ? `<span>${formatInline(escapeHtml(subTxt))}</span>` : ''}</div>`;
            })
            .join('');
          return `<div class="tu-flow-row">${cells}</div>`;
        })
        .join('');

      return `<div class="tu-diagram-panel">
        ${title ? `<div class="tu-diagram-title">${formatInline(escapeHtml(title))}</div>` : ''}
        <div class="tu-flow-rows">${rowsHtml}</div>
        ${note ? `<div class="tu-diagram-note">${formatInline(escapeHtml(note))}</div>` : ''}
      </div>`;
    }

    if (rawKind === 'layers') {
      const { title, note, content } = extractMeta(bodyLines);
      const rowsHtml = content
        .map((row) => {
          const cols = row.split('|').map((c) => c.trim()).filter(Boolean);
          if (cols.length >= 3) {
            return `<div class="tu-layer-row">
              <span class="tu-layer-badge">${formatInline(escapeHtml(cols[0]))}</span>
              <span class="tu-layer-name">${formatInline(escapeHtml(cols[1]))}</span>
              <span class="tu-layer-desc">${formatInline(escapeHtml(cols.slice(2).join(' · ')))}</span>
            </div>`;
          }
          if (cols.length === 2) {
            return `<div class="tu-layer-row is-two-col">
              <span class="tu-layer-name">${formatInline(escapeHtml(cols[0]))}</span>
              <span class="tu-layer-desc">${formatInline(escapeHtml(cols[1]))}</span>
            </div>`;
          }
          return `<div class="tu-layer-row is-two-col">
            <span class="tu-layer-name">${formatInline(escapeHtml(cols[0] || ''))}</span>
            <span class="tu-layer-desc"></span>
          </div>`;
        })
        .join('');

      return `<div class="tu-diagram-panel">
        ${title ? `<div class="tu-diagram-title">${formatInline(escapeHtml(title))}</div>` : ''}
        <div class="tu-layers-stack">${rowsHtml}</div>
        ${note ? `<div class="tu-diagram-note">${formatInline(escapeHtml(note))}</div>` : ''}
      </div>`;
    }

    if (rawKind === 'boxes') {
      const { title, note, content } = extractMeta(bodyLines);
      const cardsHtml = content
        .map((row) => {
          const idx = row.indexOf('|');
          const head = idx >= 0 ? row.slice(0, idx).trim() : row;
          const rest = idx >= 0 ? row.slice(idx + 1).trim() : '';
          const linesHtml = rest
            ? rest
                .split(/\s*;\s*/)
                .filter(Boolean)
                .map((part) => `<div>${formatInline(escapeHtml(part))}</div>`)
                .join('')
            : '';
          return `<div class="tu-box-card">
            <div class="tu-box-card-head">${formatInline(escapeHtml(head))}</div>
            ${linesHtml ? `<div class="tu-box-card-body">${linesHtml}</div>` : ''}
          </div>`;
        })
        .join('');

      return `<div class="tu-diagram-panel">
        ${title ? `<div class="tu-diagram-title">${formatInline(escapeHtml(title))}</div>` : ''}
        <div class="tu-box-grid">${cardsHtml}</div>
        ${note ? `<div class="tu-diagram-note">${formatInline(escapeHtml(note))}</div>` : ''}
      </div>`;
    }

    if (rawKind === 'box') {
      const { title, content } = extractMeta(bodyLines);
      return `<div class="tu-note-box">
        ${title ? `<div class="tu-note-box-title">${formatInline(escapeHtml(title))}</div>` : ''}
        <div class="tu-note-box-body">${content.map((l) => `<div>${formatInline(escapeHtml(l))}</div>`).join('')}</div>
      </div>`;
    }

    return renderCodeEditorHtml(cleanBody, rawKind, labelRest);
  };

  const renderMarkdown = (md) => {
    if (!md || !md.trim()) return '';
    const blocks = [];

    const cleanedMd = String(md).replace(/!\[[^\]]*\]\(\s*(?:https?:\/\/|\/)[^)\s]+\s*\)/g, '');
    const withPlaceholders = cleanedMd.replace(/```([^\n]*)\r?\n([\s\S]*?)```/g, (_, info, body) => {
      const idx = blocks.length;
      blocks.push(renderSpecialBlock(info, body));
      return `\n__BLOCK_${idx}__\n`;
    });

    const safe = escapeHtml(withPlaceholders);

    const rawLines = safe.split(/\r?\n/);
    const lines = [];
    for (let i = 0; i < rawLines.length; i++) {
      const cur = rawLines[i].trim();
      if (!cur) {
        lines.push('');
        continue;
      }
      if (isStructuralLine(cur)) {
        lines.push(cur);
        continue;
      }
      let merged = cur;
      while (i + 1 < rawLines.length) {
        const nxt = rawLines[i + 1].trim();
        if (!nxt || isStructuralLine(nxt)) break;
        if (/[.!?]$/.test(merged) && /^[A-Z]/.test(nxt) && merged.length > 90) break;
        merged += merged.endsWith('-') ? nxt : ` ${nxt}`;
        i += 1;
      }
      lines.push(merged);
    }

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
      const nonDividerRows = parsed.filter(
        (row) => !row.every((c) => /^:?-{2,}:?$/.test(c) || c === '')
      );
      if (!nonDividerRows.length) {
        tableRows = [];
        return;
      }
      const colCount = Math.max(...nonDividerRows.map((r) => r.length));
      const normalized = nonDividerRows.map((r) => {
        const copy = r.slice();
        while (copy.length < colCount) copy.push('');
        return copy;
      });
      const headCells = normalized[0];
      const bodyRows = normalized.slice(1);

      let tbl = '<div class="qa-table-wrap"><table class="qa-table">';
      tbl += '<thead><tr>' + headCells.map((c) => `<th>${formatInline(c)}</th>`).join('') + '</tr></thead>';
      if (bodyRows.length) {
        tbl +=
          '<tbody>' +
          bodyRows
            .map((row) => '<tr>' + row.map((c) => `<td>${formatInline(c)}</td>`).join('') + '</tr>')
            .join('') +
          '</tbody>';
      }
      tbl += '</table></div>';
      out.push(tbl);
      tableRows = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) {
        closeLists();
        flushTable();
        continue;
      }
      if (isPipeTableLine(line)) {
        closeLists();
        tableRows.push(line);
        continue;
      }
      flushTable();

      if (/^__BLOCK_\d+__$/.test(line)) {
        closeLists();
        out.push(line);
      } else if (/^---+$/.test(line)) {
        closeLists();
        out.push('<hr />');
      } else if (line.startsWith('#### ')) {
        closeLists();
        out.push(`<h4 class="qa-subhead">${formatInline(line.slice(5))}</h4>`);
      } else if (line.startsWith('### ')) {
        closeLists();
        out.push(`<h3 class="qa-question">${formatInline(line.slice(4))}</h3>`);
      } else if (line.startsWith('## ')) {
        closeLists();
        out.push(`<h2>${formatInline(line.slice(3).trim())}</h2>`);
      } else if (line.startsWith('# ')) {
        closeLists();
        out.push(`<h2>${formatInline(line.slice(2).trim())}</h2>`);
      } else if (/^\*\*Output(?:\s*\([^)]*\))?:\*\*$/i.test(line)) {
        closeLists();
        const label = line.replace(/^\*\*|\*\*$/g, '').replace(/:$/, '');
        out.push(`<div class="qa-output-label">${formatInline(label)}</div>`);
      } else if (
        /^(?:Q\d+[\.\):]|Question\s*\d*[:\.\)])\s+/i.test(line) ||
        (line.endsWith('?') && line.length <= 150)
      ) {
        closeLists();
        out.push(`<h3 class="qa-question">${formatInline(line)}</h3>`);
      } else if (/^(?:Ans(?:wer)?)\s*[:\.\-]\s+/i.test(line)) {
        closeLists();
        const ansBody = line.replace(/^(?:Ans(?:wer)?)\s*[:\.\-]\s+/i, '');
        out.push(`<p><strong>Answer:</strong> ${formatInline(ansBody)}</p>`);
      } else if (/^Example\s*[:\-]?\s*$/i.test(line)) {
        closeLists();
        const nextLine = i + 1 < lines.length ? lines[i + 1] : '';
        if (nextLine && !isStructuralLine(nextLine)) {
          out.push(`<div class="qa-example-box"><strong>Example:</strong> ${formatInline(nextLine)}</div>`);
          i += 1;
        } else {
          out.push('<p><strong>Example:</strong></p>');
        }
      } else if (/^Example\s*[:\-]\s+/i.test(line)) {
        closeLists();
        const exBody = line.replace(/^Example\s*[:\-]\s+/i, '');
        out.push(`<div class="qa-example-box"><strong>Example:</strong> ${formatInline(exBody)}</div>`);
      } else if (line.startsWith('&gt; ')) {
        closeLists();
        out.push(`<blockquote>${formatInline(line.slice(5))}</blockquote>`);
      } else if (/^[-*•▪▸►➤]\s+/.test(line)) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (!inUl) { out.push('<ul>'); inUl = true; }
        out.push(`<li>${formatInline(line.replace(/^[-*•▪▸►➤]\s+/, ''))}</li>`);
      } else if (/^\d+\.\s+/.test(line)) {
        const rest = line.replace(/^\d+\.\s+/, '');
        if (rest.length <= 65 && !/[.!?]$/.test(rest)) {
          closeLists();
          out.push(`<h4 class="qa-subhead">${formatInline(line)}</h4>`);
        } else {
          if (inUl) { out.push('</ul>'); inUl = false; }
          if (!inOl) { out.push('<ol>'); inOl = true; }
          out.push(`<li>${formatInline(rest)}</li>`);
        }
      } else if (line.endsWith(':') && line.length <= 85 && !/[.!?]/.test(line.slice(0, -1))) {
        closeLists();
        out.push(`<h4 class="qa-subhead">${formatInline(line)}</h4>`);
      } else {
        closeLists();
        out.push(`<p>${formatInline(line)}</p>`);
      }
    }
    closeLists();
    flushTable();

    return out.join('\n').replace(/__BLOCK_(\d+)__/g, (_, i) => blocks[Number(i)] || '');
  };

  const bindCodeCopyButtons = (root) => {
    if (!root) return;
    root.querySelectorAll('.tu-code-copy').forEach((btn) => {
      if (btn.dataset.bound === '1') return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', () => {
        const codeEl = btn.closest('.tu-code-wrap')?.querySelector('pre code');
        if (!codeEl) return;
        navigator.clipboard?.writeText(codeEl.textContent || '').catch(() => {});
        btn.textContent = 'Copied';
        btn.classList.add('copied');
        setTimeout(() => {
          btn.textContent = 'Copy';
          btn.classList.remove('copied');
        }, 1200);
      });
    });
  };

  /* ---------------- COLLAPSIBLE TOP CATEGORY SWITCHER (DETAIL PAGE) ---------------- */
  const renderDetailSwitcher = (categories, activeCatSlug) => {
    if (!prepDetailCatBar || !Array.isArray(categories) || !categories.length) return;

    const grouped = new Map();
    categories.forEach((cat) => {
      const g = cat.group || 'Sheets';
      if (!grouped.has(g)) grouped.set(g, []);
      grouped.get(g).push(cat);
    });

    const preferred = ['Sheets', 'Core CS & AI', 'System Design', 'Other'];
    const orderedGroups = [];
    preferred.forEach((name) => {
      if (grouped.has(name) && grouped.get(name).length) {
        orderedGroups.push({ name, items: grouped.get(name) });
        grouped.delete(name);
      }
    });
    grouped.forEach((items, name) => {
      if (items.length) orderedGroups.push({ name, items });
    });

    const activeCatObj = categories.find((c) => c.slug === activeCatSlug);
    let selectedGroup = activeCatObj ? activeCatObj.group || orderedGroups[0].name : orderedGroups[0].name;

    const drawBody = () => {
      const visibleCats =
        selectedGroup === 'All'
          ? categories
          : (orderedGroups.find((g) => g.name === selectedGroup)?.items || categories);

      const groupTabsHtml = [
        ...orderedGroups.map(
          (g) =>
            `<button type="button" class="prep-group-tab ${selectedGroup === g.name ? 'active' : ''}" data-sw-group="${escapeHtml(g.name)}">${escapeHtml(g.name)}</button>`
        ),
        `<button type="button" class="prep-group-tab ${selectedGroup === 'All' ? 'active' : ''}" data-sw-group="All">All (${categories.length})</button>`
      ].join('');

      const pillsHtml = visibleCats
        .map((c) => {
          const href = c.slug === 'company-dsa' ? '/prep' : `/prep?category=${encodeURIComponent(c.slug)}`;
          const badge = c.slug === 'company-aptitude' ? '<span class="prep-cat-pill-badge">New</span>' : '';
          return `<a href="${href}" class="prep-cat-pill ${activeCatSlug === c.slug ? 'active' : ''}"><span>${escapeHtml(c.name)}</span>${badge}</a>`;
        })
        .join('');

      const bodyEl = prepDetailCatBar.querySelector('.prep-detail-switcher-body');
      if (!bodyEl) return;
      bodyEl.innerHTML = `
        <div class="prep-cat-group-row">
          <div class="prep-cat-groups">${groupTabsHtml}</div>
          <a href="/" class="prep-cat-live-link">Live Tech Jobs &rarr;</a>
        </div>
        <div class="prep-cat-pills">${pillsHtml}</div>
      `;

      bodyEl.querySelectorAll('[data-sw-group]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedGroup = btn.getAttribute('data-sw-group');
          drawBody();
        });
      });
    };

    const currentLabel = activeCatObj ? activeCatObj.name : 'Prep Hub';
    prepDetailCatBar.innerHTML = `
      <button type="button" class="prep-detail-switcher-head" aria-expanded="false">
        <span class="pattern-trig-left">
          ${CHEVRON_SVG}
          <span>Switch Subject &middot; ${escapeHtml(currentLabel)}</span>
        </span>
        <span style="font-size:0.76rem; font-weight:600; color:var(--muted);">All Prep Topics</span>
      </button>
      <div class="prep-detail-switcher-body"></div>
    `;

    drawBody();

    const headBtn = prepDetailCatBar.querySelector('.prep-detail-switcher-head');
    headBtn?.addEventListener('click', () => {
      const open = prepDetailCatBar.classList.toggle('is-open');
      headBtn.setAttribute('aria-expanded', String(open));
    });
  };

  const buildPageRange = (current, total) => {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const pages = [1];
    if (current > 3) pages.push('...');
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (current < total - 2) pages.push('...');
    pages.push(total);
    return pages;
  };

  const renderSingleRow = (p, solvedSet) => {
    const checked = solvedSet.has(p.pid);
    const hasLink = Boolean(p.link);
    const isLeetCode = /leetcode\.com/i.test(p.link || '');
    const solveControls = hasLink
      ? `
        <a href="${escapeHtml(p.link)}" target="_blank" rel="noopener noreferrer" class="btn-solve-pill">Solve</a>
        <a href="${escapeHtml(p.link)}" target="_blank" rel="noopener noreferrer" class="platform-icon-link" title="${isLeetCode ? 'Open on LeetCode' : 'Open Problem'}">
          ${isLeetCode ? LEETCODE_SVG : EXTERNAL_SVG}
        </a>
      `
      : '<span style="color:var(--muted); font-size:0.84rem;">Conceptual</span>';

    return `
      <div class="question-row ${checked ? 'is-solved' : ''}">
        <div class="question-left">
          <input type="checkbox" class="circle-check" data-pid="${escapeHtml(p.pid)}" ${checked ? 'checked' : ''} aria-label="Mark ${escapeHtml(p.title)} solved" />
          <span class="question-title">${escapeHtml(p.title)}</span>
        </div>
        <div class="question-right">
          <span class="diff-text diff-text-${escapeHtml(p.difficulty)}">${escapeHtml(p.difficulty)}</span>
          ${solveControls}
        </div>
      </div>
    `;
  };

  const renderGroupedRows = (pageItems, solvedSet) => {
    const hasHierarchy = pageItems.some((p) => p.family || p.subtopic);
    if (!hasHierarchy) {
      return pageItems.map((p) => renderSingleRow(p, solvedSet)).join('');
    }

    const groups = [];
    const familyMap = new Map();

    pageItems.forEach((p) => {
      const famName = p.family || 'DSA Patterns';
      const subName = p.subtopic || p.topic || 'General';

      if (!familyMap.has(famName)) {
        const famObj = { family: famName, subMap: new Map(), subs: [] };
        familyMap.set(famName, famObj);
        groups.push(famObj);
      }
      const famObj = familyMap.get(famName);

      if (!famObj.subMap.has(subName)) {
        const subObj = { subtopic: subName, items: [] };
        famObj.subMap.set(subName, subObj);
        famObj.subs.push(subObj);
      }
      famObj.subMap.get(subName).items.push(p);
    });

    return groups
      .map(
        (g) => `
        <div class="pattern-family-block">
          <div class="pattern-family-heading">${escapeHtml(g.family)}</div>
          ${g.subs
            .map(
              (s) => `
              <div class="pattern-subtopic-block">
                <div class="pattern-subtopic-heading">${escapeHtml(s.subtopic)}</div>
                ${s.items.map((p) => renderSingleRow(p, solvedSet)).join('')}
              </div>
            `
            )
            .join('')}
        </div>
      `
      )
      .join('');
  };

  const renderAptitudeDetail = (item, backHref, backLabel, hiringBanner) => {
    const questions = Array.isArray(item.aptitudeQuestions) ? item.aptitudeQuestions : [];
    const sectionOrder = [];
    const sectionCounts = new Map();
    const topicCounts = new Map();

    questions.forEach((q) => {
      const sec = q.section || 'General Aptitude';
      const top = q.topic || 'General';
      if (!sectionCounts.has(sec)) {
        sectionOrder.push(sec);
        sectionCounts.set(sec, 0);
      }
      sectionCounts.set(sec, sectionCounts.get(sec) + 1);
      topicCounts.set(top, (topicCounts.get(top) || 0) + 1);
    });

    const sortedTopics = [...topicCounts.entries()].sort((a, b) => b[1] - a[1]);

    const rows = Array.isArray(item.testPattern?.rows) ? item.testPattern.rows : [];
    const notes = Array.isArray(item.testPattern?.notes) ? item.testPattern.notes : [];
    const patternHtml =
      rows.length || notes.length
        ? `
          <div class="apt-pattern-card is-open" id="detailPatternCard">
            <button type="button" class="apt-pattern-toggle" id="detailPatternToggle" aria-expanded="true">
              <span class="apt-pattern-toggle-left">
                ${CHEVRON_SVG}
                <span class="apt-pattern-title">${escapeHtml(item.companyName || item.title)} Test Pattern</span>
              </span>
              <span class="apt-pattern-sub">${escapeHtml(item.examSubtitle || `${rows.length} sections`)}</span>
            </button>
            <div class="apt-pattern-body">
              ${
                rows.length
                  ? `<div class="qa-table-wrap">
                      <table class="qa-table">
                        <thead><tr><th>Section</th><th>Questions</th><th>Time</th><th>Notes</th></tr></thead>
                        <tbody>
                          ${rows
                            .map(
                              (r) => `<tr>
                                <td><strong>${escapeHtml(r.section)}</strong></td>
                                <td>${escapeHtml(r.questions || '—')}</td>
                                <td>${escapeHtml(r.time || '—')}</td>
                                <td>${escapeHtml(r.notes || '')}</td>
                              </tr>`
                            )
                            .join('')}
                        </tbody>
                      </table>
                    </div>`
                  : ''
              }
              ${notes.length ? `<ul class="apt-pattern-notes">${notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul>` : ''}
            </div>
          </div>
        `
        : '';

    main.innerHTML = `
      <a href="${backHref}" class="back-to-all">&larr; ${escapeHtml(backLabel)}</a>
      <h1 class="prep-page-title">${escapeHtml(item.title)}</h1>
      ${item.summary ? `<p class="prep-page-subtitle">${escapeHtml(item.summary)}</p>` : ''}

      ${hiringBanner}

      <div class="stats-banner-card">
        <div class="diff-counts">
          <span>Questions <strong>${questions.length}</strong></span>
          <span>Sections <strong>${sectionOrder.length}</strong></span>
          <span>Topics <strong>${sortedTopics.length}</strong></span>
        </div>
        <div class="progress-inline-box">
          <div class="progress-top">
            <strong id="detailAptProgressText">0 / ${questions.length} Solved</strong>
            <span class="streak-badge" id="detailAptStreakBadge">${getStreakCount()} Day Streak</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="detailAptProgressFill"></div>
          </div>
        </div>
      </div>

      ${patternHtml}

      <div class="filter-panel-card">
        <div class="filter-row-top">
          <input type="text" id="detailAptSearch" class="prep-search-input" placeholder="Search questions, topic, formula..." autocomplete="off" />
          <div class="topics-dropdown-wrap">
            <button type="button" id="detailAptTopicsBtn" class="btn-pill-outline">
              <span id="detailAptTopicsLabel">Topics</span>
              <span>&#9662;</span>
            </button>
            <div id="detailAptTopicsMenu" class="topics-menu">
              <button type="button" class="topic-menu-item active" data-topic="All">
                <span>All Topics</span>
                <span>${questions.length}</span>
              </button>
              ${sortedTopics
                .map(
                  ([topic, count]) => `
                  <button type="button" class="topic-menu-item" data-topic="${escapeHtml(topic)}">
                    <span>${escapeHtml(topic)}</span>
                    <span>${count}</span>
                  </button>
                `
                )
                .join('')}
            </div>
          </div>
          <button type="button" id="detailAptUnsolvedBtn" class="btn-pill-outline">Unsolved</button>
        </div>
        <div class="filter-row-bottom">
          <span class="filter-label">Section</span>
          <div class="pill-group" id="detailAptSectionFilters">
            <button type="button" class="diff-tab-btn active" data-sec="All">All (${questions.length})</button>
            ${sectionOrder
              .map(
                (sec) =>
                  `<button type="button" class="diff-tab-btn" data-sec="${escapeHtml(sec)}">${escapeHtml(sec)} (${sectionCounts.get(sec)})</button>`
              )
              .join('')}
          </div>
        </div>
      </div>

      <div class="page-meta-row">
        <div class="page-meta-left">
          <span id="detailAptPageInfo">Page 1 of 1</span>
          <span>&middot;</span>
          <span id="detailAptFilteredCount">${questions.length} questions</span>
        </div>
        <div class="pattern-toolbar-actions">
          <button type="button" id="detailAptToggleAllSol" class="pattern-ctrl-btn">Show all solutions</button>
        </div>
      </div>

      <div class="apt-q-list" id="detailAptList"></div>
      <div class="pagination-bar" id="detailAptPagination"></div>
    `;

    const patternCard = document.getElementById('detailPatternCard');
    const patternToggle = document.getElementById('detailPatternToggle');
    patternToggle?.addEventListener('click', () => {
      const open = patternCard.classList.toggle('is-open');
      patternToggle.setAttribute('aria-expanded', String(open));
    });

    const listEl = document.getElementById('detailAptList');
    const paginationEl = document.getElementById('detailAptPagination');
    const pageInfoEl = document.getElementById('detailAptPageInfo');
    const countEl = document.getElementById('detailAptFilteredCount');
    const searchEl = document.getElementById('detailAptSearch');
    const topicsBtn = document.getElementById('detailAptTopicsBtn');
    const topicsLabel = document.getElementById('detailAptTopicsLabel');
    const topicsMenu = document.getElementById('detailAptTopicsMenu');
    const unsolvedBtn = document.getElementById('detailAptUnsolvedBtn');
    const toggleAllSolBtn = document.getElementById('detailAptToggleAllSol');
    const progTextEl = document.getElementById('detailAptProgressText');
    const progFillEl = document.getElementById('detailAptProgressFill');
    const streakEl = document.getElementById('detailAptStreakBadge');

    const state = {
      section: 'All',
      topic: 'All',
      onlyUnsolved: false,
      currentPage: 1,
      showAllSolutions: false,
      chosen: new Map(),
      openSolutions: new Set()
    };
    const qMap = new Map(questions.map((q) => [q.qid, q]));

    const updateProgress = () => {
      const solvedSet = getSolvedSet();
      const done = questions.filter((q) => solvedSet.has(q.qid)).length;
      const pct = questions.length ? Math.round((done / questions.length) * 100) : 0;
      progTextEl.textContent = `${done} / ${questions.length} Solved (${pct}%)`;
      progFillEl.style.width = `${pct}%`;
      const streak = getStreakCount();
      streakEl.textContent = streak > 0 ? `${streak} Day Streak` : 'Start Streak';
    };

    const renderCard = (q, solvedSet) => {
      const isSolved = solvedSet.has(q.qid);
      const chosenKey = state.chosen.get(q.qid) || '';
      const isSolOpen = state.showAllSolutions || state.openSolutions.has(q.qid);
      const options = Array.isArray(q.options) ? q.options : [];
      const singleCol = options.some((o) => String(o.text || '').length > 52);
      const codeHtml = q.code ? renderCodeEditorHtml(q.code, q.codeLang || 'pseudocode') : '';

      const optionsHtml = options.length
        ? `<div class="apt-options-list${singleCol ? ' is-single-col' : ''}">
            ${options
              .map((opt) => {
                let cls = 'apt-opt-btn';
                if (chosenKey) {
                  if (q.answerKey && opt.key === q.answerKey) cls += ' is-correct';
                  else if (opt.key === chosenKey && q.answerKey && opt.key !== q.answerKey) cls += ' is-wrong';
                }
                return `
                  <button type="button" class="${cls}" data-apt-opt="${escapeHtml(opt.key)}" data-qid="${escapeHtml(q.qid)}">
                    <span class="apt-opt-key">${escapeHtml(opt.key)}</span>
                    <span class="apt-opt-text">${escapeHtml(opt.text)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>`
        : '<div class="apt-typed-note">Typed / numeric answer question — work it out, then click Show Solution to verify.</div>';

      let feedbackHtml = '';
      if (chosenKey && q.answerKey) {
        feedbackHtml =
          chosenKey === q.answerKey
            ? '<span class="apt-feedback-pill is-correct">Correct!</span>'
            : `<span class="apt-feedback-pill is-wrong">Incorrect &middot; Answer: ${escapeHtml(q.answerKey)}</span>`;
      }

      const stepsHtml =
        Array.isArray(q.steps) && q.steps.length
          ? `<ol class="apt-sol-steps">${q.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>`
          : '';
      const conceptHtml = q.concept
        ? `<div class="apt-sol-concept"><strong>Concept / Shortcut:</strong> ${escapeHtml(q.concept)}</div>`
        : '';

      return `
        <article class="apt-q-card${isSolved ? ' is-solved' : ''}${isSolOpen ? ' sol-open' : ''}" data-qid="${escapeHtml(q.qid)}">
          <div class="apt-q-head">
            <div class="apt-q-head-left">
              <span class="apt-q-num">Q${q.number}</span>
              <span class="apt-q-sec">${escapeHtml(q.section)}</span>
              <span class="apt-q-topic">${escapeHtml(q.topic)}</span>
            </div>
            <div class="apt-q-head-right">
              <label class="apt-q-solved-label">
                <input type="checkbox" class="circle-check apt-solved-check" data-qid="${escapeHtml(q.qid)}" ${isSolved ? 'checked' : ''} aria-label="Mark Q${q.number} solved" />
                <span>${isSolved ? 'Solved' : 'Mark solved'}</span>
              </label>
            </div>
          </div>
          ${q.question ? `<div class="apt-q-prompt">${escapeHtml(q.question)}</div>` : ''}
          ${codeHtml}
          ${optionsHtml}
          <div class="apt-q-actions">
            <button type="button" class="apt-sol-toggle${isSolOpen ? ' is-open' : ''}" data-sol-toggle="${escapeHtml(q.qid)}">
              ${isSolOpen ? 'Hide Solution' : 'Show Solution'}
            </button>
            ${feedbackHtml}
          </div>
          <div class="apt-solution-box">
            <div class="apt-sol-answer">Answer: ${escapeHtml(q.answerRaw || q.answerText || '')}</div>
            ${stepsHtml ? `<div class="apt-sol-heading">Step-by-Step Solution</div>${stepsHtml}` : ''}
            ${conceptHtml}
          </div>
        </article>
      `;
    };

    const getFiltered = () => {
      const solvedSet = getSolvedSet();
      const qTxt = (searchEl.value || '').trim().toLowerCase();
      return questions.filter((q) => {
        if (state.onlyUnsolved && solvedSet.has(q.qid)) return false;
        if (state.section !== 'All' && q.section !== state.section) return false;
        if (state.topic !== 'All' && q.topic !== state.topic) return false;
        if (qTxt) {
          const hay = `${q.question} ${q.section} ${q.topic} ${q.concept} ${q.code}`.toLowerCase();
          if (!hay.includes(qTxt)) return false;
        }
        return true;
      });
    };

    const renderPagination = (totalPages) => {
      if (totalPages <= 1) {
        paginationEl.innerHTML = '';
        return;
      }
      const range = buildPageRange(state.currentPage, totalPages);
      const btns = [];
      btns.push(
        `<button type="button" class="page-btn" data-page="${state.currentPage - 1}" ${state.currentPage === 1 ? 'disabled' : ''}>&lsaquo; Previous</button>`
      );
      range.forEach((p) => {
        if (p === '...') btns.push('<span class="page-ellipsis">...</span>');
        else btns.push(`<button type="button" class="page-btn ${p === state.currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`);
      });
      btns.push(
        `<button type="button" class="page-btn" data-page="${state.currentPage + 1}" ${state.currentPage === totalPages ? 'disabled' : ''}>Next &rsaquo;</button>`
      );
      paginationEl.innerHTML = btns.join('');
    };

    const renderList = () => {
      const solvedSet = getSolvedSet();
      const filtered = getFiltered();
      const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      if (state.currentPage > totalPages) state.currentPage = totalPages;

      const startIdx = (state.currentPage - 1) * PAGE_SIZE;
      const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

      pageInfoEl.textContent = `Page ${state.currentPage} of ${totalPages}`;
      countEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'question' : 'questions'}`;

      if (!pageItems.length) {
        listEl.innerHTML =
          '<div class="questions-card" style="text-align:center; color:var(--muted); padding:32px;">No matching aptitude questions found.</div>';
        paginationEl.innerHTML = '';
        return;
      }

      listEl.innerHTML = pageItems.map((q) => renderCard(q, solvedSet)).join('');
      bindCodeCopyButtons(listEl);
      renderPagination(totalPages);
    };

    listEl.addEventListener('click', (e) => {
      const optBtn = e.target.closest('[data-apt-opt]');
      if (optBtn) {
        const qid = optBtn.getAttribute('data-qid');
        const key = optBtn.getAttribute('data-apt-opt');
        const qObj = qMap.get(qid);
        if (!qObj) return;
        state.chosen.set(qid, key);
        if (qObj.answerKey && key === qObj.answerKey) {
          const solvedSet = getSolvedSet();
          if (!solvedSet.has(qid)) {
            solvedSet.add(qid);
            saveSolvedSet(solvedSet);
            bumpStreak();
            updateProgress();
          }
        }
        renderList();
        return;
      }

      const solBtn = e.target.closest('[data-sol-toggle]');
      if (solBtn) {
        const qid = solBtn.getAttribute('data-sol-toggle');
        const card = solBtn.closest('.apt-q-card');
        const nextOpen = !card.classList.contains('sol-open');
        if (nextOpen) state.openSolutions.add(qid);
        else {
          state.openSolutions.delete(qid);
          state.showAllSolutions = false;
          toggleAllSolBtn.textContent = 'Show all solutions';
          toggleAllSolBtn.classList.remove('is-active');
        }
        card.classList.toggle('sol-open', nextOpen);
        solBtn.classList.toggle('is-open', nextOpen);
        solBtn.textContent = nextOpen ? 'Hide Solution' : 'Show Solution';
      }
    });

    listEl.addEventListener('change', (e) => {
      if (!e.target.classList.contains('apt-solved-check')) return;
      const qid = e.target.getAttribute('data-qid');
      const solvedSet = getSolvedSet();
      if (e.target.checked) {
        solvedSet.add(qid);
        bumpStreak();
      } else {
        solvedSet.delete(qid);
      }
      saveSolvedSet(solvedSet);
      updateProgress();
      renderList();
    });

    toggleAllSolBtn.addEventListener('click', () => {
      state.showAllSolutions = !state.showAllSolutions;
      if (!state.showAllSolutions) state.openSolutions.clear();
      toggleAllSolBtn.textContent = state.showAllSolutions ? 'Hide all solutions' : 'Show all solutions';
      toggleAllSolBtn.classList.toggle('is-active', state.showAllSolutions);
      renderList();
    });

    paginationEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-page]');
      if (!btn || btn.disabled) return;
      state.currentPage = Number(btn.getAttribute('data-page')) || 1;
      renderList();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    document.querySelectorAll('#detailAptSectionFilters .diff-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#detailAptSectionFilters .diff-tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.section = btn.getAttribute('data-sec');
        state.currentPage = 1;
        renderList();
      });
    });

    topicsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      topicsMenu.classList.toggle('open');
    });

    topicsMenu.addEventListener('click', (e) => {
      const itemBtn = e.target.closest('[data-topic]');
      if (!itemBtn) return;
      topicsMenu.querySelectorAll('.topic-menu-item').forEach((b) => b.classList.remove('active'));
      itemBtn.classList.add('active');
      state.topic = itemBtn.getAttribute('data-topic');
      topicsLabel.textContent = state.topic === 'All' ? 'Topics' : state.topic;
      topicsBtn.classList.toggle('has-selection', state.topic !== 'All');
      topicsMenu.classList.remove('open');
      state.currentPage = 1;
      renderList();
    });

    document.addEventListener('click', () => topicsMenu.classList.remove('open'));

    unsolvedBtn.addEventListener('click', () => {
      state.onlyUnsolved = !state.onlyUnsolved;
      unsolvedBtn.classList.toggle('has-selection', state.onlyUnsolved);
      state.currentPage = 1;
      renderList();
    });

    searchEl.addEventListener('input', () => {
      state.currentPage = 1;
      renderList();
    });

    updateProgress();
    renderList();
  };

  const renderDetail = (categories, item) => {
    const safeCats = Array.isArray(categories) ? categories : [];

    if (!item) {
      renderDetailSwitcher(safeCats, '');
      main.innerHTML =
        '<div class="guide-card"><p>Prep resource not found. <a href="/prep">Return to Prep Hub</a></p></div>';
      document.documentElement.classList.remove('js-boot');
      return;
    }

    renderDetailSwitcher(safeCats, item.category);
    document.title = `${item.title}`;

    const catObj = safeCats.find((c) => c.slug === item.category);
    const backLabel =
      item.category === 'company-dsa'
        ? 'All companies'
        : `All ${catObj ? catObj.name : 'Prep Sheets'}`;
    const backHref =
      item.category === 'company-dsa' ? '/prep' : `/prep?category=${encodeURIComponent(item.category)}`;

    const hiringBanner =
      Array.isArray(item.matchingJobs) && item.matchingJobs.length
        ? `
          <div class="hiring-cross-banner">
            <div>
              <strong>${escapeHtml(item.companyName)} is actively hiring on TechUpdates!</strong>
              <div style="font-size:0.84rem; color:var(--muted);">Apply directly to open roles while you practice.</div>
            </div>
            <div class="hiring-cross-links">
              ${item.matchingJobs
                .map(
                  (j) =>
                    `<a href="${escapeHtml(j.url)}" class="btn-orange" style="padding:8px 14px; font-size:0.84rem;">${escapeHtml(j.title)} &rarr;</a>`
                )
                .join('')}
            </div>
          </div>
        `
        : '';

    if (
      item.itemType === 'aptitude' ||
      (Array.isArray(item.aptitudeQuestions) && item.aptitudeQuestions.length > 0)
    ) {
      renderAptitudeDetail(item, backHref, backLabel, hiringBanner);
      document.documentElement.classList.remove('js-boot');
      return;
    }

    const problems = Array.isArray(item.problems) ? item.problems : [];
    const hasProblems = problems.length > 0;
    const guideHtml = renderMarkdown(item.content);

    const easyTotal = problems.filter((p) => p.difficulty === 'Easy').length;
    const medTotal = problems.filter((p) => p.difficulty === 'Medium').length;
    const hardTotal = problems.filter((p) => p.difficulty === 'Hard').length;

    const topicCounts = {};
    problems.forEach((p) => {
      const list = Array.isArray(p.topics) && p.topics.length ? p.topics : [p.topic || 'General'];
      list.forEach((t) => {
        const clean = String(t || '').trim();
        if (!clean) return;
        topicCounts[clean] = (topicCounts[clean] || 0) + 1;
      });
    });

    const hasNumberedPatterns = Object.keys(topicCounts).some((t) => getLeadingPatternNum(t) !== null);
    const filteredTopicEntries = hasNumberedPatterns
      ? Object.entries(topicCounts).filter(([t]) => getLeadingPatternNum(t) !== null)
      : Object.entries(topicCounts);

    const sortedTopics = filteredTopicEntries.sort((a, b) => {
      const numA = getLeadingPatternNum(a[0]);
      const numB = getLeadingPatternNum(b[0]);
      if (numA !== null && numB !== null) return numA - numB;
      if (numA !== null) return -1;
      if (numB !== null) return 1;
      return b[1] - a[1];
    });

    const displayHeading = item.companyName || item.title;
    const displaySub =
      hasProblems && item.companyName
        ? `${problems.length} coding questions asked in ${item.companyName} interviews.`
        : item.summary || (hasProblems ? `${problems.length} curated interview questions.` : '');

    const statsCardHtml = hasProblems
      ? `
        <div class="stats-banner-card">
          <div class="diff-counts">
            <span class="c-easy">Easy <strong>${easyTotal}</strong></span>
            <span class="c-medium">Medium <strong>${medTotal}</strong></span>
            <span class="c-hard">Hard <strong>${hardTotal}</strong></span>
          </div>
          <div class="progress-inline-box">
            <div class="progress-top">
              <strong id="sheetProgressText">0 / ${problems.length} Solved</strong>
              <span class="streak-badge" id="detailStreakBadge">${getStreakCount()} Day Streak</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" id="sheetProgressFill"></div>
            </div>
          </div>
        </div>
      `
      : '';

    const filterAndListHtml = hasProblems
      ? `
        <div class="filter-panel-card">
          <div class="filter-row-top">
            <input
              type="text"
              id="probSearchInput"
              class="prep-search-input"
              placeholder="Search questions, e.g. Two Sum"
            />

            <div class="topics-dropdown-wrap">
              <button type="button" id="topicsDropdownBtn" class="btn-pill-outline">
                <span id="topicsBtnLabel">Topics</span>
                <span>&#9662;</span>
              </button>
              <div id="topicsMenu" class="topics-menu">
                <button type="button" class="topic-menu-item active" data-topic="All">
                  <span>All Topics</span>
                  <span>${problems.length}</span>
                </button>
                ${sortedTopics
                  .map(
                    ([topic, count]) => `
                    <button type="button" class="topic-menu-item" data-topic="${escapeHtml(topic)}">
                      <span>${escapeHtml(topic)}</span>
                      <span>${count}</span>
                    </button>
                  `
                  )
                  .join('')}
              </div>
            </div>

            <button type="button" id="randomProbBtn" class="btn-pill-outline" title="Open a random question">
              Random
            </button>
          </div>

          <div class="filter-row-bottom">
            <span class="filter-label">Difficulty</span>
            <div class="pill-group" id="diffFilters">
              <button type="button" class="diff-tab-btn active" data-filter="All">All</button>
              <button type="button" class="diff-tab-btn" data-filter="Easy">Easy</button>
              <button type="button" class="diff-tab-btn" data-filter="Medium">Medium</button>
              <button type="button" class="diff-tab-btn" data-filter="Hard">Hard</button>
              <button type="button" class="diff-tab-btn" data-filter="Unsolved">Unsolved</button>
            </div>
          </div>
        </div>

        <div class="page-meta-row">
          <span id="pageInfoText">Page 1 of 1</span>
          <span id="filteredCountText">${problems.length} questions</span>
        </div>

        <div class="questions-card" id="questionsListWrap"></div>
        <div class="pagination-bar" id="paginationBar"></div>
      `
      : '';

    const guideSectionHtml = guideHtml ? `<section class="guide-card">${guideHtml}</section>` : '';

    main.innerHTML = `
      <a href="${backHref}" class="back-to-all">&larr; ${escapeHtml(backLabel)}</a>
      <h1 class="prep-page-title">${escapeHtml(displayHeading)}</h1>
      ${displaySub ? `<p class="prep-page-subtitle">${escapeHtml(displaySub)}</p>` : ''}

      ${hiringBanner}
      ${statsCardHtml}
      ${filterAndListHtml}
      ${guideSectionHtml}
    `;

    bindCodeCopyButtons(main);

    if (hasProblems) {
      const listWrap = document.getElementById('questionsListWrap');
      const paginationBar = document.getElementById('paginationBar');
      const pageInfoText = document.getElementById('pageInfoText');
      const filteredCountText = document.getElementById('filteredCountText');
      const probSearchInput = document.getElementById('probSearchInput');
      const topicsDropdownBtn = document.getElementById('topicsDropdownBtn');
      const topicsBtnLabel = document.getElementById('topicsBtnLabel');
      const topicsMenu = document.getElementById('topicsMenu');
      const randomProbBtn = document.getElementById('randomProbBtn');
      const sheetProgressText = document.getElementById('sheetProgressText');
      const sheetProgressFill = document.getElementById('sheetProgressFill');
      const detailStreakBadge = document.getElementById('detailStreakBadge');

      let activeDiff = 'All';
      let activeTopic = 'All';
      let currentPage = 1;

      const updateProgressUI = () => {
        const solvedSet = getSolvedSet();
        const done = problems.filter((p) => solvedSet.has(p.pid)).length;
        const pct = Math.round((done / problems.length) * 100);
        sheetProgressText.textContent = `${done} / ${problems.length} Solved (${pct}%)`;
        sheetProgressFill.style.width = `${pct}%`;
        const streak = getStreakCount();
        detailStreakBadge.textContent = streak > 0 ? `${streak} Day Streak` : 'Start Streak';
      };

      const getFilteredProblems = () => {
        const solvedSet = getSolvedSet();
        const q = (probSearchInput.value || '').trim().toLowerCase();

        return problems.filter((p) => {
          const isSolved = solvedSet.has(p.pid);
          if (activeDiff === 'Unsolved' && isSolved) return false;
          if (['Easy', 'Medium', 'Hard'].includes(activeDiff) && p.difficulty !== activeDiff) {
            return false;
          }
          if (activeTopic !== 'All') {
            const pTopics = Array.isArray(p.topics) && p.topics.length ? p.topics : [p.topic || 'General'];
            if (!pTopics.includes(activeTopic)) return false;
          }
          if (q) {
            const pTopics = Array.isArray(p.topics) ? p.topics.join(' ') : p.topic || '';
            const hay = `${p.title} ${pTopics} ${p.family || ''} ${p.subtopic || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
      };

      const renderPagination = (totalPages) => {
        if (totalPages <= 1) {
          paginationBar.innerHTML = '';
          return;
        }

        const range = buildPageRange(currentPage, totalPages);
        const btns = [];

        btns.push(
          `<button type="button" class="page-btn" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>&lsaquo; Previous</button>`
        );

        range.forEach((p) => {
          if (p === '...') {
            btns.push('<span class="page-ellipsis">...</span>');
          } else {
            btns.push(
              `<button type="button" class="page-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`
            );
          }
        });

        btns.push(
          `<button type="button" class="page-btn" data-page="${currentPage + 1}" ${currentPage === totalPages ? 'disabled' : ''}>Next &rsaquo;</button>`
        );

        paginationBar.innerHTML = btns.join('');
      };

      const renderRows = () => {
        const solvedSet = getSolvedSet();
        const filtered = getFilteredProblems();
        const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
        if (currentPage > totalPages) currentPage = totalPages;

        const startIdx = (currentPage - 1) * PAGE_SIZE;
        const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

        pageInfoText.textContent = `Page ${currentPage} of ${totalPages}`;
        filteredCountText.textContent = `${filtered.length} ${filtered.length === 1 ? 'question' : 'questions'}`;

        if (!pageItems.length) {
          listWrap.innerHTML =
            '<div style="text-align:center; color:var(--muted); padding:32px;">No matching questions found.</div>';
          paginationBar.innerHTML = '';
          return;
        }

        listWrap.innerHTML = renderGroupedRows(pageItems, solvedSet);
        renderPagination(totalPages);
      };

      listWrap.addEventListener('change', (e) => {
        if (!e.target.classList.contains('circle-check')) return;
        const pid = e.target.getAttribute('data-pid');
        const solvedSet = getSolvedSet();
        if (e.target.checked) {
          solvedSet.add(pid);
          bumpStreak();
        } else {
          solvedSet.delete(pid);
        }
        saveSolvedSet(solvedSet);
        updateProgressUI();
        renderRows();
      });

      paginationBar.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-page]');
        if (!btn || btn.disabled) return;
        currentPage = Number(btn.getAttribute('data-page')) || 1;
        renderRows();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      document.querySelectorAll('#diffFilters .diff-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#diffFilters .diff-tab-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          activeDiff = btn.getAttribute('data-filter');
          currentPage = 1;
          renderRows();
        });
      });

      topicsDropdownBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        topicsMenu.classList.toggle('open');
      });

      topicsMenu.addEventListener('click', (e) => {
        const itemBtn = e.target.closest('[data-topic]');
        if (!itemBtn) return;
        topicsMenu.querySelectorAll('.topic-menu-item').forEach((b) => b.classList.remove('active'));
        itemBtn.classList.add('active');
        activeTopic = itemBtn.getAttribute('data-topic');
        topicsBtnLabel.textContent = activeTopic === 'All' ? 'Topics' : activeTopic;
        topicsDropdownBtn.classList.toggle('has-selection', activeTopic !== 'All');
        topicsMenu.classList.remove('open');
        currentPage = 1;
        renderRows();
      });

      document.addEventListener('click', () => topicsMenu.classList.remove('open'));

      randomProbBtn.addEventListener('click', () => {
        const pool = getFilteredProblems().filter((p) => p.link);
        if (!pool.length) return alert('No practice links in current filter.');
        const pick = pool[Math.floor(Math.random() * pool.length)];
        window.open(pick.link, '_blank', 'noopener,noreferrer');
      });

      probSearchInput.addEventListener('input', () => {
        currentPage = 1;
        renderRows();
      });

      updateProgressUI();
      renderRows();
    }

    document.documentElement.classList.remove('js-boot');
  };

  const boot = window.__PREP_INITIAL_DATA__;
  if (boot && Array.isArray(boot.categories)) {
    renderDetail(boot.categories, boot.item);
  } else {
    const slugMatch = window.location.pathname.match(/\/prep\/([^/?#]+)/i);
    const slug = slugMatch ? decodeURIComponent(slugMatch[1]) : '';
    if (!slug) {
      renderDetail([], null);
      return;
    }
    Promise.all([fetch('/api/prep/categories'), fetch(`/api/prep/${encodeURIComponent(slug)}`)])
      .then(async ([catRes, itemRes]) => {
        const cats = catRes.ok ? await catRes.json() : [];
        const item = itemRes.ok ? await itemRes.json() : null;
        renderDetail(cats, item);
      })
      .catch(() => renderDetail([], null));
  }
})();
