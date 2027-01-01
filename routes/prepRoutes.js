const express = require('express');
const mongoose = require('mongoose');
const PrepItem = require('../models/PrepItem');
const PrepCategory = require('../models/PrepCategory');
const Job = require('../models/Job');
const { resolveCompanyFavicon, resolveLogoInput } = require('../utils/companyLogo');
const { verifyAdminToken } = require('./adminAgentRoutes');
const memCache = require('../utils/memCache');

const router = express.Router();
const PREP_CACHE_TTL = 180 * 1000;

const DEFAULT_CATEGORIES = [
  { name: 'Company Wise DSA', slug: 'company-dsa', group: 'Sheets', order: 1 },
  { name: 'DSA Pattern Wise', slug: 'dsa-pattern-wise', group: 'Sheets', order: 2 }
];

const isAdminRequest = (req) => {
  const token = req.headers['x-admin-token'];
  if (token && verifyAdminToken(token)) return true;
  const pw = req.headers['x-admin-password'];
  return Boolean(process.env.ADMIN_PASSWORD && pw === process.env.ADMIN_PASSWORD);
};

const checkAdmin = (req, res, next) => {
  if (isAdminRequest(req)) return next();
  return res.status(401).json({ message: 'Unauthorized. Please unlock admin again.' });
};

const invalidatePrepCache = () => {
  memCache.invalidatePrefix('prep:');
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
      if (/^(ii|iii|iv|vi|vii|viii|ix|bst|dfs|bfs|dp|sql|lru|lfu|os|dbms|cn|oops|ai|ml)$/i.test(w)) {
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

const extractCategorySeoFields = (body = {}) => ({
  h1: String(body.h1 || '').trim(),
  intro: String(body.intro || '').trim(),
  seoTitle: String(body.seoTitle || '').trim(),
  seoDescription: String(body.seoDescription || '').trim(),
  seoCanonical: String(body.seoCanonical || '').trim(),
  ogTitle: String(body.ogTitle || '').trim(),
  ogDescription: String(body.ogDescription || '').trim(),
  ogImage: String(body.ogImage || '').trim(),
  targetKeyword: String(body.targetKeyword || '').trim()
});

const buildAutoSummary = ({ title, companyName, problemCount, aptitudeCount = 0, hasContent }) => {
  if (companyName && aptitudeCount > 0) {
    return `Practice ${aptitudeCount} solved ${companyName} campus placement aptitude PYQs with test pattern and step-by-step solutions.`;
  }
  if (companyName && problemCount > 0) {
    return `Practice ${problemCount} real coding interview questions asked in ${companyName} interviews, organized by topic and difficulty.`;
  }
  if (companyName) {
    return `Curated ${companyName} interview preparation sheet and top coding problems on TechUpdates.`;
  }
  if (problemCount > 0) {
    return `Practice ${problemCount} curated ${title} questions with topic filters, difficulty tags, and progress tracking.`;
  }
  if (hasContent) {
    return `Curated ${title} interview questions and detailed answers on TechUpdates.`;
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
        family: String(p.family || '').trim(),
        subtopic: String(p.subtopic || '').trim(),
        difficulty,
        link: String(p.link || '').trim(),
        note: String(p.note || '').trim()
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
        const topics =
          Array.isArray(q.topicTags) && q.topicTags.length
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
    // Fallback below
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

// ---------------- GITHUB MARKDOWN Q&A FETCHER ----------------

const resolveMarkdownImageUrl = (rawImgSrc, rawBaseUrl = '') => {
  const src = String(rawImgSrc || '').trim();
  if (!src) return '';

  const blobImg = src.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/i);
  if (blobImg) {
    return `https://raw.githubusercontent.com/${blobImg[1]}/${blobImg[2]}/${blobImg[3]}/${blobImg[4]}`;
  }

  if (/^(https?:\/\/|\/)/i.test(src)) return src;

  if (rawBaseUrl) {
    const cleanRel = src.replace(/^\.\/+/, '').replace(/^\/+/, '');
    return `${rawBaseUrl.replace(/\/+$/, '')}/${cleanRel}`;
  }

  return src;
};

const cleanGithubMarkdown = (rawMd, fallbackName = 'Study Guide', rawBaseUrl = '') => {
  let text = String(rawMd || '').replace(/\r\n/g, '\n');

  text = text
    .replace(/<\/?(?:div|p|span|center|br|a|details|summary)[^>]*>/gi, '')
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, '')
    .replace(/^\s*[-*]?\s*\[(?:back to top|top|table of contents|contents)\]\(#[^)]*\)\s*$/gim, '');

  text = text.replace(/<img\b[^>]*>/gi, (tag) => {
    const srcMatch = tag.match(/\bsrc=["']([^"']+)["']/i);
    if (!srcMatch) return '';
    const altMatch = tag.match(/\balt=["']([^"']*)["']/i);
    const resolved = resolveMarkdownImageUrl(srcMatch[1], rawBaseUrl);
    return resolved ? `\n![${(altMatch ? altMatch[1] : 'Diagram').trim()}](${resolved})\n` : '';
  });

  text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => {
    const resolved = resolveMarkdownImageUrl(src, rawBaseUrl);
    return resolved ? `![${alt.trim()}](${resolved})` : '';
  });

  let extractedTitle = '';
  const lines = text.split('\n');
  const cleanedLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!extractedTitle && /^#\s+(.+)$/.test(line.trim())) {
      extractedTitle = line.trim().replace(/^#\s+/, '').replace(/[*_`]/g, '').trim();
      continue;
    }
    cleanedLines.push(line);
  }

  const content = cleanedLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const baseName = fallbackName.replace(/\.(md|markdown|txt)$/i, '');
  const title = extractedTitle || slugToReadableTitle(toSlug(baseName) || 'Study Guide');

  return { title, slug: toSlug(title), content };
};

const fetchRawText = async (url) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'TechUpdates-PrepHub/1.0',
        Accept: 'text/plain, text/markdown, */*'
      }
    });
    if (!resp.ok) throw new Error(`GitHub returned HTTP ${resp.status} for ${url}`);
    return await resp.text();
  } finally {
    clearTimeout(timer);
  }
};

