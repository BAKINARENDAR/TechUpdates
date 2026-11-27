const express = require('express');
const router = express.Router();
const multer = require('multer');
const Job = require('../models/Job');

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }
});

const verifyAdmin = (req, res, next) => {
  const password = req.headers['x-admin-password'];
  if (!password || password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ message: 'Unauthorized: Invalid admin password' });
  }
  next();
};

const parseJobMatter = (rawText) => {
  const lines = rawText.split(/\r?\n/);
  const urlRegex = /(https?:\/\/[^\s]+)/gi;
  let extractedLink = '';
  const cleanedLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (/^follow\s+techupdates/i.test(trimmed)) {
      if (lines[i + 1] && /whatsapp\.com/i.test(lines[i + 1])) {
        i++;
      }
      continue;
    }

    if (/whatsapp\.com\/channel/i.test(trimmed)) {
      continue;
    }

    const matches = line.match(urlRegex);
    if (matches) {
      const nonWhatsappUrl = matches.find((u) => !/whatsapp\.com/i.test(u));
      if (nonWhatsappUrl && !extractedLink) {
        extractedLink = nonWhatsappUrl;
        const withoutUrl = line
          .replace(nonWhatsappUrl, '')
          .replace(/apply\s*here\s*:?/i, '')
          .replace(/apply\s*link\s*:?/i, '')
          .trim();
        if (withoutUrl) {
          cleanedLines.push(withoutUrl);
        }
        continue;
      }
    }

    if (/^apply\s*(here|link|now)?\s*:?$/i.test(trimmed)) {
      continue;
    }

    cleanedLines.push(line);
  }

  const cleanedContent = cleanedLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { cleanedContent, extractedLink };
};

router.post('/verify-admin', verifyAdmin, (req, res) => {
  res.json({ success: true, message: 'Admin authenticated' });
});

router.get('/', async (req, res) => {
  try {
    const search = req.query.search ? req.query.search.trim() : '';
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

    const jobs = await Job.find(filter).sort({ createdAt: -1 });
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch jobs' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const job = await Job.findByIdAndUpdate(
      req.params.id,
      { $inc: { views: 1 } },
      { new: true }
    );
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }
    res.json(job);
  } catch (error) {
    res.status(404).json({ message: 'Invalid job ID' });
  }
});

router.post('/:id/click', async (req, res) => {
  try {
    await Job.findByIdAndUpdate(req.params.id, { $inc: { applyClicks: 1 } });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: 'Failed to record click' });
  }
});

router.post('/', verifyAdmin, upload.single('image'), async (req, res) => {
  try {
    const { title, company, location, content, applyLink } = req.body;

    if (!content) {
      return res.status(400).json({ message: 'Job content is required' });
    }

    const { cleanedContent, extractedLink } = parseJobMatter(content);
    const finalLink = (applyLink && applyLink.trim()) || extractedLink;

    if (!finalLink) {
      return res.status(400).json({
        message: 'No Apply Link found. Include a link in the content or enter it manually.'
      });
    }

    let companyImage = '';
    if (req.file) {
      const base64 = req.file.buffer.toString('base64');
      companyImage = `data:${req.file.mimetype};base64,${base64}`;
    }

    const job = await Job.create({
      title: title && title.trim() ? title.trim() : 'Tech Opening',
      company: company && company.trim() ? company.trim() : 'Hiring Company',
      location: location && location.trim() ? location.trim() : 'India / Remote',
      content: cleanedContent,
      applyLink: finalLink,
      companyImage
    });

    res.status(201).json(job);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to create job' });
  }
});

router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const deleted = await Job.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Job not found' });
    }
    res.json({ message: 'Job deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete job' });
  }
});

module.exports = router;