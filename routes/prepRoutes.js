const express = require('express');
const mongoose = require('mongoose');
const PrepItem = require('../models/PrepItem');
const PrepCategory = require('../models/PrepCategory');
const Job = require('../models/Job');

const router = express.Router();

const DEFAULT_CATEGORIES = [
  { name: 'Company Wise DSA', slug: 'company-dsa', group: 'Sheets', order: 1 },
  { name: '20 DSA Patterns', slug: 'dsa-patterns', group: 'Sheets', order: 2 },
  { name: 'SQL Sheet', slug: 'sql', group: 'Sheets', order: 3 },
  { name: 'System Design', slug: 'system-design', group: 'Sheets', order: 4 },
  { name: 'Operating Systems', slug: 'os', group: 'Core CS & AI', order: 5 },
  { name: 'DBMS', slug: 'dbms', group: 'Core CS & AI', order: 6 },
  { name: 'Computer Networks', slug: 'cn', group: 'Core CS & AI', order: 7 },
  { name: 'OOPS', slug: 'oops', group: 'Core CS & AI', order: 8 },
  { name: 'GenAI & ML', slug: 'genai-ml', group: 'Core CS & AI', order: 9 }
];

const KNOWN_COMPANY_DOMAINS = {
  juspay: 'juspay.in',
  groww: 'groww.in',
  cred: 'cred.club',
  zerodha: 'zerodha.com',
  zoho: 'zoho.com',
  tcs: 'tcs.com',
  hcl: 'hcltech.com',
  hcltech: 'hcltech.com',
  jpmorgan: 'jpmorganchase.com',
  'jp morgan': 'jpmorganchase.com',
  'bank of america': 'bankofamerica.com',
  'goldman sachs': 'goldmansachs.com',
  'morgan stanley': 'morganstanley.com',
  'de shaw': 'deshaw.com',
  'american express': 'americanexpress.com',
  ey: 'ey.com',
  pwc: 'pwc.com',
  kpmg: 'kpmg.com',
  ibm: 'ibm.com',
  ltimindtree: 'ltimindtree.com',
  'tech mahindra': 'techmahindra.com',
  atlan: 'atlan.com',
  agoda: 'agoda.com',
  nasdaq: 'nasdaq.com',
  virtusa: 'virtusa.com',
  synchrony: 'synchrony.com',
  walmart: 'walmart.com',
  flipkart: 'flipkart.com',
  amazon: 'amazon.com',
  google: 'google.com',
  microsoft: 'microsoft.com',
  meta: 'meta.com',
  apple: 'apple.com',
  netflix: 'netflix.com',
  nvidia: 'nvidia.com',
  adobe: 'adobe.com',
  oracle: 'oracle.com',
  salesforce: 'salesforce.com',
  atlassian: 'atlassian.com',
  swiggy: 'swiggy.com',
  zomato: 'zomato.com',
  razorpay: 'razorpay.com',
  phonepe: 'phonepe.com',
  paytm: 'paytm.com',
  meesho: 'meesho.com',
  uber: 'uber.com',
  paypal: 'paypal.com',
  intuit: 'intuit.com',
  cisco: 'cisco.com',
  qualcomm: 'qualcomm.com',
  samsung: 'samsung.com',
  intel: 'intel.com',
  deloitte: 'deloitte.com',
  accenture: 'accenture.com',
  cognizant: 'cognizant.com',
  infosys: 'infosys.com',
  wipro: 'wipro.com',
  capgemini: 'capgemini.com'
};

