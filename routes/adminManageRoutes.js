const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Job = require('../models/Job');
const OAQuestion = require('../models/OAQuestion');
const BlogPost = require('../models/BlogPost');
const { resolveCompanyFavicon } = require('../utils/companyLogo');

const router = express.Router();

const TOKEN_SECRET = process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || 'tu-admin-agent-secret';

const verifyAdminToken = (token) => {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Boolean(parsed && parsed.role === 'admin' && Date.now() < parsed.exp);
  } catch {
    return false;
  }
};

const verifyAdmin = (req, res, next) => {
  if (!verifyAdminToken(req.headers['x-admin-token'])) {
    return res.status(401).json({ message: 'Session expired or unauthorized. Please sign in again.' });
  }
  next();
};

const readBody = (req) =>
  new Promise((resolve) => {
    if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
      return resolve(req.body);
    }
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) req.destroy();
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });

const toSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

const slugToReadableTitle = (slug) =>
  String(slug || '')
    .split('-')
    .filter(Boolean)
    .map((w) => {
      if (/^(ii|iii|iv|vi|vii|viii|ix|bst|dfs|bfs|dp|sql|lru|lfu|os|dbms|cn|oops|ai|ml|oa|sde)$/i.test(w)) {
        return w.toUpperCase();
      }
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');

const sanitizeLogoUrl = (raw) => {
  const s = String(raw || '').trim();
  if (!s || s.startsWith('data:')) return '';
  return s.slice(0, 500);
};

const resolveLogo = async (company, refUrl = '') => {
  const cleanCompany = String(company || '').trim();
  if (!cleanCompany) return '';
  try {
    const res = await resolveCompanyFavicon(cleanCompany, refUrl);
    if (res && res.logoUrl && !res.logoUrl.startsWith('data:')) return res.logoUrl;
  } catch {}
  const domainGuess = cleanCompany.toLowerCase().replace(/[^a-z0-9]/g, '');
  return domainGuess ? `https://www.google.com/s2/favicons?domain=${domainGuess}.com&sz=128` : '';
};

const detectSource = (url) => {
  const u = String(url || '').toLowerCase();
  if (u.includes('leetcode.com')) return 'LeetCode';
  if (u.includes('geeksforgeeks.org')) return 'GeeksforGeeks';
  if (u.includes('codeforces.com')) return 'Codeforces';
  if (u.includes('codechef.com')) return 'CodeChef';
  if (u.includes('hackerrank.com')) return 'HackerRank';
  if (u.includes('hackerearth.com')) return 'HackerEarth';
  if (u.includes('naukri.com') || u.includes('codingninjas.com')) return 'CodingNinjas';
  if (u.includes('takeuforward.org')) return 'TakeUForward';
  if (u.includes('medium.com')) return 'Medium';
  if (u.includes('github.com')) return 'GitHub';
  return 'External Source';
};

const isBlockedHost = (hostname) => {
  const h = String(hostname || '').toLowerCase();
  return (
    !h ||
    h === 'localhost' ||
    h === '::1' ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  );
};

const decodeEntities = (s) =>
  String(s || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");

const fetchSingleOaLink = async (rawUrl) => {
  const cleanedUrl = String(rawUrl || '').trim();
  const source = detectSource(cleanedUrl);
  const lcMatch = cleanedUrl.match(/leetcode\.com\/problems\/([a-z0-9-]+)/i);

  if (lcMatch) {
    const titleSlug = lcMatch[1].toLowerCase();
    const canonical = `https://leetcode.com/problems/${titleSlug}/`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const resp = await fetch('https://leetcode.com/graphql', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Referer: canonical,
          Origin: 'https://leetcode.com',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0'
        },
        body: JSON.stringify({
          operationName: 'questionData',
          variables: { titleSlug },
          query: 'query questionData($titleSlug: String!) { question(titleSlug: $titleSlug) { title difficulty topicTags { name } } }'
        })
      });
      if (resp.ok) {
        const json = await resp.json();
        const q = json && json.data && json.data.question;
        if (q && q.title) {
          return {
            title: q.title,
            url: canonical,
            source: 'LeetCode',
            examName: 'Online Assessment',
            topic: (q.topicTags && q.topicTags[0] && q.topicTags[0].name) || 'DSA',
            difficulty: ['Easy', 'Medium', 'Hard'].includes(q.difficulty) ? q.difficulty : 'Medium',
            batch: '2026 / 2027'
          };
        }
      }
    } catch {} finally {
      clearTimeout(timer);
    }
    return {
      title: slugToReadableTitle(titleSlug),
      url: canonical,
      source: 'LeetCode',
      examName: 'Online Assessment',
      topic: 'DSA',
      difficulty: 'Medium',
      batch: '2026 / 2027'
    };
  }

  let parsedTitle = '';
  try {
    const u = new URL(cleanedUrl);
    if (/^https?:$/i.test(u.protocol) && !isBlockedHost(u.hostname)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const resp = await fetch(cleanedUrl, {
          signal: controller.signal,
          redirect: 'follow',
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0' }
        });
        if (resp.ok) {
          const html = await resp.text();
          const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
          if (m) {
            parsedTitle = decodeEntities(m[1])
              .replace(/\s*[|\-–]\s*(geeksforgeeks|leetcode|codeforces|codechef|hackerrank|hackerearth|naukri|codingninjas).*$/i, '')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 180);
          }
        }
      } finally {
        clearTimeout(timer);
      }
    }
  } catch {}

  const pathPart = cleanedUrl
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/[?#].*$/, '')
    .split('/')
    .filter(Boolean)
    .pop();

  return {
    title: parsedTitle || slugToReadableTitle(pathPart || 'OA Coding Problem'),
    url: cleanedUrl,
    source,
    examName: 'Online Assessment',
    topic: 'DSA',
    difficulty: 'Medium',
    batch: '2026 / 2027'
  };
};

