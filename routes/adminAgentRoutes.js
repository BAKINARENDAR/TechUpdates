const express = require('express');
const crypto = require('crypto');
const Job = require('../models/Job');
const DailyStat = require('../models/DailyStat');
const PrepCategory = require('../models/PrepCategory');
const PrepItem = require('../models/PrepItem');
const OAQuestion = require('../models/OAQuestion');
const InterviewExperience = require('../models/InterviewExperience');
const { fetchWebpageText, detectSourceFromText } = require('../utils/experienceAnalyzer');
const {
  ASSIST_PROMPTS,
  parseJsonSafe,
  parseGeneratedArticleResponse,
  extractCodeSnippetsFromText,
  countExtractedQuestions,
  normalizeGeneratedArticle,
  stripMarkdownToPlainText
} = require('../utils/experienceGenerator');
const {
  TOOL_DECLARATIONS,
  WRITE_TOOLS,
  OPENAI_TOOLS,
  COMPACT_OPENAI_TOOLS,
  executeTool,
  summarizeToolResult
} = require('../utils/adminAgentTools');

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
const ADMIN_TOKEN_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_AGENT_STEPS = 12;
const PROVIDER_TIMEOUT_MS = 45000;

const getISTDateKey = (offsetDays = 0) => {
  const now = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);
};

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
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true;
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

// ---------------- HISTORY & TOKEN TRIMMING ----------------

const buildCanonicalHistory = (rawMessages) => {
  const recent = (Array.isArray(rawMessages) ? rawMessages : []).slice(-6);
  return recent.map((m, idx) => {
    const isLast = idx === recent.length - 1;
    const role = m.role === 'assistant' ? 'assistant' : 'user';
    const textParts = [];
    const images = [];

    if (String(m.text || '').trim()) textParts.push(String(m.text).trim());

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
      messages.push({
        role: 'tool',
        tool_call_id: entry.callId,
        content: JSON.stringify(entry.result || {}).slice(0, compact ? 3500 : 12000)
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
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(target.model)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const resp = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents: toGeminiContents(history),
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }]
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(`Gemini (${target.model}) ${resp.status}: ${data?.error?.message || 'Request failed'}`);
    }
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts) || !parts.length) {
      throw new Error(`Gemini (${target.model}) returned empty content.`);
    }
    const text = parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('\n').trim();
    const toolCalls = parts.filter((p) => p.functionCall).map((p, idx) => ({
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
  const resp = await fetchWithTimeout(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: target.model,
      messages: toOpenAIMessages(systemText, history, {
        includeImages: target.vision,
        compact: target.compact,
        turnStartIndex
      }),
      tools: target.compact ? COMPACT_OPENAI_TOOLS : OPENAI_TOOLS,
      tool_choice: 'auto',
      temperature: 0.2
    })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(`${target.provider} (${target.model}) ${resp.status}: ${data?.error?.message || data?.message || 'Request failed'}`);
  }
  const msg = data?.choices?.[0]?.message;
  if (!msg) throw new Error(`${target.provider} (${target.model}) returned empty message.`);

  const text = typeof msg.content === 'string' ? msg.content.trim() : '';
  const toolCalls = Array.isArray(msg.tool_calls)
    ? msg.tool_calls.map((tc, idx) => {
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
      }).filter((tc) => tc.name)
    : [];
  return { text, toolCalls, geminiRawParts: null };
};

const callAssistProvider = async (target, systemText, userText) => {
  if (target.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(target.model)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const resp = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents: [{ role: 'user', parts: [{ text: userText }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 8192 }
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(`Gemini (${target.model}) ${resp.status}: ${data?.error?.message || 'Request failed'}`);
    }
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text = parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('\n').trim();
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
      temperature: 0.3,
      max_tokens: 8192
    })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(`${target.provider} (${target.model}) ${resp.status}: ${data?.error?.message || data?.message || 'Request failed'}`);
  }
  const text = String(data?.choices?.[0]?.message?.content || '').trim();
  if (!text) throw new Error(`${target.provider} (${target.model}) returned empty text.`);
  return text;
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

