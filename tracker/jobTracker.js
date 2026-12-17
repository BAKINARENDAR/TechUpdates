require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Job = require('../models/Job');
const { fetchCompanyByAts } = require('./sources/atsAdapters');
const { publishJobToTelegram, deleteTelegramMessage } = require('./telegramHelper');

const MONGO_URI = process.env.MONGO_URI || '';
const TELEGRAM_CHANNEL_ID = process.env.TELEGRAM_CHANNEL_ID || '';

const DRY_RUN = process.argv.includes('--dry-run');
const RESET_ALL = process.argv.includes('--reset');
const MAX_POSTS_PER_RUN = Number(process.env.MAX_POSTS_PER_RUN || 15);
const COMPANIES_PATH = path.join(__dirname, 'companies.json');
const STATUS_PATH = path.join(__dirname, 'STATUS.md');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const normalizeUrl = (url = '') =>
  String(url || '').trim().split('?')[0].replace(/\/+$/, '').toLowerCase();

const normalizePairKey = (company = '', title = '') =>
  `${String(company).toLowerCase().replace(/[^a-z0-9]/g, '')}::${String(title).toLowerCase().replace(/[^a-z0-9]/g, '')}`;

const isInternshipRole = (job) =>
  /\b(intern|internship|trainee|apprentice)\b/i.test(`${job.title || ''} ${String(job.content || '').slice(0, 250)}`);

const prioritizeInternships = (jobs) =>
  [...jobs].sort((a, b) => Number(isInternshipRole(b)) - Number(isInternshipRole(a)));

const isManualLinkExpired = async (url) => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TechUpdatesBot/2.0)' }
    });
    clearTimeout(timer);
    if (res.status === 404 || res.status === 410) return true;
    const html = (await res.text()).toLowerCase();
    if (
      html.includes('no longer accepting responses') ||
      html.includes('this form is closed') ||
      html.includes('job is no longer available') ||
      html.includes('position has been filled') ||
      html.includes('this job has expired')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
};

const scanAllOfficialPortals = async () => {
  const companies = JSON.parse(fs.readFileSync(COMPANIES_PATH, 'utf8'));
  const allJobs = [];
  const healthRows = [];
  const healthyCompanies = new Set();
  const BATCH_SIZE = 10;

  for (let i = 0; i < companies.length; i += BATCH_SIZE) {
    const batch = companies.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async (comp) => {
        const res = await fetchCompanyByAts(comp);
        if (res.ok) healthyCompanies.add(comp.name.toLowerCase());
        healthRows.push({
          name: comp.name,
          ats: comp.ats,
          ok: res.ok,
          matched: res.jobs.length,
          error: res.error || ''
        });
        return res.jobs;
      })
    );
    results.forEach((arr) => allJobs.push(...arr));
  }

  const okCount = healthRows.filter((r) => r.ok).length;
  const nowIST = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date());

  const md = [
    `# Official Career Portal Health Status`,
    `Last checked: **${nowIST} IST** · Healthy portals: **${okCount}/${healthRows.length}** · Matched India tech roles: **${allJobs.length}**`,
    ``,
    `| Company | ATS | Status | Matched Roles |`,
    `| :--- | :--- | :--- | :---: |`,
    ...healthRows.map(
      (r) => `| ${r.name} | ${r.ats} | ${r.ok ? 'OK' : `Error (${r.error})`} | ${r.matched} |`
    )
  ].join('\n');

  fs.writeFileSync(STATUS_PATH, md, 'utf8');

  const seenUrls = new Set();
  const seenPairs = new Set();
  const uniqueJobs = allJobs.filter((job) => {
    const uKey = normalizeUrl(job.applyLink);
    const pKey = normalizePairKey(job.company, job.title);
    if (seenUrls.has(uKey) || seenPairs.has(pKey)) return false;
    seenUrls.add(uKey);
    seenPairs.add(pKey);
    return true;
  });

  return { uniqueJobs: prioritizeInternships(uniqueJobs), healthyCompanies };
};