// Apply 2FA token check to all routes in this router
router.use(verifyAdmin);

// =========================================================================
// 1. OA QUESTIONS CRUD
// =========================================================================

router.post('/oa/fetch-links', async (req, res) => {
  try {
    const body = await readBody(req);
    const rawUrls = Array.isArray(body.urls)
      ? body.urls
      : String(body.text || '').split(/\r?\n/);

    const unique = [];
    const seen = new Set();
    for (const line of rawUrls) {
      const m = String(line || '').match(/https?:\/\/[^\s"'<>]+/i);
      if (!m) continue;
      const url = m[0].replace(/[.,;)]+$/, '');
      const key = url.toLowerCase().replace(/\/+$/, '');
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(url);
      }
    }

    if (!unique.length) {
      return res.status(400).json({ message: 'Paste at least one valid http/https link.' });
    }

    const results = [];
    for (let i = 0; i < unique.length; i += 4) {
      const chunk = unique.slice(i, i + 4);
      const out = await Promise.all(chunk.map(fetchSingleOaLink));
      results.push(...out);
    }

    res.json({ links: results });
  } catch (err) {
    console.error('POST /oa/fetch-links error:', err);
    res.status(500).json({ message: 'Failed to fetch OA links.' });
  }
});

router.get('/oa', async (req, res) => {
  try {
    const items = await OAQuestion.find({}, 'company slug title summary logoUrl views updatedAt links._id')
      .sort({ company: 1 })
      .limit(500)
      .lean();
    res.set('Cache-Control', 'no-store');
    res.json(
      items.map((o) => ({
        _id: o._id,
        company: o.company,
        slug: o.slug,
        title: o.title,
        summary: o.summary,
        logoUrl: o.logoUrl,
        views: o.views || 0,
        questionCount: Array.isArray(o.links) ? o.links.length : 0,
        updatedAt: o.updatedAt
      }))
    );
  } catch (err) {
    console.error('GET /oa error:', err);
    res.status(500).json({ message: 'Failed to load OA hubs.' });
  }
});

router.get('/oa/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid OA hub ID.' });
    }
    const doc = await OAQuestion.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ message: 'OA hub not found.' });
    res.set('Cache-Control', 'no-store');
    res.json(doc);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load OA hub.' });
  }
});

