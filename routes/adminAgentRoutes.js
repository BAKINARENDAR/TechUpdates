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

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const ALLOWED_MODELS = new Set(['gemini-3.5-flash-lite', 'gemini-3.5-flash', DEFAULT_MODEL]);

const GITHUB_PAT = process.env.GITHUB_PAT || '';
const GITHUB_REPO = process.env.GITHUB_REPO || 'BAKINARENDAR/TechUpdates';
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'main';
const ADMIN_TOTP_SECRET = (process.env.ADMIN_TOTP_SECRET || '').replace(/[\s-]/g, '').toUpperCase();
const TOKEN_SECRET = process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || 'tu-admin-agent-secret';
const ADMIN_TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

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

const fetchWebpageText = async (url) => {
  const cleanUrl = String(url || '').trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new Error('URL must start with http:// or https://');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const resp = await fetch(cleanUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8'
      }
    });
    const raw = await resp.text();
    const cleaned = raw
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/\s+/g, ' ')
      .trim();
    return { url: cleanUrl, status: resp.status, text: cleaned.slice(0, 14000) };
  } finally {
    clearTimeout(timer);
  }
};

// ---------------- GITHUB API HELPERS ----------------

const ghFetch = async (apiPath, options = {}) => {
  if (!GITHUB_PAT) {
    throw new Error('GITHUB_PAT is not configured in environment variables.');
  }
  const resp = await fetch(`https://api.github.com/repos/${GITHUB_REPO}${apiPath}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${GITHUB_PAT}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'TechUpdates-Admin-Agent',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.message || `GitHub API error (${resp.status})`);
  }
  return data;
};

// ---------------- GEMINI CALLER WITH AUTO-FALLBACK ----------------

const callGemini = async (requestedModel, payload) => {
  const modelToUse = ALLOWED_MODELS.has(requestedModel) ? requestedModel : DEFAULT_MODEL;

  const invoke = async (model) => {
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const resp = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await resp.json().catch(() => ({}));
    return { ok: resp.ok, status: resp.status, data, model };
  };

  const first = await invoke(modelToUse);
  if (first.ok) {
    return { ...first, fallbackUsed: false };
  }

  // Auto-fallback to gemini-3.5-flash-lite on 429 rate limit or 404/503 availability issues
  if (modelToUse !== FALLBACK_MODEL && [429, 404, 503].includes(first.status)) {
    const second = await invoke(FALLBACK_MODEL);
    if (second.ok) {
      return { ...second, fallbackUsed: true };
    }
    return { ...second, fallbackUsed: true };
  }

  return { ...first, fallbackUsed: false };
};

// ---------------- TOOL DEFINITIONS ----------------

const TOOL_DECLARATIONS = [
  {
    name: 'get_site_stats',
    description: 'Get total counts of Jobs, Prep Categories, Prep Sheets/Guides, OA Hubs, and Interview Experiences.',
    parameters: { type: 'OBJECT', properties: {} }
  },
  {
    name: 'fetch_webpage_text',
    description: 'Fetch and extract clean text from a career portal or webpage URL to analyze a job description, eligibility, batch, skills, and location.',
    parameters: {
      type: 'OBJECT',
      properties: { url: { type: 'STRING' } },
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
    description: 'Publish a new job or internship listing. Auto-resolves company logo if logoUrl is omitted.',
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
        group: { type: 'STRING', description: 'Sheets, Core CS & AI, or Other' },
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
    description: 'List Prep Sheets and Core CS Study Guides.',
    parameters: {
      type: 'OBJECT',
      properties: { category: { type: 'STRING' }, search: { type: 'STRING' } }
    }
  },
  {
    name: 'get_prep_item',
    description: 'Inspect a Prep Sheet or Study Guide by slug or _id, including its problems list.',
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
    description: 'Inspect all interview experience links inside a company hub.',
    parameters: {
      type: 'OBJECT',
      properties: { slugOrId: { type: 'STRING' } },
      required: ['slugOrId']
    }
  },
  {
    name: 'upsert_experience',
    description: 'Create or append published Interview Experience links for a company.',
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
    description: 'Remove all interview experience links from every company hub in one step while keeping all company cards intact.',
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
    description: 'Read the full text content of a file from the TechUpdates GitHub repository.',
    parameters: {
      type: 'OBJECT',
      properties: { path: { type: 'STRING' } },
      required: ['path']
    }
  },
  {
    name: 'github_commit_file',
    description: 'Create or update a file in the TechUpdates GitHub repository. Triggers live auto-deploy.',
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
    description: 'Permanently delete a file from the TechUpdates GitHub repository.',
    parameters: {
      type: 'OBJECT',
      properties: { path: { type: 'STRING' }, commitMessage: { type: 'STRING' } },
      required: ['path', 'commitMessage']
    }
  }
];

// ---------------- TOOL EXECUTOR ----------------

const findBySlugOrId = async (Model, slugOrId, lean = false) => {
  const key = String(slugOrId || '').trim();
  if (!key) return null;
  const query = mongoose.Types.ObjectId.isValid(key) ? { _id: key } : { slug: key.toLowerCase() };
  const q = Model.findOne(query);
  return lean ? q.lean() : q;
};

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
      return fetchWebpageText(args.url);

    case 'update_company_logo': {
      const company = String(args.company || '').trim();
      if (!company) return { error: 'company is required.' };
      const nextLogo = String(args.logoUrl || '').trim() || (await resolveLogo(company, args.referenceUrl || ''));
      if (!nextLogo) return { error: 'Could not resolve a logo URL.' };
      const rx = new RegExp(`^${company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
      const [jobsRes, prepRes, oaRes, expRes] = await Promise.all([
        Job.updateMany({ company: rx }, { $set: { logoUrl: nextLogo } }),
        PrepItem.updateMany({ companyName: rx }, { $set: { logoUrl: nextLogo } }),
        OAQuestion.updateMany({ company: rx }, { $set: { logoUrl: nextLogo } }),
        InterviewExperience.updateMany({ company: rx }, { $set: { logoUrl: nextLogo } })
      ]);
      return {
        success: true,
        company,
        logoUrl: nextLogo,
        updated: {
          jobs: jobsRes.modifiedCount || 0,
          prepSheets: prepRes.modifiedCount || 0,
          oaHubs: oaRes.modifiedCount || 0,
          experiences: expRes.modifiedCount || 0
        }
      };
    }

    case 'list_jobs': {
      const q = String(args.search || '').trim();
      const limit = Math.min(Math.max(Number(args.limit) || 15, 1), 50);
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
      ['title', 'company', 'location', 'applyLink', 'content', 'logoUrl'].forEach((k) => {
        if (args[k] !== undefined) existing[k] = String(args[k]).trim();
      });
      if (args.refreshLogo) existing.logoUrl = await resolveLogo(existing.company, existing.applyLink);
      await existing.save();
      return { success: true, id: String(existing._id), title: existing.title, logoUrl: existing.logoUrl };
    }

    case 'delete_job': {
      if (!mongoose.Types.ObjectId.isValid(args.id)) return { error: 'Invalid job ID.' };
      const deleted = await Job.findByIdAndDelete(args.id).lean();
      return deleted ? { success: true, deletedTitle: deleted.title } : { error: 'Job not found.' };
    }

    case 'list_prep_categories': {
      const cats = await PrepCategory.find().sort({ order: 1, createdAt: 1 }).lean();
      return { count: cats.length, categories: cats.map((c) => ({ id: String(c._id), name: c.name, slug: c.slug, group: c.group })) };
    }

    case 'create_prep_category': {
      const name = String(args.name || '').trim();
      if (!name) return { error: 'Category name is required.' };
      const slug = toSlug(name);
      if (await PrepCategory.findOne({ slug }).lean()) return { error: `Category "${name}" already exists.` };
      const group = ['Sheets', 'Core CS & AI', 'Other'].includes(args.group) ? args.group : 'Sheets';
      const count = await PrepCategory.countDocuments();
      const created = await PrepCategory.create({
        name, slug, group, order: count + 1,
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
          id: String(i._id), title: i.title, slug: i.slug, category: i.category,
          problemCount: Array.isArray(i.problems) ? i.problems.length : 0
        }))
      };
    }

    case 'get_prep_item': {
      const item = await findBySlugOrId(PrepItem, args.slugOrId, true);
      if (!item) return { error: 'Prep item not found.' };
      return {
        id: String(item._id), title: item.title, slug: item.slug, category: item.category,
        companyName: item.companyName, logoUrl: item.logoUrl, summary: item.summary,
        contentPreview: String(item.content || '').slice(0, 3000),
        problemCount: Array.isArray(item.problems) ? item.problems.length : 0,
        problems: (item.problems || []).slice(0, 120).map((p) => ({
          pid: p.pid, title: p.title, difficulty: p.difficulty, topic: p.topic, link: p.link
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
        ? args.problems.filter((p) => p && p.title).map((p, idx) => ({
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
        title, slug, category, itemType: problems.length ? 'sheet' : 'guide',
        companyName, logoUrl,
        summary: String(args.summary || `Curated ${title} on TechUpdates.`).trim(),
        content: String(args.content || ''), problems, order: 100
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
      const seenLinks = new Set((item.problems || []).map((p) => String(p.link || '').toLowerCase().trim()).filter(Boolean));
      let added = 0;
      incoming.forEach((p, idx) => {
        const cleanTitle = String(p.title).trim();
        const cleanLink = String(p.link || '').trim();
        if (seenTitles.has(cleanTitle.toLowerCase()) || (cleanLink && seenLinks.has(cleanLink.toLowerCase()))) return;
        const topic = String(p.topic || 'General').trim();
        item.problems.push({
          pid: `${item.slug}-${toSlug(cleanTitle) || Date.now() + idx}`,
          title: cleanTitle, topic, topics: [topic],
          family: p.family ? String(p.family).trim() : undefined,
          subtopic: p.subtopic ? String(p.subtopic).trim() : undefined,
          difficulty: ['Easy', 'Medium', 'Hard'].includes(p.difficulty) ? p.difficulty : 'Medium',
          link: cleanLink
        });
        seenTitles.add(cleanTitle.toLowerCase());
        if (cleanLink) seenLinks.add(cleanLink.toLowerCase());
        added += 1;
      });
      if (item.problems.length > 0) item.itemType = 'sheet';
      await item.save();
      return { success: true, slug: item.slug, added, totalProblems: item.problems.length, url: `/prep/${item.slug}` };
    }

    case 'delete_prep_problem': {
      const item = await findBySlugOrId(PrepItem, args.slugOrId);
      if (!item) return { error: 'Prep sheet not found.' };
      const target = String(args.pidOrTitle || '').trim().toLowerCase();
      const before = item.problems.length;
      item.problems = item.problems.filter(
        (p) => String(p.pid || '').toLowerCase() !== target && String(p.title || '').toLowerCase().trim() !== target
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
      const items = await OAQuestion.find(filter).select('_id company slug links').sort({ company: 1 }).limit(40).lean();
      return { count: items.length, hubs: items.map((o) => ({ id: String(o._id), company: o.company, slug: o.slug, questionCount: (o.links || []).length })) };
    }

    case 'get_oa_hub': {
      const hub = await findBySlugOrId(OAQuestion, args.slugOrId, true);
      if (!hub) return { error: 'OA hub not found.' };
      return {
        id: String(hub._id), company: hub.company, slug: hub.slug, logoUrl: hub.logoUrl,
        links: (hub.links || []).map((l) => ({ id: String(l._id), title: l.title, url: l.url, difficulty: l.difficulty, topic: l.topic }))
      };
    }

    case 'upsert_oa_hub': {
      const company = String(args.company || '').trim();
      const cleanLinks = (Array.isArray(args.links) ? args.links : [])
        .filter((l) => l && l.url && /^https?:\/\//i.test(l.url.trim()))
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
        cleanLinks.forEach((nl) => {
          if (!seen.has(nl.url.toLowerCase())) {
            existing.links.push(nl);
            seen.add(nl.url.toLowerCase());
            added += 1;
          }
        });
        if (args.logoUrl) existing.logoUrl = String(args.logoUrl).trim();
        else if (!existing.logoUrl) existing.logoUrl = await resolveLogo(company);
        await existing.save();
        return { success: true, slug, added, total: existing.links.length, url: `/oa/${slug}` };
      }
      const logoUrl = String(args.logoUrl || '').trim() || (await resolveLogo(company));
      const created = await OAQuestion.create({
        company, slug, title: `${company} Online Assessment (OA) Questions (2026-27)`,
        summary: String(args.summary || `Curated ${company} OA coding questions.`).trim(),
        logoUrl, links: cleanLinks
      });
      return { success: true, slug: created.slug, added: cleanLinks.length, url: `/oa/${created.slug}` };
    }

    case 'delete_oa_link': {
      const hub = await findBySlugOrId(OAQuestion, args.slugOrId);
      if (!hub) return { error: 'OA hub not found.' };
      const target = String(args.linkIdentifier || '').trim().toLowerCase();
      const before = hub.links.length;
      hub.links = hub.links.filter(
        (l) => String(l._id || '').toLowerCase() !== target && String(l.url || '').toLowerCase().trim() !== target && String(l.title || '').toLowerCase().trim() !== target
      );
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
      const items = await InterviewExperience.find(filter).select('_id company slug links').sort({ company: 1 }).limit(40).lean();
      return { count: items.length, hubs: items.map((e) => ({ id: String(e._id), company: e.company, slug: e.slug, count: (e.links || []).length })) };
    }

    case 'get_experience_hub': {
      const hub = await findBySlugOrId(InterviewExperience, args.slugOrId, true);
      if (!hub) return { error: 'Experience hub not found.' };
      return {
        id: String(hub._id), company: hub.company, slug: hub.slug, logoUrl: hub.logoUrl,
        links: (hub.links || []).map((l) => ({ id: String(l._id), title: l.title, url: l.url, role: l.role, verdict: l.verdict, batch: l.batch }))
      };
    }

    case 'upsert_experience': {
      const company = String(args.company || '').trim();
      const cleanLinks = (Array.isArray(args.links) ? args.links : [])
        .filter((l) => l && l.url && /^https?:\/\//i.test(l.url.trim()))
        .map((l) => ({
          title: String(l.title || `${company} Interview Experience`).trim().slice(0, 220),
          url: String(l.url).trim().slice(0, 500),
          role: String(l.role || 'SDE / Intern').trim().slice(0, 100),
          verdict: ['Selected', 'Rejected', 'Pending'].includes(l.verdict) ? l.verdict : 'Selected',
          offerType: ['Off-Campus', 'On-Campus', 'Referral'].includes(l.offerType) ? l.offerType : 'Off-Campus',
          batch: String(l.batch || '2026').trim().slice(0, 40),
          source: detectSource(l.url),
          status: 'published'
        }));
      if (!company || !cleanLinks.length) return { error: 'company and at least one valid link are required.' };
      const slug = `${toSlug(company)}-interview-experiences`;
      const existing = await InterviewExperience.findOne({ slug });
      if (existing) {
        const seen = new Set(existing.links.map((x) => x.url.toLowerCase()));
        let added = 0;
        cleanLinks.forEach((nl) => {
          if (!seen.has(nl.url.toLowerCase())) {
            existing.links.push(nl);
            seen.add(nl.url.toLowerCase());
            added += 1;
          }
        });
        if (args.logoUrl) existing.logoUrl = String(args.logoUrl).trim();
        else if (!existing.logoUrl) existing.logoUrl = await resolveLogo(company);
        await existing.save();
        return { success: true, slug, added, total: existing.links.length, url: `/experiences/${slug}` };
      }
      const logoUrl = String(args.logoUrl || '').trim() || (await resolveLogo(company));
      const created = await InterviewExperience.create({
        company, slug, title: `${company} Interview Experiences (2026-27)`,
        summary: String(args.summary || `Curated ${company} interview experiences.`).trim(),
        logoUrl, links: cleanLinks
      });
      return { success: true, slug: created.slug, added: cleanLinks.length, url: `/experiences/${created.slug}` };
    }

    case 'delete_experience_link': {
      const hub = await findBySlugOrId(InterviewExperience, args.slugOrId);
      if (!hub) return { error: 'Experience hub not found.' };
      const target = String(args.linkIdentifier || '').trim().toLowerCase();
      const before = hub.links.length;
      hub.links = hub.links.filter(
        (l) => String(l._id || '').toLowerCase() !== target && String(l.url || '').toLowerCase().trim() !== target && String(l.title || '').toLowerCase().trim() !== target
      );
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
        companiesCleared: result.modifiedCount || 0
      };
    }

    case 'delete_experience': {
      const key = String(args.slugOrId || '').trim();
      const query = mongoose.Types.ObjectId.isValid(key) ? { _id: key } : { slug: key.toLowerCase() };
      const deleted = await InterviewExperience.findOneAndDelete(query).lean();
      return deleted ? { success: true, deletedSlug: deleted.slug } : { error: 'Experience hub not found.' };
    }

    case 'github_list_files': {
      const dir = String(args.path || '').replace(/^\/+|\/+$/g, '');
      const entries = await ghFetch(`/contents${dir ? `/${dir}` : ''}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
      const list = Array.isArray(entries) ? entries : [entries];
      return { repo: GITHUB_REPO, branch: GITHUB_BRANCH, files: list.map((f) => ({ name: f.name, path: f.path, type: f.type, size: f.size })) };
    }

    case 'github_read_file': {
      const filePath = String(args.path || '').replace(/^\/+/, '');
      if (!filePath) return { error: 'path is required.' };
      const data = await ghFetch(`/contents/${filePath}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
      const decoded = data.content ? Buffer.from(data.content, 'base64').toString('utf8') : '';
      return { path: data.path, sha: data.sha, content: decoded.slice(0, 45000) };
    }

    case 'github_commit_file': {
      if (!allowCodeEdits) return { error: 'Code edits are locked. Enable "GitHub Code Edits" first.' };
      const filePath = String(args.path || '').replace(/^\/+/, '');
      const content = String(args.content || '');
      const commitMessage = String(args.commitMessage || `Update ${filePath} via Admin AI Agent`).trim();
      if (!filePath || !content) return { error: 'path and complete content are required.' };
      let existingSha;
      try {
        const existing = await ghFetch(`/contents/${filePath}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
        existingSha = existing.sha;
      } catch {}
      const payload = { message: commitMessage, content: Buffer.from(content, 'utf8').toString('base64'), branch: GITHUB_BRANCH };
      if (existingSha) payload.sha = existingSha;
      const result = await ghFetch(`/contents/${filePath}`, { method: 'PUT', body: JSON.stringify(payload) });
      return { success: true, path: filePath, commitSha: result.commit?.sha, commitUrl: result.commit?.html_url };
    }

    case 'github_delete_file': {
      if (!allowCodeEdits) return { error: 'Code edits are locked. Enable "GitHub Code Edits" first.' };
      const filePath = String(args.path || '').replace(/^\/+/, '');
      const commitMessage = String(args.commitMessage || `Delete ${filePath} via Admin AI Agent`).trim();
      if (!filePath) return { error: 'path is required.' };
      const existing = await ghFetch(`/contents/${filePath}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
      const result = await ghFetch(`/contents/${filePath}`, {
        method: 'DELETE',
        body: JSON.stringify({ message: commitMessage, sha: existing.sha, branch: GITHUB_BRANCH })
      });
      return { success: true, deletedPath: filePath, commitSha: result.commit?.sha };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
};

// ---------------- AUTH & CHAT ROUTES ----------------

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

router.post('/chat', verifyAdmin, async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ message: 'GEMINI_API_KEY is missing in server environment variables.' });
    }

    const body = await readBody(req);
    const messages = Array.isArray(body.messages) ? body.messages.slice(-14) : [];
    const allowCodeEdits = Boolean(body.allowCodeEdits);
    const requestedModel = String(body.model || DEFAULT_MODEL).trim();

    if (!messages.length) {
      return res.status(400).json({ message: 'Please enter a message or attach a file.' });
    }

    const systemInstruction = {
      parts: [
        {
          text: [
            'You are TU Bot, the official TechUpdates Admin AI Agent with complete control over techupdates.me.',
            'You can see and analyze attached screenshots/images (UI references, bug screenshots, job posters) AND read attached code/text files.',
            'Capabilities:',
            '- Jobs: fetch & analyze career URLs, extract JD details from pasted text or job-poster images, publish cleanly formatted listings, refresh logos, edit, and delete.',
            '- Prep Hub, OA Questions, Interview Experiences: full CRUD including appending/deleting single problems or links, and clear_all_experience_links to empty all experience links while keeping company cards.',
            '- Logos: update_company_logo updates or auto-resolves company logos site-wide.',
            '- Code & Features: list, read, commit complete updated files, and delete files on GitHub (when GitHub Code Edits is enabled).',
            'Rules:',
            '1. When the user attaches a reference image and asks for UI edits, read the target file from GitHub first, apply the visual/layout changes cleanly matching TechUpdates CSS variables, and commit the complete file.',
            '2. Keep replies crisp, conversational, and action-oriented.'
          ].join('\n')
        }
      ]
    };

    const contents = messages.map((m) => {
      const parts = [];
      let textBlock = String(m.text || '');

      if (Array.isArray(m.attachments)) {
        m.attachments.forEach((att) => {
          if (!att) return;
          if (att.isText && att.textContent) {
            textBlock += `\n\n--- Attached File: ${att.name || 'file'} ---\n${String(att.textContent).slice(0, 45000)}\n--- End File ---`;
          } else if (att.data && att.mimeType && att.mimeType.startsWith('image/')) {
            parts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
          }
        });
      }

      if (textBlock.trim()) parts.unshift({ text: textBlock.trim() });
      if (!parts.length) parts.push({ text: 'Please inspect the attached item.' });

      return { role: m.role === 'assistant' ? 'model' : 'user', parts };
    });

    const actionsTaken = [];
    let finalReply = '';
    let activeModel = requestedModel;
    let fallbackTriggered = false;

    for (let step = 0; step < 12; step++) {
      const result = await callGemini(activeModel, {
        systemInstruction,
        contents,
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }]
      });

      activeModel = result.model;
      if (result.fallbackUsed) fallbackTriggered = true;

      if (!result.ok) {
        return res.status(502).json({
          message: result.data?.error?.message || `Gemini API error (${result.status})`
        });
      }

      const modelContent = result.data?.candidates?.[0]?.content;
      if (!modelContent || !Array.isArray(modelContent.parts)) {
        finalReply = 'No response returned by the model.';
        break;
      }

      contents.push(modelContent);

      const functionCalls = modelContent.parts.filter((p) => p.functionCall);
      if (!functionCalls.length) {
        finalReply = modelContent.parts
          .map((p) => p.text || '')
          .join('\n')
          .trim();
        break;
      }

      const responseParts = [];
      for (const part of functionCalls) {
        const { name, args } = part.functionCall;
        let toolResult;
        try {
          toolResult = await executeTool(name, args || {}, { allowCodeEdits });
        } catch (toolErr) {
          toolResult = { error: toolErr.message || 'Tool execution failed' };
        }
        actionsTaken.push({
          tool: name,
          ok: !toolResult.error,
          summary: toolResult.error || toolResult.url || toolResult.slug || toolResult.path || 'Done'
        });
        responseParts.push({
          functionResponse: { name, response: { result: toolResult } }
        });
      }

      contents.push({ role: 'user', parts: responseParts });
    }

    res.json({
      reply: finalReply || 'Completed requested actions.',
      actionsTaken,
      usedModel: activeModel,
      fallbackUsed: fallbackTriggered
    });
  } catch (err) {
    console.error('POST /api/admin-agent/chat error:', err);
    res.status(500).json({ message: err.message || 'Agent execution failed.' });
  }
});

module.exports = router;