const buildFaviconUrl = (domain) =>
  `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;

const resolvePrepLogoUrl = (rawLogo, companyName) => {
  const trimmed = String(rawLogo || '').trim();
  if (trimmed) {
    if (/^(https?:\/\/|\/)/i.test(trimmed)) return trimmed;
    const bare = trimmed.replace(/^www\./i, '').split('/')[0].trim();
    if (bare.includes('.')) return buildFaviconUrl(bare);
  }
  const norm = String(companyName || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!norm) return '';
  if (KNOWN_COMPANY_DOMAINS[norm]) {
    return buildFaviconUrl(KNOWN_COMPANY_DOMAINS[norm]);
  }
  const slug = norm.replace(/[^a-z0-9]/g, '');
  return slug ? buildFaviconUrl(`${slug}.com`) : '';
};

const checkAdmin = (req, res, next) => {
  const pw = req.headers['x-admin-password'];
  if (!process.env.ADMIN_PASSWORD || pw !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ message: 'Invalid admin password.' });
  }
  next();
};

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
      if (/^(ii|iii|iv|vi|vii|viii|ix|bst|dfs|bfs|dp|sql|lru|lfu)$/i.test(w)) {
        return w.toUpperCase();
      }
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ensureDefaultCategories = async () => {
  const count = await PrepCategory.countDocuments();
  if (count === 0) {
    await PrepCategory.insertMany(DEFAULT_CATEGORIES, { ordered: false }).catch(() => {});
  }
};

const buildAutoSummary = ({ title, companyName, problemCount }) => {
  if (companyName && problemCount > 0) {
    return `Practice ${problemCount} real coding interview questions asked in ${companyName} interviews, organized by topic and difficulty.`;
  }
  if (companyName) {
    return `Curated ${companyName} interview preparation sheet and top coding problems on TechUpdates.`;
  }
  if (problemCount > 0) {
    return `Practice ${problemCount} curated ${title} questions with topic filters, difficulty tags, and progress tracking.`;
  }
  return `Curated ${title} interview preparation resource on TechUpdates.`;
};

const normalizeProblems = (problems, slug) => {
  if (!Array.isArray(problems)) return [];
  const used = new Set();
  return problems
    .filter((p) => p && String(p.title || '').trim())
    .map((p, idx) => {
      const title = String(p.title).trim();
      const diffRaw = String(p.difficulty || 'Medium').trim().toLowerCase();
      const difficulty =
        diffRaw === 'easy' ? 'Easy' : diffRaw === 'hard' ? 'Hard' : 'Medium';

      let topicsArr = [];
      if (Array.isArray(p.topics) && p.topics.length) {
        topicsArr = p.topics.map((t) => String(t).trim()).filter(Boolean);
      } else if (p.topic) {
        topicsArr = String(p.topic)
          .split(/[,/]+/)
          .map((t) => t.trim())
          .filter(Boolean);
      }
      if (!topicsArr.length) topicsArr = ['General'];

      let pid = String(p.pid || '').trim() || `${slug}-${toSlug(title) || idx + 1}`;
      if (used.has(pid)) pid = `${pid}-${idx + 1}`;
      used.add(pid);

      return {
        pid,
        title,
        topic: topicsArr[0],
        topics: topicsArr,
        difficulty,
        link: String(p.link || '').trim(),
        note: ''
      };
    });
};

const fetchSingleLeetCodeProblem = async (rawUrl) => {
  const cleanedUrl = String(rawUrl || '').trim();
  const lcMatch = cleanedUrl.match(/leetcode\.com\/problems\/([a-z0-9-]+)/i);

  if (!lcMatch) {
    const pathPart = cleanedUrl
      .replace(/^https?:\/\/[^/]+/i, '')
      .replace(/[?#].*$/, '')
      .split('/')
      .filter(Boolean)
      .pop();
    return {
      title: slugToReadableTitle(pathPart || 'Coding Problem'),
      difficulty: 'Medium',
      topic: 'General',
      topics: ['General'],
      link: cleanedUrl,
      autoFetched: false
    };
  }

  const titleSlug = lcMatch[1].toLowerCase();
  const canonicalLink = `https://leetcode.com/problems/${titleSlug}/`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const resp = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Referer: canonicalLink,
        Origin: 'https://leetcode.com',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
      },
      body: JSON.stringify({
        operationName: 'questionData',
        variables: { titleSlug },
        query:
          'query questionData($titleSlug: String!) { question(titleSlug: $titleSlug) { title difficulty topicTags { name } } }'
      })
    });

    if (resp.ok) {
      const json = await resp.json();
      const q = json && json.data && json.data.question;
      if (q && q.title) {
        const topics = Array.isArray(q.topicTags) && q.topicTags.length
          ? q.topicTags.map((t) => t.name).filter(Boolean)
          : ['General'];
        return {
          title: q.title,
          difficulty: ['Easy', 'Medium', 'Hard'].includes(q.difficulty) ? q.difficulty : 'Medium',
          topic: topics[0],
          topics,
          link: canonicalLink,
          autoFetched: true
        };
      }
    }
  } catch {
    // Fallback below if LeetCode blocks or times out
  } finally {
    clearTimeout(timer);
  }

  return {
    title: slugToReadableTitle(titleSlug),
    difficulty: 'Medium',
    topic: 'General',
    topics: ['General'],
    link: canonicalLink,
    autoFetched: false
  };
};

// ---------------- CATEGORIES ----------------

router.get('/categories', async (req, res) => {
  try {
    await ensureDefaultCategories();
    const categories = await PrepCategory.find().sort({ order: 1, createdAt: 1 }).lean();
    res.set('Cache-Control', 'no-store');
    res.json(categories);
  } catch (err) {
    console.error('GET /api/prep/categories error:', err);
    res.status(500).json({ message: 'Failed to load categories' });
  }
});

