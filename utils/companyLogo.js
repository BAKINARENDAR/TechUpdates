const domainCache = new Map();
const MAX_CACHE_ENTRIES = 2000;

const THIRD_PARTY_ATS_REGEX =
  /(myworkdayjobs\.com|greenhouse\.io|lever\.co|ashbyhq\.com|icims\.com|smartrecruiters\.com|workable\.com|bamboohr\.com|taleo\.net|successfactors\.com|zohorecruit\.|keka\.com|darwinbox\.|rippling\.com|jobvite\.com|eightfold\.ai|oraclecloud\.com|recruitee\.com|breezy\.hr|applytojob\.com|naukri\.com|linkedin\.com|indeed\.com|unstop\.com|internshala\.com|wellfound\.com|instahyre\.com|hirist\.|superset\.|joinsuperset\.com|forms\.gle|docs\.google\.com|typeform\.com|airtable\.com|bit\.ly|tinyurl\.com|linktr\.ee|glassdoor\.com|cutshort\.io|cuvette\.tech|hackerearth\.com|hackerrank\.com|myamcat\.com|cocubes\.com|mettl\.com|shl\.com|phenompeople\.com|avature\.net|ultipro\.com|adp\.com|brassring\.com)/i;

const MULTI_PART_TLDS = new Set([
  'co.in', 'org.in', 'net.in', 'ac.in', 'edu.in', 'gov.in',
  'co.uk', 'org.uk', 'ac.uk',
  'com.au', 'com.sg', 'com.br', 'co.jp', 'co.kr', 'co.nz', 'co.za', 'com.mx', 'com.cn'
]);

const buildGoogleFaviconUrl = (domain, size = 128) =>
  `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=${size}`;

const cleanCompanyName = (raw = '') =>
  String(raw || '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/\b(private\s+limited|pvt\.?\s*ltd\.?|limited|ltd\.?|inc\.?|llc|corp\.?|corporation|india|global)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const extractRootDomain = (input = '') => {
  try {
    const withProto = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    const host = new URL(withProto).hostname.toLowerCase().replace(/^www\./, '');
    if (!host || !host.includes('.') || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return '';

    const parts = host.split('.').filter(Boolean);
    if (parts.length <= 2) return host;

    const lastTwo = parts.slice(-2).join('.');
    if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
      return parts.slice(-3).join('.');
    }
    return lastTwo;
  } catch {
    return '';
  }
};

const fetchWithTimeout = async (url, options = {}, timeoutMs = 3500) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

// Verifies Google actually has a real favicon (200 OK) rather than returning its 404 grey globe
const verifyGoogleFavicon = async (domain) => {
  if (!domain) return false;
  try {
    const url = buildGoogleFaviconUrl(domain, 128);
    const res = await fetchWithTimeout(url, { method: 'GET', redirect: 'follow' }, 3000);
    if (res.body && typeof res.body.cancel === 'function') {
      await res.body.cancel().catch(() => {});
    }
    return res.ok;
  } catch {
    return false;
  }
};

// Tier 1: Clearbit Autocomplete (returns real official domain for any company worldwide, no key required)
const lookupDomainViaClearbit = async (companyName) => {
  const queries = [companyName, cleanCompanyName(companyName)].filter(
    (q, idx, arr) => q && arr.indexOf(q) === idx
  );

  for (const q of queries) {
    try {
      const url = `https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(q)}`;
      const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 3000);
      if (!res.ok) continue;

      const list = await res.json();
      if (!Array.isArray(list) || !list.length) continue;

      const normTarget = cleanCompanyName(q).toLowerCase();
      const targetCompact = normTarget.replace(/[^a-z0-9]/g, '');

      const scored = list
        .filter((item) => item && item.domain)
        .map((item) => {
          const itemName = cleanCompanyName(item.name || '').toLowerCase();
          const itemCompact = itemName.replace(/[^a-z0-9]/g, '');
          const domBase = String(item.domain).toLowerCase().split('.')[0].replace(/[^a-z0-9]/g, '');
          let score = 0;

          if (itemName === normTarget || itemCompact === targetCompact) score += 100;
          else if (domBase === targetCompact) score += 90;
          else if (itemName.startsWith(normTarget) || normTarget.startsWith(itemName)) score += 60;
          else if (itemCompact.includes(targetCompact) || targetCompact.includes(domBase)) score += 40;

          return { domain: extractRootDomain(item.domain), score };
        })
        .filter((x) => x.domain && x.score >= 40)
        .sort((a, b) => b.score - a.score);

      for (const candidate of scored.slice(0, 3)) {
        if (await verifyGoogleFavicon(candidate.domain)) {
          return candidate.domain;
        }
      }
      if (scored[0]) return scored[0].domain;
    } catch {
      // Move to next fallback
    }
  }
  return '';
};

