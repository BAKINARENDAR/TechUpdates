const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Job = require('../models/Job');
const PrepCategory = require('../models/PrepCategory');
const PrepItem = require('../models/PrepItem');
const OAQuestion = require('../models/OAQuestion');
const InterviewExperience = require('../models/InterviewExperience');
const { resolveCompanyFavicon } = require('../utils/companyLogo');

const router = express.Router();

// ---------------- PROVIDER & ENV CONFIG ----------------

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const ALLOWED_MODELS = new Set([
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  DEFAULT_MODEL
]);

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || '';
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'openrouter/free';

const GROQ_API_KEY = process.env.GROQ_API_KEY || '';
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const GROQ_FALLBACK_MODEL = process.env.GROQ_FALLBACK_MODEL || 'openai/gpt-oss-20b';

const GITHUB_PAT = process.env.GITHUB_PAT || '';
const GITHUB_REPO = process.env.GITHUB_REPO || 'BAKINARENDAR/TechUpdates';
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'main';
const ADMIN_TOTP_SECRET = (process.env.ADMIN_TOTP_SECRET || '').replace(/[\s-]/g, '').toUpperCase();
const TOKEN_SECRET = process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || 'tu-admin-agent-secret';
const ADMIN_TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_AGENT_STEPS = 12;
const PROVIDER_TIMEOUT_MS = 35000;

// ---------------- TOTP (GOOGLE AUTHENTICATOR) HELPERS ----------------

const base32ToBuffer = (base32) => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = String(base32 || '').replace(/=+$/, '').toUpperCase();
  let bits = '';
  for (let i = 0; i < clean.length; i++) {
    const val = alphabet.indexOf(clean[i]);
    if (val === -1) continue;
    bits += val.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
};

const generateTotpCode = (secretBase32, counter) => {
  const key = base32ToBuffer(secretBase32);
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1000000).padStart(6, '0');
};

const verifyTotp = (code, secretBase32) => {
  const cleanCode = String(code || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode) || !secretBase32) return false;
  const currentStep = Math.floor(Date.now() / 1000 / 30);
  for (let drift = -1; drift <= 1; drift++) {
    const expected = generateTotpCode(secretBase32, currentStep + drift);
    const a = Buffer.from(cleanCode);
    const b = Buffer.from(expected);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }
  return false;
};

// ---------------- ADMIN SESSION TOKEN HELPERS ----------------

const signAdminToken = () => {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + ADMIN_TOKEN_TTL_MS })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
};

const verifyAdminToken = (token) => {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Boolean(parsed && parsed.role === 'admin' && Date.now() < parsed.exp);
  } catch {
    return false;
  }
};

const verifyAdmin = (req, res, next) => {
  const token = req.headers['x-admin-token'];
  if (!verifyAdminToken(token)) {
    return res.status(401).json({ message: 'Session expired or unauthorized. Please sign in again.' });
  }
  next();
};

const readBody = (req) =>
  new Promise((resolve) => {
    if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
      return resolve(req.body);
    }
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 15 * 1024 * 1024) req.destroy();
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });

const toSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

const detectSource = (url) => {
  const u = String(url || '').toLowerCase();
  if (u.includes('leetcode.com')) return 'LeetCode';
  if (u.includes('geeksforgeeks.org')) return 'GeeksforGeeks';
  if (u.includes('codeforces.com')) return 'Codeforces';
  if (u.includes('codechef.com')) return 'CodeChef';
  if (u.includes('hackerrank.com')) return 'HackerRank';
  if (u.includes('hackerearth.com')) return 'HackerEarth';
  if (u.includes('medium.com')) return 'Medium';
  if (u.includes('linkedin.com')) return 'LinkedIn';
  if (u.includes('github.com')) return 'GitHub';
  if (u.includes('naukri.com') || u.includes('codingninjas.com')) return 'CodingNinjas';
  if (u.includes('takeuforward.org')) return 'TakeUForward';
  if (u.includes('glassdoor.')) return 'Glassdoor';
  if (u.includes('ambitionbox.')) return 'AmbitionBox';
  return 'External Source';
};

const resolveLogo = async (company, referenceUrl = '') => {
  const cleanCompany = String(company || '').trim();
  const cleanUrl = String(referenceUrl || '').trim();
  try {
    const resolved = await resolveCompanyFavicon(cleanCompany, cleanUrl);
    if (resolved && resolved.logoUrl) return resolved.logoUrl;
  } catch {}
  const domainGuess = cleanCompany.toLowerCase().replace(/[^a-z0-9]/g, '');
  return domainGuess ? `https://www.google.com/s2/favicons?domain=${domainGuess}.com&sz=128` : '';
};

const isBlockedHost = (hostname) => {
  const h = String(hostname || '').toLowerCase();
  return (
    !h ||
    h === 'localhost' ||
    h === '::1' ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  );
};

const decodeHtmlEntities = (s) =>
  String(s || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const code = parseInt(h, 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    });

const getMetaContent = (rawHtml, key) => {
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rx1 = new RegExp(
    `<meta[^>]+(?:name|property)=["']${esc}["'][^>]+content=["']([\\s\\S]*?)["'][^>]*>`,
    'i'
  );
  const rx2 = new RegExp(
    `<meta[^>]+content=["']([\\s\\S]*?)["'][^>]+(?:name|property)=["']${esc}["'][^>]*>`,
    'i'
  );
  const m = rawHtml.match(rx1) || rawHtml.match(rx2);
  return m ? decodeHtmlEntities(m[1]).replace(/\s+/g, ' ').trim() : '';
};

const isBlockedPage = (pageTitle, bodyText) => {
  const sample = `${pageTitle || ''} ${String(bodyText || '').slice(0, 900)}`;
  return /\b(?:just a moment\.{0,3}|attention required!\s*\|\s*cloudflare|access denied|enable javascript and cookies|checking your browser|are you a robot|sign in to linkedin|join linkedin|log in to view|captcha|403 forbidden|verify you are human|pardon our interruption)\b/i.test(
    sample
  );
};

const stripRelatedSections = (text) => {
  const s = String(text || '');
  const markers = [
    /\b(?:similar\s+reads|related\s+(?:articles|posts|stories|experiences|reads|content))\b/i,
    /\b(?:recommended\s+(?:for\s+you|articles|posts|reads|stories))\b/i,
    /\b(?:more\s+from\s+(?:medium|this\s+author|[a-z0-9.\s]{2,28}))\b/i,
    /\b(?:read\s+next|trending\s+now|popular\s+articles|leave\s+a\s+(?:reply|comment)|article\s+tags\s*:|also\s+read\s*:)\b/i
  ];
  let cutIdx = s.length;
  for (const rx of markers) {
    const m = s.match(rx);
    if (m && m.index >= 250 && m.index < cutIdx) {
      cutIdx = m.index;
    }
  }
  return s.slice(0, cutIdx).trim();
};

const extractBestArticleHtml = (rawHtml, articleOnly = false) => {
  const cleanPre = String(rawHtml || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<template[\s\S]*?<\/template>/gi, ' ')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, ' ');

  const pickLongest = (tag) => {
    const rx = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
    let best = '';
    let bestLen = 0;
    for (const m of cleanPre.matchAll(rx)) {
      const len = m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length;
      if (len > bestLen) {
        best = m[1];
        bestLen = len;
      }
    }
    return bestLen >= 180 ? best : '';
  };

  let fragment = '';
  let usedFallbackBody = false;

  if (articleOnly) {
    fragment = pickLongest('article');
    if (!fragment) {
      fragment = pickLongest('main');
      if (fragment) {
        fragment = fragment.replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, ' ');
      }
    }
    if (!fragment) {
      usedFallbackBody = true;
      const bodyMatch = cleanPre.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
      fragment = (bodyMatch ? bodyMatch[1] : cleanPre).replace(
        /<header\b[^>]*>[\s\S]*?<\/header>/gi,
        ' '
      );
    }
  } else {
    const bodyMatch = cleanPre.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
    fragment = bodyMatch ? bodyMatch[1] : cleanPre;
  }

  fragment = fragment
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<form\b[^>]*>[\s\S]*?<\/form>/gi, ' ')
    .replace(/<button\b[^>]*>[\s\S]*?<\/button>/gi, ' ')
    .replace(/<select\b[^>]*>[\s\S]*?<\/select>/gi, ' ');

  return { html: fragment, usedFallbackBody };
};

const fetchWebpageText = async (url, maxChars = 5500, timeoutMs = 10000, articleOnly = false) => {
  const cleanUrl = String(url || '').trim();
  let parsed;
  try {
    parsed = new URL(cleanUrl);
  } catch {
    throw new Error('Invalid URL format.');
  }
  if (!/^https?:$/i.test(parsed.protocol)) {
    throw new Error('URL must start with http:// or https://');
  }
  if (isBlockedHost(parsed.hostname)) {
    throw new Error('Blocked internal or localhost URL.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(cleanUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8'
      }
    });
    const raw = await resp.text();
    const titleMatch = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const h1Match = raw.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);

    const pageTitle = (
      getMetaContent(raw, 'og:title') ||
      decodeHtmlEntities(titleMatch ? titleMatch[1] : '')
    )
      .replace(/\s+/g, ' ')
      .trim();
    const h1 = h1Match
      ? decodeHtmlEntities(h1Match[1].replace(/<[^>]+>/g, ' '))
          .replace(/\s+/g, ' ')
          .trim()
      : '';
    const metaDesc = (
      getMetaContent(raw, 'description') || getMetaContent(raw, 'og:description')
    )
      .replace(/\s+/g, ' ')
      .trim();

    const { html: fragment, usedFallbackBody } = extractBestArticleHtml(raw, articleOnly);
    let cleaned = decodeHtmlEntities(fragment.replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();

    if (articleOnly) {
      cleaned = stripRelatedSections(cleaned);
    }

    const blockedOrEmpty = isBlockedPage(pageTitle, cleaned) || cleaned.length < 120;
    const limit = Math.min(Math.max(Number(maxChars) || 5500, 1000), 14000);

    return {
      url: cleanUrl,
      status: resp.status,
      ok: resp.ok && !blockedOrEmpty,
      blockedOrEmpty,
      usedFallbackBody,
      h1: h1.slice(0, 300),
      pageTitle: pageTitle.slice(0, 300),
      metaDesc: metaDesc.slice(0, 500),
      text: cleaned.slice(0, limit),
      truncated: cleaned.length > limit
    };
  } finally {
    clearTimeout(timer);
  }
};

// ---------------- INTERVIEW EXPERIENCE DYNAMIC ANALYZER ----------------

const getEnumValues = (Model, subPath, fallback) => {
  const pathObj =
    Model.schema.path(subPath) ||
    Model.schema.path(subPath.split('.')[0])?.schema?.path(subPath.split('.').slice(1).join('.'));
  return Array.isArray(pathObj?.enumValues) && pathObj.enumValues.length
    ? pathObj.enumValues
    : fallback;
};

const normalizeOfferType = (raw) => {
  const v = String(raw || '').trim().toLowerCase();
  if (!v) return null;
  if (/on[\s-]?campus|campus\s*(drive|placement)|pool\s*campus/.test(v)) return 'On-Campus';
  if (/off[\s-]?campus|offcampus|direct\s*apply|career\s*portal/.test(v)) return 'Off-Campus';
  if (/referral|referred/.test(v)) return 'Referral';
  return null;
};

const normalizeVerdict = (raw) => {
  const v = String(raw || '').trim().toLowerCase();
  if (!v) return null;
  if (/reject|not\s*selected|no\s*offer|declin/.test(v)) return 'Rejected';
  if (/select|offer|hired|accept/.test(v)) return 'Selected';
  if (/pend|wait|await|hold/.test(v)) return 'Pending';
  return null;
};

const getCleanUrlSlug = (url) => {
  try {
    const parsed = new URL(String(url || '').trim());
    return decodeURIComponent(parsed.pathname || '')
      .toLowerCase()
      .replace(/[-_/]+/g, ' ')
      .trim();
  } catch {
    return '';
  }
};

const isNegatedContext = (str, idx) =>
  /\b(?:not|no|never|without|unlike|instead\s+of|rather\s+than|wasn['’]?t|isn['’]?t|didn['’]?t|did\s+not|aren['’]?t|non[\s-]?)\s*(?:an?\s+|the\s+|my\s+|our\s+)?$/i.test(
    str.slice(Math.max(0, idx - 34), idx)
  );

