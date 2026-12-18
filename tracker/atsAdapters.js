const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const fetchJson = async (url, options = {}, timeoutMs = 15000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': UA,
        Accept: 'application/json, text/plain, */*',
        'Accept-Language': 'en-IN,en-US;q=0.9,en;q=0.8',
        ...(options.headers || {})
      }
    });
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
};

const fetchGreenhouse = async (p) => {
  if (!p.slug && !p.api_url) return [];
  const url =
    p.api_url ||
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(p.slug)}/jobs`;
  const data = await fetchJson(url);
  const jobs = Array.isArray(data.jobs) ? data.jobs : [];
  return jobs.map((j) => ({
    company: p.name,
    title: j.title || '',
    location: j.location?.name || '',
    applyLink: j.absolute_url || '',
    postedAt: j.first_published || j.updated_at || null
  }));
};

const fetchLever = async (p) => {
  if (!p.slug && !p.api_url) return [];
  const url =
    p.api_url ||
    `https://api.lever.co/v0/postings/${encodeURIComponent(p.slug)}?mode=json`;
  const jobs = await fetchJson(url, {}, 28000);
  if (!Array.isArray(jobs)) return [];
  return jobs.map((j) => {
    const locs = [
      j.categories?.location,
      ...(j.categories?.allLocations || [])
    ].filter(Boolean);
    return {
      company: p.name,
      title: j.text || '',
      location: [...new Set(locs)].join(' | '),
      applyLink: j.hostedUrl || '',
      postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : null
    };
  });
};

const fetchAshby = async (p) => {
  if (!p.slug && !p.api_url) return [];
  const url =
    p.api_url ||
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(p.slug)}`;
  const data = await fetchJson(url, {}, 22000);
  const jobs = Array.isArray(data.jobs) ? data.jobs : [];
  return jobs
    .filter((j) => j.isListed !== false)
    .map((j) => {
      const secondary = (j.secondaryLocations || [])
        .map((s) => (typeof s === 'string' ? s : s?.location))
        .filter(Boolean);
      const locs = [
        j.location,
        j.address?.postalAddress?.addressCountry,
        ...secondary
      ].filter(Boolean);
      return {
        company: p.name,
        title: j.title || '',
        location: [...new Set(locs)].join(' | '),
        applyLink: j.jobUrl || '',
        postedAt: j.publishedAt || null
      };
    });
};

const fetchSmartRecruiters = async (p) => {
  if (!p.slug) return [];
  const out = [];
  for (let offset = 0; offset < 200; offset += 100) {
    const url = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(
      p.slug
    )}/postings?limit=100&offset=${offset}&q=intern`;
    const data = await fetchJson(url);
    const list = Array.isArray(data.content) ? data.content : [];
    for (const j of list) {
      const countryRaw = String(j.location?.country || '');
      const country = countryRaw.toLowerCase() === 'in' ? 'India' : countryRaw;
      const loc = [j.location?.city, j.location?.region, country]
        .filter(Boolean)
        .join(', ');
      const ident = j.company?.identifier || p.slug;
      out.push({
        company: p.name,
        title: j.name || '',
        location: loc,
        applyLink: `https://jobs.smartrecruiters.com/${encodeURIComponent(
          ident
        )}/${encodeURIComponent(j.id)}`,
        postedAt: j.releasedDate || null
      });
    }
    if (list.length < 100 || offset + list.length >= Number(data.totalFound || 0)) {
      break;
    }
  }
  return out;
};

const fetchOracle = async (p) => {
  if (!p.host || !p.site) return [];
  let data;
  try {
    const kwUrl = `https://${p.host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList&finder=findReqs;siteNumber=${encodeURIComponent(
      p.site
    )},keyword=intern,limit=100`;
    data = await fetchJson(kwUrl, {}, 18000);
  } catch (err) {
    if (err.status === 400) {
      const fallbackUrl = `https://${p.host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList&finder=findReqs;siteNumber=${encodeURIComponent(
        p.site
      )},limit=100`;
      data = await fetchJson(fallbackUrl, {}, 18000);
    } else {
      throw err;
    }
  }
  const list = data?.items?.[0]?.requisitionList || [];
  return list.map((j) => ({
    company: p.name,
    title: j.Title || '',
    location: [j.PrimaryLocation, j.PrimaryLocationCountry]
      .filter(Boolean)
      .join(', '),
    applyLink: `https://${p.host}/hcmUI/CandidateExperience/en/sites/${encodeURIComponent(
      p.site
    )}/job/${encodeURIComponent(j.Id)}`,
    postedAt: j.PostedDate || null
  }));
};

