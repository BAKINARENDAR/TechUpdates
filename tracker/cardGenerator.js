const fs = require('fs');
const path = require('path');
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
    .replace(
      /\b(inc|llc|ltd|limited|technologies|technology|corp|corporation|india|global|software|systems|group|labs|ai)\b/g,
      ''
    )
    .replace(/[^a-z0-9]/g, '');
  return clean ? `${clean}.com` : 'techupdates.me';
};

const fetchBufferWithTimeout = async (url, timeoutMs = 5000) => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TechUpdatesBot/2.0)' }
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 300 ? buf : null;
  } catch {
    return null;
  }
};

const getLocalBrandMarkBuffer = () => {
  const candidates = [
    path.join(__dirname, '..', 'public', 'images', 'logo2.png'),
    path.join(__dirname, '..', 'public', 'images', 'logo.png')
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        return fs.readFileSync(filePath);
      }
    } catch {}
  }
  return null;
};

const fetchCompanyLogoBuffer = async (company, logoUrl = '') => {
  if (logoUrl) {
    if (/^https?:\/\//i.test(logoUrl)) {
      const buf = await fetchBufferWithTimeout(logoUrl);
      if (buf) return buf;
    } else if (logoUrl.startsWith('/')) {
      const localPath = path.join(__dirname, '..', 'public', logoUrl.replace(/^\/+/, ''));
      if (fs.existsSync(localPath)) {
        return fs.readFileSync(localPath);
      }
    }
  }

  const domain = guessDomain(company);
  const endpoints = [
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=256`,
    `https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`
  ];

  for (const url of endpoints) {
    const buf = await fetchBufferWithTimeout(url);
    if (buf) return buf;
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
  const isIntern = /\b(intern|internship|trainee|apprentice)\b/i.test(title);
  const titleLines = wrapTitle(title, 24);
  const shortLoc = String(location || 'India').split(',')[0].trim().slice(0, 26);
  const modePill = /remote/i.test(location)
    ? 'Remote'
    : /hybrid/i.test(location)
      ? 'Hybrid'
      : 'On-site';
  const initials = escapeXml(String(company || 'TU').slice(0, 2).toUpperCase());

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="355" y="${282 + idx * 70}" font-family="DejaVu Sans, Arial, sans-serif" font-size="54" font-weight="700" fill="#0f172a">${escapeXml(line)}</text>`
    )
    .join('');

  const svg = `
  <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#f8fafc"/>
    <rect x="0" y="0" width="${W}" height="6" fill="#2563eb"/>
    <rect x="800" y="0" width="400" height="6" fill="#f97316"/>

    <rect x="70" y="34" width="44" height="44" rx="10" fill="#2563eb"/>
    <text x="92" y="63" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="700" fill="#ffffff">TU</text>
    <text x="126" y="65" font-family="DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="700" fill="#0f172a">Tech</text>
    <text x="190" y="65" font-family="DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="700" fill="#f97316">Updates</text>

    <rect x="945" y="36" width="185" height="40" rx="20" fill="#fff7ed" stroke="#fed7aa" stroke-width="1.5"/>
    <circle cx="967" cy="56" r="6" fill="#f97316"/>
    <text x="982" y="63" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="700" fill="#ea580c">${isIntern ? 'Internship Alert' : 'Hiring Now'}</text>

    <rect x="70" y="102" width="1060" height="468" rx="24" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>

    <rect x="115" y="168" width="196" height="196" rx="24" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
    <text x="213" y="285" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="62" font-weight="700" fill="#2563eb">${initials}</text>

    <text x="355" y="210" font-family="DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="700" fill="#2563eb">${escapeXml(company)}</text>
    ${titleSvg}

    <rect x="115" y="458" width="275" height="54" rx="27" fill="#eff6ff" stroke="#bfdbfe" stroke-width="1.5"/>
    <text x="252" y="492" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="21" font-weight="600" fill="#1d4ed8">${escapeXml(shortLoc)}</text>

    <rect x="406" y="458" width="150" height="54" rx="27" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.5"/>
    <text x="481" y="492" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="21" font-weight="600" fill="#334155">${escapeXml(modePill)}</text>

    <rect x="572" y="458" width="245" height="54" rx="27" fill="#fff7ed" stroke="#fed7aa" stroke-width="1.5"/>
    <text x="694" y="492" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="700" fill="#c2410c">Batch: 2026–2030</text>

    <rect x="895" y="454" width="190" height="62" rx="14" fill="#f97316"/>
    <text x="990" y="493" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="700" fill="#ffffff">Apply Now</text>
  </svg>`;

  const composites = [];

  const brandLogo = getLocalBrandMarkBuffer();
  if (brandLogo) {
    try {
      const resizedBrand = await sharp(brandLogo)
        .resize(44, 44, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
        .png()
        .toBuffer();
      composites.push({ input: resizedBrand, top: 34, left: 70 });
    } catch {}
  }

  const companyLogo = await fetchCompanyLogoBuffer(company, logoUrl);
  if (companyLogo) {
    try {
      const resizedCompany = await sharp(companyLogo)
        .resize(156, 156, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
        .png()
        .toBuffer();
      composites.push({ input: resizedCompany, top: 188, left: 135 });
    } catch {}
  }

  return sharp(Buffer.from(svg)).composite(composites).png().toBuffer();
};

module.exports = { generateJobCardPng };
