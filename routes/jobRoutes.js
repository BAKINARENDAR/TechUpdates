const express = require('express');
const multer = require('multer');
const Job = require('../models/Job');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 800 * 1024 }
});

let jobsCache = null;
let jobsCacheTime = 0;
const CACHE_TTL_MS = 30 * 1000;

const clearJobsCache = () => {
  jobsCache = null;
  jobsCacheTime = 0;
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

router.get('/', async (req, res) => {
  try {
    const now = Date.now();
    if (jobsCache && now - jobsCacheTime < CACHE_TTL_MS) {
      return res.json(jobsCache);
    }

    const jobs = await Job.find().sort({ createdAt: -1 }).lean();
    jobsCache = jobs;
    jobsCacheTime = now;
    res.json(jobs);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch jobs' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const todayKey = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());

    const job = await Job.findByIdAndUpdate(
      req.params.id,
      {
        $inc: { views: 1, [`dailyViews.${todayKey}`]: 1 }
      },
      { returnDocument: 'after' }
    ).lean();

    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }

    clearJobsCache();
    res.json(job);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load job' });
  }
});

router.post('/:id/click', async (req, res) => {
  try {
    const job = await Job.findByIdAndUpdate(
      req.params.id,
      { $inc: { applyClicks: 1 } },
      { returnDocument: 'after' }
    ).lean();

    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }

    clearJobsCache();
    res.json({ applyClicks: job.applyClicks });
  } catch (err) {
    res.status(500).json({ message: 'Failed to track apply click' });
  }
});

router.post('/', checkAdmin, upload.single('image'), async (req, res) => {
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
    clearJobsCache();
    res.status(201).json(saved);
  } catch (err) {
    res.status(500).json({ message: 'Failed to publish job' });
  }
});

router.put('/:id', checkAdmin, upload.single('image'), async (req, res) => {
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

    clearJobsCache();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: 'Failed to update job' });
  }
});

router.delete('/:id', checkAdmin, async (req, res) => {
  try {
    const deleted = await Job.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ message: 'Job not found' });
    }
    clearJobsCache();
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete job' });
  }
});

module.exports = router;