const normalizeOaLinks = (links) =>
  (Array.isArray(links) ? links : [])
    .filter((l) => l && (String(l.title || '').trim() || String(l.url || '').trim()))
    .map((l) => {
      const url = String(l.url || '').trim().slice(0, 500);
      const out = {
        title: String(l.title || 'OA Coding Problem').trim().slice(0, 220),
        url,
        source: String(l.source || detectSource(url)).trim().slice(0, 60),
        examName: String(l.examName || 'Online Assessment').trim().slice(0, 100),
        topic: String(l.topic || 'DSA').trim().slice(0, 100),
        difficulty: ['Easy', 'Medium', 'Hard'].includes(l.difficulty) ? l.difficulty : 'Medium',
        batch: String(l.batch || '2026 / 2027').trim().slice(0, 50)
      };
      if (l._id && mongoose.Types.ObjectId.isValid(l._id)) out._id = l._id;
      return out;
    });

router.post('/oa', async (req, res) => {
  try {
    const body = await readBody(req);
    const company = String(body.company || '').trim();
    if (!company) return res.status(400).json({ message: 'Company name is required.' });

    const slug = toSlug(body.slug || `${company}-oa-questions`);
    if (!slug) return res.status(400).json({ message: 'Invalid slug.' });

    const dup = await OAQuestion.findOne({ $or: [{ slug }, { company }] }).lean();
    if (dup) {
      return res.status(409).json({ message: `OA hub for "${dup.company}" already exists.` });
    }

    const logoUrl = sanitizeLogoUrl(body.logoUrl) || (await resolveLogo(company));
    const created = await OAQuestion.create({
      company,
      slug,
      title: String(body.title || `${company} Online Assessment (OA) Questions`).trim(),
      summary: String(body.summary || `Curated ${company} OA coding questions on TechUpdates.`).trim(),
      logoUrl,
      links: normalizeOaLinks(body.links)
    });

    res.status(201).json(created);
  } catch (err) {
    console.error('POST /oa error:', err);
    res.status(500).json({ message: err.message || 'Failed to create OA hub.' });
  }
});

router.put('/oa/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid OA hub ID.' });
    }
    const existing = await OAQuestion.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'OA hub not found.' });

    const body = await readBody(req);
    const company = String(body.company || existing.company).trim();
    const slug = toSlug(body.slug || existing.slug || `${company}-oa-questions`);
    if (!company || !slug) return res.status(400).json({ message: 'Company and valid slug are required.' });

    const dup = await OAQuestion.findOne({ slug, _id: { $ne: existing._id } }).lean();
    if (dup) return res.status(409).json({ message: `Slug "${slug}" is already in use.` });

    existing.company = company;
    existing.slug = slug;
    existing.title = String(body.title || `${company} Online Assessment (OA) Questions`).trim();
    existing.summary = String(body.summary ?? existing.summary ?? '').trim();
    existing.logoUrl = sanitizeLogoUrl(body.logoUrl);
    if (Array.isArray(body.links)) {
      existing.links = normalizeOaLinks(body.links);
      existing.markModified('links');
    }

    await existing.save();
    res.json(existing);
  } catch (err) {
    console.error('PUT /oa/:id error:', err);
    res.status(500).json({ message: err.message || 'Failed to update OA hub.' });
  }
});

router.delete('/oa/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid OA hub ID.' });
    }
    const deleted = await OAQuestion.findByIdAndDelete(req.params.id).lean();
    if (!deleted) return res.status(404).json({ message: 'OA hub not found.' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete OA hub.' });
  }
});

// =========================================================================
// 2. BLOG POSTS CRUD (MongoDB text-only; auto-seeds from data/blogPosts.js)
// =========================================================================

const loadSeedBlogs = () => {
  try {
    const mod = require('../data/blogPosts');
    return Array.isArray(mod) ? mod : [];
  } catch {
    return [];
  }
};

