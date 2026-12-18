const express = require('express');
const crypto = require('crypto');
const User = require('../models/User');

const router = express.Router();

const SITE_URL = (process.env.SITE_URL || 'https://techupdates.me').replace(/\/$/, '');
const AUTH_SECRET = process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || 'techupdates-dev-secret-change-me';
const COOKIE_NAME = 'tu_session';
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// ---------------- BODY PARSER GUARD ----------------

const readBody = (req) =>
  new Promise((resolve) => {
    if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
      return resolve(req.body);
    }

    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) req.destroy();
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        const params = new URLSearchParams(raw);
        const obj = {};
        for (const [k, v] of params.entries()) obj[k] = v;
        resolve(obj);
      }
    });
    req.on('error', () => resolve({}));
  });

// ---------------- PASSWORD & TOKEN HELPERS ----------------

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
};

const verifyPassword = (password, storedHash) => {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
};

const signToken = (payloadObj) => {
  const data = Buffer.from(
    JSON.stringify({ ...payloadObj, exp: Date.now() + TOKEN_TTL_MS })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
};

const verifyToken = (token) => {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed || !parsed.uid || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
};

const parseCookies = (req) => {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx === -1) return;
    const k = pair.slice(0, idx).trim();
    const v = pair.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
};

const setSessionCookie = (res, user) => {
  const token = signToken({ uid: String(user._id) });
  const isProd = process.env.NODE_ENV === 'production';
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(TOKEN_TTL_MS / 1000)}`
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
};

const clearSessionCookie = (res) => {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
};

const sanitizeUser = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  avatar: u.avatar || '',
  provider: u.provider || 'local',
  solvedProblems: Array.isArray(u.solvedProblems) ? u.solvedProblems : [],
  streak: u.streak || { lastDate: '', count: 0 },
  savedJobs: Array.isArray(u.savedJobs) ? u.savedJobs : []
});

const getAuthUser = async (req) => {
  const cookies = parseCookies(req);
  const payload = verifyToken(cookies[COOKIE_NAME]);
  if (!payload) return null;
  return User.findById(payload.uid).lean();
};

const getBaseUrl = (req) => {
  if (process.env.SITE_URL) return SITE_URL;
  return `${req.protocol}://${req.get('host')}`;
};

// ---------------- EMAIL / PASSWORD AUTH ----------------

