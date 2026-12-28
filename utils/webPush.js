const webpush = require('web-push');
const PushSubscription = require('../models/PushSubscription');

const SITE_URL = (process.env.SITE_URL || 'https://techupdates.me').replace(/\/$/, '');
const VAPID_PUBLIC_KEY = (process.env.VAPID_PUBLIC_KEY || '').trim();
const VAPID_PRIVATE_KEY = (process.env.VAPID_PRIVATE_KEY || '').trim();
const VAPID_SUBJECT = (process.env.VAPID_SUBJECT || 'mailto:support@techupdates.me').trim();

let configured = false;
if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    configured = true;
  } catch (err) {
    console.error('web-push VAPID configuration error:', err.message);
  }
}

const isPushConfigured = () => configured;
const getVapidPublicKey = () => VAPID_PUBLIC_KEY;

const slugify = (text = '') =>
  String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

const buildJobPath = (job) => {
  const baseSlug = [slugify(job.company), slugify(job.title)].filter(Boolean).join('-');
  return baseSlug ? `/job/${baseSlug}-${job._id}` : `/job/${job._id}`;
};

const resolveNotificationIcon = (job) => {
  const logo = String(job.logoUrl || '').trim();
  if (/^https?:\/\//i.test(logo)) return logo;
  if (logo.startsWith('/')) return `${SITE_URL}${logo}`;
  if (job.companyImage && job._id) return `${SITE_URL}/api/jobs/${job._id}/image`;
  return `${SITE_URL}/images/logo2.png`;
};

const broadcastNewJobPush = async (job) => {
  if (!configured || !job || !job._id) {
    return { sent: 0, removed: 0, skipped: true };
  }

  try {
    const subs = await PushSubscription.find({}).select('endpoint keys').lean();
    if (!subs.length) return { sent: 0, removed: 0 };

    const company = String(job.company || 'TechUpdates').trim();
    const titleText = String(job.title || 'New Job Opening').trim();
    const location = String(job.location || 'India / Remote').trim();
    const jobPath = buildJobPath(job);

    const payload = JSON.stringify({
      title: `${company} — ${titleText}`,
      body: `${location} · Tap to view eligibility & apply now`,
      icon: resolveNotificationIcon(job),
      badge: `${SITE_URL}/images/logo2.png`,
      url: jobPath,
      tag: `tu-job-${job._id}`
    });

    let sent = 0;
    const deadEndpoints = [];
    const BATCH_SIZE = 25;

    for (let i = 0; i < subs.length; i += BATCH_SIZE) {
      const batch = subs.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (sub) => {
          try {
            await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: sub.keys },
              payload,
              { TTL: 86400, urgency: 'normal' }
            );
            sent += 1;
          } catch (err) {
            if (err && (err.statusCode === 404 || err.statusCode === 410)) {
              deadEndpoints.push(sub.endpoint);
            }
          }
        })
      );
    }

    if (deadEndpoints.length) {
      await PushSubscription.deleteMany({ endpoint: { $in: deadEndpoints } }).catch(() => {});
    }

    return { sent, removed: deadEndpoints.length };
  } catch (err) {
    console.error('broadcastNewJobPush error:', err.message);
    return { sent: 0, removed: 0, error: err.message };
  }
};

module.exports = {
  isPushConfigured,
  getVapidPublicKey,
  broadcastNewJobPush
};
