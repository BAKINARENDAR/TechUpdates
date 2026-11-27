require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');
const jobRoutes = require('./routes/jobRoutes');

const app = express();

connectDB();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use(express.static(path.join(__dirname, 'public')));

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