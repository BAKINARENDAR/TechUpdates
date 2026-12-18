const fs = require('fs');
const path = require('path');

const INPUT_FILE = path.join(__dirname, '..', 'data', 'final_portals.json');
const REPORT_FILE = path.join(__dirname, '..', 'data', 'portal_check_report.json');

const args = process.argv.slice(2);
const filterAts = (args.find((a) => a.startsWith('--ats=')) || '').split('=')[1]?.toLowerCase() || '';
const onlyUnverified = args.includes('--unverified');

const INDIA_RX = /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|noida|gurgaon|gurugram|delhi|kolkata|ahmedabad|kochi|indore)\b/i;
const INTERN_RX = /\b(intern|internship|co-op|coop|trainee|apprentice|student|graduate)\b/i;

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const fetchWithTimeout = async (url, options = {}, timeoutMs = 15000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': UA,
        Accept: 'application/json, text/html;q=0.9, */*;q=0.8',
        ...(options.headers || {})
      }
    });
  } finally {
    clearTimeout(timer);
  }
};

const checkPortal = async (p) => {
  const ats = String(p.ats || '').toLowerCase();

  if (!ats || ats === 'unknown') {
    return { status: 'UNRESOLVED', live_jobs: null, india_jobs: null, intern_hits: null, note: p.notes || 'No ATS configured' };
  }

  try {
    // 1. GREENHOUSE
    if (ats === 'greenhouse' && p.slug) {
      const url = p.api_url || `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(p.slug)}/jobs`;
      const res = await fetchWithTimeout(url);
      if (!res.ok) return { status: 'FAIL', note: `HTTP ${res.status}` };
      const data = await res.json();
      const jobs = Array.isArray(data.jobs) ? data.jobs : [];
      const india = jobs.filter((j) => INDIA_RX.test(`${j.location?.name || ''} ${j.title || ''}`));
      const interns = india.filter((j) => INTERN_RX.test(j.title || ''));
      return { status: 'OK', live_jobs: jobs.length, india_jobs: india.length, intern_hits: interns.length, note: `slug=${p.slug}` };
    }

    // 2. LEVER
    if (ats === 'lever' && p.slug) {
      const url = p.api_url || `https://api.lever.co/v0/postings/${encodeURIComponent(p.slug)}?mode=json`;
      const res = await fetchWithTimeout(url);
      if (!res.ok) return { status: 'FAIL', note: `HTTP ${res.status}` };
      const jobs = await res.json();
      if (!Array.isArray(jobs)) return { status: 'FAIL', note: 'Invalid JSON array' };
      const india = jobs.filter((j) => INDIA_RX.test(`${j.categories?.location || ''} ${(j.categories?.allLocations || []).join(' ')} ${j.text || ''}`));
      const interns = india.filter((j) => INTERN_RX.test(j.text || ''));
      return { status: 'OK', live_jobs: jobs.length, india_jobs: india.length, intern_hits: interns.length, note: `slug=${p.slug}` };
    }

    // 3. ASHBY
    if (ats === 'ashby' && p.slug) {
      const url = p.api_url || `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(p.slug)}`;
      const res = await fetchWithTimeout(url);
      if (!res.ok) return { status: 'FAIL', note: `HTTP ${res.status}` };
      const data = await res.json();
      const jobs = Array.isArray(data.jobs) ? data.jobs : [];
      const india = jobs.filter((j) => INDIA_RX.test(`${j.location || ''} ${j.address?.postalAddress?.addressCountry || ''} ${j.title || ''}`));
      const interns = india.filter((j) => INTERN_RX.test(j.title || ''));
      return { status: 'OK', live_jobs: jobs.length, india_jobs: india.length, intern_hits: interns.length, note: `slug=${p.slug}` };
    }

    // 4. SMARTRECRUITERS
    if (ats === 'smartrecruiters' && p.slug) {
      const url = p.api_url || `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(p.slug)}/postings?limit=100`;
      const res = await fetchWithTimeout(url);
      if (!res.ok) return { status: 'FAIL', note: `HTTP ${res.status}` };
      const data = await res.json();
      const total = Number(data.totalFound ?? (data.content || []).length);
      const sample = Array.isArray(data.content) ? data.content : [];
      const india = sample.filter((j) => INDIA_RX.test(`${j.location?.country || ''} ${j.location?.city || ''} ${j.name || ''}`));
      const interns = india.filter((j) => INTERN_RX.test(j.name || ''));
      return { status: 'OK', live_jobs: total, india_jobs: india.length, intern_hits: interns.length, note: `slug=${p.slug} (india from first 100)` };
    }

    // 5. WORKDAY (Live CXS API check)
    if (ats === 'workday' && p.tenant && p.wd && p.site) {
      const cxsUrl = `https://${p.tenant}.${p.wd}.myworkdayjobs.com/wday/cxs/${p.tenant}/${p.site}/jobs`;
      const res = await fetchWithTimeout(cxsUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: '' })
      });
      if (res.ok) {
        const data = await res.json();
        const total = Number(data.total ?? 0);
        return { status: 'OK', live_jobs: total, india_jobs: null, intern_hits: null, note: `${p.tenant}.${p.wd}/${p.site}` };
      }
      // Fallback: verify board page loads if CXS returned 422/403
      const boardUrl = p.board_url || p.careers_url;
      if (boardUrl) {
        const pageRes = await fetchWithTimeout(boardUrl);
        if (pageRes.ok) {
          return { status: 'WARN', live_jobs: null, india_jobs: null, intern_hits: null, note: `CXS HTTP ${res.status}, board HTTP ${pageRes.status}` };
        }
      }
      return { status: 'FAIL', note: `Workday CXS HTTP ${res.status}` };
    }

    // 6. ORACLE HCM
    if (ats === 'oracle' && p.host && p.site) {
      const url =
        p.api_url ||
        `https://${p.host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList&finder=findReqs;siteNumber=${encodeURIComponent(
          p.site
        )},limit=25`;
      const res = await fetchWithTimeout(url);
      if (!res.ok) return { status: 'FAIL', note: `Oracle HTTP ${res.status}` };
      const data = await res.json();
      const firstItem = data?.items?.[0];
      const total = Number(firstItem?.TotalJobsCount ?? firstItem?.requisitionList?.length ?? 0);
      return { status: 'OK', live_jobs: total, india_jobs: null, intern_hits: null, note: `${p.host} (${p.site})` };
    }

    // 7. GEM / RECRUITERBOX / EIGHTFOLD / OTHER JSON APIs
    if (p.api_url) {
      const res = await fetchWithTimeout(p.api_url);
      if (!res.ok) return { status: 'FAIL', note: `API HTTP ${res.status}` };
      const text = await res.text();
      try {
        const data = JSON.parse(text);
        const count =
          Array.isArray(data)
            ? data.length
            : data.count ?? data.total ?? data.hits ?? data.data?.count ?? data.objects?.length ?? data.jobs?.length ?? data.allJobs?.length ?? null;
        return { status: 'OK', live_jobs: count, india_jobs: null, intern_hits: null, note: `API OK (${ats})` };
      } catch {
        return { status: 'WARN', live_jobs: null, india_jobs: null, intern_hits: null, note: `API returned non-JSON (HTTP ${res.status})` };
      }
    }

    // 8. ALL OTHER PORTALS (board_url / careers_url HTTP check)
    const targetUrl = p.board_url || p.careers_url;
    if (!targetUrl) {
      return { status: 'UNRESOLVED', note: 'Missing board_url and careers_url' };
    }
    const res = await fetchWithTimeout(targetUrl);
    if (res.ok) {
      return { status: 'OK', live_jobs: null, india_jobs: null, intern_hits: null, note: `HTTP ${res.status} (${ats})` };
    }
    if ([403, 429].includes(res.status)) {
      return { status: 'WARN', live_jobs: null, india_jobs: null, intern_hits: null, note: `Blocked/Rate-limited HTTP ${res.status} (${ats})` };
    }
    return { status: 'FAIL', note: `HTTP ${res.status} (${ats})` };
  } catch (err) {
    return { status: 'FAIL', note: err.name === 'AbortError' ? 'Timeout (15s)' : err.message };
  }
};

