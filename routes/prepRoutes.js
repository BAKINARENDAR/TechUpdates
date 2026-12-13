const express = require('express');
const mongoose = require('mongoose');
const PrepItem = require('../models/PrepItem');
const Job = require('../models/Job');

const router = express.Router();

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

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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
      let pid = String(p.pid || '').trim() || `${slug}-${toSlug(title) || idx + 1}`;
      if (used.has(pid)) pid = `${pid}-${idx + 1}`;
      used.add(pid);
      return {
        pid,
        title,
        topic: String(p.topic || 'General').trim() || 'General',
        difficulty,
        link: String(p.link || '').trim(),
        note: String(p.note || '').trim()
      };
    });
};

// GET all prep items (lightweight + live Hiring badge matching active jobs)
router.get('/', async (req, res) => {
  try {
    const category = String(req.query.category || '').trim();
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
        .select('title slug category itemType companyName logoUrl summary problems.pid order views updatedAt createdAt')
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
      const problemIds = Array.isArray(item.problems) ? item.problems.map((p) => p.pid) : [];
      return {
        _id: item._id,
        title: item.title,
        slug: item.slug,
        category: item.category,
        itemType: item.itemType,
        companyName: item.companyName,
        logoUrl: item.logoUrl,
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

// GET single prep item by slug or Mongo ID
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
    res.json({ ...item, matchingJobs });
  } catch (err) {
    console.error('GET /api/prep/:slugOrId error:', err);
    res.status(500).json({ message: 'Failed to load prep item' });
  }
});

// POST create prep item (Admin only)
router.post('/', checkAdmin, async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    const category = String(req.body.category || '').trim();
    if (!title || !category) {
      return res.status(400).json({ message: 'Title and category are required.' });
    }

    const slug = toSlug(req.body.slug || title);
    if (!slug) {
      return res.status(400).json({ message: 'Invalid title or slug.' });
    }

    const existing = await PrepItem.findOne({ slug }).lean();
    if (existing) {
      return res.status(409).json({ message: `Slug "${slug}" already exists. Choose a different slug.` });
    }

    const doc = new PrepItem({
      title,
      slug,
      category,
      itemType: req.body.itemType === 'guide' ? 'guide' : 'sheet',
      companyName: String(req.body.companyName || '').trim(),
      logoUrl: String(req.body.logoUrl || '').trim(),
      summary: String(req.body.summary || '').trim(),
      content: String(req.body.content || ''),
      problems: normalizeProblems(req.body.problems, slug),
      order: Number.isFinite(Number(req.body.order)) ? Number(req.body.order) : 100
    });

    const saved = await doc.save();
    res.status(201).json(saved);
  } catch (err) {
    console.error('POST /api/prep error:', err);
    res.status(500).json({ message: err.message || 'Failed to publish prep item' });
  }
});

// PUT update prep item (Admin only)
router.put('/:id', checkAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid prep ID.' });
    }

    const title = String(req.body.title || '').trim();
    const category = String(req.body.category || '').trim();
    const slug = toSlug(req.body.slug || title);

    if (!title || !category || !slug) {
      return res.status(400).json({ message: 'Title, category, and valid slug are required.' });
    }

    const duplicate = await PrepItem.findOne({ slug, _id: { $ne: req.params.id } }).lean();
    if (duplicate) {
      return res.status(409).json({ message: `Slug "${slug}" is already used by another item.` });
    }

    const updates = {
      title,
      slug,
      category,
      itemType: req.body.itemType === 'guide' ? 'guide' : 'sheet',
      companyName: String(req.body.companyName || '').trim(),
      logoUrl: String(req.body.logoUrl || '').trim(),
      summary: String(req.body.summary || '').trim(),
      content: String(req.body.content || ''),
      problems: normalizeProblems(req.body.problems, slug),
      order: Number.isFinite(Number(req.body.order)) ? Number(req.body.order) : 100
    };

    const updated = await PrepItem.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { returnDocument: 'after' }
    ).lean();

    if (!updated) {
      return res.status(404).json({ message: 'Prep item not found.' });
    }

    res.json(updated);
  } catch (err) {
    console.error('PUT /api/prep/:id error:', err);
    res.status(500).json({ message: err.message || 'Failed to update prep item' });
  }
});

// DELETE prep item (Admin only)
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