const resolveGithubUrl = async (rawInputUrl) => {
  const cleanUrl = String(rawInputUrl || '').trim().replace(/[?#].*$/, '');

  if (/^https?:\/\/raw\.githubusercontent\.com\//i.test(cleanUrl)) {
    const fileName = cleanUrl.split('/').pop() || 'guide.md';
    const rawBaseUrl = cleanUrl.replace(/\/[^/]+$/, '');
    const rawText = await fetchRawText(cleanUrl);
    return [{ ...cleanGithubMarkdown(rawText, fileName, rawBaseUrl), sourceUrl: cleanUrl }];
  }

  const blobMatch = cleanUrl.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/i);
  if (blobMatch) {
    const [, owner, repo, branch, filePath] = blobMatch;
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
    const rawBaseUrl = rawUrl.replace(/\/[^/]+$/, '');
    const fileName = filePath.split('/').pop() || 'guide.md';
    const rawText = await fetchRawText(rawUrl);
    return [{ ...cleanGithubMarkdown(rawText, fileName, rawBaseUrl), sourceUrl: cleanUrl }];
  }

  const treeMatch = cleanUrl.match(
    /^https?:\/\/github\.com\/([^/]+)\/([^/]+)(?:\/tree\/([^/]+)(?:\/(.*))?)?\/?$/i
  );
  if (treeMatch) {
    const [, owner, repo, branch, subPath = ''] = treeMatch;
    const apiPath = subPath ? `/${subPath.replace(/^\/+|\/+$/g, '')}` : '';
    const refQuery = branch ? `?ref=${encodeURIComponent(branch)}` : '';
    const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents${apiPath}${refQuery}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    let entries;
    try {
      const apiResp = await fetch(apiUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'TechUpdates-PrepHub/1.0',
          Accept: 'application/vnd.github.v3+json'
        }
      });
      if (!apiResp.ok) {
        throw new Error(`GitHub API error (HTTP ${apiResp.status}). Check that the repo/folder is public.`);
      }
      entries = await apiResp.json();
    } finally {
      clearTimeout(timer);
    }

    const list = Array.isArray(entries) ? entries : [entries];
    const mdFiles = list.filter(
      (f) =>
        f &&
        f.type === 'file' &&
        f.download_url &&
        /\.(md|markdown|txt)$/i.test(f.name) &&
        !/^(license|contributing|code_of_conduct|security)\.md$/i.test(f.name)
    );

    if (!mdFiles.length) throw new Error('No .md or .txt files found at that GitHub link.');

    mdFiles.sort((a, b) => {
      if (/^readme\.md$/i.test(a.name)) return -1;
      if (/^readme\.md$/i.test(b.name)) return 1;
      return a.name.localeCompare(b.name, undefined, { numeric: true });
    });

    const capped = mdFiles.slice(0, 25);
    const results = [];
    for (let i = 0; i < capped.length; i += 4) {
      const batch = capped.slice(i, i + 4);
      const fetched = await Promise.all(
        batch.map(async (f) => {
          const rawText = await fetchRawText(f.download_url);
          const rawBaseUrl = f.download_url.replace(/\/[^/]+$/, '');
          return {
            ...cleanGithubMarkdown(rawText, f.name, rawBaseUrl),
            sourceUrl: f.html_url || f.download_url
          };
        })
      );
      results.push(...fetched);
    }
    return results;
  }

  throw new Error('Enter a valid GitHub file or folder URL (e.g., https://github.com/user/repo/blob/main/OS.md).');
};

