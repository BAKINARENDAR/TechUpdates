const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const InterviewExperience = require('../models/InterviewExperience');
const { verifyAdminToken } = require('./adminAgentRoutes');
const {
  cleanBatch,
  detectSource,
  normalizeSourceLabel
} = require('../utils/experienceAnalyzer');

const verifyAdmin = (req, res, next) => {
  const token = req.headers['x-admin-token'];
  if (token && verifyAdminToken(token)) {
    return next();
  }
  const pass =
    req.headers['x-admin-password'] ||
    (req.body && req.body.adminPassword) ||
    req.query.adminPassword;
  if (process.env.ADMIN_PASSWORD && pass === process.env.ADMIN_PASSWORD) {
    return next();
  }
  return res.status(401).json({ message: 'Unauthorized. Please unlock admin again.' });
};

const ALIAS_MAP = {
  goldman: 'Goldman Sachs',
  goldmansachs: 'Goldman Sachs',
  intel: 'Intel',
  intelcorporation: 'Intel',
  capital: 'Capital One',
  electronic: 'Electronic Arts',
  epic: 'Epic Systems',
  five: 'Five Rings',
  hewlett: 'Hewlett Packard Enterprise',
  hudson: 'Hudson River Trading',
  jane: 'Jane Street',
  josh: 'Josh Technology Group',
  lockheed: 'Lockheed Martin',
  magic: 'Magic Leap',
  mercado: 'Mercado Libre',
  palo: 'Palo Alto Networks',
  pocket: 'Pocket Gems',
  riot: 'Riot Games',
  tower: 'Tower Research Capital',
  two: 'Two Sigma',
  virtu: 'Virtu Financial'
};

const toSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);

