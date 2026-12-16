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

const makeSlug = (company, title) => {
  const base = `${company || ''} ${title || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 75);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'oa-question'}-${suffix}`;
};

const resolveFavicon = (company, providedUrl) => {
  const cleanUrl = String(providedUrl || '').trim();
  if (cleanUrl && !cleanUrl.startsWith('data:')) {
    return /^https?:\/\//i.test(cleanUrl)
      ? cleanUrl
      : `https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanUrl)}&sz=128`;
  }
  const domainGuess = String(company || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return domainGuess
    ? `https://www.google.com/s2/favicons?domain=${domainGuess}.com&sz=128`
    : '';
};

const containsBase64 = (obj) => JSON.stringify(obj || {}).includes('data:image/');

// Public list of OA Questions
router.get('/', async (req, res) => {
  try {
    const items = await OAQuestion.find(
      {},
      'title slug company examName batch topic difficulty logoUrl views createdAt'
    )
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    res.json(items);
  } catch (err) {
    console.error('GET /api/oa error:', err);
    res.status(500).json({ message: 'Failed to load OA questions' });
  }
});

// Public single OA Question
router.get('/:slug', async (req, res) => {
  try {
    const item = await OAQuestion.findOne({ slug: req.params.slug.toLowerCase() }).lean();
    if (!item) return res.status(404).json({ message: 'OA Question not found' });
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching OA question' });
  }
});

// Admin: Create OA Question
router.post('/', verifyAdmin, async (req, res) => {
  try {
    if (containsBase64(req.body)) {
      return res.status(400).json({ message: 'Base64 images are blocked to save MongoDB storage. Use GitHub CDN URLs.' });
    }
    const {
      title,
      company,
      examName,
      batch,
      topic,
      difficulty,
      logoUrl,
      statement,
      constraints,
      sampleIO,
      approach,
      solutionCode,
      language
    } = req.body;

    if (!title || !company || !statement) {
      return res.status(400).json({ message: 'Title, Company, and Problem Statement are required.' });
    }

    const doc = await OAQuestion.create({
      title,
      slug: makeSlug(company, title),
      company,
      examName: examName || 'Online Assessment',
      batch: batch || '2026 / 2027',
      topic: topic || 'DSA / Coding',
      difficulty: ['Easy', 'Medium', 'Hard'].includes(difficulty) ? difficulty : 'Medium',
      logoUrl: resolveFavicon(company, logoUrl),
      statement,
      constraints: constraints || '',
      sampleIO: sampleIO || '',
      approach: approach || '',
      solutionCode: solutionCode || '',
      language: language || 'C++'
    });

    res.status(201).json(doc);
  } catch (err) {
    console.error('POST /api/oa error:', err);
    res.status(500).json({ message: err.message || 'Failed to publish OA question' });
  }
});

// Admin: Update OA Question
router.put('/:id', verifyAdmin, async (req, res) => {
  try {
    if (containsBase64(req.body)) {
      return res.status(400).json({ message: 'Base64 images are blocked to save MongoDB storage.' });
    }
    const updates = { ...req.body };
    delete updates.adminPassword;
    delete updates.slug;
    if (updates.company || updates.logoUrl !== undefined) {
      updates.logoUrl = resolveFavicon(updates.company, updates.logoUrl);
    }
    const updated = await OAQuestion.findByIdAndUpdate(req.params.id, updates, { new: true }).lean();
    if (!updated) return res.status(404).json({ message: 'OA question not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: 'Failed to update OA question' });
  }
});

// Admin: Delete OA Question
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    await OAQuestion.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete OA question' });
  }
});

module.exports = router;
