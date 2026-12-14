const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const Job = require('../models/Job');
const DailyStat = require('../models/DailyStat');
const { resolveCompanyFavicon, resolveLogoInput } = require('../utils/companyLogo');
const { notifyGoogleIndexing } = require('../utils/googleIndexing');

const router = express.Router();
const SITE_URL = (process.env.SITE_URL || 'https://techupdates.me').replace(/\/$/, '');

const slugify = (text = '') =>
  String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const buildJobUrl = (job) => {
  const baseSlug = [slugify(job.company), slugify(job.title)].filter(Boolean).join('-');
  return baseSlug
    ? `${SITE_URL}/job/${baseSlug}-${job._id}`
    : `${SITE_URL}/job/${job._id}`;
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 800 * 1024 }
});

const getISTDateKey = (offsetDays = 0) => {
  const now = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);
};

const handleImageUpload = (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      console.error('Multer upload error:', err);
      return res.status(400).json({ message: err.message || 'Image upload failed' });
    }
    next();
  });
};

const checkAdmin = (req, res, next) => {
  const pw = req.headers['x-admin-password'];
  if (!process.env.ADMIN_PASSWORD || pw !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ message: 'Invalid admin password.' });
  }
  next();
};

router.post('/verify-admin', checkAdmin, (req, res) => {
  res.json({ ok: true });
});

// Persistent analytics (independent of job deletions)
router.get('/stats', checkAdmin, async (req, res) => {
  try {
    const selectedDate = req.query.date || getISTDateKey(0);
    const todayKey = getISTDateKey(0);
    const yesterdayKey = getISTDateKey(-1);
    const monthPrefix = todayKey.slice(0, 7);

    const allStats = await DailyStat.find().sort({ date: 1 }).lean();

    let todayViews = 0;
    let todayClicks = 0;
    let yesterdayViews = 0;
    let yesterdayClicks = 0;
    let selectedViews = 0;
    let selectedClicks = 0;
    let monthlyViews = 0;
    let monthlyClicks = 0;
    let overallViews = 0;
    let overallClicks = 0;

    const statsMap = {};
    for (const s of allStats) {
      const v = Number(s.views) || 0;
      const c = Number(s.clicks) || 0;
      statsMap[s.date] = { views: v, clicks: c };

      overallViews += v;
      overallClicks += c;

      if (s.date === todayKey) {
        todayViews = v;
        todayClicks = c;
      }
      if (s.date === yesterdayKey) {
        yesterdayViews = v;
        yesterdayClicks = c;
      }
      if (s.date === selectedDate) {
        selectedViews = v;
        selectedClicks = c;
      }
      if (s.date.startsWith(monthPrefix)) {
        monthlyViews += v;
        monthlyClicks += c;
      }
    }

    const history = [];
    for (let i = 13; i >= 0; i--) {
      const key = getISTDateKey(-i);
      const entry = statsMap[key] || { views: 0, clicks: 0 };
      history.push({ date: key, views: entry.views, clicks: entry.clicks });
    }

    res.set('Cache-Control', 'no-store');
    res.json({
      todayKey,
      yesterdayKey,
      selectedDate,
      today: { views: todayViews, clicks: todayClicks },
      yesterday: { views: yesterdayViews, clicks: yesterdayClicks },
      selected: { views: selectedViews, clicks: selectedClicks },
      monthly: { views: monthlyViews, clicks: monthlyClicks },
      overall: { views: overallViews, clicks: overallClicks },
      history
    });
  } catch (err) {
    console.error('GET /api/jobs/stats error:', err);
    res.status(500).json({ message: 'Failed to load analytics' });
  }
});

// GET all jobs (direct Google Favicon CDN URL when saved)
router.get('/', async (req, res) => {
  try {
    const search = (req.query.search || '').trim();
    const filter = search
      ? {
          $or: [
            { title: { $regex: search, $options: 'i' } },
            { company: { $regex: search, $options: 'i' } },
            { location: { $regex: search, $options: 'i' } },
            { content: { $regex: search, $options: 'i' } }
          ]
        }
      : {};

    const jobs = await Job.find(filter)
      .select('title company location applyLink logoUrl views applyClicks dailyViews createdAt')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const formatted = jobs.map((job) => ({
      ...job,
      companyImage: job.logoUrl || `/api/jobs/${job._id}/image`
    }));

    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    res.json(formatted);
  } catch (err) {
    console.error('GET /api/jobs error:', err);
    res.status(500).json({ message: 'Failed to fetch jobs' });
  }
});

// GET company logo image (serves legacy uploads OR auto-resolves & saves Google Favicon on demand)
router.get('/:id/image', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).end();
    }

    const job = await Job.findById(req.params.id)
      .select('company applyLink logoUrl companyImage')
      .lean();
    if (!job) {
      return res.status(404).end();
    }

    if (job.logoUrl) {
      return res.redirect(302, job.logoUrl);
    }

    if (!job.companyImage) {
      const { logoUrl } = await resolveCompanyFavicon(job.company, job.applyLink);
      if (logoUrl) {
        Job.updateOne({ _id: job._id }, { $set: { logoUrl } }).catch(() => {});
        return res.redirect(302, logoUrl);
      }
      return res.status(404).end();
    }

    const match = job.companyImage.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      return res.redirect(job.companyImage);
    }

    const mimeType = match[1];
    const imgBuffer = Buffer.from(match[2], 'base64');

    res.set('Content-Type', mimeType);
    res.set('Cache-Control', 'public, max-age=86400, s-maxage=86400');
    res.send(imgBuffer);
  } catch (err) {
    console.error('GET /api/jobs/:id/image error:', err);
    res.status(500).end();
  }
});

