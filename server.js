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
const calendarRoutes = require('./routes/calendarRoutes');
const pushRoutes = require('./routes/pushRoutes');
const Job = require('./models/Job');
const DailyStat = require('./models/DailyStat');
const PrepItem = require('./models/PrepItem');
const PrepCategory = require('./models/PrepCategory');
const authRoutes = require('./routes/authRoutes');
const adminAgentRoutes = require('./routes/adminAgentRoutes');
const socialMeta = require('./utils/socialMeta');
const OAQuestion = require('./models/OAQuestion');
const InterviewExperience = require('./models/InterviewExperience');
const CalendarEvent = require('./models/CalendarEvent');
const { MONTH_META } = require('./data/calendarSeedData');
const { resolveCompanyFavicon } = require('./utils/companyLogo');
const { renderArticleMarkdown } = require('./utils/codeHighlight');
const { cleanBatch, normalizeSourceLabel } = require('./utils/experienceAnalyzer');
const BLOG_POSTS = require('./data/blogPosts');
const BlogPost = require('./models/BlogPost');
const memCache = require('./utils/memCache');
const { renderPrepCatalogHtml } = require('./utils/prepCatalogRender');

let PrepGroup = null;
try {
  PrepGroup = require('./models/PrepGroup');
} catch {}

const templateCache = new Map();
const readTemplate = async (fileName) => {
  if (templateCache.has(fileName)) return templateCache.get(fileName);
  const content = await fs.promises.readFile(path.join(__dirname, 'public', fileName), 'utf8');
  templateCache.set(fileName, content);
  return content;
};

const getAllBlogPosts = async () =>
  memCache.getOrSet('page:blog:posts', 120 * 1000, async () => {
    try {
      const docs = await BlogPost.find().sort({ order: 1, createdAt: -1 }).lean();
      if (docs.length) {
        return docs.map((d) => ({ ...d, updatedAt: d.updatedAtDate || d.publishedAt }));
      }
    } catch {}
    return BLOG_POSTS;
  });

const app = express();
const BASE_URL = 'https://techupdates.me';

const INDEX_JOB_PAGES = process.env.INDEX_JOB_PAGES === 'true';
const INDEX_OA_HUB = process.env.INDEX_OA_HUB === 'true';
const INDEX_EXPERIENCES = process.env.INDEX_EXPERIENCES !== 'false';

const BOT_UA_RX =
  /bot|crawl|spider|slurp|mediapartners|adsbot|lighthouse|pagespeed|headless|facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|pingdom|uptimerobot|curl|wget|python-requests|axios/i;

const getISTDateKey = (offsetDays = 0) => {
  const now = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);
};

const trackRealPageView = (req) => {
  try {
    const ua = String(req.headers['user-agent'] || '');
    if (!ua || BOT_UA_RX.test(ua)) return;
    const purpose = String(req.headers['sec-purpose'] || req.headers['purpose'] || '').toLowerCase();
    if (purpose.includes('prefetch') || purpose.includes('prerender')) return;
    const todayKey = getISTDateKey(0);
    DailyStat.findOneAndUpdate(
      { date: todayKey },
      { $inc: { views: 1 } },
      { upsert: true }
    ).catch(() => {});
  } catch {}
};

connectDB();

app.set('trust proxy', 1);
app.use(compression());
app.use('/api/auth', authRoutes);
app.use('/api/admin-agent', adminAgentRoutes);
app.use(express.json({ limit: '15mb' }));

app.use((req, res, next) => {
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  if (req.hostname === 'www.techupdates.me') {
    return res.redirect(301, `${BASE_URL}${req.originalUrl}`);
  }
  next();
});

app.use(express.urlencoded({ extended: true, limit: '512kb' }));
app.use(socialMeta);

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

const stripBrandSuffix = (text = '') =>
  String(text || '')
    .replace(/\s*\|\s*TechUpdates(?:\s+(?:Prep\s+Hub|Blog|Jobs|Portal|Admin))?\s*$/gi, '')
    .replace(/\s*[–—\-]\s*TechUpdates(?:\s+(?:Prep\s+Hub|Blog|Jobs|Portal|Admin))?\s*$/gi, '')
    .replace(/\s*\|\s*TechUpdates(?:\s+(?:Prep\s+Hub|Blog|Jobs|Portal|Admin))?/gi, '')
    .replace(/\s*[–—\-:|•]\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

const cleanPageTitle = (text = '', { preserveYears = false } = {}) => {
  const noBrand = stripBrandSuffix(text);
  return preserveYears ? noBrand : stripCycleYears(noBrand);
};

const toSimpleSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);

const isRichPrepItem = (item) => {
  if (!item) return false;
  const contentLen =
    typeof item.contentLen === 'number'
      ? item.contentLen
      : String(item.content || '').trim().length;
  const probCount = Array.isArray(item.problems) ? item.problems.length : Number(item.problemCount || 0);
  const aptCount = Array.isArray(item.aptitudeQuestions)
    ? item.aptitudeQuestions.length
    : Number(item.aptitudeCount || 0);
  return contentLen >= 450 || probCount >= 40 || aptCount >= 10;
};

const getPublicExpEntries = (exp) => {
  const used = new Set();
  return (exp?.links || [])
    .filter((l) => l && l.status !== 'pending')
    .map((l) => {
      const content = String(l.content || '').trim();
      const hasArticle = content.length > 0;
      const base = toSimpleSlug(l.articleSlug || l.slug || l.title) || 'interview-experience';
      let articleSlug = base;
      let n = 2;
      while (used.has(articleSlug)) {
        articleSlug = `${base.slice(0, 114)}-${n}`;
        n += 1;
      }
      used.add(articleSlug);
      return {
        _id: l._id,
        title: cleanPageTitle(l.title || 'Interview Experience'),
        articleSlug,
        slug: articleSlug,
        summary: stripCycleYears(l.summary || ''),
        content,
        hasArticle,
        hasContent: hasArticle,
        role: String(l.role || 'SDE / Intern').trim(),
        verdict: ['Selected', 'Rejected', 'Pending'].includes(l.verdict) ? l.verdict : 'Selected',
        offerType: ['Off-Campus', 'On-Campus', 'Referral'].includes(l.offerType) ? l.offerType : 'Off-Campus',
        batch: cleanBatch(l.batch),
        source: normalizeSourceLabel(l.source, l.url),
        seoTitle: cleanPageTitle(l.seoTitle || ''),
        seoDescription: stripCycleYears(l.seoDescription || ''),
        targetKeyword: String(l.targetKeyword || '').trim(),
        faqs: Array.isArray(l.faqs)
          ? l.faqs.filter((f) => f && String(f.question || '').trim() && String(f.answer || '').trim())
          : []
      };
    });
};

const getPublishedExpArticles = (exp) =>
  getPublicExpEntries(exp).filter((entry) => entry.hasArticle);

const hasPublishedExpArticle = (exp) =>
  getPublishedExpArticles(exp).length > 0;

const DEFAULT_PREP_CATEGORIES = [
  { name: 'Company Wise DSA', slug: 'company-dsa', group: 'Sheets', order: 1 },
  { name: 'DSA Pattern Wise', slug: 'dsa-pattern-wise', group: 'Sheets', order: 2 }
];

const getPrepCategories = async () =>
  memCache.getOrSet('prep:categories', 180 * 1000, async () => {
    let categories = await PrepCategory.find().sort({ order: 1, createdAt: 1 }).lean();
    if (!categories.length) {
      await PrepCategory.insertMany(DEFAULT_PREP_CATEGORIES, { ordered: false }).catch(() => {});
      categories = await PrepCategory.find().sort({ order: 1, createdAt: 1 }).lean();
    }
    const source = categories.length ? categories : DEFAULT_PREP_CATEGORIES;
    return source.map((cat) => ({
      ...cat,
      name: cleanPageTitle(cat.name),
      h1: cleanPageTitle(cat.h1),
      intro: stripCycleYears(cat.intro),
      seoTitle: cleanPageTitle(cat.seoTitle),
      seoDescription: stripCycleYears(cat.seoDescription),
      ogTitle: cleanPageTitle(cat.ogTitle),
      ogDescription: stripCycleYears(cat.ogDescription)
    }));
  });