const normalizeCompanyKey = (company) =>
  String(company || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const canonicalCompanyName = (company) => {
  const trimmed = String(company || '').trim();
  const key = normalizeCompanyKey(trimmed);
  return ALIAS_MAP[key] || trimmed;
};

const normalizeUrl = (url) =>
  String(url || '').trim().toLowerCase().replace(/\/+$/, '');

const makeCompanySlug = (company) =>
  `${toSlug(company)}-interview-experiences`;

const resolveFavicon = (company, providedUrl) => {
  const cleanUrl = String(providedUrl || '').trim();
  if (cleanUrl && !cleanUrl.startsWith('data:')) {
    return /^https?:\/\//i.test(cleanUrl)
      ? cleanUrl
      : `https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanUrl)}&sz=128`;
  }
  const domainGuess = String(company || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return domainGuess ? `https://www.google.com/s2/favicons?domain=${domainGuess}.com&sz=128` : '';
};

const extractHubSeoFields = (body = {}) => ({
  h1: String(body.h1 || '').trim().slice(0, 200),
  seoTitle: String(body.seoTitle || '').trim().slice(0, 180),
  seoDescription: String(body.seoDescription || '').trim().slice(0, 300),
  seoCanonical: String(body.seoCanonical || '').trim().slice(0, 300),
  ogTitle: String(body.ogTitle || '').trim().slice(0, 180),
  ogDescription: String(body.ogDescription || '').trim().slice(0, 300),
  ogImage: String(body.ogImage || '').trim().slice(0, 400),
  targetKeyword: String(body.targetKeyword || '').trim().slice(0, 220)
});

const sanitizeFaqs = (faqs) =>
  Array.isArray(faqs)
    ? faqs
        .filter((f) => f && String(f.question || '').trim() && String(f.answer || '').trim())
        .slice(0, 8)
        .map((f) => ({
          question: String(f.question).trim().slice(0, 260),
          answer: String(f.answer).trim().slice(0, 1000)
        }))
    : [];

const sanitizeLinkForPublic = (l, usedSlugs = null) => {
  const content = String(l.content || '').trim();
  const hasArticle = Boolean(content);
  const baseSlug = toSlug(l.articleSlug || l.slug || l.title) || 'interview-experience';
  let articleSlug = baseSlug;
  if (usedSlugs) {
    let n = 2;
    while (usedSlugs.has(articleSlug)) {
      articleSlug = `${baseSlug.slice(0, 94)}-${n}`;
      n += 1;
    }
    usedSlugs.add(articleSlug);
  }
  return {
    _id: l._id,
    title: l.title,
    articleSlug,
    summary: String(l.summary || '').trim(),
    content,
    hasArticle,
    role: l.role || 'SDE / Intern',
    verdict: ['Selected', 'Rejected', 'Pending'].includes(l.verdict) ? l.verdict : 'Selected',
    offerType: ['Off-Campus', 'On-Campus', 'Referral'].includes(l.offerType) ? l.offerType : 'Off-Campus',
    batch: cleanBatch(l.batch),
    source: normalizeSourceLabel(l.source, l.url),
    seoTitle: l.seoTitle || '',
    seoDescription: l.seoDescription || '',
    targetKeyword: l.targetKeyword || '',
    faqs: sanitizeFaqs(l.faqs),
    status: l.status || 'published'
  };
};

const linkDedupeKey = (l) => {
  const normU = normalizeUrl(l.url);
  if (normU) return `u:${normU}`;
  const slug = String(l.articleSlug || '').trim().toLowerCase();
  if (slug) return `s:${slug}`;
  return `t:${String(l.title || '').trim().toLowerCase()}`;
};

async function findExistingHub(companyName) {
  const canonical = canonicalCompanyName(companyName);
  const slug = makeCompanySlug(canonical);
  const existing = await InterviewExperience.findOne({ slug });
  if (existing) return existing;

  const targetKey = normalizeCompanyKey(canonical);
  const candidates = await InterviewExperience.find({});
  return candidates.find((doc) => normalizeCompanyKey(doc.company) === targetKey) || null;
}

// Public: List all Company Experience Hubs (zero outbound source URLs exposed)
router.get('/', async (req, res) => {
  try {
    const items = await InterviewExperience.find(
      {},
      'company slug title h1 summary logoUrl seoTitle seoDescription targetKeyword links views updatedAt'
    )
      .sort({ company: 1 })
      .limit(500)
      .lean();

    const dedupedMap = new Map();

    for (const item of items) {
      const pubLinks = (item.links || []).filter((l) => l.status !== 'pending');
      if (!pubLinks.length) continue;

      const key = normalizeCompanyKey(item.company);
      if (!dedupedMap.has(key)) {
        const seenKeys = new Set();
        const usedSlugs = new Set();
        const uniqueLinks = [];
        for (const l of pubLinks) {
          const dk = linkDedupeKey(l);
          if (seenKeys.has(dk)) continue;
          seenKeys.add(dk);
          const pub = sanitizeLinkForPublic(l, usedSlugs);
          delete pub.content;
          delete pub.faqs;
          uniqueLinks.push(pub);
        }

        dedupedMap.set(key, {
          _id: item._id,
          company: item.company,
          slug: item.slug,
          title: item.title,
          h1: item.h1 || item.title,
          summary: item.summary,
          logoUrl: item.logoUrl,
          seoTitle: item.seoTitle || '',
          seoDescription: item.seoDescription || '',
          views: item.views || 0,
          experienceCount: uniqueLinks.length,
          articleCount: uniqueLinks.filter((x) => x.hasArticle).length,
          links: uniqueLinks,
          _seenKeys: seenKeys,
          _usedSlugs: usedSlugs
        });
      } else {
        const existing = dedupedMap.get(key);
        for (const l of pubLinks) {
          const dk = linkDedupeKey(l);
          if (!existing._seenKeys.has(dk)) {
            existing._seenKeys.add(dk);
            const pub = sanitizeLinkForPublic(l, existing._usedSlugs);
            delete pub.content;
            delete pub.faqs;
            existing.links.push(pub);
          }
        }
        existing.experienceCount = existing.links.length;
        existing.articleCount = existing.links.filter((x) => x.hasArticle).length;
        existing.views += item.views || 0;
      }
    }

    const formatted = Array.from(dedupedMap.values()).map(({ _seenKeys, _usedSlugs, ...rest }) => rest);
    res.set('Cache-Control', 'no-store');
    res.json(formatted);
  } catch (err) {
    console.error('GET /api/experiences error:', err);
    res.status(500).json({ message: 'Failed to load interview experiences' });
  }
});

// Admin: Summary list of all hubs (includes pending & empty hubs, excludes heavy article text)
router.get('/admin/all', verifyAdmin, async (req, res) => {
  try {
    const items = await InterviewExperience.find(
      {},
      'company slug title h1 summary logoUrl views updatedAt links._id links.status links.content'
    )
      .sort({ company: 1 })
      .limit(500)
      .lean();

    const formatted = items.map((doc) => {
      const list = Array.isArray(doc.links) ? doc.links : [];
      return {
        _id: doc._id,
        company: doc.company,
        slug: doc.slug,
        title: doc.title,
        h1: doc.h1 || doc.title,
        summary: doc.summary,
        logoUrl: doc.logoUrl,
        views: doc.views || 0,
        updatedAt: doc.updatedAt,
        totalCount: list.length,
        pendingCount: list.filter((l) => l.status === 'pending').length,
        articleCount: list.filter((l) => Boolean(String(l.content || '').trim())).length
      };
    });

    res.set('Cache-Control', 'no-store');
    res.json(formatted);
  } catch (err) {
    console.error('GET /api/experiences/admin/all error:', err);
    res.status(500).json({ message: 'Failed to load admin experiences' });
  }
});

// Admin: Fetch single full hub by ID (includes pending & admin-only reference URLs)
router.get('/admin/:id', verifyAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid experience hub ID.' });
    }
    const doc = await InterviewExperience.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ message: 'Experience hub not found.' });
    res.set('Cache-Control', 'no-store');
    res.json(doc);
  } catch (err) {
    console.error('GET /api/experiences/admin/:id error:', err);
    res.status(500).json({ message: 'Failed to load experience hub.' });
  }
});