const extractRole = ({ title = '', h1 = '', url = '', fetchFailed = false }) => {
  const urlLeaf = (() => {
    try {
      const parts = decodeURIComponent(new URL(String(url || '').trim()).pathname || '')
        .split('/')
        .filter(Boolean);
      return (parts[parts.length - 1] || '').toLowerCase().replace(/[-_]+/g, ' ').trim();
    } catch {
      return '';
    }
  })();

  const candidates = fetchFailed
    ? [
        { label: 'title', text: String(title || '') },
        { label: 'url', text: urlLeaf }
      ]
    : [
        { label: 'title', text: String(title || '') },
        { label: 'h1', text: String(h1 || '') },
        { label: 'url', text: urlLeaf }
      ];

  const detectBaseRole = (s) => {
    const map = [
      [/\bstep\s+intern\b/i, 'STEP Intern'],
      [/\bexplore\s+intern\b/i, 'Explore Intern'],
      [/\bsummer\s+analyst\b/i, 'Summer Analyst'],
      [/\bsoftware\s+development\s+engineer\s+in\s+test\b/i, 'QA / SDET'],
      [/\b(?:qa|sdet|test(?:ing)?\s+engineer)\b/i, 'QA / SDET'],
      [/\b(?:ai\s*[/&-]?\s*ml|machine\s+learning|ai)\s+(?:engineer|developer|intern)\b/i, 'AI / ML Engineer'],
      [/\bdata\s+scien(?:tist|ce)\b/i, 'Data Scientist'],
      [/\bdata\s+analyst\b/i, 'Data Analyst'],
      [/\bdata\s+engineer\b/i, 'Data Engineer'],
      [/\bfull[\s-]?stack(?:\s+(?:engineer|developer|dev|intern))?\b/i, 'Full-Stack Engineer'],
      [/\bfront[\s-]?end(?:\s+(?:engineer|developer|dev|intern))?\b/i, 'Frontend Engineer'],
      [/\bback[\s-]?end(?:\s+(?:engineer|developer|dev|intern))?\b/i, 'Backend Engineer'],
      [/\b(?:devops|sre|site\s+reliability)\b/i, 'DevOps / SRE'],
      [/\bproduct\s+manager\b/i, 'Product Manager'],
      [/\bproduct\s+engineer\b/i, 'Product Engineer'],
      [/\bbusiness\s+analyst\b/i, 'Business Analyst'],
      [/\bsystems?\s+engineer\b/i, 'System Engineer'],
      [/\bgraduate\s+engineer\s+trainee\b/i, 'GET'],
      [/\bGET\b/, 'GET'],
      [/\bassociate\s+software\s+engineer\b/i, 'ASE'],
      [/\bASE\b/, 'ASE'],
      [/\bsde[\s-]?(?:2|ii)\b/i, 'SDE-2'],
      [/\bsde[\s-]?(?:1|i)\b/i, 'SDE-1'],
      [/\bsoftware\s+development\s+engineer\b|\bsde\b/i, 'SDE'],
      [/\bsoftware\s+(?:engineer|engineering|developer|dev)\b|\bswe\b/i, 'Software Engineer'],
      [/\bembedded(?:\s+(?:software\s+)?engineer)?\b/i, 'Embedded Engineer'],
      [/\b(?:android|ios|mobile)(?:\s+(?:engineer|developer))?\b/i, 'Mobile Engineer'],
      [/\banalyst\b/i, 'Analyst']
    ];
    for (const [rx, label] of map) {
      const m = s.match(rx);
      if (m) return { base: label, matched: m[0] };
    }
    return { base: null, matched: null };
  };

  const internLabel = (base) => {
    if (!base) return 'Intern';
    if (/(?:intern|summer\s+analyst)$/i.test(base)) return base;
    if (base === 'Software Engineer') return 'SWE Intern';
    if (base === 'SDE' || base === 'SDE-1' || base === 'SDE-2') return 'SDE Intern';
    if (base === 'AI / ML Engineer') return 'AI / ML Intern';
    if (base === 'Data Scientist') return 'Data Science Intern';
    if (base === 'Data Analyst') return 'Data Analyst Intern';
    if (base === 'Data Engineer') return 'Data Engineer Intern';
    if (base === 'Full-Stack Engineer') return 'Full-Stack Intern';
    if (base === 'Frontend Engineer') return 'Frontend Intern';
    if (base === 'Backend Engineer') return 'Backend Intern';
    if (base === 'Product Engineer') return 'Product Intern';
    if (base === 'Product Manager') return 'PM Intern';
    if (base === 'Business Analyst') return 'Business Analyst Intern';
    if (base === 'Analyst') return 'Analyst Intern';
    if (base === 'DevOps / SRE') return 'DevOps Intern';
    if (base === 'QA / SDET') return 'QA / SDET Intern';
    if (base === 'Embedded Engineer') return 'Embedded Intern';
    if (base === 'Mobile Engineer') return 'Mobile Intern';
    return `${base} Intern`;
  };

  let bestBase = null;
  let baseEv = null;
  let dualFteEv = null;
  let dualSlashEv = null;
  let internEv = null;

  const dualFteRx1 = /\b(?:intern(?:ship)?s?)(?:\s*[\/|+,&]\s*|\s+(?:and|or)\s+|\s+)(?:fte|full[\s-]?time)\b/i;
  const dualFteRx2 = /\b(?:fte|full[\s-]?time)(?:\s*[\/|+,&]\s*|\s+(?:and|or)\s+|\s+)(?:intern(?:ship)?s?)\b/i;
  const dualSlashRx = /\b(?:software\s+(?:engineer(?:ing)?|developer|dev)|swe|sde)\s*(?:\/|\||\bor\b)\s*intern(?:ship)?s?\b/i;
  const internRx = /\b(?:intern|internship|internships|co[\s-]?op|summer\s+analyst)\b/i;

  for (const src of candidates) {
    if (!src.text) continue;
    if (!bestBase) {
      const { base, matched } = detectBaseRole(src.text);
      if (base) {
        bestBase = base;
        baseEv = `${src.label}: "${String(matched).trim().slice(0, 35)}"`;
      }
    }
    if (!dualFteEv) {
      const m = src.text.match(dualFteRx1) || src.text.match(dualFteRx2);
      if (m) dualFteEv = `${src.label}: "${m[0].trim().slice(0, 35)}"`;
    }
    if (!dualSlashEv) {
      const m = src.text.match(dualSlashRx);
      if (m) dualSlashEv = `${src.label}: "${m[0].trim().slice(0, 45)}"`;
    }
    if (!internEv) {
      const m = src.text.match(internRx);
      if (m) internEv = `${src.label}: "${m[0].trim().slice(0, 30)}"`;
    }
  }

  if (dualFteEv) {
    return {
      role: `${internLabel(bestBase)} + FTE`,
      evidence: baseEv && baseEv !== dualFteEv ? `${baseEv} + ${dualFteEv}` : dualFteEv
    };
  }
  if (dualSlashEv) {
    const dual = bestBase === 'SDE' || bestBase === 'SDE-1' || bestBase === 'SDE-2' ? 'SDE / Intern' : 'SWE / Intern';
    return { role: dual, evidence: dualSlashEv };
  }
  if (internEv) {
    return {
      role: internLabel(bestBase),
      evidence: baseEv && baseEv !== internEv ? `${baseEv} + ${internEv}` : internEv
    };
  }
  if (bestBase) {
    return { role: bestBase, evidence: baseEv };
  }
  return { role: null, evidence: null };
};