const getPrepCatalogSummary = async () =>
  memCache.getOrSet('prep:catalog-summary', 180 * 1000, async () => {
    const [categories, groups, stats] = await Promise.all([
      getPrepCategories(),
      PrepGroup ? PrepGroup.find().sort({ order: 1, createdAt: 1 }).lean().catch(() => []) : Promise.resolve([]),
      PrepItem.aggregate([
        {
          $group: {
            _id: { $toLower: { $ifNull: ['$category', ''] } },
            itemCount: { $sum: 1 },
            totalProblems: { $sum: { $size: { $ifNull: ['$problems', []] } } },
            totalAptitude: { $sum: { $size: { $ifNull: ['$aptitudeQuestions', []] } } }
          }
        }
      ])
    ]);

    const statMap = new Map(stats.map((s) => [s._id, s]));
    const enrichedCategories = categories.map((c) => {
      const st = statMap.get(String(c.slug || '').toLowerCase()) || {};
      return {
        ...c,
        itemCount: st.itemCount || 0,
        totalProblems: st.totalProblems || 0,
        totalAptitude: st.totalAptitude || 0
      };
    });

    return { categories: enrichedCategories, groups };
  });

const getPrepCategoryItems = async (categorySlug) =>
  memCache.getOrSet(`prep:cat-items:${categorySlug}`, 180 * 1000, async () => {
    const matchStage = categorySlug === 'all' ? {} : { category: categorySlug };
    const [items, activeJobCompanies] = await Promise.all([
      PrepItem.aggregate([
        { $match: matchStage },
        { $sort: { order: 1, createdAt: -1 } },
        { $limit: 350 },
        {
          $project: {
            title: 1,
            slug: 1,
            category: 1,
            itemType: 1,
            companyName: 1,
            logoUrl: 1,
            summary: 1,
            examSubtitle: 1,
            order: 1,
            views: 1,
            updatedAt: 1,
            createdAt: 1,
            aptitudeCount: { $size: { $ifNull: ['$aptitudeQuestions', []] } },
            dsaCount: { $size: { $ifNull: ['$problems', []] } }
          }
        }
      ]),
      Job.distinct('company')
    ]);

    const normalizedActive = activeJobCompanies
      .map((c) => String(c || '').trim().toLowerCase())
      .filter(Boolean);

    return items.map((item) => {
      const comp = String(item.companyName || '').trim().toLowerCase();
      const isHiring =
        Boolean(comp) &&
        normalizedActive.some((jc) => jc === comp || jc.includes(comp) || comp.includes(jc));
      const aptCount = Number(item.aptitudeCount) || 0;
      const dsaCount = Number(item.dsaCount) || 0;
      const isAptitude = item.itemType === 'aptitude' || aptCount > 0;
      const problemCount = isAptitude ? aptCount : dsaCount;

      return {
        _id: item._id,
        title: cleanPageTitle(item.title),
        slug: item.slug,
        category: item.category,
        itemType: isAptitude ? 'aptitude' : item.itemType,
        companyName: item.companyName,
        logoUrl: item.logoUrl || (item.companyName ? `/api/prep/${item._id}/logo` : ''),
        summary: stripCycleYears(item.summary || '').replace(/curated(?=\d)/gi, 'curated '),
        examSubtitle: item.examSubtitle || '',
        order: item.order,
        views: item.views || 0,
        problemCount,
        aptitudeCount: aptCount,
        isHiring,
        updatedAt: item.updatedAt,
        createdAt: item.createdAt
      };
    });
  });

const getRichPrepLinks = async () =>
  memCache.getOrSet('prep:rich-links', 300 * 1000, async () => {
    const docs = await PrepItem.aggregate([
      { $sort: { order: 1, createdAt: -1 } },
      { $limit: 180 },
      {
        $project: {
          title: 1,
          slug: 1,
          contentLen: { $strLenCP: { $ifNull: ['$content', ''] } },
          problemCount: { $size: { $ifNull: ['$problems', []] } },
          aptitudeCount: { $size: { $ifNull: ['$aptitudeQuestions', []] } }
        }
      }
    ]);
    return docs.filter(isRichPrepItem);
  });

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

