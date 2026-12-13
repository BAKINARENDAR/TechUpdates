const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const Job = require('../models/Job');
const DailyStat = require('../models/DailyStat');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 800 * 1024 }
});

const KNOWN_COMPANY_DOMAINS = {
  juspay: 'juspay.in',
  groww: 'groww.in',
  cred: 'cred.club',
  zerodha: 'zerodha.com',
  zoho: 'zoho.com',
  tcs: 'tcs.com',
  'tata consultancy services': 'tcs.com',
  hcl: 'hcltech.com',
  hcltech: 'hcltech.com',
  jpmorgan: 'jpmorganchase.com',
  'jp morgan': 'jpmorganchase.com',
  'j.p. morgan': 'jpmorganchase.com',
  'jpmorgan chase': 'jpmorganchase.com',
  'j.p. morgan chase': 'jpmorganchase.com',
  'bank of america': 'bankofamerica.com',
  'goldman sachs': 'goldmansachs.com',
  'morgan stanley': 'morganstanley.com',
  'de shaw': 'deshaw.com',
  'd.e. shaw': 'deshaw.com',
  'american express': 'americanexpress.com',
  amex: 'americanexpress.com',
  ey: 'ey.com',
  'ernst & young': 'ey.com',
  pwc: 'pwc.com',
  kpmg: 'kpmg.com',
  ibm: 'ibm.com',
  ltimindtree: 'ltimindtree.com',
  'tech mahindra': 'techmahindra.com',
  nxtwave: 'ccbp.in',
  atlan: 'atlan.com',
  agoda: 'agoda.com',
  nasdaq: 'nasdaq.com',
  virtusa: 'virtusa.com',
  synchrony: 'synchrony.com',
  walmart: 'walmart.com',
  flipkart: 'flipkart.com',
  amazon: 'amazon.com',
  google: 'google.com',
  microsoft: 'microsoft.com',
  meta: 'meta.com',
  apple: 'apple.com',
  netflix: 'netflix.com',
  nvidia: 'nvidia.com',
  adobe: 'adobe.com',
  oracle: 'oracle.com',
  salesforce: 'salesforce.com',
  atlassian: 'atlassian.com',
  swiggy: 'swiggy.com',
  zomato: 'zomato.com',
  razorpay: 'razorpay.com',
  phonepe: 'phonepe.com',
  paytm: 'paytm.com',
  meesho: 'meesho.com',
  uber: 'uber.com',
  paypal: 'paypal.com',
  intuit: 'intuit.com',
  cisco: 'cisco.com',
  qualcomm: 'qualcomm.com',
  samsung: 'samsung.com',
  intel: 'intel.com',
  deloitte: 'deloitte.com',
  accenture: 'accenture.com',
  cognizant: 'cognizant.com',
  infosys: 'infosys.com',
  wipro: 'wipro.com',
  capgemini: 'capgemini.com'
};

const THIRD_PARTY_ATS_REGEX =
  /(myworkdayjobs\.com|greenhouse\.io|lever\.co|ashbyhq\.com|icims\.com|smartrecruiters\.com|workable\.com|bamboohr\.com|taleo\.net|successfactors\.com|zohorecruit\.|keka\.com|darwinbox\.|rippling\.com|jobvite\.com|eightfold\.ai|oraclecloud\.com|recruitee\.com|breezy\.hr|applytojob\.com|naukri\.com|linkedin\.com|indeed\.com|unstop\.com|internshala\.com|wellfound\.com|instahyre\.com|hirist\.|superset\.|forms\.gle|docs\.google\.com|typeform\.com|airtable\.com|bit\.ly|tinyurl\.com|linktr\.ee)/i;

const buildFaviconUrl = (domain) =>
  `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;

const normalizeLogoInput = (rawLogo, company, applyLink) => {
  const trimmed = String(rawLogo || '').trim();
  if (trimmed) {
    if (/^(https?:\/\/|\/)/i.test(trimmed)) return trimmed;
    const bareDomain = trimmed.replace(/^www\./i, '').split('/')[0].trim();
    if (bareDomain.includes('.')) return buildFaviconUrl(bareDomain);
  }
  return resolveAutoFavicon(company, applyLink);
};

const resolveAutoFavicon = (company = '', applyLink = '') => {
  const normCompany = String(company || '').trim().toLowerCase().replace(/\s+/g, ' ');

  if (normCompany && KNOWN_COMPANY_DOMAINS[normCompany]) {
    return buildFaviconUrl(KNOWN_COMPANY_DOMAINS[normCompany]);
  }

  if (applyLink) {
    try {
      const host = new URL(applyLink).hostname.toLowerCase();
      if (host && !THIRD_PARTY_ATS_REGEX.test(host)) {
        const cleanedHost = host.replace(
          /^(www|careers|career|jobs|job|apply|talent|recruiting|hire|hiring|work|join|india|in|us|global)\./i,
          ''
        );
        if (cleanedHost.includes('.')) {
          return buildFaviconUrl(cleanedHost);
        }
      }
    } catch {
      // Ignore malformed URL and fall back to company name
    }
  }

  const slug = normCompany.replace(/[^a-z0-9]/g, '');
  return slug ? buildFaviconUrl(`${slug}.com`) : '';
};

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

// GET all jobs (returns direct favicon CDN URL when available; zero base64 payload)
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

// GET company logo image (serves legacy base64 uploads or redirects to auto-favicon)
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
      const autoFavicon = resolveAutoFavicon(job.company, job.applyLink);
      return autoFavicon ? res.redirect(302, autoFavicon) : res.status(404).end();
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

// Track apply button clicks & increment persistent daily clicks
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

// Create new job (auto-favicon by default; zero image upload needed)
router.post('/', checkAdmin, handleImageUpload, async (req, res) => {
  try {
    let companyImage = '';
    let logoUrl = '';

    if (req.file) {
      companyImage = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    } else {
      logoUrl = normalizeLogoInput(req.body.logoUrl, req.body.company, req.body.applyLink);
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

    res.status(201).json({
      ...jobObj,
      companyImage: jobObj.logoUrl || `/api/jobs/${jobObj._id}/image`
    });
  } catch (err) {
    console.error('POST /api/jobs error:', err);
    res.status(500).json({ message: err.message || 'Failed to publish job' });
  }
});

// Update existing job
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
    } else if (req.body.logoUrl && String(req.body.logoUrl).trim()) {
      updates.logoUrl = normalizeLogoInput(req.body.logoUrl, req.body.company, req.body.applyLink);
      updates.companyImage = '';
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

    res.json({
      ...updated,
      companyImage: updated.logoUrl || `/api/jobs/${updated._id}/image`
    });
  } catch (err) {
    console.error('PUT /api/jobs/:id error:', err);
    res.status(500).json({ message: err.message || 'Failed to update job' });
  }
});

// Delete job (DailyStat counters remain untouched)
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
