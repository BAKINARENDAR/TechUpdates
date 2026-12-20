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
const { publishJobToTelegram, deleteTelegramMessage } = require('./telegramHelper');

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
const EXPIRE_AFTER_DAYS = parsePositiveInt(process.env.JOB_EXPIRE_DAYS, 45);
const MISSED_SCANS_TO_DELETE = parsePositiveInt(process.env.MISSED_SCANS_TO_DELETE, 2);

const FAST_ATS = new Set([
  'greenhouse',
  'lever',
  'ashby',
  'smartrecruiters',
  'oracle',
  'gem',
  'recruiterbox'
]);

// Third value uses canonical wording that also matches SKILL_MATCHERS in routes/jobRoutes.js
const SKILL_EXTRACTORS = [
  ['Python', /\bpython\b/i, 'Python'],
  ['Java', /\bjava\b(?!script)/i, 'Java'],
  ['C++', /(?:^|[\s,/(])c\+\+(?:$|[\s,/.)])/i, 'C++'],
  ['JavaScript', /\b(?:javascript|js)\b/i, 'JavaScript'],
  ['TypeScript', /\b(?:typescript|ts)\b/i, 'TypeScript'],
  ['React', /\breact(?:\.?js)?\b/i, 'React'],
  ['Node.js', /\bnode(?:\.?js)?\b/i, 'Node.js'],
  ['Next.js', /\bnext(?:\.?js)?\b/i, 'Next.js'],
  ['SQL', /\b(?:sql|mysql|postgresql|postgres)\b/i, 'SQL'],
  ['MongoDB', /\bmongodb\b/i, 'MongoDB'],
  ['AWS', /\baws\b/i, 'AWS'],
  ['Docker', /\bdocker\b/i, 'Docker'],
  ['Kubernetes', /\b(?:kubernetes|k8s)\b/i, 'Kubernetes'],
  ['Git', /\bgit\b/i, 'Git'],
  ['Go', /\bgolang\b/i, 'Golang'],
  ['Spring Boot', /\bspring\s*boot\b/i, 'Spring Boot'],
  ['GenAI / ML', /\b(?:genai|llm|machine learning|deep learning|pytorch|tensorflow|nlp)\b/i, 'Machine Learning / GenAI'],
  ['APIs', /\b(?:rest\s*api|graphql|apis?)\b/i, 'REST APIs'],
  ['DSA', /\b(?:dsa|data structures|algorithms)\b/i, 'Data Structures & Algorithms'],
  ['Cloud', /\b(?:gcp|azure|cloud)\b/i, 'Cloud'],
  ['Testing', /\b(?:selenium|qa|automation testing|manual testing)\b/i, 'QA / Automation Testing']
];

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

const normalizeCompany = (name) =>
  String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const dedupeKey = (company, title) =>
  `${normalizeCompany(company)}::${String(title || '').toLowerCase().replace(/[^a-z0-9]/g, '')}`;

const isPortalTruncated = (portal, rawCount) => {
  const ats = String(portal.ats || '').toLowerCase();
  if (ats === 'workday' && rawCount >= 20) return true;
  if (ats === 'eightfold' && rawCount >= 20) return true;
  if (ats === 'custom' && String(portal.slug || '').toLowerCase() === 'amazon' && rawCount >= 50) return true;
  if (ats === 'oracle' && rawCount >= 95) return true;
  if (ats === 'smartrecruiters' && rawCount >= 190) return true;
  return false;
};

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

const extractWorkMode = (text) => {
  const s = String(text || '');
  if (/\bhybrid\b/i.test(s)) return 'Hybrid';
  if (/\b(?:fully\s+remote|remote\s+(?:role|internship|position|work|option)|work\s+from\s+home|wfh)\b/i.test(s)) {
    return 'Remote';
  }
  if (/\b(?:on[\s-]?site|in[\s-]?office|work\s+from\s+office)\b/i.test(s)) return 'On-site';
  if (/\bremote\b/i.test(s) && !/\b(?:not|no|non)[\s-]+remote\b/i.test(s)) return 'Remote';
  return '';
};

