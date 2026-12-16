const express = require('express');
const router = express.Router();
const OAQuestion = require('../models/OAQuestion');

const verifyAdmin = (req, res, next) => {
  const pass =
    req.headers['x-admin-password'] ||
    (req.body && req.body.adminPassword) ||
    req.query.adminPassword;
  if (!process.env.ADMIN_PASSWORD || pass !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ message: 'Unauthorized: Invalid admin password' });
  }
  next();
};

const makeCompanySlug = (company) =>
  `${String(company || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}-oa-questions`;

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

const detectSource = (url) => {
  const u = String(url || '').toLowerCase();
  if (u.includes('leetcode.com')) return 'LeetCode';
  if (u.includes('geeksforgeeks.org')) return 'GeeksforGeeks';
  if (u.includes('codeforces.com')) return 'Codeforces';
  if (u.includes('codechef.com')) return 'CodeChef';
  if (u.includes('hackerrank.com')) return 'HackerRank';
  if (u.includes('hackerearth.com')) return 'HackerEarth';
  if (u.includes('naukri.com') || u.includes('codingninjas.com')) return 'Code360';
  if (u.includes('interviewbit.com')) return 'InterviewBit';
  if (u.includes('takeuforward.org')) return 'TakeUforward';
  if (u.includes('github.com')) return 'GitHub';
  if (u.includes('medium.com')) return 'Medium';
  return 'External Source';
};

// Public: List all Company OA Hubs
router.get('/', async (req, res) => {
  try {
    const items = await OAQuestion.find({}, 'company slug title summary logoUrl links views updatedAt')
      .sort({ company: 1 })
      .limit(500)
      .lean();
    res.json(
      items.map((item) => ({
        ...item,
        questionCount: Array.isArray(item.links) ? item.links.length : 0
      }))
    );
  } catch (err) {
    console.error('GET /api/oa error:', err);
    res.status(500).json({ message: 'Failed to load OA hubs' });
  }
});

// Public: Single Company OA Hub
router.get('/:slug', async (req, res) => {
  try {
    const item = await OAQuestion.findOne({ slug: req.params.slug.toLowerCase() }).lean();
    if (!item) return res.status(404).json({ message: 'Company OA sheet not found' });
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: 'Error loading OA sheet' });
  }
});

// Admin: Create or Append Links to a Company OA Hub
router.post('/', verifyAdmin, async (req, res) => {
  try {
    const { company, title, summary, logoUrl, links, replaceAll } = req.body;
    if (!company || !Array.isArray(links) || !links.length) {
      return res.status(400).json({ message: 'Company name and at least one question link are required.' });
    }

    const cleanLinks = links
      .filter((l) => l && l.url && /^https?:\/\//i.test(l.url.trim()))
      .map((l) => ({
        title: String(l.title || 'OA Coding Problem').trim().slice(0, 200),
        url: String(l.url).trim().slice(0, 500),
        source: String(l.source || detectSource(l.url)).trim(),
        examName: String(l.examName || 'Online Assessment').trim(),
        topic: String(l.topic || 'DSA').trim(),
        difficulty: ['Easy', 'Medium', 'Hard'].includes(l.difficulty) ? l.difficulty : 'Medium',
        batch: String(l.batch || '2026 / 2027').trim()
      }));

    if (!cleanLinks.length) {
      return res.status(400).json({ message: 'Please provide valid http/https links.' });
    }

    const slug = makeCompanySlug(company);
    const existing = await OAQuestion.findOne({ slug });

    if (existing) {
      if (title) existing.title = title.trim();
      if (summary !== undefined) existing.summary = summary.trim();
      if (logoUrl) existing.logoUrl = resolveFavicon(company, logoUrl);

      if (replaceAll) {
        existing.links = cleanLinks;
      } else {
        const seenUrls = new Set(existing.links.map((x) => x.url.toLowerCase()));
        cleanLinks.forEach((nl) => {
          if (!seenUrls.has(nl.url.toLowerCase())) {
            existing.links.push(nl);
            seenUrls.add(nl.url.toLowerCase());
          }
        });
      }
      await existing.save();
      return res.json(existing);
    }

    const created = await OAQuestion.create({
      company: company.trim(),
      slug,
      title: String(title || `${company.trim()} Online Assessment (OA) Questions (2026-27)`).trim(),
      summary:
        String(summary || '').trim() ||
        `Curated ${company.trim()} Online Assessment coding questions and solutions gathered from verified platforms.`,
      logoUrl: resolveFavicon(company, logoUrl),
      links: cleanLinks
    });

    res.status(201).json(created);
  } catch (err) {
    console.error('POST /api/oa error:', err);
    res.status(500).json({ message: err.message || 'Failed to save OA links' });
  }
});

// Admin: Delete entire Company OA Hub
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    await OAQuestion.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete OA hub' });
  }
});

module.exports = router;
