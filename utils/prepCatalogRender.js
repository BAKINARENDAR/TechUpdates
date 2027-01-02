const escapeHtml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const GROUP_META = {
  Sheets: {
    title: 'DSA & Placement Sheets',
    subtitle: 'Company-wise coding lists, patterns & campus aptitude PYQs'
  },
  'Core CS & AI': {
    title: 'Core CS Subjects',
    subtitle: 'High-frequency interview notes, queries & core concepts'
  },
  'System Design': {
    title: 'System Design',
    subtitle: 'SOLID principles, design patterns & machine coding rounds'
  },
  Other: {
    title: 'More Prep Guides',
    subtitle: 'Curated interview notes and structured study guides'
  }
};

const SHORT_DESCRIPTIONS = {
  'company-dsa': 'Real coding questions asked at Google, Amazon, TCS & more',
  'dsa-pattern-wise': 'Master 99 essential patterns from Sliding Window to DP',
  'company-aptitude': 'Solved campus placement quant, logical & verbal PYQs',
  'neetcode-250': 'Complete 250-problem roadmap for product interviews',
  'neetcode-150': 'Focused 150-problem topic roadmap for coding rounds',
  'blind-75': 'High-yield 75 must-do coding interview problems',
  '60-day': 'Structured 60-day DSA sprint for OAs and placements',
  '30-day': 'Fast-track 30-day revision sheet before interviews',
  dbms: 'Normalization, ACID properties, indexing & transactions',
  sql: 'Joins, window functions & query tuning for OA rounds',
  oops: 'Classes, inheritance, polymorphism & design principles',
  'computer-networks': 'OSI layers, TCP/IP, HTTP, DNS & core protocols',
  'operating-system': 'Processes, threads, scheduling, deadlocks & memory',
  'low-level-design-lld': 'SOLID principles, design patterns & machine coding'
};

const CARD_TITLES = {
  oops: 'OOPS',
  'low-level-design-lld': 'Low-Level Design',
  '60-day': '60-Day DSA',
  '30-day': '30-Day DSA'
};