// Tier 2: Wikidata Public API (official website P856 for companies, banks, startups)
const lookupDomainViaWikidata = async (companyName) => {
  const query = cleanCompanyName(companyName) || companyName;
  if (!query) return '';

  try {
    const headers = {
      Accept: 'application/json',
      'User-Agent': 'TechUpdatesJobPortal/1.0 (https://techupdates.me)'
    };
    const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=en&format=json&limit=5`;
    const searchRes = await fetchWithTimeout(searchUrl, { headers }, 3500);
    if (!searchRes.ok) return '';

    const searchData = await searchRes.json();
    const candidates = Array.isArray(searchData.search) ? searchData.search : [];
    if (!candidates.length) return '';

    const orgHint = /(company|corporation|enterprise|bank|software|technology|tech|startup|firm|conglomerate|platform|retail|financial|consulting|semiconductor|telecom|service|developer|marketplace|fintech)/i;
    const prioritized = [...candidates].sort((a, b) => {
      const aMatch = orgHint.test(a.description || '') ? 1 : 0;
      const bMatch = orgHint.test(b.description || '') ? 1 : 0;
      return bMatch - aMatch;
    });

    const ids = prioritized.slice(0, 4).map((c) => c.id).join('|');
    const entityUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(ids)}&props=claims&format=json`;
    const entityRes = await fetchWithTimeout(entityUrl, { headers }, 3500);
    if (!entityRes.ok) return '';

    const entityData = await entityRes.json();
    const entities = entityData.entities || {};

    for (const c of prioritized.slice(0, 4)) {
      const claims = entities[c.id] && entities[c.id].claims;
      const p856 = claims && claims.P856 && claims.P856[0];
      const website = p856 && p856.mainsnak && p856.mainsnak.datavalue && p856.mainsnak.datavalue.value;
      if (!website) continue;

      const domain = extractRootDomain(website);
      if (domain && (await verifyGoogleFavicon(domain))) {
        return domain;
      }
    }
  } catch {
    // Move to next fallback
  }
  return '';
};

// Tier 3: Verified Multi-TLD Probe (.com, .in, .io, .ai, .co, .org, .tech)
const probeCommonTlds = async (companyName) => {
  const slug = cleanCompanyName(companyName).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!slug || slug.length < 2) return '';

  const tlds = ['.com', '.in', '.io', '.ai', '.co', '.org', '.tech'];
  const checks = await Promise.all(
    tlds.map(async (tld) => {
      const domain = `${slug}${tld}`;
      const ok = await verifyGoogleFavicon(domain);
      return ok ? domain : '';
    })
  );

  return checks.find(Boolean) || '';
};

const saveToCache = (key, domain) => {
  if (!key) return;
  if (domainCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = domainCache.keys().next().value;
    domainCache.delete(oldestKey);
  }
  domainCache.set(key, domain);
};

// Main on-demand resolver: returns { domain, logoUrl } for ANY company
const resolveCompanyFavicon = async (company = '', applyLink = '') => {
  const rawCompany = String(company || '').trim();
  const rawLink = String(applyLink || '').trim();

  // 1. Check Apply Link domain first (if it's the company's own career site, not an ATS)
  if (rawLink) {
    try {
      const host = new URL(rawLink).hostname.toLowerCase();
      if (host && !THIRD_PARTY_ATS_REGEX.test(host)) {
        const root = extractRootDomain(host);
        if (root && (await verifyGoogleFavicon(root))) {
          return { domain: root, logoUrl: buildGoogleFaviconUrl(root, 128) };
        }
      }
    } catch {
      // Ignore invalid applyLink URL
    }
  }

  if (!rawCompany) {
    return { domain: '', logoUrl: '' };
  }

  const cacheKey = rawCompany.toLowerCase().replace(/\s+/g, ' ');
  if (domainCache.has(cacheKey)) {
    const cachedDomain = domainCache.get(cacheKey);
    return {
      domain: cachedDomain,
      logoUrl: cachedDomain ? buildGoogleFaviconUrl(cachedDomain, 128) : ''
    };
  }

  // 2. Live global company -> domain lookup (Clearbit Autocomplete -> Wikidata -> Multi-TLD probe)
  let domain = await lookupDomainViaClearbit(rawCompany);
  if (!domain) domain = await lookupDomainViaWikidata(rawCompany);
  if (!domain) domain = await probeCommonTlds(rawCompany);

  saveToCache(cacheKey, domain || '');

  return {
    domain: domain || '',
    logoUrl: domain ? buildGoogleFaviconUrl(domain, 128) : ''
  };
};

// Accepts explicit URL, bare domain (e.g. "juspay.in"), or resolves automatically on demand
const resolveLogoInput = async (rawLogo = '', company = '', applyLink = '') => {
  const trimmed = String(rawLogo || '').trim();
  if (trimmed) {
    if (/^(https?:\/\/|\/)/i.test(trimmed)) return trimmed;
    const domain = extractRootDomain(trimmed);
    if (domain) return buildGoogleFaviconUrl(domain, 128);
  }
  const { logoUrl } = await resolveCompanyFavicon(company, applyLink);
  return logoUrl;
};

module.exports = {
  buildGoogleFaviconUrl,
  resolveCompanyFavicon,
  resolveLogoInput
};
