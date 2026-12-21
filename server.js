require('dotenv').config();
const express = require('express');
const compression = require('compression');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const jobRoutes = require('./routes/jobRoutes');
const prepRoutes = require('./routes/prepRoutes');
const oaRoutes = require('./routes/oaRoutes');
const experienceRoutes = require('./routes/experienceRoutes');
const Job = require('./models/Job');
const PrepItem = require('./models/PrepItem');
const PrepCategory = require('./models/PrepCategory');
const authRoutes = require('./routes/authRoutes');
const adminAgentRoutes = require('./routes/adminAgentRoutes');

const OAQuestion = require('./models/OAQuestion');
const InterviewExperience = require('./models/InterviewExperience');
const { resolveCompanyFavicon } = require('./utils/companyLogo');
const BLOG_POSTS = require('./data/blogPosts');
const BlogPost = require('./models/BlogPost');
const getAllBlogPosts = async () => {
  try {
    const docs = await BlogPost.find().sort({ order: 1, createdAt: -1 }).lean();
    if (docs.length) {
      return docs.map((d) => ({ ...d, updatedAt: d.updatedAtDate || d.publishedAt }));
    }
  } catch {}
  return BLOG_POSTS;
};

const app = express();
const BASE_URL = 'https://techupdates.me';

const INDEX_JOB_PAGES = process.env.INDEX_JOB_PAGES === 'true';
const INDEX_OA_HUB = process.env.INDEX_OA_HUB === 'true';
const INDEX_EXPERIENCES = process.env.INDEX_EXPERIENCES !== 'false';

connectDB();

app.set('trust proxy', 1);
app.use(compression());
app.use('/api/auth', authRoutes);
app.use('/api/admin-agent', adminAgentRoutes);
app.use(express.json({ limit: '15mb' }));

// Enforce HSTS and redirect www.techupdates.me -> techupdates.me
app.use((req, res, next) => {
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  if (req.hostname === 'www.techupdates.me') {
    return res.redirect(301, `${BASE_URL}${req.originalUrl}`);
  }
  next();
});

app.use(express.urlencoded({ extended: true, limit: '512kb' }));

const CYCLE_YEAR_PATTERN =
  '(?:\\{\\{YEAR\\}\\}|\\b20\\d{2}\\s*[–—\\-/]\\s*(?:20)?\\d{2}\\b(?![–—\\-/]\\d))';

const stripCycleYears = (text = '') => {
  const str = String(text || '');
  if (!str) return '';
  return str
    .replace(
      new RegExp(
        `\\s*[\\(\\[]\\s*(?:for\\s+(?:the\\s+)?)?${CYCLE_YEAR_PATTERN}(?:\\s+(?:cycle|season|batch|drive|placements?))?\\s*[\\)\\]]`,
        'gi'
      ),
      ''
    )
    .replace(
      new RegExp(
        `\\s*\\b(?:for|in|of)\\s+(?:the\\s+)?${CYCLE_YEAR_PATTERN}(?=\\s*(?:$|[|•–—\\-:,.;]))`,
        'gi'
      ),
      ''
    )
    .replace(new RegExp(`\\s*${CYCLE_YEAR_PATTERN}`, 'gi'), '')
    .replace(/\s+([|•–—\-])\s+\1+(?=\s|$)/g, ' $1')
    .replace(/\s*\|\s*(?=\|)/g, '')
    .replace(/\s*[–—\-:|•]\s*$/g, '')
    .replace(/^\s*[–—\-:|•]\s*/g, '')
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
};

const toSimpleSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);

const hasPublishedExpArticle = (exp) =>
  Array.isArray(exp?.links) &&
  exp.links.some((l) => l && l.status !== 'pending' && String(l.content || '').trim().length > 0);

const DEFAULT_PREP_CATEGORIES = [
  { name: 'Company Wise DSA', slug: 'company-dsa', group: 'Sheets', order: 1 },
  { name: 'DSA Pattern Wise', slug: 'dsa-pattern-wise', group: 'Sheets', order: 2 }
];

const getPrepCategories = async () => {
  let categories = await PrepCategory.find().sort({ order: 1, createdAt: 1 }).lean();
  if (!categories.length) {
    await PrepCategory.insertMany(DEFAULT_PREP_CATEGORIES, { ordered: false }).catch(() => {});
    categories = await PrepCategory.find().sort({ order: 1, createdAt: 1 }).lean();
  }
  const source = categories.length ? categories : DEFAULT_PREP_CATEGORIES;
  return source.map((cat) => ({
    ...cat,
    name: stripCycleYears(cat.name),
    h1: stripCycleYears(cat.h1),
    intro: stripCycleYears(cat.intro),
    seoTitle: stripCycleYears(cat.seoTitle),
    seoDescription: stripCycleYears(cat.seoDescription),
    ogTitle: stripCycleYears(cat.ogTitle),
    ogDescription: stripCycleYears(cat.ogDescription)
  }));
};

