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

const makeCompanySlug = (company) =>
  `${String(company || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}-interview-experiences`;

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
  if (u.includes('geeksforgeeks.org')) return 'GeeksforGeeks';
  if (u.includes('leetcode.com')) return 'LeetCode Discuss';
  if (u.includes('medium.com')) return 'Medium';
  if (u.includes('linkedin.com')) return 'LinkedIn';
  if (u.includes('reddit.com')) return 'Reddit';
  if (u.includes('github.com')) return 'GitHub';
  if (u.includes('takeuforward.org')) return 'TakeUforward';
  if (u.includes('naukri.com') || u.includes('codingninjas.com')) return 'Code360';
  if (u.includes('glassdoor.')) return 'Glassdoor';
  if (u.includes('ambitionbox.com')) return 'AmbitionBox';
  return 'External Blog';
};

// Public: List all Company Experience Hubs (only published links counted/shown)
router.get('/', async (req, res) => {
  try {
    const items = await InterviewExperience.find({}, 'company slug title summary logoUrl links views updatedAt')
      .sort({ company: 1 })
      .limit(500)
      .lean();

    const formatted = items
      .map((item) => {
        const pubLinks = (item.links || []).filter((l) => l.status !== 'pending');
        return {
          _id: item._id,
          company: item.company,
          slug: item.slug,
          title: item.title,
          summary: item.summary,
          logoUrl: item.logoUrl,
          views: item.views || 0,
          experienceCount: pubLinks.length,
          links: pubLinks
        };
      })
      .filter((item) => item.experienceCount > 0);

    res.json(formatted);
  } catch (err) {
    console.error('GET /api/experiences error:', err);
    res.status(500).json({ message: 'Failed to load interview experiences' });
  }
});

// Admin: All Company Hubs (including pending community link submissions)
router.get('/admin/all', verifyAdmin, async (req, res) => {
  try {
    const items = await InterviewExperience.find({}).sort({ updatedAt: -1 }).limit(500).lean();
    res.json(items);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load admin experiences' });
  }
});

// Public: Single Company Experience Hub
router.get('/:slug', async (req, res) => {
  try {
    const item = await InterviewExperience.findOne({ slug: req.params.slug.toLowerCase() }).lean();
    if (!item) return res.status(404).json({ message: 'Company interview experiences not found' });
    item.links = (item.links || []).filter((l) => l.status !== 'pending');
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: 'Error loading company experiences' });
  }
});

// Public Student Submission: Submit an Interview Experience Link (lands as pending)
router.post('/submit', async (req, res) => {
  try {
    const { company, title, url, role, verdict, offerType, batch } = req.body;
    if (!company || !url || !/^https?:\/\//i.test(url.trim())) {
      return res.status(400).json({ message: 'Company name and a valid http/https link are required.' });
    }

    const slug = makeCompanySlug(company);
    const newEntry = {
      title: String(title || `${company.trim()} ${role || 'SDE'} Interview Experience`).trim().slice(0, 220),
      url: String(url).trim().slice(0, 500),
      role: String(role || 'SDE / Intern').trim().slice(0, 100),
      verdict: ['Selected', 'Rejected', 'Pending'].includes(verdict) ? verdict : 'Selected',
      offerType: ['Off-Campus', 'On-Campus', 'Referral'].includes(offerType) ? offerType : 'Off-Campus',
      batch: String(batch || '2026').trim().slice(0, 40),
      source: detectSource(url),
      status: 'pending'
    };

    const existing = await InterviewExperience.findOne({ slug });
    if (existing) {
      existing.links.push(newEntry);
      await existing.save();
    } else {
      await InterviewExperience.create({
        company: company.trim(),
        slug,
        title: `${company.trim()} Interview Experiences (2026-27)`,
        summary: `Curated ${company.trim()} interview experiences gathered from verified candidate write-ups.`,
        logoUrl: resolveFavicon(company, ''),
        links: [newEntry]
      });
    }

    res.status(201).json({
      success: true,
      message: 'Submitted! Your link will appear on the company page after quick admin verification.'
    });
  } catch (err) {
    console.error('POST /api/experiences/submit error:', err);
    res.status(500).json({ message: 'Failed to submit link' });
  }
});

// Admin: Create or Append Experience Links to a Company Hub
router.post('/', verifyAdmin, async (req, res) => {
  try {
    const { company, title, summary, logoUrl, links, replaceAll } = req.body;
    if (!company || !Array.isArray(links) || !links.length) {
      return res.status(400).json({ message: 'Company name and at least one experience link are required.' });
    }

    const cleanLinks = links
      .filter((l) => l && l.url && /^https?:\/\//i.test(l.url.trim()))
      .map((l) => ({
        title: String(l.title || `${company.trim()} Interview Experience`).trim().slice(0, 220),
        url: String(l.url).trim().slice(0, 500),
        role: String(l.role || 'SDE / Intern').trim().slice(0, 100),
        verdict: ['Selected', 'Rejected', 'Pending'].includes(l.verdict) ? l.verdict : 'Selected',
        offerType: ['Off-Campus', 'On-Campus', 'Referral'].includes(l.offerType) ? l.offerType : 'Off-Campus',
        batch: String(l.batch || '2026').trim().slice(0, 40),
        source: String(l.source || detectSource(l.url)).trim(),
        status: 'published'
      }));

    if (!cleanLinks.length) {
      return res.status(400).json({ message: 'Please provide valid http/https links.' });
    }

    const slug = makeCompanySlug(company);
    const existing = await InterviewExperience.findOne({ slug });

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

    const created = await InterviewExperience.create({
      company: company.trim(),
      slug,
      title: String(title || `${company.trim()} Interview Experiences (2026-27)`).trim(),
      summary:
        String(summary || '').trim() ||
        `Curated ${company.trim()} interview experiences gathered across GeeksforGeeks, LeetCode Discuss, Medium, and verified candidates.`,
      logoUrl: resolveFavicon(company, logoUrl),
      links: cleanLinks
    });

    res.status(201).json(created);
  } catch (err) {
    console.error('POST /api/experiences error:', err);
    res.status(500).json({ message: err.message || 'Failed to save experience links' });
  }
});

// Admin: Approve a single pending link inside a company hub
router.patch('/:id/approve/:linkId', verifyAdmin, async (req, res) => {
  try {
    const doc = await InterviewExperience.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Company hub not found' });
    const sub = doc.links.id(req.params.linkId);
    if (sub) {
      sub.status = 'published';
      await doc.save();
    }
    res.json(doc);
  } catch (err) {
    res.status(500).json({ message: 'Failed to approve link' });
  }
});

// Admin: Delete entire Company Experience Hub
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    await InterviewExperience.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete experience hub' });
  }
});

module.exports = router;
