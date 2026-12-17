const sharp = require('sharp');

const escapeXml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const guessDomain = (company = '') => {
  const clean = String(company)
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|limited|technologies|technology|corp|corporation|india|global|software|systems|group|labs|ai)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
  return clean ? `${clean}.com` : 'techupdates.me';
};

const fetchLogoBuffer = async (company, logoUrl) => {
  const domain = guessDomain(company);
  const candidates = [
    logoUrl,
    `https://www.google.com/s2/favicons?domain=${domain}&sz=256`,
    `https://logo.clearbit.com/${domain}`
  ].filter(Boolean);

  for (const url of candidates) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 400) return buf;
    } catch {}
  }
  return null;
};

const wrapTitle = (title = '', maxChars = 24) => {
  const words = String(title).trim().split(/\s+/);
  const lines = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length <= maxChars) {
      current = (current + ' ' + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
    }
    if (lines.length === 2) break;
  }
  if (current && lines.length < 2) lines.push(current);
  if (lines.length === 2 && lines[1].length > maxChars) {
    lines[1] = lines[1].slice(0, maxChars - 1) + '…';
  }
  return lines;
};

const generateJobCardPng = async ({ company, title, location, logoUrl = '' }) => {
  const W = 1200;
  const H = 630;
  const titleLines = wrapTitle(title, 24);
  const shortLoc = String(location || 'India').split(',')[0].slice(0, 28);
  const modePill = /remote/i.test(location) ? 'Remote' : /hybrid/i.test(location) ? 'Hybrid' : 'On-site';
  const initials = escapeXml(String(company || 'TU').slice(0, 2).toUpperCase());

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="340" y="${290 + idx * 72}" font-family="DejaVu Sans, Arial, sans-serif" font-size="56" font-weight="700" fill="#ffffff">${escapeXml(line)}</text>`
    )
    .join('');

  const svg = `
  <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#07090e"/>
    <circle cx="110" cy="70" r="10" fill="#38bdf8"/>
    <text x="135" y="80" font-family="DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="700" fill="#ffffff">TechUpdates</text>
    <circle cx="965" cy="70" r="6" fill="#a3e635"/>
    <text x="982" y="78" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="600" fill="#cbd5e1">Hiring now</text>

    <rect x="60" y="125" width="1080" height="445" rx="28" fill="#11151f" stroke="#222a3a" stroke-width="2"/>

    <rect x="110" y="185" width="185" height="185" rx="28" fill="#ffffff"/>
    <text x="202" y="295" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="64" font-weight="700" fill="#0f172a">${initials}</text>

    <text x="340" y="220" font-family="DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="600" fill="#94a3b8">${escapeXml(company)}</text>
    ${titleSvg}

    <rect x="110" y="465" width="290" height="54" rx="27" fill="#1b2232" stroke="#2c364d" stroke-width="1.5"/>
    <text x="255" y="499" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" fill="#e2e8f0">${escapeXml(shortLoc)}</text>

    <rect x="420" y="465" width="145" height="54" rx="27" fill="#1b2232" stroke="#2c364d" stroke-width="1.5"/>
    <text x="492" y="499" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" fill="#e2e8f0">${escapeXml(modePill)}</text>

    <text x="740" y="499" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" fill="#94a3b8">techupdates.me</text>

    <rect x="920" y="460" width="175" height="60" rx="30" fill="#a3e635"/>
    <text x="1007" y="498" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="700" fill="#07090e">View &amp; apply</text>
  </svg>`;

  const composites = [];
  const rawLogo = await fetchLogoBuffer(company, logoUrl);
  if (rawLogo) {
    try {
      const resizedLogo = await sharp(rawLogo)
        .resize(145, 145, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
        .png()
        .toBuffer();
      composites.push({ input: resizedLogo, top: 205, left: 130 });
    } catch {}
  }

  return sharp(Buffer.from(svg)).composite(composites).png().toBuffer();
};

module.exports = { generateJobCardPng };
