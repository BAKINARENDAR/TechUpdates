const { htmlToCleanText, isGenuineTechEntryRole, buildCleanContent } = require('../filters');

const fetchJson = async (url, options = {}, timeoutMs = 12000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; TechUpdatesTracker/2.0; +https://techupdates.me)',
        ...(options.headers || {})
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
};

const fetchGreenhouse = async (company) => {
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(company.slug)}/jobs?content=true`;
  const data = await fetchJson(url);
  const list = Array.isArray(data.jobs) ? data.jobs : [];
  return list
    .map((j) => {
      const title = String(j.title || '').trim();
      const location = String(j.location?.name || '').trim();
      const applyLink = String(j.absolute_url || '').trim();
      const descriptionText = htmlToCleanText(j.content || '');
      return {
        company: company.name,
        title,
        location,
        applyLink,
        content: buildCleanContent({ company: company.name, title, location, descriptionText })
      };
    })
    .filter(isGenuineTechEntryRole);
};

const fetchLever = async (company) => {
  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(company.slug)}?mode=json`;
  const list = await fetchJson(url);
  if (!Array.isArray(list)) return [];
  return list
    .map((j) => {
      const title = String(j.text || '').trim();
      const location = String(j.categories?.location || j.workplaceType || '').trim();
      const applyLink = String(j.hostedUrl || j.applyUrl || '').trim();
      const descriptionText = htmlToCleanText(j.description || j.descriptionPlain || '');
      return {
        company: company.name,
        title,
        location,
        applyLink,
        content: buildCleanContent({ company: company.name, title, location, descriptionText })
      };
    })
    .filter(isGenuineTechEntryRole);
};

const fetchAshby = async (company) => {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(company.slug)}`;
  const data = await fetchJson(url);
  const list = Array.isArray(data.jobs) ? data.jobs : [];
  return list
    .map((j) => {
      const title = String(j.title || '').trim();
      const location = [j.location, j.isRemote ? 'Remote' : ''].filter(Boolean).join(' · ').trim();
      const applyLink = String(j.jobUrl || j.applyUrl || '').trim();
      const descriptionText = htmlToCleanText(j.descriptionHtml || j.descriptionPlain || '');
      return {
        company: company.name,
        title,
        location,
        applyLink,
        content: buildCleanContent({ company: company.name, title, location, descriptionText })
      };
    })
    .filter(isGenuineTechEntryRole);
};

const fetchSmartRecruiters = async (company) => {
  const url = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(company.slug)}/postings?limit=100`;
  const data = await fetchJson(url);
  const list = Array.isArray(data.content) ? data.content : [];
  return list
    .map((j) => {
      const title = String(j.name || '').trim();
      const locObj = j.location || {};
      const location = [locObj.city, locObj.region, locObj.country].filter(Boolean).join(', ').trim();
      const applyLink = `https://jobs.smartrecruiters.com/${company.slug}/${j.id}`;
      return {
        company: company.name,
        title,
        location,
        applyLink,
        content: buildCleanContent({
          company: company.name,
          title,
          location,
          descriptionText: `${j.department?.label ? `Department: ${j.department.label}\n` : ''}${j.experienceLevel?.label ? `Level: ${j.experienceLevel.label}\n` : ''}`
        })
      };
    })
    .filter(isGenuineTechEntryRole);
};

const fetchWorkday = async (company) => {
  const baseHost = `https://${company.tenant}.${company.wd}.myworkdayjobs.com`;
  const apiUrl = `${baseHost}/wday/cxs/${company.tenant}/${company.site}/jobs`;
  const queries = ['intern India', 'engineer India', 'graduate India'];
  const collected = [];
  const seenPaths = new Set();

  for (const searchText of queries) {
    try {
      const data = await fetchJson(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText })
      });
      const postings = Array.isArray(data.jobPostings) ? data.jobPostings : [];
      for (const p of postings) {
        const extPath = String(p.externalPath || '').trim();
        if (!extPath || seenPaths.has(extPath)) continue;
        seenPaths.add(extPath);

        const title = String(p.title || '').trim();
        const location = String(p.locationsText || '').trim();
        const applyLink = `${baseHost}/en-US/${company.site}${extPath}`;
        const job = {
          company: company.name,
          title,
          location,
          applyLink,
          content: buildCleanContent({
            company: company.name,
            title,
            location,
            descriptionText: `${p.postedOn ? `Posted: ${p.postedOn}\n` : ''}Official ${company.name} career portal opening for ${title} in ${location}.`
          })
        };
        if (isGenuineTechEntryRole(job)) collected.push(job);
      }
    } catch {}
  }
  return collected;
};