const extractBatch = ({ title = '', h1 = '', bodyLead = '', fetchFailed = false }) => {
  const scanSources = fetchFailed
    ? [{ label: 'title', text: String(title || '') }]
    : [
        { label: 'title', text: String(title || '') },
        { label: 'h1', text: String(h1 || '') },
        { label: 'body', text: String(bodyLead || '') }
      ];

  const isCopyrightContext = (str, idx) =>
    /(?:©|copyright|all\s+rights\s+reserved|since|founded|established|est\.)\s*(?:\w+\s+){0,2}$/i.test(
      str.slice(Math.max(0, idx - 32), idx)
    );

  const explicitPatterns = [
    /(?:batch|class\s+of|pass(?:ing)?\s*out|graduat(?:ing|ion|e|es)?)\s*(?:of|is|for|:|–|-)?\s*(202[0-9])\b/gi,
    /\b(202[0-9])\s*(?:batch|pass(?:ing)?\s*out|grad(?:s|uates?|uating)?)\b/gi
  ];

  for (const src of scanSources) {
    if (!src.text) continue;
    for (const rx of explicitPatterns) {
      for (const m of src.text.matchAll(rx)) {
        if (isCopyrightContext(src.text, m.index)) continue;
        return {
          batch: m[1],
          evidence: `${src.label}: "${m[0].trim().slice(0, 45)}"`
        };
      }
    }
  }

  const titleSources = fetchFailed
    ? [{ label: 'title', text: String(title || '') }]
    : [
        { label: 'title', text: String(title || '') },
        { label: 'h1', text: String(h1 || '') }
      ];

  const titlePatterns = [
    /\b(?:summer|winter|spring|fall|autumn|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*['’]?(202[0-9])\b/gi,
    /\(\s*(202[0-9])(?:\s*[-–/]\s*(?:20)?2[0-9])?\s*\)/g
  ];

  for (const src of titleSources) {
    if (!src.text) continue;
    for (const rx of titlePatterns) {
      for (const m of src.text.matchAll(rx)) {
        if (isCopyrightContext(src.text, m.index)) continue;
        return {
          batch: m[1],
          evidence: `${src.label}: "${m[0].trim().slice(0, 45)}"`
        };
      }
    }
  }

  return { batch: null, evidence: null };
};

const extractVerdict = ({ title = '', h1 = '', bodyLead = '', bodyTail = '', fetchFailed = false }) => {
  const combined = fetchFailed ? String(title || '') : `${title}\n${h1}\n${bodyLead}\n${bodyTail}`;

  const verdictLine = combined.match(
    /\bverdict\s*[:\-–]\s*(not\s+selected|rejected|no\s+offer|declined|selected|offer(?:\s+received|\s+extended|\s+accepted)?|hired|pending|awaited|waitlisted|on\s+hold)\b/i
  );
  if (verdictLine) {
    const norm = normalizeVerdict(verdictLine[1]);
    if (norm) return { verdict: norm, evidence: `"${verdictLine[0].trim().slice(0, 45)}"` };
  }

  const strongRejected = combined.match(
    /\b(?:was\s+not\s+selected|not\s+selected|wasn['’]t\s+selected|weren['’]t\s+selected|didn['’]t\s+get\s+(?:selected|the\s+offer|an?\s+offer)|did\s+not\s+(?:make\s+it|clear|get\s+selected|get\s+the\s+offer|get\s+an?\s+offer)|got\s+rejected|was\s+rejected|rejected\s+after|received\s+(?:a\s+)?rejection|no\s+offer|offer\s+not\s+extended|ghosted\s+after)\b/i
  );
  if (strongRejected) {
    return { verdict: 'Rejected', evidence: `"${strongRejected[0].trim().slice(0, 45)}"` };
  }

  const strongPending = combined.match(
    /\b(?:awaiting\s+(?:the\s+)?results?|results?\s+(?:are\s+)?(?:pending|awaited)|waitlisted|decision\s+pending|still\s+waiting\s+for\s+(?:the\s+)?result)\b/i
  );
  if (strongPending) {
    return { verdict: 'Pending', evidence: `"${strongPending[0].trim().slice(0, 45)}"` };
  }

  const strongSelected = combined.match(
    /\b(?:i\s+(?:was|got)\s+selected|finally\s+selected|got\s+(?:the\s+|an?\s+)?offer|received\s+(?:the\s+|an?\s+)?offer|offered\s+the\s+(?:role|position|internship|job)|accepted\s+the\s+offer|offer\s+extended\s+to\s+me|bagged\s+(?:the\s+|an?\s+)?offer|cracked\s+(?:the\s+)?interview)\b/i
  );
  if (strongSelected) {
    return { verdict: 'Selected', evidence: `"${strongSelected[0].trim().slice(0, 45)}"` };
  }

  return { verdict: null, evidence: null };
};

const analyzeExperienceSignals = ({
  url = '',
  title = '',
  h1 = '',
  pageTitle = '',
  metaDesc = '',
  text = '',
  fetchFailed = false,
  usedFallbackBody = false
}) => {
  const urlSlug = getCleanUrlSlug(url);
  const headline = `${title} ${fetchFailed ? '' : h1}`.toLowerCase().trim();
  const metaText = fetchFailed ? '' : `${pageTitle} ${metaDesc}`.toLowerCase().trim();
  const fullBody = fetchFailed ? '' : String(text || '');
  const bodyLead = fullBody.slice(0, 4000).toLowerCase();
  const bodyTail = fullBody.length > 4000 ? fullBody.slice(4000, 12000).toLowerCase() : '';

  const buckets = [
    {
      label: 'On-Campus',
      patterns: [
        /\bon[\s-]?campus\b/g,
        /\boncampus\b/g,
        /\bcampus\s+(?:placement|drive|recruitment|selection)\b/g,
        /\b(?:visited|came\s+to)\s+(?:our|my|the)\s+(?:campus|college|university)\b/g,
        /\b(?:college|university)\s+(?:placement|drive)\b/g,
        /\bplacement\s+cell\b/g,
        /\btraining\s+and\s+placement\b/g,
        /\btpo\s+(?:cell|team|office|coordinator|mail|email)\b/g,
        /\bpool\s+campus\b/g
      ]
    },
    {
      label: 'Referral',
      patterns: [
        /\b(?:via|through|with|got|using|from)\s+(?:a\s+|an\s+|my\s+)?referral\b/g,
        /\breferred\s+by\b/g,
        /\bemployee\s+referral\b/g
      ]
    },
    {
      label: 'Off-Campus',
      patterns: [
        /\boff[\s-]?campus\b/g,
        /\boffcampus\b/g,
        /\bapplied\s+(?:directly|online|through\s+(?:the\s+)?careers|via\s+(?:the\s+)?careers|on\s+(?:the\s+)?careers)\b/g,
        /\bdirect(?:ly)?\s+appli(?:ed|cation)\b/g,
        /\bcold\s+(?:email|dm|message|outreach)\b/g,
        /\bwalk[\s-]?in\s+(?:drive|interview)\b/g,
        /\bopen[\s-]?to[\s-]?all\s+colleges\b/g,
        /\bnational[\s-]?level\s+(?:hiring|challenge|contest|hackathon)\b/g
      ]
    }
  ];

  const scores = {};
  const strongHits = {};
  const topEvidence = {};

  const scoreRegion = (srcText, regionName, ptsPerPattern, cap) => {
    if (!srcText) return {};
    const out = {};
    for (const b of buckets) {
      let regionPts = 0;
      for (const rx of b.patterns) {
        let hit = false;
        for (const m of srcText.matchAll(rx)) {
          if (isNegatedContext(srcText, m.index)) continue;
          hit = true;
          if (!topEvidence[b.label]) {
            const snippet = srcText
              .slice(Math.max(0, m.index - 12), Math.min(srcText.length, m.index + m[0].length + 18))
              .trim()
              .slice(0, 45);
            topEvidence[b.label] = `${regionName}: "${snippet}"`;
          }
          break;
        }
        if (hit) regionPts += ptsPerPattern;
      }
      out[b.label] = Math.min(regionPts, cap);
    }
    return out;
  };

  const urlPts = scoreRegion(urlSlug, 'url', 5, 5);
  const headPts = scoreRegion(headline, 'title', 5, 5);
  const metaPts = scoreRegion(metaText, 'meta', 3, 3);
  const leadPts = scoreRegion(bodyLead, 'body', usedFallbackBody ? 2 : 3, usedFallbackBody ? 4 : 6);
  const tailPts = scoreRegion(bodyTail, 'tail', 1, 2);

  for (const b of buckets) {
    scores[b.label] =
      (urlPts[b.label] || 0) +
      (headPts[b.label] || 0) +
      (metaPts[b.label] || 0) +
      (leadPts[b.label] || 0) +
      (tailPts[b.label] || 0);
    strongHits[b.label] = (urlPts[b.label] || 0) + (headPts[b.label] || 0);
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [topLabel, topScore] = ranked[0];
  const [secondLabel, secondScore] = ranked[1] || ['', 0];

  let offerType = null;
  let offerConfidence = 'low';
  if (strongHits[topLabel] > 0 && strongHits[secondLabel] === 0) {
    offerType = topLabel;
    offerConfidence = 'high';
  } else if (
    topScore >= (usedFallbackBody ? 6 : 4) &&
    topScore >= secondScore + 3
  ) {
    offerType = topLabel;
    offerConfidence = 'medium';
  }

  const roleRes = extractRole({ title, h1, url, fetchFailed });
  const batchRes = extractBatch({ title, h1, bodyLead, fetchFailed });
  const verdictRes = extractVerdict({
    title,
    h1,
    bodyLead,
    bodyTail: fullBody.length > 4000 ? fullBody.slice(-2500).toLowerCase() : '',
    fetchFailed
  });

  return {
    offerType,
    offerConfidence,
    offerScores: scores,
    verdict: verdictRes.verdict,
    batch: batchRes.batch,
    role: roleRes.role,
    source: detectSource(url),
    evidence: {
      offerType: offerType ? topEvidence[offerType] || null : null,
      role: roleRes.evidence,
      batch: batchRes.evidence,
      verdict: verdictRes.evidence
    }
  };
};

// ---------------- GITHUB API HELPERS ----------------

const sanitizeRepoPath = (rawPath) => {
  const cleaned = String(rawPath || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').trim();
  if (cleaned.includes('..')) throw new Error('Invalid repository path.');
  return cleaned;
};

const ghFetch = async (apiPath, options = {}) => {
  if (!GITHUB_PAT) {
    throw new Error('GITHUB_PAT is not configured in server environment variables.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const resp = await fetch(`https://api.github.com/repos/${GITHUB_REPO}${apiPath}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${GITHUB_PAT}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'TechUpdates-Admin-Agent',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {})
      }
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const err = new Error(`GitHub API ${resp.status}: ${data.message || 'Request failed'}`);
      err.status = resp.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
};

// ---------------- TOOL DEFINITIONS ----------------

const TOOL_DECLARATIONS = [
  {
    name: 'get_site_stats',
    description: 'Get counts of Jobs, Prep Categories, Prep Sheets/Guides, OA Hubs, and Interview Experiences.',
    parameters: { type: 'OBJECT', properties: {} }
  },
  {
    name: 'fetch_webpage_text',
    description: 'Fetch and extract clean text, title, h1, and description from an HTTP/HTTPS URL.',
    parameters: {
      type: 'OBJECT',
      properties: {
        url: { type: 'STRING' },
        maxChars: { type: 'INTEGER' },
        articleOnly: { type: 'BOOLEAN' }
      },
      required: ['url']
    }
  },
  {
    name: 'update_company_logo',
    description: 'Update or auto-resolve a company logo across Jobs, Prep Sheets, OA Hubs, and Interview Experiences.',
    parameters: {
      type: 'OBJECT',
      properties: {
        company: { type: 'STRING' },
        logoUrl: { type: 'STRING' },
        referenceUrl: { type: 'STRING' }
      },
      required: ['company']
    }
  },
  {
    name: 'list_jobs',
    description: 'Search or list recent job postings.',
    parameters: {
      type: 'OBJECT',
      properties: { search: { type: 'STRING' }, limit: { type: 'INTEGER' } }
    }
  },
  {
    name: 'get_job',
    description: 'Fetch full details of a single job by MongoDB _id.',
    parameters: {
      type: 'OBJECT',
      properties: { id: { type: 'STRING' } },
      required: ['id']
    }
  },
  {
    name: 'create_job',
    description: 'Publish a new job or internship listing. Auto-resolves company logo if omitted.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' },
        company: { type: 'STRING' },
        location: { type: 'STRING' },
        applyLink: { type: 'STRING' },
        content: { type: 'STRING' },
        logoUrl: { type: 'STRING' }
      },
      required: ['title', 'company', 'applyLink', 'content']
    }
  },
  {
    name: 'update_job',
    description: 'Update an existing job listing by MongoDB _id.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING' },
        title: { type: 'STRING' },
        company: { type: 'STRING' },
        location: { type: 'STRING' },
        applyLink: { type: 'STRING' },
        content: { type: 'STRING' },
        logoUrl: { type: 'STRING' },
        refreshLogo: { type: 'BOOLEAN' }
      },
      required: ['id']
    }
  },
  {
    name: 'delete_job',
    description: 'Delete a job listing by MongoDB _id.',
    parameters: {
      type: 'OBJECT',
      properties: { id: { type: 'STRING' } },
      required: ['id']
    }
  },
  {
    name: 'list_prep_categories',
    description: 'List all Prep Hub categories.',
    parameters: { type: 'OBJECT', properties: {} }
  },
  {
    name: 'create_prep_category',
    description: 'Create a new Prep Hub category.',
    parameters: {
      type: 'OBJECT',
      properties: {
        name: { type: 'STRING' },
        group: { type: 'STRING' },
        h1: { type: 'STRING' },
        intro: { type: 'STRING' }
      },
      required: ['name']
    }
  },
  {
    name: 'update_prep_category',
    description: 'Update an existing Prep Hub category by slug or _id.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING' },
        name: { type: 'STRING' },
        group: { type: 'STRING' },
        h1: { type: 'STRING' },
        intro: { type: 'STRING' }
      },
      required: ['slugOrId']
    }
  },
  {
    name: 'delete_prep_category',
    description: 'Delete a Prep Hub category by slug or _id.',
    parameters: {
      type: 'OBJECT',
      properties: { slugOrId: { type: 'STRING' } },
      required: ['slugOrId']
    }
  },
  {
    name: 'list_prep_items',
    description: 'List Prep Sheets and Study Guides.',
    parameters: {
      type: 'OBJECT',
      properties: { category: { type: 'STRING' }, search: { type: 'STRING' } }
    }
  },
  {
    name: 'get_prep_item',
    description: 'Inspect a Prep Sheet or Study Guide by slug or _id.',
    parameters: {
      type: 'OBJECT',
      properties: { slugOrId: { type: 'STRING' } },
      required: ['slugOrId']
    }
  },
  {
    name: 'create_prep_item',
    description: 'Create a new Prep Sheet or Study Guide.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' },
        category: { type: 'STRING' },
        companyName: { type: 'STRING' },
        logoUrl: { type: 'STRING' },
        summary: { type: 'STRING' },
        content: { type: 'STRING' },
        problems: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              title: { type: 'STRING' },
              difficulty: { type: 'STRING' },
              topic: { type: 'STRING' },
              link: { type: 'STRING' }
            },
            required: ['title']
          }
        }
      },
      required: ['title', 'category']
    }
  },
  {
    name: 'update_prep_item',
    description: 'Update metadata, content, or logo of an existing Prep Sheet or Study Guide.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING' },
        title: { type: 'STRING' },
        category: { type: 'STRING' },
        companyName: { type: 'STRING' },
        summary: { type: 'STRING' },
        content: { type: 'STRING' },
        logoUrl: { type: 'STRING' },
        refreshLogo: { type: 'BOOLEAN' }
      },
      required: ['slugOrId']
    }
  },
  {
    name: 'append_prep_problems',
    description: 'Append new DSA problems to an existing Prep Sheet.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING' },
        problems: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              title: { type: 'STRING' },
              difficulty: { type: 'STRING' },
              topic: { type: 'STRING' },
              family: { type: 'STRING' },
              subtopic: { type: 'STRING' },
              link: { type: 'STRING' }
            },
            required: ['title']
          }
        }
      },
      required: ['slugOrId', 'problems']
    }
  },
  {
    name: 'delete_prep_problem',
    description: 'Delete a single problem from a Prep Sheet by pid or title.',
    parameters: {
      type: 'OBJECT',
      properties: { slugOrId: { type: 'STRING' }, pidOrTitle: { type: 'STRING' } },
      required: ['slugOrId', 'pidOrTitle']
    }
  },
  {
    name: 'delete_prep_item',
    description: 'Delete an entire Prep Sheet or Study Guide.',
    parameters: {
      type: 'OBJECT',
      properties: { slugOrId: { type: 'STRING' } },
      required: ['slugOrId']
    }
  },
  {
    name: 'list_oa_hubs',
    description: 'List Company OA Question hubs.',
    parameters: { type: 'OBJECT', properties: { search: { type: 'STRING' } } }
  },
  {
    name: 'get_oa_hub',
    description: 'Inspect all question links inside an OA company hub.',
    parameters: {
      type: 'OBJECT',
      properties: { slugOrId: { type: 'STRING' } },
      required: ['slugOrId']
    }
  },
  {
    name: 'upsert_oa_hub',
    description: 'Create or append OA question links for a company.',
    parameters: {
      type: 'OBJECT',
      properties: {
        company: { type: 'STRING' },
        summary: { type: 'STRING' },
        logoUrl: { type: 'STRING' },
        links: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              title: { type: 'STRING' },
              url: { type: 'STRING' },
              examName: { type: 'STRING' },
              topic: { type: 'STRING' },
              difficulty: { type: 'STRING' },
              batch: { type: 'STRING' }
            },
            required: ['title', 'url']
          }
        }
      },
      required: ['company', 'links']
    }
  },
  {
    name: 'update_oa_link',
    description: 'Update an existing OA question link inside a company hub.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING' },
        linkIdentifier: { type: 'STRING' },
        title: { type: 'STRING' },
        url: { type: 'STRING' },
        examName: { type: 'STRING' },
        topic: { type: 'STRING' },
        difficulty: { type: 'STRING' },
        batch: { type: 'STRING' }
      },
      required: ['slugOrId', 'linkIdentifier']
    }
  },
  {
    name: 'delete_oa_link',
    description: 'Delete a single OA question link from a company hub.',
    parameters: {
      type: 'OBJECT',
      properties: { slugOrId: { type: 'STRING' }, linkIdentifier: { type: 'STRING' } },
      required: ['slugOrId', 'linkIdentifier']
    }
  },
  {
    name: 'delete_oa_hub',
    description: 'Delete an entire OA company hub.',
    parameters: {
      type: 'OBJECT',
      properties: { slugOrId: { type: 'STRING' } },
      required: ['slugOrId']
    }
  },
  {
    name: 'list_experiences',
    description: 'List Company Interview Experience hubs.',
    parameters: { type: 'OBJECT', properties: { search: { type: 'STRING' } } }
  },
  {
    name: 'get_experience_hub',
    description: 'Inspect all interview experience links and tags (role, verdict, offerType, batch, source) inside a hub.',
    parameters: {
      type: 'OBJECT',
      properties: { slugOrId: { type: 'STRING' } },
      required: ['slugOrId']
    }
  },
  {
    name: 'upsert_experience',
    description: 'Create or update Interview Experience links for a company. Always analyze the link first to pass accurate offerType (On-Campus/Off-Campus/Referral), verdict, role, and batch.',
    parameters: {
      type: 'OBJECT',
      properties: {
        company: { type: 'STRING' },
        summary: { type: 'STRING' },
        logoUrl: { type: 'STRING' },
        updateExisting: { type: 'BOOLEAN' },
        links: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              title: { type: 'STRING' },
              url: { type: 'STRING' },
              role: { type: 'STRING' },
              verdict: { type: 'STRING' },
              offerType: { type: 'STRING' },
              batch: { type: 'STRING' }
            },
            required: ['title', 'url']
          }
        }
      },
      required: ['company', 'links']
    }
  },
  {
    name: 'update_experience_link',
    description: 'Update tags/metadata of an existing interview experience link in place by _id, url, or title.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING' },
        linkIdentifier: { type: 'STRING' },
        title: { type: 'STRING' },
        role: { type: 'STRING' },
        verdict: { type: 'STRING' },
        offerType: { type: 'STRING' },
        batch: { type: 'STRING' },
        source: { type: 'STRING' },
        status: { type: 'STRING' }
      },
      required: ['slugOrId', 'linkIdentifier']
    }
  },
  {
    name: 'bulk_update_experiences',
    description: 'Update multiple existing interview experience links in one call.',
    parameters: {
      type: 'OBJECT',
      properties: {
        updates: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              slugOrId: { type: 'STRING' },
              linkIdentifier: { type: 'STRING' },
              title: { type: 'STRING' },
              role: { type: 'STRING' },
              verdict: { type: 'STRING' },
              offerType: { type: 'STRING' },
              batch: { type: 'STRING' },
              source: { type: 'STRING' }
            },
            required: ['slugOrId', 'linkIdentifier']
          }
        }
      },
      required: ['updates']
    }
  },
  {
    name: 'analyze_and_update_experience_links',
    description: 'Fetch article body of stored Interview Experience links in batches and accurately update offerType, verdict, batch, role, and source with matched evidence quotes.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING' },
        offset: { type: 'INTEGER' },
        limit: { type: 'INTEGER' },
        dryRun: { type: 'BOOLEAN' },
        fetchPages: { type: 'BOOLEAN' }
      }
    }
  },
  {
    name: 'delete_experience_link',
    description: 'Delete a single interview experience link from a company hub.',
    parameters: {
      type: 'OBJECT',
      properties: { slugOrId: { type: 'STRING' }, linkIdentifier: { type: 'STRING' } },
      required: ['slugOrId', 'linkIdentifier']
    }
  },
  {
    name: 'clear_all_experience_links',
    description: 'Remove all interview experience links from every company hub while keeping company cards.',
    parameters: { type: 'OBJECT', properties: {} }
  },
  {
    name: 'delete_experience',
    description: 'Delete an entire Company Interview Experience hub.',
    parameters: {
      type: 'OBJECT',
      properties: { slugOrId: { type: 'STRING' } },
      required: ['slugOrId']
    }
  },
  {
    name: 'github_list_files',
    description: 'List files and folders inside the TechUpdates GitHub repository.',
    parameters: { type: 'OBJECT', properties: { path: { type: 'STRING' } } }
  },
  {
    name: 'github_read_file',
    description: 'Read a file from the TechUpdates GitHub repository (up to 28,000 chars).',
    parameters: {
      type: 'OBJECT',
      properties: { path: { type: 'STRING' } },
      required: ['path']
    }
  },
  {
    name: 'github_commit_file',
    description: 'Create or update a complete file in the TechUpdates GitHub repository (triggers live deploy).',
    parameters: {
      type: 'OBJECT',
      properties: {
        path: { type: 'STRING' },
        content: { type: 'STRING' },
        commitMessage: { type: 'STRING' }
      },
      required: ['path', 'content', 'commitMessage']
    }
  },
  {
    name: 'github_delete_file',
    description: 'Delete a file from the TechUpdates GitHub repository.',
    parameters: {
      type: 'OBJECT',
      properties: { path: { type: 'STRING' }, commitMessage: { type: 'STRING' } },
      required: ['path', 'commitMessage']
    }
  }
];

