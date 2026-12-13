require('dotenv').config();
const express = require('express');
const path = require('path');
const connectDB = require('./config/db');
const jobRoutes = require('./routes/jobRoutes');
const Job = require('./models/Job');

const app = express();

connectDB();

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Cache static assets (images/CSS/JS) for 1 day, but always revalidate HTML files
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '1d',
  etag: true,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

// Redirect default browser favicon requests to logo2.png
app.get('/favicon.ico', (req, res) => {
  res.redirect(301, '/images/logo2.png?v=3');
});

// Dynamic XML Sitemap
app.get('/sitemap.xml', async (req, res) => {
  try {
    const baseUrl = 'https://techupdates.me';
    const staticPages = [
      '/',
      '/jobs.html',
      '/about.html',
      '/contact.html',
      '/privacy.html'
    ];

    const jobs = await Job.find({}, '_id updatedAt createdAt')
      .sort({ _id: -1 })
      .limit(49990)
      .lean();

    const escapeXml = (str) =>
      String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');

    const staticUrls = staticPages.map(
      (page) => `  <url>\n    <loc>${baseUrl}${page}</loc>\n  </url>`
    );

    const jobUrls = jobs.map((job) => {
      const loc = escapeXml(`${baseUrl}/job?id=${job._id}`);
      const rawDate =
        job.updatedAt ||
        job.createdAt ||
        (job._id && typeof job._id.getTimestamp === 'function' ? job._id.getTimestamp() : null);
      const parsedDate = rawDate ? new Date(rawDate) : null;
      const lastmod =
        parsedDate && !isNaN(parsedDate.getTime())
          ? `\n    <lastmod>${parsedDate.toISOString().split('T')[0]}</lastmod>`
          : '';
      return `  <url>\n    <loc>${loc}</loc>${lastmod}\n  </url>`;
    });

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...staticUrls, ...jobUrls].join('\n')}\n</urlset>`;

    res.set('Content-Type', 'application/xml; charset=utf-8');
    res.set('Cache-Control', 'no-cache');
    res.send(xml);
  } catch (err) {
    console.error('Sitemap generation error:', err);
    res.status(500).send('Error generating sitemap');
  }
});

// API Routes
app.use('/api/jobs', jobRoutes);

// Clean Page Routes
app.get('/admin', (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/job', (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'public', 'job.html'));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`TechUpdates Job Portal running on http://localhost:${PORT}`);
});
