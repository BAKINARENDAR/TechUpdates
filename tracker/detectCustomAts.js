const fs = require('fs');
const path = require('path');

const CUSTOM_PATH = path.join(__dirname, 'custom_companies.json');
const COMPANIES_PATH = path.join(__dirname, 'companies.json');
const REMAINING_PATH = path.join(__dirname, 'custom_remaining.json');

const ATS_PATTERNS = [
  { ats: 'greenhouse', rx: /https?:\/\/(?:boards|job-boards)\.greenhouse\.io\/([a-z0-9_-]+)/i },
  { ats: 'lever', rx: /https?:\/\/jobs\.lever\.co\/([a-z0-9_-]+)/i },
  { ats: 'ashby', rx: /https?:\/\/jobs\.ashbyhq\.com\/([a-z0-9_-]+)/i },
  { ats: 'smartrecruiters', rx: /https?:\/\/jobs\.smartrecruiters\.com\/([a-z0-9_-]+)/i },
  { ats: 'workday', rx: /https?:\/\/([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com\/(?:[a-z]{2}-[A-Z]{2}\/)?([a-z0-9_-]+)/i }
];

const fetchHtml = async (url, timeoutMs = 8000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TechUpdatesBot/1.0)' }
    });
    if (!res.ok) return null;
    const text = await res.text();
    return { finalUrl: res.url, html: text };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

const extractAts = (content) => {
  for (const p of ATS_PATTERNS) {
    const m = content.match(p.rx);
    if (!m) continue;
    if (p.ats === 'workday') {
      return { ats: 'workday', tenant: m[1].toLowerCase(), wd: m[2].toLowerCase(), site: m[3] };
    }
    const slug = m[1];
    if (['embed', 'jobs', 'search', 'api'].includes(slug.toLowerCase())) continue;
    return { ats: p.ats, slug };
  }
  return null;
};

const buildCandidateUrls = (rawUrl) => {
  const clean = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(clean)) return [];
  const urls = [clean];
  if (!/(career|job)/i.test(clean)) {
    urls.push(`${clean}/careers`, `${clean}/jobs`);
  }
  return urls;
};

async function run() {
  const customList = JSON.parse(fs.readFileSync(CUSTOM_PATH, 'utf8'));
  const existing = JSON.parse(fs.readFileSync(COMPANIES_PATH, 'utf8'));

  const existingNames = new Set(existing.map((c) => c.name.toLowerCase().trim()));
  const existingKeys = new Set(
    existing.map((c) => `${c.ats}:${(c.slug || c.tenant || '').toLowerCase()}`)
  );

  const newlyFound = [];
  const remaining = [];
  const BATCH_SIZE = 10;

  const validCustom = customList.filter(
    (c) => c.careers_url && !existingNames.has(String(c.name || '').toLowerCase().trim())
  );

  console.log(`Scanning ${validCustom.length} custom company portals...`);

  for (let i = 0; i < validCustom.length; i += BATCH_SIZE) {
    const batch = validCustom.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (comp) => {
        let detected = null;
        let hasJsonLd = false;
        let workingUrl = comp.careers_url;

        for (const url of buildCandidateUrls(comp.careers_url)) {
          const res = await fetchHtml(url);
          if (!res) continue;
          workingUrl = res.finalUrl;
          detected = extractAts(`${res.finalUrl}\n${res.html}`);
          if (/"@type"\s*:\s*"JobPosting"/i.test(res.html)) hasJsonLd = true;
          if (detected) break;
        }

        if (detected) {
          const key = `${detected.ats}:${(detected.slug || detected.tenant || '').toLowerCase()}`;
          if (!existingKeys.has(key)) {
            existingKeys.add(key);
            newlyFound.push({ name: comp.name, ...detected });
          }
        } else {
          remaining.push({
            name: comp.name,
            ats: hasJsonLd ? 'jsonld' : 'custom',
            careers_url: workingUrl
          });
        }
      })
    );
  }

  const merged = [...existing, ...newlyFound];
  fs.writeFileSync(COMPANIES_PATH, JSON.stringify(merged, null, 2));
  fs.writeFileSync(REMAINING_PATH, JSON.stringify(remaining, null, 2));

  const jsonLdCount = remaining.filter((r) => r.ats === 'jsonld').length;
  console.log(`\nDone!`);
  console.log(`+ Auto-promoted to companies.json (ATS found): ${newlyFound.length}`);
  console.log(`+ Ready for JSON-LD universal reader: ${jsonLdCount}`);
  console.log(`+ Remaining true custom portals: ${remaining.length - jsonLdCount}`);
  console.log(`Total companies in tracker/companies.json: ${merged.length}`);
}

run();