const getCardArtwork = (slug) => {
  switch (slug) {
    case 'company-dsa':
      return `<svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="280" height="156" fill="url(#g_${slug})"/>
        <defs><linearGradient id="g_${slug}" x1="0" y1="0" x2="280" y2="156" gradientUnits="userSpaceOnUse"><stop stop-color="#0f172a"/><stop offset="1" stop-color="#17355c"/></linearGradient></defs>
        <circle cx="230" cy="24" r="56" fill="#f5921d" fill-opacity="0.16"/>
        <rect x="22" y="28" width="122" height="100" rx="12" fill="#132238" stroke="#3b82f6" stroke-opacity="0.45" stroke-width="1.5"/>
        <circle cx="38" cy="42" r="3.5" fill="#f5921d"/><circle cx="50" cy="42" r="3.5" fill="#60a5fa"/><circle cx="62" cy="42" r="3.5" fill="#22c55e"/>
        <rect x="34" y="58" width="66" height="8" rx="4" fill="#60a5fa" fill-opacity="0.85"/>
        <rect x="34" y="74" width="94" height="8" rx="4" fill="#94a3b8" fill-opacity="0.45"/>
        <rect x="34" y="90" width="76" height="8" rx="4" fill="#f5921d" fill-opacity="0.85"/>
        <rect x="34" y="106" width="54" height="8" rx="4" fill="#38bdf8" fill-opacity="0.55"/>
        <path d="M150 78H172" stroke="#f5921d" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M167 72L173 78L167 84" stroke="#f5921d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="180" y="30" width="78" height="30" rx="9" fill="#ffffff" fill-opacity="0.96"/>
        <text x="219" y="50" text-anchor="middle" fill="#0f172a" font-family="Roboto,sans-serif" font-size="12" font-weight="800">FAANG</text>
        <rect x="180" y="68" width="78" height="30" rx="9" fill="#1d5ba7"/>
        <text x="219" y="88" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="12" font-weight="800">260+ Co.</text>
        <rect x="180" y="106" width="78" height="22" rx="7" fill="#f5921d"/>
        <text x="219" y="121" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="10.5" font-weight="800">DSA SHEETS</text>
      </svg>`;

    case 'dsa-pattern-wise':
      return `<svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="280" height="156" fill="url(#g_${slug})"/>
        <defs><linearGradient id="g_${slug}" x1="0" y1="0" x2="280" y2="156" gradientUnits="userSpaceOnUse"><stop stop-color="#0f172a"/><stop offset="1" stop-color="#1e293b"/></linearGradient></defs>
        <circle cx="52" cy="132" r="54" fill="#1d5ba7" fill-opacity="0.28"/>
        <path d="M58 52L134 42L216 58M58 52L96 108L182 108L216 58M134 42L182 108" stroke="#60a5fa" stroke-opacity="0.55" stroke-width="2.5"/>
        <rect x="74" y="26" width="132" height="32" rx="10" fill="#1d5ba7" fill-opacity="0.25" stroke="#f5921d" stroke-width="1.8" stroke-dasharray="5 4"/>
        <circle cx="58" cy="52" r="14" fill="#1d5ba7" stroke="#93c5fd" stroke-width="2"/>
        <circle cx="134" cy="42" r="16" fill="#f5921d"/>
        <circle cx="216" cy="58" r="14" fill="#1d5ba7" stroke="#93c5fd" stroke-width="2"/>
        <circle cx="96" cy="108" r="14" fill="#0ea5e9"/>
        <circle cx="182" cy="108" r="15" fill="#22c55e"/>
        <text x="134" y="47" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="11" font-weight="900">99</text>
        <rect x="100" y="126" width="80" height="18" rx="9" fill="#ffffff" fill-opacity="0.94"/>
        <text x="140" y="139" text-anchor="middle" fill="#0f172a" font-family="Roboto,sans-serif" font-size="10" font-weight="800">PATTERNS</text>
      </svg>`;

    case 'company-aptitude':
      return `<svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="280" height="156" fill="url(#g_${slug})"/>
        <defs><linearGradient id="g_${slug}" x1="0" y1="0" x2="280" y2="156" gradientUnits="userSpaceOnUse"><stop stop-color="#111827"/><stop offset="1" stop-color="#2c2419"/></linearGradient></defs>
        <rect x="28" y="26" width="120" height="104" rx="14" fill="#1e293b" stroke="#f5921d" stroke-opacity="0.5" stroke-width="1.5"/>
        <rect x="46" y="86" width="18" height="28" rx="4" fill="#60a5fa"/>
        <rect x="72" y="66" width="18" height="48" rx="4" fill="#f5921d"/>
        <rect x="98" y="48" width="18" height="66" rx="4" fill="#22c55e"/>
        <rect x="164" y="30" width="88" height="44" rx="12" fill="#ffffff" fill-opacity="0.95"/>
        <text x="208" y="51" text-anchor="middle" fill="#0f172a" font-family="Roboto,sans-serif" font-size="14" font-weight="900">1,318+</text>
        <text x="208" y="66" text-anchor="middle" fill="#64748b" font-family="Roboto,sans-serif" font-size="9.5" font-weight="700">SOLVED PYQs</text>
        <rect x="164" y="84" width="88" height="42" rx="12" fill="#f5921d"/>
        <text x="208" y="109" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="12" font-weight="800">Quant · LR</text>
      </svg>`;

    case 'neetcode-250':
    case 'neetcode-150':
    case 'blind-75': {
      const num = slug === 'neetcode-250' ? '250' : slug === 'neetcode-150' ? '150' : '75';
      const accent = slug === 'blind-75' ? '#22c55e' : slug === 'neetcode-150' ? '#38bdf8' : '#f5921d';
      const sub = slug === 'blind-75' ? 'BLIND SHEET' : 'NEETCODE';
      return `<svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="280" height="156" fill="url(#g_${slug})"/>
        <defs><linearGradient id="g_${slug}" x1="0" y1="0" x2="280" y2="156" gradientUnits="userSpaceOnUse"><stop stop-color="#0f172a"/><stop offset="1" stop-color="#172554"/></linearGradient></defs>
        <rect x="26" y="28" width="106" height="100" rx="16" fill="${accent}"/>
        <text x="79" y="82" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="36" font-weight="900">${num}</text>
        <text x="79" y="105" text-anchor="middle" fill="#ffffff" fill-opacity="0.92" font-family="Roboto,sans-serif" font-size="10.5" font-weight="800">${sub}</text>
        <rect x="148" y="34" width="104" height="24" rx="8" fill="#1e293b" stroke="#334155" stroke-width="1.5"/>
        <circle cx="163" cy="46" r="5" fill="#22c55e"/><rect x="176" y="42" width="62" height="8" rx="4" fill="#cbd5e1"/>
        <rect x="148" y="66" width="104" height="24" rx="8" fill="#1e293b" stroke="#334155" stroke-width="1.5"/>
        <circle cx="163" cy="78" r="5" fill="#f5921d"/><rect x="176" y="74" width="52" height="8" rx="4" fill="#94a3b8"/>
        <rect x="148" y="98" width="104" height="24" rx="8" fill="#1e293b" stroke="#334155" stroke-width="1.5"/>
        <circle cx="163" cy="110" r="5" fill="#60a5fa"/><rect x="176" y="106" width="66" height="8" rx="4" fill="#94a3b8"/>
      </svg>`;
    }

    case '60-day':
    case '30-day': {
      const days = slug === '60-day' ? '60D' : '30D';
      return `<svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="280" height="156" fill="url(#g_${slug})"/>
        <defs><linearGradient id="g_${slug}" x1="0" y1="0" x2="280" y2="156" gradientUnits="userSpaceOnUse"><stop stop-color="#0f172a"/><stop offset="1" stop-color="#1e3a5f"/></linearGradient></defs>
        <rect x="34" y="24" width="212" height="108" rx="16" fill="#132238" stroke="#60a5fa" stroke-opacity="0.4" stroke-width="1.5"/>
        <rect x="34" y="24" width="212" height="32" rx="16" fill="#1d5ba7"/>
        <rect x="34" y="42" width="212" height="14" fill="#1d5ba7"/>
        <text x="140" y="45" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="12" font-weight="800">STRUCTURED SPRINT</text>
        <text x="92" y="104" text-anchor="middle" fill="#f5921d" font-family="Roboto,sans-serif" font-size="34" font-weight="900">${days}</text>
        <rect x="142" y="72" width="84" height="10" rx="5" fill="#22c55e"/>
        <rect x="142" y="90" width="66" height="10" rx="5" fill="#60a5fa"/>
        <rect x="142" y="108" width="52" height="8" rx="4" fill="#94a3b8" fill-opacity="0.6"/>
      </svg>`;
    }

    case 'dbms':
      return `<svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="280" height="156" fill="url(#g_${slug})"/>
        <defs><linearGradient id="g_${slug}" x1="0" y1="0" x2="280" y2="156" gradientUnits="userSpaceOnUse"><stop stop-color="#0f172a"/><stop offset="1" stop-color="#1e293b"/></linearGradient></defs>
        <ellipse cx="86" cy="44" rx="44" ry="15" fill="#38bdf8"/>
        <path d="M42 44V74C42 82.3 61.7 89 86 89C110.3 89 130 82.3 130 74V44" fill="#1d5ba7"/>
        <path d="M42 74V108C42 116.3 61.7 123 86 123C110.3 123 130 116.3 130 108V74" fill="#16427a"/>
        <ellipse cx="86" cy="44" rx="44" ry="15" fill="#60a5fa"/>
        <rect x="150" y="34" width="98" height="88" rx="12" fill="#ffffff" fill-opacity="0.95"/>
        <rect x="150" y="34" width="98" height="24" rx="12" fill="#f5921d"/>
        <text x="199" y="50" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="11" font-weight="800">ACID · 3NF</text>
        <rect x="162" y="68" width="74" height="8" rx="4" fill="#cbd5e1"/>
        <rect x="162" y="84" width="58" height="8" rx="4" fill="#94a3b8"/>
        <rect x="162" y="100" width="68" height="8" rx="4" fill="#1d5ba7" fill-opacity="0.7"/>
      </svg>`;

    case 'sql':
      return `<svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="280" height="156" fill="url(#g_${slug})"/>
        <defs><linearGradient id="g_${slug}" x1="0" y1="0" x2="280" y2="156" gradientUnits="userSpaceOnUse"><stop stop-color="#0f172a"/><stop offset="1" stop-color="#332615"/></linearGradient></defs>
        <circle cx="72" cy="78" r="34" fill="#60a5fa" fill-opacity="0.78" stroke="#ffffff" stroke-width="2"/>
        <circle cx="108" cy="78" r="34" fill="#f5921d" fill-opacity="0.78" stroke="#ffffff" stroke-width="2"/>
        <rect x="158" y="32" width="94" height="92" rx="12" fill="#1e293b" stroke="#f5921d" stroke-opacity="0.6" stroke-width="1.5"/>
        <rect x="168" y="44" width="74" height="14" rx="4" fill="#f5921d"/>
        <text x="205" y="55" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="10" font-weight="800">SELECT *</text>
        <rect x="168" y="66" width="34" height="12" rx="3" fill="#60a5fa" fill-opacity="0.75"/><rect x="208" y="66" width="34" height="12" rx="3" fill="#334155"/>
        <rect x="168" y="84" width="34" height="12" rx="3" fill="#334155"/><rect x="208" y="84" width="34" height="12" rx="3" fill="#22c55e" fill-opacity="0.8"/>
        <rect x="168" y="102" width="74" height="10" rx="3" fill="#475569"/>
      </svg>`;

    case 'oops':
      return `<svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="280" height="156" fill="url(#g_${slug})"/>
        <defs><linearGradient id="g_${slug}" x1="0" y1="0" x2="280" y2="156" gradientUnits="userSpaceOnUse"><stop stop-color="#0f172a"/><stop offset="1" stop-color="#1e293b"/></linearGradient></defs>
        <rect x="92" y="22" width="96" height="36" rx="10" fill="#1d5ba7"/>
        <text x="140" y="45" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="12" font-weight="800">Class Base</text>
        <path d="M140 58V78M76 78H204M76 78V94M204 78V94" stroke="#f5921d" stroke-width="2.4" stroke-linecap="round"/>
        <rect x="30" y="94" width="92" height="38" rx="10" fill="#ffffff" fill-opacity="0.95"/>
        <text x="76" y="117" text-anchor="middle" fill="#0f172a" font-family="Roboto,sans-serif" font-size="11.5" font-weight="800">Object A</text>
        <rect x="158" y="94" width="92" height="38" rx="10" fill="#f5921d"/>
        <text x="204" y="117" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="11.5" font-weight="800">Object B</text>
      </svg>`;

    case 'computer-networks':
      return `<svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="280" height="156" fill="url(#g_${slug})"/>
        <defs><linearGradient id="g_${slug}" x1="0" y1="0" x2="280" y2="156" gradientUnits="userSpaceOnUse"><stop stop-color="#0f172a"/><stop offset="1" stop-color="#17304d"/></linearGradient></defs>
        <circle cx="140" cy="78" r="42" stroke="#38bdf8" stroke-width="2.2" fill="#1d5ba7" fill-opacity="0.28"/>
        <ellipse cx="140" cy="78" rx="20" ry="42" stroke="#60a5fa" stroke-width="1.8"/>
        <line x1="98" y1="78" x2="182" y2="78" stroke="#60a5fa" stroke-width="1.8"/>
        <rect x="20" y="54" width="54" height="44" rx="9" fill="#1e293b" stroke="#f5921d" stroke-width="1.8"/>
        <text x="47" y="80" text-anchor="middle" fill="#f5921d" font-family="Roboto,sans-serif" font-size="12" font-weight="900">&lt;/&gt;</text>
        <rect x="206" y="42" width="52" height="22" rx="6" fill="#22c55e"/>
        <rect x="206" y="70" width="52" height="22" rx="6" fill="#38bdf8"/>
        <rect x="206" y="98" width="52" height="22" rx="6" fill="#f5921d"/>
        <path d="M74 76H96M184 76H204" stroke="#ffffff" stroke-width="2" stroke-dasharray="3 3"/>
      </svg>`;

    case 'operating-system':
      return `<svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="280" height="156" fill="url(#g_${slug})"/>
        <defs><linearGradient id="g_${slug}" x1="0" y1="0" x2="280" y2="156" gradientUnits="userSpaceOnUse"><stop stop-color="#0f172a"/><stop offset="1" stop-color="#1e293b"/></linearGradient></defs>
        <rect x="40" y="38" width="80" height="80" rx="16" fill="#132238" stroke="#f5921d" stroke-width="2.5"/>
        <text x="80" y="84" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="22" font-weight="900">CPU</text>
        <path d="M60 26V38M80 26V38M100 26V38M60 118V130M80 118V130M100 118V130" stroke="#60a5fa" stroke-width="3" stroke-linecap="round"/>
        <rect x="144" y="36" width="104" height="22" rx="7" fill="#1d5ba7"/>
        <text x="196" y="51" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="10.5" font-weight="800">THREADS</text>
        <rect x="144" y="67" width="104" height="22" rx="7" fill="#f5921d"/>
        <text x="196" y="82" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="10.5" font-weight="800">MEMORY</text>
        <rect x="144" y="98" width="104" height="22" rx="7" fill="#22c55e"/>
        <text x="196" y="113" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="10.5" font-weight="800">DEADLOCK</text>
      </svg>`;

    case 'low-level-design-lld':
      return `<svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="280" height="156" fill="url(#g_${slug})"/>
        <defs><linearGradient id="g_${slug}" x1="0" y1="0" x2="280" y2="156" gradientUnits="userSpaceOnUse"><stop stop-color="#0f172a"/><stop offset="1" stop-color="#172554"/></linearGradient></defs>
        <rect x="26" y="34" width="66" height="88" rx="12" fill="#f5921d"/>
        <text x="59" y="83" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="16" font-weight="900">LLD</text>
        <path d="M96 56H128M96 78H128M96 100H128" stroke="#60a5fa" stroke-width="2.5" stroke-linecap="round"/>
        <rect x="132" y="34" width="122" height="26" rx="8" fill="#1e293b" stroke="#60a5fa" stroke-width="1.5"/>
        <text x="193" y="51" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="11" font-weight="700">SOLID Principles</text>
        <rect x="132" y="66" width="122" height="26" rx="8" fill="#1e293b" stroke="#f5921d" stroke-width="1.5"/>
        <text x="193" y="83" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="11" font-weight="700">Design Patterns</text>
        <rect x="132" y="98" width="122" height="26" rx="8" fill="#1e293b" stroke="#22c55e" stroke-width="1.5"/>
        <text x="193" y="115" text-anchor="middle" fill="#ffffff" font-family="Roboto,sans-serif" font-size="11" font-weight="700">Machine Coding</text>
      </svg>`;

    default:
      return `<svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="280" height="156" fill="#0f172a"/>
        <rect x="38" y="30" width="204" height="96" rx="14" fill="#172554" stroke="#3b82f6" stroke-opacity="0.45" stroke-width="1.5"/>
        <rect x="58" y="52" width="90" height="12" rx="6" fill="#f5921d"/>
        <rect x="58" y="76" width="160" height="10" rx="5" fill="#94a3b8" fill-opacity="0.5"/>
        <rect x="58" y="96" width="120" height="10" rx="5" fill="#60a5fa" fill-opacity="0.7"/>
      </svg>`;
  }
};