const formatAppliedCount = (count) => {
  const n = Math.max(0, Number(count) || 0);
  if (n >= 1000) {
    const k = Math.floor(n / 100) / 10;
    return `${k}k+ applied`;
  }
  return `${n} applied`;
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
            <div class="tu-action-title">${escapeHtml(cleanPageTitle(post.title))}</div>
            <div class="tu-action-sub">${escapeHtml(post.category)} &middot; ${escapeHtml(post.readTime)} &middot; ${escapeHtml(post.displayDate)} &mdash; ${escapeHtml(stripCycleYears(post.summary))}</div>
          </div>
        </div>
        <span class="tu-action-arrow" aria-hidden="true">${BLOG_ARROW_RIGHT}</span>
      </a>`
    )
    .join('');

app.get('/ads.txt', (req, res) => {
  const adsPath = path.join(__dirname, 'public', 'ads.txt');
  res.set('Content-Type', 'text/plain; charset=utf-8');
  res.set('Cache-Control', 'public, max-age=3600');
  if (fs.existsSync(adsPath)) return res.sendFile(adsPath);
  return res.send('google.com, pub-2043240701877097, DIRECT, f08c47fec0942fa0\n');
});

app.get('/sw.js', (req, res) => {
  res.set('Content-Type', 'application/javascript; charset=utf-8');
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.set('Service-Worker-Allowed', '/');
  res.sendFile(path.join(__dirname, 'public', 'sw.js'));
});

app.get(['/', '/index.html'], async (req, res) => {
  try {
    const html = await readTemplate('index.html');
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.send(html);
  } catch {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
});

app.get(['/jobs', '/jobs.html'], (req, res) => {
  res.redirect(301, '/');
});

app.get('/calendar.html', (req, res) => {
  res.redirect(301, '/calendar');
});

app.get(['/blog', '/blog.html'], async (req, res) => {
  trackRealPageView(req);
  try {
    const html = await memCache.getOrSet('page:blog:html', 120 * 1000, async () => {
      const [rawHtml, allBlogs] = await Promise.all([
        readTemplate('blog.html'),
        getAllBlogPosts()
      ]);
      return rawHtml.replace(
        /<!-- SSR_BLOG_LIST_START -->[\s\S]*?<!-- SSR_BLOG_LIST_END -->/,
        () => `<!-- SSR_BLOG_LIST_START -->${renderBlogCardsHtml(allBlogs)}<!-- SSR_BLOG_LIST_END -->`
      );
    });
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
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
    const allBlogs = await getAllBlogPosts();
    const post = allBlogs.find((p) => p.slug === slug);
    let html = await readTemplate('blog-post.html');

    if (!post) {
      html = setRobotsMeta(html, 'noindex');
      return res.status(404).set('X-Robots-Tag', 'noindex').set('Cache-Control', 'no-cache').send(html);
    }

    trackRealPageView(req);

    const canonicalUrl = `${BASE_URL}/blog/${post.slug}`;
    const pageTitle = cleanPageTitle(post.title);
    const cleanDesc = stripCycleYears(post.description || post.summary || '');
    const schemaObj = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: pageTitle,
      description: cleanDesc,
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
  <meta name="description" content="${escapeHtml(cleanDesc)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="TechUpdates" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(cleanDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${BASE_URL}/images/logo2.png" />
  <script type="application/ld+json">${JSON.stringify(schemaObj).replace(/</g, '\\u003c')}</script>
</head>`;

    const sectionsHtml = (post.sections || [])
      .map((sec) => {
        const paras = (sec.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('');
        const list =
          Array.isArray(sec.bullets) && sec.bullets.length
            ? `<ul>${sec.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
            : '';
        const cta = sec.cta && sec.cta.label && sec.cta.href
          ? `<p style="margin-top:12px;"><a href="${escapeHtml(sec.cta.href)}" class="inline-arrow-link"><span>${escapeHtml(sec.cta.label)}</span>${BLOG_ARROW_RIGHT}</a></p>`
          : '';
        return `<section class="tu-doc-section" id="${escapeHtml(sec.id)}"><h2>${escapeHtml(sec.heading)}</h2>${paras}${list}${cta}</section>`;
      })
      .join('');

    const tocHtml = (post.sections || [])
      .map((sec) => `<a href="#${escapeHtml(sec.id)}">${escapeHtml(sec.heading)}</a>`)
      .join('');

    const morePosts = allBlogs.filter((p) => p.slug !== post.slug);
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
        <h1>${escapeHtml(pageTitle)}</h1>
        <p class="tu-page-sub">${escapeHtml(stripCycleYears(post.summary))}</p>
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

    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.send(html);
  } catch (err) {
    console.error('GET /blog/:slug error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'blog-post.html'));
  }
});

app.get(['/terms', '/terms.html'], (req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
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
    if (/\.html$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (/\.(js|css)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
    }
    const baseName = path.basename(filePath).toLowerCase();
    if (
      [
        'admin.html',
        'admin-categories.html',
        'admin-prep.html',
        'admin-experiences.html',
        'admin-jobs.html',
        'admin-oa.html',
        'admin-blog.html',
        'admin-calendar.html',
        'signin.html',
        'blog-post.html'
      ].includes(baseName)
    ) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    } else if (!INDEX_OA_HUB && ['oa.html', 'oa-detail.html'].includes(baseName)) {
      res.setHeader('X-Robots-Tag', 'noindex, follow');
    } else if (
      !INDEX_EXPERIENCES &&
      ['experiences.html', 'experiences-detail.html', 'experience-article.html'].includes(baseName)
    ) {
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
    if (skipNextStandaloneUrl) skipNextStandaloneUrl = false;

    const lowerTrimmed = trimmed.replace(/\/+$/, '').toLowerCase();
    if (normalizedApply && lowerTrimmed.includes(normalizedApply)) continue;

    if (
      /^(?:apply(?:\s*now|\s*here|\s*link)?|direct\s*apply(?:\s*link)?|official\s*apply(?:\s*link)?|application\s*link|registration\s*link)\s*[:\-–—]?\s*(?:https?:\/\/\S+)?$/i.test(
        cleaned
      )
    ) {
      if (!/https?:\/\//i.test(cleaned)) skipNextStandaloneUrl = true;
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

  return result.join('\n').replace(/\n{3,}/g, '\n\n').trim();
};

const getJobLogoAbsoluteUrl = (job) => {
  if (job.logoUrl) {
    return /^https?:\/\//i.test(job.logoUrl) ? job.logoUrl : `${BASE_URL}${job.logoUrl}`;
  }
  if (job.companyImage) return `${BASE_URL}/api/jobs/${job._id}/image`;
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
    schema.applicantLocationRequirements = { '@type': 'Country', name: 'India' };
  }

  return schema;
};

const renderJobPage = async (req, res, job) => {
  let html = await readTemplate('job.html');

  if (!job) {
    html = setRobotsMeta(html, 'noindex');
    res.status(404).set('X-Robots-Tag', 'noindex').set('Cache-Control', 'no-cache').send(html);
    return;
  }

  const slug = createJobSlug(job);
  const canonicalUrl = `${BASE_URL}/job/${slug}`;
  const cleanedContent = cleanJobContent(job.content, job.applyLink);
  const pageTitle = cleanPageTitle(`${job.company} Hiring ${job.title} (${job.location || 'India'})`);
  const plainSnippet = cleanedContent.replace(/\s+/g, ' ').trim();
  const metaDesc = (
    plainSnippet ||
    `Apply for ${job.title} at ${job.company} (${job.location || 'India'}). Check eligibility, skills, and official apply link.`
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

  const allRecentJobs = await memCache.getOrSet('jobs:recent-links', 120 * 1000, () =>
    Job.find({}).select('_id title company location').sort({ _id: -1 }).limit(120).lean()
  );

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
          <li><a href="/prep?category=company-aptitude">Company Wise Aptitude PYQs &amp; Solutions</a></li>
          <li><a href="/oa">Company-Wise Online Assessment (OA) Questions</a></li>
          <li><a href="/experiences">Company-Wise Interview Experiences</a></li>
          <li><a href="/calendar">Internship &amp; Placement Calendar 2027–2028</a></li>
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

  const appliedClicks = Math.max(0, Number(job.applyClicks) || 0);
  const appliedLabel = formatAppliedCount(appliedClicks);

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
          <span>&middot;</span>
          <span class="applied-count-inline" id="jdAppliedBadge">${escapeHtml(appliedLabel)}</span>
        </div>

        ${skillsHtml}

        <div class="jd-prep-banner">
          <div>
            <strong>Preparing for ${escapeHtml(job.company)}?</strong>
            <span>Practice company-wise DSA sheets, aptitude PYQs &amp; OA questions.</span>
          </div>
          <div class="jd-prep-links">
            <a href="/prep?category=company-dsa"><span>DSA Hub</span>${BLOG_ARROW_RIGHT}</a>
            <a href="/prep?category=company-aptitude"><span>Aptitude</span>${BLOG_ARROW_RIGHT}</a>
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
    applyLink: job.applyLink,
    applyClicks: appliedClicks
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

  res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=180');
  res.send(html);
};

const buildPrepDetailHtml = async (item, categories, matchingJobs = [], richPrepLinks = []) => {
  let html = await readTemplate('prep-detail.html');

  const cleanTitle = cleanPageTitle(item.title);
  const cleanSummary = stripCycleYears(item.summary || '').replace(/curated(?=\d)/gi, 'curated ');
  const canonicalUrl = `${BASE_URL}/prep/${item.slug}`;
  const pageTitle = cleanTitle;
  const aptList = Array.isArray(item.aptitudeQuestions) ? item.aptitudeQuestions : [];
  const metaDesc = (
    cleanSummary ||
    (aptList.length
      ? `Practice ${aptList.length} solved ${item.companyName || cleanTitle} aptitude questions with test pattern and step-by-step solutions.`
      : `Practice ${cleanTitle} with curated interview questions, topic breakdown, and study notes.`)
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
        .slice(0, 60)
        .map(
          (p) =>
            `<li><strong>${escapeHtml(p.title)}</strong> (${escapeHtml(p.difficulty)} - ${escapeHtml(p.topic)})</li>`
        )
        .join('')}</ul>`
    : '';

  const ssrAptitude = aptList.length
    ? `<ol>${aptList
        .slice(0, 50)
        .map(
          (q) =>
            `<li><strong>Q${q.number} (${escapeHtml(q.section)} - ${escapeHtml(q.topic)}):</strong> ${escapeHtml(q.question)} <em>Answer: ${escapeHtml(q.answerRaw)}</em></li>`
        )
        .join('')}</ol>`
    : '';

  const ssrGuide = item.content
    ? `<div class="prep-guide-ssr">${escapeHtml(item.content).replace(/\n/g, '<br>')}</div>`
    : '';

  const otherRichLinks = richPrepLinks.filter((p) => p.slug !== item.slug);
  const relatedPrepNav = otherRichLinks.length
    ? `<nav aria-label="More Prep Sheets & Study Guides" style="margin-top:24px;">
        <h2>More Prep Sheets &amp; Study Guides</h2>
        <ul>
          ${otherRichLinks
            .slice(0, 20)
            .map((p) => `<li><a href="/prep/${escapeHtml(p.slug)}">${escapeHtml(cleanPageTitle(p.title))}</a></li>`)
            .join('')}
        </ul>
      </nav>`
    : '';

  const ssrBody = `
    <article class="prep-ssr-preview">
      <h1>${escapeHtml(cleanTitle)}</h1>
      <p>${escapeHtml(cleanSummary)}</p>
      ${ssrProblems}
      ${ssrAptitude}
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

  const robotsValue = isRichPrepItem(item) ? 'index, follow' : 'noindex, follow';
  html = setRobotsMeta(html, robotsValue);

  return { html, robotsValue, itemId: item._id };
};

app.get('/favicon.ico', (req, res) => {
  res.redirect(301, '/images/logo2.png?v=3');
});

app.get('/llms.txt', async (req, res) => {
  try {
    const body = await memCache.getOrSet('page:llms', 300 * 1000, async () => {
      const [cats, items, oaItems, expItems] = await Promise.all([
        getPrepCategories(),
        getRichPrepLinks(),
        OAQuestion.find({}, 'title slug company').sort({ company: 1 }).limit(100).lean(),
        InterviewExperience.find(
          {},
          'title slug company links.title links.articleSlug links.status links.content'
        )
          .sort({ company: 1 })
          .limit(100)
          .lean()
      ]);

      const catLines = cats.map(
        (c) => `- [${c.name}](${BASE_URL}/prep?category=${encodeURIComponent(c.slug)})`
      );
      const itemLines = items.map((i) => `- [${cleanPageTitle(i.title)}](${BASE_URL}/prep/${i.slug})`);
      const oaLines = oaItems.map((o) => `- [${cleanPageTitle(o.title)}](${BASE_URL}/oa/${o.slug})`);

      const expLines = [];
      for (const e of expItems) {
        const arts = getPublishedExpArticles(e);
        if (!arts.length) continue;
        expLines.push(`- [${cleanPageTitle(e.title)}](${BASE_URL}/experiences/${e.slug})`);
        for (const a of arts) {
          expLines.push(`  - [${a.title}](${BASE_URL}/experiences/${e.slug}/${a.articleSlug})`);
        }
      }

      return [
        '# TechUpdates',
        '> Verified software engineering jobs, internships, placement calendar, company-wise DSA sheets, company-wise aptitude PYQs, Online Assessment questions, and original Interview Experiences.',
        '',
        '## Main Sections',
        `- [Live Tech Jobs](${BASE_URL}/)`,
        `- [Internship & Placement Calendar 2027-2028](${BASE_URL}/calendar)`,
        `- [Blog & Placement Guide](${BASE_URL}/blog)`,
        `- [Prep & DSA Hub](${BASE_URL}/prep)`,
        `- [Company-Wise DSA Questions](${BASE_URL}/prep?category=company-dsa)`,
        `- [Company-Wise Aptitude Questions](${BASE_URL}/prep?category=company-aptitude)`,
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
    });

    res.set('Content-Type', 'text/plain; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=300');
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
      '/calendar',
      '/blog',
      '/prep',
      '/about.html',
      '/contact.html',
      '/privacy.html'
    ];

    if (fs.existsSync(path.join(__dirname, 'public', 'terms.html'))) {
      staticPages.push('/terms.html');
    }

    if (INDEX_OA_HUB) staticPages.push('/oa');

    const [allBlogs, jobs, prepItems, prepCategories, oaItems, expItems] = await Promise.all([
      getAllBlogPosts(),
      INDEX_JOB_PAGES
        ? Job.find({}, '_id title company updatedAt createdAt').sort({ _id: -1 }).limit(35000).lean()
        : Promise.resolve([]),
      PrepItem.aggregate([
        { $sort: { order: 1, _id: -1 } },
        { $limit: 9000 },
        {
          $project: {
            slug: 1,
            category: 1,
            updatedAt: 1,
            createdAt: 1,
            contentLen: { $strLenCP: { $ifNull: ['$content', ''] } },
            problemCount: { $size: { $ifNull: ['$problems', []] } },
            aptitudeCount: { $size: { $ifNull: ['$aptitudeQuestions', []] } }
          }
        }
      ]),
      PrepCategory.find({}, 'slug updatedAt').sort({ order: 1, createdAt: 1 }).lean(),
      INDEX_OA_HUB
        ? OAQuestion.find({}, 'slug updatedAt createdAt').sort({ company: 1 }).limit(3000).lean()
        : Promise.resolve([]),
      INDEX_EXPERIENCES
        ? InterviewExperience.find(
            {},
            'slug links.title links.articleSlug links.status links.content updatedAt createdAt'
          )
            .sort({ company: 1 })
            .limit(3000)
            .lean()
        : Promise.resolve([])
    ]);

    const publishedExpHubs = expItems.filter((exp) => hasPublishedExpArticle(exp));
    if (INDEX_EXPERIENCES && publishedExpHubs.length > 0) staticPages.push('/experiences');

    const richPrepItems = prepItems.filter(isRichPrepItem);
    const richCatSlugs = new Set(richPrepItems.map((i) => String(i.category || '').toLowerCase()));

    const formatUrlEntry = (locUrl, rawDate) => {
      const parsed = rawDate ? new Date(rawDate) : null;
      const lastmod =
        parsed && !isNaN(parsed.getTime())
          ? `\n    <lastmod>${parsed.toISOString().split('T')[0]}</lastmod>`
          : '';
      return `  <url>\n    <loc>${escapeXml(locUrl)}</loc>${lastmod}\n  </url>`;
    };

    const staticUrls = staticPages.map((page) => formatUrlEntry(`${BASE_URL}${page}`, null));
    const blogUrls = allBlogs.map((post) =>
      formatUrlEntry(`${BASE_URL}/blog/${post.slug}`, post.updatedAt || post.publishedAt)
    );
    const categoryUrls = prepCategories
      .filter((cat) => cat.slug && richCatSlugs.has(cat.slug.toLowerCase()))
      .map((cat) =>
        formatUrlEntry(`${BASE_URL}/prep?category=${encodeURIComponent(cat.slug)}`, cat.updatedAt)
      );
    const prepUrls = richPrepItems.map((item) =>
      formatUrlEntry(`${BASE_URL}/prep/${item.slug}`, item.updatedAt || item.createdAt)
    );
    const oaUrls = oaItems.map((oa) =>
      formatUrlEntry(`${BASE_URL}/oa/${oa.slug}`, oa.updatedAt || oa.createdAt)
    );

    const expUrls = [];
    for (const exp of publishedExpHubs) {
      const rawDate = exp.updatedAt || exp.createdAt;
      expUrls.push(formatUrlEntry(`${BASE_URL}/experiences/${exp.slug}`, rawDate));
      for (const art of getPublishedExpArticles(exp)) {
        expUrls.push(formatUrlEntry(`${BASE_URL}/experiences/${exp.slug}/${art.articleSlug}`, rawDate));
      }
    }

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
app.use('/api/calendar', calendarRoutes);
app.use('/api/push', pushRoutes);

app.get(['/admin', '/admin.html'], (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/calendar', async (req, res) => {
  trackRealPageView(req);
  try {
    const html = await memCache.getOrSet('page:calendar:html', 120 * 1000, async () => {
      await calendarRoutes.ensureSeeded();
      const [rawHtml, events] = await Promise.all([
        readTemplate('calendar.html'),
        CalendarEvent.find({})
          .sort({ monthOrder: 1, order: 1, serial: 1, company: 1 })
          .limit(600)
          .lean()
      ]);

      const orderedKeys = Object.keys(MONTH_META).sort(
        (a, b) => (MONTH_META[a].order || 99) - (MONTH_META[b].order || 99)
      );

      const ssrSections = orderedKeys
        .map((key) => {
          const items = events.filter((e) => e.monthKey === key);
          if (!items.length) return '';
          const m = MONTH_META[key];
          return `<section class="cal-month-section" id="month-${escapeHtml(key)}">
            <h2>${escapeHtml(m.label)} (${items.length})</h2>
            <ul>
              ${items
                .map(
                  (ev) =>
                    `<li><strong>${escapeHtml(ev.company)} &mdash; ${escapeHtml(ev.program)}</strong> (${escapeHtml(ev.typeLabel || ev.track)} | Batch: ${escapeHtml(ev.batchLabel)} | Platform: ${escapeHtml(ev.platform)} | Stipend/CTC: ${escapeHtml(ev.stipend)} | ${escapeHtml(ev.dateLabel)})</li>`
                )
                .join('')}
            </ul>
          </section>`;
        })
        .filter(Boolean)
        .join('');

      const schemas = [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Internship and Placement Calendar 2027 - 2028',
          description:
            'Complete month-by-month tech internship and off-campus placement calendar for 2027, 2028, and 2029 engineering batches across India.',
          url: `${BASE_URL}/calendar`,
          publisher: {
            '@type': 'Organization',
            name: 'TechUpdates',
            logo: { '@type': 'ImageObject', url: `${BASE_URL}/images/logo2.png` }
          }
        },
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'Top Tech Internships & Placement Drives 2027 - 2028',
          numberOfItems: events.length,
          itemListElement: events.slice(0, 40).map((ev, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${ev.company} — ${ev.program} (${ev.dateLabel})`
          }))
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Placement & Internship Calendar 2027-2028', item: `${BASE_URL}/calendar` }
          ]
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'Which batch should follow the 2027-2028 Placement and Internship Calendar?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'The 2028 batch uses this calendar for Summer 2027 internships (Jan–Mar) and full-time / 6-month placement drives starting July 2027. The 2029 batch tracks 2nd-year diversity/STEP programs in Dec–Mar and Summer 2028 internships from June 2027 onward.'
              }
            },
            {
              '@type': 'Question',
              name: 'When do Flipkart GRiD 9.0, Walmart Sparkathon, and Walmart Sparkplug open?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Flipkart GRiD 9.0 and Walmart Sparkathon typically open in June on MyCareernet and Unstop. Walmart Sparkplug opens in October–November on Unstop for pre-final year students.'
              }
            },
            {
              '@type': 'Question',
              name: 'When do Agoda, Visa (Referral), and Sigmoid 6-month internships open?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Agoda posts SWE internships twice a year (Jan–Mar and Aug–Oct). Visa opens internal referrals in late July – mid-August ahead of its August Workday window. Sigmoid runs its 6-month Jan–June SDE + DE internship drive (75k/mo stipend, 25+ LPA CTC) in October–November.'
              }
            }
          ]
        }
      ];

      const schemaTags = schemas
        .map((s) => `<script type="application/ld+json">${JSON.stringify(s).replace(/</g, '\\u003c')}</script>`)
        .join('\n  ');

      const initialScript = `<script>window.__CALENDAR_INITIAL_DATA__ = ${safeInlineJson({
        months: MONTH_META,
        events
      })};</script>`;

      return rawHtml
        .replace(/<title>([\s\S]*?)<\/title>/i, (_, t) => `<title>${cleanPageTitle(t, { preserveYears: true })}</title>`)
        .replace('<!-- CALENDAR_SCHEMA_LD -->', () => schemaTags)
        .replace(
          /<!-- SSR_CALENDAR_START -->[\s\S]*?<!-- SSR_CALENDAR_END -->/,
          () => `<!-- SSR_CALENDAR_START --><div class="cal-timeline">${ssrSections}</div><!-- SSR_CALENDAR_END -->`
        )
        .replace('<!-- CALENDAR_INITIAL_DATA -->', () => initialScript);
    });

    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.send(html);
  } catch (err) {
    console.error('GET /calendar error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'calendar.html'));
  }
});

