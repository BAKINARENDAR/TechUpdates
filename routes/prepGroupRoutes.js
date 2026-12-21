const express = require('express');
const mongoose = require('mongoose');
const PrepGroup = require('../models/PrepGroup');
const PrepCategory = require('../models/PrepCategory');
const { verifyAdminToken } = require('./adminAgentRoutes');

const router = express.Router();

const checkAdmin = (req, res, next) => {
  const token = req.headers['x-admin-token'];
  if (token && verifyAdminToken(token)) {
    return next();
  }
  const pw = req.headers['x-admin-password'];
  if (process.env.ADMIN_PASSWORD && pw === process.env.ADMIN_PASSWORD) {
    return next();
  }
  return res.status(401).json({ message: 'Unauthorized. Please unlock admin again.' });
};

const toSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const DEFAULT_GROUPS = [
  { name: 'Sheets', slug: 'sheets', order: 1 },
  { name: 'Core CS & AI', slug: 'core-cs-ai', order: 2 },
  { name: 'Other', slug: 'other', order: 3 }
];

const ensureDefaultGroups = async () => {
  const count = await PrepGroup.countDocuments();
  if (count === 0) {
    await PrepGroup.insertMany(DEFAULT_GROUPS, { ordered: false }).catch(() => {});
  }
};

// Public: List all sidebar headings in order
router.get('/', async (req, res) => {
  try {
    await ensureDefaultGroups();
    const groups = await PrepGroup.find({}).sort({ order: 1, createdAt: 1 }).lean();
    res.set('Cache-Control', 'no-store');
    res.json(groups);
  } catch (err) {
    console.error('GET /api/prep/groups error:', err);
    res.status(500).json({ message: 'Failed to load sidebar headings.' });
  }
});

// Admin: Create a new sidebar heading
router.post('/', checkAdmin, async (req, res) => {
  try {
    await ensureDefaultGroups();
    const name = String(req.body.name || '').trim();
    const slug = toSlug(req.body.slug || name);
    if (!name || !slug) {
      return res.status(400).json({ message: 'Heading name is required.' });
    }

    const dup = await PrepGroup.findOne({
      $or: [{ slug }, { name: new RegExp(`^${escapeRegex(name)}$`, 'i') }] }).lean(); if (dup) { return res.status(409).json({ message: `Heading "${dup.name}" already exists.` });
    }

    const count = await PrepGroup.countDocuments();
    const order = Number.isFinite(Number(req.body.order)) ? Number(req.body.order) : count + 1;
    const created = await PrepGroup.create({ name, slug, order });
    res.status(201).json(created);
  } catch (err) {
    console.error('POST /api/prep/groups error:', err);
    res.status(500).json({ message: 'Failed to create heading.' });
  }
});

// Admin: Rename or reorder a heading (auto-syncs categories under the old name)
router.put('/:id', checkAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid heading ID.' });
    }
    const doc = await PrepGroup.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Heading not found.' });

    const oldName = doc.name;

    if (req.body.name !== undefined) {
      const nextName = String(req.body.name || '').trim();
      if (!nextName) return res.status(400).json({ message: 'Heading name cannot be empty.' });
      const nextSlug = toSlug(nextName);
      if (nextSlug && nextSlug !== doc.slug) {
        const dup = await PrepGroup.findOne({ slug: nextSlug, _id: { $ne: doc._id } }).lean();
        if (dup) return res.status(409).json({ message: `Heading "${dup.name}" already exists.` });
        doc.slug = nextSlug;
      }
      doc.name = nextName;
    }

    if (req.body.order !== undefined && Number.isFinite(Number(req.body.order))) {
      doc.order = Number(req.body.order);
    }

    await doc.save();

    if (oldName !== doc.name) {
      await PrepCategory.updateMany({ group: oldName }, { $set: { group: doc.name } });
    }

    res.json(doc);
  } catch (err) {
    console.error('PUT /api/prep/groups/:id error:', err);
    res.status(500).json({ message: 'Failed to update heading.' });
  }
});

// Admin: Delete a heading (blocks if categories still use it unless reassignTo is passed)
router.delete('/:id', checkAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid heading ID.' });
    }
    const doc = await PrepGroup.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ message: 'Heading not found.' });

    const assignedCount = await PrepCategory.countDocuments({ group: doc.name });
    const reassignTo = String(req.query.reassignTo || (req.body && req.body.reassignTo) || '').trim();

    if (assignedCount > 0 && !reassignTo) {
      return res.status(409).json({
        message: `${assignedCount} category(s) still use "${doc.name}". Reassign them first or confirm moving them.`
      });
    }

    if (assignedCount > 0 && reassignTo) {
      await PrepCategory.updateMany({ group: doc.name }, { $set: { group: reassignTo } });
    }

    await PrepGroup.findByIdAndDelete(req.params.id);
    res.json({ deleted: true, reassigned: assignedCount });
  } catch (err) {
    console.error('DELETE /api/prep/groups/:id error:', err);
    res.status(500).json({ message: 'Failed to delete heading.' });
  }
});

module.exports = router;
