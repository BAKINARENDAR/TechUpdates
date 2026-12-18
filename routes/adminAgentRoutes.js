const express = require('express');
const mongoose = require('mongoose');
const Job = require('../models/Job');
const PrepCategory = require('../models/PrepCategory');
const PrepItem = require('../models/PrepItem');
const OAQuestion = require('../models/OAQuestion');
const InterviewExperience = require('../models/InterviewExperience');
const { resolveCompanyFavicon } = require('../utils/companyLogo');

const router = express.Router();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const GITHUB_PAT = process.env.GITHUB_PAT || '';
const GITHUB_REPO = process.env.GITHUB_REPO || 'BAKINARENDAR/TechUpdates';
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'main';

const verifyAdmin = (req, res, next) => {
  const pass = req.headers['x-admin-password'];
  if (!process.env.ADMIN_PASSWORD || pass !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ message: 'Unauthorized: Invalid admin password.' });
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
      if (raw.length > 512 * 1024) req.destroy();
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

// Uses the same resolveCompanyFavicon pipeline as the GitHub Actions job fetcher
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
    return {
      url: cleanUrl,
      status: resp.status,
      text: cleaned.slice(0, 14000)
    };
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

// ---------------- TOOL DEFINITIONS FOR GEMINI ----------------

const TOOL_DECLARATIONS = [
  {
    name: 'get_site_stats',
    description: 'Get total counts of Jobs, Prep Categories, Prep Sheets/Guides, OA Hubs, and Interview Experiences.',
    parameters: { type: 'OBJECT', properties: {} }
  },
  {
    name: 'fetch_webpage_text',
    description: 'Fetch and extract clean text from a career portal or webpage URL so you can analyze a job description, eligibility, batch, skills, and location before publishing.',
    parameters: {
      type: 'OBJECT',
      properties: {
        url: { type: 'STRING', description: 'Public http/https URL to fetch' }
      },
      required: ['url']
    }
  },
  {
    name: 'update_company_logo',
    description: 'Update or auto-resolve a company logo across Jobs, Prep Sheets, OA Hubs, and Interview Experiences using the same favicon pipeline as the automated job fetcher.',
    parameters: {
      type: 'OBJECT',
      properties: {
        company: { type: 'STRING', description: 'Company name to match (case-insensitive)' },
        logoUrl: { type: 'STRING', description: 'Optional explicit logo URL. If omitted, auto-resolves using company + referenceUrl.' },
        referenceUrl: { type: 'STRING', description: 'Optional official company website or career URL to extract the exact favicon.' }
      },
      required: ['company']
    }
  },
  // ---- JOBS ----
  {
    name: 'list_jobs',
    description: 'Search or list recent job postings in the database.',
    parameters: {
      type: 'OBJECT',
      properties: {
        search: { type: 'STRING', description: 'Optional company or title keyword' },
        limit: { type: 'INTEGER', description: 'Max jobs to return (default 15, max 50)' }
      }
    }
  },
  {
    name: 'get_job',
    description: 'Fetch full details of a single job by its MongoDB _id.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING', description: 'MongoDB _id of the job' }
      },
      required: ['id']
    }
  },
  {
    name: 'create_job',
    description: 'Publish a new job or internship listing to TechUpdates. Automatically resolves the company logo identically to the GitHub Actions job pipeline if logoUrl is omitted.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING', description: 'Clean role title, e.g. Software Engineer Intern' },
        company: { type: 'STRING', description: 'Company name, e.g. Google' },
        location: { type: 'STRING', description: 'Location, e.g. Bengaluru / Hyderabad / Remote' },
        applyLink: { type: 'STRING', description: 'Official application URL starting with http/https' },
        content: { type: 'STRING', description: 'Cleanly structured job description covering Role Overview, Eligibility & Batch, Skills/Requirements, and Stipend/CTC if available' },
        logoUrl: { type: 'STRING', description: 'Optional direct logo URL (leave empty to auto-resolve via companyLogo utility)' }
      },
      required: ['title', 'company', 'applyLink', 'content']
    }
  },
  {
    name: 'update_job',
    description: 'Update an existing job listing by its MongoDB _id, including refreshing its logo.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING', description: 'MongoDB _id of the job' },
        title: { type: 'STRING' },
        company: { type: 'STRING' },
        location: { type: 'STRING' },
        applyLink: { type: 'STRING' },
        content: { type: 'STRING' },
        logoUrl: { type: 'STRING' },
        refreshLogo: { type: 'BOOLEAN', description: 'Set true to auto-re-resolve the company logo from company & applyLink' }
      },
      required: ['id']
    }
  },
  {
    name: 'delete_job',
    description: 'Permanently delete a job listing by its MongoDB _id.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING', description: 'MongoDB _id of the job to delete' }
      },
      required: ['id']
    }
  },
  // ---- PREP CATEGORIES ----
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
        name: { type: 'STRING', description: 'Category display name, e.g. System Design' },
        group: { type: 'STRING', description: 'One of: Sheets, Core CS & AI, Other' },
        h1: { type: 'STRING', description: 'Optional page H1 heading' },
        intro: { type: 'STRING', description: 'Optional short intro subtitle' }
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
        group: { type: 'STRING', description: 'Sheets, Core CS & AI, or Other' },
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
      properties: {
        slugOrId: { type: 'STRING', description: 'Category slug or MongoDB _id' }
      },
      required: ['slugOrId']
    }
  },
  // ---- PREP SHEETS & GUIDES ----
  {
    name: 'list_prep_items',
    description: 'List Prep Sheets and Core CS Study Guides.',
    parameters: {
      type: 'OBJECT',
      properties: {
        category: { type: 'STRING', description: 'Optional category slug filter' },
        search: { type: 'STRING', description: 'Optional search keyword' }
      }
    }
  },
  {
    name: 'get_prep_item',
    description: 'Inspect a Prep Sheet or Study Guide by slug or _id, including its problems list (pid, title, difficulty, topic, link).',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING' }
      },
      required: ['slugOrId']
    }
  },
  {
    name: 'create_prep_item',
    description: 'Create a new Prep Sheet (with DSA problems) or Study Guide (with Markdown content). Auto-resolves company logo if companyName is given.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING', description: 'Sheet or guide title' },
        category: { type: 'STRING', description: 'Category slug, e.g. company-dsa' },
        companyName: { type: 'STRING', description: 'Optional company name for company sheets' },
        logoUrl: { type: 'STRING', description: 'Optional explicit logo URL' },
        summary: { type: 'STRING', description: 'Short summary' },
        content: { type: 'STRING', description: 'Markdown guide content (for study guides)' },
        problems: {
          type: 'ARRAY',
          description: 'Optional list of DSA problems',
          items: {
            type: 'OBJECT',
            properties: {
              title: { type: 'STRING' },
              difficulty: { type: 'STRING', description: 'Easy, Medium, or Hard' },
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
    description: 'Update metadata, markdown content, or logo of an existing Prep Sheet or Study Guide.',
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
    description: 'Append one or more new DSA problems to an existing Prep Sheet (automatically deduplicates by title/link).',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING', description: 'Target Prep Sheet slug or MongoDB _id' },
        problems: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              title: { type: 'STRING' },
              difficulty: { type: 'STRING', description: 'Easy, Medium, or Hard' },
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
    description: 'Delete a single problem from an existing Prep Sheet by its pid or title.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING', description: 'Prep Sheet slug or MongoDB _id' },
        pidOrTitle: { type: 'STRING', description: 'Problem pid or exact/case-insensitive title to remove' }
      },
      required: ['slugOrId', 'pidOrTitle']
    }
  },
  {
    name: 'delete_prep_item',
    description: 'Delete an entire Prep Sheet or Study Guide by slug or _id.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING', description: 'Item slug or MongoDB _id' }
      },
      required: ['slugOrId']
    }
  },
  // ---- OA QUESTION HUBS ----
  {
    name: 'list_oa_hubs',
    description: 'List Company OA Question hubs.',
    parameters: {
      type: 'OBJECT',
      properties: {
        search: { type: 'STRING', description: 'Optional company search filter' }
      }
    }
  },
  {
    name: 'get_oa_hub',
    description: 'Inspect all question links inside a specific OA company hub by slug or _id.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING' }
      },
      required: ['slugOrId']
    }
  },
  {
    name: 'upsert_oa_hub',
    description: 'Create a new OA company hub or append Online Assessment (OA) question links to an existing one. Auto-resolves company logo.',
    parameters: {
      type: 'OBJECT',
      properties: {
        company: { type: 'STRING', description: 'Company name, e.g. Amazon' },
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
              difficulty: { type: 'STRING', description: 'Easy, Medium, or Hard' },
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
    description: 'Delete a single OA question link from a company OA hub by link _id, URL, or title.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING', description: 'OA hub slug or MongoDB _id' },
        linkIdentifier: { type: 'STRING', description: 'Link _id, exact URL, or title to remove' }
      },
      required: ['slugOrId', 'linkIdentifier']
    }
  },
  {
    name: 'delete_oa_hub',
    description: 'Delete an entire OA company hub by slug or _id.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING' }
      },
      required: ['slugOrId']
    }
  },
  // ---- INTERVIEW EXPERIENCES ----
  {
    name: 'list_experiences',
    description: 'List Company Interview Experience hubs.',
    parameters: {
      type: 'OBJECT',
      properties: {
        search: { type: 'STRING', description: 'Optional company search filter' }
      }
    }
  },
  {
    name: 'get_experience_hub',
    description: 'Inspect all interview experience links inside a specific company hub by slug or _id.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING' }
      },
      required: ['slugOrId']
    }
  },
  {
    name: 'upsert_experience',
    description: 'Create a company Interview Experience hub or append published experience links to it. Auto-resolves company logo.',
    parameters: {
      type: 'OBJECT',
      properties: {
        company: { type: 'STRING', description: 'Company name, e.g. Juspay' },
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
              verdict: { type: 'STRING', description: 'Selected, Rejected, or Pending' },
              offerType: { type: 'STRING', description: 'Off-Campus, On-Campus, or Referral' },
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
    description: 'Delete a single interview experience link from a company hub by link _id, URL, or title.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING', description: 'Experience hub slug or MongoDB _id' },
        linkIdentifier: { type: 'STRING', description: 'Link _id, exact URL, or title to remove' }
      },
      required: ['slugOrId', 'linkIdentifier']
    }
  },
  {
    name: 'delete_experience',
    description: 'Delete an entire Company Interview Experience hub by slug or _id.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: { type: 'STRING' }
      },
      required: ['slugOrId']
    }
  },
  // ---- GITHUB REPOSITORY TOOLS ----
  {
    name: 'github_list_files',
    description: 'List files and folders inside the TechUpdates GitHub repository to inspect codebase structure.',
    parameters: {
      type: 'OBJECT',
      properties: {
        path: { type: 'STRING', description: 'Directory path relative to repo root, e.g. "" or "public" or "routes"' }
      }
    }
  },
  {
    name: 'github_read_file',
    description: 'Read the full text content of a file from the TechUpdates GitHub repository.',
    parameters: {
      type: 'OBJECT',
      properties: {
        path: { type: 'STRING', description: 'File path relative to repo root, e.g. "server.js" or "public/index.html"' }
      },
      required: ['path']
    }
  },
  {
    name: 'github_commit_file',
    description: 'Create or update a file in the TechUpdates GitHub repository to build new features or fix bugs. Triggers live auto-deploy.',
    parameters: {
      type: 'OBJECT',
      properties: {
        path: { type: 'STRING', description: 'File path relative to repo root, e.g. "public/salaries.html"' },
        content: { type: 'STRING', description: 'Complete file content (never partial)' },
        commitMessage: { type: 'STRING', description: 'Clear git commit message' }
      },
      required: ['path', 'content', 'commitMessage']
    }
  },
  {
    name: 'github_delete_file',
    description: 'Permanently delete a file from the TechUpdates GitHub repository. Triggers live auto-deploy.',
    parameters: {
      type: 'OBJECT',
      properties: {
        path: { type: 'STRING', description: 'File path relative to repo root to delete' },
        commitMessage: { type: 'STRING', description: 'Clear git commit message' }
      },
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

    case 'fetch_webpage_text': {
      return fetchWebpageText(args.url);
    }

    case 'update_company_logo': {
      const company = String(args.company || '').trim();
      if (!company) return { error: 'company is required.' };
      const nextLogo = String(args.logoUrl || '').trim() || (await resolveLogo(company, args.referenceUrl || ''));
      if (!nextLogo) return { error: 'Could not resolve a logo URL for this company.' };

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

    // ---- JOBS ----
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
      if (!job) return { error: 'Job not found.' };
      return { job };
    }

    case 'create_job': {
      const title = String(args.title || '').trim();
      const company = String(args.company || '').trim();
      const location = String(args.location || 'India').trim();
      const applyLink = String(args.applyLink || '').trim();
      const content = String(args.content || '').trim();
      if (!title || !company || !applyLink) {
        return { error: 'title, company, and applyLink are required.' };
      }
      const logoUrl = String(args.logoUrl || '').trim() || (await resolveLogo(company, applyLink));
      const created = await Job.create({ title, company, location, applyLink, content, logoUrl });
      return {
        success: true,
        id: String(created._id),
        title: created.title,
        company: created.company,
        location: created.location,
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
      if (args.refreshLogo) {
        existing.logoUrl = await resolveLogo(existing.company, existing.applyLink);
      }
      await existing.save();
      return {
        success: true,
        job: { id: String(existing._id), title: existing.title, company: existing.company, logoUrl: existing.logoUrl }
      };
    }

    case 'delete_job': {
      if (!mongoose.Types.ObjectId.isValid(args.id)) return { error: 'Invalid job ID.' };
      const deleted = await Job.findByIdAndDelete(args.id).lean();
      if (!deleted) return { error: 'Job not found.' };
      return { success: true, deletedTitle: deleted.title, company: deleted.company };
    }

    // ---- PREP CATEGORIES ----
    case 'list_prep_categories': {
      const cats = await PrepCategory.find().sort({ order: 1, createdAt: 1 }).lean();
      return { count: cats.length, categories: cats.map((c) => ({ id: String(c._id), name: c.name, slug: c.slug, group: c.group })) };
    }

    case 'create_prep_category': {
      const name = String(args.name || '').trim();
      if (!name) return { error: 'Category name is required.' };
      const slug = toSlug(name);
      const exists = await PrepCategory.findOne({ slug }).lean();
      if (exists) return { error: `Category "${name}" already exists.` };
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
      return { success: true, id: String(created._id), name: created.name, slug: created.slug };
    }

    case 'update_prep_category': {
      const cat = await findBySlugOrId(PrepCategory, args.slugOrId);
      if (!cat) return { error: 'Category not found.' };
      if (args.name) cat.name = String(args.name).trim();
      if (args.group && ['Sheets', 'Core CS & AI', 'Other'].includes(args.group)) cat.group = args.group;
      if (args.h1 !== undefined) cat.h1 = String(args.h1).trim();
      if (args.intro !== undefined) cat.intro = String(args.intro).trim();
      await cat.save();
      return { success: true, slug: cat.slug, name: cat.name, group: cat.group };
    }

    case 'delete_prep_category': {
      const key = String(args.slugOrId || '').trim();
      const query = mongoose.Types.ObjectId.isValid(key) ? { _id: key } : { slug: key.toLowerCase() };
      const deleted = await PrepCategory.findOneAndDelete(query).lean();
      if (!deleted) return { error: 'Category not found.' };
      return { success: true, deletedSlug: deleted.slug };
    }

    // ---- PREP ITEMS ----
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
        .select('_id title slug category companyName logoUrl itemType problems.pid')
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
          companyName: i.companyName,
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
        contentPreview: String(item.content || '').slice(0, 3000),
        problemCount: Array.isArray(item.problems) ? item.problems.length : 0,
        problems: (item.problems || []).slice(0, 120).map((p) => ({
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
      const exists = await PrepItem.findOne({ slug }).lean();
      if (exists) return { error: `Prep item with slug "${slug}" already exists.` };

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

      const logoUrl =
        String(args.logoUrl || '').trim() || (companyName ? await resolveLogo(companyName) : '');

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
      return { success: true, id: String(created._id), slug: created.slug, logoUrl: created.logoUrl, url: `/prep/${created.slug}` };
    }

    case 'update_prep_item': {
      const item = await findBySlugOrId(PrepItem, args.slugOrId);
      if (!item) return { error: 'Prep item not found.' };
      ['title', 'category', 'companyName', 'summary', 'content', 'logoUrl'].forEach((k) => {
        if (args[k] !== undefined) item[k] = String(args[k]);
      });
      if (args.refreshLogo && item.companyName) {
        item.logoUrl = await resolveLogo(item.companyName);
      }
      await item.save();
      return { success: true, slug: item.slug, title: item.title, logoUrl: item.logoUrl };
    }

    case 'append_prep_problems': {
      const item = await findBySlugOrId(PrepItem, args.slugOrId);
      if (!item) return { error: 'Prep sheet not found.' };
      const incoming = Array.isArray(args.problems) ? args.problems.filter((p) => p && p.title) : [];
      if (!incoming.length) return { error: 'Provide at least one problem with a title.' };

      const seenTitles = new Set((item.problems || []).map((p) => String(p.title || '').toLowerCase().trim()));
      const seenLinks = new Set((item.problems || []).map((p) => String(p.link || '').toLowerCase().trim()).filter(Boolean));

      let added = 0;
      incoming.forEach((p, idx) => {
        const cleanTitle = String(p.title).trim();
        const cleanLink = String(p.link || '').trim();
        if (seenTitles.has(cleanTitle.toLowerCase()) || (cleanLink && seenLinks.has(cleanLink.toLowerCase()))) {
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

      if (item.problems.length > 0) item.itemType = 'sheet';
      await item.save();
      return { success: true, slug: item.slug, added, totalProblems: item.problems.length, url: `/prep/${item.slug}` };
    }

    case 'delete_prep_problem': {
      const item = await findBySlugOrId(PrepItem, args.slugOrId);
      if (!item) return { error: 'Prep sheet not found.' };
      const target = String(args.pidOrTitle || '').trim().toLowerCase();
      if (!target) return { error: 'pidOrTitle is required.' };

      const before = item.problems.length;
      item.problems = item.problems.filter(
        (p) =>
          String(p.pid || '').toLowerCase() !== target &&
          String(p.title || '').toLowerCase().trim() !== target
      );
      const removed = before - item.problems.length;
      if (removed === 0) return { error: `No problem matched "${args.pidOrTitle}" in ${item.slug}.` };
      await item.save();
      return { success: true, slug: item.slug, removed, remainingProblems: item.problems.length };
    }

    case 'delete_prep_item': {
      const key = String(args.slugOrId || '').trim();
      const query = mongoose.Types.ObjectId.isValid(key) ? { _id: key } : { slug: key.toLowerCase() };
      const deleted = await PrepItem.findOneAndDelete(query).lean();
      if (!deleted) return { error: 'Prep item not found.' };
      return { success: true, deletedSlug: deleted.slug };
    }

    // ---- OA HUBS ----
    case 'list_oa_hubs': {
      const q = String(args.search || '').trim();
      const filter = q ? { company: { $regex: q, $options: 'i' } } : {};
      const items = await OAQuestion.find(filter).select('_id company slug logoUrl links').sort({ company: 1 }).limit(40).lean();
      return {
        count: items.length,
        hubs: items.map((o) => ({ id: String(o._id), company: o.company, slug: o.slug, questionCount: (o.links || []).length }))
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
          difficulty: l.difficulty,
          topic: l.topic,
          examName: l.examName
        }))
      };
    }

    case 'upsert_oa_hub': {
      const company = String(args.company || '').trim();
      const rawLinks = Array.isArray(args.links) ? args.links : [];
      const cleanLinks = rawLinks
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
        return { success: true, slug, added, total: existing.links.length, logoUrl: existing.logoUrl, url: `/oa/${slug}` };
      }

      const logoUrl = String(args.logoUrl || '').trim() || (await resolveLogo(company));
      const created = await OAQuestion.create({
        company,
        slug,
        title: `${company} Online Assessment (OA) Questions (2026-27)`,
        summary: String(args.summary || `Curated ${company} Online Assessment coding questions.`).trim(),
        logoUrl,
        links: cleanLinks
      });
      return { success: true, slug: created.slug, added: cleanLinks.length, logoUrl: created.logoUrl, url: `/oa/${created.slug}` };
    }

    case 'delete_oa_link': {
      const hub = await findBySlugOrId(OAQuestion, args.slugOrId);
      if (!hub) return { error: 'OA hub not found.' };
      const target = String(args.linkIdentifier || '').trim().toLowerCase();
      if (!target) return { error: 'linkIdentifier is required.' };

      const before = hub.links.length;
      hub.links = hub.links.filter(
        (l) =>
          String(l._id || '').toLowerCase() !== target &&
          String(l.url || '').toLowerCase().trim() !== target &&
          String(l.title || '').toLowerCase().trim() !== target
      );
      const removed = before - hub.links.length;
      if (removed === 0) return { error: `No OA link matched "${args.linkIdentifier}" in ${hub.slug}.` };
      await hub.save();
      return { success: true, slug: hub.slug, removed, remainingLinks: hub.links.length };
    }

    case 'delete_oa_hub': {
      const key = String(args.slugOrId || '').trim();
      const query = mongoose.Types.ObjectId.isValid(key) ? { _id: key } : { slug: key.toLowerCase() };
      const deleted = await OAQuestion.findOneAndDelete(query).lean();
      if (!deleted) return { error: 'OA hub not found.' };
      return { success: true, deletedSlug: deleted.slug };
    }

    // ---- INTERVIEW EXPERIENCES ----
    case 'list_experiences': {
      const q = String(args.search || '').trim();
      const filter = q ? { company: { $regex: q, $options: 'i' } } : {};
      const items = await InterviewExperience.find(filter).select('_id company slug logoUrl links').sort({ company: 1 }).limit(40).lean();
      return {
        count: items.length,
        hubs: items.map((e) => ({ id: String(e._id), company: e.company, slug: e.slug, count: (e.links || []).length }))
      };
    }

    case 'get_experience_hub': {
      const hub = await findBySlugOrId(InterviewExperience, args.slugOrId, true);
      if (!hub) return { error: 'Interview experience hub not found.' };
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
          batch: l.batch,
          status: l.status
        }))
      };
    }

    case 'upsert_experience': {
      const company = String(args.company || '').trim();
      const rawLinks = Array.isArray(args.links) ? args.links : [];
      const cleanLinks = rawLinks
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
        return { success: true, slug, added, total: existing.links.length, logoUrl: existing.logoUrl, url: `/experiences/${slug}` };
      }

      const logoUrl = String(args.logoUrl || '').trim() || (await resolveLogo(company));
      const created = await InterviewExperience.create({
        company,
        slug,
        title: `${company} Interview Experiences (2026-27)`,
        summary: String(args.summary || `Curated ${company} interview experiences.`).trim(),
        logoUrl,
        links: cleanLinks
      });
      return { success: true, slug: created.slug, added: cleanLinks.length, logoUrl: created.logoUrl, url: `/experiences/${created.slug}` };
    }

    case 'delete_experience_link': {
      const hub = await findBySlugOrId(InterviewExperience, args.slugOrId);
      if (!hub) return { error: 'Interview experience hub not found.' };
      const target = String(args.linkIdentifier || '').trim().toLowerCase();
      if (!target) return { error: 'linkIdentifier is required.' };

      const before = hub.links.length;
      hub.links = hub.links.filter(
        (l) =>
          String(l._id || '').toLowerCase() !== target &&
          String(l.url || '').toLowerCase().trim() !== target &&
          String(l.title || '').toLowerCase().trim() !== target
      );
      const removed = before - hub.links.length;
      if (removed === 0) return { error: `No experience link matched "${args.linkIdentifier}" in ${hub.slug}.` };
      await hub.save();
      return { success: true, slug: hub.slug, removed, remainingLinks: hub.links.length };
    }

    case 'delete_experience': {
      const key = String(args.slugOrId || '').trim();
      const query = mongoose.Types.ObjectId.isValid(key) ? { _id: key } : { slug: key.toLowerCase() };
      const deleted = await InterviewExperience.findOneAndDelete(query).lean();
      if (!deleted) return { error: 'Interview experience hub not found.' };
      return { success: true, deletedSlug: deleted.slug };
    }

    // ---- GITHUB ----
    case 'github_list_files': {
      const dir = String(args.path || '').replace(/^\/+|\/+$/g, '');
      const apiPath = `/contents${dir ? `/${dir}` : ''}?ref=${encodeURIComponent(GITHUB_BRANCH)}`;
      const entries = await ghFetch(apiPath);
      const list = Array.isArray(entries) ? entries : [entries];
      return {
        repo: GITHUB_REPO,
        branch: GITHUB_BRANCH,
        files: list.map((f) => ({ name: f.name, path: f.path, type: f.type, size: f.size }))
      };
    }

    case 'github_read_file': {
      const filePath = String(args.path || '').replace(/^\/+/, '');
      if (!filePath) return { error: 'path is required.' };
      const data = await ghFetch(`/contents/${filePath}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
      const decoded = data.content ? Buffer.from(data.content, 'base64').toString('utf8') : '';
      return { path: data.path, sha: data.sha, content: decoded.slice(0, 45000) };
    }

    case 'github_commit_file': {
      if (!allowCodeEdits) {
        return { error: 'Code edits are locked. Enable "Allow GitHub Code Edits" in the top bar first.' };
      }
      const filePath = String(args.path || '').replace(/^\/+/, '');
      const content = String(args.content || '');
      const commitMessage = String(args.commitMessage || `Update ${filePath} via Admin AI Agent`).trim();
      if (!filePath || !content) return { error: 'path and complete content are required.' };

      let existingSha;
      try {
        const existing = await ghFetch(`/contents/${filePath}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
        existingSha = existing.sha;
      } catch {
        existingSha = undefined;
      }

      const payload = {
        message: commitMessage,
        content: Buffer.from(content, 'utf8').toString('base64'),
        branch: GITHUB_BRANCH
      };
      if (existingSha) payload.sha = existingSha;

      const result = await ghFetch(`/contents/${filePath}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return {
        success: true,
        path: filePath,
        commitSha: result.commit?.sha,
        commitUrl: result.commit?.html_url,
        note: 'Committed to GitHub. Hosting auto-deploy will apply this live shortly.'
      };
    }

    case 'github_delete_file': {
      if (!allowCodeEdits) {
        return { error: 'Code edits are locked. Enable "Allow GitHub Code Edits" in the top bar first.' };
      }
      const filePath = String(args.path || '').replace(/^\/+/, '');
      const commitMessage = String(args.commitMessage || `Delete ${filePath} via Admin AI Agent`).trim();
      if (!filePath) return { error: 'path is required.' };

      const existing = await ghFetch(`/contents/${filePath}?ref=${encodeURIComponent(GITHUB_BRANCH)}`);
      const result = await ghFetch(`/contents/${filePath}`, {
        method: 'DELETE',
        body: JSON.stringify({
          message: commitMessage,
          sha: existing.sha,
          branch: GITHUB_BRANCH
        })
      });
      return {
        success: true,
        deletedPath: filePath,
        commitSha: result.commit?.sha,
        note: 'Deleted from GitHub. Hosting auto-deploy will apply this live shortly.'
      };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
};

// ---------------- ROUTES ----------------

router.get('/status', verifyAdmin, (req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(GEMINI_API_KEY),
    githubConfigured: Boolean(GITHUB_PAT),
    repo: GITHUB_REPO,
    branch: GITHUB_BRANCH,
    model: GEMINI_MODEL
  });
});

router.post('/chat', verifyAdmin, async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ message: 'GEMINI_API_KEY is missing in server environment variables.' });
    }

    const body = await readBody(req);
    const messages = Array.isArray(body.messages) ? body.messages.slice(-16) : [];
    const allowCodeEdits = Boolean(body.allowCodeEdits);

    if (!messages.length) {
      return res.status(400).json({ message: 'Please enter a command or question.' });
    }

    const systemInstruction = {
      parts: [
        {
          text: [
            'You are the TechUpdates Admin AI Agent with complete control over TechUpdates (techupdates.me).',
            'Capabilities:',
            '- Jobs: fetch & analyze career URLs (fetch_webpage_text), publish cleanly formatted listings (create_job), edit, refresh logos, and delete.',
            '- Prep Hub: create/edit/delete categories, create/edit/delete sheets & guides, append new problems to existing sheets (append_prep_problems), and delete individual problems (delete_prep_problem).',
            '- OA Questions & Interview Experiences: create/append company hubs, inspect links, delete individual links (delete_oa_link / delete_experience_link), or delete entire hubs.',
            '- Logos: update_company_logo updates or auto-resolves company logos across the entire site using the exact same favicon utility as the GitHub Actions job pipeline.',
            '- Website Code & Features: list, read, commit, and delete files in GitHub (requires Allow GitHub Code Edits toggle).',
            'Rules:',
            '1. When adding a job from a URL, call fetch_webpage_text first to analyze the full JD. Format the job content cleanly with Role Overview, Eligibility & Batch, Required Skills, and Stipend/CTC (if listed). Leave logoUrl empty so create_job auto-resolves the official company logo.',
            '2. Before deleting a single problem or link, call get_prep_item / get_oa_hub / get_experience_hub if you need the exact pid, title, or link ID.',
            '3. Always read existing files with github_read_file before modifying them, and always commit complete files—never partial snippets.',
            '4. Report every action concisely with live URLs or IDs.'
          ].join('\n')
        }
      ]
    };

    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.text || '') }]
    }));

    const actionsTaken = [];
    let finalReply = '';

    for (let step = 0; step < 12; step++) {
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        GEMINI_MODEL
      )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

      const geminiRes = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction,
          contents,
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }]
        })
      });

      const data = await geminiRes.json();
      if (!geminiRes.ok) {
        const msg = data?.error?.message || `Gemini API error (${geminiRes.status})`;
        return res.status(502).json({ message: msg });
      }

      const candidate = data?.candidates?.[0];
      const modelContent = candidate?.content;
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
        let result;
        try {
          result = await executeTool(name, args || {}, { allowCodeEdits });
        } catch (toolErr) {
          result = { error: toolErr.message || 'Tool execution failed' };
        }
        actionsTaken.push({
          tool: name,
          ok: !result.error,
          summary:
            result.error ||
            result.url ||
            result.slug ||
            result.deletedSlug ||
            result.deletedPath ||
            result.path ||
            'Done'
        });
        responseParts.push({
          functionResponse: {
            name,
            response: { result }
          }
        });
      }

      contents.push({ role: 'user', parts: responseParts });
    }

    res.json({
      reply: finalReply || 'Completed requested actions.',
      actionsTaken
    });
  } catch (err) {
    console.error('POST /api/admin-agent/chat error:', err);
    res.status(500).json({ message: err.message || 'Agent execution failed.' });
  }
});

module.exports = router;