async function run() {
  console.log(`[TechUpdates Official Portal Tracker] Starting (${DRY_RUN ? 'DRY RUN' : 'LIVE'})...`);
  const { uniqueJobs: candidates, healthyCompanies } = await scanAllOfficialPortals();
  console.log(`Scanned all official portals -> ${candidates.length} genuine India tech roles found (internships first).`);

  if (!MONGO_URI) throw new Error('MONGO_URI is missing.');
  await mongoose.connect(MONGO_URI);

  if (RESET_ALL && !DRY_RUN) {
    const allExisting = await Job.find({}).lean();
    for (const doc of allExisting) {
      if (doc.telegramMessageId) {
        await deleteTelegramMessage(TELEGRAM_CHANNEL_ID, doc.telegramMessageId);
        await sleep(250);
      }
    }
    const delRes = await Job.deleteMany({});
    console.log(`[Reset Complete] Deleted ${delRes.deletedCount} jobs from MongoDB and Telegram.`);
  }

  const existingDocs = await Job.find({}).lean();
  const liveUrlSet = new Set(candidates.map((j) => normalizeUrl(j.applyLink)));
  const existingUrls = new Set(existingDocs.map((d) => normalizeUrl(d.applyLink)));
  const existingPairs = new Set(existingDocs.map((d) => normalizePairKey(d.company, d.title)));

  let expiredCount = 0;
  for (const doc of existingDocs) {
    let expired = false;
    if (doc.source === 'tracker') {
      if (
        healthyCompanies.has(String(doc.company).toLowerCase()) &&
        !liveUrlSet.has(normalizeUrl(doc.applyLink))
      ) {
        expired = true;
      }
    } else {
      expired = await isManualLinkExpired(doc.applyLink);
    }

    if (expired) {
      expiredCount += 1;
      if (!DRY_RUN) {
        if (doc.telegramMessageId) {
          await deleteTelegramMessage(TELEGRAM_CHANNEL_ID, doc.telegramMessageId);
        }
        await Job.deleteOne({ _id: doc._id });
        console.log(`[Expired & Deleted] ${doc.company} — ${doc.title}`);
      } else {
        console.log(`[Would Expire] ${doc.company} — ${doc.title}`);
      }
    }
  }
  console.log(`Expired jobs cleaned: ${expiredCount}`);

  const freshJobs = prioritizeInternships(
    candidates.filter(
      (job) =>
        !existingUrls.has(normalizeUrl(job.applyLink)) &&
        !existingPairs.has(normalizePairKey(job.company, job.title))
    )
  );
  console.log(`New roles not yet on techupdates.me: ${freshJobs.length}`);

  if (DRY_RUN) {
    freshJobs.slice(0, 25).forEach((j, idx) => {
      console.log(
        `${idx + 1}. [${isInternshipRole(j) ? 'INTERN' : 'FULL-TIME'}] [${j.company}] ${j.title} — ${j.location}`
      );
    });
    await mongoose.disconnect();
    return;
  }

  const toPublish = freshJobs.slice(0, MAX_POSTS_PER_RUN);
  let publishedCount = 0;

  for (const job of toPublish) {
    try {
      const saved = await Job.create({
        company: job.company,
        title: job.title,
        location: job.location,
        content: job.content,
        applyLink: job.applyLink,
        source: 'tracker'
      });

      const msgId = await publishJobToTelegram(saved.toObject(), TELEGRAM_CHANNEL_ID);
      if (msgId) {
        await Job.updateOne({ _id: saved._id }, { $set: { telegramMessageId: msgId } });
      }

      publishedCount += 1;
      console.log(`[Published ${publishedCount}/${toPublish.length}] ${job.company} — ${job.title}`);
      await sleep(1500);
    } catch (err) {
      console.error(`[Failed] ${job.company} — ${job.title}: ${err.message}`);
    }
  }

  await mongoose.disconnect();
  console.log(`Done! Published: ${publishedCount} | Expired & Removed: ${expiredCount}`);
}

run().catch(async (err) => {
  console.error('Tracker fatal error:', err);
  if (mongoose.connection.readyState === 1) await mongoose.disconnect();
  process.exit(1);
});