app.get('/prep', async (req, res) => {
  trackRealPageView(req);
  try {
    const requestedCat = String(req.query.category || '').trim().toLowerCase();
    const bypass = req.query.nocache === '1';

    if (!requestedCat) {
      const buildCatalogHtml = async () => {
        const [rawHtml, { categories, groups }] = await Promise.all([
          readTemplate('prep.html'),
          getPrepCatalogSummary()
        ]);

        const catalogMarkup = renderPrepCatalogHtml(categories, groups);
        const ssrTitle = 'Prep Hub — DSA Sheets, Aptitude PYQs & Core CS | TechUpdates';
        const ssrDesc =
          'Practice company-wise DSA sheets, 99 DSA patterns, campus placement aptitude PYQs, DBMS, SQL, OOPS, OS, CN, and LLD guides for free on TechUpdates.';
        const ssrCanonical = `${BASE_URL}/prep`;

        const seoHeadTags = `
  <meta name="description" content="${escapeHtml(ssrDesc)}" />
  <link rel="canonical" href="${escapeHtml(ssrCanonical)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="TechUpdates" />
  <meta property="og:title" content="${escapeHtml(ssrTitle)}" />
  <meta property="og:description" content="${escapeHtml(ssrDesc)}" />
  <meta property="og:url" content="${escapeHtml(ssrCanonical)}" />
</head>`;

        const initialScript = `<script>window.__PREP_INITIAL_DATA__ = ${safeInlineJson({
          mode: 'catalog',
          categories,
          groups
        })};</script>`;

        return rawHtml
          .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(ssrTitle)}</title>`)
          .replace(/<meta\s+name=["']description["'][^>]*>\s*/gi, '')
          .replace(/<link\s+rel=["']canonical["'][^>]*>\s*/gi, '')
          .replace('</head>', () => seoHeadTags)
          .replace(
            'id="prepCatalogView" class="prep-catalog-view" style="display:none;"',
            'id="prepCatalogView" class="prep-catalog-view"'
          )
          .replace('id="prepCategoryView"', 'id="prepCategoryView" style="display:none;"')
          .replace(
            /<!-- SSR_CATALOG_START -->[\s\S]*?<!-- SSR_CATALOG_END -->/,
            () => `<!-- SSR_CATALOG_START -->${catalogMarkup}<!-- SSR_CATALOG_END -->`
          )
          .replace('<!-- PREP_INITIAL_DATA -->', () => initialScript);
      };

      const html = bypass
        ? await buildCatalogHtml()
        : await memCache.getOrSet('prep:html:catalog', 180 * 1000, buildCatalogHtml);

      res.set('Cache-Control', bypass ? 'no-cache' : 'public, max-age=30, stale-while-revalidate=180');
      return res.send(html);
    }

    const buildCategoryHtml = async () => {
      const [rawHtml, categories, visibleItems] = await Promise.all([
        readTemplate('prep.html'),
        getPrepCategories(),
        getPrepCategoryItems(requestedCat)
      ]);

      const activeCatObj =
        requestedCat === 'all'
          ? null
          : categories.find((c) => c.slug === requestedCat) || null;

      const ssrH1 = cleanPageTitle(activeCatObj ? activeCatObj.h1 || activeCatObj.name : 'All Prep Sheets');
      const ssrIntro = activeCatObj ? activeCatObj.intro || '' : '';
      const ssrTitle = cleanPageTitle(activeCatObj ? activeCatObj.seoTitle || activeCatObj.name : 'Prep Hub');
      const ssrDesc = stripCycleYears(
        activeCatObj
          ? activeCatObj.seoDescription || `${activeCatObj.name} study sheets and interview preparation.`
          : 'Company-wise DSA sheets and interview preparation hub.'
      );
      const rawCatCanonical = activeCatObj && activeCatObj.seoCanonical ? String(activeCatObj.seoCanonical).trim() : '';
      const ssrCanonical = activeCatObj
        ? rawCatCanonical && rawCatCanonical !== `${BASE_URL}/prep`
          ? rawCatCanonical
          : `${BASE_URL}/prep?category=${encodeURIComponent(activeCatObj.slug)}`
        : `${BASE_URL}/prep?category=all`;

      let singleItem = null;
      if (requestedCat !== 'all' && visibleItems.length === 1) {
        const foundSingle = await PrepItem.findOne({ slug: visibleItems[0].slug }).lean();
        if (foundSingle) {
          singleItem = {
            ...foundSingle,
            title: cleanPageTitle(foundSingle.title),
            summary: stripCycleYears(foundSingle.summary || '').replace(/curated(?=\d)/gi, 'curated ')
          };
        }
      }

      let ssrLinks = visibleItems
        .map(
          (item) =>
            `<a href="/prep/${escapeHtml(item.slug)}" class="prep-card"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.summary || '')}</p></a>`
        )
        .join('');

      if (singleItem) {
        if (Array.isArray(singleItem.problems) && singleItem.problems.length) {
          ssrLinks += `<div><ul>${singleItem.problems
            .slice(0, 60)
            .map((p) => `<li><strong>${escapeHtml(p.title)}</strong> (${escapeHtml(p.difficulty)} - ${escapeHtml(p.topic)})</li>`)
            .join('')}</ul></div>`;
        }
        if (singleItem.content) {
          ssrLinks += `<div>${escapeHtml(singleItem.content.slice(0, 4000)).replace(/\n/g, '<br>')}</div>`;
        }
      }

      const initialScript = `<script>window.__PREP_INITIAL_DATA__ = ${safeInlineJson({
        mode: 'category',
        categories,
        items: visibleItems,
        singleItem
      })};</script>`;

      const seoHeadTags = `
  <meta name="description" content="${escapeHtml(ssrDesc)}" />
  <link rel="canonical" href="${escapeHtml(ssrCanonical)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="TechUpdates" />
  <meta property="og:title" content="${escapeHtml(ssrTitle)}" />
  <meta property="og:description" content="${escapeHtml(ssrDesc)}" />
  <meta property="og:url" content="${escapeHtml(ssrCanonical)}" />
</head>`;

      return rawHtml
        .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(ssrTitle)}</title>`)
        .replace(/<meta\s+name=["']description["'][^>]*>\s*/gi, '')
        .replace(/<link\s+rel=["']canonical["'][^>]*>\s*/gi, '')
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
    };

    const html = bypass
      ? await buildCategoryHtml()
      : await memCache.getOrSet(`prep:html:${requestedCat}`, 180 * 1000, buildCategoryHtml);

    res.set('Cache-Control', bypass ? 'no-cache' : 'public, max-age=30, stale-while-revalidate=180');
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
    const bypass = req.query.nocache === '1';

    const loader = async () => {
      const [categories, item, richPrepLinks] = await Promise.all([
        getPrepCategories(),
        PrepItem.findOne({ slug }).lean(),
        getRichPrepLinks()
      ]);

      if (!item) return { notFound: true, categories };

      let matchingJobs = [];
      if (item.companyName) {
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

      return buildPrepDetailHtml(item, categories, matchingJobs, richPrepLinks);
    };

    const rendered = bypass
      ? await loader()
      : await memCache.getOrSet(`prep:detail-html:${slug}`, 180 * 1000, loader);

    if (!rendered || rendered.notFound) {
      let html = await readTemplate('prep-detail.html');
      const initialScript = `<script>window.__PREP_INITIAL_DATA__ = ${safeInlineJson({
        categories: rendered?.categories || [],
        item: null,
        notFound: true
      })};</script>`;
      html = setRobotsMeta(html, 'noindex');
      html = html.replace('<!-- PREP_INITIAL_DATA -->', () => initialScript);
      return res.status(404).set('X-Robots-Tag', 'noindex').set('Cache-Control', 'no-cache').send(html);
    }

    trackRealPageView(req);
    PrepItem.updateOne({ _id: rendered.itemId }, { $inc: { views: 1 } }).catch(() => {});

    res.set('X-Robots-Tag', rendered.robotsValue);
    res.set('Cache-Control', bypass ? 'no-cache' : 'public, max-age=30, stale-while-revalidate=180');
    res.send(rendered.html);
  } catch (err) {
    console.error('GET /prep/:slug error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'prep-detail.html'));
  }
});

app.get('/oa', async (req, res) => {
  trackRealPageView(req);
  if (!INDEX_OA_HUB) res.set('X-Robots-Tag', 'noindex, follow');
  try {
    const html = await memCache.getOrSet('page:oa:html', 120 * 1000, async () => {
      const [rawHtml, items] = await Promise.all([
        readTemplate('oa.html'),
        OAQuestion.find({}, 'company slug title summary logoUrl links views updatedAt')
          .sort({ company: 1 })
          .limit(500)
          .lean()
      ]);

      const formatted = items.map((o) => ({
        ...o,
        title: cleanPageTitle(o.title),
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
      let out = rawHtml
        .replace(/<!-- SSR_OA_START -->[\s\S]*?<!-- SSR_OA_END -->/, () => `<!-- SSR_OA_START -->${ssrLinks}<!-- SSR_OA_END -->`)
        .replace('<!-- OA_INITIAL_DATA -->', () => initialScript);

      if (!INDEX_OA_HUB) out = setRobotsMeta(out, 'noindex, follow');
      return out;
    });

    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=180');
    res.send(html);
  } catch (err) {
    console.error('GET /oa error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'oa.html'));
  }
});

app.get('/oa/:slug', async (req, res) => {
  if (!INDEX_OA_HUB) res.set('X-Robots-Tag', 'noindex, follow');
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const [rawHtml, item] = await Promise.all([
      readTemplate('oa-detail.html'),
      OAQuestion.findOneAndUpdate({ slug }, { $inc: { views: 1 } }, { returnDocument: 'after' }).lean()
    ]);

    if (!item) {
      const notFoundHtml = setRobotsMeta(
        rawHtml.replace('<!-- OA_DETAIL_DATA -->', () => `<script>window.__OA_DETAIL__ = null;</script>`),
        'noindex'
      );
      return res.status(404).set('X-Robots-Tag', 'noindex').set('Cache-Control', 'no-cache').send(notFoundHtml);
    }

    trackRealPageView(req);

    const cleanTitle = cleanPageTitle(item.title);
    const cleanSummary = stripCycleYears(item.summary || '');
    const pageTitle = cleanTitle;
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

    if (!INDEX_OA_HUB) html = setRobotsMeta(html, 'noindex, follow');

    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=180');
    res.send(html);
  } catch (err) {
    console.error('GET /oa/:slug error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'oa-detail.html'));
  }
});

app.get('/experiences', async (req, res) => {
  trackRealPageView(req);
  try {
    const rendered = await memCache.getOrSet('page:experiences:html', 120 * 1000, async () => {
      const [rawHtml, items] = await Promise.all([
        readTemplate('experiences.html'),
        InterviewExperience.find(
          {},
          'company slug title h1 summary logoUrl links views updatedAt'
        )
          .sort({ company: 1 })
          .limit(500)
          .lean()
      ]);

      const formatted = items
        .map((e) => {
          const pubEntries = getPublicExpEntries(e).map(({ content, faqs, ...rest }) => rest);
          const articleCount = pubEntries.filter((x) => x.hasArticle).length;
          return {
            _id: e._id,
            company: e.company,
            slug: e.slug,
            title: cleanPageTitle(e.title),
            h1: cleanPageTitle(e.h1 || e.title),
            summary: stripCycleYears(e.summary),
            logoUrl: e.logoUrl,
            views: e.views || 0,
            experienceCount: pubEntries.length,
            articleCount,
            links: pubEntries
          };
        })
        .filter((e) => e.experienceCount > 0);

      const anyWrittenArticles = formatted.some((e) => e.articleCount > 0);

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

      const robotsValue = INDEX_EXPERIENCES && anyWrittenArticles ? 'index, follow' : 'noindex, follow';
      html = setRobotsMeta(html, robotsValue);
      return { html, robotsValue };
    });

    res.set('X-Robots-Tag', rendered.robotsValue);
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=180');
    res.send(rendered.html);
  } catch (err) {
    console.error('GET /experiences error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'experiences.html'));
  }
});

app.get('/experiences/:companySlug/:articleSlug', async (req, res) => {
  try {
    const companySlug = String(req.params.companySlug || '').trim().toLowerCase();
    const articleSlug = String(req.params.articleSlug || '').trim().toLowerCase();
    let rawHtml = await readTemplate('experience-article.html');

    const item = await InterviewExperience.findOneAndUpdate(
      { slug: companySlug },
      { $inc: { views: 1 } },
      { returnDocument: 'after' }
    ).lean();

    if (!item) {
      rawHtml = setRobotsMeta(
        rawHtml.replace('<!-- EXP_ARTICLE_DATA -->', () => '<script>window.__EXP_ARTICLE__ = null;</script>'),
        'noindex'
      );
      return res.status(404).set('X-Robots-Tag', 'noindex').set('Cache-Control', 'no-cache').send(rawHtml);
    }

    const pubArticles = getPublishedExpArticles(item);
    const article = pubArticles.find((a) => a.articleSlug === articleSlug);
    if (!article) {
      rawHtml = setRobotsMeta(
        rawHtml.replace('<!-- EXP_ARTICLE_DATA -->', () => '<script>window.__EXP_ARTICLE__ = null;</script>'),
        'noindex'
      );
      return res.status(404).set('X-Robots-Tag', 'noindex').set('Cache-Control', 'no-cache').send(rawHtml);
    }

    trackRealPageView(req);

    const canonicalUrl = `${BASE_URL}/experiences/${item.slug}/${article.articleSlug}`;
    const pageTitle = cleanPageTitle(article.seoTitle || article.title);
    const metaDesc = (
      article.seoDescription ||
      article.summary ||
      `${item.company} ${article.role} (${article.offerType}) interview experience with round-by-round breakdown and preparation tips.`
    ).slice(0, 158);
    const ogImage = item.ogImage || `${BASE_URL}/images/logo2.png`;
    const related = pubArticles.filter((a) => a.articleSlug !== article.articleSlug).slice(0, 6);

    const schemas = [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: article.title,
        description: metaDesc,
        url: canonicalUrl,
        mainEntityOfPage: canonicalUrl,
        datePublished: new Date(item.createdAt || Date.now()).toISOString(),
        dateModified: new Date(item.updatedAt || item.createdAt || Date.now()).toISOString(),
        author: { '@type': 'Organization', name: 'TechUpdates', url: BASE_URL },
        publisher: {
          '@type': 'Organization',
          name: 'TechUpdates',
          logo: { '@type': 'ImageObject', url: `${BASE_URL}/images/logo2.png` }
        }
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Experiences', item: `${BASE_URL}/experiences` },
          { '@type': 'ListItem', position: 3, name: item.company, item: `${BASE_URL}/experiences/${item.slug}` },
          { '@type': 'ListItem', position: 4, name: article.title, item: canonicalUrl }
        ]
      }
    ];

    if (article.faqs.length) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: article.faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer }
        }))
      });
    }

    const seoTags = `
  <meta name="description" content="${escapeHtml(metaDesc)}" />
  ${article.targetKeyword ? `<meta name="keywords" content="${escapeHtml(article.targetKeyword)}" />` : ''}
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
  ${schemas.map((s) => `<script type="application/ld+json">${JSON.stringify(s).replace(/</g, '\\u003c')}</script>`).join('\n  ')}
</head>`;

    const initialChar = escapeHtml((item.company || 'E').charAt(0).toUpperCase());
    const logoMarkup = item.logoUrl
      ? `<img src="${escapeHtml(item.logoUrl)}" alt="${escapeHtml(item.company)}" onerror="this.parentElement.innerHTML='<span class=\\'jd-logo-fallback\\'>${initialChar}</span>'" />`
      : `<span class="jd-logo-fallback">${initialChar}</span>`;

    const verdictClass = escapeHtml(article.verdict.toLowerCase());
    const metaParts = [article.role, article.offerType];
    if (article.batch) metaParts.push(article.batch);
    if (article.source) metaParts.push(`Source: ${article.source}`);

    const faqHtml = article.faqs.length
      ? `<section class="exp-faq-box">
          <h2>Frequently Asked Questions</h2>
          ${article.faqs
            .map(
              (f) =>
                `<div class="exp-faq-item"><div class="exp-faq-q">${escapeHtml(f.question)}</div><div class="exp-faq-a">${escapeHtml(f.answer)}</div></div>`
            )
            .join('')}
        </section>`
      : '';

    const relatedHtml = `<div class="jd-related">
      <h2>More ${escapeHtml(item.company)} Experiences &amp; Prep Guides</h2>
      <ul>
        ${related
          .map(
            (r) =>
              `<li><a href="/experiences/${escapeHtml(item.slug)}/${escapeHtml(r.articleSlug)}">${escapeHtml(r.title)} (${escapeHtml(r.verdict)})</a></li>`
          )
          .join('')}
        <li><a href="/experiences/${escapeHtml(item.slug)}">All ${escapeHtml(item.company)} Interview Experiences</a></li>
        <li><a href="/prep?category=company-dsa">Company-Wise DSA &amp; Interview Prep Hub</a></li>
        <li><a href="/prep?category=company-aptitude">Company-Wise Aptitude PYQs &amp; Solutions</a></li>
        <li><a href="/oa">Company-Wise Online Assessment (OA) Questions</a></li>
        <li><a href="/calendar">Internship &amp; Placement Calendar 2027–2028</a></li>
        <li><a href="/">Latest Verified Engineering Jobs &amp; Internships</a></li>
      </ul>
    </div>`;

    const articleMarkup = `<div id="expArticleContainer" class="detail-card">
      <div class="jd-topbar">
        <a href="/experiences/${escapeHtml(item.slug)}" class="jd-back-link">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
          <span>All ${escapeHtml(item.company)} experiences</span>
        </a>
        <div class="jd-top-actions">
          <button type="button" class="jd-icon-btn" id="expShareBtn" title="Copy article link" aria-label="Copy article link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
          </button>
        </div>
      </div>

      <div class="jd-content-inner">
        <div class="jd-head">
          <div class="jd-identity">
            <div class="jd-logo">${logoMarkup}</div>
            <div>
              <a href="/experiences/${escapeHtml(item.slug)}" class="jd-company" style="text-decoration:none;">${escapeHtml(item.company)}</a>
              <h1 class="jd-title">${escapeHtml(article.title)}</h1>
            </div>
          </div>

          <div class="jd-desktop-cta">
            <a href="/experiences/${escapeHtml(item.slug)}" class="jd-btn-ghost">All ${escapeHtml(item.company)}</a>
            <a href="/prep?category=company-dsa" class="jd-btn-apply">
              <span>Practice DSA</span>${BLOG_ARROW_RIGHT}
            </a>
          </div>
        </div>

        <div class="exp-art-badges">
          <span class="exp-badge ${verdictClass}">${escapeHtml(article.verdict)}</span>
          <span class="exp-badge">${escapeHtml(article.role)}</span>
          <span class="exp-badge">${escapeHtml(article.offerType)}</span>
          ${article.batch ? `<span class="exp-badge">${escapeHtml(article.batch)}</span>` : ''}
          ${article.source ? `<span class="exp-badge src">Source: ${escapeHtml(article.source)}</span>` : ''}
        </div>

        <div class="jd-meta-line">
          ${metaParts.map((m) => `<span>${escapeHtml(m)}</span>`).join('<span>&middot;</span>')}
        </div>

        <div class="jd-prep-banner">
          <div>
            <strong>Preparing for ${escapeHtml(item.company)}?</strong>
            <span>Practice company-wise DSA sheets &amp; Online Assessment questions.</span>
          </div>
          <div class="jd-prep-links">
            <a href="/prep?category=company-dsa"><span>DSA Hub</span>${BLOG_ARROW_RIGHT}</a>
            <a href="/oa"><span>OA</span>${BLOG_ARROW_RIGHT}</a>
          </div>
        </div>

        ${article.summary ? `<div class="exp-art-summary">${escapeHtml(article.summary)}</div>` : ''}

        <div class="jd-body exp-art-body">
          ${renderArticleMarkdown(article.content, { allowExternalLinks: false })}
        </div>

        ${faqHtml}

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

        ${relatedHtml}
      </div>

      <div class="jd-mobile-sticky-bar">
        <a href="/experiences/${escapeHtml(item.slug)}" class="jd-btn-ghost">All ${escapeHtml(item.company)}</a>
        <a href="/prep?category=company-dsa" class="jd-btn-apply">
          <span>Practice DSA</span>${BLOG_ARROW_RIGHT}
        </a>
      </div>
    </div>`;

    const payload = {
      hub: {
        _id: item._id,
        company: item.company,
        slug: item.slug,
        title: cleanPageTitle(item.title),
        logoUrl: item.logoUrl || ''
      },
      article: {
        title: article.title,
        articleSlug: article.articleSlug,
        role: article.role,
        verdict: article.verdict,
        offerType: article.offerType,
        batch: article.batch,
        source: article.source
      }
    };

    let html = rawHtml
      .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(pageTitle)}</title>`)
      .replace('</head>', () => seoTags)
      .replace(
        /<!-- SSR_EXP_ARTICLE_START -->[\s\S]*?<!-- SSR_EXP_ARTICLE_END -->/,
        () => `<!-- SSR_EXP_ARTICLE_START -->${articleMarkup}<!-- SSR_EXP_ARTICLE_END -->`
      )
      .replace('<!-- EXP_ARTICLE_DATA -->', () => `<script>window.__EXP_ARTICLE__ = ${safeInlineJson(payload)};</script>`);

    const robotsValue = INDEX_EXPERIENCES ? 'index, follow' : 'noindex, follow';
    html = setRobotsMeta(html, robotsValue);
    res.set('X-Robots-Tag', robotsValue);
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=180');
    res.send(html);
  } catch (err) {
    console.error('GET /experiences/:companySlug/:articleSlug error:', err);
    res.status(500).set('Cache-Control', 'no-cache').sendFile(path.join(__dirname, 'public', 'experience-article.html'));
  }
});

app.get('/experiences/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const [rawHtml, item] = await Promise.all([
      readTemplate('experiences-detail.html'),
      InterviewExperience.findOneAndUpdate({ slug }, { $inc: { views: 1 } }, { returnDocument: 'after' }).lean()
    ]);

    if (!item) {
      const notFoundHtml = setRobotsMeta(
        rawHtml.replace('<!-- EXP_DETAIL_DATA -->', () => `<script>window.__EXP_DETAIL__ = null;</script>`),
        'noindex'
      );
      return res.status(404).set('X-Robots-Tag', 'noindex').set('Cache-Control', 'no-cache').send(notFoundHtml);
    }

    trackRealPageView(req);

    const publicEntries = getPublicExpEntries(item).map(({ content, faqs, ...rest }) => rest);
    const publishedArticleCount = publicEntries.filter((e) => e.hasArticle).length;

    const cleanTitle = cleanPageTitle(item.h1 || item.title);
    const cleanSummary = stripCycleYears(item.summary || '');
    const pageTitle = cleanPageTitle(item.seoTitle || item.title);
    const metaDesc = stripCycleYears(
      item.seoDescription ||
      cleanSummary ||
      `Read original ${item.company} interview experiences with round-by-round breakdown, questions asked, and preparation tips.`
    ).slice(0, 158);
    const canonicalUrl = item.seoCanonical || `${BASE_URL}/experiences/${item.slug}`;
    const ogTitle = cleanPageTitle(item.ogTitle || pageTitle);
    const ogDesc = stripCycleYears(item.ogDescription || metaDesc).slice(0, 200);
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

    const ssrEntries = publicEntries.length
      ? `<ul>${publicEntries
          .map((l) =>
            l.hasArticle
              ? `<li><a href="/experiences/${escapeHtml(item.slug)}/${escapeHtml(l.articleSlug)}">${escapeHtml(l.title)}</a> (${escapeHtml(l.verdict)} &middot; ${escapeHtml(l.role)} &middot; ${escapeHtml(l.offerType)}${l.batch ? ` &middot; ${escapeHtml(l.batch)}` : ''}${l.source ? ` &middot; ${escapeHtml(l.source)}` : ''})</li>`
              : `<li>${escapeHtml(l.title)} (${escapeHtml(l.verdict)} &middot; ${escapeHtml(l.role)} &middot; ${escapeHtml(l.offerType)})</li>`
          )
          .join('')}</ul>`
      : '<p>Full interview write-ups for this company are being prepared.</p>';

    const ssrBody = `<article><h1>${escapeHtml(cleanTitle)}</h1><p>${escapeHtml(cleanSummary)}</p>${ssrEntries}</article>`;
    const hydrated = {
      _id: item._id,
      company: item.company,
      slug: item.slug,
      title: cleanPageTitle(item.title),
      h1: cleanTitle,
      summary: cleanSummary,
      logoUrl: item.logoUrl || '',
      views: item.views || 0,
      experienceCount: publicEntries.length,
      articleCount: publishedArticleCount,
      links: publicEntries
    };

    let html = rawHtml
      .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(pageTitle)}</title>`)
      .replace('</head>', () => seoTags)
      .replace(/<!-- SSR_EXP_DETAIL_START -->[\s\S]*?<!-- SSR_EXP_DETAIL_END -->/, () => `<!-- SSR_EXP_DETAIL_START -->${ssrBody}<!-- SSR_EXP_DETAIL_END -->`)
      .replace('<!-- EXP_DETAIL_DATA -->', () => `<script>window.__EXP_DETAIL__ = ${safeInlineJson(hydrated)};</script>`);

    const robotsValue = INDEX_EXPERIENCES && publishedArticleCount > 0 ? 'index, follow' : 'noindex, follow';
    html = setRobotsMeta(html, robotsValue);
    res.set('X-Robots-Tag', robotsValue);
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=180');
    res.send(html);
  } catch (err) {
    console.error('GET /experiences/:slug error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'experiences-detail.html'));
  }
});

app.get('/job', async (req, res) => {
  if (!INDEX_JOB_PAGES) res.set('X-Robots-Tag', 'noindex, follow');
  try {
    const id = String(req.query.id || '').trim();
    if (mongoose.Types.ObjectId.isValid(id)) {
      const job = await Job.findById(id).select('_id title company').lean();
      if (job) return res.redirect(301, `/job/${createJobSlug(job)}`);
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
      .select('title company location content applyLink logoUrl companyImage applyClicks createdAt updatedAt')
      .lean();

    if (!job) return renderJobPage(req, res, null);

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
  setTimeout(() => {
    getPrepCatalogSummary().catch(() => {});
    getPrepCategoryItems('company-dsa').catch(() => {});
  }, 3500);
});
