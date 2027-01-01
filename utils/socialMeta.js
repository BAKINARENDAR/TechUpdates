const BASE_URL = 'https://techupdates.me';
const OG_IMAGE_URL = `${BASE_URL}/images/og-preview.png?v=1`;

const escapeAttr = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const decodeBasic = (str) =>
  String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();

const extractAttr = (html, rx) => {
  const m = html.match(rx);
  return m ? decodeBasic(m[1]) : '';
};

const ROUTE_DEFAULTS = {
  '/': {
    title: 'Tech Jobs & Internships | TechUpdates',
    description:
      'Find verified tech jobs, software internships, company-wise DSA & Aptitude PYQs, OA questions, and placement timelines in India.'
  },
  '/prep': {
    title: 'Company-Wise DSA & Aptitude Prep Hub | TechUpdates',
    description:
      'Practice company-wise DSA sheets, pattern-wise coding problems, aptitude PYQs with step-by-step solutions, and core CS guides.'
  },
  '/oa': {
    title: 'Company-Wise Online Assessment (OA) Questions | TechUpdates',
    description:
      'Curated company-wise Online Assessment coding questions from recent placement drives and hiring challenges.'
  },
  '/experiences': {
    title: 'Company-Wise Interview Experiences | TechUpdates',
    description:
      'Read real round-by-round software engineering interview experiences, questions asked, and preparation tips.'
  },
  '/calendar': {
    title: 'Internship & Placement Calendar 2027–2028 | TechUpdates',
    description:
      'Month-by-month off-campus internship and placement calendar for 2027, 2028, and 2029 engineering batches in India.'
  },
  '/blog': {
    title: 'Tech Placement Guides & Career Blog | TechUpdates',
    description:
      'Practical placement prep guides, off-campus hiring timelines, and engineering career notes on TechUpdates.'
  }
};

module.exports = function socialMetaMiddleware(req, res, next) {
  if (req.method !== 'GET' || /^\/(?:api|admin|signin)/i.test(req.path)) {
    return next();
  }

  const origSend = res.send.bind(res);

  res.send = (body) => {
    if (typeof body !== 'string' || !body.includes('</head>')) {
      return origSend(body);
    }

    const cleanPath = req.path === '/index.html' ? '/' : req.path;
    const defaults = ROUTE_DEFAULTS[cleanPath] || ROUTE_DEFAULTS['/'];

    const existingOgTitle = extractAttr(body, /<meta\s+property=["']og:title["'][^>]*content=["']([^"']+)["']/i);
    const existingTitle = extractAttr(body, /<title>([\s\S]*?)<\/title>/i);
    const existingOgDesc = extractAttr(body, /<meta\s+property=["']og:description["'][^>]*content=["']([^"']+)["']/i);
    const existingDesc = extractAttr(body, /<meta\s+name=["']description["'][^>]*content=["']([^"']+)["']/i);
    const existingOgUrl = extractAttr(body, /<meta\s+property=["']og:url["'][^>]*content=["']([^"']+)["']/i);
    const existingOgType = extractAttr(body, /<meta\s+property=["']og:type["'][^>]*content=["']([^"']+)["']/i);

    const title = cleanPath === '/' ? defaults.title : existingOgTitle || existingTitle || defaults.title;
    const description =
      cleanPath === '/' ? defaults.description : existingOgDesc || existingDesc || defaults.description;
    const url = existingOgUrl || `${BASE_URL}${cleanPath === '/' ? '/' : cleanPath}`;
    const type = existingOgType || (cleanPath.split('/').filter(Boolean).length > 1 ? 'article' : 'website');

    let updated = body
      .replace(
        /<meta\s+property=["']og:(?:type|site_name|title|description|url|image|image:secure_url|image:type|image:width|image:height|image:alt)["'][^>]*>\s*/gi,
        ''
      )
      .replace(/<meta\s+name=["']twitter:(?:card|title|description|image)["'][^>]*>\s*/gi, '');

    const hasMetaDesc = /<meta\s+name=["']description["']/i.test(updated);

    const metaBlock = `${!hasMetaDesc ? `\n  <meta name="description" content="${escapeAttr(description)}" />` : ''}
  <meta property="og:type" content="${escapeAttr(type)}" />
  <meta property="og:site_name" content="TechUpdates" />
  <meta property="og:title" content="${escapeAttr(title)}" />
  <meta property="og:description" content="${escapeAttr(description)}" />
  <meta property="og:url" content="${escapeAttr(url)}" />
  <meta property="og:image" content="${OG_IMAGE_URL}" />
  <meta property="og:image:secure_url" content="${OG_IMAGE_URL}" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escapeAttr(title)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeAttr(title)}" />
  <meta name="twitter:description" content="${escapeAttr(description)}" />
  <meta name="twitter:image" content="${OG_IMAGE_URL}" />
</head>`;

    updated = updated.replace('</head>', () => metaBlock);
    return origSend(updated);
  };

  next();
};