const safeInlineJson = (obj) =>
  JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const createJobSlug = (job) => {
  const raw = `${job.company || ''} ${job.title || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return raw ? `${raw}-${job._id}` : String(job._id);
};

const extractIdFromSlug = (slug) => {
  const match = String(slug || '').match(/([a-f0-9]{24})$/i);
  return match ? match[1] : null;
};

const escapeXml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const escapeHtml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const setRobotsMeta = (html, content) => {
  const cleaned = String(html || '').replace(/<meta\s+name=["']robots["'][^>]*>\s*/gi, '');
  return cleaned.replace('</head>', () => `  <meta name="robots" content="${escapeHtml(content)}" />\n</head>`);
};

const BLOG_ARROW_RIGHT =
  '<svg class="inline-arrow-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>';

const formatAccentHeadingHtml = (text) => {
  const clean = String(text || '').trim();
  if (!clean) return '';
  const dashMatch = clean.match(/^(.+?\s+[–—-]\s+)(.+)$/);
  if (dashMatch) {
    return `${escapeHtml(dashMatch[1])}<span>${escapeHtml(dashMatch[2])}</span>`;
  }
  const words = clean.split(/\s+/);
  if (words.length < 2) return escapeHtml(clean);
  const splitAt = Math.floor(words.length / 2);
  return `${escapeHtml(words.slice(0, splitAt).join(' '))} <span>${escapeHtml(words.slice(splitAt).join(' '))}</span>`;
};

const JOB_SKILL_MATCHERS = [
  ['Python', /\bpython\b/i],
  ['Java', /\bjava\b(?!script)/i],
  ['C++', /(?:^|[\s,/(])c\+\+(?:$|[\s,/.)])/i],
  ['JavaScript', /\b(?:javascript|js)\b/i],
  ['TypeScript', /\b(?:typescript|ts)\b/i],
  ['React', /\breact(?:\.?js)?\b/i],
  ['Node.js', /\bnode(?:\.?js)?\b/i],
  ['Next.js', /\bnext(?:\.?js)?\b/i],
  ['SQL', /\b(?:sql|mysql|postgresql|postgres)\b/i],
  ['MongoDB', /\bmongodb\b/i],
  ['AWS', /\baws\b/i],
  ['Docker', /\bdocker\b/i],
  ['Kubernetes', /\b(?:kubernetes|k8s)\b/i],
  ['Git', /\bgit\b/i],
  ['Go', /\bgolang\b/i],
  ['Spring Boot', /\bspring\s*boot\b/i],
  ['GenAI / ML', /\b(?:genai|llm|machine learning|deep learning|pytorch|tensorflow|nlp|\bai\b)\b/i],
  ['APIs', /\b(?:rest\s*api|graphql|apis?)\b/i],
  ['DSA', /\b(?:dsa|data structures|algorithms)\b/i],
  ['Cloud', /\b(?:gcp|azure|cloud)\b/i],
  ['Testing', /\b(?:selenium|qa|automation testing|manual testing)\b/i]
];

const formatJobRelativeAge = (dateStr) => {
  const ts = new Date(dateStr).getTime();
  if (isNaN(ts)) return 'New';
  const diffMs = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  return `${Math.floor(days / 30)}mo`;
};

const formatJobDescHtml = (text) => {
  const lines = String(text || '').split(/\r?\n/);
  const out = [];
  let inList = false;
  const closeList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };
  const HEADING_RX =
    /^(?:job\s*description|about\s*(?:the\s*)?(?:role|company|team|internship|job)|key\s*responsibilities|responsibilities|what\s*you(?:'ll|\s*will)\s*do|requirements|qualifications|basic\s*qualifications|preferred\s*qualifications|eligibility|skills(?:\s*required)?|perks|benefits|compensation|stipend|overview|how\s*to\s*apply)\s*:?$/i;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      closeList();
      continue;
    }
    if (HEADING_RX.test(line)) {
      closeList();
      out.push(`<h3 class="pane-desc-heading">${escapeHtml(line.replace(/:$/, ''))}</h3>`);
      continue;
    }
    if (/^[•\-*▪▸]\s+/.test(line)) {
      if (!inList) {
        out.push('<ul class="pane-desc-list">');
        inList = true;
      }
      out.push(`<li>${escapeHtml(line.replace(/^[•\-*▪▸]\s+/, ''))}</li>`);
      continue;
    }
    closeList();
    out.push(`<p class="pane-desc-p">${escapeHtml(line)}</p>`);
  }
  closeList();
  return out.join('');
};

const renderBlogCardsHtml = (posts) =>
  posts
    .map(
      (post) => `
      <a href="/blog/${escapeHtml(post.slug)}" class="tu-action-row">
        <div class="tu-action-row-left">
          <div>
            <div class="tu-action-title">${escapeHtml(post.title)}</div>
            <div class="tu-action-sub">${escapeHtml(post.category)} &middot; ${escapeHtml(post.readTime)} &middot; ${escapeHtml(post.displayDate)} &mdash; ${escapeHtml(post.summary)}</div>
          </div>
        </div>
        <span class="tu-action-arrow" aria-hidden="true">${BLOG_ARROW_RIGHT}</span>
      </a>`
    )
    .join('');

app.get(['/', '/index.html'], (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get(['/jobs', '/jobs.html'], (req, res) => {
  res.redirect(301, '/');
});

app.get(['/blog', '/blog.html'], async (req, res) => {
  try {
    const templatePath = path.join(__dirname, 'public', 'blog.html');
    const rawHtml = await fs.promises.readFile(templatePath, 'utf8');
    const html = rawHtml.replace(
      /<!-- SSR_BLOG_LIST_START -->[\s\S]*?<!-- SSR_BLOG_LIST_END -->/,
      () => `<!-- SSR_BLOG_LIST_START -->${renderBlogCardsHtml(BLOG_POSTS)}<!-- SSR_BLOG_LIST_END -->`
    );
    res.set('Cache-Control', 'no-cache');
    res.send(html);
  } catch (err) {
    console.error('GET /blog error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'blog.html'));
  }
});

app.get('/blog/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const post = BLOG_POSTS.find((p) => p.slug === slug);
    const templatePath = path.join(__dirname, 'public', 'blog-post.html');
    let html = await fs.promises.readFile(templatePath, 'utf8');

    if (!post) {
      html = setRobotsMeta(html, 'noindex');
      return res.status(404).set('X-Robots-Tag', 'noindex').set('Cache-Control', 'no-cache').send(html);
    }

    const canonicalUrl = `${BASE_URL}/blog/${post.slug}`;
    const pageTitle = `${post.title} | TechUpdates Blog`;
    const schemaObj = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title,
      description: post.description,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt || post.publishedAt,
      mainEntityOfPage: canonicalUrl,
      author: { '@type': 'Organization', name: 'TechUpdates', url: BASE_URL },
      publisher: {
        '@type': 'Organization',
        name: 'TechUpdates',
        logo: { '@type': 'ImageObject', url: `${BASE_URL}/images/logo2.png` }
      }
    };

    const seoTags = `
  <meta name="description" content="${escapeHtml(post.description)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="TechUpdates" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(post.description)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${BASE_URL}/images/logo2.png" />
  <script type="application/ld+json">${JSON.stringify(schemaObj).replace(/</g, '\\u003c')}</script>
</head>`;

    const sectionsHtml = post.sections
      .map((sec) => {
        const paras = (sec.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('');
        const list =
          Array.isArray(sec.bullets) && sec.bullets.length
            ? `<ul>${sec.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
            : '';
        const cta = sec.cta
          ? `<p style="margin-top:12px;"><a href="${escapeHtml(sec.cta.href)}" class="inline-arrow-link"><span>${escapeHtml(sec.cta.label)}</span>${BLOG_ARROW_RIGHT}</a></p>`
          : '';
        return `<section class="tu-doc-section" id="${escapeHtml(sec.id)}"><h2>${escapeHtml(sec.heading)}</h2>${paras}${list}${cta}</section>`;
      })
      .join('');

    const tocHtml = post.sections
      .map((sec) => `<a href="#${escapeHtml(sec.id)}">${escapeHtml(sec.heading)}</a>`)
      .join('');

    const morePosts = BLOG_POSTS.filter((p) => p.slug !== post.slug);
    const moreHtml = morePosts.length
      ? `<div style="margin-top:34px;padding-top:24px;border-top:1px solid var(--border);">
          <div class="tu-section-label">More articles</div>
          <div class="tu-row-stack" style="margin-bottom:0;">${renderBlogCardsHtml(morePosts)}</div>
        </div>`
      : '';

    const articleMarkup = `
      <nav class="tu-breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a><span>/</span><a href="/blog">Blog</a><span>/</span><span>${escapeHtml(post.category)}</span>
      </nav>
      <header class="tu-page-header">
        <h1>${escapeHtml(post.title)}</h1>
        <p class="tu-page-sub">${escapeHtml(post.summary)}</p>
        <p class="tu-page-meta">${escapeHtml(post.category)} &middot; ${escapeHtml(post.readTime)} &middot; Updated ${escapeHtml(post.displayDate)}</p>
      </header>
      <div class="tu-doc-grid">
        <article class="tu-doc-body">${sectionsHtml}</article>
        <aside class="tu-doc-toc" aria-label="On this page">
          <div class="tu-section-label">On this page</div>
          ${tocHtml}
        </aside>
      </div>
      ${moreHtml}`;

    html = html
      .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(pageTitle)}</title>`)
      .replace('</head>', () => seoTags)
      .replace(
        /<!-- SSR_BLOG_POST_START -->[\s\S]*?<!-- SSR_BLOG_POST_END -->/,
        () => `<!-- SSR_BLOG_POST_START -->${articleMarkup}<!-- SSR_BLOG_POST_END -->`
      );

    res.set('Cache-Control', 'no-cache');
    res.send(html);
  } catch (err) {
    console.error('GET /blog/:slug error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'blog-post.html'));
  }
});

app.get(['/terms', '/terms.html'], (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'public', 'terms.html'));
});

app.get(['/signin', '/signin.html'], (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.sendFile(path.join(__dirname, 'public', 'signin.html'));
});

app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '1d',
  etag: true,
  setHeaders: (res, filePath) => {
    if (/\.(html|js|css)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-cache');
    }
    const baseName = path.basename(filePath).toLowerCase();
    if (
      [
        'admin.html',
        'admin-categories.html',
        'admin-prep.html',
        'admin-experiences.html',
        'signin.html',
        'blog-post.html'
      ].includes(baseName)
    ) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    } else if (!INDEX_OA_HUB && ['oa.html', 'oa-detail.html'].includes(baseName)) {
      res.setHeader('X-Robots-Tag', 'noindex, follow');
    } else if (!INDEX_EXPERIENCES && ['experiences.html', 'experiences-detail.html'].includes(baseName)) {
      res.setHeader('X-Robots-Tag', 'noindex, follow');
    } else if (!INDEX_JOB_PAGES && baseName === 'job.html') {
      res.setHeader('X-Robots-Tag', 'noindex, follow');
    }
  }
}));

app.get('/api/logo/resolve', async (req, res) => {
  try {
    const company = String(req.query.company || '').trim();
    const applyLink = String(req.query.applyLink || '').trim();
    const result = await resolveCompanyFavicon(company, applyLink);
    res.json(result);
  } catch {
    res.status(500).json({ domain: '', logoUrl: '' });
  }
});

const cleanJobContent = (rawContent, applyLink = '') => {
  const normalizedApply = String(applyLink || '').trim().replace(/\/+$/, '').toLowerCase();
  const lines = String(rawContent || '').split(/\r?\n/);
  const result = [];
  let skipNextStandaloneUrl = false;

  const stripDecor = (line) =>
    line
      .replace(/^[\s\p{Emoji}\p{Extended_Pictographic}\uFE0F\u200D•▪▫▸►▻➤➢➔➜\-*#_=|>]+/gu, '')
      .replace(/\*/g, '')
      .trim();

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const cleaned = stripDecor(trimmed);

    if (!trimmed) {
      result.push('');
      continue;
    }

    if (skipNextStandaloneUrl && /^https?:\/\/\S+$/i.test(trimmed)) {
      skipNextStandaloneUrl = false;
      continue;
    }
    if (skipNextStandaloneUrl) {
      skipNextStandaloneUrl = false;
    }

    const lowerTrimmed = trimmed.replace(/\/+$/, '').toLowerCase();
    if (normalizedApply && lowerTrimmed.includes(normalizedApply)) {
      continue;
    }

    if (
      /^(?:apply(?:\s*now|\s*here|\s*link)?|direct\s*apply(?:\s*link)?|official\s*apply(?:\s*link)?|application\s*link|registration\s*link)\s*[:\-–—]?\s*(?:https?:\/\/\S+)?$/i.test(
        cleaned
      )
    ) {
      if (!/https?:\/\//i.test(cleaned)) {
        skipNextStandaloneUrl = true;
      }
      continue;
    }

    if (
      /^(?:join|follow|subscribe)\s+(?:techupdates|our\s+(?:whatsapp|telegram|youtube|linkedin|community))/i.test(
        cleaned
      ) ||
      /join\s+techupdates\s+for\s+more/i.test(cleaned)
    ) {
      continue;
    }

    if (
      /(?:whatsapp\.com\/channel|chat\.whatsapp\.com|t\.me\/techupdates|youtube\.com\/@techupdates|linkedin\.com\/in\/bakinarendar)/i.test(
        trimmed
      ) ||
      /^(?:whatsapp|telegram|youtube|linkedin)(?:\s*channel)?\s*[:\-–—]\s*https?:\/\//i.test(cleaned)
    ) {
      continue;
    }

    result.push(rawLine);
  }

  return result
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const getJobLogoAbsoluteUrl = (job) => {
  if (job.logoUrl) {
    return /^https?:\/\//i.test(job.logoUrl) ? job.logoUrl : `${BASE_URL}${job.logoUrl}`;
  }
  if (job.companyImage) {
    return `${BASE_URL}/api/jobs/${job._id}/image`;
  }
  return '';
};

const buildJobPostingSchema = (job, canonicalUrl, cleanContent) => {
  const created =
    job.createdAt ||
    (job._id && typeof job._id.getTimestamp === 'function' ? job._id.getTimestamp() : new Date());
  const postedDateObj = new Date(created);
  const validThroughObj = new Date(postedDateObj.getTime() + 45 * 86400000);

  const datePosted = postedDateObj.toISOString().split('T')[0];
  const validThrough = `${validThroughObj.toISOString().split('T')[0]}T23:59:59+05:30`;

  const htmlDescription = cleanContent
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('');

  const locationStr = String(job.location || 'India').trim();
  const isRemote = /\b(remote|work from home|wfh)\b/i.test(locationStr);
  const isIntern = /\bintern(ship)?\b/i.test(`${job.title} ${cleanContent}`);

  const primaryCity = locationStr
    .replace(/\(.*?\)/g, '')
    .split(/[,/|]+/)
    .map((s) => s.trim())
    .find((s) => s && !/^(remote|wfh|work from home|multiple locations?)$/i.test(s));

  const absLogo = getJobLogoAbsoluteUrl(job);

  const schema = {
    '@context': 'https://schema.org/',
    '@type': 'JobPosting',
    title: job.title,
    description: htmlDescription || `<p>${escapeHtml(job.title)} at ${escapeHtml(job.company)}</p>`,
    datePosted,
    validThrough,
    employmentType: isIntern ? 'INTERN' : 'FULL_TIME',
    directApply: false,
    url: canonicalUrl,
    hiringOrganization: {
      '@type': 'Organization',
      name: job.company,
      ...(absLogo ? { logo: absLogo } : {})
    }
  };

  if (primaryCity) {
    schema.jobLocation = {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: primaryCity,
        addressCountry: 'IN'
      }
    };
  }

  if (isRemote || !primaryCity) {
    schema.jobLocationType = 'TELECOMMUTE';
    schema.applicantLocationRequirements = {
      '@type': 'Country',
      name: 'India'
    };
  }

  return schema;
};

const renderJobPage = async (req, res, job) => {
  const templatePath = path.join(__dirname, 'public', 'job.html');
  let html = await fs.promises.readFile(templatePath, 'utf8');

  if (!job) {
    html = setRobotsMeta(html, 'noindex');
    res.status(404).set('X-Robots-Tag', 'noindex').set('Cache-Control', 'no-cache').send(html);
    return;
  }

  const slug = createJobSlug(job);
  const canonicalUrl = `${BASE_URL}/job/${slug}`;
  const cleanedContent = cleanJobContent(job.content, job.applyLink);
  const pageTitle = `${job.company} Hiring ${job.title} (${job.location || 'India'}) | TechUpdates`;
  const plainSnippet = cleanedContent.replace(/\s+/g, ' ').trim();
  const metaDesc = (
    plainSnippet ||
    `Apply for ${job.title} at ${job.company} (${job.location || 'India'}). Check eligibility, skills, and official apply link on TechUpdates.`
  ).slice(0, 158);
  const ogImage = getJobLogoAbsoluteUrl(job) || `${BASE_URL}/images/logo2.png`;

  const schemaJson = JSON.stringify(
    buildJobPostingSchema(job, canonicalUrl, cleanedContent)
  ).replace(/</g, '\\u003c');

  const seoHeadTags = `
  <meta name="description" content="${escapeHtml(metaDesc)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="TechUpdates" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(metaDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(metaDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
  <script type="application/ld+json">${schemaJson}</script>