const fetchAmazon = async (company) => {
  const queries = [
    'https://www.amazon.jobs/en/search.json?country=IND&is_intern=1&result_limit=50&sort=recent',
    'https://www.amazon.jobs/en/search.json?country=IND&base_query=Software+Development+Engineer+I&result_limit=50&sort=recent'
  ];
  const collected = [];
  const seenIds = new Set();

  for (const url of queries) {
    try {
      const data = await fetchJson(url);
      const list = Array.isArray(data.jobs) ? data.jobs : [];
      for (const j of list) {
        if (!j.id_icims || seenIds.has(j.id_icims)) continue;
        seenIds.add(j.id_icims);

        const title = String(j.title || '').trim();
        const location = String(j.normalized_location || j.location || 'India').trim();
        const applyLink = j.job_path ? `https://www.amazon.jobs${j.job_path}` : '';
        const desc = [j.description_short, j.basic_qualifications].filter(Boolean).join('\n');
        const job = {
          company: company.name,
          title,
          location,
          applyLink,
          content: buildCleanContent({
            company: company.name,
            title,
            location,
            descriptionText: htmlToCleanText(desc)
          })
        };
        if (isGenuineTechEntryRole(job)) collected.push(job);
      }
    } catch {}
  }
  return collected;
};

const fetchMicrosoft = async (company) => {
  const queries = [
    'https://gcsservices.careers.microsoft.com/search/api/v1/search?lc=India&q=intern&l=en_us&pg=1&pgSz=50&o=Recent',
    'https://gcsservices.careers.microsoft.com/search/api/v1/search?lc=India&q=software+engineer&l=en_us&pg=1&pgSz=50&o=Recent'
  ];
  const collected = [];
  const seenIds = new Set();

  for (const url of queries) {
    try {
      const data = await fetchJson(url);
      const list = data?.operationResult?.result?.jobs || [];
      for (const j of list) {
        if (!j.jobId || seenIds.has(j.jobId)) continue;
        seenIds.add(j.jobId);

        const title = String(j.title || '').trim();
        const locs = j.properties?.locations || [];
        const location = Array.isArray(locs) && locs.length ? locs.join(', ') : 'India';
        const applyLink = `https://jobs.careers.microsoft.com/global/en/job/${j.jobId}`;
        const desc = htmlToCleanText(j.properties?.description || '');
        const job = {
          company: company.name,
          title,
          location,
          applyLink,
          content: buildCleanContent({
            company: company.name,
            title,
            location,
            descriptionText: desc
          })
        };
        if (isGenuineTechEntryRole(job)) collected.push(job);
      }
    } catch {}
  }
  return collected;
};

const fetchCompanyByAts = async (company) => {
  try {
    let jobs = [];
    switch (company.ats) {
      case 'greenhouse': jobs = await fetchGreenhouse(company); break;
      case 'lever': jobs = await fetchLever(company); break;
      case 'ashby': jobs = await fetchAshby(company); break;
      case 'smartrecruiters': jobs = await fetchSmartRecruiters(company); break;
      case 'workday': jobs = await fetchWorkday(company); break;
      case 'amazon': jobs = await fetchAmazon(company); break;
      case 'microsoft': jobs = await fetchMicrosoft(company); break;
      default: jobs = [];
    }
    return { ok: true, jobs };
  } catch (err) {
    return { ok: false, error: err.message, jobs: [] };
  }
};

module.exports = { fetchCompanyByAts };