const ensureSeedBlogs = async () => {
  const count = await BlogPost.countDocuments();
  if (count > 0) return;
  const seeds = loadSeedBlogs();
  if (!seeds.length) return;
  const docs = seeds.map((p, idx) => ({
    slug: toSlug(p.slug || p.title),
    title: String(p.title || 'Untitled Post').trim(),
    category: String(p.category || 'Guide').trim(),
    readTime: String(p.readTime || '5 min read').trim(),
    displayDate: String(p.displayDate || '').trim(),
    publishedAt: String(p.publishedAt || '').slice(0, 10),
    updatedAtDate: String(p.updatedAt || p.publishedAt || '').slice(0, 10),
    summary: String(p.summary || '').trim(),
    description: String(p.description || p.summary || '').trim(),
    targetKeyword: '',
    sections: Array.isArray(p.sections)
      ? p.sections.map((sec, sIdx) => ({
          id: toSlug(sec.id || sec.heading || `section-${sIdx + 1}`),
          heading: String(sec.heading || `Section ${sIdx + 1}`).trim(),
          paragraphs: Array.isArray(sec.paragraphs) ? sec.paragraphs.map((x) => String(x).trim()).filter(Boolean) : [],
          bullets: Array.isArray(sec.bullets) ? sec.bullets.map((x) => String(x).trim()).filter(Boolean) : [],
          cta: sec.cta && sec.cta.label && sec.cta.href
            ? { label: String(sec.cta.label).trim(), href: String(sec.cta.href).trim() }
            : { label: '', href: '' }
        }))
      : [],
    order: idx + 1
  }));
  await BlogPost.insertMany(docs, { ordered: false }).catch(() => {});
};

const normalizeBlogSections = (sections) =>
  (Array.isArray(sections) ? sections : [])
    .filter((s) => s && String(s.heading || '').trim())
    .map((s, idx) => ({
      id: toSlug(s.id || s.heading || `section-${idx + 1}`) || `section-${idx + 1}`,
      heading: String(s.heading).trim(),
      paragraphs: Array.isArray(s.paragraphs)
        ? s.paragraphs.map((p) => String(p).trim()).filter(Boolean)
        : String(s.paragraphs || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean),
      bullets: Array.isArray(s.bullets)
        ? s.bullets.map((b) => String(b).trim()).filter(Boolean)
        : String(s.bullets || '').split(/\r?\n/).map((b) => b.trim()).filter(Boolean),
      cta: s.cta && (s.cta.label || s.cta.href)
        ? { label: String(s.cta.label || '').trim(), href: String(s.cta.href || '').trim() }
        : { label: '', href: '' }
    }));

router.get('/blog', async (req, res) => {
  try {
    await ensureSeedBlogs();
    const posts = await BlogPost.find({}, 'slug title category readTime displayDate publishedAt updatedAtDate summary sections.heading order')
      .sort({ order: 1, createdAt: -1 })
      .lean();
    res.set('Cache-Control', 'no-store');
    res.json(
      posts.map((p) => ({
        _id: p._id,
        slug: p.slug,
        title: p.title,
        category: p.category,
        readTime: p.readTime,
        displayDate: p.displayDate,
        publishedAt: p.publishedAt,
        updatedAtDate: p.updatedAtDate,
        summary: p.summary,
        sectionCount: Array.isArray(p.sections) ? p.sections.length : 0,
        order: p.order
      }))
    );
  } catch (err) {
    console.error('GET /blog error:', err);
    res.status(500).json({ message: 'Failed to load blog posts.' });
  }
});

router.get('/blog/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid blog post ID.' });
    }
    const post = await BlogPost.findById(req.params.id).lean();
    if (!post) return res.status(404).json({ message: 'Blog post not found.' });
    res.set('Cache-Control', 'no-store');
    res.json(post);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load blog post.' });
  }
});