</head>`;

  const postedDate = new Date(job.createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const allRecentJobs = await Job.find({})
    .select('_id title company location')
    .sort({ _id: -1 })
    .limit(120)
    .lean();

  const curIdx = allRecentJobs.findIndex((j) => String(j._id) === String(job._id));
  const neighborJobs = [];
  if (curIdx >= 0 && allRecentJobs.length > 1) {
    const prevJob = allRecentJobs[(curIdx + 1) % allRecentJobs.length];
    const nextJob = allRecentJobs[(curIdx - 1 + allRecentJobs.length) % allRecentJobs.length];
    if (prevJob && String(prevJob._id) !== String(job._id)) neighborJobs.push(prevJob);
    if (nextJob && String(nextJob._id) !== String(job._id) && String(nextJob._id) !== String(prevJob._id)) {
      neighborJobs.push(nextJob);
    }
  }

  const seenIds = new Set([String(job._id), ...neighborJobs.map((j) => String(j._id))]);
  const extraJobs = allRecentJobs.filter((j) => !seenIds.has(String(j._id))).slice(0, 6);
  const linkedJobs = [...neighborJobs, ...extraJobs];

  const relatedLinksHtml = linkedJobs.length
    ? `<div class="jd-related">
        <h2>More Latest Tech Jobs &amp; Prep Guides</h2>
        <ul>
          ${linkedJobs
            .map(
              (rj) =>
                `<li><a href="/job/${createJobSlug(rj)}">${escapeHtml(rj.company)} &mdash; ${escapeHtml(rj.title)} (${escapeHtml(rj.location || 'India')})</a></li>`
            )
            .join('')}
          <li><a href="/prep">Company Wise DSA &amp; Interview Prep Hub</a></li>
          <li><a href="/oa">Company-Wise Online Assessment (OA) Questions</a></li>
          <li><a href="/experiences">Company-Wise Interview Experiences</a></li>
        </ul>
      </div>`
    : '';

  const ssrLogoSrc = job.logoUrl || (job.companyImage ? `/api/jobs/${job._id}/image` : '');
  const initialChar = escapeHtml((job.company || 'T').charAt(0).toUpperCase());
  const ssrLogo = ssrLogoSrc
    ? `<img src="${escapeHtml(ssrLogoSrc)}" alt="${escapeHtml(job.company)}" onerror="this.parentElement.innerHTML='<span class=\\'jd-logo-fallback\\'>${initialChar}</span>'" />`
    : `<span class="jd-logo-fallback">${initialChar}</span>`;

  const combinedText = `${job.title || ''} ${job.location || ''} ${cleanedContent}`;
  const isIntern = /\b(intern|internship|trainee|apprentice)\b/i.test(
    `${job.title || ''} ${cleanedContent.slice(0, 260)}`
  );
  let workMode = '';
  if (/\b(remote|work from home|wfh)\b/i.test(combinedText)) workMode = 'Remote';
  else if (/\bhybrid\b/i.test(combinedText)) workMode = 'Hybrid';
  else if (/\b(on[\s-]?site|in[\s-]?office|office)\b/i.test(combinedText)) workMode = 'On-site';

  const skills = [];
  for (const [label, regex] of JOB_SKILL_MATCHERS) {
    if (regex.test(combinedText)) {
      skills.push(label);
      if (skills.length >= 6) break;
    }
  }

  const metaParts = [job.location || 'India'];
  if (workMode && !String(job.location || '').toLowerCase().includes(workMode.toLowerCase())) {
    metaParts.push(workMode);
  }
  metaParts.push(isIntern ? 'Internship' : 'Full-time');
  metaParts.push(`Posted ${formatJobRelativeAge(job.createdAt)} ago`);

  const skillsHtml = skills.length
    ? `<div class="jd-skills">${skills.map((s) => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('')}</div>`
    : '';

  const ssrDetailMarkup = `<div id="jobDetailContainer" class="detail-card">
      <div class="jd-topbar">
        <a href="/" class="jd-back-link">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
          <span>All roles</span>
        </a>
        <div class="jd-top-actions">
          <button type="button" class="jd-icon-btn" id="jdShareBtn" title="Copy job link" aria-label="Copy job link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
          </button>
        </div>
      </div>

      <div class="jd-content-inner">
        <div class="jd-head">
          <div class="jd-identity">
            <div class="jd-logo">${ssrLogo}</div>
            <div>
              <div class="jd-company">${escapeHtml(job.company)}</div>
              <h1 class="jd-title">${escapeHtml(job.title)}</h1>
            </div>
          </div>

          <div class="jd-desktop-cta">
            <a href="/prep?category=company-dsa" class="jd-btn-ghost">Practice DSA</a>
            <a id="applyNowBtn" href="${escapeHtml(job.applyLink)}" target="_blank" rel="nofollow noopener noreferrer" class="jd-btn-apply" data-track-apply="1">
              <span>Apply</span>${BLOG_ARROW_RIGHT}
            </a>
          </div>
        </div>

        <div class="jd-meta-line" title="Posted on ${escapeHtml(postedDate)}">
          ${metaParts.map((m) => `<span>${escapeHtml(m)}</span>`).join('<span>&middot;</span>')}
        </div>

        ${skillsHtml}

        <div class="jd-prep-banner">
          <div>
            <strong>Preparing for ${escapeHtml(job.company)}?</strong>
            <span>Practice company-wise DSA sheets &amp; OA questions.</span>
          </div>
          <div class="jd-prep-links">
            <a href="/prep"><span>DSA Hub</span>${BLOG_ARROW_RIGHT}</a>
            <a href="/oa"><span>OA</span>${BLOG_ARROW_RIGHT}</a>
          </div>
        </div>

        <div class="jd-body">
          ${formatJobDescHtml(cleanedContent)}
        </div>

        <a href="https://whatsapp.com/channel/0029VbEJ93iIN9if0LgnBk3N" target="_blank" rel="noopener noreferrer" class="jd-whatsapp-row">
          <div class="jd-whatsapp-left">
            <span class="jd-whatsapp-icon"><img src="/images/whatsapp.png" alt="WhatsApp" /></span>
            <div>
              <strong>WhatsApp Job Alerts</strong>
              <span class="jd-wa-sub">Daily verified tech internships &amp; off-campus drives</span>
            </div>
          </div>
          <span class="jd-whatsapp-cta"><span>Join Channel</span>${BLOG_ARROW_RIGHT}</span>
        </a>

        ${relatedLinksHtml}
      </div>

      <div class="jd-mobile-sticky-bar">
        <a href="/prep?category=company-dsa" class="jd-btn-ghost">Practice DSA</a>
        <a href="${escapeHtml(job.applyLink)}" target="_blank" rel="nofollow noopener noreferrer" class="jd-btn-apply" data-track-apply="1">
          <span>Apply</span>${BLOG_ARROW_RIGHT}
        </a>
      </div>
    </div>`;

  const jobInitialScript = `<script>window.__JOB_DETAIL__ = ${safeInlineJson({
    _id: String(job._id),
    title: job.title,
    company: job.company,
    applyLink: job.applyLink
  })};</script>`;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(pageTitle)}</title>`);
  html = html.replace('</head>', () => seoHeadTags);
  html = html.replace(
    /<!-- SSR_JOB_DETAIL_START -->[\s\S]*?<!-- SSR_JOB_DETAIL_END -->/,
    () => `<!-- SSR_JOB_DETAIL_START -->${ssrDetailMarkup}<!-- SSR_JOB_DETAIL_END -->`
  );
  html = html.replace('<!-- JOB_DETAIL_DATA -->', () => jobInitialScript);

  if (!INDEX_JOB_PAGES) {
    html = setRobotsMeta(html, 'noindex, follow');
    res.set('X-Robots-Tag', 'noindex, follow');
  }

  res.set('Cache-Control', 'no-cache');
  res.send(html);
};