const runAssistWithFallback = async (chain, systemText, userText) => {
  const errors = [];
  for (let i = 0; i < chain.length; i++) {
    const target = chain[i];
    try {
      const text = await callAssistProvider(target, systemText, userText);
      return { text, target, fallbackUsed: i > 0, errors };
    } catch (err) {
      errors.push(err.message || `${target.provider} failed`);
    }
  }
  const fatal = new Error(`All AI providers failed:\n- ${errors.join('\n- ')}`);
  fatal.status = 502;
  throw fatal;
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

    res.json({
      token: signAdminToken(),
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

router.get('/overview', verifyAdmin, async (req, res) => {
  try {
    const [jobs, activeJobs, expiredJobs, categories, prepItems, oaHubs, experiences, recentJobs] = await Promise.all([
      Job.countDocuments(),
      Job.countDocuments({ isActive: { $ne: false } }),
      Job.countDocuments({ isActive: false }),
      PrepCategory.countDocuments(),
      PrepItem.countDocuments(),
      OAQuestion.countDocuments(),
      InterviewExperience.countDocuments(),
      Job.find({}).select('_id title company location source isActive createdAt').sort({ createdAt: -1 }).limit(5).lean()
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

// Persistent page views & apply clicks analytics (independent of job deletions)
router.get('/stats', verifyAdmin, async (req, res) => {
  try {
    const selectedDate = String(req.query.date || '').trim() || getISTDateKey(0);
    const todayKey = getISTDateKey(0);
    const yesterdayKey = getISTDateKey(-1);
    const monthPrefix = todayKey.slice(0, 7);

    const allStats = await DailyStat.find().sort({ date: 1 }).lean();

    let todayViews = 0;
    let todayClicks = 0;
    let yesterdayViews = 0;
    let yesterdayClicks = 0;
    let selectedViews = 0;
    let selectedClicks = 0;
    let monthlyViews = 0;
    let monthlyClicks = 0;
    let overallViews = 0;
    let overallClicks = 0;

    const statsMap = {};
    for (const s of allStats) {
      const v = Number(s.views) || 0;
      const c = Number(s.clicks) || 0;
      statsMap[s.date] = { views: v, clicks: c };

      overallViews += v;
      overallClicks += c;

      if (s.date === todayKey) {
        todayViews = v;
        todayClicks = c;
      }
      if (s.date === yesterdayKey) {
        yesterdayViews = v;
        yesterdayClicks = c;
      }
      if (s.date === selectedDate) {
        selectedViews = v;
        selectedClicks = c;
      }
      if (s.date.startsWith(monthPrefix)) {
        monthlyViews += v;
        monthlyClicks += c;
      }
    }

    const history = [];
    for (let i = 13; i >= 0; i--) {
      const key = getISTDateKey(-i);
      const entry = statsMap[key] || { views: 0, clicks: 0 };
      history.push({ date: key, views: entry.views, clicks: entry.clicks });
    }

    res.set('Cache-Control', 'no-store');
    res.json({
      todayKey,
      yesterdayKey,
      selectedDate,
      today: { views: todayViews, clicks: todayClicks },
      yesterday: { views: yesterdayViews, clicks: yesterdayClicks },
      selected: { views: selectedViews, clicks: selectedClicks },
      monthly: { views: monthlyViews, clicks: monthlyClicks },
      overall: { views: overallViews, clicks: overallClicks },
      history
    });
  } catch (err) {
    console.error('GET /api/admin-agent/stats error:', err);
    res.status(500).json({ message: 'Failed to load persistent analytics.' });
  }
});

// Inline TU Bot popup helper
router.post('/assist', verifyAdmin, async (req, res) => {
  try {
    const body = await readBody(req);
    const rawMode = String(body.mode || 'general').trim();
    const mode = rawMode === 'rewrite_experience' ? 'original_experience' : rawMode;
    const instruction = String(body.instruction || '').trim();
    const url = String(body.url || '').trim();
    const rawTextInput = String(body.rawText || '').trim();
    const codeInput = String(body.code || '').trim();
    const contextText = String(body.context || '').trim();
    const requestedModel = String(body.model || DEFAULT_MODEL).trim();

    if (!instruction && !url && !rawTextInput && !codeInput && !contextText) {
      return res.status(400).json({ message: 'Paste text, a link, code, or an instruction first.' });
    }

    const chain = buildProviderChain(requestedModel);
    if (!chain.length) {
      return res.status(500).json({ message: 'No AI API keys configured.' });
    }

    let fetchedMeta = null;
    let fetchError = '';
    let fetchedBlock = '';

    if (url && /^https?:\/\//i.test(url)) {
      const isExpMode = mode === 'analyze_experience' || mode === 'original_experience';
      try {
        const page = await fetchWebpageText(url, 14000, 10000, isExpMode);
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
            `Page Text:\n${page.text.slice(0, 12000)}`
          ].filter(Boolean).join('\n');
        } else {
          fetchError = rawTextInput
            ? 'Source URL blocked access — using your pasted Text Only content.'
            : 'Source page blocked automated access. Paste the text in the Text Only tab.';
        }
      } catch (err) {
        fetchError = rawTextInput
          ? 'Could not fetch URL — using your pasted Text Only content.'
          : (err.message || 'Failed to fetch URL.');
      }
    }

    // Two-step Exhaustive Question & Fact Extraction -> Adaptive Original SEO Article
    if (mode === 'original_experience') {
      const fallbackRaw = (!rawTextInput && !fetchedBlock && instruction.length > 260) ? instruction : '';
      const sourceRaw = rawTextInput || fallbackRaw || fetchedBlock;
      if (!sourceRaw && !codeInput) {
        return res.status(400).json({
          message: fetchError || 'Paste the interview report into the Text Only tab before running TU Bot.'
        });
      }

      const { cleanText, codeBlocks, combinedCode } = extractCodeSnippetsFromText(sourceRaw);
      const effectiveCode = codeInput
        ? (combinedCode && !codeInput.includes(codeBlocks[0]?.code?.slice(0, 40) || '__none__')
            ? `${codeInput}\n\n${combinedCode}`
            : codeInput)
        : combinedCode;

      const detectedSource = detectSourceFromText(sourceRaw, url);
      const step1Input = [
        contextText ? `Known Context:\n${contextText.slice(0, 2000)}` : '',
        url ? `Reference URL (source detection only, DO NOT output): ${url}` : '',
        `Detected Source Hint: ${detectedSource}`,
        cleanText ? `Pasted Report Text (extract EVERY single question, follow-up, constraint, and round detail):\n${cleanText.slice(0, 18000)}` : '',
        effectiveCode ? `Code snippets present (count=${codeBlocks.length || 1}). Note which question/round each snippet maps to via codeSnippetRef.` : ''
      ].filter(Boolean).join('\n\n');

      const step1 = await runAssistWithFallback(chain, ASSIST_PROMPTS.extract_experience_facts.system, step1Input);
      const facts = parseJsonSafe(step1.text) || {
        company: '',
        role: 'SDE / Intern',
        offerType: '',
        verdict: '',
        batch: '',
        source: detectedSource,
        contentProfile: 'multi-round-loop',
        recommendedSections: [],
        rounds: [],
        unassignedQuestions: [],
        keyTakeaways: []
      };
      if (!facts.source || facts.source === 'TechUpdates') {
        facts.source = detectedSource;
      }

      const extractedQuestionCount = countExtractedQuestions(facts);
      const adminTweaks = fallbackRaw ? '' : instruction;

      // Step 2 outputs ===META_JSON=== + ===ARTICLE_MARKDOWN=== so code blocks never break JSON
      const step2Input = [
        `Extracted Facts & All Questions (JSON):\n${JSON.stringify(facts, null, 2)}`,
        `Verification Requirement: ${extractedQuestionCount} distinct question(s) were extracted above. Include and clearly explain ALL ${extractedQuestionCount} question(s) and their follow-ups in the ===ARTICLE_MARKDOWN=== section. Adapt section headings naturally to this report. Use NO LaTeX ($...$ or \\cdot).`,
        contextText ? `Admin Context:\n${contextText.slice(0, 1500)}` : '',
        adminTweaks ? `Admin Editorial Instructions:\n${adminTweaks}` : '',
        effectiveCode ? `Code Snippets (place clean, comment-free equivalent fenced code blocks inside the matching question section):\n${effectiveCode.slice(0, 12000)}` : ''
      ].filter(Boolean).join('\n\n');

      const step2 = await runAssistWithFallback(chain, ASSIST_PROMPTS.write_original_experience.system, step2Input);
      const parsedOut = parseGeneratedArticleResponse(step2.text);
      const normalized = normalizeGeneratedArticle(
        { ...parsedOut.meta, content: parsedOut.content },
        facts,
        { url, detectedSource }
      );

      return res.json({
        mode: 'original_experience',
        text: normalized.content,
        data: normalized,
        extractedFacts: facts,
        extractedQuestionCount,
        extractedCode: effectiveCode,
        fetchedMeta,
        fetchError,
        usedModel: `${step2.target.provider}:${step2.target.model}`,
        fallbackUsed: step1.fallbackUsed || step2.fallbackUsed
      });
    }

    const promptKey = ASSIST_PROMPTS[mode] ? mode : 'general';
    const promptSpec = ASSIST_PROMPTS[promptKey];
    const userSections = [];
    if (instruction) userSections.push(`Admin Instruction:\n${instruction}`);
    if (contextText) userSections.push(`Current Field Context:\n${contextText.slice(0, 6000)}`);
    if (url) userSections.push(`Reference URL:\n${url}`);
    if (rawTextInput) userSections.push(`Pasted Text Only Content:\n${rawTextInput.slice(0, 14000)}`);
    if (fetchedBlock) userSections.push(fetchedBlock);
    if (codeInput) userSections.push(`Code:\n\`\`\`\n${codeInput.slice(0, 12000)}\n\`\`\``);

    const result = await runAssistWithFallback(chain, promptSpec.system, userSections.join('\n\n'));
    const finalOutputText = promptSpec.plainText
      ? stripMarkdownToPlainText(result.text)
      : result.text;
    const parsedData = promptSpec.expectJson ? parseJsonSafe(finalOutputText) : null;

    res.json({
      mode: promptKey,
      text: finalOutputText,
      data: parsedData,
      fetchedMeta,
      fetchError,
      usedModel: `${result.target.provider}:${result.target.model}`,
      fallbackUsed: result.fallbackUsed
    });
  } catch (err) {
    console.error('POST /api/admin-agent/assist error:', err);
    res.status(err.status || 500).json({ message: err.message || 'TU Bot assist failed.' });
  }
});

// Existing full-chat endpoint kept intact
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