router.post('/blog', async (req, res) => {
  try {
    const body = await readBody(req);
    const title = String(body.title || '').trim();
    const slug = toSlug(body.slug || title);
    if (!title || !slug) return res.status(400).json({ message: 'Title and valid slug are required.' });

    const dup = await BlogPost.findOne({ slug }).lean();
    if (dup) return res.status(409).json({ message: `Blog slug "${slug}" already exists.` });

    const today = new Date().toISOString().slice(0, 10);
    const count = await BlogPost.countDocuments();
    const created = await BlogPost.create({
      slug,
      title,
      category: String(body.category || 'Guide').trim(),
      readTime: String(body.readTime || '5 min read').trim(),
      displayDate: String(body.displayDate || today).trim(),
      publishedAt: String(body.publishedAt || today).slice(0, 10),
      updatedAtDate: String(body.updatedAtDate || today).slice(0, 10),
      summary: String(body.summary || '').trim(),
      description: String(body.description || body.summary || '').trim(),
      targetKeyword: String(body.targetKeyword || '').trim(),
      sections: normalizeBlogSections(body.sections),
      order: count + 1
    });

    res.status(201).json(created);
  } catch (err) {
    console.error('POST /blog error:', err);
    res.status(500).json({ message: err.message || 'Failed to create blog post.' });
  }
});

router.put('/blog/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid blog post ID.' });
    }
    const existing = await BlogPost.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Blog post not found.' });

    const body = await readBody(req);
    const title = String(body.title || existing.title).trim();
    const slug = toSlug(body.slug || existing.slug || title);
    if (!title || !slug) return res.status(400).json({ message: 'Title and valid slug are required.' });

    const dup = await BlogPost.findOne({ slug, _id: { $ne: existing._id } }).lean();
    if (dup) return res.status(409).json({ message: `Slug "${slug}" is already used.` });

    const today = new Date().toISOString().slice(0, 10);
    existing.slug = slug;
    existing.title = title;
    existing.category = String(body.category || 'Guide').trim();
    existing.readTime = String(body.readTime || '5 min read').trim();
    existing.displayDate = String(body.displayDate || '').trim();
    existing.publishedAt = String(body.publishedAt || existing.publishedAt || today).slice(0, 10);
    existing.updatedAtDate = String(body.updatedAtDate || today).slice(0, 10);
    existing.summary = String(body.summary || '').trim();
    existing.description = String(body.description || body.summary || '').trim();
    existing.targetKeyword = String(body.targetKeyword || '').trim();
    existing.sections = normalizeBlogSections(body.sections);
    existing.markModified('sections');

    await existing.save();
    res.json(existing);
  } catch (err) {
    console.error('PUT /blog/:id error:', err);
    res.status(500).json({ message: err.message || 'Failed to update blog post.' });
  }
});

router.delete('/blog/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid blog post ID.' });
    }
    const deleted = await BlogPost.findByIdAndDelete(req.params.id).lean();
    if (!deleted) return res.status(404).json({ message: 'Blog post not found.' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete blog post.' });
  }
});

// =========================================================================
// 3. JOBS CRUD (excludes heavy base64 companyImage; text-only safe)
// =========================================================================

router.get('/jobs', async (req, res) => {
  try {
    const status = String(req.query.status || 'all').toLowerCase();
    const q = String(req.query.q || '').trim();

    const filter = {};
    if (status === 'active') filter.isActive = { $ne: false };
    else if (status === 'expired') filter.isActive = false;

    if (q) {
      filter.$or = [
        { company: { $regex: q, $options: 'i' } },
        { title: { $regex: q, $options: 'i' } },
        { location: { $regex: q, $options: 'i' } },
        { source: { $regex: q, $options: 'i' } }
      ];
    }

    const [jobs, total, active, expired] = await Promise.all([
      Job.find(filter)
        .select('-companyImage')
        .sort({ createdAt: -1, _id: -1 })
        .limit(300)
        .lean(),
      Job.countDocuments(),
      Job.countDocuments({ isActive: { $ne: false } }),
      Job.countDocuments({ isActive: false })
    ]);

    res.set('Cache-Control', 'no-store');
    res.json({ jobs, counts: { total, active, expired } });
  } catch (err) {
    console.error('GET /jobs error:', err);
    res.status(500).json({ message: 'Failed to load jobs.' });
  }
});

