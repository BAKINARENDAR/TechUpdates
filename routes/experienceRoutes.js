const express = require('express');
const router = express.Router();
const InterviewExperience = require('../models/InterviewExperience');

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

const makeSlug = (company, role) => {
  const base = `${company || ''} ${role || ''} interview experience`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 75);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'interview-experience'}-${suffix}`;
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

// Public: Published experiences only
router.get('/', async (req, res) => {
  try {
    const items = await InterviewExperience.find(
      { status: 'published' },
      'title slug company role verdict offerType batch ctcOrStipend candidateName logoUrl summary rounds views createdAt'
    )
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    res.json(items);
  } catch (err) {
    console.error('GET /api/experiences error:', err);
    res.status(500).json({ message: 'Failed to load interview experiences' });
  }
});

// Admin: All experiences (including pending community submissions)
router.get('/admin/all', verifyAdmin, async (req, res) => {
  try {
    const items = await InterviewExperience.find({}).sort({ status: -1, createdAt: -1 }).limit(500).lean();
    res.json(items);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load admin experiences' });
  }
});

// Public: Single published experience
router.get('/:slug', async (req, res) => {
  try {
    const item = await InterviewExperience.findOne({
      slug: req.params.slug.toLowerCase(),
      status: 'published'
    }).lean();
    if (!item) return res.status(404).json({ message: 'Interview experience not found' });
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching interview experience' });
  }
});

// Public Student Submission -> saves as 'pending' for Admin review
router.post('/submit', async (req, res) => {
  try {
    if (containsBase64(req.body)) {
      return res.status(400).json({ message: 'Please submit text only without embedded images.' });
    }
    const { company, role, verdict, offerType, batch, ctcOrStipend, candidateName, rounds, tips } = req.body;
    if (!company || !role || !Array.isArray(rounds) || !rounds.length) {
      return res.status(400).json({ message: 'Company, Role, and at least one interview round are required.' });
    }

    const cleanRounds = rounds
      .filter((r) => r && r.roundName && r.details)
      .slice(0, 8)
      .map((r) => ({
        roundName: String(r.roundName).trim().slice(0, 100),
        details: String(r.details).trim().slice(0, 4500)
      }));

    if (!cleanRounds.length) {
      return res.status(400).json({ message: 'Please fill in round details.' });
    }

    const title = `${company.trim()} ${role.trim()} Interview Experience (${verdict || 'Selected'})`;
    const summary = cleanRounds[0].details.replace(/\s+/g, ' ').slice(0, 220);

    await InterviewExperience.create({
      title,
      slug: makeSlug(company, role),
      company: company.trim(),
      role: role.trim(),
      verdict: ['Selected', 'Rejected', 'Pending'].includes(verdict) ? verdict : 'Selected',
      offerType: ['Off-Campus', 'On-Campus', 'Referral'].includes(offerType) ? offerType : 'Off-Campus',
      batch: String(batch || '2026').trim(),
      ctcOrStipend: String(ctcOrStipend || '').trim(),
      candidateName: String(candidateName || 'Anonymous Candidate').trim() || 'Anonymous Candidate',
      logoUrl: resolveFavicon(company, ''),
      summary,
      rounds: cleanRounds,
      tips: String(tips || '').trim().slice(0, 2500),
      status: 'pending'
    });

    res.status(201).json({
      success: true,
      message: 'Thank you! Your experience has been submitted and will go live after admin verification.'
    });
  } catch (err) {
    console.error('POST /api/experiences/submit error:', err);
    res.status(500).json({ message: 'Failed to submit experience' });
  }
});

// Admin: Create directly as 'published'
router.post('/', verifyAdmin, async (req, res) => {
  try {
    if (containsBase64(req.body)) {
      return res.status(400).json({ message: 'Base64 images are blocked to save MongoDB storage.' });
    }
    const {
      title,
      company,
      role,
      verdict,
      offerType,
      batch,
      ctcOrStipend,
      candidateName,
      logoUrl,
      summary,
      rounds,
      tips
    } = req.body;

    if (!company || !role) {
      return res.status(400).json({ message: 'Company and Role are required.' });
    }

    const cleanRounds = Array.isArray(rounds)
      ? rounds.filter((r) => r && r.roundName && r.details)
      : [];

    const finalTitle =
      String(title || '').trim() ||
      `${company.trim()} ${role.trim()} Interview Experience (${verdict || 'Selected'})`;

    const doc = await InterviewExperience.create({
      title: finalTitle,
      slug: makeSlug(company, role),
      company: company.trim(),
      role: role.trim(),
      verdict: ['Selected', 'Rejected', 'Pending'].includes(verdict) ? verdict : 'Selected',
      offerType: ['Off-Campus', 'On-Campus', 'Referral'].includes(offerType) ? offerType : 'Off-Campus',
      batch: String(batch || '2026').trim(),
      ctcOrStipend: String(ctcOrStipend || '').trim(),
      candidateName: String(candidateName || 'Anonymous Candidate').trim() || 'Anonymous Candidate',
      logoUrl: resolveFavicon(company, logoUrl),
      summary:
        String(summary || '').trim() ||
        (cleanRounds[0] ? cleanRounds[0].details.replace(/\s+/g, ' ').slice(0, 220) : ''),
      rounds: cleanRounds,
      tips: String(tips || '').trim(),
      status: 'published'
    });

    res.status(201).json(doc);
  } catch (err) {
    console.error('POST /api/experiences error:', err);
    res.status(500).json({ message: err.message || 'Failed to publish interview experience' });
  }
});

// Admin: Update / Approve pending experience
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
    const updated = await InterviewExperience.findByIdAndUpdate(req.params.id, updates, { new: true }).lean();
    if (!updated) return res.status(404).json({ message: 'Experience not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: 'Failed to update experience' });
  }
});

// Admin: Delete experience
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    await InterviewExperience.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete experience' });
  }
});

module.exports = router;
