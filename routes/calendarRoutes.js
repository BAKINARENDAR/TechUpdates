const express = require('express');
const mongoose = require('mongoose');
const CalendarEvent = require('../models/CalendarEvent');
const { MONTH_META, CALENDAR_SEED_EVENTS } = require('../data/calendarSeedData');
const { resolveLogoInput } = require('../utils/companyLogo');
const { verifyAdminToken } = require('./adminAgentRoutes');

const router = express.Router();

const verifyAdmin = (req, res, next) => {
  const token = req.headers['x-admin-token'];
  if (token && verifyAdminToken(token)) return next();
  const pass = req.headers['x-admin-password'];
  if (process.env.ADMIN_PASSWORD && pass === process.env.ADMIN_PASSWORD) return next();
  return res.status(401).json({ message: 'Unauthorized. Please unlock admin again.' });
};

const toSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);

const ensureSeeded = async () => {
  const count = await CalendarEvent.countDocuments();
  if (count === 0) {
    await CalendarEvent.insertMany(CALENDAR_SEED_EVENTS, { ordered: false }).catch(() => {});
  }
};

const normalizeEventBody = async (body = {}, existing = null) => {
  const company = String(body.company ?? existing?.company ?? '').trim();
  const program = String(body.program ?? existing?.program ?? '').trim();
  const monthKey = MONTH_META[body.monthKey] ? body.monthKey : existing?.monthKey || 'dec-jan';
  const meta = MONTH_META[monthKey];

  const rawBatches = Array.isArray(body.batches)
    ? body.batches
    : String(body.batches || existing?.batches?.join(',') || '2028')
        .split(/[,/]+/)
        .map((s) => s.trim())
        .filter(Boolean);

  const batches = rawBatches.length ? [...new Set(rawBatches)] : ['2028'];
  const rawLogo = String(body.logoUrl ?? existing?.logoUrl ?? '').trim();
  const logoUrl = rawLogo.startsWith('data:')
    ? ''
    : rawLogo || (await resolveLogoInput(body.domain || '', company, body.applyUrl || ''));

  return {
    company,
    program,
    domain: String(body.domain ?? existing?.domain ?? '').trim(),
    logoUrl,
    monthKey,
    monthOrder: meta.order,
    track: ['Internship', 'Full-Time', 'Challenge', 'Diversity', 'Open Source', 'PSU / Research'].includes(body.track)
      ? body.track
      : existing?.track || 'Internship',
    typeLabel: String(body.typeLabel ?? existing?.typeLabel ?? body.track ?? 'Internship').trim().slice(0, 80),
    platform: String(body.platform ?? existing?.platform ?? 'Company Portal').trim().slice(0, 120),
    batches,
    batchLabel: String(body.batchLabel ?? existing?.batchLabel ?? batches.join(' / ')).trim().slice(0, 100),
    stipend: String(body.stipend ?? existing?.stipend ?? 'Not disclosed').trim().slice(0, 200),
    highPay: body.highPay !== undefined ? Boolean(body.highPay) : Boolean(existing?.highPay),
    status: ['Open Now', 'Confirmed', 'Expected', 'Closed'].includes(body.status)
      ? body.status
      : existing?.status || 'Expected',
    dateLabel: String(body.dateLabel ?? existing?.dateLabel ?? meta.short).trim().slice(0, 140),
    gcalMonth: Number(body.gcalMonth) || existing?.gcalMonth || meta.gcalMonth,
    gcalDay: Math.min(Math.max(Number(body.gcalDay) || existing?.gcalDay || 1, 1), 28),
    applyUrl: String(body.applyUrl ?? existing?.applyUrl ?? '').trim().slice(0, 500),
    notes: String(body.notes ?? existing?.notes ?? '').trim().slice(0, 600),
    order: Number.isFinite(Number(body.order)) ? Number(body.order) : existing?.order || 999
  };
};

// Public: List all calendar programs sorted chronologically
router.get('/', async (req, res) => {
  try {
    await ensureSeeded();
    const events = await CalendarEvent.find({})
      .sort({ monthOrder: 1, order: 1, serial: 1, company: 1 })
      .limit(600)
      .lean();
    res.set('Cache-Control', 'no-store');
    res.json({ months: MONTH_META, events });
  } catch (err) {
    console.error('GET /api/calendar error:', err);
    res.status(500).json({ message: 'Failed to load placement calendar.' });
  }
});

// Admin: Create new calendar entry
router.post('/', verifyAdmin, async (req, res) => {
  try {
    await ensureSeeded();
    const fields = await normalizeEventBody(req.body);
    if (!fields.company || !fields.program) {
      return res.status(400).json({ message: 'Company and Program name are required.' });
    }
    const baseSlug = toSlug(req.body.slug || `${fields.company}-${fields.program}-${fields.monthKey}`);
    let slug = baseSlug || `event-${Date.now()}`;
    if (await CalendarEvent.findOne({ slug }).lean()) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }
    const total = await CalendarEvent.countDocuments();
    const created = await CalendarEvent.create({
      ...fields,
      slug,
      serial: total + 1,
      order: fields.order === 999 ? total + 1 : fields.order
    });
    res.status(201).json(created);
  } catch (err) {
    console.error('POST /api/calendar error:', err);
    res.status(500).json({ message: err.message || 'Failed to create calendar entry.' });
  }
});

// Admin: Reset / merge missing default 143 seed programs without wiping custom edits
router.post('/seed-defaults', verifyAdmin, async (req, res) => {
  try {
    const forceReplace = Boolean(req.body && req.body.replaceAll);
    if (forceReplace) {
      await CalendarEvent.deleteMany({});
      await CalendarEvent.insertMany(CALENDAR_SEED_EVENTS, { ordered: false });
      return res.json({ seeded: CALENDAR_SEED_EVENTS.length, mode: 'replaced' });
    }
    const existingSlugs = new Set(
      (await CalendarEvent.find({}, 'slug').lean()).map((d) => String(d.slug || '').toLowerCase())
    );
    const missing = CALENDAR_SEED_EVENTS.filter((e) => !existingSlugs.has(e.slug.toLowerCase()));
    if (missing.length) {
      await CalendarEvent.insertMany(missing, { ordered: false }).catch(() => {});
    }
    res.json({ seeded: missing.length, total: existingSlugs.size + missing.length, mode: 'merged' });
  } catch (err) {
    console.error('POST /api/calendar/seed-defaults error:', err);
    res.status(500).json({ message: 'Failed to seed default calendar.' });
  }
});

// Admin: Update entry
router.put('/:id', verifyAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid calendar entry ID.' });
    }
    const existing = await CalendarEvent.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Calendar entry not found.' });

    const fields = await normalizeEventBody(req.body, existing);
    if (!fields.company || !fields.program) {
      return res.status(400).json({ message: 'Company and Program name are required.' });
    }
    Object.assign(existing, fields);
    await existing.save();
    res.json(existing);
  } catch (err) {
    console.error('PUT /api/calendar/:id error:', err);
    res.status(500).json({ message: err.message || 'Failed to update calendar entry.' });
  }
});

// Admin: Delete entry
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid calendar entry ID.' });
    }
    const deleted = await CalendarEvent.findByIdAndDelete(req.params.id).lean();
    if (!deleted) return res.status(404).json({ message: 'Calendar entry not found.' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete calendar entry.' });
  }
});

router.ensureSeeded = ensureSeeded;
module.exports = router;
