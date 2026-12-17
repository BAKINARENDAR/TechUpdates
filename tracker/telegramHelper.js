const { generateJobCardPng } = require('./cardGenerator');
const { extractCompensation, getEligibilitySummary } = require('./filters');

const SITE_URL = (process.env.SITE_URL || 'https://techupdates.me').replace(/\/$/, '');
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TELEGRAM_CHANNEL_ID = process.env.TELEGRAM_CHANNEL_ID || '';

const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029VbEJ93iIN9if0LgnBk3N';
const TELEGRAM_CHANNEL_URL = 'https://t.me/TechUpdates949';

const createJobSlug = (job) => {
  const raw = `${job.company || ''} ${job.title || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return raw ? `${raw}-${job._id}` : String(job._id);
};

const extractSkillsLine = (content = '') => {
  const match = String(content).match(/^Skills:\s*(.+)$/im);
  return match ? match[1].trim() : null;
};

const formatTelegramCaption = (job, techupdatesUrl) => {
  const { stipend, ctc } = extractCompensation(job.content);
  const eligibility = getEligibilitySummary(`${job.title} ${job.content}`);
  const skills = extractSkillsLine(job.content);

  const lines = [
    `*${job.company} is Hiring Interns*`,
    ``,
    `Role: ${job.title}`,
    `Location: ${job.location}`
  ];

  if (eligibility) {
    lines.push(
      eligibility.type === 'batches'
        ? `Eligible Batches: ${eligibility.value}`
        : `Eligibility: ${eligibility.value}`
    );
  }
  if (stipend) lines.push(`Stipend: ${stipend}`);
  if (ctc) lines.push(`CTC / PPO Info: ${ctc}`);
  if (skills) lines.push(`Skills: ${skills}`);

  lines.push(
    ``,
    `Apply Now: ${techupdatesUrl}`,
    ``,
    `Join TechUpdates for more updates:`,
    `WhatsApp: ${WHATSAPP_CHANNEL_URL}`,
    `Telegram: ${TELEGRAM_CHANNEL_URL}`
  );

  return lines.join('\n');
};

const sendTelegramPhoto = async (chatId, pngBuffer, caption) => {
  if (!TELEGRAM_BOT_TOKEN || !chatId) {
    console.warn('[Telegram skipped]: Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHANNEL_ID');
    return null;
  }

  const form = new FormData();
  form.append('chat_id', chatId);
  form.append('caption', caption);
  form.append('parse_mode', 'Markdown');
  form.append('photo', new Blob([pngBuffer], { type: 'image/png' }), 'job-card.png');

  const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendPhoto`, {
    method: 'POST',
    body: form
  });
  const data = await res.json();
  if (!data.ok) {
    console.warn('[Telegram sendPhoto Error]:', data.description);
    return null;
  }
  return data.result?.message_id || null;
};

const deleteTelegramMessage = async (chatId, messageId) => {
  if (!TELEGRAM_BOT_TOKEN || !chatId || !messageId) return;
  try {
    await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/deleteMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, message_id: messageId })
    });
  } catch {}
};

const publishJobToTelegram = async (job, chatId = TELEGRAM_CHANNEL_ID) => {
  if (!TELEGRAM_BOT_TOKEN || !chatId) {
    console.warn('[Telegram skipped]: Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHANNEL_ID');
    return null;
  }
  try {
    const jobUrl = `${SITE_URL}/job/${createJobSlug(job)}`;
    const caption = formatTelegramCaption(job, jobUrl);
    const pngBuffer = await generateJobCardPng({
      company: job.company,
      title: job.title,
      location: job.location,
      logoUrl: job.logoUrl || ''
    });
    return await sendTelegramPhoto(chatId, pngBuffer, caption);
  } catch (err) {
    console.warn('[Telegram publish error]:', err.message);
    return null;
  }
};

module.exports = {
  createJobSlug,
  formatTelegramCaption,
  sendTelegramPhoto,
  deleteTelegramMessage,
  publishJobToTelegram
};