const extractDuration = (text) => {
  const s = String(text || '');
  const m =
    s.match(/\b(?:duration|length|period|tenure)\s*[:\-–]?\s*(\d{1,2}(?:\s*(?:-|–|to)\s*\d{1,2})?\s*(?:months?|weeks?))\b/i) ||
    s.match(/\b(\d{1,2}(?:\s*(?:-|–|to)\s*\d{1,2})?\s*(?:months?|weeks?))\s+(?:paid\s+)?(?:intern(?:ship)?|co-?op|program|stint)\b/i);
  return m ? m[1].replace(/\s+/g, ' ').trim() : '';
};

const extractBatches = (text) => {
  const s = String(text || '');
  const chunks =
    s.match(/(?:graduat\w*|class\s+of|batch(?:es)?|pass(?:ing)?\s+out|cohort)[^.\n]{0,45}/gi) || [];
  const years = new Set();
  for (const chunk of chunks) {
    const found = chunk.match(/\b202[5-9]\b|\b2030\b/g) || [];
    for (const y of found) years.add(y);
  }
  return [...years].sort();
};

const extractDegreeHint = (text) => {
  const s = String(text || '');
  const degrees = [];
  if (/\b(?:b\.?\s?tech|b\.?\s?e\.?|b\.?\s?sc\.?|b\.?\s?s\.?\s+(?:in|degree)|bachelor(?:'s)?|undergraduate)\b/i.test(s)) {
    degrees.push("Bachelor's (B.Tech/B.E.)");
  }
  if (/\b(?:m\.?\s?tech|m\.?\s?e\.?|m\.?\s?sc\.?|m\.?\s?s\.?\s+(?:in|degree)|master(?:'s)?|postgraduate|mca)\b/i.test(s)) {
    degrees.push("Master's (M.Tech/MS/MCA)");
  }
  if (/\bph\.?\s?d\b/i.test(s)) {
    degrees.push('PhD');
  }

  const branches = [];
  if (/\b(?:computer science|cse\b|cs\s*[/,&]|[/,&]\s*cs\b)\b/i.test(s)) {
    branches.push('Computer Science');
  }
  if (/\binformation technology\b/i.test(s)) {
    branches.push('Information Technology');
  }
  if (/\b(?:data science|artificial intelligence|machine learning)\b/i.test(s)) {
    branches.push('Data Science / AI');
  }
  if (/\b(?:electronics|ece\b|electrical|eee\b|circuital)\b/i.test(s)) {
    branches.push('Electronics / Electrical');
  }

  return { degrees, branches };
};

const extractSkills = (text, maxCount = 6) => {
  const s = String(text || '');
  const found = [];
  for (const [, regex, storedText] of SKILL_EXTRACTORS) {
    if (regex.test(s)) {
      found.push(storedText);
      if (found.length >= maxCount) break;
    }
  }
  return found;
};

const detectCategoryLabel = (title) => {
  if (/\b(ai|ml|machine learning|data\s*(?:science|scientist|analyst|engineer)|genai|llm|deep learning|nlp|computer vision)\b/i.test(title)) {
    return 'AI & Data Internship';
  }
  return 'Software & Engineering Internship';
};

// Saves a short structured summary instead of storing verbatim portal descriptions
const buildContent = (j) => {
  const title = String(j.title || '').trim();
  const company = String(j.company || '').trim();
  const locLabel = cleanLocation(j.location) || 'India';
  const desc = String(j.description || '');
  const combined = `${title} ${locLabel} ${desc}`;

  const categoryLabel = detectCategoryLabel(title);
  const workMode = extractWorkMode(combined);
  const duration = extractDuration(combined);
  const batches = extractBatches(combined);
  const { degrees, branches } = extractDegreeHint(desc);
  const skills = extractSkills(combined, 6);
  const posted = formatPostedDate(j.postedAt);

  const overviewLines = [
    `${company} has an open ${title} position based in ${locLabel}${workMode ? ` (${workMode})` : ''}.`,
    `- Category: ${categoryLabel}`
  ];
  if (duration) overviewLines.push(`- Duration mentioned: ${duration}`);
  if (posted) overviewLines.push(`- Posted on portal: ${posted}`);
  overviewLines.push('Full role description, stipend, and latest hiring status are maintained on the official employer portal.');

  const sections = [`Overview\n${overviewLines.join('\n')}`];

  if (skills.length) {
    sections.push(`Skills Required\n${skills.map((s) => `- ${s}`).join('\n')}`);
  }

  const eligBullets = [];
  if (degrees.length) {
    eligBullets.push(`- Degree track mentioned: ${degrees.join(', ')}.`);
  }
  if (branches.length) {
    eligBullets.push(`- Relevant backgrounds: ${branches.join(', ')} or equivalent.`);
  }
  if (batches.length) {
    eligBullets.push(`- Graduating batch mentioned: ${batches.join(', ')}.`);
  }
  eligBullets.push('- Verify exact eligibility, stipend, and closing status directly on the official application page.');
  sections.push(`Eligibility\n${eligBullets.join('\n')}`);

  return sections.join('\n\n');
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

  const allWorkday = verified.filter(
    (p) =>
      String(p.ats || '').toLowerCase() === 'workday' &&
      p.tenant &&
      p.wd &&
      p.site
  );

  const allEightfold = verified.filter(
    (p) => String(p.ats || '').toLowerCase() === 'eightfold' && p.api_url
  );

  const workdayPortals = pickBatch(allWorkday, WORKDAY_BATCH);
  const eightfoldPortals = pickBatch(allEightfold, EIGHTFOLD_BATCH);

  const portalCountsByCompany = new Map();
  for (const p of [...fastPortals, ...allWorkday, ...allEightfold]) {
    const k = normalizeCompany(p.name);
    if (!k) continue;
    portalCountsByCompany.set(k, (portalCountsByCompany.get(k) || 0) + 1);
  }

  console.log(
    `[Tracker] ${DRY_RUN ? 'DRY RUN | ' : ''}Fast: ${fastPortals.length} | Workday batch: ${workdayPortals.length} | Eightfold batch: ${eightfoldPortals.length}`
  );

  const matched = [];
  const seenInRun = new Set();
  const seenUrlsGlobal = new Set();
  const seenKeysGlobal = new Set();
  const companyScanSuccess = new Map();
  const stats = { fetchedPortals: 0, failedPortals: 0, rawJobs: 0, rateLimited: 0 };

  const collect = (portal, jobs) => {
    const safeJobs = Array.isArray(jobs) ? jobs : [];
    stats.fetchedPortals++;
    stats.rawJobs += safeJobs.length;

    const compKey = normalizeCompany(portal.name);
    const truncated = isPortalTruncated(portal, safeJobs.length);

    for (const j of safeJobs) {
      if (!j || !j.applyLink) continue;

      const urlKey = normalizeUrl(j.applyLink);
      const key = dedupeKey(j.company || portal.name, j.title);
      seenUrlsGlobal.add(urlKey);
      seenKeysGlobal.add(key);

      if (!matchesJobFilter(j)) continue;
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

    if (compKey && safeJobs.length > 0 && !truncated) {
      companyScanSuccess.set(compKey, (companyScanSuccess.get(compKey) || 0) + 1);
    }
  };

  // 1. Fast APIs (concurrency = 6)
  let idx = 0;
  const worker = async () => {
    while (idx < fastPortals.length) {
      const p = fastPortals[idx++];
      try {
        collect(p, await fetchPortalJobs(p));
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
      collect(p, await fetchPortalJobs(p));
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
      collect(p, await fetchPortalJobs(p));
    } catch (err) {
      if (err.status === 429) stats.rateLimited++;
      else stats.failedPortals++;
      console.warn(`[Eightfold Fail] ${p.name}: ${err.message}`);
    }
  }

  const completeCompanies = new Set();
  for (const [k, expected] of portalCountsByCompany.entries()) {
    if (expected > 0 && (companyScanSuccess.get(k) || 0) >= expected) {
      completeCompanies.add(k);
    }
  }

  matched.sort((a, b) => parsePostedTime(b.postedAt) - parsePostedTime(a.postedAt));

  console.log(
    `[Tracker] Scanned ${stats.fetchedPortals} OK (${stats.failedPortals} failed, ${stats.rateLimited} rate-limited) | Complete companies: ${completeCompanies.size} | Raw: ${stats.rawJobs} | Matched India Tech Interns: ${matched.length}`
  );

  if (DRY_RUN) {
    for (let i = 0; i < matched.length; i++) {
      const j = matched[i];
      if (!j.description || j.description.length < 80) {
        j.description = await fetchJobDescription(j);
        await sleep(300);
      }
      const summary = buildContent(j);
      console.log(
        `${String(i + 1).padStart(2, ' ')}. [${j.company}] ${j.title} — ${j.location} (Summary: ${summary.length} chars)\n    ${j.applyLink}`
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
    const existing = await Job.find(
      {},
      {
        applyLink: 1,
        company: 1,
        title: 1,
        source: 1,
        isActive: 1,
        missedScans: 1,
        lastSeenAt: 1,
        createdAt: 1,
        telegramMessageId: 1
      }
    ).lean();

    const now = new Date();
    const expireCutoffMs = EXPIRE_AFTER_DAYS * 86400000;
    const seenIds = [];
    const expireIds = [];
    let missedPending = 0;
    let deletedCount = 0;

    for (const doc of existing) {
      const urlKey = normalizeUrl(doc.applyLink);
      const jobKey = dedupeKey(doc.company, doc.title);
      const compKey = normalizeCompany(doc.company);
      const isSeen = seenUrlsGlobal.has(urlKey) || seenKeysGlobal.has(jobKey);

      if (isSeen) {
        seenIds.push(doc._id);
        continue;
      }

      if (doc.source === 'tracker' && completeCompanies.has(compKey)) {
        const nextMissed = (Number(doc.missedScans) || 0) + 1;
        if (nextMissed >= MISSED_SCANS_TO_DELETE) {
          await Job.deleteOne({ _id: doc._id });
          if (doc.telegramMessageId && process.env.TELEGRAM_CHANNEL_ID) {
            try {
              await deleteTelegramMessage(
                process.env.TELEGRAM_CHANNEL_ID,
                doc.telegramMessageId
              );
              await sleep(300);
            } catch (err) {
              console.warn(`[TG Delete Skip] ${doc.company} — ${doc.title}: ${err.message}`);
            }
          }
          deletedCount++;
          console.log(`[Deleted Closed] ${doc.company} — ${doc.title}`);
          continue;
        }
        await Job.updateOne({ _id: doc._id }, { $set: { missedScans: nextMissed } });
        missedPending++;
      }

      if (doc.isActive !== false) {
        const lastRef = new Date(doc.lastSeenAt || doc.createdAt || 0).getTime();
        if (lastRef > 0 && now.getTime() - lastRef >= expireCutoffMs) {
          expireIds.push(doc._id);
        }
      }
    }

    if (seenIds.length) {
      await Job.updateMany(
        { _id: { $in: seenIds } },
        { $set: { lastSeenAt: now, missedScans: 0 } }
      );
    }

    if (expireIds.length) {
      await Job.updateMany(
        { _id: { $in: expireIds } },
        { $set: { isActive: false, expiredAt: now } }
      );
    }

    console.log(
      `[Cleanup] Seen: ${seenIds.length} | Missed (pending): ${missedPending} | Deleted (closed): ${deletedCount} | Expired (>${EXPIRE_AFTER_DAYS}d unseen): ${expireIds.length}`
    );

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
        // Fetch portal description in memory only to extract skills/mode/eligibility metadata
        if (!j.description || j.description.length < 80) {
          const fetchedDesc = await fetchJobDescription(j);
          if (fetchedDesc) j.description = fetchedDesc;
          await sleep(400);
        }

        const summaryContent = buildContent(j);

        const doc = await Job.create({
          title: j.title.trim(),
          company: j.company.trim(),
          location: (cleanLocation(j.location) || 'India').trim(),
          content: summaryContent,
          applyLink: j.applyLink.trim(),
          logoUrl: '',
          companyImage: '',
          source: 'tracker',
          telegramMessageId: null,
          isActive: true,
          expiredAt: null,
          lastSeenAt: now,
          missedScans: 0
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
          `[Posted ${posted}] ${j.company} — ${j.title} (Summary: ${summaryContent.length} chars)${numericMsgId ? ` (TG #${numericMsgId})` : ''}`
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