// ---------------- SIDEBAR HEADINGS (GROUPS) ----------------

router.use('/groups', require('./prepGroupRoutes'));

// ---------------- CATEGORIES ----------------

router.get('/categories', async (req, res) => {
  try {
    const bypass = isAdminRequest(req) || req.query.nocache === '1';
    const loader = async () => {
      await ensureDefaultCategories();
      const [categories, counts] = await Promise.all([
        PrepCategory.find().sort({ order: 1, createdAt: 1 }).lean(),
        PrepItem.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }])
      ]);
      const countMap = new Map(counts.map((c) => [String(c._id || '').toLowerCase(), c.count]));
      return categories.map((c) => ({
        ...c,
        itemCount: countMap.get(String(c.slug || '').toLowerCase()) || 0
      }));
    };

    const formatted = bypass
      ? await loader()
      : await memCache.getOrSet('prep:api:categories', PREP_CACHE_TTL, loader);

    res.set('Cache-Control', bypass ? 'no-store' : 'public, max-age=60, stale-while-revalidate=300');
    res.json(formatted);
  } catch (err) {
    console.error('GET /api/prep/categories error:', err);
    res.status(500).json({ message: 'Failed to load categories' });
  }
});

router.post('/categories', checkAdmin, async (req, res) => {
  try {
    await ensureDefaultCategories();
    const name = String(req.body.name || '').trim();
    const group = String(req.body.group || '').trim().slice(0, 60) || 'Sheets';

    if (!name) return res.status(400).json({ message: 'Category name is required.' });

    const slug = toSlug(req.body.slug || name);
    if (!slug) return res.status(400).json({ message: 'Invalid category name or slug.' });

    const existing = await PrepCategory.findOne({ slug }).lean();
    if (existing) {
      return res.status(409).json({ message: `Category slug "${slug}" already exists.` });
    }

    const count = await PrepCategory.countDocuments();
    const created = await PrepCategory.create({
      name,
      slug,
      group,
      order: count + 1,
      ...extractCategorySeoFields(req.body)
    });

    invalidatePrepCache();
    res.status(201).json({ ...created.toObject(), itemCount: 0 });
  } catch (err) {
    console.error('POST /api/prep/categories error:', err);
    res.status(500).json({ message: err.message || 'Failed to add category' });
  }
});

