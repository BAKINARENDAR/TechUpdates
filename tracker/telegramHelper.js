const escapeHtml = (s) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const createJobSlug = (job) => {
  const raw = `${job.company || ''} ${job.title || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return raw ? `${raw}-${job._id}` : String(job._id);
};

const cleanLocation = (raw) => {
  const s = String(raw || '').trim();
  if (!s) return 'India / Remote';
  const groups = s
    .split(/\s*\|\s*/)
    .map((g) => {
      const parts = g
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      const deduped = [];
      const seen = new Set();
      for (const pt of parts) {
        const k = pt.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        deduped.push(pt);
      }
      return deduped.join(', ');
    })
    .filter(Boolean);
  return [...new Set(groups)].join(' | ') || 'India / Remote';
};

const buildTelegramText = (job) => {
  const siteUrl = (process.env.SITE_URL || 'https://techupdates.me').replace(
    /\/+$/,
    ''
  );
  const whatsappUrl = (
    process.env.WHATSAPP_CHANNEL_URL ||
    'https://whatsapp.com/channel/0029VbEJ93iIN9if0LgnBk3N'
  ).trim();
  const telegramUrl = (
    process.env.TELEGRAM_CHANNEL_URL || 'https://t.me/TechUpdates949'
  ).trim();

  const title = escapeHtml(job.title || 'Tech Intern');
  const company = escapeHtml(job.company || 'Company');
  const location = escapeHtml(cleanLocation(job.location));
  const portalLink = job._id ? `${siteUrl}/job/${createJobSlug(job)}` : siteUrl;

  const lines = [
    `<b>${company} is hiring: ${title}</b>`,
    ``,
    `Location: ${location}`,
    `Role Type: Engineering / Tech Internship`,
    ``,
    `Apply: ${escapeHtml(portalLink)}`,
    ``,
    `More updates:`,
    ``,
    `WhatsApp Channel: ${escapeHtml(whatsappUrl)}`,
    ``,
    `Telegram Channel: ${escapeHtml(telegramUrl)}`
  ];

  return lines.join('\n');
};

const publishJobToTelegram = async (job, chatId) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const targetChatId = chatId || process.env.TELEGRAM_CHANNEL_ID;
  if (!token || !targetChatId) {
    console.warn(
      '[Telegram] Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHANNEL_ID; skipping post.'
    );
    return null;
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetChatId,
        text: buildTelegramText(job),
        parse_mode: 'HTML',
        disable_web_page_preview: true
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      console.error(
        `[Telegram] sendMessage failed (${res.status}):`,
        data.description || 'Unknown error'
      );
      return null;
    }
    return data.result?.message_id ?? null;
  } catch (err) {
    console.error('[Telegram] Error publishing message:', err.message);
    return null;
  }
};

const deleteTelegramMessage = async (chatId, messageId) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const targetChatId = chatId || process.env.TELEGRAM_CHANNEL_ID;
  if (!token || !targetChatId || !messageId) return false;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/deleteMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetChatId,
        message_id: Number(messageId)
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      console.error(
        `[Telegram] deleteMessage failed (${res.status}):`,
        data.description || 'Unknown error'
      );
      return false;
    }
    return true;
  } catch (err) {
    console.error('[Telegram] Error deleting message:', err.message);
    return false;
  }
};

module.exports = { publishJobToTelegram, deleteTelegramMessage, buildTelegramText };
