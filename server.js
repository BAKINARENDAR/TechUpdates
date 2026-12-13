require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const jobRoutes = require('./routes/jobRoutes');
const prepRoutes = require('./routes/prepRoutes');
const Job = require('./models/Job');
const PrepItem = require('./models/PrepItem');
const { resolveCompanyFavicon } = require('./utils/companyLogo');

const app = express();
const BASE_URL = 'https://techupdates.me';

connectDB();

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Cache static assets (images/CSS/JS) for 1 day, but always revalidate HTML files
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '1d',
  etag: true,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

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
    html = html.replace('</head>', '  <meta name="robots" content="noindex" />\n</head>');
    res.status(404).set('Cache-Control', 'no-cache').send(html);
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

  const ssrLogoSrc = job.logoUrl || (job.companyImage ? `/api/jobs/${job._id}/image` : '');
  const ssrLogo = ssrLogoSrc
    ? `<div class="detail-logo-wrap"><img src="${escapeHtml(ssrLogoSrc)}" alt="${escapeHtml(job.company)}" /></div>`
    : '';

  const ssrDetailMarkup = `<div id="jobDetailContainer" class="detail-card">
      ${ssrLogo}
      <div class="detail-header">
        <h1 style="font-size: 1.65rem; margin-bottom: 6px;">${escapeHtml(job.title)}</h1>
        <p style="color: #1d5ba7; font-weight: 700;">${escapeHtml(job.company)} &bull; ${escapeHtml(job.location || 'India / Remote')}</p>
        <p style="font-size: 0.85rem; color: #6b7280; margin-top: 4px;">Posted on ${escapeHtml(postedDate)}</p>
      </div>
      <div class="detail-content">${escapeHtml(cleanedContent)}</div>
      <div class="apply-box">
        <p style="font-weight: 600;">Ready to apply for this role at ${escapeHtml(job.company)}?</p>
        <a id="applyNowBtn" href="${escapeHtml(job.applyLink)}" target="_blank" rel="noopener noreferrer" class="btn-apply">
          Apply Now &rarr;
        </a>
      </div>
    </div>`;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(pageTitle)}</title>`);
  html = html.replace('</head>', () => seoHeadTags);
  html = html.replace(
    /<div id="jobDetailContainer" class="detail-card">[\s\S]*?<\/div>/i,
    () => ssrDetailMarkup
  );

  res.set('Cache-Control', 'no-cache');
  res.send(html);
};

// Server-Side SEO Renderer for /prep/:slug
const renderPrepDetailPage = async (req, res, item) => {
  const templatePath = path.join(__dirname, 'public', 'prep-detail.html');
  let html = await fs.promises.readFile(templatePath, 'utf8');

  if (!item) {
    html = html.replace('</head>', '  <meta name="robots" content="noindex" />\n</head>');
    res.status(404).set('Cache-Control', 'no-cache').send(html);
    return;
  }

  const canonicalUrl = `${BASE_URL}/prep/${item.slug}`;
  const pageTitle = `${item.title} | TechUpdates Prep Hub`;
  const metaDesc = (
    item.summary ||
    `Practice ${item.title} with curated interview questions, topic breakdown, and study notes on TechUpdates.`
  ).slice(0, 158);

  const schemaObj = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: item.title,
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

  const ssrBody = `
    <article class="prep-ssr-preview">
      <h1>${escapeHtml(item.title)}</h1>
      <p>${escapeHtml(item.summary || '')}</p>
      ${ssrProblems}${ssrGuide}
    </article>`;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(pageTitle)}</title>`);
  html = html.replace('</head>', () => seoHeadTags);
  html = html.replace(
    /<!-- SSR_PREP_START -->[\s\S]*?<!-- SSR_PREP_END -->/,
    () => `<!-- SSR_PREP_START -->${ssrBody}<!-- SSR_PREP_END -->`
  );

  res.set('Cache-Control', 'no-cache');
  res.send(html);
};

// Redirect default browser favicon requests to logo2.png
app.get('/favicon.ico', (req, res) => {
  res.redirect(301, '/images/logo2.png?v=3');
});

