require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const compression = require('compression');
const connectDB = require('./config/db');
const jobRoutes = require('./routes/jobRoutes');

const app = express();

connectDB();

app.use(compression());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Lightweight health route for uptime monitors (zero DB queries)
app.get('/health', (req, res) => {
  res.status(200).send('ok');
});

app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '1d',
  etag: true
}));

app.use('/api/jobs', jobRoutes);

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/job', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'job.html'));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`TechUpdates Job Portal running on http://localhost:${PORT}`);
});