const renderPrepDetailPage = async (req, res, item, categories, matchingJobs = [], allPrepLinks = []) => {
  const templatePath = path.join(__dirname, 'public', 'prep-detail.html');
  let html = await fs.promises.readFile(templatePath, 'utf8');

  if (!item) {
    const initialScript = `<script>window.__PREP_INITIAL_DATA__ = ${safeInlineJson({
      categories,
      item: null,
      notFound: true
    })};</script>`;
    html = setRobotsMeta(html, 'noindex');
    html = html.replace('<!-- PREP_INITIAL_DATA -->', () => initialScript);
    res.status(404).set('X-Robots-Tag', 'noindex').set('Cache-Control', 'no-cache').send(html);
    return;
  }

  const cleanTitle = stripCycleYears(item.title);
  const cleanSummary = stripCycleYears(item.summary || '');
  const canonicalUrl = `${BASE_URL}/prep/${item.slug}`;
  const pageTitle = `${cleanTitle} | TechUpdates Prep Hub`;
  const metaDesc = (
    cleanSummary ||
    `Practice ${cleanTitle} with curated interview questions, topic breakdown, and study notes on TechUpdates.`
  ).slice(0, 158);

  const schemaObj = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: cleanTitle,
    description: metaDesc,
    url: canonicalUrl,
    datePublished: new Date(item.createdAt || Date.now()).toISOString(),
    dateModified: new Date(item.updatedAt || item.createdAt || Date.now()).toISOString(),
    publisher: {
      '@type': 'Organization',
      name: 'TechUpdates',
      logo: { '@type': 'ImageObject', url: `${BASE_URL}/images/logo2.png` }
    }
  };

  const seoHeadTags = `
  <meta name="description" content="${escapeHtml(metaDesc)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="TechUpdates" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(metaDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${BASE_URL}/images/logo2.png" />
  <script type="application/ld+json">${JSON.stringify(schemaObj).replace(/</g, '\\u003c')}</script>
</head>`;

  const ssrProblems = Array.isArray(item.problems) && item.problems.length
    ? `<ul>${item.problems
        .map(
          (p) =>
            `<li><strong>${escapeHtml(p.title)}</strong> (${escapeHtml(p.difficulty)} - ${escapeHtml(p.topic)})</li>`
        )
        .join('')}</ul>`
    : '';

  const ssrGuide = item.content
    ? `<div class="prep-guide-ssr">${escapeHtml(item.content).replace(/\n/g, '<br>')}</div>`
    : '';

  const relatedPrepNav = allPrepLinks.length
    ? `<nav aria-label="More Prep Sheets & Study Guides" style="margin-top:24px;">
        <h2>More Prep Sheets &amp; Study Guides</h2>
        <ul>
          ${allPrepLinks
            .filter((p) => p.slug !== item.slug)
            .map((p) => `<li><a href="/prep/${escapeHtml(p.slug)}">${escapeHtml(stripCycleYears(p.title))}</a></li>`)
            .join('')}
        </ul>
      </nav>`
    : '';

  const ssrBody = `
    <article class="prep-ssr-preview">
      <h1>${escapeHtml(cleanTitle)}</h1>
      <p>${escapeHtml(cleanSummary)}</p>
      ${ssrProblems}
      ${ssrGuide}
      ${relatedPrepNav}
    </article>`;

  const hydratedItem = {
    ...item,
    title: cleanTitle,
    summary: cleanSummary,
    logoUrl: item.logoUrl || (item.companyName ? `/api/prep/${item._id}/logo` : ''),
    matchingJobs
  };

  const initialScript = `<script>window.__PREP_INITIAL_DATA__ = ${safeInlineJson({
    categories,
    item: hydratedItem
  })};</script>`;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(pageTitle)}</title>`);
  html = html.replace('</head>', () => seoHeadTags);
  html = html.replace(
    /<!-- SSR_PREP_START -->[\s\S]*?<!-- SSR_PREP_END -->/,
    () => `<!-- SSR_PREP_START -->${ssrBody}<!-- SSR_PREP_END -->`
  );
  html = html.replace('<!-- PREP_INITIAL_DATA -->', () => initialScript);

  res.set('Cache-Control', 'no-cache');
  res.send(html);
};

app.get('/favicon.ico', (req, res) => {
  res.redirect(301, '/images/logo2.png?v=3');
});

app.get('/llms.txt', async (req, res) => {
  try {
    const [cats, items, oaItems, expItems] = await Promise.all([
      getPrepCategories(),
      PrepItem.find({}, 'title slug category').sort({ order: 1, createdAt: -1 }).limit(120).lean(),
      OAQuestion.find({}, 'title slug company').sort({ company: 1 }).limit(100).lean(),
      InterviewExperience.find({}, 'title slug company links.status links.content').sort({ company: 1 }).limit(100).lean()
    ]);

    const catLines = cats.map(
      (c) => `- [${c.name}](${BASE_URL}${c.slug === 'company-dsa' ? '/prep' : `/prep?category=${c.slug}`})`
    );
    const itemLines = items.map((i) => `- [${stripCycleYears(i.title)}](${BASE_URL}/prep/${i.slug})`);
    const oaLines = oaItems.map((o) => `- [${stripCycleYears(o.title)}](${BASE_URL}/oa/${o.slug})`);
    const expLines = expItems
      .filter((e) => hasPublishedExpArticle(e))
      .map((e) => `- [${stripCycleYears(e.title)}](${BASE_URL}/experiences/${e.slug})`);

    const body = [
      '# TechUpdates',
      '> Verified software engineering jobs, internships, company-wise DSA sheets, Online Assessment questions, and original Interview Experiences.',
      '',
      '## Main Sections',
      `- [Live Tech Jobs](${BASE_URL}/)`,
      `- [Blog & Placement Guide](${BASE_URL}/blog)`,
      `- [Prep & DSA Hub](${BASE_URL}/prep)`,
      `- [Company-Wise Online Assessment Questions](${BASE_URL}/oa)`,
      `- [Company-Wise Interview Experiences](${BASE_URL}/experiences)`,
      '',
      '## Prep Categories',
      ...catLines,
      '',
      '## Study Guides & Sheets',
      ...itemLines,
      '',
      '## Online Assessment Questions',
      ...oaLines,
      '',
      '## Interview Experiences',
      ...expLines
    ].join('\n');

    res.set('Content-Type', 'text/plain; charset=utf-8');
    res.set('Cache-Control', 'no-cache');
    res.send(body);
  } catch (err) {
    console.error('GET /llms.txt error:', err);
    res.status(500).send('Error generating llms.txt');
  }
});

app.get('/sitemap.xml', async (req, res) => {
  try {
    const staticPages = [
      '/',
      '/blog',
      '/prep',
      '/about.html',
      '/contact.html',
      '/privacy.html'
    ];

    if (fs.existsSync(path.join(__dirname, 'public', 'terms.html'))) {
      staticPages.push('/terms.html');
    }

    if (INDEX_OA_HUB) {
      staticPages.push('/oa');
    }

    const [jobs, prepItems, prepCategories, oaItems, expItems] = await Promise.all([
      INDEX_JOB_PAGES
        ? Job.find({}, '_id title company updatedAt createdAt').sort({ _id: -1 }).limit(35000).lean()
        : Promise.resolve([]),
      PrepItem.find({}, 'slug updatedAt createdAt').sort({ order: 1, _id: -1 }).limit(9000).lean(),
      PrepCategory.find({}, 'slug updatedAt').sort({ order: 1, createdAt: 1 }).lean(),
      INDEX_OA_HUB
        ? OAQuestion.find({}, 'slug updatedAt createdAt').sort({ company: 1 }).limit(3000).lean()
        : Promise.resolve([]),
      INDEX_EXPERIENCES
        ? InterviewExperience.find({}, 'slug links.status links.content updatedAt createdAt').sort({ company: 1 }).limit(3000).lean()
        : Promise.resolve([])
    ]);

    const publishedExpHubs = expItems.filter((exp) => hasPublishedExpArticle(exp));
    if (INDEX_EXPERIENCES && publishedExpHubs.length > 0) {
      staticPages.push('/experiences');
    }

    const formatUrlEntry = (locUrl, rawDate) => {
      const parsed = rawDate ? new Date(rawDate) : null;
      const lastmod =
        parsed && !isNaN(parsed.getTime())
          ? `\n    <lastmod>${parsed.toISOString().split('T')[0]}</lastmod>`
          : '';
      return `  <url>\n    <loc>${escapeXml(locUrl)}</loc>${lastmod}\n  </url>`;
    };

    const staticUrls = staticPages.map((page) => formatUrlEntry(`${BASE_URL}${page}`, null));

    const blogUrls = BLOG_POSTS.map((post) =>
      formatUrlEntry(`${BASE_URL}/blog/${post.slug}`, post.updatedAt || post.publishedAt)
    );

    const categoryUrls = prepCategories
      .filter((cat) => cat.slug && cat.slug !== 'company-dsa')
      .map((cat) =>
        formatUrlEntry(`${BASE_URL}/prep?category=${encodeURIComponent(cat.slug)}`, cat.updatedAt)
      );

    const prepUrls = prepItems.map((item) =>
      formatUrlEntry(`${BASE_URL}/prep/${item.slug}`, item.updatedAt || item.createdAt)
    );

    const oaUrls = oaItems.map((oa) =>
      formatUrlEntry(`${BASE_URL}/oa/${oa.slug}`, oa.updatedAt || oa.createdAt)
    );

    const expUrls = publishedExpHubs.map((exp) =>
      formatUrlEntry(`${BASE_URL}/experiences/${exp.slug}`, exp.updatedAt || exp.createdAt)
    );

    const jobUrls = jobs.map((job) => {
      const rawDate =
        job.updatedAt ||
        job.createdAt ||
        (job._id && typeof job._id.getTimestamp === 'function' ? job._id.getTimestamp() : null);
      return formatUrlEntry(`${BASE_URL}/job/${createJobSlug(job)}`, rawDate);
    });

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
      ...staticUrls,
      ...blogUrls,
      ...categoryUrls,
      ...prepUrls,
      ...oaUrls,
      ...expUrls,
      ...jobUrls
    ].join('\n')}\n</urlset>`;

    res.set('Content-Type', 'application/xml; charset=utf-8');
    res.set('Cache-Control', 'no-cache');
    res.send(xml);
  } catch (err) {
    console.error('Sitemap generation error:', err);
    res.status(500).send('Error generating sitemap');
  }
});