const WRITE_TOOLS = new Set([
  'update_company_logo',
  'create_job',
  'update_job',
  'delete_job',
  'create_prep_category',
  'update_prep_category',
  'delete_prep_category',
  'create_prep_item',
  'update_prep_item',
  'append_prep_problems',
  'delete_prep_problem',
  'delete_prep_item',
  'upsert_oa_hub',
  'update_oa_link',
  'delete_oa_link',
  'delete_oa_hub',
  'upsert_experience',
  'update_experience_link',
  'bulk_update_experiences',
  'analyze_and_update_experience_links',
  'delete_experience_link',
  'clear_all_experience_links',
  'delete_experience',
  'github_commit_file',
  'github_delete_file'
]);

const toJsonSchema = (schema) => {
  if (!schema || typeof schema !== 'object') return schema;
  const out = {};
  for (const [k, v] of Object.entries(schema)) {
    if (k === 'type' && typeof v === 'string') {
      out[k] = v.toLowerCase();
    } else if (k === 'properties' && v && typeof v === 'object') {
      out.properties = {};
      for (const [pk, pv] of Object.entries(v)) out.properties[pk] = toJsonSchema(pv);
    } else if (k === 'items' && v && typeof v === 'object') {
      out.items = toJsonSchema(v);
    } else {
      out[k] = v;
    }
  }
  return out;
};

const OPENAI_TOOLS = TOOL_DECLARATIONS.map((t) => ({
  type: 'function',
  function: {
    name: t.name,
    description: t.description,
    parameters: toJsonSchema(t.parameters)
  }
}));

const COMPACT_OPENAI_TOOLS = TOOL_DECLARATIONS.map((t) => ({
  type: 'function',
  function: {
    name: t.name,
    description: t.description.slice(0, 90),
    parameters: toJsonSchema(t.parameters)
  }
}));

// ---------------- TOOL EXECUTOR ----------------

const findBySlugOrId = async (Model, slugOrId, lean = false) => {
  const key = String(slugOrId || '').trim();
  if (!key) return null;
  const query = mongoose.Types.ObjectId.isValid(key) ? { _id: key } : { slug: key.toLowerCase() };
  const q = Model.findOne(query);
  return lean ? q.lean() : q;
};

const matchLink = (link, target) =>
  String(link._id || '').toLowerCase() === target ||
  String(link.url || '').toLowerCase().trim() === target ||
  String(link.title || '').toLowerCase().trim() === target;