// Queries searchText="intern" to keep Workday calls small (1-2 requests per company)
const fetchWorkday = async (p) => {
  if (!p.tenant || !p.wd || !p.site) return [];
  const base = `https://${p.tenant}.${p.wd}.myworkdayjobs.com`;
  const cxsUrl = `${base}/wday/cxs/${p.tenant}/${p.site}/jobs`;
  const data = await fetchJson(
    cxsUrl,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        appliedFacets: {},
        limit: 20,
        offset: 0,
        searchText: 'intern'
      })
    },
    18000
  );
  const postings = Array.isArray(data.jobPostings) ? data.jobPostings : [];
  const out = [];
  for (const j of postings) {
    if (!j.externalPath) continue;
    let location = j.locationsText || '';
    // Only fetch detail if Workday collapsed multiple locations ("2 Locations")
    if (/^\d+\s+locations?$/i.test(location.trim()) && /\bintern/i.test(j.title || '')) {
      await sleep(900);
      try {
        const detail = await fetchJson(
          `${base}/wday/cxs/${p.tenant}/${p.site}${j.externalPath}`,
          {},
          12000
        );
        const info = detail?.jobPostingInfo || {};
        location =
          [info.location, ...(info.additionalLocations || [])]
            .filter(Boolean)
            .join(' | ') || location;
      } catch (e) {
        if (e.status === 429) throw e;
      }
    }
    out.push({
      company: p.name,
      title: j.title || '',
      location,
      applyLink: `${base}/${p.site}${j.externalPath}`,
      postedAt: j.postedOn || null
    });
  }
  return out;
};

const fetchEightfold = async (p) => {
  if (!p.api_url) return [];
  const u = new URL(p.api_url);
  const isPcsx = u.pathname.includes('/api/pcsx/search');
  u.searchParams.set('query', 'intern');
  u.searchParams.set('location', 'India');
  u.searchParams.set('start', '0');
  if (!isPcsx) u.searchParams.set('num', '20');

  const data = await fetchJson(u.toString(), {}, 18000);
  const positions = isPcsx ? data?.data?.positions || [] : data?.positions || [];
  return positions.map((pos) => {
    const locs =
      Array.isArray(pos.locations) && pos.locations.length
        ? pos.locations
        : [pos.location];
    let applyLink = pos.canonicalPositionUrl || '';
    if (!applyLink && pos.positionUrl) {
      applyLink = pos.positionUrl.startsWith('http')
        ? pos.positionUrl
        : new URL(pos.positionUrl, u.origin).href;
    }
    if (!applyLink && pos.id) applyLink = `${u.origin}/careers/job/${pos.id}`;
    const rawTs = pos.t_create || pos.postedTs;
    const postedAt = rawTs
      ? new Date(Number(rawTs) > 1e12 ? Number(rawTs) : Number(rawTs) * 1000).toISOString()
      : null;
    return {
      company: p.name,
      title: pos.name || pos.title || '',
      location: locs.filter(Boolean).join(' | '),
      applyLink,
      postedAt
    };
  });
};

const fetchGem = async (p) => {
  if (!p.api_url) return [];
  const data = await fetchJson(p.api_url);
  const list = Array.isArray(data)
    ? data
    : Array.isArray(data.jobs)
      ? data.jobs
      : [];
  return list.map((j) => ({
    company: p.name,
    title: j.title || '',
    location:
      j.location?.name ||
      j.location_name ||
      (j.offices || [])
        .map((o) => o.name)
        .filter(Boolean)
        .join(', '),
    applyLink: j.absolute_url || j.url || '',
    postedAt: j.first_published_at || j.updated_at || null
  }));
};

const fetchRecruiterbox = async (p) => {
  if (!p.api_url) return [];
  const data = await fetchJson(p.api_url);
  const list = Array.isArray(data.objects) ? data.objects : [];
  return list.map((j) => ({
    company: p.name,
    title: j.title || '',
    location: [j.location?.city, j.location?.state, j.location?.country]
      .filter(Boolean)
      .join(', '),
    applyLink: j.hosted_url || '',
    postedAt: j.created_date || null
  }));
};

const fetchAmazon = async (p) => {
  const url =
    'https://www.amazon.jobs/en/search.json?base_query=intern&country=IND&result_limit=50';
  const data = await fetchJson(url);
  const list = Array.isArray(data.jobs) ? data.jobs : [];
  return list.map((j) => ({
    company: p.name,
    title: j.title || '',
    location: j.normalized_location || j.location || 'India',
    applyLink: j.job_path ? `https://www.amazon.jobs${j.job_path}` : '',
    postedAt: j.posted_date || null
  }));
};

const fetchPortalJobs = async (portal) => {
  const ats = String(portal.ats || '').toLowerCase();
  if (ats === 'greenhouse') return fetchGreenhouse(portal);
  if (ats === 'lever') return fetchLever(portal);
  if (ats === 'ashby') return fetchAshby(portal);
  if (ats === 'smartrecruiters') return fetchSmartRecruiters(portal);
  if (ats === 'oracle') return fetchOracle(portal);
  if (ats === 'workday') return fetchWorkday(portal);
  if (ats === 'eightfold') return fetchEightfold(portal);
  if (ats === 'gem') return fetchGem(portal);
  if (ats === 'recruiterbox') return fetchRecruiterbox(portal);
  if (ats === 'custom' && String(portal.slug || '').toLowerCase() === 'amazon') {
    return fetchAmazon(portal);
  }
  return [];
};

module.exports = { fetchPortalJobs, sleep };