// Public: Single Experience Article by companySlug + articleSlug (zero outbound URLs)
router.get('/:companySlug/:articleSlug', async (req, res) => {
  try {
    const companySlug = String(req.params.companySlug || '').trim().toLowerCase();
    const articleSlug = String(req.params.articleSlug || '').trim().toLowerCase();
    const item = await InterviewExperience.findOne({ slug: companySlug }).lean();
    if (!item) return res.status(404).json({ message: 'Company interview experiences not found' });

    const usedSlugs = new Set();
    const pubLinks = (item.links || [])
      .filter((l) => l.status !== 'pending')
      .map((l) => sanitizeLinkForPublic(l, usedSlugs));

    const article = pubLinks.find((l) => l.articleSlug === articleSlug && l.hasArticle);
    if (!article) return res.status(404).json({ message: 'Interview experience article not found' });

    const related = pubLinks
      .filter((l) => l.hasArticle && l.articleSlug !== article.articleSlug)
      .slice(0, 6)
      .map(({ content, faqs, ...rest }) => rest);

    res.set('Cache-Control', 'no-store');
    res.json({
      hub: {
        _id: item._id,
        company: item.company,
        slug: item.slug,
        title: item.title,
        h1: item.h1 || item.title,
        logoUrl: item.logoUrl || ''
      },
      article,
      related
    });
  } catch (err) {
    console.error('GET /api/experiences/:companySlug/:articleSlug error:', err);
    res.status(500).json({ message: 'Error loading interview experience article' });
  }
});

// Public: Single Company Experience Hub (zero outbound source URLs exposed)
router.get('/:slug', async (req, res) => {
  try {
    const item = await InterviewExperience.findOne({ slug: req.params.slug.toLowerCase() }).lean();
    if (!item) return res.status(404).json({ message: 'Company interview experiences not found' });
    const usedSlugs = new Set();
    const pubLinks = (item.links || [])
      .filter((l) => l.status !== 'pending')
      .map((l) => sanitizeLinkForPublic(l, usedSlugs));
    res.set('Cache-Control', 'no-store');
    res.json({
      ...item,
      links: pubLinks,
      experienceCount: pubLinks.length,
      articleCount: pubLinks.filter((x) => x.hasArticle).length
    });
  } catch (err) {
    res.status(500).json({ message: 'Error loading company experiences' });
  }
});

