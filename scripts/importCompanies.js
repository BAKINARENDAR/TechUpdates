require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const PrepItem = require('../models/PrepItem');
const { resolveCompanyFavicon } = require('../utils/companyLogo');

// --- CONFIG (Adjust anytime) ---
const MIN_QUESTIONS = 15;             // Skip companies with too few questions (avoids thin SEO pages)
const MAX_QUESTIONS_PER_SHEET = 150;  // Keep top N most-frequent questions per company
const MAX_COMPANIES = 80;             // Import top N companies by question count (set 0 for all)

const PRIORITY_COMPANIES = [
  'google', 'amazon', 'microsoft', 'meta', 'apple', 'netflix', 'nvidia',
  'flipkart', 'walmart', 'uber', 'adobe', 'oracle', 'atlassian', 'salesforce',
  'goldman-sachs', 'jpmorgan', 'jp-morgan', 'bank-of-america', 'morgan-stanley',
  'de-shaw', 'juspay', 'swiggy', 'zomato', 'razorpay', 'phonepe', 'paytm',
  'meesho', 'cred', 'groww', 'zoho', 'cisco', 'qualcomm', 'intel', 'samsung',
  'intuit', 'paypal', 'servicenow', 'sap', 'vmware', 'ibm', 'accenture',
  'deloitte', 'tcs', 'infosys', 'wipro', 'cognizant', 'capgemini', 'barclays',
  'deutsche-bank', 'american-express', 'bny-mellon', 'blackrock', 'stripe',
  'airbnb', 'linkedin', 'bloomberg', 'bytedance', 'databricks', 'snowflake',
  'tiktok', 'doordash', 'snap', 'spotify', 'arcesium', 'media-net', 'browserstack',
  'agoda', 'booking-com', 'expedia', 'visa', 'mastercard', 'citadel', 'sprinklr',
  'rubrik', 'cohesity', 'confluent', 'cloudera', 'amd', 'texas-instruments'
];

const BRAND_CASING = {
  tcs: 'TCS', ibm: 'IBM', sap: 'SAP', amd: 'AMD', ey: 'EY', pwc: 'PwC',
  kpmg: 'KPMG', hcl: 'HCL', adp: 'ADP', att: 'AT&T', bcg: 'BCG', bp: 'BP',
  cred: 'CRED', 'de shaw': 'DE Shaw', 'd e shaw': 'DE Shaw',
  'jp morgan': 'JP Morgan', 'jpmorgan': 'JPMorgan', 'bny mellon': 'BNY Mellon',
  'bnp paribas': 'BNP Paribas', 'cme group': 'CME Group', 'ltimindtree': 'LTIMindtree',
  'servicenow': 'ServiceNow', 'phonepe': 'PhonePe', 'bookingcom': 'Booking.com',
  'booking com': 'Booking.com', 'linkedin': 'LinkedIn', 'paypal': 'PayPal',
  'doordash': 'DoorDash', 'browserstack': 'BrowserStack', 'bytedance': 'ByteDance',
  'tiktok': 'TikTok', 'openai': 'OpenAI', 'vmware': 'VMware', 'nvidia': 'NVIDIA'
};

const toSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