app.use('/api/jobs', jobRoutes);
app.use('/api/prep', prepRoutes);
app.use('/api/oa', oaRoutes);
app.use('/api/experiences', experienceRoutes);

app.get(['/admin', '/admin.html'], (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/prep', async (req, res) => {
  try {
    const templatePath = path.join(__dirname, 'public', 'prep.html');
    const [rawHtml, categories, items, activeJobCompanies] = await Promise.all([
      fs.promises.readFile(templatePath, 'utf8'),
      getPrepCategories(),
      PrepItem.find(
        {},
        'title slug category itemType companyName logoUrl summary problems.pid order views updatedAt createdAt'
      )
        .sort({ order: 1, createdAt: -1 })
        .limit(300)
        .lean(),
      Job.distinct('company')
    ]);

    const requestedCat = String(req.query.category || 'company-dsa').trim().toLowerCase();
    const activeCatObj =
      requestedCat === 'all'
        ? null
        : categories.find((c) => c.slug === requestedCat) || categories[0] || null;

    const ssrH1 = activeCatObj ? activeCatObj.h1 || activeCatObj.name : 'All Prep Sheets';
    const ssrIntro = activeCatObj ? activeCatObj.intro || '' : '';
    const ssrTitle = activeCatObj
      ? activeCatObj.seoTitle || `${activeCatObj.name} | TechUpdates`
      : 'Prep Hub | TechUpdates';
    const ssrDesc = activeCatObj
      ? activeCatObj.seoDescription || `${activeCatObj.name} | TechUpdates`
      : 'TechUpdates Prep Hub';
    const ssrCanonical = activeCatObj
      ? activeCatObj.seoCanonical ||
        (activeCatObj.slug === 'company-dsa'
          ? `${BASE_URL}/prep`
          : `${BASE_URL}/prep?category=${encodeURIComponent(activeCatObj.slug)}`)
      : `${BASE_URL}/prep?category=all`;
    const ssrOgTitle = (activeCatObj && activeCatObj.ogTitle) || ssrTitle;
    const ssrOgDesc = (activeCatObj && activeCatObj.ogDescription) || ssrDesc;
    const ssrOgImage = (activeCatObj && activeCatObj.ogImage) || `${BASE_URL}/images/logo2.png`;

    const normalizedActive = activeJobCompanies
      .map((c) => String(c || '').trim().toLowerCase())
      .filter(Boolean);

    const formattedItems = items.map((item) => {
      const comp = String(item.companyName || '').trim().toLowerCase();
      const isHiring =
        Boolean(comp) &&
        normalizedActive.some((jc) => jc === comp || jc.includes(comp) || comp.includes(jc));
      const problems = Array.isArray(item.problems) ? item.problems : [];
      const problemIds = problems.map((p) => p.pid);
      return {
        _id: item._id,
        title: stripCycleYears(item.title),
        slug: item.slug,
        category: item.category,
        itemType: item.itemType,
        companyName: item.companyName,
        logoUrl: item.logoUrl || (item.companyName ? `/api/prep/${item._id}/logo` : ''),
        summary: stripCycleYears(item.summary),
        order: item.order,
        views: item.views || 0,
        problemCount: problemIds.length,
        problemIds,
        isHiring,
        updatedAt: item.updatedAt,
        createdAt: item.createdAt
      };
    });

    const visibleItems =
      requestedCat === 'all' || !activeCatObj
        ? formattedItems
        : formattedItems.filter((item) => item.category === activeCatObj.slug);

    let singleItem = null;
    if (requestedCat !== 'all' && activeCatObj && visibleItems.length === 1) {
      const foundSingle = await PrepItem.findOne({ slug: visibleItems[0].slug }).lean();
      if (foundSingle) {
        singleItem = {
          ...foundSingle,
          title: stripCycleYears(foundSingle.title),
          summary: stripCycleYears(foundSingle.summary)
        };
      }
    }

    const categoryNavLinks = categories
      .map((c) => {
        const href = c.slug === 'company-dsa' ? '/prep' : `/prep?category=${encodeURIComponent(c.slug)}`;
        return `<a href="${href}">${escapeHtml(c.name)}</a>`;
      })
      .join(' | ');

    let ssrLinks = `<nav aria-label="Prep Categories" style="margin-bottom:14px;">${categoryNavLinks}</nav>` +
      formattedItems
        .map(
          (item) =>
            `<a href="/prep/${escapeHtml(item.slug)}" class="prep-card"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.summary || '')}</p></a>`
        )
        .join('');

    if (singleItem) {
      if (Array.isArray(singleItem.problems) && singleItem.problems.length) {
        const ssrList = singleItem.problems
          .map(
            (p) =>
              `<li><strong>${escapeHtml(p.title)}</strong> (${escapeHtml(p.difficulty)} - ${escapeHtml(p.topic)})</li>`
          )
          .join('');
        ssrLinks += `<div><ul>${ssrList}</ul></div>`;
      }
      if (singleItem.content) {
        ssrLinks += `<div>${escapeHtml(singleItem.content).replace(/\n/g, '<br>')}</div>`;
      }
    }

    const initialScript = `<script>window.__PREP_INITIAL_DATA__ = ${safeInlineJson({
      categories,
      items: formattedItems,
      singleItem
    })};</script>`;

    const seoHeadTags = `
  <meta name="description" content="${escapeHtml(ssrDesc)}" />
  <link rel="canonical" href="${escapeHtml(ssrCanonical)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="TechUpdates" />
  <meta property="og:title" content="${escapeHtml(ssrOgTitle)}" />
  <meta property="og:description" content="${escapeHtml(ssrOgDesc)}" />
  <meta property="og:url" content="${escapeHtml(ssrCanonical)}" />
  <meta property="og:image" content="${escapeHtml(ssrOgImage)}" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="${escapeHtml(ssrOgTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(ssrOgDesc)}" />
</head>`;

    let html = rawHtml
      .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(ssrTitle)}</title>`)
      .replace(/<meta\s+name=["']description["'][^>]*>\s*/gi, '')
      .replace(/<link\s+rel=["']canonical["'][^>]*>\s*/gi, '')
      .replace(/<meta\s+property=["']og:(?:type|site_name|title|description|url|image)["'][^>]*>\s*/gi, '')
      .replace(/<meta\s+name=["']twitter:(?:card|title|description)["'][^>]*>\s*/gi, '')
      .replace('</head>', () => seoHeadTags)
      .replace(
        /<h1\b[^>]*\bid=["']prepHeading["'][^>]*>[\s\S]*?<\/h1>/i,
        () => `<h1 class="prep-page-title" id="prepHeading">${formatAccentHeadingHtml(ssrH1)}</h1>`
      )
      .replace(
        /<p\b[^>]*\bid=["']prepSubtitle["'][^>]*>[\s\S]*?<\/p>/i,
        () =>
          `<p class="prep-page-subtitle" id="prepSubtitle"${ssrIntro ? '' : ' style="display:none;"'}>${escapeHtml(ssrIntro)}</p>`
      )
      .replace(
        /<!-- SSR_HUB_START -->[\s\S]*?<!-- SSR_HUB_END -->/,
        () => `<!-- SSR_HUB_START -->${ssrLinks}<!-- SSR_HUB_END -->`
      )
      .replace('<!-- PREP_INITIAL_DATA -->', () => initialScript);

    res.set('Cache-Control', 'no-cache');
    res.send(html);
  } catch (err) {
    console.error('GET /prep error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'prep.html'));
  }
});

app.get('/prep/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const [categories, item, allPrepLinks] = await Promise.all([
      getPrepCategories(),
      PrepItem.findOneAndUpdate({ slug }, { $inc: { views: 1 } }, { returnDocument: 'after' }).lean(),
      PrepItem.find({}, 'title slug').sort({ order: 1, createdAt: -1 }).limit(100).lean()
    ]);

    let matchingJobs = [];
    if (item && item.companyName) {
      const rx = new RegExp(escapeRegex(item.companyName), 'i');
      const jobs = await Job.find({ company: rx })
        .select('_id title company location createdAt')
        .sort({ createdAt: -1 })
        .limit(3)
        .lean();
      matchingJobs = jobs.map((j) => ({
        _id: j._id,
        title: j.title,
        company: j.company,
        location: j.location,
        url: `/job/${createJobSlug(j)}`
      }));
    }

    await renderPrepDetailPage(req, res, item, categories, matchingJobs, allPrepLinks);
  } catch (err) {
    console.error('GET /prep/:slug error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'prep-detail.html'));
  }
});

app.get('/oa', async (req, res) => {
  if (!INDEX_OA_HUB) {
    res.set('X-Robots-Tag', 'noindex, follow');
  }
  try {
    const templatePath = path.join(__dirname, 'public', 'oa.html');
    const [rawHtml, items] = await Promise.all([
      fs.promises.readFile(templatePath, 'utf8'),
      OAQuestion.find({}, 'company slug title summary logoUrl links views updatedAt')
        .sort({ company: 1 })
        .limit(500)
        .lean()
    ]);

    const formatted = items.map((o) => ({
      ...o,
      title: stripCycleYears(o.title),
      summary: stripCycleYears(o.summary),
      questionCount: Array.isArray(o.links) ? o.links.length : 0
    }));

    const ssrLinks = formatted
      .map(
        (o) =>
          `<a href="/oa/${escapeHtml(o.slug)}" class="comp-card"><h3>${escapeHtml(o.company)} OA Questions (${o.questionCount})</h3><p>${escapeHtml(o.summary || '')}</p></a>`
      )
      .join('');

    const initialScript = `<script>window.__OA_INITIAL_DATA__ = ${safeInlineJson({ items: formatted })};</script>`;
    let html = rawHtml
      .replace(/<!-- SSR_OA_START -->[\s\S]*?<!-- SSR_OA_END -->/, () => `<!-- SSR_OA_START -->${ssrLinks}<!-- SSR_OA_END -->`)
      .replace('<!-- OA_INITIAL_DATA -->', () => initialScript);

    if (!INDEX_OA_HUB) {
      html = setRobotsMeta(html, 'noindex, follow');
    }

    res.set('Cache-Control', 'no-cache');
    res.send(html);
  } catch (err) {
    console.error('GET /oa error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'oa.html'));
  }
});

app.get('/oa/:slug', async (req, res) => {
  if (!INDEX_OA_HUB) {
    res.set('X-Robots-Tag', 'noindex, follow');
  }
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const templatePath = path.join(__dirname, 'public', 'oa-detail.html');
    const [rawHtml, item] = await Promise.all([
      fs.promises.readFile(templatePath, 'utf8'),
      OAQuestion.findOneAndUpdate({ slug }, { $inc: { views: 1 } }, { returnDocument: 'after' }).lean()
    ]);

    if (!item) {
      const notFoundHtml = setRobotsMeta(
        rawHtml.replace('<!-- OA_DETAIL_DATA -->', () => `<script>window.__OA_DETAIL__ = null;</script>`),
        'noindex'
      );
      return res.status(404).set('X-Robots-Tag', 'noindex').set('Cache-Control', 'no-cache').send(notFoundHtml);
    }

    const cleanTitle = stripCycleYears(item.title);
    const cleanSummary = stripCycleYears(item.summary || '');
    const pageTitle = `${cleanTitle} | TechUpdates`;
    const metaDesc = (
      cleanSummary ||
      `Curated ${item.company} Online Assessment (OA) coding questions gathered from LeetCode, GeeksforGeeks, and real placement drives.`
    ).slice(0, 158);
    const canonicalUrl = `${BASE_URL}/oa/${item.slug}`;

    const seoTags = `
  <meta name="description" content="${escapeHtml(metaDesc)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(metaDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
</head>`;

    const ssrList = Array.isArray(item.links)
      ? `<ul>${item.links
          .map((l) => `<li><a href="${escapeHtml(l.url)}" rel="nofollow noopener noreferrer">${escapeHtml(l.title)}</a> (${escapeHtml(l.source || 'External')})</li>`)
          .join('')}</ul>`
      : '';
    const ssrArticle = `<article><h1>${escapeHtml(cleanTitle)}</h1><p>${escapeHtml(cleanSummary)}</p>${ssrList}</article>`;
    const hydrated = { ...item, title: cleanTitle, summary: cleanSummary };

    let html = rawHtml
      .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(pageTitle)}</title>`)
      .replace('</head>', () => seoTags)
      .replace(/<!-- SSR_OA_DETAIL_START -->[\s\S]*?<!-- SSR_OA_DETAIL_END -->/, () => `<!-- SSR_OA_DETAIL_START -->${ssrArticle}<!-- SSR_OA_DETAIL_END -->`)
      .replace('<!-- OA_DETAIL_DATA -->', () => `<script>window.__OA_DETAIL__ = ${safeInlineJson(hydrated)};</script>`);

    if (!INDEX_OA_HUB) {
      html = setRobotsMeta(html, 'noindex, follow');
    }

    res.set('Cache-Control', 'no-cache');
    res.send(html);
  } catch (err) {
    console.error('GET /oa/:slug error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'oa-detail.html'));
  }
});

