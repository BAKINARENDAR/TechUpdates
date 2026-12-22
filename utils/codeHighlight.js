const escHtml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const CTRL_WORDS = new Set([
  'if', 'else', 'elif', 'for', 'while', 'do', 'switch', 'case', 'default',
  'break', 'continue', 'return', 'try', 'catch', 'finally', 'throw', 'throws',
  'except', 'raise', 'pass', 'yield', 'with', 'as', 'import', 'from', 'export',
  'await', 'async', 'goto', 'continue', 'when', 'then', 'end'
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

  const pushTok = (cls, text) => {
    out.push(`<span class="${cls}">${escHtml(text)}</span>`);
  };

  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];

    // C-style line comment //
    if (isCStyle && ch === '/' && next === '/') {
      let end = code.indexOf('\n', i);
      if (end === -1) end = n;
      pushTok('tok-comment', code.slice(i, end));
      i = end;
      continue;
    }

    // C-style / SQL block comment /* ... */
    if ((isCStyle || isSql) && ch === '/' && next === '*') {
      let end = code.indexOf('*/', i + 2);
      end = end === -1 ? n : end + 2;
      pushTok('tok-comment', code.slice(i, end));
      i = end;
      continue;
    }

    // SQL single-line comment --
    if (isSql && ch === '-' && next === '-') {
      let end = code.indexOf('\n', i);
      if (end === -1) end = n;
      pushTok('tok-comment', code.slice(i, end));
      i = end;
      continue;
    }

    // Python triple-quoted string
    if (isPy && ((ch === '"' && code.slice(i, i + 3) === '"""') || (ch === "'" && code.slice(i, i + 3) === "'''"))) {
      const q3 = code.slice(i, i + 3);
      let end = code.indexOf(q3, i + 3);
      end = end === -1 ? n : end + 3;
      pushTok('tok-string', code.slice(i, end));
      i = end;
      continue;
    }

    // Python comment #
    if (isPy && ch === '#') {
      let end = code.indexOf('\n', i);
      if (end === -1) end = n;
      pushTok('tok-comment', code.slice(i, end));
      i = end;
      continue;
    }

    // C/C++ preprocessor directive
    if ((lang === 'cpp' || lang === 'c') && ch === '#') {
      let end = code.indexOf('\n', i);
      if (end === -1) end = n;
      const line = code.slice(i, end);
      const m = line.match(/^(#\s*[a-zA-Z]+)(\s*)(.*)$/);
      if (m) {
        pushTok('tok-pre', m[1]);
        if (m[2]) out.push(escHtml(m[2]));
        if (m[3]) {
          if (/^<[^>]+>/.test(m[3]) || /^"[^"]+"/.test(m[3])) pushTok('tok-string', m[3]);
          else out.push(escHtml(m[3]));
        }
      } else {
        pushTok('tok-pre', line);
      }
      i = end;
      continue;
    }

    // Strings & chars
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

    // Numbers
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
        if ((code[j] === 'e' || code[j] === 'E') && /[0-9+-]/.test(code[j + 1] || '')) {
          j += 1;
          if (code[j] === '+' || code[j] === '-') j += 1;
          while (j < n && /[0-9]/.test(code[j])) j += 1;
        }
      }
      while (j < n && /[uUlLfF]/.test(code[j])) j += 1;
      pushTok('tok-num', code.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers / keywords / types / function names
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_]/.test(code[j])) j += 1;
      const word = code.slice(i, j);
      let k = j;
      while (k < n && (code[k] === ' ' || code[k] === '\t')) k += 1;
      const isCall = code[k] === '(';

      if (isSql && SQL_KW.has(word.toUpperCase())) {
        pushTok('tok-kw', word);
      } else if (isJson && (word === 'true' || word === 'false' || word === 'null')) {
        pushTok('tok-kw', word);
      } else if (!isSql && !isJson && CTRL_WORDS.has(word)) {
        pushTok('tok-ctrl', word);
      } else if (!isSql && !isJson && KW_WORDS.has(word)) {
        pushTok('tok-kw', word);
      } else if (TYPE_WORDS.has(word)) {
        pushTok('tok-type', word);
      } else if (isCall && !isSql && !isJson) {
        pushTok('tok-fn', word);
      } else {
        out.push(escHtml(word));
      }
      i = j;
      continue;
    }

    out.push(escHtml(ch));
    i += 1;
  }

  return out.join('');
};