// GET single job details & increment persistent daily views
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid job ID' });
    }

    const noTrack = req.query.noTrack === '1';
    const job = noTrack
      ? await Job.findById(id).select('-companyImage').lean()
      : await Job.findByIdAndUpdate(
          id,
          { $inc: { views: 1 } },
          { returnDocument: 'after' }
        )
          .select('-companyImage')
          .lean();

    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }

    if (!noTrack) {
      const todayKey = getISTDateKey(0);
      await DailyStat.findOneAndUpdate(
        { date: todayKey },
        { $inc: { views: 1 } },
        { upsert: true }
      );
    }

    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    res.json({
      ...job,
      companyImage: job.logoUrl || `/api/jobs/${job._id}/image`
    });
  } catch (err) {
    console.error('GET /api/jobs/:id error:', err);
    res.status(500).json({ message: 'Failed to fetch job details' });
  }
});

// Track apply button clicks
const trackApplyClick = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid job ID' });
    }

    const job = await Job.findByIdAndUpdate(
      id,
      { $inc: { applyClicks: 1 } },
      { returnDocument: 'after' }
    ).lean();

    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }

    const todayKey = getISTDateKey(0);
    await DailyStat.findOneAndUpdate(
      { date: todayKey },
      { $inc: { clicks: 1 } },
      { upsert: true }
    );

    res.json({ ok: true, applyClicks: job.applyClicks });
  } catch (err) {
    console.error('Apply click tracking error:', err);
    res.status(500).json({ message: 'Failed to track apply click' });
  }
};

router.post('/:id/click', trackApplyClick);
router.patch('/:id/click', trackApplyClick);

// Create new job (auto-collects verified Google Favicon + notifies Google Indexing API)
router.post('/', checkAdmin, handleImageUpload, async (req, res) => {
  try {
    let companyImage = '';
    let logoUrl = '';

    if (req.file) {
      companyImage = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    } else {
      logoUrl = await resolveLogoInput(req.body.logoUrl, req.body.company, req.body.applyLink);
    }

    const newJob = new Job({
      title: req.body.title,
      company: req.body.company,
      location: req.body.location || 'India / Remote',
      content: req.body.content,
      applyLink: req.body.applyLink,
      logoUrl,
      companyImage
    });

    const saved = await newJob.save();
    const jobObj = saved.toObject();
    delete jobObj.companyImage;

    notifyGoogleIndexing(buildJobUrl(jobObj), 'URL_UPDATED');

    res.status(201).json({
      ...jobObj,
      companyImage: jobObj.logoUrl || `/api/jobs/${jobObj._id}/image`
    });
  } catch (err) {
    console.error('POST /api/jobs error:', err);
    res.status(500).json({ message: err.message || 'Failed to publish job' });
  }
});

// Update existing job + notify Google Indexing API
router.put('/:id', checkAdmin, handleImageUpload, async (req, res) => {
  try {
    const updates = {
      title: req.body.title,
      company: req.body.company,
      location: req.body.location,
      content: req.body.content,
      applyLink: req.body.applyLink
    };

    if (req.file) {
      updates.companyImage = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
      updates.logoUrl = '';
    } else if (typeof req.body.logoUrl === 'string' && req.body.logoUrl.trim()) {
      updates.logoUrl = await resolveLogoInput(req.body.logoUrl, req.body.company, req.body.applyLink);
      updates.companyImage = '';
    } else {
      const existing = await Job.findById(req.params.id).select('logoUrl companyImage').lean();
      if (existing && !existing.logoUrl && !existing.companyImage) {
        updates.logoUrl = await resolveLogoInput('', req.body.company, req.body.applyLink);
      }
    }

    const updated = await Job.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { returnDocument: 'after' }
    )
      .select('-companyImage')
      .lean();

    if (!updated) {
      return res.status(404).json({ message: 'Job not found' });
    }

    notifyGoogleIndexing(buildJobUrl(updated), 'URL_UPDATED');

    res.json({
      ...updated,
      companyImage: updated.logoUrl || `/api/jobs/${updated._id}/image`
    });
  } catch (err) {
    console.error('PUT /api/jobs/:id error:', err);
    res.status(500).json({ message: err.message || 'Failed to update job' });
  }
});

// Delete job (DailyStat counters remain untouched + notifies Google to remove URL)
router.delete('/:id', checkAdmin, async (req, res) => {
  try {
    const deleted = await Job.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ message: 'Job not found' });
    }

    notifyGoogleIndexing(buildJobUrl(deleted), 'URL_DELETED');

    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/jobs/:id error:', err);
    res.status(500).json({ message: 'Failed to delete job' });
  }
});

module.exports = router;