// Dynamic XML Sitemap
app.get('/sitemap.xml', async (req, res) => {
  try {
    const staticPages = [
      '/',
      '/jobs.html',
      '/prep',
      '/about.html',
      '/contact.html',
      '/privacy.html'
    ];

    const [jobs, prepItems] = await Promise.all([
      Job.find({}, '_id title company updatedAt createdAt').sort({ _id: -1 }).limit(40000).lean(),
      PrepItem.find({}, 'slug updatedAt createdAt').sort({ order: 1, _id: -1 }).limit(9000).lean()
    ]);

    const staticUrls = staticPages.map(
      (page) => `  <url>\n    <loc>${BASE_URL}${page}</loc>\n  </url>`
    );

    const jobUrls = jobs.map((job) => {
      const loc = escapeXml(`${BASE_URL}/job/${createJobSlug(job)}`);
      const rawDate =
        job.updatedAt ||
        job.createdAt ||
        (job._id && typeof job._id.getTimestamp === 'function' ? job._id.getTimestamp() : null);
      const parsedDate = rawDate ? new Date(rawDate) : null;
      const lastmod =
        parsedDate && !isNaN(parsedDate.getTime())
          ? `\n    <lastmod>${parsedDate.toISOString().split('T')[0]}</lastmod>`
          : '';
      return `  <url>\n    <loc>${loc}</loc>${lastmod}\n  </url>`;
    });

    const prepUrls = prepItems.map((item) => {
      const loc = escapeXml(`${BASE_URL}/prep/${item.slug}`);
      const rawDate = item.updatedAt || item.createdAt;
      const parsedDate = rawDate ? new Date(rawDate) : null;
      const lastmod =
        parsedDate && !isNaN(parsedDate.getTime())
          ? `\n    <lastmod>${parsedDate.toISOString().split('T')[0]}</lastmod>`
          : '';
      return `  <url>\n    <loc>${loc}</loc>${lastmod}\n  </url>`;
    });

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
      ...staticUrls,
      ...prepUrls,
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

// On-Demand Automatic Company Favicon Resolver Endpoint
app.get('/api/logo/resolve', async (req, res) => {
  try {
    const company = String(req.query.company || '').trim();
    const applyLink = String(req.query.applyLink || '').trim();
    const result = await resolveCompanyFavicon(company, applyLink);
    res.set('Cache-Control', 'public, max-age=3600');
    res.json(result);
  } catch (err) {
    console.error('GET /api/logo/resolve error:', err);
    res.json({ domain: '', logoUrl: '' });
  }
});

// API Routes
app.use('/api/jobs', jobRoutes);
app.use('/api/prep', prepRoutes);

// Clean Page Routes
app.get('/admin', (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Prep Hub Main Page
app.get('/prep', async (req, res) => {
  try {
    const templatePath = path.join(__dirname, 'public', 'prep.html');
    let html = await fs.promises.readFile(templatePath, 'utf8');
    const items = await PrepItem.find({}, 'title slug summary category')
      .sort({ order: 1, createdAt: -1 })
      .limit(200)
      .lean();

    const ssrLinks = items
      .map(
        (item) =>
          `<a href="/prep/${escapeHtml(item.slug)}" class="prep-card"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.summary || '')}</p></a>`
      )
      .join('');

    html = html.replace(
      /<!-- SSR_HUB_START -->[\s\S]*?<!-- SSR_HUB_END -->/,
      () => `<!-- SSR_HUB_START -->${ssrLinks || '<p>Loading sheets...</p>'}<!-- SSR_HUB_END -->`
    );

    res.set('Cache-Control', 'no-cache');
    res.send(html);
  } catch (err) {
    console.error('GET /prep error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'prep.html'));
  }
});

// Prep Sheet / Study Guide Detail Route
app.get('/prep/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const item = await PrepItem.findOne({ slug }).lean();
    await renderPrepDetailPage(req, res, item);
  } catch (err) {
    console.error('GET /prep/:slug error:', err);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'prep-detail.html'));
  }
});

// Legacy /job?id=... URL -> 301 redirect
app.get('/job', async (req, res) => {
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

// Clean SEO Job Route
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