router.post('/signup', async (req, res) => {
  try {
    const body = await readBody(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!name || name.length < 2) {
      return res.status(400).json({ message: 'Please enter your full name.' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists. Please sign in.' });
    }

    const user = await User.create({
      name,
      email,
      passwordHash: hashPassword(password),
      provider: 'local'
    });

    setSessionCookie(res, user);
    res.status(201).json({ user: sanitizeUser(user) });
  } catch (err) {
    console.error('POST /api/auth/signup error:', err);
    res.status(500).json({ message: 'Failed to create account. Please try again.' });
  }
});

router.post('/signin', async (req, res) => {
  try {
    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (!user.passwordHash) {
      return res.status(400).json({
        message: `This account uses ${user.provider}. Please click "Continue with ${user.provider === 'google' ? 'Google' : 'GitHub'}".`
      });
    }
    if (!verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    setSessionCookie(res, user);
    res.json({ user: sanitizeUser(user) });
  } catch (err) {
    console.error('POST /api/auth/signin error:', err);
    res.status(500).json({ message: 'Failed to sign in. Please try again.' });
  }
});

router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get('/me', async (req, res) => {
  try {
    const user = await getAuthUser(req);
    res.set('Cache-Control', 'no-store');
    if (!user) return res.json({ user: null });
    res.json({ user: sanitizeUser(user) });
  } catch {
    res.json({ user: null });
  }
});

// Sync solved DSA problems & streak between browser localStorage and MongoDB
router.post('/sync-progress', async (req, res) => {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) return res.status(401).json({ message: 'Not signed in' });

    const body = await readBody(req);
    const incomingSolved = Array.isArray(body.solvedProblems)
      ? body.solvedProblems.map((s) => String(s)).slice(0, 5000)
      : [];
    const mergedSolved = [...new Set([...(authUser.solvedProblems || []), ...incomingSolved])];

    const incomingStreak = body.streak && typeof body.streak === 'object' ? body.streak : null;
    const nextStreak =
      incomingStreak && Number(incomingStreak.count || 0) >= Number(authUser.streak?.count || 0)
        ? { lastDate: String(incomingStreak.lastDate || ''), count: Number(incomingStreak.count || 0) }
        : authUser.streak || { lastDate: '', count: 0 };

    const updated = await User.findByIdAndUpdate(
      authUser._id,
      { $set: { solvedProblems: mergedSolved, streak: nextStreak } },
      { returnDocument: 'after' }
    ).lean();

    res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    console.error('POST /api/auth/sync-progress error:', err);
    res.status(500).json({ message: 'Failed to sync progress' });
  }
});

// ---------------- GOOGLE OAUTH ----------------

router.get('/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return res.redirect('/signin?error=google_not_configured');
  }
  const redirectUri = `${getBaseUrl(req)}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account'
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

router.get('/google/callback', async (req, res) => {
  try {
    const code = String(req.query.code || '');
    if (!code) return res.redirect('/signin?error=google_failed');

    const redirectUri = `${getBaseUrl(req)}/api/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || '',
        client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
        redirect_uri: redirectUri,
        grant_type: 'authorization_code'
      })
    });

    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) return res.redirect('/signin?error=google_failed');

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const profile = await profileRes.json();
    if (!profile.email) return res.redirect('/signin?error=google_failed');

    const email = String(profile.email).toLowerCase();
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        name: profile.name || email.split('@')[0],
        email,
        provider: 'google',
        providerId: String(profile.id || ''),
        avatar: profile.picture || ''
      });
    } else if (!user.avatar && profile.picture) {
      user.avatar = profile.picture;
      await user.save();
    }

    setSessionCookie(res, user);
    res.redirect('/');
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    res.redirect('/signin?error=google_failed');
  }
});

// ---------------- GITHUB OAUTH ----------------

router.get('/github', (req, res) => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return res.redirect('/signin?error=github_not_configured');
  }
  const redirectUri = `${getBaseUrl(req)}/api/auth/github/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'read:user user:email'
  });
  res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
});

router.get('/github/callback', async (req, res) => {
  try {
    const code = String(req.query.code || '');
    if (!code) return res.redirect('/signin?error=github_failed');

    const redirectUri = `${getBaseUrl(req)}/api/auth/github/callback`;
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID || '',
        client_secret: process.env.GITHUB_CLIENT_SECRET || '',
        code,
        redirect_uri: redirectUri
      })
    });

    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) return res.redirect('/signin?error=github_failed');

    const ghHeaders = {
      Authorization: `Bearer ${tokenData.access_token}`,
      'User-Agent': 'TechUpdates-App',
      Accept: 'application/vnd.github+json'
    };

    const [userRes, emailsRes] = await Promise.all([
      fetch('https://api.github.com/user', { headers: ghHeaders }),
      fetch('https://api.github.com/user/emails', { headers: ghHeaders })
    ]);

    const ghUser = await userRes.json();
    const ghEmails = await emailsRes.json();
    const primaryEmail =
      (Array.isArray(ghEmails) && (ghEmails.find((e) => e.primary && e.verified) || ghEmails[0])?.email) ||
      ghUser.email;

    if (!primaryEmail) return res.redirect('/signin?error=github_failed');

    const email = String(primaryEmail).toLowerCase();
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        name: ghUser.name || ghUser.login || email.split('@')[0],
        email,
        provider: 'github',
        providerId: String(ghUser.id || ''),
        avatar: ghUser.avatar_url || ''
      });
    } else if (!user.avatar && ghUser.avatar_url) {
      user.avatar = ghUser.avatar_url;
      await user.save();
    }

    setSessionCookie(res, user);
    res.redirect('/');
  } catch (err) {
    console.error('GitHub OAuth callback error:', err);
    res.redirect('/signin?error=github_failed');
  }
});

module.exports = router;