const renderCodeBlockHtml = (rawCode, langHint = '') => {
  const cleanCode = String(rawCode || '').replace(/^\r?\n/, '').replace(/\s+$/, '');
  const detected = normalizeLang(langHint);
  const langLabel = detected && detected !== 'code' ? detected : detectCodeLang(cleanCode);
  return `<div class="tu-code-block"><div class="tu-code-head"><span class="tu-code-lang">${escHtml(langLabel)}</span><button type="button" class="tu-copy-btn" data-copy-code="1">Copy</button></div><pre><code class="language-${escHtml(langLabel)}">${highlightCode(cleanCode, langLabel)}</code></pre></div>`;
};

const isPipeTableLine = (line) => {
  const t = String(line || '').trim();
  return t.startsWith('|') && t.endsWith('|') && t.length > 2;
};

const renderArticleMarkdown = (rawMd, { allowExternalLinks = false } = {}) => {
  const blocks = [];
  const src = String(rawMd || '').replace(/```([a-zA-Z0-9+#-]*)\r?\n?([\s\S]*?)```/g, (_, lang, code) => {
    const idx = blocks.length;
    blocks.push(renderCodeBlockHtml(code, lang));
    return `\n__SSR_CODE_${idx}__\n`;
  });

  const formatInline = (text) => {
    let s = escHtml(text);
    // Preserve inline code first
    const inlineCodes = [];
    s = s.replace(/`([^`]+)`/g, (_, code) => {
      const idx = inlineCodes.length;
      inlineCodes.push(`<code>${code}</code>`);
      return `__IC_${idx}__`;
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
      const cleanHref = href.replace(/&amp;/g, '&').trim();
      const isInternal = /^\/(?!\/)/.test(cleanHref) || /^https?:\/\/(?:www\.)?techupdates\.me\//i.test(cleanHref);
      if (isInternal) {
        const localHref = cleanHref.replace(/^https?:\/\/(?:www\.)?techupdates\.me/i, '') || '/';
        return `<a href="${escHtml(localHref)}">${label}</a>`;
      }
      if (allowExternalLinks && /^https?:\/\//i.test(cleanHref)) {
        return `<a href="${escHtml(cleanHref)}" target="_blank" rel="nofollow noopener noreferrer">${label}</a>`;
      }
      return label;
    });
    return s.replace(/__IC_(\d+)__/g, (_, i) => inlineCodes[Number(i)] || '');
  };

  const slugifyHeading = (txt) =>
    String(txt || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);

  const lines = src.split(/\r?\n/);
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
      const c = r.slice();
      while (c.length < cols) c.push('');
      return c;
    });
    let html = '<div class="exp-table-wrap"><table class="exp-table"><thead><tr>';
    html += norm[0].map((c) => `<th>${formatInline(c)}</th>`).join('') + '</tr></thead>';
    if (norm.length > 1) {
      html += '<tbody>' + norm.slice(1).map((row) => '<tr>' + row.map((c) => `<td>${formatInline(c)}</td>`).join('') + '</tr>').join('') + '</tbody>';
    }
    html += '</table></div>';
    out.push(html);
    tableRows = [];
  };

  for (const raw of lines) {
    const line = raw.trim();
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

    if (/^__SSR_CODE_\d+__$/.test(line)) {
      closeLists();
      out.push(line);
    } else if (/^---+$/.test(line)) {
      closeLists();
      out.push('<hr class="exp-hr" />');
    } else if (/^#{1,2}\s+/.test(line)) {
      closeLists();
      const titleText = line.replace(/^#{1,2}\s+/, '');
      out.push(`<h2 id="${escHtml(slugifyHeading(titleText))}">${formatInline(titleText)}</h2>`);
    } else if (/^###\s+/.test(line)) {
      closeLists();
      out.push(`<h3>${formatInline(line.slice(4))}</h3>`);
    } else if (/^####\s+/.test(line)) {
      closeLists();
      out.push(`<h4>${formatInline(line.slice(5))}</h4>`);
    } else if (/^>\s+/.test(line)) {
      closeLists();
      out.push(`<blockquote>${formatInline(line.slice(2))}</blockquote>`);
    } else if (/^[-*•]\s+/.test(line)) {
      if (inOl) { out.push('</ol>'); inOl = false; }
      if (!inUl) { out.push('<ul>'); inUl = true; }
      out.push(`<li>${formatInline(line.replace(/^[-*•]\s+/, ''))}</li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (!inOl) { out.push('<ol>'); inOl = true; }
      out.push(`<li>${formatInline(line.replace(/^\d+\.\s+/, ''))}</li>`);
    } else {
      closeLists();
      out.push(`<p>${formatInline(line)}</p>`);
    }
  }
  closeLists();
  flushTable();

  return out.join('\n').replace(/__SSR_CODE_(\d+)__/g, (_, i) => blocks[Number(i)] || '');
};

module.exports = {
  escHtml,
  normalizeLang,
  detectCodeLang,
  highlightCode,
  renderCodeBlockHtml,
  renderArticleMarkdown
};