// Public Student Submission: Submit an Interview Experience Link (lands as pending)
router.post('/submit', async (req, res) => {
  try {
    const { company, title, url, role, verdict, offerType, batch } = req.body;
    if (!company || !url || !/^https?:\/\//i.test(url.trim())) {
      return res.status(400).json({ message: 'Company name and a valid http/https link are required.' });
    }

    const cleanCompany = canonicalCompanyName(company);
    const slug = makeCompanySlug(cleanCompany);
    const cleanTitle = String(title || `${cleanCompany} ${role || 'SDE'} Interview Experience`).trim().slice(0, 220);
    const newEntry = {
      title: cleanTitle,
      url: String(url).trim().slice(0, 500),
      articleSlug: toSlug(cleanTitle),
      summary: '',
      content: '',
      role: String(role || 'SDE / Intern').trim().slice(0, 100),
      verdict: ['Selected', 'Rejected', 'Pending'].includes(verdict) ? verdict : 'Selected',
      offerType: ['Off-Campus', 'On-Campus', 'Referral'].includes(offerType) ? offerType : 'Off-Campus',
      batch: cleanBatch(batch),
      source: detectSource(url),
      faqs: [],
      status: 'pending'
    };

    const existing = await findExistingHub(cleanCompany);
    if (existing) {
      const seenUrls = new Set(existing.links.map((x) => normalizeUrl(x.url)).filter(Boolean));
      if (!seenUrls.has(normalizeUrl(newEntry.url))) {
        existing.links.push(newEntry);
        await existing.save();
      }
    } else {
      await InterviewExperience.create({
        company: cleanCompany,
        slug,
        title: `${cleanCompany} Interview Experiences`,
        summary: `Candidate interview experiences and structured round-by-round notes for ${cleanCompany}.`,
        logoUrl: resolveFavicon(cleanCompany, ''),
        links: [newEntry]
      });
    }

    res.status(201).json({
      success: true,
      message: 'Submitted! It will appear on the company page after quick admin verification.'
    });
  } catch (err) {
    console.error('POST /api/experiences/submit error:', err);
    res.status(500).json({ message: 'Failed to submit link' });
  }
});

// Helper: Normalize an incoming link/article array for POST/PUT
const normalizeLinks = (links, cleanCompany) => {
  if (!Array.isArray(links)) return [];
  const usedSlugs = new Set();
  return links
    .filter((l) => l && (String(l.title || '').trim() || String(l.url || '').trim() || String(l.content || '').trim()))
    .map((l) => {
      const rawUrl = String(l.url || '').trim().slice(0, 500);
      const cleanTitle = String(l.title || `${cleanCompany} Interview Experience`).trim().slice(0, 220);
      const content = String(l.content || '');
      const baseSlug = toSlug(l.articleSlug || cleanTitle) || 'interview-experience';
      let articleSlug = baseSlug;
      let n = 2;
      while (usedSlugs.has(articleSlug)) {
        articleSlug = `${baseSlug.slice(0, 94)}-${n}`;
        n += 1;
      }
      usedSlugs.add(articleSlug);

      const out = {
        title: cleanTitle,
        url: rawUrl,
        articleSlug,
        summary: String(l.summary || '').trim().slice(0, 400),
        content,
        role: String(l.role || 'SDE / Intern').trim().slice(0, 100),
        verdict: ['Selected', 'Rejected', 'Pending'].includes(l.verdict) ? l.verdict : 'Selected',
        offerType: ['Off-Campus', 'On-Campus', 'Referral'].includes(l.offerType) ? l.offerType : 'Off-Campus',
        batch: cleanBatch(l.batch),
        source: normalizeSourceLabel(l.source, rawUrl),
        seoTitle: String(l.seoTitle || '').trim().slice(0, 180),
        seoDescription: String(l.seoDescription || '').trim().slice(0, 300),
        targetKeyword: String(l.targetKeyword || '').trim().slice(0, 200),
        faqs: sanitizeFaqs(l.faqs),
        status: l.status === 'pending' ? 'pending' : 'published'
      };
      if (l._id && mongoose.Types.ObjectId.isValid(l._id)) {
        out._id = l._id;
      }
      return out;
    });
};