const getCardCountLabel = (cat) => {
  const itemCount = Number(cat.itemCount) || 0;
  const totalProblems = Number(cat.totalProblems) || 0;
  const totalAptitude = Number(cat.totalAptitude) || 0;

  if (cat.slug === 'company-aptitude' && itemCount > 1) return `${itemCount} companies`;
  if (itemCount > 1) return `${itemCount} sheets`;
  if (totalProblems > 0) return `${totalProblems} problems`;
  if (totalAptitude > 0) return `${totalAptitude} PYQs`;
  return 'Study guide';
};

const getCardDesc = (cat) => {
  if (SHORT_DESCRIPTIONS[cat.slug]) return SHORT_DESCRIPTIONS[cat.slug];
  const raw = String(cat.intro || cat.seoDescription || '').trim();
  if (!raw) return 'Curated interview preparation sheet and study notes.';
  return raw.length > 78 ? `${raw.slice(0, 75).trim()}...` : raw;
};

const renderPrepCatalogHtml = (categories = [], groups = []) => {
  const grouped = new Map();
  for (const cat of categories) {
    const gName = cat.group || 'Sheets';
    if (!grouped.has(gName)) grouped.set(gName, []);
    grouped.get(gName).push(cat);
  }

  const preferredOrder =
    Array.isArray(groups) && groups.length
      ? groups.map((g) => g.name)
      : ['Sheets', 'Core CS & AI', 'System Design', 'Other'];

  const orderedSections = [];
  for (const name of preferredOrder) {
    if (grouped.has(name) && grouped.get(name).length) {
      orderedSections.push({ name, items: grouped.get(name) });
      grouped.delete(name);
    }
  }
  for (const [name, items] of grouped.entries()) {
    if (items.length) orderedSections.push({ name, items });
  }

  const sectionsHtml = orderedSections
    .map((sec) => {
      const meta = GROUP_META[sec.name] || {
        title: sec.name,
        subtitle: 'Curated interview practice sheets and study guides'
      };
      const cardsHtml = sec.items
        .map((cat) => {
          const title = CARD_TITLES[cat.slug] || cat.name;
          const desc = getCardDesc(cat);
          const countLabel = getCardCountLabel(cat);
          return `
            <a href="/prep?category=${encodeURIComponent(cat.slug)}" class="tu-cat-card">
              <div class="tu-cat-art">${getCardArtwork(cat.slug)}</div>
              <div class="tu-cat-body">
                <h3 class="tu-cat-title">${escapeHtml(title)}</h3>
                <p class="tu-cat-desc">${escapeHtml(desc)}</p>
                <div class="tu-cat-foot">
                  <span class="tu-cat-count">${escapeHtml(countLabel)}</span>
                  <span class="tu-cat-cta">Start free &rarr;</span>
                </div>
              </div>
            </a>`;
        })
        .join('');

      return `
        <section class="tu-cat-section">
          <div class="tu-cat-sec-head">
            <h2>${escapeHtml(meta.title)}</h2>
            <p>${escapeHtml(meta.subtitle)}</p>
          </div>
          <div class="tu-cat-grid">${cardsHtml}</div>
        </section>`;
    })
    .join('');

  return `
    <header class="tu-cat-hero">
      <h1 class="tu-cat-h1">All Prep</h1>
      <p class="tu-cat-sub">Pick one and start free.</p>
    </header>
    ${sectionsHtml}`;
};

module.exports = { renderPrepCatalogHtml };