const executeTool = async (name, args = {}, { allowCodeEdits = false } = {}) => {
  switch (name) {
    case 'get_site_stats': {
      const [jobs, categories, prepItems, oaHubs, experiences] = await Promise.all([
        Job.countDocuments(),
        PrepCategory.countDocuments(),
        PrepItem.countDocuments(),
        OAQuestion.countDocuments(),
        InterviewExperience.countDocuments()
      ]);
      return { jobs, categories, prepItems, oaHubs, experiences };
    }

    case 'fetch_webpage_text':
      return fetchWebpageText(args.url, args.maxChars || 5500, 10000, Boolean(args.articleOnly));

    case 'update_company_logo': {
      const company = String(args.company || '').trim();
      if (!company) return { error: 'company is required.' };
      const nextLogo =
        String(args.logoUrl || '').trim() || (await resolveLogo(company, args.referenceUrl || ''));
      if (!nextLogo) return { error: 'Could not resolve a logo URL.' };
      const rx = new RegExp(`^${company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
      const [jobsRes, prepRes, oaRes, expRes] = await Promise.all([
        Job.updateMany({ company: rx }, { $set: { logoUrl: nextLogo } }),
        PrepItem.updateMany({ companyName: rx }, { $set: { logoUrl: nextLogo } }),
        OAQuestion.updateMany({ company: rx }, { $set: { logoUrl: nextLogo } }),
        InterviewExperience.updateMany({ company: rx }, { $set: { logoUrl: nextLogo } })
      ]);
      const matched = {
        jobs: jobsRes.matchedCount || 0,
        prepSheets: prepRes.matchedCount || 0,
        oaHubs: oaRes.matchedCount || 0,
        experiences: expRes.matchedCount || 0
      };
      const updated = {
        jobs: jobsRes.modifiedCount || 0,
        prepSheets: prepRes.modifiedCount || 0,
        oaHubs: oaRes.modifiedCount || 0,
        experiences: expRes.modifiedCount || 0
      };
      const totalModified = updated.jobs + updated.prepSheets + updated.oaHubs + updated.experiences;
      return { success: true, company, logoUrl: nextLogo, matched, updated, totalModified, noChange: totalModified === 0 };
    }

    case 'list_jobs': {
      const q = String(args.search || '').trim();
      const limit = Math.min(Math.max(Number(args.limit) || 15, 1), 40);
      const filter = q
        ? { $or: [{ company: { $regex: q, $options: 'i' } }, { title: { $regex: q, $options: 'i' } }] }
        : {};
      const jobs = await Job.find(filter)
        .select('_id title company location applyLink logoUrl createdAt')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();
      return { count: jobs.length, jobs };
    }

    case 'get_job': {
      if (!mongoose.Types.ObjectId.isValid(args.id)) return { error: 'Invalid job ID.' };
      const job = await Job.findById(args.id).lean();
      return job ? { job } : { error: 'Job not found.' };
    }

    case 'create_job': {
      const title = String(args.title || '').trim();
      const company = String(args.company || '').trim();
      const location = String(args.location || 'India').trim();
      const applyLink = String(args.applyLink || '').trim();
      const content = String(args.content || '').trim();
      if (!title || !company || !applyLink) return { error: 'title, company, and applyLink are required.' };
      const logoUrl = String(args.logoUrl || '').trim() || (await resolveLogo(company, applyLink));
      const created = await Job.create({ title, company, location, applyLink, content, logoUrl });
      return {
        success: true,
        id: String(created._id),
        title: created.title,
        company: created.company,
        logoUrl: created.logoUrl,
        url: `/job/${toSlug(`${company} ${title}`)}-${created._id}`
      };
    }

    case 'update_job': {
      if (!mongoose.Types.ObjectId.isValid(args.id)) return { error: 'Invalid job ID.' };
      const existing = await Job.findById(args.id);
      if (!existing) return { error: 'Job not found.' };
      const changed = [];
      ['title', 'company', 'location', 'applyLink', 'content', 'logoUrl'].forEach((k) => {
        if (args[k] !== undefined && String(args[k]).trim() !== String(existing[k] || '').trim()) {
          existing[k] = String(args[k]).trim();
          changed.push(k);
        }
      });
      if (args.refreshLogo) {
        const nextLogo = await resolveLogo(existing.company, existing.applyLink);
        if (nextLogo !== existing.logoUrl) {
          existing.logoUrl = nextLogo;
          changed.push('logoUrl');
        }
      }
      if (changed.length) await existing.save();
      return {
        success: true,
        id: String(existing._id),
        title: existing.title,
        changedFields: changed,
        noChange: changed.length === 0
      };
    }

    case 'delete_job': {
      if (!mongoose.Types.ObjectId.isValid(args.id)) return { error: 'Invalid job ID.' };
      const deleted = await Job.findByIdAndDelete(args.id).lean();
      return deleted ? { success: true, deletedTitle: deleted.title } : { error: 'Job not found.' };
    }

    case 'list_prep_categories': {
      const cats = await PrepCategory.find().sort({ order: 1, createdAt: 1 }).lean();
      return {
        count: cats.length,
        categories: cats.map((c) => ({ id: String(c._id), name: c.name, slug: c.slug, group: c.group }))
      };
    }

    case 'create_prep_category': {
      const name = String(args.name || '').trim();
      if (!name) return { error: 'Category name is required.' };
      const slug = toSlug(name);
      if (await PrepCategory.findOne({ slug }).lean()) return { error: `Category "${name}" already exists.` };
      const group = ['Sheets', 'Core CS & AI', 'Other'].includes(args.group) ? args.group : 'Sheets';
      const count = await PrepCategory.countDocuments();
      const created = await PrepCategory.create({
        name,
        slug,
        group,
        order: count + 1,
        h1: String(args.h1 || '').trim(),
        intro: String(args.intro || '').trim()
      });
      return { success: true, id: String(created._id), slug: created.slug };
    }

    case 'update_prep_category': {
      const cat = await findBySlugOrId(PrepCategory, args.slugOrId);
      if (!cat) return { error: 'Category not found.' };
      if (args.name) cat.name = String(args.name).trim();
      if (args.group && ['Sheets', 'Core CS & AI', 'Other'].includes(args.group)) cat.group = args.group;
      if (args.h1 !== undefined) cat.h1 = String(args.h1).trim();
      if (args.intro !== undefined) cat.intro = String(args.intro).trim();
      await cat.save();
      return { success: true, slug: cat.slug };
    }

    case 'delete_prep_category': {
      const key = String(args.slugOrId || '').trim();
      const query = mongoose.Types.ObjectId.isValid(key) ? { _id: key } : { slug: key.toLowerCase() };
      const deleted = await PrepCategory.findOneAndDelete(query).lean();
      return deleted ? { success: true, deletedSlug: deleted.slug } : { error: 'Category not found.' };
    }

    case 'list_prep_items': {
      const filter = {};
      if (args.category) filter.category = String(args.category).toLowerCase();
      if (args.search) {
        filter.$or = [
          { title: { $regex: String(args.search), $options: 'i' } },
          { companyName: { $regex: String(args.search), $options: 'i' } }
        ];
      }
      const items = await PrepItem.find(filter)
        .select('_id title slug category companyName itemType problems.pid')
        .sort({ createdAt: -1 })
        .limit(40)
        .lean();
      return {
        count: items.length,
        items: items.map((i) => ({
          id: String(i._id),
          title: i.title,
          slug: i.slug,
          category: i.category,
          problemCount: Array.isArray(i.problems) ? i.problems.length : 0
        }))
      };
    }

    case 'get_prep_item': {
      const item = await findBySlugOrId(PrepItem, args.slugOrId, true);
      if (!item) return { error: 'Prep item not found.' };
      return {
        id: String(item._id),
        title: item.title,
        slug: item.slug,
        category: item.category,
        companyName: item.companyName,
        logoUrl: item.logoUrl,
        summary: item.summary,
        contentPreview: String(item.content || '').slice(0, 1500),
        problemCount: Array.isArray(item.problems) ? item.problems.length : 0,
        problems: (item.problems || []).slice(0, 80).map((p) => ({
          pid: p.pid,
          title: p.title,
          difficulty: p.difficulty,
          topic: p.topic,
          link: p.link
        }))
      };
    }

    case 'create_prep_item': {
      const title = String(args.title || '').trim();
      const category = String(args.category || '').trim().toLowerCase();
      const slug = toSlug(title);
      if (!title || !category || !slug) return { error: 'title and category are required.' };
      if (await PrepItem.findOne({ slug }).lean()) return { error: `Prep item "${slug}" already exists.` };
      const companyName = String(args.companyName || '').trim();
      const problems = Array.isArray(args.problems)
        ? args.problems
            .filter((p) => p && p.title)
            .map((p, idx) => ({
              pid: `${slug}-${toSlug(p.title) || idx + 1}`,
              title: String(p.title).trim(),
              topic: String(p.topic || 'General').trim(),
              topics: [String(p.topic || 'General').trim()],
              difficulty: ['Easy', 'Medium', 'Hard'].includes(p.difficulty) ? p.difficulty : 'Medium',
              link: String(p.link || '').trim()
            }))
        : [];
      const logoUrl = String(args.logoUrl || '').trim() || (companyName ? await resolveLogo(companyName) : '');
      const created = await PrepItem.create({
        title,
        slug,
        category,
        itemType: problems.length ? 'sheet' : 'guide',
        companyName,
        logoUrl,
        summary: String(args.summary || `Curated ${title} on TechUpdates.`).trim(),
        content: String(args.content || ''),
        problems,
        order: 100
      });
      return { success: true, id: String(created._id), slug: created.slug, url: `/prep/${created.slug}` };
    }

    case 'update_prep_item': {
      const item = await findBySlugOrId(PrepItem, args.slugOrId);
      if (!item) return { error: 'Prep item not found.' };
      ['title', 'category', 'companyName', 'summary', 'content', 'logoUrl'].forEach((k) => {
        if (args[k] !== undefined) item[k] = String(args[k]);
      });
      if (args.refreshLogo && item.companyName) item.logoUrl = await resolveLogo(item.companyName);
      await item.save();
      return { success: true, slug: item.slug };
    }

    case 'append_prep_problems': {
      const item = await findBySlugOrId(PrepItem, args.slugOrId);
      if (!item) return { error: 'Prep sheet not found.' };
      const incoming = Array.isArray(args.problems) ? args.problems.filter((p) => p && p.title) : [];
      if (!incoming.length) return { error: 'Provide at least one problem.' };
      const seenTitles = new Set((item.problems || []).map((p) => String(p.title || '').toLowerCase().trim()));
      const seenLinks = new Set(
        (item.problems || []).map((p) => String(p.link || '').toLowerCase().trim()).filter(Boolean)
      );
      let added = 0;
      let skipped = 0;
      incoming.forEach((p, idx) => {
        const cleanTitle = String(p.title).trim();
        const cleanLink = String(p.link || '').trim();
        if (seenTitles.has(cleanTitle.toLowerCase()) || (cleanLink && seenLinks.has(cleanLink.toLowerCase()))) {
          skipped += 1;
          return;
        }
        const topic = String(p.topic || 'General').trim();
        item.problems.push({
          pid: `${item.slug}-${toSlug(cleanTitle) || Date.now() + idx}`,
          title: cleanTitle,
          topic,
          topics: [topic],
          family: p.family ? String(p.family).trim() : undefined,
          subtopic: p.subtopic ? String(p.subtopic).trim() : undefined,
          difficulty: ['Easy', 'Medium', 'Hard'].includes(p.difficulty) ? p.difficulty : 'Medium',
          link: cleanLink
        });
        seenTitles.add(cleanTitle.toLowerCase());
        if (cleanLink) seenLinks.add(cleanLink.toLowerCase());
        added += 1;
      });
      if (added > 0) {
        item.itemType = 'sheet';
        await item.save();
      }
      return {
        success: true,
        slug: item.slug,
        added,
        skipped,
        totalProblems: item.problems.length,
        url: `/prep/${item.slug}`,
        noChange: added === 0
      };
    }

    case 'delete_prep_problem': {
      const item = await findBySlugOrId(PrepItem, args.slugOrId);
      if (!item) return { error: 'Prep sheet not found.' };
      const target = String(args.pidOrTitle || '').trim().toLowerCase();
      const before = item.problems.length;
      item.problems = item.problems.filter(
        (p) =>
          String(p.pid || '').toLowerCase() !== target &&
          String(p.title || '').toLowerCase().trim() !== target
      );
      const removed = before - item.problems.length;
      if (!removed) return { error: `No problem matched "${args.pidOrTitle}".` };
      await item.save();
      return { success: true, slug: item.slug, removed, remainingProblems: item.problems.length };
    }

    case 'delete_prep_item': {
      const key = String(args.slugOrId || '').trim();
      const query = mongoose.Types.ObjectId.isValid(key) ? { _id: key } : { slug: key.toLowerCase() };
      const deleted = await PrepItem.findOneAndDelete(query).lean();
      return deleted ? { success: true, deletedSlug: deleted.slug } : { error: 'Prep item not found.' };
    }

    case 'list_oa_hubs': {
      const q = String(args.search || '').trim();
      const filter = q ? { company: { $regex: q, $options: 'i' } } : {};
      const items = await OAQuestion.find(filter)
        .select('_id company slug links')
        .sort({ company: 1 })
        .limit(40)
        .lean();
      return {
        count: items.length,
        hubs: items.map((o) => ({
          id: String(o._id),
          company: o.company,
          slug: o.slug,
          questionCount: (o.links || []).length
        }))
      };
    }

    case 'get_oa_hub': {
      const hub = await findBySlugOrId(OAQuestion, args.slugOrId, true);
      if (!hub) return { error: 'OA hub not found.' };
      return {
        id: String(hub._id),
        company: hub.company,
        slug: hub.slug,
        logoUrl: hub.logoUrl,
        links: (hub.links || []).map((l) => ({
          id: String(l._id),
          title: l.title,
          url: l.url,
          examName: l.examName,
          difficulty: l.difficulty,
          topic: l.topic,
          batch: l.batch,
          source: l.source
        }))
      };
    }

    case 'upsert_oa_hub': {
      const company = String(args.company || '').trim();
      const cleanLinks = (Array.isArray(args.links) ? args.links : [])
        .filter((l) => l && l.url && /^https?:\/\//i.test(String(l.url).trim()))
        .map((l) => ({
          title: String(l.title || 'OA Coding Problem').trim().slice(0, 200),
          url: String(l.url).trim().slice(0, 500),
          source: detectSource(l.url),
          examName: String(l.examName || 'Online Assessment').trim(),
          topic: String(l.topic || 'DSA').trim(),
          difficulty: ['Easy', 'Medium', 'Hard'].includes(l.difficulty) ? l.difficulty : 'Medium',
          batch: String(l.batch || '2026 / 2027').trim()
        }));
      if (!company || !cleanLinks.length) return { error: 'company and at least one valid link are required.' };
      const slug = `${toSlug(company)}-oa-questions`;
      const existing = await OAQuestion.findOne({ slug });
      if (existing) {
        const seen = new Set(existing.links.map((x) => x.url.toLowerCase()));
        let added = 0;
        let skipped = 0;
        cleanLinks.forEach((nl) => {
          if (!seen.has(nl.url.toLowerCase())) {
            existing.links.push(nl);
            seen.add(nl.url.toLowerCase());
            added += 1;
          } else {
            skipped += 1;
          }
        });
        let metaChanged = false;
        if (args.logoUrl && args.logoUrl !== existing.logoUrl) {
          existing.logoUrl = String(args.logoUrl).trim();
          metaChanged = true;
        } else if (!existing.logoUrl) {
          existing.logoUrl = await resolveLogo(company);
          metaChanged = true;
        }
        if (added > 0 || metaChanged) await existing.save();
        return {
          success: true,
          slug,
          added,
          updated: 0,
          skipped,
          total: existing.links.length,
          url: `/oa/${slug}`,
          noChange: added === 0 && !metaChanged
        };
      }
      const logoUrl = String(args.logoUrl || '').trim() || (await resolveLogo(company));
      const created = await OAQuestion.create({
        company,
        slug,
        title: `${company} Online Assessment (OA) Questions`,
        summary: String(args.summary || `Curated ${company} OA coding questions.`).trim(),
        logoUrl,
        links: cleanLinks
      });
      return {
        success: true,
        slug: created.slug,
        added: cleanLinks.length,
        updated: 0,
        skipped: 0,
        total: cleanLinks.length,
        url: `/oa/${created.slug}`
      };
    }

    case 'update_oa_link': {
      const hub = await findBySlugOrId(OAQuestion, args.slugOrId);
      if (!hub) return { error: 'OA hub not found.' };
      const target = String(args.linkIdentifier || '').trim().toLowerCase();
      const link = (hub.links || []).find((l) => matchLink(l, target));
      if (!link) return { error: `No OA link matched "${args.linkIdentifier}".` };
      const changed = [];
      ['title', 'url', 'examName', 'topic', 'difficulty', 'batch'].forEach((k) => {
        if (args[k] !== undefined && String(args[k]).trim() !== String(link[k] || '').trim()) {
          link[k] = String(args[k]).trim();
          changed.push(k);
        }
      });
      if (args.url !== undefined) link.source = detectSource(link.url);
      if (changed.length) {
        hub.markModified('links');
        await hub.save();
      }
      return { success: true, slug: hub.slug, updated: changed.length > 0, changedFields: changed, noChange: changed.length === 0 };
    }

    case 'delete_oa_link': {
      const hub = await findBySlugOrId(OAQuestion, args.slugOrId);
      if (!hub) return { error: 'OA hub not found.' };
      const target = String(args.linkIdentifier || '').trim().toLowerCase();
      const before = hub.links.length;
      hub.links = hub.links.filter((l) => !matchLink(l, target));
      const removed = before - hub.links.length;
      if (!removed) return { error: `No OA link matched "${args.linkIdentifier}".` };
      await hub.save();
      return { success: true, slug: hub.slug, removed, remainingLinks: hub.links.length };
    }

    case 'delete_oa_hub': {
      const key = String(args.slugOrId || '').trim();
      const query = mongoose.Types.ObjectId.isValid(key) ? { _id: key } : { slug: key.toLowerCase() };
      const deleted = await OAQuestion.findOneAndDelete(query).lean();
      return deleted ? { success: true, deletedSlug: deleted.slug } : { error: 'OA hub not found.' };
    }

    case 'list_experiences': {
      const q = String(args.search || '').trim();
      const filter = q ? { company: { $regex: q, $options: 'i' } } : {};
      const items = await InterviewExperience.find(filter)
        .select('_id company slug links')
        .sort({ company: 1 })
        .limit(60)
        .lean();
      return {
        count: items.length,
        hubs: items.map((e) => ({
          id: String(e._id),
          company: e.company,
          slug: e.slug,
          count: (e.links || []).length
        }))
      };
    }

    case 'get_experience_hub': {
      const hub = await findBySlugOrId(InterviewExperience, args.slugOrId, true);
      if (!hub) return { error: 'Experience hub not found.' };
      return {
        id: String(hub._id),
        company: hub.company,
        slug: hub.slug,
        logoUrl: hub.logoUrl,
        links: (hub.links || []).map((l) => ({
          id: String(l._id),
          title: l.title,
          url: l.url,
          role: l.role,
          verdict: l.verdict,
          offerType: l.offerType,
          batch: l.batch,
          source: l.source,
          status: l.status
        }))
      };
    }

    case 'upsert_experience': {
      const company = String(args.company || '').trim();
      const updateExisting = args.updateExisting !== false;
      const offerEnum = getEnumValues(InterviewExperience, 'links.offerType', ['Off-Campus', 'On-Campus', 'Referral']);
      const verdictEnum = getEnumValues(InterviewExperience, 'links.verdict', ['Selected', 'Rejected', 'Pending']);
      const rawLinks = (Array.isArray(args.links) ? args.links : []).filter(
        (l) => l && l.url && /^https?:\/\//i.test(String(l.url).trim())
      );
      if (!company || !rawLinks.length) return { error: 'company and at least one valid link are required.' };

      const needsOfferReview = [];
      const cleanLinks = rawLinks.map((l) => {
        const cleanUrl = String(l.url).trim().slice(0, 500);
        const cleanTitle = String(l.title || `${company} Interview Experience`).trim().slice(0, 220);
        const explicitOffer = normalizeOfferType(l.offerType);
        const guessed = analyzeExperienceSignals({ url: cleanUrl, title: cleanTitle, fetchFailed: true });
        const resolvedOffer =
          (explicitOffer && offerEnum.includes(explicitOffer) ? explicitOffer : null) ||
          (guessed.offerType && offerEnum.includes(guessed.offerType) ? guessed.offerType : null);
        if (!resolvedOffer) needsOfferReview.push(cleanUrl);

        const explicitVerdict = normalizeVerdict(l.verdict);
        const resolvedVerdict =
          (explicitVerdict && verdictEnum.includes(explicitVerdict) ? explicitVerdict : null) ||
          (guessed.verdict && verdictEnum.includes(guessed.verdict) ? guessed.verdict : verdictEnum[0]);

        return {
          title: cleanTitle,
          url: cleanUrl,
          role: String(l.role || guessed.role || 'SDE / Intern').trim().slice(0, 100),
          verdict: resolvedVerdict,
          offerType: resolvedOffer || (offerEnum.includes('Off-Campus') ? 'Off-Campus' : offerEnum[0]),
          offerTypeExplicit: Boolean(resolvedOffer),
          batch: String(l.batch || guessed.batch || '2026').trim().slice(0, 40),
          source: detectSource(cleanUrl),
          status: 'published',
          _hasExplicitRole: Boolean(l.role),
          _hasExplicitVerdict: Boolean(explicitVerdict),
          _hasExplicitBatch: Boolean(l.batch)
        };
      });

      const slug = `${toSlug(company)}-interview-experiences`;
      const existing = await InterviewExperience.findOne({ slug });
      if (existing) {
        const byUrl = new Map(existing.links.map((x) => [String(x.url || '').toLowerCase().trim(), x]));
        let added = 0;
        let updated = 0;
        let skipped = 0;
        cleanLinks.forEach((nl) => {
          const match = byUrl.get(nl.url.toLowerCase());
          const payload = {
            title: nl.title,
            url: nl.url,
            role: nl.role,
            verdict: nl.verdict,
            offerType: nl.offerType,
            batch: nl.batch,
            source: nl.source,
            status: nl.status
          };
          if (!match) {
            existing.links.push(payload);
            byUrl.set(nl.url.toLowerCase(), existing.links[existing.links.length - 1]);
            added += 1;
          } else if (updateExisting) {
            let changed = false;
            if (nl.offerTypeExplicit && match.offerType !== nl.offerType) {
              match.offerType = nl.offerType;
              changed = true;
            }
            if (nl._hasExplicitRole && match.role !== nl.role) {
              match.role = nl.role;
              changed = true;
            }
            if (nl._hasExplicitVerdict && match.verdict !== nl.verdict) {
              match.verdict = nl.verdict;
              changed = true;
            }
            if (nl._hasExplicitBatch && match.batch !== nl.batch) {
              match.batch = nl.batch;
              changed = true;
            }
            if (match.source !== nl.source) {
              match.source = nl.source;
              changed = true;
            }
            if (changed) updated += 1;
            else skipped += 1;
          } else {
            skipped += 1;
          }
        });
        let metaChanged = false;
        if (args.logoUrl && args.logoUrl !== existing.logoUrl) {
          existing.logoUrl = String(args.logoUrl).trim();
          metaChanged = true;
        } else if (!existing.logoUrl) {
          existing.logoUrl = await resolveLogo(company);
          metaChanged = true;
        }
        if (added > 0 || updated > 0 || metaChanged) {
          existing.markModified('links');
          await existing.save();
        }
        return {
          success: true,
          slug,
          added,
          updated,
          skipped,
          total: existing.links.length,
          needsOfferReview: needsOfferReview.slice(0, 10),
          url: `/experiences/${slug}`,
          noChange: added === 0 && updated === 0 && !metaChanged
        };
      }

      const logoUrl = String(args.logoUrl || '').trim() || (await resolveLogo(company));
      const docs = cleanLinks.map(
        ({ offerTypeExplicit, _hasExplicitRole, _hasExplicitVerdict, _hasExplicitBatch, ...rest }) => rest
      );
      const created = await InterviewExperience.create({
        company,
        slug,
        title: `${company} Interview Experiences`,
        summary: String(args.summary || `Curated ${company} interview experiences.`).trim(),
        logoUrl,
        links: docs
      });
      return {
        success: true,
        slug: created.slug,
        added: docs.length,
        updated: 0,
        skipped: 0,
        total: docs.length,
        needsOfferReview: needsOfferReview.slice(0, 10),
        url: `/experiences/${created.slug}`
      };
    }

    case 'update_experience_link': {
      const hub = await findBySlugOrId(InterviewExperience, args.slugOrId);
      if (!hub) return { error: 'Experience hub not found.' };
      const target = String(args.linkIdentifier || '').trim().toLowerCase();
      const link = (hub.links || []).find((l) => matchLink(l, target));
      if (!link) return { error: `No experience link matched "${args.linkIdentifier}".` };

      const offerEnum = getEnumValues(InterviewExperience, 'links.offerType', ['Off-Campus', 'On-Campus', 'Referral']);
      const verdictEnum = getEnumValues(InterviewExperience, 'links.verdict', ['Selected', 'Rejected', 'Pending']);
      const before = {
        offerType: link.offerType,
        role: link.role,
        verdict: link.verdict,
        batch: link.batch,
        source: link.source
      };
      const changed = [];

      if (args.title !== undefined && String(args.title).trim() !== String(link.title || '').trim()) {
        link.title = String(args.title).trim().slice(0, 220);
        changed.push('title');
      }
      if (args.role !== undefined && String(args.role).trim() !== String(link.role || '').trim()) {
        link.role = String(args.role).trim().slice(0, 100);
        changed.push('role');
      }
      if (args.batch !== undefined && String(args.batch).trim() !== String(link.batch || '').trim()) {
        link.batch = String(args.batch).trim().slice(0, 40);
        changed.push('batch');
      }
      if (args.source !== undefined && String(args.source).trim() !== String(link.source || '').trim()) {
        link.source = String(args.source).trim();
        changed.push('source');
      }
      if (args.status !== undefined && String(args.status).trim() !== String(link.status || '').trim()) {
        link.status = String(args.status).trim();
        changed.push('status');
      }
      if (args.offerType !== undefined) {
        const norm = normalizeOfferType(args.offerType);
        if (!norm || !offerEnum.includes(norm)) {
          return { error: `Invalid offerType "${args.offerType}". Allowed: ${offerEnum.join(', ')}` };
        }
        if (link.offerType !== norm) {
          link.offerType = norm;
          changed.push('offerType');
        }
      }
      if (args.verdict !== undefined) {
        const norm = normalizeVerdict(args.verdict);
        if (!norm || !verdictEnum.includes(norm)) {
          return { error: `Invalid verdict "${args.verdict}". Allowed: ${verdictEnum.join(', ')}` };
        }
        if (link.verdict !== norm) {
          link.verdict = norm;
          changed.push('verdict');
        }
      }

      if (changed.length) {
        hub.markModified('links');
        await hub.save();
      }
      return {
        success: true,
        slug: hub.slug,
        title: link.title,
        updated: changed.length > 0,
        changedFields: changed,
        before,
        after: {
          offerType: link.offerType,
          role: link.role,
          verdict: link.verdict,
          batch: link.batch,
          source: link.source
        },
        noChange: changed.length === 0
      };
    }

    case 'bulk_update_experiences': {
      const updates = Array.isArray(args.updates) ? args.updates : [];
      if (!updates.length) return { error: 'Provide at least one update item.' };
      const offerEnum = getEnumValues(InterviewExperience, 'links.offerType', ['Off-Campus', 'On-Campus', 'Referral']);
      const verdictEnum = getEnumValues(InterviewExperience, 'links.verdict', ['Selected', 'Rejected', 'Pending']);
      const hubCache = new Map();
      const dirtyHubs = new Set();
      let updated = 0;
      let unchanged = 0;
      let notFound = 0;
      const errors = [];

      for (const u of updates) {
        const hubKey = String(u.slugOrId || '').trim();
        let hub = hubCache.get(hubKey);
        if (hub === undefined) {
          hub = await findBySlugOrId(InterviewExperience, hubKey);
          hubCache.set(hubKey, hub || null);
        }
        if (!hub) {
          notFound += 1;
          errors.push(`Hub not found: ${hubKey}`);
          continue;
        }
        const target = String(u.linkIdentifier || '').trim().toLowerCase();
        const link = (hub.links || []).find((l) => matchLink(l, target));
        if (!link) {
          notFound += 1;
          errors.push(`Link not found in ${hub.slug}: ${u.linkIdentifier}`);
          continue;
        }
        let changed = false;
        if (u.title !== undefined && String(u.title).trim() !== String(link.title || '').trim()) {
          link.title = String(u.title).trim().slice(0, 220);
          changed = true;
        }
        if (u.role !== undefined && String(u.role).trim() !== String(link.role || '').trim()) {
          link.role = String(u.role).trim().slice(0, 100);
          changed = true;
        }
        if (u.batch !== undefined && String(u.batch).trim() !== String(link.batch || '').trim()) {
          link.batch = String(u.batch).trim().slice(0, 40);
          changed = true;
        }
        if (u.source !== undefined && String(u.source).trim() !== String(link.source || '').trim()) {
          link.source = String(u.source).trim();
          changed = true;
        }
        if (u.offerType !== undefined) {
          const norm = normalizeOfferType(u.offerType);
          if (norm && offerEnum.includes(norm) && link.offerType !== norm) {
            link.offerType = norm;
            changed = true;
          }
        }
        if (u.verdict !== undefined) {
          const norm = normalizeVerdict(u.verdict);
          if (norm && verdictEnum.includes(norm) && link.verdict !== norm) {
            link.verdict = norm;
            changed = true;
          }
        }
        if (changed) {
          updated += 1;
          dirtyHubs.add(hub);
        } else {
          unchanged += 1;
        }
      }

      for (const hub of dirtyHubs) {
        hub.markModified('links');
        await hub.save();
      }
      return {
        success: true,
        updated,
        unchanged,
        notFound,
        savedHubs: dirtyHubs.size,
        errors: errors.slice(0, 15),
        noChange: updated === 0
      };
    }

    case 'analyze_and_update_experience_links': {
      const dryRun = Boolean(args.dryRun);
      const fetchPages = args.fetchPages !== false;
      const offset = Math.max(Number(args.offset) || 0, 0);
      const limit = Math.min(Math.max(Number(args.limit) || 15, 1), 30);
      const offerEnum = getEnumValues(InterviewExperience, 'links.offerType', ['Off-Campus', 'On-Campus', 'Referral']);
      const verdictEnum = getEnumValues(InterviewExperience, 'links.verdict', ['Selected', 'Rejected', 'Pending']);

      const hubs = args.slugOrId
        ? [await findBySlugOrId(InterviewExperience, args.slugOrId)].filter(Boolean)
        : await InterviewExperience.find({}).sort({ company: 1 });

      if (!hubs.length) return { error: 'No matching experience hubs found.' };

      const flatLinks = [];
      for (const hub of hubs) {
        for (const link of hub.links || []) {
          flatLinks.push({ hub, link });
        }
      }

      const slice = flatLinks.slice(offset, offset + limit);
      const dirtyHubs = new Set();
      let updated = 0;
      let unchanged = 0;
      let skipped = 0;
      let failedFetches = 0;
      const changes = [];
      const skippedList = [];

      const analyzeOne = async ({ hub, link }) => {
        let pageData = { h1: '', pageTitle: '', metaDesc: '', text: '', usedFallbackBody: true };
        let fetchFailed = false;
        if (fetchPages && /^https?:\/\//i.test(String(link.url || ''))) {
          try {
            pageData = await fetchWebpageText(link.url, 12000, 7500, true);
            if (!pageData.ok) fetchFailed = true;
          } catch {
            fetchFailed = true;
          }
        }
        const analysis = analyzeExperienceSignals({
          url: link.url,
          title: link.title,
          h1: pageData.h1,
          pageTitle: pageData.pageTitle,
          metaDesc: pageData.metaDesc,
          text: pageData.text,
          fetchFailed,
          usedFallbackBody: pageData.usedFallbackBody
        });
        return { hub, link, analysis, fetchFailed };
      };

      const CONCURRENCY = 3;
      const results = [];
      for (let i = 0; i < slice.length; i += CONCURRENCY) {
        const chunk = slice.slice(i, i + CONCURRENCY);
        const batchOut = await Promise.all(chunk.map(analyzeOne));
        results.push(...batchOut);
      }

      for (const { hub, link, analysis, fetchFailed } of results) {
        if (fetchFailed) failedFetches += 1;

        const diff = {};
        const evidence = {};

        if (analysis.offerType && offerEnum.includes(analysis.offerType) && link.offerType !== analysis.offerType) {
          diff.offerType = { from: link.offerType, to: analysis.offerType };
          evidence.offerType = `${analysis.offerConfidence} (${analysis.evidence.offerType || 'matched'})`;
          if (!dryRun) link.offerType = analysis.offerType;
        }
        if (analysis.verdict && verdictEnum.includes(analysis.verdict) && link.verdict !== analysis.verdict) {
          diff.verdict = { from: link.verdict, to: analysis.verdict };
          evidence.verdict = analysis.evidence.verdict;
          if (!dryRun) link.verdict = analysis.verdict;
        }
        if (analysis.batch && link.batch !== analysis.batch) {
          diff.batch = { from: link.batch, to: analysis.batch };
          evidence.batch = analysis.evidence.batch;
          if (!dryRun) link.batch = analysis.batch;
        }

        const existingRole = String(link.role || '').trim();
        const isGenericRole =
          !existingRole ||
          /^sde\s*\/\s*intern$/i.test(existingRole) ||
          /^intern$/i.test(existingRole);
        const isMissingInternTag =
          Boolean(analysis.role) &&
          /\bintern\b/i.test(analysis.role) &&
          !/\b(?:intern|co[\s-]?op|summer\s+analyst)\b/i.test(existingRole);

        if (analysis.role && (isGenericRole || isMissingInternTag) && existingRole !== analysis.role) {
          diff.role = { from: existingRole, to: analysis.role };
          evidence.role = analysis.evidence.role;
          if (!dryRun) link.role = analysis.role;
        }
        if (analysis.source && link.source !== analysis.source) {
          diff.source = { from: link.source, to: analysis.source };
          if (!dryRun) link.source = analysis.source;
        }

        if (Object.keys(diff).length > 0) {
          updated += 1;
          dirtyHubs.add(hub);
          if (changes.length < 20) {
            changes.push({
              company: hub.company,
              title: String(link.title || '').slice(0, 75),
              url: link.url,
              diff,
              evidence,
              fetchFailed
            });
          }
        } else if (!analysis.offerType) {
          skipped += 1;
          if (skippedList.length < 15) {
            skippedList.push({
              company: hub.company,
              title: String(link.title || '').slice(0, 70),
              reason: fetchFailed ? 'fetch_blocked_and_ambiguous_url' : 'ambiguous_offer_type'
            });
          }
        } else {
          unchanged += 1;
        }
      }

      if (!dryRun) {
        for (const hub of dirtyHubs) {
          hub.markModified('links');
          await hub.save();
        }
      }

      const nextOffset = offset + slice.length;
      return {
        success: true,
        dryRun,
        totalLinksInScope: flatLinks.length,
        analyzed: slice.length,
        offset,
        nextOffset: nextOffset < flatLinks.length ? nextOffset : null,
        updated,
        unchanged,
        skipped,
        failedFetches,
        savedHubs: dryRun ? 0 : dirtyHubs.size,
        changes,
        changesTruncated: updated > changes.length,
        skippedSample: skippedList
      };
    }

    case 'delete_experience_link': {
      const hub = await findBySlugOrId(InterviewExperience, args.slugOrId);
      if (!hub) return { error: 'Experience hub not found.' };
      const target = String(args.linkIdentifier || '').trim().toLowerCase();
      const before = hub.links.length;
      hub.links = hub.links.filter((l) => !matchLink(l, target));
      const removed = before - hub.links.length;
      if (!removed) return { error: `No experience link matched "${args.linkIdentifier}".` };
      await hub.save();
      return { success: true, slug: hub.slug, removed, remainingLinks: hub.links.length };
    }

    case 'clear_all_experience_links': {
      const result = await InterviewExperience.updateMany({}, { $set: { links: [] } });
      return {
        success: true,
        companiesKept: result.matchedCount || 0,
        companiesCleared: result.modifiedCount || 0,
        noChange: (result.modifiedCount || 0) === 0
      };
    }

    case 'delete_experience': {
      const key = String(args.slugOrId || '').trim();
      const query = mongoose.Types.ObjectId.isValid(key) ? { _id: key } : { slug: key.toLowerCase() };
      const deleted = await InterviewExperience.findOneAndDelete(query).lean();
      return deleted ? { success: true, deletedSlug: deleted.slug } : { error: 'Experience hub not found.' };
    }

    case 'github_list_files': {
      const dir = sanitizeRepoPath(args.path || '');
      const entries = await ghFetch(`/contents${dir ? `/${dir}` : ''}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
      const list = Array.isArray(entries) ? entries : [entries];
      return {
        repo: GITHUB_REPO,
        branch: GITHUB_BRANCH,
        count: list.length,
        files: list.map((f) => ({ name: f.name, path: f.path, type: f.type, size: f.size }))
      };
    }

    case 'github_read_file': {
      const filePath = sanitizeRepoPath(args.path);
      if (!filePath) return { error: 'path is required.' };
      const data = await ghFetch(`/contents/${filePath}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
      const decoded = data.content ? Buffer.from(data.content, 'base64').toString('utf8') : '';
      const limit = 28000;
      return {
        path: data.path,
        sha: data.sha,
        totalChars: decoded.length,
        truncated: decoded.length > limit,
        content: decoded.slice(0, limit)
      };
    }

    case 'github_commit_file': {
      if (!allowCodeEdits) return { error: 'Code edits are locked. Enable "GitHub Edits" first.' };
      const filePath = sanitizeRepoPath(args.path);
      const content = String(args.content || '');
      const commitMessage = String(args.commitMessage || `Update ${filePath} via Admin AI Agent`).trim();
      if (!filePath || !content.trim()) return { error: 'path and non-empty complete content are required.' };
      let existingSha;
      try {
        const existing = await ghFetch(`/contents/${filePath}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
        existingSha = existing.sha;
      } catch (err) {
        if (err.status !== 404) throw err;
      }
      const payload = {
        message: commitMessage,
        content: Buffer.from(content, 'utf8').toString('base64'),
        branch: GITHUB_BRANCH
      };
      if (existingSha) payload.sha = existingSha;
      const result = await ghFetch(`/contents/${filePath}`, { method: 'PUT', body: JSON.stringify(payload) });
      return {
        success: true,
        path: filePath,
        sizeBytes: Buffer.byteLength(content, 'utf8'),
        commitSha: result.commit?.sha || '',
        commitUrl: result.commit?.html_url || ''
      };
    }

    case 'github_delete_file': {
      if (!allowCodeEdits) return { error: 'Code edits are locked. Enable "GitHub Edits" first.' };
      const filePath = sanitizeRepoPath(args.path);
      const commitMessage = String(args.commitMessage || `Delete ${filePath} via Admin AI Agent`).trim();
      if (!filePath) return { error: 'path is required.' };
      const existing = await ghFetch(`/contents/${filePath}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
      const result = await ghFetch(`/contents/${filePath}`, {
        method: 'DELETE',
        body: JSON.stringify({ message: commitMessage, sha: existing.sha, branch: GITHUB_BRANCH })
      });
      return { success: true, deletedPath: filePath, commitSha: result.commit?.sha || '' };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
};

// ---------------- VERIFIED RECEIPT SUMMARIES ----------------

const summarizeToolResult = (name, res) => {
  if (!res || typeof res !== 'object') return 'Done';
  if (res.error) return `Error: ${res.error}`;

  switch (name) {
    case 'analyze_and_update_experience_links':
      return `${res.dryRun ? '[DRY RUN] ' : ''}Analyzed ${res.analyzed}/${res.totalLinksInScope}: updated ${res.updated}, unchanged ${res.unchanged}, skipped ${res.skipped}${res.nextOffset !== null ? ` (nextOffset=${res.nextOffset})` : ''}`;
    case 'bulk_update_experiences':
      return `Updated ${res.updated}, unchanged ${res.unchanged}, not found ${res.notFound}`;
    case 'update_experience_link':
    case 'update_oa_link':
      return `${res.slug}: ${res.updated ? `updated [${(res.changedFields || []).join(', ')}]` : 'no change'}`;
    case 'upsert_experience':
    case 'upsert_oa_hub': {
      const reviewNote =
        Array.isArray(res.needsOfferReview) && res.needsOfferReview.length
          ? `, needsOfferReview: ${res.needsOfferReview.length}`
          : '';
      return `${res.slug}: added ${res.added || 0}, updated ${res.updated || 0}, skipped ${res.skipped || 0} (total ${res.total ?? res.added ?? 0}${reviewNote})`;
    }
    case 'append_prep_problems':
      return `${res.slug}: added ${res.added || 0}, skipped ${res.skipped || 0} (total ${res.totalProblems || 0})`;
    case 'update_company_logo':
      return `${res.company}: modified ${res.totalModified || 0} docs`;
    case 'clear_all_experience_links':
      return `Matched ${res.companiesKept || 0} hubs, cleared ${res.companiesCleared || 0}`;
    case 'github_commit_file':
      return `Committed ${res.path} (${String(res.commitSha || '').slice(0, 7)})`;
    case 'github_delete_file':
      return `Deleted ${res.deletedPath} (${String(res.commitSha || '').slice(0, 7)})`;
    case 'github_read_file':
      return `Read ${res.path} (${res.totalChars || 0} chars${res.truncated ? ', TRUNCATED' : ''})`;
    case 'github_list_files':
      return `Listed ${res.count || 0} entries in ${res.repo}`;
    default:
      if (res.noChange) return 'No change (already matched)';
      return res.url || res.slug || res.path || (res.count !== undefined ? `${res.count} items` : 'Done');
  }
};

// ---------------- HISTORY & TOKEN TRIMMING ----------------

const buildCanonicalHistory = (rawMessages) => {
  const recent = (Array.isArray(rawMessages) ? rawMessages : []).slice(-6);
  return recent.map((m, idx) => {
    const isLast = idx === recent.length - 1;
    const role = m.role === 'assistant' ? 'assistant' : 'user';
    const textParts = [];
    const images = [];

    if (String(m.text || '').trim()) {
      textParts.push(String(m.text).trim());
    }

    if (Array.isArray(m.attachments)) {
      m.attachments.forEach((att) => {
        if (!att) return;
        if (att.isText && att.textContent) {
          const cap = isLast ? 18000 : 1200;
          const rawTxt = String(att.textContent);
          const clipped = rawTxt.slice(0, cap);
          const note = rawTxt.length > cap ? `\n[Truncated ${rawTxt.length - cap} chars]` : '';
          textParts.push(`--- Attached File: ${att.name || 'file'} ---\n${clipped}${note}\n--- End File ---`);
        } else if (att.data && att.mimeType && att.mimeType.startsWith('image/')) {
          if (isLast && images.length < 2) {
            images.push({ mimeType: att.mimeType, data: att.data });
          } else {
            textParts.push(`[Earlier image attachment omitted to save tokens: ${att.name || 'image'}]`);
          }
        }
      });
    }

    const text = textParts.join('\n\n').trim() || (images.length ? 'Please inspect the attached image.' : 'Continue.');
    return { role, text, images };
  });
};

const pruneOlderToolOutputs = (history) => {
  const cutoff = Math.max(history.length - 4, 0);
  for (let i = 0; i < cutoff; i++) {
    const msg = history[i];
    if (msg.role === 'tool' && !msg.pruned) {
      const len = JSON.stringify(msg.result || {}).length;
      if (len > 1500) {
        msg.result = {
          pruned: true,
          summary: summarizeToolResult(msg.name, msg.result),
          note: 'Earlier large output pruned to prevent rate limits.'
        };
        msg.pruned = true;
      }
    }
  }
};

const toGeminiContents = (history) => {
  const contents = [];
  let i = 0;
  while (i < history.length) {
    const entry = history[i];
    if (entry.role === 'user') {
      const parts = [{ text: entry.text }];
      (entry.images || []).forEach((img) => {
        parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
      });
      contents.push({ role: 'user', parts });
      i += 1;
    } else if (entry.role === 'assistant') {
      if (Array.isArray(entry.geminiRawParts) && entry.geminiRawParts.length) {
        contents.push({ role: 'model', parts: entry.geminiRawParts });
      } else {
        const parts = [];
        if (entry.text) parts.push({ text: entry.text });
        (entry.toolCalls || []).forEach((tc) => {
          parts.push({ functionCall: { name: tc.name, args: tc.args || {} } });
        });
        contents.push({ role: 'model', parts: parts.length ? parts : [{ text: '' }] });
      }
      i += 1;
    } else if (entry.role === 'tool') {
      const responseParts = [];
      while (i < history.length && history[i].role === 'tool') {
        responseParts.push({
          functionResponse: {
            name: history[i].name,
            response: { result: history[i].result }
          }
        });
        i += 1;
      }
      contents.push({ role: 'user', parts: responseParts });
    } else {
      i += 1;
    }
  }
  return contents;
};

const toOpenAIMessages = (systemText, history, { includeImages = true, compact = false, turnStartIndex = 0 } = {}) => {
  const slice = compact ? history.slice(Math.max(turnStartIndex - 1, 0)) : history;
  while (slice.length && slice[0].role !== 'user') slice.shift();

  const messages = [{ role: 'system', content: systemText }];
  for (const entry of slice) {
    if (entry.role === 'user') {
      const imgs = entry.images || [];
      if (includeImages && imgs.length) {
        messages.push({
          role: 'user',
          content: [
            { type: 'text', text: entry.text },
            ...imgs.map((img) => ({
              type: 'image_url',
              image_url: { url: `data:${img.mimeType};base64,${img.data}` }
            }))
          ]
        });
      } else {
        const imgNote = imgs.length ? '\n[Note: image attached but omitted on text-only fallback provider.]' : '';
        messages.push({ role: 'user', content: `${entry.text}${imgNote}` });
      }
    } else if (entry.role === 'assistant') {
      const msg = {
        role: 'assistant',
        content: entry.text || (entry.toolCalls?.length ? null : '')
      };
      if (entry.toolCalls?.length) {
        msg.tool_calls = entry.toolCalls.map((tc) => ({
          id: tc.id,
          type: 'function',
          function: {
            name: tc.name,
            arguments: JSON.stringify(tc.args || {})
          }
        }));
      }
      messages.push(msg);
    } else if (entry.role === 'tool') {
      const raw = JSON.stringify(entry.result || {});
      messages.push({
        role: 'tool',
        tool_call_id: entry.callId,
        content: raw.slice(0, compact ? 3500 : 12000)
      });
    }
  }
  return messages;
};

// ---------------- MULTI-PROVIDER CALLERS ----------------

const fetchWithTimeout = async (url, options = {}, timeoutMs = PROVIDER_TIMEOUT_MS) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const callProvider = async (target, systemText, history, turnStartIndex) => {
  if (target.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      target.model
    )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const payload = {
      systemInstruction: { parts: [{ text: systemText }] },
      contents: toGeminiContents(history),
      tools: [{ functionDeclarations: TOOL_DECLARATIONS }]
    };
    const resp = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(`Gemini (${target.model}) ${resp.status}: ${data?.error?.message || 'Request failed'}`);
    }
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts) || !parts.length) {
      throw new Error(`Gemini (${target.model}) returned empty content.`);
    }
    const text = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n')
      .trim();
    const toolCalls = parts
      .filter((p) => p.functionCall)
      .map((p, idx) => ({
        id: `gm_${Date.now()}_${idx}`,
        name: p.functionCall.name,
        args: p.functionCall.args || {}
      }));
    return { text, toolCalls, geminiRawParts: parts };
  }

  const isOpenRouter = target.provider === 'openrouter';
  const endpoint = isOpenRouter
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : 'https://api.groq.com/openai/v1/chat/completions';
  const apiKey = isOpenRouter ? OPENROUTER_API_KEY : GROQ_API_KEY;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    ...(isOpenRouter ? { 'HTTP-Referer': 'https://techupdates.me', 'X-Title': 'TechUpdates Admin Bot' } : {})
  };
  const body = {
    model: target.model,
    messages: toOpenAIMessages(systemText, history, {
      includeImages: target.vision,
      compact: target.compact,
      turnStartIndex
    }),
    tools: target.compact ? COMPACT_OPENAI_TOOLS : OPENAI_TOOLS,
    tool_choice: 'auto',
    temperature: 0.2
  };
  const resp = await fetchWithTimeout(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const errMsg = data?.error?.message || data?.message || 'Request failed';
    throw new Error(`${target.provider} (${target.model}) ${resp.status}: ${errMsg}`);
  }
  const msg = data?.choices?.[0]?.message;
  if (!msg) {
    throw new Error(`${target.provider} (${target.model}) returned empty message.`);
  }
  const text = typeof msg.content === 'string' ? msg.content.trim() : '';
  const toolCalls = Array.isArray(msg.tool_calls)
    ? msg.tool_calls
        .map((tc, idx) => {
          let parsedArgs = {};
          try {
            parsedArgs = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
          } catch {
            parsedArgs = {};
          }
          return {
            id: tc.id || `call_${Date.now()}_${idx}`,
            name: tc.function?.name || '',
            args: parsedArgs
          };
        })
        .filter((tc) => tc.name)
    : [];
  return { text, toolCalls, geminiRawParts: null };
};

const callAssistProvider = async (target, systemText, userText) => {
  if (target.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      target.model
    )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const payload = {
      systemInstruction: { parts: [{ text: systemText }] },
      contents: [{ role: 'user', parts: [{ text: userText }] }],
      generationConfig: { temperature: 0.25 }
    };
    const resp = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(`Gemini (${target.model}) ${resp.status}: ${data?.error?.message || 'Request failed'}`);
    }
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n')
      .trim();
    if (!text) throw new Error(`Gemini (${target.model}) returned empty text.`);
    return text;
  }

  const isOpenRouter = target.provider === 'openrouter';
  const endpoint = isOpenRouter
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : 'https://api.groq.com/openai/v1/chat/completions';
  const apiKey = isOpenRouter ? OPENROUTER_API_KEY : GROQ_API_KEY;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    ...(isOpenRouter ? { 'HTTP-Referer': 'https://techupdates.me', 'X-Title': 'TechUpdates Admin Bot' } : {})
  };
  const resp = await fetchWithTimeout(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: target.model,
      messages: [
        { role: 'system', content: systemText },
        { role: 'user', content: userText }
      ],
      temperature: 0.25
    })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const errMsg = data?.error?.message || data?.message || 'Request failed';
    throw new Error(`${target.provider} (${target.model}) ${resp.status}: ${errMsg}`);
  }
  const text = String(data?.choices?.[0]?.message?.content || '').trim();
  if (!text) throw new Error(`${target.provider} (${target.model}) returned empty text.`);
  return text;
};

const parseJsonSafe = (raw) => {
  const s = String(raw || '').trim();
  const unfenced = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(unfenced);
  } catch {}
  const start = unfenced.indexOf('{');
  const end = unfenced.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(unfenced.slice(start, end + 1));
    } catch {}
  }
  return null;
};

const buildProviderChain = (requestedModel) => {
  const chain = [];
  const geminiModel = ALLOWED_MODELS.has(requestedModel) ? requestedModel : DEFAULT_MODEL;

  if (GEMINI_API_KEY) {
    chain.push({ provider: 'gemini', model: geminiModel, vision: true, compact: false });
    if (geminiModel !== FALLBACK_GEMINI_MODEL) {
      chain.push({ provider: 'gemini', model: FALLBACK_GEMINI_MODEL, vision: true, compact: false });
    }
  }
  if (OPENROUTER_API_KEY) {
    chain.push({ provider: 'openrouter', model: OPENROUTER_MODEL, vision: true, compact: false });
  }
  if (GROQ_API_KEY) {
    chain.push({ provider: 'groq', model: GROQ_MODEL, vision: false, compact: true });
    if (GROQ_FALLBACK_MODEL && GROQ_FALLBACK_MODEL !== GROQ_MODEL) {
      chain.push({ provider: 'groq', model: GROQ_FALLBACK_MODEL, vision: false, compact: true });
    }
  }
  return chain;
};

const ASSIST_PROMPTS = {
  seo: {
    expectJson: true,
    system: [
      'You are an SEO assistant for techupdates.me (engineering internships, DSA sheets, OA prep, and interview experiences for India).',
      'Return ONLY valid JSON with these exact keys:',
      '{ "h1": "", "intro": "", "seoTitle": "", "seoDescription": "", "ogTitle": "", "ogDescription": "", "keywords": "" }',
      'Rules: Do NOT include years like 2026-27 unless explicitly requested. Keep seoTitle under 60 chars, seoDescription under 155 chars, clear and search-friendly.'
    ].join('\n')
  },
  analyze_dsa: {
    expectJson: true,
    system: [
      'You analyze a DSA / LeetCode / coding problem link or title for techupdates.me.',
      'Return ONLY valid JSON with these exact keys:',
      '{ "title": "", "company": "", "topic": "", "difficulty": "Easy|Medium|Hard", "platform": "" }',
      'Use only clear facts from the input/fetched page. Do not invent broken URLs.'
    ].join('\n')
  },
  analyze_experience: {
    expectJson: true,
    system: [
      'You analyze an interview experience link or pasted text for techupdates.me.',
      'Return ONLY valid JSON with these exact keys:',
      '{ "company": "", "title": "", "role": "", "offerType": "On-Campus|Off-Campus|Referral|", "verdict": "Selected|Rejected|Pending|", "batch": "", "evidence": "" }',
      'Never guess Off-Campus blindly—leave offerType blank if ambiguous.'
    ].join('\n')
  },
  rewrite_experience: {
    expectJson: false,
    system: [
      'You write original, clean, structured interview experience articles in Markdown for techupdates.me.',
      'Rewrite all facts completely in your own clear English so there is no copied wording or outbound link back to any source platform.',
      'Structure with: ## Overview, ## Hiring Rounds (round-by-round), ## Topics & Questions Asked, ## Key Takeaways & Tips.'
    ].join('\n')
  },
  explain_code: {
    expectJson: false,
    system: [
      'You are a DSA mentor writing simple, clear explanations for techupdates.me.',
      'Analyze the provided code and respond in clean Markdown with:',
      '## Approach (in easy words)\n## Step-by-Step Walkthrough\n## Edge Cases\n## Time & Space Complexity\nPlus the clean code block wrapped in ```cpp (or the detected language) if helpful.'
    ].join('\n')
  },
  general: {
    expectJson: false,
    system: 'You are TU Bot, a concise and practical editing assistant for techupdates.me. Follow the admin instruction directly in clean Markdown.'
  }
};

// ---------------- AUTH & ADMIN ROUTES ----------------

router.get('/auth-config', (req, res) => {
  res.json({ totpRequired: Boolean(ADMIN_TOTP_SECRET) });
});

router.post('/login', async (req, res) => {
  try {
    const body = await readBody(req);
    const password = String(body.password || '');
    const totp = String(body.totp || '').trim();

    if (!process.env.ADMIN_PASSWORD || password !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ message: 'Invalid admin password.' });
    }

    if (ADMIN_TOTP_SECRET && !verifyTotp(totp, ADMIN_TOTP_SECRET)) {
      return res.status(401).json({ message: 'Invalid 6-digit Google Authenticator code.' });
    }

    const token = signAdminToken();
    res.json({
      token,
      geminiConfigured: Boolean(GEMINI_API_KEY),
      openrouterConfigured: Boolean(OPENROUTER_API_KEY),
      groqConfigured: Boolean(GROQ_API_KEY),
      githubConfigured: Boolean(GITHUB_PAT),
      totpEnabled: Boolean(ADMIN_TOTP_SECRET),
      repo: GITHUB_REPO,
      branch: GITHUB_BRANCH,
      defaultModel: DEFAULT_MODEL
    });
  } catch (err) {
    console.error('POST /api/admin-agent/login error:', err);
    res.status(500).json({ message: 'Login failed.' });
  }
});

