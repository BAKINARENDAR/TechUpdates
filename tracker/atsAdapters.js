const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const NAMED_ENTITIES = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  ndash: '-',
  mdash: '—',
  bull: '-',
  middot: '·',
  hellip: '...',
  copy: '©',
  reg: '®',
  trade: '™'
};

const decodeEntities = (str) =>
  String(str || '')
    .replace(/&#x([0-9a-f]+);/gi, (match, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    })
    .replace(/&#(\d+);/g, (match, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    })
    .replace(/&([a-z]+);/gi, (match, name) => {
      const key = name.toLowerCase();
      return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, key)
        ? NAMED_ENTITIES[key]
        : match;
    });

const looksLikeHtml = (str) =>
  /<(?:p|div|ul|ol|li|br|h[1-6]|strong|b|em|i|span|a|section|article|table|tr|td|th)\b/i.test(
    str
  ) ||
  /&lt;\/?(?:p|div|ul|ol|li|br|h[1-6]|strong|b|em|i|span|a|section|article|table|tr|td|th)\b/i.test(
    str
  );

const truncateClean = (text, maxLen = 8000) => {
  if (text.length <= maxLen) return text;
  const cut = text.lastIndexOf('\n', maxLen);
  const safeCut = cut > maxLen * 0.7 ? cut : text.lastIndexOf(' ', maxLen);
  return `${text.slice(0, safeCut > 0 ? safeCut : maxLen).trim()}...`;
};

const cleanPlainText = (input, maxLen = 8000) => {
  if (!input) return '';
  const raw = String(input);
  if (looksLikeHtml(raw)) return htmlToText(raw, maxLen);
  const cleaned = raw
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return truncateClean(cleaned, maxLen);
};

const htmlToText = (input, maxLen = 8000) => {
  if (!input) return '';
  let s = String(input);

  // Greenhouse and several APIs return entity-encoded HTML (&lt;p&gt;...)
  if (
    /&lt;\/?(?:p|div|ul|ol|li|br|h[1-6]|strong|b|em|i|span|a|section|article|table|tr|td|th)\b/i.test(
      s
    )
  ) {
    s = decodeEntities(s);
  }

  s = s
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>\s*(?:<p[^>]*>)?/gi, '\n- ')
    .replace(/(?:<\/p>)?\s*<\/li>/gi, '')
    .replace(/<h[1-6][^>]*>/gi, '\n\n')
    .replace(/<\/h[1-6]>/gi, '\n')
    .replace(
      /<\/?(?:p|div|section|article|ul|ol|tr|table|thead|tbody|blockquote)[^>]*>/gi,
      '\n'
    )
    .replace(/<t[dh][^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '');

  s = decodeEntities(s)
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/(^|\n)- \n+/g, '$1- ')
    .replace(/(^|\n)-\s*(?=\n|$)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return truncateClean(s, maxLen);
};

const joinSections = (sections, maxLen = 8000) => {
  const blocks = [];
  for (const sec of sections) {
    const text = cleanPlainText(sec.body, maxLen);
    if (!text) continue;
    if (sec.heading) {
      const firstLine = text
        .split('\n')[0]
        .replace(/[:\-]+$/, '')
        .trim()
        .toLowerCase();
      const headingClean = sec.heading
        .replace(/[:\-]+$/, '')
        .trim()
        .toLowerCase();
      blocks.push(firstLine === headingClean ? text : `${sec.heading}\n${text}`);
    } else {
      blocks.push(text);
    }
  }
  return truncateClean(blocks.join('\n\n').trim(), maxLen);
};

const cleanLocation = (raw) => {
  const s = String(raw || '').trim();
  if (!s) return '';
  const groups = s
    .split(/\s*\|\s*/)
    .map((g) => {
      const parts = g
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      const deduped = [];
      const seenPart = new Set();
      for (const pt of parts) {
        const k = pt.toLowerCase();
        if (seenPart.has(k)) continue;
        seenPart.add(k);
        deduped.push(pt);
      }
      return deduped.join(', ');
    })
    .filter(Boolean);
  const out = [];
  const seenGroup = new Set();
  for (const g of groups) {
    const k = g.toLowerCase();
    if (seenGroup.has(k)) continue;
    seenGroup.add(k);
    out.push(g);
  }
  return out.join(' | ');
};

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
  const match = url.match(/\/boards\/([^/?#]+)/i);
  const boardSlug = p.slug || (match ? decodeURIComponent(match[1]) : '');
  const data = await fetchJson(url);
  const jobs = Array.isArray(data.jobs) ? data.jobs : [];
  return jobs.map((j) => ({
    company: p.name,
    title: j.title || '',
    location: cleanLocation(j.location?.name || ''),
    applyLink: j.absolute_url || '',
    postedAt: j.first_published || j.updated_at || null,
    description: j.content ? htmlToText(j.content) : '',
    detailMeta:
      boardSlug && j.id
        ? { ats: 'greenhouse', slug: boardSlug, id: j.id }
        : null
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
    const sections = [];
    const intro = j.descriptionPlain || j.description || '';
    if (intro) sections.push({ heading: '', body: intro });
    if (Array.isArray(j.lists)) {
      for (const item of j.lists) {
        if (item?.content) {
          sections.push({ heading: item.text || '', body: item.content });
        }
      }
    }
    const closing = j.additionalPlain || j.additional || '';
    if (closing) sections.push({ heading: '', body: closing });
    return {
      company: p.name,
      title: j.text || '',
      location: cleanLocation([...new Set(locs)].join(' | ')),
      applyLink: j.hostedUrl || '',
      postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : null,
      description: joinSections(sections),
      detailMeta: null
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
        location: cleanLocation([...new Set(locs)].join(' | ')),
        applyLink: j.jobUrl || '',
        postedAt: j.publishedAt || null,
        description: j.descriptionPlain
          ? cleanPlainText(j.descriptionPlain)
          : htmlToText(j.descriptionHtml || ''),
        detailMeta: null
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
        location: cleanLocation(loc),
        applyLink: `https://jobs.smartrecruiters.com/${encodeURIComponent(
          ident
        )}/${encodeURIComponent(j.id)}`,
        postedAt: j.releasedDate || null,
        description: '',
        detailMeta: j.id
          ? { ats: 'smartrecruiters', ident, id: j.id }
          : null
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
    location: cleanLocation(
      [j.PrimaryLocation, j.PrimaryLocationCountry].filter(Boolean).join(', ')
    ),
    applyLink: `https://${p.host}/hcmUI/CandidateExperience/en/sites/${encodeURIComponent(
      p.site
    )}/job/${encodeURIComponent(j.Id)}`,
    postedAt: j.PostedDate || null,
    description: htmlToText(j.ShortDescriptionStr || ''),
    detailMeta: j.Id
      ? { ats: 'oracle', host: p.host, site: p.site, id: j.Id }
      : null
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
    const detailUrl = `${base}/wday/cxs/${p.tenant}/${p.site}${j.externalPath}`;
    let location = j.locationsText || '';
    let description = '';
    // Only fetch detail during list scan if Workday collapsed multiple locations ("2 Locations")
    if (
      /^\d+\s+locations?$/i.test(location.trim()) &&
      /\bintern/i.test(j.title || '')
    ) {
      await sleep(900);
      try {
        const detail = await fetchJson(detailUrl, {}, 12000);
        const info = detail?.jobPostingInfo || {};
        location =
          [info.location, ...(info.additionalLocations || [])]
            .filter(Boolean)
            .join(' | ') || location;
        description = htmlToText(info.jobDescription || '');
      } catch (e) {
        if (e.status === 429) throw e;
      }
    }
    out.push({
      company: p.name,
      title: j.title || '',
      location: cleanLocation(location),
      applyLink: `${base}/${p.site}${j.externalPath}`,
      postedAt: j.postedOn || null,
      description,
      detailMeta: { ats: 'workday', detailUrl }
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
  const domain = u.searchParams.get('domain') || u.hostname;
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
      ? new Date(
          Number(rawTs) > 1e12 ? Number(rawTs) : Number(rawTs) * 1000
        ).toISOString()
      : null;
    const inlineDesc =
      pos.job_description || pos.jobDescription || pos.description || '';
    return {
      company: p.name,
      title: pos.name || pos.title || '',
      location: cleanLocation(locs.filter(Boolean).join(' | ')),
      applyLink,
      postedAt,
      description: htmlToText(inlineDesc),
      detailMeta: pos.id
        ? { ats: 'eightfold', origin: u.origin, id: pos.id, isPcsx, domain }
        : null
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
    location: cleanLocation(
      j.location?.name ||
        j.location_name ||
        (j.offices || [])
          .map((o) => o.name)
          .filter(Boolean)
          .join(', ')
    ),
    applyLink: j.absolute_url || j.url || '',
    postedAt: j.first_published_at || j.updated_at || null,
    description: cleanPlainText(
      j.content || j.description_plain || j.description_html || j.description || ''
    ),
    detailMeta: null
  }));
};

const fetchRecruiterbox = async (p) => {
  if (!p.api_url) return [];
  const data = await fetchJson(p.api_url);
  const list = Array.isArray(data.objects) ? data.objects : [];
  return list.map((j) => ({
    company: p.name,
    title: j.title || '',
    location: cleanLocation(
      [j.location?.city, j.location?.state, j.location?.country]
        .filter(Boolean)
        .join(', ')
    ),
    applyLink: j.hosted_url || '',
    postedAt: j.created_date || null,
    description: htmlToText(j.description || ''),
    detailMeta: null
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
    location: cleanLocation(j.normalized_location || j.location || 'India'),
    applyLink: j.job_path ? `https://www.amazon.jobs${j.job_path}` : '',
    postedAt: j.posted_date || null,
    description: joinSections([
      { heading: 'About the Role', body: j.description || j.description_short || '' },
      { heading: 'Basic Qualifications', body: j.basic_qualifications || '' },
      { heading: 'Preferred Qualifications', body: j.preferred_qualifications || '' }
    ]),
    detailMeta: null
  }));
};

const fetchJobDescription = async (job) => {
  if (job?.description && job.description.length >= 80) {
    return job.description;
  }
  const m = job?.detailMeta;
  if (!m) return job?.description || '';

  try {
    if (m.ats === 'greenhouse') {
      const data = await fetchJson(
        `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(
          m.slug
        )}/jobs/${encodeURIComponent(m.id)}`,
        {},
        15000
      );
      return htmlToText(data?.content || '');
    }

    if (m.ats === 'smartrecruiters') {
      const data = await fetchJson(
        `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(
          m.ident
        )}/postings/${encodeURIComponent(m.id)}`,
        {},
        15000
      );
      const sec = data?.jobAd?.sections || {};
      return joinSections([
        { heading: sec.companyDescription?.title || 'About the Company', body: sec.companyDescription?.text || '' },
        { heading: sec.jobDescription?.title || 'Job Description', body: sec.jobDescription?.text || '' },
        { heading: sec.qualifications?.title || 'Qualifications', body: sec.qualifications?.text || '' },
        { heading: sec.additionalInformation?.title || 'Additional Information', body: sec.additionalInformation?.text || '' }
      ]);
    }

    if (m.ats === 'oracle') {
      const idEnc = encodeURIComponent(String(m.id));
      let data = null;
      try {
        data = await fetchJson(
          `https://${m.host}/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails?onlyData=true&finder=ById;Id="${idEnc}",siteNumber=${encodeURIComponent(
            m.site
          )}`,
          {},
          15000
        );
      } catch {
        data = await fetchJson(
          `https://${m.host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions/${idEnc}`,
          {},
          15000
        );
      }
      const item = data?.items?.[0] || data || {};
      const desc = joinSections([
        { heading: 'About the Role', body: item.ExternalDescriptionStr || '' },
        { heading: 'Responsibilities', body: item.ExternalResponsibilitiesStr || '' },
        { heading: 'Qualifications', body: item.ExternalQualificationsStr || '' },
        { heading: 'About the Company', body: item.CorporateDescriptionStr || '' }
      ]);
      return desc || job.description || '';
    }

    if (m.ats === 'workday') {
      const data = await fetchJson(m.detailUrl, {}, 15000);
      return htmlToText(data?.jobPostingInfo?.jobDescription || '');
    }

    if (m.ats === 'eightfold') {
      const pcsxUrl = `${m.origin}/api/pcsx/position_details?position_id=${encodeURIComponent(
        m.id
      )}&domain=${encodeURIComponent(m.domain)}&hl=en`;
      const legacyUrl = `${m.origin}/api/apply/v2/jobs/${encodeURIComponent(
        m.id
      )}?domain=${encodeURIComponent(m.domain)}`;
      const urls = m.isPcsx ? [pcsxUrl, legacyUrl] : [legacyUrl, pcsxUrl];
      for (const u of urls) {
        try {
          const data = await fetchJson(u, {}, 15000);
          const raw =
            data?.data?.jobDescription ||
            data?.data?.job_description ||
            data?.jobDescription ||
            data?.job_description ||
            '';
          const text = htmlToText(raw);
          if (text) return text;
        } catch (e) {
          if (e.status === 429) throw e;
        }
      }
      return job.description || '';
    }
  } catch (err) {
    console.warn(`[Desc Fail] ${job.company} — ${job.title}: ${err.message}`);
  }

  return job?.description || '';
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

module.exports = {
  fetchPortalJobs,
  fetchJobDescription,
  cleanLocation,
  htmlToText,
  sleep
};
