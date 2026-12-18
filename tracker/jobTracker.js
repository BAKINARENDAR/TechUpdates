const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const mongoose = require('mongoose');
const Job = require('../models/Job');
const {
  fetchPortalJobs,
  fetchJobDescription,
  cleanLocation,
  sleep
} = require('./atsAdapters');
const { matchesJobFilter } = require('./filters');
const { publishJobToTelegram } = require('./telegramHelper');

const PORTALS_FILE = path.join(__dirname, '..', 'data', 'final_portals.json');

const args = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const RUN_ALL_SLOW = args.includes('--all') || process.env.RUN_ALL_SLOW === '1';

const parsePositiveInt = (val, fallback) => {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

const MAX_POSTS_PER_RUN = parsePositiveInt(process.env.MAX_POSTS_PER_RUN, 10);
const WORKDAY_BATCH = parsePositiveInt(process.env.WORKDAY_BATCH_SIZE, 18);
const EIGHTFOLD_BATCH = parsePositiveInt(process.env.EIGHTFOLD_BATCH_SIZE, 2);

const FAST_ATS = new Set([
  'greenhouse',
  'lever',
  'ashby',
  'smartrecruiters',
  'oracle',
  'gem',
  'recruiterbox'
]);

const normalizeUrl = (raw) => {
  try {
    const u = new URL(String(raw || '').trim());
    u.hash = '';
    for (const k of [...u.searchParams.keys()]) {
      if (
        /^(utm_|ref$|src$|source$|gh_src$|lever-source$|fbclid$|gclid$)/i.test(k)
      ) {
        u.searchParams.delete(k);
      }
    }
    return `${u.origin.toLowerCase()}${u.pathname.replace(/\/+$/, '')}${u.search}`;
  } catch {
    return String(raw || '').trim().toLowerCase();
  }
};

const dedupeKey = (company, title) =>
  `${String(company || '').toLowerCase().replace(/[^a-z0-9]/g, '')}::${String(title || '').toLowerCase().replace(/[^a-z0-9]/g, '')}`;

const parsePostedTime = (raw) => {
  if (!raw) return 0;
  const s = String(raw).trim();
  const parsed = Date.parse(s);
  if (Number.isFinite(parsed)) return parsed;
  if (/\b(today|just posted)\b/i.test(s)) return Date.now();
  if (/\byesterday\b/i.test(s)) return Date.now() - 86400000;
  const daysMatch = s.match(/(\d+)\s*\+?\s*days?\s+ago/i);
  if (daysMatch) return Date.now() - Number(daysMatch[1]) * 86400000;
  return 0;
};

const formatPostedDate = (raw) => {
  if (!raw) return '';
  const s = String(raw).trim();
  const parsed = Date.parse(s);
  if (Number.isFinite(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  return s;
};

// Rotates through slow portals every 90-min slot so all get scanned gently over time
const pickBatch = (list, batchSize) => {
  if (RUN_ALL_SLOW || list.length <= batchSize) return list;
  const slot = Math.floor(Date.now() / (90 * 60 * 1000));
  const start = (slot * batchSize) % list.length;
  const picked = [];
  for (let i = 0; i < batchSize; i++) {
    picked.push(list[(start + i) % list.length]);
  }
  return picked;
};

const buildContent = (j) => {
  const desc = String(j.description || '').trim();
  const posted = formatPostedDate(j.postedAt);

  if (desc.length >= 80) {
    const blocks = [desc];
    if (posted) blocks.push(`Posted: ${posted}`);
    return blocks.join('\n\n');
  }

  const lines = [
    `${j.company} has an open ${j.title} internship opportunity.`,
    `Location: ${cleanLocation(j.location) || 'India / Remote'}`,
    `Category: Engineering & Tech Internship`
  ];
  if (posted) lines.push(`Posted: ${posted}`);
  lines.push(`Apply directly via the official career portal link.`);
  return lines.join('\n');
};

const run = async () => {
  if (!fs.existsSync(PORTALS_FILE)) {
    throw new Error(`Missing portal list: ${PORTALS_FILE}`);
  }

  const allPortals = JSON.parse(fs.readFileSync(PORTALS_FILE, 'utf8'));
  const verified = allPortals.filter((p) => p && p.verified === true);

  const fastPortals = verified.filter((p) => {
    const ats = String(p.ats || '').toLowerCase();
    return (
      FAST_ATS.has(ats) ||
      (ats === 'custom' && String(p.slug || '').toLowerCase() === 'amazon')
    );
  });

  const workdayPortals = pickBatch(
    verified.filter(
      (p) =>
        String(p.ats || '').toLowerCase() === 'workday' &&
        p.tenant &&
        p.wd &&
        p.site
    ),
    WORKDAY_BATCH
  );

  const eightfoldPortals = pickBatch(
    verified.filter(
      (p) => String(p.ats || '').toLowerCase() === 'eightfold' && p.api_url
    ),
    EIGHTFOLD_BATCH
  );

  console.log(
    `[Tracker] ${DRY_RUN ? 'DRY RUN | ' : ''}Fast: ${fastPortals.length} | Workday batch: ${workdayPortals.length} | Eightfold batch: ${eightfoldPortals.length}`
  );

  const matched = [];
  const seenInRun = new Set();
  const stats = { fetchedPortals: 0, failedPortals: 0, rawJobs: 0, rateLimited: 0 };

  const collect = (jobs) => {
    const safeJobs = Array.isArray(jobs) ? jobs : [];
    stats.fetchedPortals++;
    stats.rawJobs += safeJobs.length;
    for (const j of safeJobs) {
      if (!j || !j.applyLink || !matchesJobFilter(j)) continue;
      const urlKey = normalizeUrl(j.applyLink);
      const key = dedupeKey(j.company, j.title);
      if (seenInRun.has(urlKey) || seenInRun.has(key)) continue;
      seenInRun.add(urlKey);
      seenInRun.add(key);
      matched.push({
        ...j,
        location: cleanLocation(j.location),
        urlKey,
        key
      });
    }
  };

  // 1. Fast APIs (concurrency = 6)
  let idx = 0;
  const worker = async () => {
    while (idx < fastPortals.length) {
      const p = fastPortals[idx++];
      try {
        collect(await fetchPortalJobs(p));
      } catch (err) {
        stats.failedPortals++;
        console.warn(`[Fast Fail] ${p.name} (${p.ats}): ${err.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));

  // 2. Slow queue: Workday (sequential, 4.5s gap, abort after 3 consecutive 429s)
  let wd429 = 0;
  for (const p of workdayPortals) {
    await sleep(4500);
    try {
      collect(await fetchPortalJobs(p));
      wd429 = 0;
    } catch (err) {
      if (err.status === 429) {
        stats.rateLimited++;
        wd429++;
        console.warn(`[Workday 429] ${p.name}`);
        if (wd429 >= 3) {
          console.warn('[Workday] Stopping Workday batch early (3 consecutive 429s).');
          break;
        }
      } else {
        stats.failedPortals++;
        wd429 = 0;
        console.warn(`[Workday Fail] ${p.name}: ${err.message}`);
      }
    }
  }

  // 3. Slow queue: Eightfold (sequential, 5.5s gap)
  for (const p of eightfoldPortals) {
    await sleep(5500);
    try {
      collect(await fetchPortalJobs(p));
    } catch (err) {
      if (err.status === 429) stats.rateLimited++;
      else stats.failedPortals++;
      console.warn(`[Eightfold Fail] ${p.name}: ${err.message}`);
    }
  }

  matched.sort((a, b) => parsePostedTime(b.postedAt) - parsePostedTime(a.postedAt));

  console.log(
    `[Tracker] Scanned ${stats.fetchedPortals} OK (${stats.failedPortals} failed, ${stats.rateLimited} rate-limited) | Raw: ${stats.rawJobs} | Matched India Tech Interns: ${matched.length}`
  );

  if (DRY_RUN) {
    for (let i = 0; i < matched.length; i++) {
      const j = matched[i];
      if (!j.description || j.description.length < 80) {
        j.description = await fetchJobDescription(j);
        await sleep(300);
      }
      console.log(
        `${String(i + 1).padStart(2, ' ')}. [${j.company}] ${j.title} — ${j.location} (Desc: ${(j.description || '').length} chars)\n    ${j.applyLink}`
      );
    }
    return;
  }

  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is not set.');
  }

  await mongoose.connect(process.env.MONGO_URI);
  let posted = 0;

  try {
    const existing = await Job.find({}, { applyLink: 1, company: 1, title: 1 }).lean();
    const existingUrls = new Set(existing.map((x) => normalizeUrl(x.applyLink)));
    const existingKeys = new Set(existing.map((x) => dedupeKey(x.company, x.title)));

    const fresh = matched.filter(
      (j) => !existingUrls.has(j.urlKey) && !existingKeys.has(j.key)
    );
    console.log(
      `[Tracker] New unseen jobs: ${fresh.length} (posting up to ${MAX_POSTS_PER_RUN})`
    );

    for (const j of fresh.slice(0, MAX_POSTS_PER_RUN)) {
      try {
        if (!j.description || j.description.length < 80) {
          const fetchedDesc = await fetchJobDescription(j);
          if (fetchedDesc) j.description = fetchedDesc;
          await sleep(400);
        }

        const doc = await Job.create({
          title: j.title.trim(),
          company: j.company.trim(),
          location: (cleanLocation(j.location) || 'India / Remote').trim(),
          content: buildContent(j),
          applyLink: j.applyLink.trim(),
          logoUrl: '',
          companyImage: '',
          source: 'tracker',
          telegramMessageId: null
        });

        const msgId = await publishJobToTelegram(
          doc.toObject(),
          process.env.TELEGRAM_CHANNEL_ID
        );
        const numericMsgId =
          msgId != null && Number.isFinite(Number(msgId)) ? Number(msgId) : null;

        if (numericMsgId) {
          doc.telegramMessageId = numericMsgId;
          await doc.save();
        }

        posted++;
        console.log(
          `[Posted ${posted}] ${j.company} — ${j.title} (Desc: ${(j.description || '').length} chars)${numericMsgId ? ` (TG #${numericMsgId})` : ''}`
        );
        await sleep(1200);
      } catch (err) {
        console.error(`[Post Fail] ${j.company} — ${j.title}: ${err.message}`);
      }
    }
  } finally {
    await mongoose.disconnect();
  }

  console.log(`[Tracker] Done. Saved & posted: ${posted}`);
};

run().catch((err) => {
  console.error('[Tracker] Fatal:', err);
  process.exit(1);
});