// Zero-AI dashboard overview stats for /admin
router.get('/overview', verifyAdmin, async (req, res) => {
  try {
    const [
      jobs,
      activeJobs,
      expiredJobs,
      categories,
      prepItems,
      oaHubs,
      experiences,
      recentJobs
    ] = await Promise.all([
      Job.countDocuments(),
      Job.countDocuments({ isActive: { $ne: false } }),
      Job.countDocuments({ isActive: false }),
      PrepCategory.countDocuments(),
      PrepItem.countDocuments(),
      OAQuestion.countDocuments(),
      InterviewExperience.countDocuments(),
      Job.find({})
        .select('_id title company location source isActive createdAt')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean()
    ]);

    res.set('Cache-Control', 'no-store');
    res.json({
      counts: { jobs, activeJobs, expiredJobs, categories, prepItems, oaHubs, experiences },
      recentJobs,
      githubConfigured: Boolean(GITHUB_PAT),
      totpEnabled: Boolean(ADMIN_TOTP_SECRET),
      repo: GITHUB_REPO,
      branch: GITHUB_BRANCH,
      defaultModel: DEFAULT_MODEL
    });
  } catch (err) {
    console.error('GET /api/admin-agent/overview error:', err);
    res.status(500).json({ message: 'Failed to load dashboard overview.' });
  }
});