router.get('/jobs/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid job ID.' });
    }
    const job = await Job.findById(req.params.id).select('-companyImage').lean();
    if (!job) return res.status(404).json({ message: 'Job not found.' });
    res.set('Cache-Control', 'no-store');
    res.json(job);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load job.' });
  }
});

const buildJobFields = async (body, fallbackCompany = '', fallbackApply = '') => {
  const company = String(body.company ?? fallbackCompany).trim();
  const applyLink = String(body.applyLink ?? fallbackApply).trim();
  const rawLogo = sanitizeLogoUrl(body.logoUrl);
  const logoUrl = rawLogo || (company ? await resolveLogo(company, applyLink) : '');

  const fields = {
    title: String(body.title || '').trim(),
    company,
    location: String(body.location || 'India').trim(),
    applyLink,
    content: String(body.content || ''),
    logoUrl
  };

  if (body.isActive !== undefined) fields.isActive = Boolean(body.isActive);
  if (body.source !== undefined) fields.source = String(body.source).trim() || 'manual';
  if (body.workMode !== undefined) fields.workMode = String(body.workMode).trim();
  if (body.isIntern !== undefined) fields.isIntern = Boolean(body.isIntern);
  if (body.domainCategory !== undefined) fields.domainCategory = String(body.domainCategory).trim();
  if (body.skills !== undefined) {
    fields.skills = Array.isArray(body.skills)
      ? body.skills.map((s) => String(s).trim()).filter(Boolean)
      : String(body.skills || '').split(',').map((s) => s.trim()).filter(Boolean);
  }
  if (body.highlights !== undefined) {
    fields.highlights = Array.isArray(body.highlights)
      ? body.highlights.map((h) => String(h).trim()).filter(Boolean)
      : String(body.highlights || '').split(/\r?\n/).map((h) => h.trim()).filter(Boolean);
  }
  return fields;
};

router.post('/jobs', async (req, res) => {
  try {
    const body = await readBody(req);
    const fields = await buildJobFields(body);
    if (!fields.title || !fields.company || !fields.applyLink) {
      return res.status(400).json({ message: 'Title, Company, and Apply Link are required.' });
    }
    const created = await Job.create(fields);
    const obj = created.toObject();
    delete obj.companyImage;
    res.status(201).json(obj);
  } catch (err) {
    console.error('POST /jobs error:', err);
    res.status(500).json({ message: err.message || 'Failed to create job.' });
  }
});

// Keep before /jobs/:id
router.delete('/jobs/bulk/expired', async (req, res) => {
  try {
    const result = await Job.deleteMany({ isActive: false });
    res.json({ deletedCount: result.deletedCount || 0 });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete expired jobs.' });
  }
});

router.put('/jobs/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid job ID.' });
    }
    const existing = await Job.findById(req.params.id).select('-companyImage').lean();
    if (!existing) return res.status(404).json({ message: 'Job not found.' });

    const body = await readBody(req);
    const fields = await buildJobFields(body, existing.company, existing.applyLink);
    if (!fields.title || !fields.company || !fields.applyLink) {
      return res.status(400).json({ message: 'Title, Company, and Apply Link are required.' });
    }

    const updated = await Job.findByIdAndUpdate(
      req.params.id,
      { $set: fields },
      { returnDocument: 'after' }
    ).select('-companyImage').lean();

    res.json(updated);
  } catch (err) {
    console.error('PUT /jobs/:id error:', err);
    res.status(500).json({ message: err.message || 'Failed to update job.' });
  }
});

router.patch('/jobs/:id/toggle', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid job ID.' });
    }
    const existing = await Job.findById(req.params.id).select('isActive').lean();
    if (!existing) return res.status(404).json({ message: 'Job not found.' });
    const nextActive = existing.isActive === false;
    const updated = await Job.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: nextActive } },
      { returnDocument: 'after' }
    ).select('-companyImage').lean();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: 'Failed to toggle job status.' });
  }
});

router.delete('/jobs/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid job ID.' });
    }
    const deleted = await Job.findByIdAndDelete(req.params.id).lean();
    if (!deleted) return res.status(404).json({ message: 'Job not found.' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete job.' });
  }
});

module.exports = router;