const run = async () => {
  if (!fs.existsSync(INPUT_FILE)) {
    console.error(`File not found: ${INPUT_FILE}`);
    process.exit(1);
  }

  let portals = JSON.parse(fs.readFileSync(INPUT_FILE, 'utf8'));
  if (filterAts) {
    portals = portals.filter((p) => String(p.ats || '').toLowerCase() === filterAts);
  }
  if (onlyUnverified) {
    portals = portals.filter((p) => !p.verified);
  }

  console.log(`\nChecking ${portals.length} portals from data/final_portals.json...\n`);

  const results = [];
  const CONCURRENCY = filterAts === 'workday' ? 3 : 6;
  let index = 0;

  const worker = async () => {
    while (index < portals.length) {
      const i = index++;
      const p = portals[i];
      if (String(p.ats || '').toLowerCase() === 'workday') {
        await sleep(350);
      }
      const res = await checkPortal(p);
      const row = {
        index: i + 1,
        name: p.name,
        ats: p.ats || 'none',
        ...res
      };
      results[i] = row;

      const icon =
        res.status === 'OK' ? '[OK]  ' : res.status === 'WARN' ? '[WARN]' : res.status === 'UNRESOLVED' ? '[SKIP]' : '[FAIL]';
      const jobsStr = res.live_jobs != null ? `jobs=${res.live_jobs}` : '';
      const indStr = res.india_jobs != null ? `india=${res.india_jobs}` : '';
      const intStr = res.intern_hits != null ? `interns=${res.intern_hits}` : '';
      const metrics = [jobsStr, indStr, intStr].filter(Boolean).join(' | ');
      console.log(
        `${String(i + 1).padStart(3, ' ')}. ${icon} ${p.name.padEnd(28, ' ')} (${String(p.ats || 'none').padEnd(14, ' ')}) ${metrics.padEnd(32, ' ')} ${res.note || ''}`
      );
    }
  };

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const counts = results.reduce(
    (acc, r) => {
      acc[r.status] = (acc[r.status] || 0) + 1;
      return acc;
    },
    { OK: 0, WARN: 0, FAIL: 0, UNRESOLVED: 0 }
  );

  fs.writeFileSync(REPORT_FILE, JSON.stringify({ checkedAt: new Date().toISOString(), counts, results }, null, 2));

  console.log('\n================ SUMMARY ================');
  console.log(`Total Checked : ${results.length}`);
  console.log(`OK            : ${counts.OK}`);
  console.log(`WARN (403/429): ${counts.WARN}`);
  console.log(`FAIL          : ${counts.FAIL}`);
  console.log(`UNRESOLVED    : ${counts.UNRESOLVED}`);
  console.log(`Report saved  : data/portal_check_report.json`);
  console.log('=========================================\n');

  const failed = results.filter((r) => r.status === 'FAIL');
  if (failed.length) {
    console.log('Failed Portals:');
    failed.forEach((f) => console.log(`  - ${f.name} (${f.ats}): ${f.note}`));
  }
};

run();