// Admin: Create or Append Experience Hubs / Articles
router.post('/', verifyAdmin, async (req, res) => {
  try {
    const { company, slug: reqSlug, title, summary, logoUrl, links, replaceAll } = req.body;
    if (!company || !String(company).trim()) {
      return res.status(400).json({ message: 'Company name is required.' });
    }

    const cleanCompany = canonicalCompanyName(company);
    const cleanLinks = normalizeLinks(links, cleanCompany);
    const seoFields = extractHubSeoFields(req.body);
    const slug = toSlug(reqSlug || makeCompanySlug(cleanCompany));

    const existing = await findExistingHub(cleanCompany);
    if (existing) {
      if (title) existing.title = String(title).trim().slice(0, 180);
      if (summary !== undefined) existing.summary = String(summary).trim().slice(0, 400);
      if (logoUrl !== undefined && String(logoUrl).trim()) {
        existing.logoUrl = resolveFavicon(cleanCompany, logoUrl);
      }
      Object.assign(existing, seoFields);

      if (replaceAll) {
        existing.links = cleanLinks;
      } else {
        const seen = new Set(existing.links.map(linkDedupeKey));
        cleanLinks.forEach((nl) => {
          const dk = linkDedupeKey(nl);
          if (!seen.has(dk)) {
            existing.links.push(nl);
            seen.add(dk);
          }
        });
      }
      existing.markModified('links');
      await existing.save();
      return res.json(existing);
    }

    const created = await InterviewExperience.create({
      company: cleanCompany,
      slug,
      title: String(title || `${cleanCompany} Interview Experiences`).trim().slice(0, 180),
      summary:
        String(summary || '').trim().slice(0, 400) ||
        `Structured ${cleanCompany} interview experiences and round-by-round notes on TechUpdates.`,
      logoUrl: resolveFavicon(cleanCompany, logoUrl),
      ...seoFields,
      links: cleanLinks
    });

    res.status(201).json(created);
  } catch (err) {
    console.error('POST /api/experiences error:', err);
    res.status(500).json({ message: err.message || 'Failed to save experience hub' });
  }
});

// Admin: Full Update of an Experience Hub (metadata, SEO, all entries & articles)
router.put('/:id', verifyAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid experience hub ID.' });
    }

    const existing = await InterviewExperience.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Experience hub not found.' });
    }

    const cleanCompany = String(req.body.company || existing.company).trim();
    const nextSlug = toSlug(req.body.slug || existing.slug || makeCompanySlug(cleanCompany));
    const nextTitle = String(req.body.title || `${cleanCompany} Interview Experiences`).trim().slice(0, 180);

    if (!cleanCompany || !nextSlug || !nextTitle) {
      return res.status(400).json({ message: 'Company, Slug, and Title are required.' });
    }

    if (nextSlug !== existing.slug) {
      const dupSlug = await InterviewExperience.findOne({ slug: nextSlug, _id: { $ne: existing._id } }).lean();
      if (dupSlug) {
        return res.status(409).json({ message: `Slug "${nextSlug}" is already used by another company.` });
      }
    }

    if (cleanCompany.toLowerCase() !== existing.company.toLowerCase()) {
      const dupComp = await InterviewExperience.findOne({ company: cleanCompany, _id: { $ne: existing._id } }).lean();
      if (dupComp) {
        return res.status(409).json({ message: `Company "${cleanCompany}" already exists.` });
      }
    }

    existing.company = cleanCompany;
    existing.slug = nextSlug;
    existing.title = nextTitle;
    existing.summary = String(req.body.summary ?? existing.summary ?? '').trim().slice(0, 400);

    const rawLogo = req.body.logoUrl !== undefined ? String(req.body.logoUrl).trim() : existing.logoUrl;
    existing.logoUrl = rawLogo.startsWith('data:') ? '' : rawLogo;

    Object.assign(existing, extractHubSeoFields(req.body));

    if (Array.isArray(req.body.links)) {
      existing.links = normalizeLinks(req.body.links, cleanCompany);
      existing.markModified('links');
    }

    await existing.save();
    res.json(existing);
  } catch (err) {
    console.error('PUT /api/experiences/:id error:', err);
    res.status(500).json({ message: err.message || 'Failed to update experience hub' });
  }
});

// Admin: Approve a single pending entry inside a company hub
router.patch('/:id/approve/:linkId', verifyAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid experience hub ID.' });
    }
    const doc = await InterviewExperience.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Company hub not found' });
    const sub = doc.links.id(req.params.linkId);
    if (sub) {
      sub.status = 'published';
      await doc.save();
    }
    res.json(doc);
  } catch (err) {
    res.status(500).json({ message: 'Failed to approve entry' });
  }
});

// Admin: Delete entire Company Experience Hub
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid experience hub ID.' });
    }
    const deleted = await InterviewExperience.findByIdAndDelete(req.params.id).lean();
    if (!deleted) return res.status(404).json({ message: 'Experience hub not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete experience hub' });
  }
});

module.exports = router;
