(() => {
  const SOLVED_KEY = 'techupdates_prep_solved_v1';
  const STREAK_KEY = 'techupdates_prep_streak_v1';
  const PAGE_SIZE = 20;

  const ARROW_RIGHT_SVG = `<svg class="inline-arrow-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;
  const ARROW_LEFT_SVG = `<svg class="inline-arrow-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`;
  const CHEVRON_SVG = `<svg class="pattern-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>`;
  const CHEVRON_LEFT_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>`;
  const CHEVRON_RIGHT_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>`;
  const CHEVRON_DOWN_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`;
  const LEETCODE_SVG = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.94-.207a1.384 1.384 0 0 0-.207-1.943l-3.5-2.831c-.8-.647-1.766-1.045-2.774-1.202l2.015-2.158A1.384 1.384 0 0 0 13.483 0z" fill="#FFA116"/><path d="M10.172 13.09a1.26 1.26 0 0 0 0 2.52h8.625a1.26 1.26 0 0 0 0-2.52h-8.625z" fill="#1F2937"/></svg>`;
  const EXTERNAL_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`;

  const DSA_PATTERN_FAMILIES = [
    { roman: 'I', name: 'Two Pointer Patterns', min: 1, max: 7 },
    { roman: 'II', name: 'Array/Matrix Manipulation Patterns', min: 8, max: 17 },
    { roman: 'III', name: 'Linked List Manipulation Patterns', min: 18, max: 22 },
    { roman: 'IV', name: 'Tree Traversal Patterns (DFS & BFS)', min: 23, max: 28 },
    { roman: 'V', name: 'Sliding Window Patterns', min: 29, max: 32 },
    { roman: 'VI', name: 'Stack Patterns', min: 33, max: 38 },
    { roman: 'VII', name: 'Heap (Priority Queue) Patterns', min: 39, max: 42 },
    { roman: 'VIII', name: 'Binary Search Patterns', min: 43, max: 47 },
    { roman: 'IX', name: 'Graph Traversal Patterns (DFS & BFS)', min: 48, max: 58 },
    { roman: 'X', name: 'Greedy Patterns', min: 59, max: 65 },
    { roman: 'XI', name: 'Backtracking Patterns', min: 66, max: 72 },
    { roman: 'XII', name: 'Dynamic Programming (DP) Patterns', min: 73, max: 84 },
    { roman: 'XIII', name: 'String Manipulation Patterns', min: 85, max: 90 },
    { roman: 'XIV', name: 'Bit Manipulation Patterns', min: 91, max: 94 },
    { roman: 'XV', name: 'Design Patterns', min: 95, max: 96 },
    { roman: 'XVI', name: 'Segment Tree & Fenwick Tree Patterns', min: 97, max: 98 }
  ];

  const FAMILY_ORDER_MAP = new Map(DSA_PATTERN_FAMILIES.map((f, idx) => [f.name.toLowerCase(), idx]));
  const FAMILY_ROMAN_MAP = new Map(DSA_PATTERN_FAMILIES.map((f) => [f.name.toLowerCase(), f.roman]));

  const SUBTOPIC_KEYWORDS_TO_FAMILY = [
    [/converging|string reversal|in-place array modification|fast and slow|fast & slow|fixed separation|special characters|backspaces|expanding from center/i, 'Two Pointer Patterns'],
    [/plus one|merge sorted array|in-place rotation|spiral traversal|set matrix zeroes|product except self|hashing - frequency|hashing - seen|prefix sum|cyclic sort/i, 'Array/Matrix Manipulation Patterns'],
    [/merge two sorted|merging two sorted|in-place reversal|intersection detection|addition of numbers|reordering and partitioning|reordering\/partitioning/i, 'Linked List Manipulation Patterns'],
    [/recursive preorder|recursive inorder|recursive postorder|level order|lowest common ancestor|serialization and deserialization/i, 'Tree Traversal Patterns (DFS & BFS)'],
    [/fixed size|variable size|character frequency matching|monotonic queue/i, 'Sliding Window Patterns'],
    [/valid parentheses|min stack|simulation and backtracking|simulation \/ backtracking|expression evaluation|monotonic stack|largest rectangle/i, 'Stack Patterns'],
    [/top k elements|k-way merge|two heaps|scheduling\/minimum cost|scheduling \/ minimum cost/i, 'Heap (Priority Queue) Patterns'],
    [/sorted array search|first\/last occurrence|rotated array|binary search on answer|on answer|median\/kth|median and kth/i, 'Binary Search Patterns'],
    [/connected components|island counting|deep copy|cloning|cycle detection|topological sort|union-find|dsu|bellman-ford|dijkstra|bidirectional bfs|minimum spanning tree|bridges|articulation|strongly connected/i, 'Graph Traversal Patterns (DFS & BFS)'],
    [/sorting-based greedy|sorting based|interval merging|jump game|buy\/sell stock|task scheduling|gas station|line sweep/i, 'Greedy Patterns'],
    [/subsets|permutations|combination sum|parentheses generation|word search|palindrome partitioning|n-queens|constraint satisfaction/i, 'Backtracking Patterns'],
    [/fibonacci|kadane|unique paths|0\/1 knapsack|coin change|longest common subsequence|word break|longest increasing subsequence|stock problems|edit distance|interval dp|catalan/i, 'Dynamic Programming (DP) Patterns'],
    [/anagram check|palindrome check|repeated substring|kmp|rabin-karp|integer and roman|multiply strings|atoi/i, 'String Manipulation Patterns'],
    [/power of two|bitwise and|set bit|bitwise xor|single\/missing|bitwise dp|counting bits/i, 'Bit Manipulation Patterns'],
    [/general design|design \(general|tries/i, 'Design Patterns'],
    [/fenwick|segment tree/i, 'Segment Tree & Fenwick Tree Patterns']
  ];

  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const formatAccentHeadingHtml = (text) => {
    const clean = String(text || '').trim();
    if (!clean) return '';
    const dashMatch = clean.match(/^(.+?\s+[–—-]\s+)(.+)$/);
    if (dashMatch) return `${escapeHtml(dashMatch[1])}<span>${escapeHtml(dashMatch[2])}</span>`;
    const words = clean.split(/\s+/);
    if (words.length < 2) return escapeHtml(clean);
    const splitAt = Math.floor(words.length / 2);
    return `${escapeHtml(words.slice(0, splitAt).join(' '))} <span>${escapeHtml(words.slice(splitAt).join(' '))}</span>`;
  };

  const getLeadingPatternNum = (label) => {
    const m = String(label || '').trim().match(/^(\d+)\.\s+/);
    return m ? Number(m[1]) : null;
  };

  const resolveProblemSubtopic = (p) => {
    const explicit = String(p.subtopic || '').trim();
    if (explicit) return explicit;
    const topics = Array.isArray(p.topics) ? p.topics : [];
    const numbered = topics.find((t) => getLeadingPatternNum(t) !== null);
    return String(numbered || p.topic || 'General').trim() || 'General';
  };

  const resolveProblemFamily = (p, subName) => {
    const explicit = String(p.family || '').trim();
    if (explicit && explicit.toLowerCase() !== 'dsa patterns') return explicit;
    const num = getLeadingPatternNum(subName);
    if (num !== null) {
      const found = DSA_PATTERN_FAMILIES.find((f) => num >= f.min && num <= f.max);
      if (found) return found.name;
    }
    const clean = String(subName || '').trim();
    for (const [rx, famName] of SUBTOPIC_KEYWORDS_TO_FAMILY) {
      if (rx.test(clean)) return famName;
    }
    return 'Other Patterns';
  };

  const buildPatternTree = (list) => {
    const families = [];
    const famMap = new Map();
    list.forEach((p) => {
      const subName = resolveProblemSubtopic(p);
      const famName = resolveProblemFamily(p, subName);
      if (!famMap.has(famName)) {
        const famObj = { family: famName, subMap: new Map(), subs: [], total: 0 };
        famMap.set(famName, famObj);
        families.push(famObj);
      }
      const famObj = famMap.get(famName);
      famObj.total += 1;
      if (!famObj.subMap.has(subName)) {
        const subObj = { subtopic: subName, items: [] };
        famObj.subMap.set(subName, subObj);
        famObj.subs.push(subObj);
      }
      famObj.subMap.get(subName).items.push(p);
    });
    families.sort((a, b) => {
      const idxA = FAMILY_ORDER_MAP.has(a.family.toLowerCase()) ? FAMILY_ORDER_MAP.get(a.family.toLowerCase()) : 999;
      const idxB = FAMILY_ORDER_MAP.has(b.family.toLowerCase()) ? FAMILY_ORDER_MAP.get(b.family.toLowerCase()) : 999;
      return idxA !== idxB ? idxA - idxB : a.family.localeCompare(b.family);
    });
    families.forEach((fam) => {
      fam.subs.sort((a, b) => {
        const numA = getLeadingPatternNum(a.subtopic);
        const numB = getLeadingPatternNum(b.subtopic);
        if (numA !== null && numB !== null) return numA - numB;
        if (numA !== null) return -1;
        if (numB !== null) return 1;
        return a.subtopic.localeCompare(b.subtopic);
      });
    });
    return families;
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

  const renderPaginationHtml = (currentPage, totalPages) => {
    if (totalPages <= 1) return '';
    const btns = [
      `<button type="button" class="page-btn" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>${CHEVRON_LEFT_SVG}<span>Previous</span></button>`
    ];
    buildPageRange(currentPage, totalPages).forEach((p) => {
      btns.push(
        p === '...'
          ? '<span class="page-ellipsis">...</span>'
          : `<button type="button" class="page-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`
      );
    });
    btns.push(
      `<button type="button" class="page-btn" data-page="${currentPage + 1}" ${currentPage === totalPages ? 'disabled' : ''}><span>Next</span>${CHEVRON_RIGHT_SVG}</button>`
    );
    return btns.join('');
  };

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
  const SQL_TYPES = new Set(['INT', 'INTEGER', 'BIGINT', 'SMALLINT', 'TINYINT', 'DECIMAL', 'NUMERIC', 'FLOAT', 'DOUBLE', 'CHAR', 'VARCHAR', 'TEXT', 'DATE', 'DATETIME', 'TIMESTAMP', 'BOOLEAN', 'BOOL', 'ENUM', 'BLOB', 'JSON']);
  const SQL_FUNCS = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'ROUND', 'COALESCE', 'IFNULL', 'NULLIF', 'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'LAG', 'LEAD', 'NTILE', 'FIRST_VALUE', 'LAST_VALUE', 'CONCAT', 'SUBSTRING', 'LENGTH', 'UPPER', 'LOWER', 'NOW', 'CURDATE', 'CURRENT_TIMESTAMP']);
  const C_LIKE_KW = new Set(['if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return', 'class', 'struct', 'interface', 'enum', 'record', 'extends', 'implements', 'public', 'private', 'protected', 'static', 'final', 'const', 'let', 'var', 'void', 'new', 'this', 'super', 'try', 'catch', 'finally', 'throw', 'throws', 'import', 'package', 'export', 'from', 'async', 'await', 'function', 'virtual', 'override', 'friend', 'using', 'namespace', 'template', 'typename', 'sizeof', 'volatile', 'synchronized', 'abstract', 'true', 'false', 'null', 'nullptr', 'undefined', 'typeof', 'goto']);
  const C_LIKE_TYPES = new Set(['int', 'long', 'short', 'double', 'float', 'char', 'bool', 'boolean', 'byte', 'auto', 'size_t', 'uint32_t', 'pid_t', 'ssize_t', 'String', 'List', 'Map', 'Set', 'Queue', 'Deque', 'ArrayList', 'HashMap', 'HashSet', 'ConcurrentHashMap', 'Optional', 'Thread', 'ExecutorService', 'Future', 'AtomicInteger', 'AtomicReference', 'ReentrantLock', 'BlockingQueue', 'string', 'vector', 'map', 'set', 'pair']);
  const PY_KW = new Set(['def', 'class', 'if', 'elif', 'else', 'for', 'while', 'in', 'not', 'and', 'or', 'is', 'return', 'yield', 'import', 'from', 'as', 'try', 'except', 'finally', 'raise', 'with', 'pass', 'break', 'continue', 'lambda', 'async', 'await', 'True', 'False', 'None', 'global', 'nonlocal', 'assert', 'del']);
  const PY_TYPES = new Set(['int', 'float', 'str', 'bool', 'list', 'dict', 'set', 'tuple', 'range', 'len', 'print', 'enumerate', 'zip', 'map', 'filter', 'sum', 'min', 'max', 'sorted', 'open']);
  const PSEUDO_KW = new Set(['IF', 'ELSE', 'ELSEIF', 'THEN', 'END', 'WHILE', 'FOR', 'DO', 'EACH', 'FROM', 'TO', 'FUNCTION', 'RETURN', 'SET', 'READ', 'INPUT', 'PRINT', 'DISPLAY', 'WRITE', 'OTHERWISE', 'AND', 'OR', 'NOT', 'EQUALS', 'MOD', 'SWAP', 'TRUE', 'FALSE', 'NULL', 'BREAK', 'CONTINUE']);
  const PSEUDO_TYPES = new Set(['INTEGER', 'INT', 'STRING', 'CHAR', 'FLOAT', 'DOUBLE', 'BOOLEAN', 'ARRAY', 'VOID']);

  const detectCodeLanguage = (hint, code) => {
    const h = String(hint || '').trim().toLowerCase();
    const raw = String(code || '');
    if (h === 'output' || h === 'terminal') return 'output';
    if (h === 'pseudocode' || h === 'pseudo') return 'pseudocode';
    if (h === 'text' || h === 'txt' || h === 'plain') {
      return /^(?:ERROR\b|Traceback\b|Exception\b|\+[-+]+\+)/m.test(raw) ? 'output' : 'text';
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
    if (/\b(?:SELECT\s+[\s\S]+?\bFROM\b|CREATE\s+(?:TABLE|VIEW|INDEX|TRIGGER|PROCEDURE|FUNCTION|USER)\b|ALTER\s+TABLE\b|INSERT\s+INTO\b|UPDATE\s+\w+\s+SET\b|DELETE\s+FROM\b|TRUNCATE\s+TABLE\b|START\s+TRANSACTION\b|GRANT\s+\w+|REVOKE\s+\w+)\b/i.test(raw)) return 'sql';
    if (/#include\s*<|std::|\bcout\s*<<|\bcin\s*>>/.test(raw)) return 'cpp';
    if (/\bprintf\s*\(|\bint\s+main\s*\(/.test(raw)) return 'c';
    if (/\bpublic\s+class\b|\bSystem\.out\.print|\bimplements\s+\w+/.test(raw)) return 'java';
    if (/^\s*def\s+\w+\s*\(|^\s*import\s+\w+|^\s*from\s+\w+\s+import\b/m.test(raw)) return 'python';
    if (/\b(?:const|let|async)\s+\w+|=>|console\.log\(/.test(raw)) return 'javascript';
    if (/\b(?:End\s+(?:While|If|Function)|Integer\s+\w+|Set\s+\w+|Read\s+\w+|EQUALS|NOT\s+EQUALS)\b/i.test(raw)) return 'pseudocode';
    return h || 'code';
  };

  const formatLangLabel = (lang, explicitLabel = '') => {
    if (explicitLabel) return explicitLabel;
    const map = { sql: 'SQL · MySQL 8', cpp: 'C++', c: 'C', java: 'Java', python: 'Python', javascript: 'JavaScript', pseudocode: 'Pseudocode', bash: 'Shell', json: 'JSON', text: 'Text', code: 'Code' };
    return map[lang] || lang.toUpperCase();
  };

  const highlightCode = (code, lang) => {
    const src = String(code || '');
    if (!src) return '';
    const runPass = (rx, classify) => {
      let out = '';
      let last = 0;
      let m;
      while ((m = rx.exec(src)) !== null) {
        if (m.index > last) out += escapeHtml(src.slice(last, m.index));
        const tok = m[0];
        const cls = classify(tok, src[rx.lastIndex] || '');
        out += cls ? `<span class="${cls}">${escapeHtml(tok)}</span>` : escapeHtml(tok);
        last = rx.lastIndex;
      }
      if (last < src.length) out += escapeHtml(src.slice(last));
      return out;
    };

    if (lang === 'sql') {
      return runPass(/(--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`[^`]+`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g, (tok, nextChar) => {
        if (tok.startsWith('--') || tok.startsWith('/*')) return 'tok-cmt';
        if (tok.startsWith("'") || tok.startsWith('"') || tok.startsWith('`')) return 'tok-str';
        if (/^\d/.test(tok)) return 'tok-num';
        const upper = tok.toUpperCase();
        if (SQL_KW.has(upper)) return 'tok-kw';
        if (SQL_TYPES.has(upper)) return 'tok-type';
        if (SQL_FUNCS.has(upper) || nextChar === '(') return 'tok-fn';
        return '';
      });
    }
    if (lang === 'pseudocode') {
      return runPass(/(\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g, (tok, nextChar) => {
        if (tok.startsWith('//')) return 'tok-cmt';
        if (tok.startsWith("'") || tok.startsWith('"')) return 'tok-str';
        if (/^\d/.test(tok)) return 'tok-num';
        const upper = tok.toUpperCase();
        if (PSEUDO_KW.has(upper)) return 'tok-kw';
        if (PSEUDO_TYPES.has(upper)) return 'tok-type';
        if (nextChar === '(') return 'tok-fn';
        return '';
      });
    }
    if (lang === 'python') {
      return runPass(/(#[^\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g, (tok, nextChar) => {
        if (tok.startsWith('#')) return 'tok-cmt';
        if (tok.startsWith('"') || tok.startsWith("'")) return 'tok-str';
        if (/^\d/.test(tok)) return 'tok-num';
        if (PY_KW.has(tok)) return 'tok-kw';
        if (PY_TYPES.has(tok) || nextChar === '(') return 'tok-fn';
        return '';
      });
    }
    if (['c', 'cpp', 'java', 'javascript', 'json'].includes(lang)) {
      return runPass(/(\/\/[^\n]*|\/\*[\s\S]*?\*\/|^\s*#[a-zA-Z_]+[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?[fFlLuU]?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm, (tok, nextChar) => {
        if (tok.startsWith('//') || tok.startsWith('/*')) return 'tok-cmt';
        if (/^\s*#/.test(tok)) return 'tok-kw';
        if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) return 'tok-str';
        if (/^\d/.test(tok)) return 'tok-num';
        if (C_LIKE_KW.has(tok)) return 'tok-kw';
        if (C_LIKE_TYPES.has(tok)) return 'tok-type';
        if (nextChar === '(') return 'tok-fn';
        return '';
      });
    }
    return escapeHtml(src);
  };

  const renderCodeEditorHtml = (rawCode, langHint = '', explicitLabel = '') => {
    const cleanBody = String(rawCode || '').replace(/\r\n/g, '\n').replace(/\n+$/, '');
    const bodyLines = cleanBody.split('\n');
    const detectedLang = detectCodeLanguage(langHint, cleanBody);
    if (detectedLang === 'output') {
      const outHtml = bodyLines
        .map((l) => (/^ERROR\b|Exception\b|Traceback\b/i.test(l.trim()) ? `<span class="tu-out-err">${escapeHtml(l)}</span>` : escapeHtml(l)))
        .join('\n');
      return `<div class="tu-output-wrap"><div class="tu-output-head">${escapeHtml(explicitLabel || 'Output Terminal')}</div><pre><code>${outHtml}</code></pre></div>`;
    }
    const displayLabel = formatLangLabel(detectedLang, explicitLabel);
    const gutterHtml = bodyLines.map((_, idx) => `<span>${idx + 1}</span>`).join('');
    const highlighted = highlightCode(cleanBody, detectedLang);
    return `<div class="tu-code-wrap"><div class="tu-code-head"><div class="tu-code-head-left"><span class="tu-code-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="tu-code-lang">${escapeHtml(displayLabel)}</span></div><button type="button" class="tu-code-copy">Copy</button></div><div class="tu-code-body"><div class="tu-code-gutter" aria-hidden="true">${gutterHtml}</div><pre><code class="lang-${escapeHtml(detectedLang)}">${highlighted}</code></pre></div></div>`;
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

  const isPipeTableLine = (line) => {
    const t = String(line || '').trim();
    return t.startsWith('|') && t.endsWith('|') && t.length > 2;
  };

  const isStructuralLine = (line) => {
    if (!line) return true;
    if (/^__BLOCK_\d+__$/.test(line) || /^#{1,4}\s+/.test(line) || isPipeTableLine(line) || /^---+$/.test(line)) return true;
    if (/^(?:[-*•▪▸►➤]|&gt;)\s+/.test(line) || /^\d+\.\s+/.test(line)) return true;
    if (/^(?:Q\d+[\.\):]|Question\s*\d*[:\.\)])\s+/i.test(line)) return true;
    if (/^(?:Ans(?:wer)?|Example)\s*[:\.\-]?\s*/i.test(line) || /^\*\*Output(?:\s*\([^)]*\))?:\*\*$/i.test(line)) return true;
    if (line.endsWith('?') && line.length <= 150) return true;
    if (line.endsWith(':') && line.length <= 85 && !/[.!?]/.test(line.slice(0, -1))) return true;
    return false;
  };

  const formatInline = (text) =>
    text
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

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
        if (/^title\s*:/i.test(t)) title = t.replace(/^title\s*:/i, '').trim();
        else if (/^note\s*:/i.test(t)) note = t.replace(/^note\s*:/i, '').trim();
        else content.push(t);
      }
      return { title, note, content };
    };

    if (rawKind === 'flow' || rawKind === 'diagram') {
      const { title, note, content } = extractMeta(bodyLines);
      const rowsHtml = content.map((row) => {
        const cells = row.split(/\s*(<->|->|<-|→|↔)\s*/).filter(Boolean).map((tok) => {
          if (/^(?:<->|->|<-|→|↔)$/.test(tok)) {
            const icon = tok === '<-' ? ARROW_LEFT_SVG : ARROW_RIGHT_SVG;
            return `<span class="tu-flow-arrow" aria-hidden="true">${icon}</span>`;
          }
          let cls = 'tu-flow-node';
          let clean = tok.trim();
          if (clean.startsWith('!')) { cls += ' is-accent'; clean = clean.slice(1).trim(); }
          else if (clean.startsWith('*')) { cls += ' is-primary'; clean = clean.slice(1).trim(); }
          const [mainTxt, subTxt] = clean.split(/\s*::\s*/);
          return `<div class="${cls}">${formatInline(escapeHtml(mainTxt))}${subTxt ? `<span>${formatInline(escapeHtml(subTxt))}</span>` : ''}</div>`;
        }).join('');
        return `<div class="tu-flow-row">${cells}</div>`;
      }).join('');
      return `<div class="tu-diagram-panel">${title ? `<div class="tu-diagram-title">${formatInline(escapeHtml(title))}</div>` : ''}<div class="tu-flow-rows">${rowsHtml}</div>${note ? `<div class="tu-diagram-note">${formatInline(escapeHtml(note))}</div>` : ''}</div>`;
    }

    if (rawKind === 'layers') {
      const { title, note, content } = extractMeta(bodyLines);
      const rowsHtml = content.map((row) => {
        const cols = row.split('|').map((c) => c.trim()).filter(Boolean);
        if (cols.length >= 3) {
          return `<div class="tu-layer-row"><span class="tu-layer-badge">${formatInline(escapeHtml(cols[0]))}</span><span class="tu-layer-name">${formatInline(escapeHtml(cols[1]))}</span><span class="tu-layer-desc">${formatInline(escapeHtml(cols.slice(2).join(' · ')))}</span></div>`;
        }
        return `<div class="tu-layer-row is-two-col"><span class="tu-layer-name">${formatInline(escapeHtml(cols[0] || ''))}</span><span class="tu-layer-desc">${formatInline(escapeHtml(cols[1] || ''))}</span></div>`;
      }).join('');
      return `<div class="tu-diagram-panel">${title ? `<div class="tu-diagram-title">${formatInline(escapeHtml(title))}</div>` : ''}<div class="tu-layers-stack">${rowsHtml}</div>${note ? `<div class="tu-diagram-note">${formatInline(escapeHtml(note))}</div>` : ''}</div>`;
    }

    if (rawKind === 'boxes') {
      const { title, note, content } = extractMeta(bodyLines);
      const cardsHtml = content.map((row) => {
        const idx = row.indexOf('|');
        const head = idx >= 0 ? row.slice(0, idx).trim() : row;
        const rest = idx >= 0 ? row.slice(idx + 1).trim() : '';
        const linesHtml = rest ? rest.split(/\s*;\s*/).filter(Boolean).map((part) => `<div>${formatInline(escapeHtml(part))}</div>`).join('') : '';
        return `<div class="tu-box-card"><div class="tu-box-card-head">${formatInline(escapeHtml(head))}</div>${linesHtml ? `<div class="tu-box-card-body">${linesHtml}</div>` : ''}</div>`;
      }).join('');
      return `<div class="tu-diagram-panel">${title ? `<div class="tu-diagram-title">${formatInline(escapeHtml(title))}</div>` : ''}<div class="tu-box-grid">${cardsHtml}</div>${note ? `<div class="tu-diagram-note">${formatInline(escapeHtml(note))}</div>` : ''}</div>`;
    }

    if (rawKind === 'box') {
      const { title, content } = extractMeta(bodyLines);
      return `<div class="tu-note-box">${title ? `<div class="tu-note-box-title">${formatInline(escapeHtml(title))}</div>` : ''}<div class="tu-note-box-body">${content.map((l) => `<div>${formatInline(escapeHtml(l))}</div>`).join('')}</div></div>`;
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

    const rawLines = escapeHtml(withPlaceholders).split(/\r?\n/);
    const lines = [];
    for (let i = 0; i < rawLines.length; i++) {
      const cur = rawLines[i].trim();
      if (!cur || isStructuralLine(cur)) { lines.push(cur); continue; }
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
      const parsed = tableRows.map((r) => r.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()));
      const nonDiv = parsed.filter((row) => !row.every((c) => /^:?-{2,}:?$/.test(c) || c === ''));
      if (!nonDiv.length) { tableRows = []; return; }
      const colCount = Math.max(...nonDiv.map((r) => r.length));
      const norm = nonDiv.map((r) => { const c = r.slice(); while (c.length < colCount) c.push(''); return c; });
      let tbl = '<div class="qa-table-wrap"><table class="qa-table"><thead><tr>' + norm[0].map((c) => `<th>${formatInline(c)}</th>`).join('') + '</tr></thead>';
      if (norm.length > 1) {
        tbl += '<tbody>' + norm.slice(1).map((row) => '<tr>' + row.map((c) => `<td>${formatInline(c)}</td>`).join('') + '</tr>').join('') + '</tbody>';
      }
      tbl += '</table></div>';
      out.push(tbl);
      tableRows = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) { closeLists(); flushTable(); continue; }
      if (isPipeTableLine(line)) { closeLists(); tableRows.push(line); continue; }
      flushTable();

      if (/^__BLOCK_\d+__$/.test(line)) { closeLists(); out.push(line); }
      else if (/^---+$/.test(line)) { closeLists(); out.push('<hr />'); }
      else if (line.startsWith('#### ')) { closeLists(); out.push(`<h4 class="qa-subhead">${formatInline(line.slice(5))}</h4>`); }
      else if (line.startsWith('### ')) { closeLists(); out.push(`<h3 class="qa-question">${formatInline(line.slice(4))}</h3>`); }
      else if (line.startsWith('## ')) { closeLists(); out.push(`<h2>${formatInline(line.slice(3).trim())}</h2>`); }
      else if (line.startsWith('# ')) { closeLists(); out.push(`<h2>${formatInline(line.slice(2).trim())}</h2>`); }
      else if (/^\*\*Output(?:\s*\([^)]*\))?:\*\*$/i.test(line)) {
        closeLists();
        out.push(`<div class="qa-output-label">${formatInline(line.replace(/^\*\*|\*\*$/g, '').replace(/:$/, ''))}</div>`);
      } else if (/^(?:Q\d+[\.\):]|Question\s*\d*[:\.\)])\s+/i.test(line) || (line.endsWith('?') && line.length <= 150)) {
        closeLists();
        out.push(`<h3 class="qa-question">${formatInline(line)}</h3>`);
      } else if (/^(?:Ans(?:wer)?)\s*[:\.\-]\s+/i.test(line)) {
        closeLists();
        out.push(`<p><strong>Answer:</strong> ${formatInline(line.replace(/^(?:Ans(?:wer)?)\s*[:\.\-]\s+/i, ''))}</p>`);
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
        out.push(`<div class="qa-example-box"><strong>Example:</strong> ${formatInline(line.replace(/^Example\s*[:\-]\s+/i, ''))}</div>`);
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

  const renderSingleRow = (p, solvedSet) => {
    const checked = solvedSet.has(p.pid);
    const hasLink = Boolean(p.link);
    const isLeetCode = /leetcode\.com/i.test(p.link || '');
    const solveControls = hasLink
      ? `<a href="${escapeHtml(p.link)}" target="_blank" rel="noopener noreferrer" class="btn-solve-pill">Solve</a><a href="${escapeHtml(p.link)}" target="_blank" rel="noopener noreferrer" class="platform-icon-link" title="${isLeetCode ? 'Open on LeetCode' : 'Open Problem'}">${isLeetCode ? LEETCODE_SVG : EXTERNAL_SVG}</a>`
      : '<span style="color:var(--muted); font-size:0.82rem;">Conceptual</span>';
    return `<div class="question-row ${checked ? 'is-solved' : ''}"><div class="question-left"><input type="checkbox" class="circle-check" data-pid="${escapeHtml(p.pid)}" ${checked ? 'checked' : ''} aria-label="Mark ${escapeHtml(p.title)} solved" /><span class="question-title">${escapeHtml(p.title)}</span></div><div class="question-right"><span class="diff-text diff-text-${escapeHtml(p.difficulty)}">${escapeHtml(p.difficulty)}</span>${solveControls}</div></div>`;
  };

  const renderGroupedRows = (pageItems, solvedSet) => {
    if (!pageItems.some((p) => p.family || p.subtopic)) {
      return pageItems.map((p) => renderSingleRow(p, solvedSet)).join('');
    }
    return buildPatternTree(pageItems)
      .map((g) => `<div class="pattern-family-block"><div class="pattern-family-heading">${escapeHtml(g.family)}</div>${g.subs.map((s) => `<div class="pattern-subtopic-block"><div class="pattern-subtopic-heading">${escapeHtml(s.subtopic)}</div>${s.items.map((p) => renderSingleRow(p, solvedSet)).join('')}</div>`).join('')}</div>`)
      .join('');
  };

  const renderNestedAccordionRows = (filteredList, solvedSet, state) =>
    buildPatternTree(filteredList)
      .map((fam) => {
        const famOpen = state.openFamilies.has(fam.family);
        const famSolved = fam.subs.reduce((sum, s) => sum + s.items.filter((p) => solvedSet.has(p.pid)).length, 0);
        const roman = FAMILY_ROMAN_MAP.get(fam.family.toLowerCase()) || '';
        return `<div class="pattern-accordion-family ${famOpen ? 'is-open' : ''}" data-fam="${escapeHtml(fam.family)}"><button type="button" class="pattern-fam-trigger" aria-expanded="${famOpen}"><span class="pattern-trig-left">${CHEVRON_SVG}${roman ? `<span class="pattern-roman-tag">${escapeHtml(roman)}</span>` : ''}<span class="pattern-fam-title">${escapeHtml(fam.family)}</span></span><span class="pattern-trig-right"><span class="pattern-sub-count">${fam.subs.length} ${fam.subs.length === 1 ? 'pattern' : 'patterns'}</span><span class="pattern-fam-meta ${famSolved === fam.total && fam.total > 0 ? 'is-done' : ''}">${famSolved}/${fam.total}</span></span></button><div class="pattern-fam-body">${fam.subs
          .map((sub) => {
            const subKey = `${fam.family}::${sub.subtopic}`;
            const subOpen = state.openSubs.has(subKey);
            const subSolved = sub.items.filter((p) => solvedSet.has(p.pid)).length;
            return `<div class="pattern-accordion-sub ${subOpen ? 'is-open' : ''}" data-sub-key="${escapeHtml(subKey)}"><button type="button" class="pattern-sub-trigger" aria-expanded="${subOpen}"><span class="pattern-trig-left">${CHEVRON_SVG}<span class="pattern-sub-title">${escapeHtml(sub.subtopic)}</span></span><span class="pattern-sub-meta ${subSolved === sub.items.length && sub.items.length > 0 ? 'is-done' : ''}">${subSolved}/${sub.items.length}</span></button><div class="pattern-sub-body">${sub.items.map((p) => renderSingleRow(p, solvedSet)).join('')}</div></div>`;
          })
          .join('')}</div></div>`;
      })
      .join('');

  const buildAptitudeMarkup = (item, prefix, { defaultPatternOpen = false, hiringBanner = '' } = {}) => {
    const questions = Array.isArray(item.aptitudeQuestions) ? item.aptitudeQuestions : [];
    const sectionOrder = [];
    const sectionCounts = new Map();
    const topicCounts = new Map();
    questions.forEach((q) => {
      const sec = q.section || 'General Aptitude';
      const top = q.topic || 'General';
      if (!sectionCounts.has(sec)) { sectionOrder.push(sec); sectionCounts.set(sec, 0); }
      sectionCounts.set(sec, sectionCounts.get(sec) + 1);
      topicCounts.set(top, (topicCounts.get(top) || 0) + 1);
    });
    const sortedTopics = [...topicCounts.entries()].sort((a, b) => b[1] - a[1]);

    const rows = Array.isArray(item.testPattern?.rows) ? item.testPattern.rows : [];
    const notes = Array.isArray(item.testPattern?.notes) ? item.testPattern.notes : [];
    const patternHtml =
      rows.length || notes.length
        ? `<div class="apt-pattern-card${defaultPatternOpen ? ' is-open' : ''}" id="${prefix}PatternCard"><button type="button" class="apt-pattern-toggle" id="${prefix}PatternToggle" aria-expanded="${defaultPatternOpen}"><span class="apt-pattern-toggle-left">${CHEVRON_SVG}<span class="apt-pattern-title">${escapeHtml(item.companyName || item.title)} Test Pattern</span></span><span class="apt-pattern-sub">${escapeHtml(item.examSubtitle || `${rows.length} sections`)}</span></button><div class="apt-pattern-body">${rows.length ? `<div class="qa-table-wrap"><table class="qa-table"><thead><tr><th>Section</th><th>Questions</th><th>Time</th><th>Notes</th></tr></thead><tbody>${rows.map((r) => `<tr><td><strong>${escapeHtml(r.section)}</strong></td><td>${escapeHtml(r.questions || '—')}</td><td>${escapeHtml(r.time || '—')}</td><td>${escapeHtml(r.notes || '')}</td></tr>`).join('')}</tbody></table></div>` : ''}${notes.length ? `<ul class="apt-pattern-notes">${notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul>` : ''}</div></div>`
        : '';

    return `
      ${hiringBanner}
      <div class="stats-banner-card">
        <div class="diff-counts">
          <span>Questions <strong>${questions.length}</strong></span>
          <span>Sections <strong>${sectionOrder.length}</strong></span>
          <span>Topics <strong>${sortedTopics.length}</strong></span>
        </div>
        <div class="progress-inline-box">
          <div class="progress-top">
            <strong id="${prefix}AptProgressText">0 / ${questions.length} Solved</strong>
            <span class="streak-badge" id="${prefix}AptStreakBadge">${getStreakCount()} Day Streak</span>
          </div>
          <div class="progress-track"><div class="progress-fill" id="${prefix}AptProgressFill"></div></div>
        </div>
      </div>
      ${patternHtml}
      <div class="filter-panel-card">
        <div class="filter-row-top">
          <input type="text" id="${prefix}AptSearch" class="prep-search-input" placeholder="Search questions, topic, formula..." autocomplete="off" />
          <div class="topics-dropdown-wrap">
            <button type="button" id="${prefix}AptTopicsBtn" class="btn-pill-outline"><span id="${prefix}AptTopicsLabel">Topics</span>${CHEVRON_DOWN_SVG}</button>
            <div id="${prefix}AptTopicsMenu" class="topics-menu">
              <button type="button" class="topic-menu-item active" data-topic="All"><span>All Topics</span><span>${questions.length}</span></button>
              ${sortedTopics.map(([topic, count]) => `<button type="button" class="topic-menu-item" data-topic="${escapeHtml(topic)}"><span>${escapeHtml(topic)}</span><span>${count}</span></button>`).join('')}
            </div>
          </div>
          <button type="button" id="${prefix}AptUnsolvedBtn" class="btn-pill-outline">Unsolved</button>
        </div>
        <div class="filter-row-bottom">
          <span class="filter-label">Section</span>
          <div class="pill-group" id="${prefix}AptSectionFilters">
            <button type="button" class="diff-tab-btn active" data-sec="All">All (${questions.length})</button>
            ${sectionOrder.map((sec) => `<button type="button" class="diff-tab-btn" data-sec="${escapeHtml(sec)}">${escapeHtml(sec)} (${sectionCounts.get(sec)})</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="page-meta-row">
        <div class="page-meta-left">
          <span id="${prefix}AptPageInfo">Page 1 of 1</span>
          <span>&middot;</span>
          <span id="${prefix}AptFilteredCount">${questions.length} questions</span>
        </div>
        <div class="pattern-toolbar-actions">
          <button type="button" id="${prefix}AptToggleAllSol" class="pattern-ctrl-btn">Show all solutions</button>
        </div>
      </div>
      <div class="apt-q-list" id="${prefix}AptList"></div>
      <div class="pagination-bar" id="${prefix}AptPagination"></div>
    `;
  };

  const bindAptitudeInteractive = (root, item, prefix, { scrollBody = null, onProgressChange = null } = {}) => {
    const questions = Array.isArray(item.aptitudeQuestions) ? item.aptitudeQuestions : [];
    const patternCard = document.getElementById(`${prefix}PatternCard`);
    const patternToggle = document.getElementById(`${prefix}PatternToggle`);
    patternToggle?.addEventListener('click', () => {
      const open = patternCard.classList.toggle('is-open');
      patternToggle.setAttribute('aria-expanded', String(open));
    });

    const listEl = document.getElementById(`${prefix}AptList`);
    const paginationEl = document.getElementById(`${prefix}AptPagination`);
    const pageInfoEl = document.getElementById(`${prefix}AptPageInfo`);
    const countEl = document.getElementById(`${prefix}AptFilteredCount`);
    const searchEl = document.getElementById(`${prefix}AptSearch`);
    const topicsBtn = document.getElementById(`${prefix}AptTopicsBtn`);
    const topicsLabel = document.getElementById(`${prefix}AptTopicsLabel`);
    const topicsMenu = document.getElementById(`${prefix}AptTopicsMenu`);
    const unsolvedBtn = document.getElementById(`${prefix}AptUnsolvedBtn`);
    const toggleAllSolBtn = document.getElementById(`${prefix}AptToggleAllSol`);
    const progTextEl = document.getElementById(`${prefix}AptProgressText`);
    const progFillEl = document.getElementById(`${prefix}AptProgressFill`);
    const streakEl = document.getElementById(`${prefix}AptStreakBadge`);

    const state = { section: 'All', topic: 'All', onlyUnsolved: false, currentPage: 1, showAllSolutions: false, chosen: new Map(), openSolutions: new Set() };
    const qMap = new Map(questions.map((q) => [q.qid, q]));

    const updateProgress = () => {
      const solvedSet = getSolvedSet();
      const done = questions.filter((q) => solvedSet.has(q.qid)).length;
      const pct = questions.length ? Math.round((done / questions.length) * 100) : 0;
      progTextEl.textContent = `${done} / ${questions.length} Solved (${pct}%)`;
      progFillEl.style.width = `${pct}%`;
      const streak = getStreakCount();
      streakEl.textContent = streak > 0 ? `${streak} Day Streak` : 'Start Streak';
      if (typeof onProgressChange === 'function') onProgressChange();
    };

    const renderCard = (q, solvedSet) => {
      const isSolved = solvedSet.has(q.qid);
      const chosenKey = state.chosen.get(q.qid) || '';
      const isSolOpen = state.showAllSolutions || state.openSolutions.has(q.qid);
      const options = Array.isArray(q.options) ? q.options : [];
      const singleCol = options.some((o) => String(o.text || '').length > 52);
      const codeHtml = q.code ? renderCodeEditorHtml(q.code, q.codeLang || 'pseudocode') : '';
      const optionsHtml = options.length
        ? `<div class="apt-options-list${singleCol ? ' is-single-col' : ''}">${options
            .map((opt) => {
              let cls = 'apt-opt-btn';
              if (chosenKey) {
                if (q.answerKey && opt.key === q.answerKey) cls += ' is-correct';
                else if (opt.key === chosenKey && q.answerKey && opt.key !== q.answerKey) cls += ' is-wrong';
              }
              return `<button type="button" class="${cls}" data-apt-opt="${escapeHtml(opt.key)}" data-qid="${escapeHtml(q.qid)}"><span class="apt-opt-key">${escapeHtml(opt.key)}</span><span class="apt-opt-text">${escapeHtml(opt.text)}</span></button>`;
            })
            .join('')}</div>`
        : '<div class="apt-typed-note">Typed / numeric answer question — work it out, then click Show Solution to verify.</div>';

      let feedbackHtml = '';
      if (chosenKey && q.answerKey) {
        feedbackHtml = chosenKey === q.answerKey
          ? '<span class="apt-feedback-pill is-correct">Correct!</span>'
          : `<span class="apt-feedback-pill is-wrong">Incorrect &middot; Answer: ${escapeHtml(q.answerKey)}</span>`;
      }

      const stepsHtml = Array.isArray(q.steps) && q.steps.length ? `<ol class="apt-sol-steps">${q.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>` : '';
      const conceptHtml = q.concept ? `<div class="apt-sol-concept"><strong>Concept / Shortcut:</strong> ${escapeHtml(q.concept)}</div>` : '';

      return `<article class="apt-q-card${isSolved ? ' is-solved' : ''}${isSolOpen ? ' sol-open' : ''}" data-qid="${escapeHtml(q.qid)}"><div class="apt-q-head"><div class="apt-q-head-left"><span class="apt-q-num">Q${q.number}</span><span class="apt-q-sec">${escapeHtml(q.section)}</span><span class="apt-q-topic">${escapeHtml(q.topic)}</span></div><div class="apt-q-head-right"><label class="apt-q-solved-label"><input type="checkbox" class="circle-check apt-solved-check" data-qid="${escapeHtml(q.qid)}" ${isSolved ? 'checked' : ''} aria-label="Mark Q${q.number} solved" /><span>${isSolved ? 'Solved' : 'Mark solved'}</span></label></div></div>${q.question ? `<div class="apt-q-prompt">${escapeHtml(q.question)}</div>` : ''}${codeHtml}${optionsHtml}<div class="apt-q-actions"><button type="button" class="apt-sol-toggle${isSolOpen ? ' is-open' : ''}" data-sol-toggle="${escapeHtml(q.qid)}">${isSolOpen ? 'Hide Solution' : 'Show Solution'}</button>${feedbackHtml}</div><div class="apt-solution-box"><div class="apt-sol-answer">Answer: ${escapeHtml(q.answerRaw || q.answerText || '')}</div>${stepsHtml ? `<div class="apt-sol-heading">Step-by-Step Solution</div>${stepsHtml}` : ''}${conceptHtml}</div></article>`;
    };

    const getFiltered = () => {
      const solvedSet = getSolvedSet();
      const qTxt = (searchEl.value || '').trim().toLowerCase();
      return questions.filter((q) => {
        if (state.onlyUnsolved && solvedSet.has(q.qid)) return false;
        if (state.section !== 'All' && q.section !== state.section) return false;
        if (state.topic !== 'All' && q.topic !== state.topic) return false;
        if (qTxt && !`${q.question} ${q.section} ${q.topic} ${q.concept} ${q.code}`.toLowerCase().includes(qTxt)) return false;
        return true;
      });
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
        listEl.innerHTML = '<div class="questions-card" style="text-align:center; color:var(--muted); padding:28px;">No matching aptitude questions found.</div>';
        paginationEl.innerHTML = '';
        return;
      }

      listEl.innerHTML = pageItems.map((q) => renderCard(q, solvedSet)).join('');
      bindCodeCopyButtons(listEl);
      paginationEl.innerHTML = renderPaginationHtml(state.currentPage, totalPages);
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
          if (!solvedSet.has(qid)) { solvedSet.add(qid); saveSolvedSet(solvedSet); bumpStreak(); updateProgress(); }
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
      if (e.target.checked) { solvedSet.add(qid); bumpStreak(); }
      else solvedSet.delete(qid);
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
      if (scrollBody) scrollBody.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    root.querySelectorAll(`#${prefix}AptSectionFilters .diff-tab-btn`).forEach((btn) => {
      btn.addEventListener('click', () => {
        root.querySelectorAll(`#${prefix}AptSectionFilters .diff-tab-btn`).forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.section = btn.getAttribute('data-sec');
        state.currentPage = 1;
        renderList();
      });
    });

    topicsBtn.addEventListener('click', (e) => { e.stopPropagation(); topicsMenu.classList.toggle('open'); });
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

    unsolvedBtn.addEventListener('click', () => {
      state.onlyUnsolved = !state.onlyUnsolved;
      unsolvedBtn.classList.toggle('has-selection', state.onlyUnsolved);
      state.currentPage = 1;
      renderList();
    });

    searchEl.addEventListener('input', () => { state.currentPage = 1; renderList(); });

    updateProgress();
    renderList();
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('.topics-dropdown-wrap')) return;
    document.querySelectorAll('.topics-menu.open').forEach((m) => m.classList.remove('open'));
  });

  window.TUPrepShared = {
    PAGE_SIZE,
    ARROW_RIGHT_SVG,
    ARROW_LEFT_SVG,
    CHEVRON_SVG,
    CHEVRON_DOWN_SVG,
    escapeHtml,
    formatAccentHeadingHtml,
    getLeadingPatternNum,
    resolveProblemSubtopic,
    resolveProblemFamily,
    buildPatternTree,
    renderPaginationHtml,
    getSolvedSet,
    saveSolvedSet,
    bumpStreak,
    getStreakCount,
    renderCodeEditorHtml,
    bindCodeCopyButtons,
    renderMarkdown,
    renderSingleRow,
    renderGroupedRows,
    renderNestedAccordionRows,
    buildAptitudeMarkup,
    bindAptitudeInteractive
  };
})();