const formatCompanyName = (rawName) => {
  const cleaned = String(rawName || '')
    .replace(/\.csv$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const lower = cleaned.toLowerCase();
  if (BRAND_CASING[lower]) return BRAND_CASING[lower];

  return cleaned
    .split(' ')
    .map((word) => {
      const wLower = word.toLowerCase();
      if (['of', 'and', 'the'].includes(wLower)) return wLower;
      if (BRAND_CASING[wLower]) return BRAND_CASING[wLower];
      if (word === word.toUpperCase() && word.length <= 4) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
};

// RFC-4180 CSV line parser (handles quoted commas like "Array, Hash Table, DP")
const parseCsvLine = (line) => {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
};

const normalizeDifficulty = (val) => {
  const d = String(val || '').trim().toLowerCase();
  if (d === 'easy') return 'Easy';
  if (d === 'hard') return 'Hard';
  return 'Medium';
};

const parseCompanyCsv = (filePath, sheetSlug) => {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());

  const findCol = (...names) =>
    headers.findIndex((h) => names.some((n) => h === n || h.includes(n)));

  const titleIdx = findCol('title', 'problem', 'name');
  const diffIdx = findCol('difficulty', 'level');
  const linkIdx = findCol('link', 'url', 'leetcode');
  const topicIdx = findCol('topics', 'topic', 'tags');
  const freqIdx = findCol('frequency', 'freq');

  if (titleIdx === -1) return [];

  const parsed = [];
  const seenTitles = new Set();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const title = (cols[titleIdx] || '').trim();
    if (!title) continue;

    const dedupeKey = title.toLowerCase();
    if (seenTitles.has(dedupeKey)) continue;
    seenTitles.add(dedupeKey);

    let link = linkIdx !== -1 ? (cols[linkIdx] || '').trim() : '';
    if (link && !/^https?:\/\//i.test(link)) {
      link = `https://leetcode.com/problems/${toSlug(title)}/`;
    } else if (!link) {
      link = `https://leetcode.com/problems/${toSlug(title)}/`;
    }

    const rawTopics = topicIdx !== -1 ? (cols[topicIdx] || '') : '';
    const topics = rawTopics
      .split(/[,;|/]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const finalTopics = topics.length ? topics : ['General'];

    const freqRaw = freqIdx !== -1 ? String(cols[freqIdx] || '').replace(/[^0-9.]/g, '') : '0';
    const frequency = parseFloat(freqRaw) || 0;

    parsed.push({
      pid: `${sheetSlug}-${toSlug(title) || i}`,
      title,
      difficulty: diffIdx !== -1 ? normalizeDifficulty(cols[diffIdx]) : 'Medium',
      topic: finalTopics[0],
      topics: finalTopics,
      link,
      note: '',
      _freq: frequency
    });
  }

  // Sort most-frequently asked questions first
  parsed.sort((a, b) => b._freq - a._freq);

  const limited = MAX_QUESTIONS_PER_SHEET > 0 ? parsed.slice(0, MAX_QUESTIONS_PER_SHEET) : parsed;
  return limited.map(({ _freq, ...prob }) => prob);
};

const pickBestCsvInDir = (dirPath) => {
  const files = fs
    .readdirSync(dirPath)
    .filter((f) => f.toLowerCase().endsWith('.csv'));
  if (!files.length) return null;

  // Prefer "5. All.csv" or "all.csv", otherwise largest CSV file
  const exactAll = files.find((f) => /^(?:5\.\s*)?all\.csv$/i.test(f));
  if (exactAll) return path.join(dirPath, exactAll);

  const anyAll = files.find((f) => f.toLowerCase().includes('all'));
  if (anyAll) return path.join(dirPath, anyAll);

  files.sort((a, b) => {
    const sa = fs.statSync(path.join(dirPath, a)).size;
    const sb = fs.statSync(path.join(dirPath, b)).size;
    return sb - sa;
  });
  return path.join(dirPath, files[0]);
};

const discoverCompanyCsvs = (rootDir) => {
  const results = [];
  const entries = fs.readdirSync(rootDir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const fullPath = path.join(rootDir, entry.name);

    if (entry.isDirectory()) {
      const csvFile = pickBestCsvInDir(fullPath);
      if (csvFile) {
        results.push({ companyName: formatCompanyName(entry.name), csvFile });
      }
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.csv')) {
      results.push({ companyName: formatCompanyName(entry.name), csvFile: fullPath });
    }
  }

  return results;
};

async function run() {
  const sourceDir = process.argv[2];
  if (!sourceDir || !fs.existsSync(sourceDir)) {
    console.error('Usage: node scripts/importCompanies.js <path-to-csv-folder>');
    process.exit(1);
  }

  const discovered = discoverCompanyCsvs(path.resolve(sourceDir));
  if (!discovered.length) {
    console.error('No company CSV files found in:', sourceDir);
    process.exit(1);
  }

  console.log(`Found ${discovered.length} company folders/files. Parsing CSVs...`);

  const candidates = [];
  for (const entry of discovered) {
    const compSlug = toSlug(entry.companyName);
    const sheetSlug = `${compSlug}-dsa-interview-questions`;
    const problems = parseCompanyCsv(entry.csvFile, sheetSlug);
    if (problems.length < MIN_QUESTIONS) continue;

    const priorityIndex = PRIORITY_COMPANIES.indexOf(compSlug);
    candidates.push({
      companyName: entry.companyName,
      sheetSlug,
      problems,
      priorityRank: priorityIndex !== -1 ? priorityIndex : 9999
    });
  }

  // Sort priority hiring companies first, then by question count
  candidates.sort((a, b) => {
    if (a.priorityRank !== b.priorityRank) return a.priorityRank - b.priorityRank;
    return b.problems.length - a.problems.length;
  });

  const selected = MAX_COMPANIES > 0 ? candidates.slice(0, MAX_COMPANIES) : candidates;
  console.log(`Importing ${selected.length} companies (min ${MIN_QUESTIONS} questions each)...`);

  await connectDB();

  let count = 0;
  for (let i = 0; i < selected.length; i++) {
    const item = selected[i];
  const resolvedLogo = await resolveCompanyFavicon(item.companyName);

    const title = `${item.companyName} DSA Interview Questions (2026-27)`;
    const summary = `Practice ${item.problems.length} most asked ${item.companyName} coding interview questions sorted by frequency, topic, and difficulty.`;

    await PrepItem.findOneAndUpdate(
      { slug: item.sheetSlug },
      {
        $set: {
          title,
          slug: item.sheetSlug,
          category: 'company-dsa',
          itemType: 'sheet',
          companyName: item.companyName,
          logoUrl: resolvedLogo.logoUrl || '',
          summary,
          problems: item.problems,
          order: i + 1
        }
      },
      { upsert: true, returnDocument: 'after' }
    );

    count += 1;
    console.log(`[${count}/${selected.length}] Saved ${item.companyName} (${item.problems.length} questions)`);
  }

  console.log(`\nDone! Imported ${count} company-wise DSA sheets into MongoDB.`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
