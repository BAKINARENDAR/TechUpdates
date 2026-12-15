require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const REPO_DIR = path.join(__dirname, '..', 'temp-lc-repo');
const CATEGORY_SLUG = 'company-dsa';
const MIN_QUESTIONS = 5; // Set to 1 if you want even 1-question companies

const MONGO_URI =
  process.env.MONGO_URI ||
  process.env.MONGODB_URI ||
  process.env.DATABASE_URL;

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseCsvLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function parseCompanyCsv(csvPath) {
  const raw = fs.readFileSync(csvPath, 'utf8');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const diffIdx = headers.indexOf('difficulty');
  const titleIdx = headers.indexOf('title');
  const linkIdx = headers.indexOf('link');
  const topicsIdx = headers.indexOf('topics');

  const problems = [];
  const seenLinks = new Set();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const title = cols[titleIdx] || '';
    const link = (cols[linkIdx] || '').replace(/\/$/, '');
    if (!title || !link || seenLinks.has(link)) continue;
    seenLinks.add(link);

    const rawDiff = (cols[diffIdx] || 'Medium').toLowerCase();
    const difficulty =
      rawDiff === 'easy' ? 'Easy' : rawDiff === 'hard' ? 'Hard' : 'Medium';

    const topics = (cols[topicsIdx] || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const pid = link.split('/problems/')[1] || slugify(title);

    problems.push({
      pid,
      title,
      difficulty,
      link,
      topics,
      topic: topics[0] || 'General'
    });
  }

  return problems;
}

async function run() {
  if (!MONGO_URI) {
    console.error('Error: Could not find MONGO_URI or MONGODB_URI in .env');
    process.exit(1);
  }

  if (!fs.existsSync(REPO_DIR)) {
    console.error('Error: temp-lc-repo folder not found. Run git clone first.');
    process.exit(1);
  }

  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');

  // Auto-detect the existing collection holding your 80 company-dsa sheets
  const collections = await mongoose.connection.db.listCollections().toArray();
  let targetColName = 'prepsheets';
  for (const c of collections) {
    const sample = await mongoose.connection.db
      .collection(c.name)
      .findOne({ category: CATEGORY_SLUG });
    if (sample) {
      targetColName = c.name;
      break;
    }
  }
  console.log(`Using MongoDB collection: ${targetColName}`);
  const col = mongoose.connection.db.collection(targetColName);

  const existingDocs = await col
    .find({ category: CATEGORY_SLUG }, { projection: { slug: 1, companyName: 1 } })
    .toArray();

  const existingSlugs = new Set(existingDocs.map((d) => d.slug));
  const existingNames = new Set(
    existingDocs.map((d) => (d.companyName || '').toLowerCase().trim())
  );

  const entries = fs.readdirSync(REPO_DIR, { withFileTypes: true });
  let inserted = 0;
  let skipped = 0;

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;

    const companyName = entry.name.trim();
    const slug = `${slugify(companyName)}-dsa-questions`;

    if (existingSlugs.has(slug) || existingNames.has(companyName.toLowerCase())) {
      skipped++;
      continue;
    }

    const companyDir = path.join(REPO_DIR, entry.name);
    const preferred = path.join(companyDir, '5. All.csv');
    let csvFile = fs.existsSync(preferred) ? preferred : null;
    if (!csvFile) {
      const files = fs.readdirSync(companyDir).filter((f) => f.endsWith('.csv'));
      if (files.length) csvFile = path.join(companyDir, files[files.length - 1]);
    }

    if (!csvFile) continue;

    const problems = parseCompanyCsv(csvFile);
    if (problems.length < MIN_QUESTIONS) {
      skipped++;
      continue;
    }

    const domain = `${slugify(companyName)}.com`;
    const now = new Date();

    await col.insertOne({
      title: `${companyName} DSA Interview Questions`,
      slug,
      category: CATEGORY_SLUG,
      companyName,
      logoUrl: `https://www.google.com/s2/favicons?domain=${domain}&sz=128`,
      summary: `Practice ${problems.length} curated ${companyName} coding interview questions sorted by frequency and difficulty.`,
      problems,
      problemIds: problems.map((p) => p.pid),
      problemCount: problems.length,
      isHiring: false,
      createdAt: now,
      updatedAt: now
    });

    existingSlugs.add(slug);
    existingNames.add(companyName.toLowerCase());
    inserted++;
    console.log(`[+] Added ${companyName} (${problems.length} problems)`);
  }

  console.log(`\nDone! Inserted: ${inserted} new companies | Skipped existing/small: ${skipped}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