router.put('/categories/:id', checkAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid category ID.' });
    }

    const existing = await PrepCategory.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ message: 'Category not found.' });

    const name = String(req.body.name || existing.name).trim();
    const group = String(req.body.group || '').trim().slice(0, 60) || existing.group || 'Sheets';
    if (!name) return res.status(400).json({ message: 'Category name is required.' });

    const nextSlug =
      req.body.slug !== undefined && String(req.body.slug).trim()
        ? toSlug(req.body.slug)
        : existing.slug;
    if (!nextSlug) return res.status(400).json({ message: 'Invalid category slug.' });

    if (nextSlug !== existing.slug) {
      const dup = await PrepCategory.findOne({
        slug: nextSlug,
        _id: { $ne: req.params.id }
      }).lean();
      if (dup) {
        return res.status(409).json({ message: `Slug "${nextSlug}" is already used by another category.` });
      }
    }

    const updated = await PrepCategory.findByIdAndUpdate(
      req.params.id,
      { $set: { name, slug: nextSlug, group, ...extractCategorySeoFields(req.body) } },
      { returnDocument: 'after' }
    ).lean();

    let syncedItems = 0;
    if (nextSlug !== existing.slug) {
      const syncRes = await PrepItem.updateMany(
        { category: existing.slug },
        { $set: { category: nextSlug } }
      );
      syncedItems = syncRes.modifiedCount || 0;
    }

    const itemCount = await PrepItem.countDocuments({ category: nextSlug });
    invalidatePrepCache();
    res.json({ ...updated, itemCount, syncedItems });
  } catch (err) {
    console.error('PUT /api/prep/categories/:id error:', err);
    res.status(500).json({ message: err.message || 'Failed to update category' });
  }
});

router.post('/categories/reorder', checkAdmin, async (req, res) => {
  try {
    const orderedIds = Array.isArray(req.body.orderedIds) ? req.body.orderedIds : [];
    const validIds = orderedIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (!validIds.length) return res.status(400).json({ message: 'Invalid category order list.' });

    await Promise.all(
      validIds.map((id, idx) =>
        PrepCategory.updateOne({ _id: id }, { $set: { order: idx + 1 } })
      )
    );

    invalidatePrepCache();

    const [categories, counts] = await Promise.all([
      PrepCategory.find().sort({ order: 1, createdAt: 1 }).lean(),
      PrepItem.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }])
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id || '').toLowerCase(), c.count]));
    res.json(
      categories.map((c) => ({
        ...c,
        itemCount: countMap.get(String(c.slug || '').toLowerCase()) || 0
      }))
    );
  } catch (err) {
    console.error('POST /api/prep/categories/reorder error:', err);
    res.status(500).json({ message: 'Failed to reorder categories' });
  }
});

router.delete('/categories/:id', checkAdmin, async (req, res) => {
  try {
    const deleted = await PrepCategory.findByIdAndDelete(req.params.id).lean();
    if (!deleted) return res.status(404).json({ message: 'Category not found.' });
    invalidatePrepCache();
    res.json({ deleted: true, slug: deleted.slug });
  } catch (err) {
    console.error('DELETE /api/prep/categories/:id error:', err);
    res.status(500).json({ message: 'Failed to delete category' });
  }
});

// ---------------- GITHUB & LEETCODE AUTO-FETCH ----------------