// Inline TU Bot popup helper for any field/row/code block
router.post('/assist', verifyAdmin, async (req, res) => {
  try {
    const body = await readBody(req);
    const mode = ASSIST_PROMPTS[body.mode] ? body.mode : 'general';
    const instruction = String(body.instruction || '').trim();
    const url = String(body.url || '').trim();
    const code = String(body.code || '').trim();
    const contextText = String(body.context || '').trim();
    const requestedModel = String(body.model || DEFAULT_MODEL).trim();

    if (!instruction && !url && !code && !contextText) {
      return res.status(400).json({ message: 'Paste a link, code, or instruction first.' });
    }

    const chain = buildProviderChain(requestedModel);
    if (!chain.length) {
      return res.status(500).json({ message: 'No AI API keys configured.' });
    }

    let fetchedMeta = null;
    let fetchError = '';
    let fetchedBlock = '';

    if (url && /^https?:\/\//i.test(url)) {
      const isExpMode = mode === 'analyze_experience' || mode === 'rewrite_experience';
      try {
        const page = await fetchWebpageText(url, 11000, 10000, isExpMode);
        fetchedMeta = {
          url: page.url,
          ok: page.ok,
          blockedOrEmpty: page.blockedOrEmpty,
          pageTitle: page.pageTitle,
          h1: page.h1,
          metaDesc: page.metaDesc
        };
        if (page.ok) {
          fetchedBlock = [
            `Fetched URL: ${page.url}`,
            page.pageTitle ? `Page Title: ${page.pageTitle}` : '',
            page.h1 ? `H1: ${page.h1}` : '',
            page.metaDesc ? `Meta Description: ${page.metaDesc}` : '',
            `Page Text:\n${page.text.slice(0, 8500)}`
          ]
            .filter(Boolean)
            .join('\n');
        } else {
          fetchError = 'Source page blocked automated access or returned empty text.';
        }
      } catch (err) {
        fetchError = err.message || 'Failed to fetch URL.';
      }
    }

    const userSections = [];
    if (instruction) userSections.push(`Admin Instruction:\n${instruction}`);
    if (contextText) userSections.push(`Current Field Context:\n${contextText.slice(0, 3000)}`);
    if (url) userSections.push(`Reference URL:\n${url}`);
    if (fetchedBlock) userSections.push(fetchedBlock);
    if (code) userSections.push(`Code:\n\`\`\`\n${code.slice(0, 12000)}\n\`\`\``);
    const userText = userSections.join('\n\n');

    const promptSpec = ASSIST_PROMPTS[mode];
    const providerErrors = [];
    let outputText = '';
    let activeTarget = chain[0];
    let fallbackUsed = false;

    for (let i = 0; i < chain.length; i++) {
      activeTarget = chain[i];
      try {
        outputText = await callAssistProvider(activeTarget, promptSpec.system, userText);
        if (i > 0) fallbackUsed = true;
        break;
      } catch (err) {
        providerErrors.push(err.message || `${activeTarget.provider} failed`);
      }
    }

    if (!outputText) {
      return res.status(502).json({
        message: `All AI providers failed:\n- ${providerErrors.join('\n- ')}`
      });
    }

    const parsedData = promptSpec.expectJson ? parseJsonSafe(outputText) : null;
    res.json({
      mode,
      text: outputText,
      data: parsedData,
      fetchedMeta,
      fetchError,
      usedModel: `${activeTarget.provider}:${activeTarget.model}`,
      fallbackUsed
    });
  } catch (err) {
    console.error('POST /api/admin-agent/assist error:', err);
    res.status(500).json({ message: err.message || 'TU Bot assist failed.' });
  }
});