// Company-Wise Interview Experiences Hub (only published original articles; zero outbound source links)
app.get('/experiences', async (req, res) => {
  try {
    const templatePath = path.join(__dirname, 'public', 'experiences.html');
    const [rawHtml, items] = await Promise.all([
      fs.promises.readFile(templatePath, 'utf8'),
      InterviewExperience.find(
        {},
        'company slug title h1 summary logoUrl links._id links.title links.slug links.role links.verdict links.offerType links.batch links.summary links.content links.status views updatedAt'
      )
        .sort({ company: 1 })
        .limit(500)
        .lean()
    ]);

    const formatted = items
      .map((e) => {
        const pubArticles = (e.links || [])
          .filter((l) => l.status !== 'pending' && String(l.content || '').trim().length > 0)
          .map((l) => ({
            _id: l._id,
            title: l.title,
            slug: l.slug || toSimpleSlug(l.title),
            role: l.role || 'SDE / Intern',
            verdict: l.verdict || 'Selected',
            offerType: l.offerType || 'Off-Campus',
            batch: l.batch || '',
            summary: l.summary || '',
            hasContent: true
          }));
        return {
          _id: e._id,
          company: e.company,
          slug: e.slug,
          title: stripCycleYears(e.title),
          h1: stripCycleYears(e.h1 || e.title),
          summary: stripCycleYears(e.summary),
          logoUrl: e.logoUrl,
          views: e.views || 0,
          experienceCount: pubArticles.length,
          links: pubArticles
        };
      })
      .filter((e) => e.experienceCount > 0);

    const ssrLinks = formatted
      .map(
        (e) =>
          `<a href="/experiences/${escapeHtml(e.slug)}" class="job-card-compact"><h3>${escapeHtml(e.company)} Interview Experiences (${e.experienceCount})</h3><p>${escapeHtml(e.summary || '')}</p></a>`
      )
      .join('');

    const initialScript = `<script>window.__EXP_INITIAL_DATA__ = ${safeInlineJson({ items: formatted })};</script>`;
    let html = rawHtml
      .replace(/<!-- SSR_EXP_START -->[\s\S]*?<!-- SSR_EXP_END -->/, () => `<!-- SSR_EXP_START -->${ssrLinks}<!-- SSR_EXP_END -->`)
      .replace('<!-- EXP_INITIAL_DATA -->', () => initialScript);

    const robotsValue = INDEX_EXPERIENCES && formatted.length > 0 ? 'index, follow' : 'noindex, follow';
    html = setRobotsMeta(html, robotsValue);
    res.set('X-Robots-Tag', robotsValue);
    res.set('Cache-Control', 'no-cache');
    res.send(html);
  } catch (err) {
    console.error('GET /experiences error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'experiences.html'));
  }
});

// Company-Wise Interview Experiences Detail Page (full original articles + editable SEO; zero outbound links)
app.get('/experiences/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const templatePath = path.join(__dirname, 'public', 'experiences-detail.html');
    const [rawHtml, item] = await Promise.all([
      fs.promises.readFile(templatePath, 'utf8'),
      InterviewExperience.findOneAndUpdate({ slug }, { $inc: { views: 1 } }, { returnDocument: 'after' }).lean()
    ]);

    if (!item) {
      const notFoundHtml = setRobotsMeta(
        rawHtml.replace('<!-- EXP_DETAIL_DATA -->', () => `<script>window.__EXP_DETAIL__ = null;</script>`),
        'noindex'
      );
      return res.status(404).set('X-Robots-Tag', 'noindex').set('Cache-Control', 'no-cache').send(notFoundHtml);
    }

    const publishedArticles = (item.links || [])
      .filter((l) => l.status !== 'pending' && String(l.content || '').trim().length > 0)
      .map((l) => ({
        _id: l._id,
        title: l.title,
        slug: l.slug || toSimpleSlug(l.title),
        role: l.role || 'SDE / Intern',
        verdict: l.verdict || 'Selected',
        offerType: l.offerType || 'Off-Campus',
        batch: l.batch || '',
        summary: l.summary || '',
        content: String(l.content || '')
      }));

    const cleanTitle = stripCycleYears(item.h1 || item.title);
    const cleanSummary = stripCycleYears(item.summary || '');
    const pageTitle = stripCycleYears(item.seoTitle || `${item.title} | TechUpdates`);
    const metaDesc = (
      item.seoDescription ||
      cleanSummary ||
      `Read original ${item.company} interview experiences with round-by-round breakdown, questions asked, and preparation tips on TechUpdates.`
    ).slice(0, 158);
    const canonicalUrl = item.seoCanonical || `${BASE_URL}/experiences/${item.slug}`;
    const ogTitle = stripCycleYears(item.ogTitle || pageTitle);
    const ogDesc = (item.ogDescription || metaDesc).slice(0, 200);
    const ogImage = item.ogImage || `${BASE_URL}/images/logo2.png`;

    const schemaObj = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: cleanTitle,
      description: metaDesc,
      url: canonicalUrl,
      publisher: {
        '@type': 'Organization',
        name: 'TechUpdates',
        logo: { '@type': 'ImageObject', url: `${BASE_URL}/images/logo2.png` }
      }
    };

    const seoTags = `
  <meta name="description" content="${escapeHtml(metaDesc)}" />
  ${item.targetKeyword ? `<meta name="keywords" content="${escapeHtml(item.targetKeyword)}" />` : ''}
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="TechUpdates" />
  <meta property="og:title" content="${escapeHtml(ogTitle)}" />
  <meta property="og:description" content="${escapeHtml(ogDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="${escapeHtml(ogTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(ogDesc)}" />
  <script type="application/ld+json">${JSON.stringify(schemaObj).replace(/</g, '\\u003c')}</script>
</head>`;

    const ssrArticles = publishedArticles.length
      ? publishedArticles
          .map(
            (l) =>
              `<section><h2>${escapeHtml(l.title)}</h2><p>${escapeHtml(l.role)} · ${escapeHtml(l.offerType)} · ${escapeHtml(l.verdict)}${l.batch ? ` · ${escapeHtml(l.batch)}` : ''}</p>${l.summary ? `<p>${escapeHtml(l.summary)}</p>` : ''}<div>${escapeHtml(l.content.slice(0, 2000)).replace(/\n/g, '<br>')}</div></section>`
          )
          .join('')
      : '<p>Full interview write-ups for this company are being prepared.</p>';

    const ssrBody = `<article><h1>${escapeHtml(cleanTitle)}</h1><p>${escapeHtml(cleanSummary)}</p>${ssrArticles}</article>`;
    const hydrated = {
      _id: item._id,
      company: item.company,
      slug: item.slug,
      title: stripCycleYears(item.title),
      h1: cleanTitle,
      summary: cleanSummary,
      logoUrl: item.logoUrl || '',
      views: item.views || 0,
      experienceCount: publishedArticles.length,
      links: publishedArticles
    };

    let html = rawHtml
      .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(pageTitle)}</title>`)
      .replace('</head>', () => seoTags)
      .replace(/<!-- SSR_EXP_DETAIL_START -->[\s\S]*?<!-- SSR_EXP_DETAIL_END -->/, () => `<!-- SSR_EXP_DETAIL_START -->${ssrBody}<!-- SSR_EXP_DETAIL_END -->`)
      .replace('<!-- EXP_DETAIL_DATA -->', () => `<script>window.__EXP_DETAIL__ = ${safeInlineJson(hydrated)};</script>`);

    const robotsValue = INDEX_EXPERIENCES && publishedArticles.length > 0 ? 'index, follow' : 'noindex, follow';
    html = setRobotsMeta(html, robotsValue);
    res.set('X-Robots-Tag', robotsValue);
    res.set('Cache-Control', 'no-cache');
    res.send(html);
  } catch (err) {
    console.error('GET /experiences/:slug error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'experiences-detail.html'));
  }
});

app.get('/job', async (req, res) => {
  if (!INDEX_JOB_PAGES) {
    res.set('X-Robots-Tag', 'noindex, follow');
  }
  try {
    const id = String(req.query.id || '').trim();
    if (mongoose.Types.ObjectId.isValid(id)) {
      const job = await Job.findById(id).select('_id title company').lean();
      if (job) {
        return res.redirect(301, `/job/${createJobSlug(job)}`);
      }
    }
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'job.html'));
  } catch (err) {
    console.error('GET /job error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'job.html'));
  }
});

app.get('/job/:slug', async (req, res) => {
  try {
    const id = extractIdFromSlug(req.params.slug);
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return renderJobPage(req, res, null);
    }

    const job = await Job.findById(id)
      .select('title company location content applyLink logoUrl companyImage createdAt updatedAt')
      .lean();

    if (!job) {
      return renderJobPage(req, res, null);
    }

    const canonicalSlug = createJobSlug(job);
    if (req.params.slug !== canonicalSlug) {
      return res.redirect(301, `/job/${canonicalSlug}`);
    }

    await renderJobPage(req, res, job);
  } catch (err) {
    console.error('GET /job/:slug error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'job.html'));
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`TechUpdates Job Portal running on http://localhost:${PORT}`);
});