router.post('/fetch-github', checkAdmin, async (req, res) => {
  try {
    const rawText = String(req.body.url || req.body.text || '').trim();
    const urls = rawText
      .split(/\r?\n/)
      .map((line) => {
        const m = line.match(/https?:\/\/[^\s"'<>]+/i);
        return m ? m[0].replace(/[.,;)]+$/, '') : '';
      })
      .filter(Boolean);

    if (!urls.length) return res.status(400).json({ message: 'Paste a valid GitHub file or folder URL.' });

    const allFiles = [];
    for (const u of urls) {
      const resolved = await resolveGithubUrl(u);
      allFiles.push(...resolved);
    }

    res.json({ files: allFiles });
  } catch (err) {
    console.error('POST /api/prep/fetch-github error:', err);
    res.status(400).json({ message: err.message || 'Failed to fetch from GitHub' });
  }
});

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

    if (!uniqueUrls.length) return res.status(400).json({ message: 'Paste at least one valid problem link.' });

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

// ---------------- LAZY PROGRESS MAP (ONLY LOADED IF USER HAS SOLVED ITEMS) ----------------

router.get('/progress-map', async (req, res) => {
  try {
    const map = await memCache.getOrSet('prep:api:progress-map', 300 * 1000, async () => {
      const docs = await PrepItem.find({}, 'slug itemType problems.pid aptitudeQuestions.qid').lean();
      const out = {};
      for (const doc of docs) {
        const aptQs = Array.isArray(doc.aptitudeQuestions) ? doc.aptitudeQuestions : [];
        const probs = Array.isArray(doc.problems) ? doc.problems : [];
        const ids = aptQs.length > 0
          ? aptQs.map((q) => q.qid).filter(Boolean)
          : probs.map((p) => p.pid).filter(Boolean);
        if (ids.length) out[doc.slug] = ids;
      }
      return out;
    });

    res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.json(map);
  } catch (err) {
    console.error('GET /api/prep/progress-map error:', err);
    res.status(500).json({});
  }
});

// ---------------- PREP ITEMS (LIGHTWEIGHT AGGREGATION + RAM CACHE) ----------------

router.get('/', async (req, res) => {
  try {
    const category = String(req.query.category || '').trim().toLowerCase();
    const search = String(req.query.search || '').trim();
    const bypass = isAdminRequest(req) || req.query.nocache === '1' || Boolean(search);

    const buildList = async () => {
      const filter = {};
      if (category && category !== 'all') filter.category = category;
      if (search) {
        filter.$or = [
          { title: { $regex: search, $options: 'i' } },
          { companyName: { $regex: search, $options: 'i' } },
          { summary: { $regex: search, $options: 'i' } },
          { 'problems.title': { $regex: search, $options: 'i' } },
          { 'problems.topic': { $regex: search, $options: 'i' } },
          { 'aptitudeQuestions.topic': { $regex: search, $options: 'i' } }
        ];
      }

      const [items, activeJobCompanies] = await Promise.all([
        PrepItem.aggregate([
          { $match: filter },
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
          title: item.title,
          slug: item.slug,
          category: item.category,
          itemType: isAptitude ? 'aptitude' : item.itemType,
          companyName: item.companyName,
          logoUrl: item.logoUrl || '',
          summary: item.summary,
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
    };

    const cacheKey = `prep:api:list:${category || 'all'}`;
    const formatted = bypass
      ? await buildList()
      : await memCache.getOrSet(cacheKey, PREP_CACHE_TTL, buildList);

    res.set('Cache-Control', bypass ? 'no-store' : 'public, max-age=60, stale-while-revalidate=300');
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
    const byId = req.query.byId === '1' && mongoose.Types.ObjectId.isValid(key);
    const bypass = byId || isAdminRequest(req) || req.query.nocache === '1';

    const loadItem = async () => {
      const query = byId ? { _id: key } : { slug: key.toLowerCase() };
      const item = await PrepItem.findOne(query).lean();
      if (!item) return null;

      let logoUrl = item.logoUrl || '';
      if (!logoUrl && item.companyName) {
        const resolved = await resolveCompanyFavicon(item.companyName);
        if (resolved.logoUrl) {
          logoUrl = resolved.logoUrl;
          PrepItem.updateOne({ _id: item._id }, { $set: { logoUrl } }).catch(() => {});
        }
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

      return { ...item, logoUrl, matchingJobs };
    };

    const result = bypass
      ? await loadItem()
      : await memCache.getOrSet(`prep:api:item:${key.toLowerCase()}`, PREP_CACHE_TTL, loadItem);

    if (!result) return res.status(404).json({ message: 'Prep resource not found' });

    if (!noTrack && !byId) {
      PrepItem.updateOne({ _id: result._id }, { $inc: { views: 1 } }).catch(() => {});
    }

    res.set('Cache-Control', bypass ? 'no-store' : 'public, max-age=60, stale-while-revalidate=300');
    res.json(result);
  } catch (err) {
    console.error('GET /api/prep/:slugOrId error:', err);
    res.status(500).json({ message: 'Failed to load prep item' });
  }
});

router.post('/', checkAdmin, async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    const category = String(req.body.category || '').trim().toLowerCase();
    if (!title || !category) return res.status(400).json({ message: 'Title and category are required.' });

    const slug = toSlug(req.body.slug || title);
    if (!slug) return res.status(400).json({ message: 'Invalid title or slug.' });

    const existing = await PrepItem.findOne({ slug }).lean();
    if (existing) {
      return res.status(409).json({ message: `Slug "${slug}" already exists. Choose a different title or slug.` });
    }

    const companyName = String(req.body.companyName || '').trim();
    const normalizedProblems = normalizeProblems(req.body.problems, slug);
    const aptitudeQuestions = Array.isArray(req.body.aptitudeQuestions) ? req.body.aptitudeQuestions : [];
    const content = String(req.body.content || '');
    const summary =
      String(req.body.summary || '').trim() ||
      buildAutoSummary({
        title,
        companyName,
        problemCount: normalizedProblems.length,
        aptitudeCount: aptitudeQuestions.length,
        hasContent: Boolean(content.trim())
      });
    const logoUrl = companyName
      ? await resolveLogoInput(req.body.logoUrl, companyName, '')
      : await resolveLogoInput(req.body.logoUrl, '', '');

    const itemType =
      aptitudeQuestions.length > 0
        ? 'aptitude'
        : normalizedProblems.length > 0
          ? 'sheet'
          : 'guide';

    const doc = new PrepItem({
      title,
      slug,
      category,
      itemType,
      companyName,
      logoUrl,
      summary,
      examSubtitle: String(req.body.examSubtitle || '').trim(),
      testPattern: req.body.testPattern || { rows: [], notes: [] },
      content,
      problems: normalizedProblems,
      aptitudeQuestions,
      order: 100
    });

    const saved = await doc.save();
    invalidatePrepCache();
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
    if (!existingDoc) return res.status(404).json({ message: 'Prep item not found.' });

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
    const existingAptCount = Array.isArray(existingDoc.aptitudeQuestions)
      ? existingDoc.aptitudeQuestions.length
      : 0;
    const incomingAptQs = Array.isArray(req.body.aptitudeQuestions)
      ? req.body.aptitudeQuestions
      : null;
    const finalAptCount = incomingAptQs !== null ? incomingAptQs.length : existingAptCount;

    const nextContent =
      typeof req.body.content === 'string' ? req.body.content : existingDoc.content || '';
    const summary =
      String(req.body.summary || '').trim() ||
      buildAutoSummary({
        title,
        companyName,
        problemCount: normalizedProblems.length,
        aptitudeCount: finalAptCount,
        hasContent: Boolean(nextContent.trim())
      });
    const logoUrl = companyName
      ? await resolveLogoInput(req.body.logoUrl, companyName, '')
      : await resolveLogoInput(req.body.logoUrl, '', '');

    const nextItemType =
      finalAptCount > 0 && normalizedProblems.length === 0
        ? 'aptitude'
        : normalizedProblems.length > 0
          ? 'sheet'
          : 'guide';

    const updates = {
      title,
      slug,
      category,
      itemType: nextItemType,
      companyName,
      logoUrl,
      summary,
      problems: normalizedProblems
    };

    if (typeof req.body.content === 'string') updates.content = req.body.content;
    if (typeof req.body.examSubtitle === 'string') updates.examSubtitle = req.body.examSubtitle.trim();
    if (req.body.testPattern && typeof req.body.testPattern === 'object') updates.testPattern = req.body.testPattern;
    if (incomingAptQs !== null) updates.aptitudeQuestions = incomingAptQs;

    const updated = await PrepItem.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { returnDocument: 'after' }
    ).lean();

    invalidatePrepCache();
    res.json(updated);
  } catch (err) {
    console.error('PUT /api/prep/:id error:', err);
    res.status(500).json({ message: err.message || 'Failed to update prep item' });
  }
});

router.delete('/:id', checkAdmin, async (req, res) => {
  try {
    const deleted = await PrepItem.findByIdAndDelete(req.params.id).lean();
    if (!deleted) return res.status(404).json({ message: 'Prep item not found.' });
    invalidatePrepCache();
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/prep/:id error:', err);
    res.status(500).json({ message: 'Failed to delete prep item' });
  }
});

module.exports = router;