// Existing full-chat endpoint kept intact during migration
router.post('/chat', verifyAdmin, async (req, res) => {
  try {
    const body = await readBody(req);
    const allowCodeEdits = Boolean(body.allowCodeEdits);
    const requestedModel = String(body.model || DEFAULT_MODEL).trim();

    const chain = buildProviderChain(requestedModel);
    if (!chain.length) {
      return res.status(500).json({
        message: 'No AI API keys configured. Add GEMINI_API_KEY, OPENROUTER_API_KEY, or GROQ_API_KEY.'
      });
    }

    const history = buildCanonicalHistory(body.messages);
    if (!history.length) {
      return res.status(400).json({ message: 'Please enter a message or attach a file.' });
    }
    const turnStartIndex = history.length - 1;

    const systemText = [
      'You are TU Bot, the official TechUpdates Admin AI Agent with full authorized control over techupdates.me.',
      'Execute requested database, content, logo, link-analysis, and GitHub edits directly using tools without stalling or unnecessary caveats.',
      'Rules:',
      '1. Never claim work is done unless tool results confirm real non-zero changes (added/updated/modified/removed > 0 or commitSha present). If a tool returns an error or noChange=true, state that clearly.',
      '2. For Interview Experiences: NEVER default links blindly to Off-Campus. Use analyze_and_update_experience_links for bulk link analysis/tagging, or fetch_webpage_text (articleOnly: true) + update_experience_link / bulk_update_experiences for specific links.',
      '3. When editing GitHub files with GitHub Edits enabled: read the target file first with github_read_file. If truncated=true, DO NOT overwrite it with a partial file.',
      '4. If a GitHub or DB tool throws an auth/permission error (e.g., 401/403), report the exact error message.',
      '5. Keep replies concise and factual.'
    ].join('\n');

    const actionsTaken = [];
    const providerErrors = [];
    let finalReply = '';
    let providerIdx = 0;
    let activeTarget = chain[0];
    let fallbackUsed = false;
    let finishedCleanly = false;

    for (let step = 0; step < MAX_AGENT_STEPS; step++) {
      pruneOlderToolOutputs(history);

      let response = null;
      while (providerIdx < chain.length) {
        activeTarget = chain[providerIdx];
        try {
          response = await callProvider(activeTarget, systemText, history, turnStartIndex);
          if (providerIdx > 0) fallbackUsed = true;
          break;
        } catch (err) {
          providerErrors.push(err.message || `${activeTarget.provider} failed`);
          console.error(`AdminAgent provider error [${activeTarget.provider}/${activeTarget.model}]:`, err.message);
          providerIdx += 1;
        }
      }

      if (!response) {
        return res.status(502).json({
          message: `All configured AI providers failed:\n- ${providerErrors.join('\n- ')}`,
          actionsTaken
        });
      }

      history.push({
        role: 'assistant',
        text: response.text,
        toolCalls: response.toolCalls,
        geminiRawParts: response.geminiRawParts
      });

      if (!response.toolCalls || !response.toolCalls.length) {
        finalReply = response.text;
        finishedCleanly = true;
        break;
      }

      for (const tc of response.toolCalls) {
        let toolResult;
        try {
          toolResult = await executeTool(tc.name, tc.args || {}, { allowCodeEdits });
        } catch (toolErr) {
          toolResult = { error: toolErr.message || 'Tool execution failed' };
        }
        actionsTaken.push({
          tool: tc.name,
          ok: !toolResult.error && !toolResult.noChange,
          summary: summarizeToolResult(tc.name, toolResult)
        });
        history.push({
          role: 'tool',
          callId: tc.id,
          name: tc.name,
          result: toolResult
        });
      }
    }

    if (!finishedCleanly && !finalReply) {
      finalReply = `Reached the ${MAX_AGENT_STEPS}-step limit before finishing. Check the verified backend actions below for what actually saved.`;
    }

    const receiptLines = actionsTaken
      .filter((a) => WRITE_TOOLS.has(a.tool) || !a.ok)
      .map((a) => `- ${a.tool}: ${a.summary}`);

    const replyWithReceipts = receiptLines.length
      ? `${finalReply || 'Actions processed.'}\n\nVerified backend actions:\n${receiptLines.join('\n')}`
      : finalReply || 'No response returned by the model.';

    res.json({
      reply: replyWithReceipts,
      actionsTaken,
      usedModel: `${activeTarget.provider}:${activeTarget.model}`,
      fallbackUsed
    });
  } catch (err) {
    console.error('POST /api/admin-agent/chat error:', err);
    res.status(500).json({ message: err.message || 'Agent execution failed.' });
  }
});

router.verifyAdmin = verifyAdmin;
router.verifyAdminToken = verifyAdminToken;
router.use('/manage', require('./adminManageRoutes'));
module.exports = router;