router.post('/categories', checkAdmin, async (req, res) => {
  try {
    await ensureDefaultCategories();
    const name = String(req.body.name || '').trim();
    const group = ['Sheets', 'Core CS & AI', 'Other'].includes(req.body.group)
      ? req.body.group
      : 'Sheets';

    if (!name) {
      return res.status(400).json({ message: 'Category name is required.' });
    }

    const slug = toSlug(req.body.slug || name);
    if (!slug) {
      return res.status(400).json({ message: 'Invalid category name.' });
    }

    const existing = await PrepCategory.findOne({ slug }).lean();
    if (existing) {
      return res.status(409).json({ message: `Category "${name}" already exists.` });
    }

    const count = await PrepCategory.countDocuments();
    const created = await PrepCategory.create({ name, slug, group, order: count + 1 });
    res.status(201).json(created);
  } catch (err) {
    console.error('POST /api/prep/categories error:', err);
    res.status(500).json({ message: err.message || 'Failed to add category' });
  }
});

router.delete('/categories/:id', checkAdmin, async (req, res) => {
  try {
    const deleted = await PrepCategory.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ message: 'Category not found.' });
    }
    res.json({ deleted: true, slug: deleted.slug });
  } catch (err) {
    console.error('DELETE /api/prep/categories/:id error:', err);
    res.status(500).json({ message: 'Failed to delete category' });
  }
});

// ---------------- LEETCODE AUTO-FETCH ----------------

router.post('/fetch-leetcode', checkAdmin, async (req, res) => {
  try {
    const rawUrls = Array.isArray(req.body.urls)
      ? req.body.urls
      : String(req.body.text || '').split(/\r?\n/);

    const uniqueUrls = [];
    const seen = new Set();
    for (const line of rawUrls) {
      const m = String(line || '').match(/https?:\/\/[^\s"'<>]+/i);
      if (!m) continue;
      const url = m[0].replace(/[.,;)]+$/, '');
      const key = url.toLowerCase().replace(/\/+$/, '');
      if (!seen.has(key)) {
        seen.add(key);
        uniqueUrls.push(url);
      }
    }

    if (!uniqueUrls.length) {
      return res.status(400).json({ message: 'Paste at least one valid problem link.' });
    }

    const results = [];
    const BATCH_SIZE = 4;
    for (let i = 0; i < uniqueUrls.length; i += BATCH_SIZE) {
      const batch = uniqueUrls.slice(i, i + BATCH_SIZE);
      const fetched = await Promise.all(batch.map((u) => fetchSingleLeetCodeProblem(u)));
      results.push(...fetched);
      if (i + BATCH_SIZE < uniqueUrls.length) {
        await new Promise((r) => setTimeout(r, 150));
      }
    }

    res.json({ problems: results });
  } catch (err) {
    console.error('POST /api/prep/fetch-leetcode error:', err);
    res.status(500).json({ message: 'Failed to fetch problem details' });
  }
});

// ---------------- PREP ITEMS ----------------

router.get('/', async (req, res) => {
  try {
    const category = String(req.query.category || '').trim().toLowerCase();
    const search = String(req.query.search || '').trim();

    const filter = {};
    if (category && category !== 'all') {
      filter.category = category;
    }
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { companyName: { $regex: search, $options: 'i' } },
        { summary: { $regex: search, $options: 'i' } },
        { 'problems.title': { $regex: search, $options: 'i' } },
        { 'problems.topic': { $regex: search, $options: 'i' } }
      ];
    }

    const [items, activeJobCompanies] = await Promise.all([
      PrepItem.find(filter)
        .select('title slug category itemType companyName logoUrl summary problems.pid problems.difficulty order views updatedAt createdAt')
        .sort({ order: 1, createdAt: -1 })
        .lean(),
      Job.distinct('company')
    ]);

    const normalizedActive = activeJobCompanies
      .map((c) => String(c || '').trim().toLowerCase())
      .filter(Boolean);

    const formatted = items.map((item) => {
      const comp = String(item.companyName || '').trim().toLowerCase();
      const isHiring =
        Boolean(comp) &&
        normalizedActive.some((jc) => jc === comp || jc.includes(comp) || comp.includes(jc));
      const problems = Array.isArray(item.problems) ? item.problems : [];
      const problemIds = problems.map((p) => p.pid);
      return {
        _id: item._id,
        title: item.title,
        slug: item.slug,
        category: item.category,
        itemType: item.itemType,
        companyName: item.companyName,
        logoUrl: resolvePrepLogoUrl(item.logoUrl, item.companyName),
        summary: item.summary,
        order: item.order,
        views: item.views || 0,
        problemCount: problemIds.length,
        problemIds,
        isHiring,
        updatedAt: item.updatedAt,
        createdAt: item.createdAt
      };
    });

    res.set('Cache-Control', 'no-store');
    res.json(formatted);
  } catch (err) {
    console.error('GET /api/prep error:', err);
    res.status(500).json({ message: 'Failed to load prep resources' });
  }
});

