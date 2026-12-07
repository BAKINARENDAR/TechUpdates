const express = require('express');
const multer = require('multer');
const Job = require('../models/Job');
const DailyStat = require('../models/DailyStat');

const router = express.Router();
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

    // Build last 14 days series for the trading-style trend graph
    const history = [];
    for (let i = 13; i >= 0; i--) {
      const key = getISTDateKey(-i);
      const entry = statsMap[key] || { views: 0, clicks: 0 };
      history.push({ date: key, views: entry.views, clicks: entry.clicks });
    }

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

router.get('/', async (req, res) => {
  try {
    const search = (req.query.search || '').trim();
    const filter = search
      ? {
          $or: [
            { title: { $regex: search,$options: 'i' } },
            { company: { $regex: search,$options: 'i' } },
            { location: { $regex: search,$options: 'i' } },
            { content: { $regex: search,$options: 'i' } }
          ]
        }
      : {};

    const jobs = await Job.find(filter)
      .select('title company location applyLink views applyClicks dailyViews createdAt')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const formatted = jobs.map((job) => ({
      ...job,
      companyImage: `/api/jobs/${job._id}/image`
    }));

    if (!search) {
      res.set('Cache-Control', 'public, max-age=30, s-maxage=60');
    }
    res.json(formatted);
  } catch (err) {
    console.error('GET /api/jobs error:', err);
    res.status(500).json({ message: 'Failed to fetch jobs' });
  }
});

router.get('/:id/image', async (req, res) => {
  try {
    const job = await Job.findById(req.params.id).select('companyImage').lean();
    if (!job || !job.companyImage) {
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

router.get('/:id', async (req, res) => {
  try {
    const noTrack = req.query.noTrack === '1';
    let job;

    if (noTrack) {
      job = await Job.findById(req.params.id).select('-companyImage').lean();
    } else {
      const todayKey = getISTDateKey(0);
      job = await Job.findByIdAndUpdate(
        req.params.id,
        { $inc: { views: 1, [`dailyViews.${todayKey}`]: 1 } },
        { returnDocument: 'after' }
      )
        .select('-companyImage')
        .lean();

      if (job) {
        await DailyStat.findOneAndUpdate(
          { date: todayKey },
          { $inc: { views: 1 } },
          { upsert: true }
        );
      }
    }

    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }

    job.companyImage = `/api/jobs/${job._id}/image`;
    res.json(job);
  } catch (err) {
    console.error('GET /api/jobs/:id error:', err);
    res.status(500).json({ message: 'Failed to load job' });
  }
});

router.post('/:id/click', async (req, res) => {
  try {
    const todayKey = getISTDateKey(0);
    const job = await Job.findByIdAndUpdate(
      req.params.id,
      { $inc: { applyClicks: 1 } },
      { returnDocument: 'after' }
    )
      .select('applyClicks')
      .lean();

    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }

    await DailyStat.findOneAndUpdate(
      { date: todayKey },
      { $inc: { clicks: 1 } },
      { upsert: true }
    );

    res.json({ applyClicks: job.applyClicks });
  } catch (err) {
    console.error('POST /api/jobs/:id/click error:', err);
    res.status(500).json({ message: 'Failed to track apply click' });
  }
});

router.post('/', checkAdmin, handleImageUpload, async (req, res) => {
  try {
    const companyImage = req.file
      ? `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`
      : (req.body.companyImage || '');

    const newJob = new Job({
      title: req.body.title,
      company: req.body.company,
      location: req.body.location || 'India / Remote',
      content: req.body.content,
      applyLink: req.body.applyLink,
      companyImage
    });

    const saved = await newJob.save();
    res.status(201).json(saved);
  } catch (err) {
    console.error('POST /api/jobs error:', err);
    res.status(500).json({ message: err.message || 'Failed to publish job' });
  }
});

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
    }

    const updated = await Job.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { returnDocument: 'after' }
    ).lean();

    if (!updated) {
      return res.status(404).json({ message: 'Job not found' });
    }

    res.json(updated);
  } catch (err) {
    console.error('PUT /api/jobs/:id error:', err);
    res.status(500).json({ message: err.message || 'Failed to update job' });
  }
});

router.delete('/:id', checkAdmin, async (req, res) => {
  try {
    const deleted = await Job.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ message: 'Job not found' });
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/jobs/:id error:', err);
    res.status(500).json({ message: 'Failed to delete job' });
  }
});

module.exports = router;