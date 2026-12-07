require('dotenv').config();
const express = require('express');
const path = require('path');
const connectDB = require('./config/db');
const jobRoutes = require('./routes/jobRoutes');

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