router.get('/:slugOrId', async (req, res) => {
  try {
    const key = String(req.params.slugOrId || '').trim();
    const noTrack = req.query.noTrack === '1';

    let query = { slug: key.toLowerCase() };
    if (req.query.byId === '1' && mongoose.Types.ObjectId.isValid(key)) {
      query = { _id: key };
    }

    const item = noTrack
      ? await PrepItem.findOne(query).lean()
      : await PrepItem.findOneAndUpdate(query, { $inc: { views: 1 } }, { returnDocument: 'after' }).lean();

    if (!item) {
      return res.status(404).json({ message: 'Prep resource not found' });
    }

    let matchingJobs = [];
    if (item.companyName) {
      const rx = new RegExp(escapeRegex(item.companyName), 'i');
      const jobs = await Job.find({ company: rx })
        .select('_id title company location createdAt')
        .sort({ createdAt: -1 })
        .limit(3)
        .lean();
      matchingJobs = jobs.map((j) => {
        const raw = `${j.company || ''} ${j.title || ''}`
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 80);
        return {
          _id: j._id,
          title: j.title,
          company: j.company,
          location: j.location,
          url: `/job/${raw ? `${raw}-${j._id}` : j._id}`
        };
      });
    }

    res.set('Cache-Control', 'no-store');
    res.json({
      ...item,
      logoUrl: resolvePrepLogoUrl(item.logoUrl, item.companyName),
      matchingJobs
    });
  } catch (err) {
    console.error('GET /api/prep/:slugOrId error:', err);
    res.status(500).json({ message: 'Failed to load prep item' });
  }
});

router.post('/', checkAdmin, async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    const category = String(req.body.category || '').trim().toLowerCase();
    if (!title || !category) {
      return res.status(400).json({ message: 'Title and category are required.' });
    }

    const slug = toSlug(req.body.slug || title);
    if (!slug) {
      return res.status(400).json({ message: 'Invalid title or slug.' });
    }

    const existing = await PrepItem.findOne({ slug }).lean();
    if (existing) {
      return res.status(409).json({ message: `Slug "${slug}" already exists. Choose a different title or slug.` });
    }

    const companyName = String(req.body.companyName || '').trim();
    const normalizedProblems = normalizeProblems(req.body.problems, slug);
    const summary =
      String(req.body.summary || '').trim() ||
      buildAutoSummary({ title, companyName, problemCount: normalizedProblems.length });

    const doc = new PrepItem({
      title,
      slug,
      category,
      itemType: 'sheet',
      companyName,
      logoUrl: resolvePrepLogoUrl(req.body.logoUrl, companyName),
      summary,
      content: String(req.body.content || ''),
      problems: normalizedProblems,
      order: 100
    });

    const saved = await doc.save();
    res.status(201).json(saved);
  } catch (err) {
    console.error('POST /api/prep error:', err);
    res.status(500).json({ message: err.message || 'Failed to publish prep item' });
  }
});

router.put('/:id', checkAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid prep ID.' });
    }

    const existingDoc = await PrepItem.findById(req.params.id).lean();
    if (!existingDoc) {
      return res.status(404).json({ message: 'Prep item not found.' });
    }

    const title = String(req.body.title || '').trim();
    const category = String(req.body.category || '').trim().toLowerCase();
    const slug = toSlug(req.body.slug || title);

    if (!title || !category || !slug) {
      return res.status(400).json({ message: 'Title, category, and valid slug are required.' });
    }

    const duplicate = await PrepItem.findOne({ slug, _id: { $ne: req.params.id } }).lean();
    if (duplicate) {
      return res.status(409).json({ message: `Slug "${slug}" is already used by another item.` });
    }

    const companyName = String(req.body.companyName || '').trim();
    const normalizedProblems = normalizeProblems(req.body.problems, slug);
    const summary =
      String(req.body.summary || '').trim() ||
      buildAutoSummary({ title, companyName, problemCount: normalizedProblems.length });

    const updates = {
      title,
      slug,
      category,
      companyName,
      logoUrl: resolvePrepLogoUrl(req.body.logoUrl, companyName),
      summary,
      problems: normalizedProblems
    };

    if (typeof req.body.content === 'string') {
      updates.content = req.body.content;
    }

    const updated = await PrepItem.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { returnDocument: 'after' }
    ).lean();

    res.json(updated);
  } catch (err) {
    console.error('PUT /api/prep/:id error:', err);
    res.status(500).json({ message: err.message || 'Failed to update prep item' });
  }
});

router.delete('/:id', checkAdmin, async (req, res) => {
  try {
    const deleted = await PrepItem.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ message: 'Prep item not found.' });
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/prep/:id error:', err);
    res.status(500).json({ message: 'Failed to delete prep item' });
  }
});

module.exports = router;
