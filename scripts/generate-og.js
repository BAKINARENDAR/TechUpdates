const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

async function generateOgImage() {
  const logoPath = path.join(__dirname, '..', 'public', 'images', 'logo2.png');
  const outPath = path.join(__dirname, '..', 'public', 'images', 'og-preview.png');
  const hasLogo = fs.existsSync(logoPath);
  const brandX = hasLogo ? 124 : 72;

  const svg = `
  <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#f8fafc"/>
        <stop offset="55%" stop-color="#ffffff"/>
        <stop offset="100%" stop-color="#fff7ed"/>
      </linearGradient>
      <radialGradient id="glowBlue" cx="12%" cy="15%" r="55%">
        <stop offset="0%" stop-color="#1d5ba7" stop-opacity="0.11"/>
        <stop offset="100%" stop-color="#1d5ba7" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="glowOrange" cx="88%" cy="22%" r="50%">
        <stop offset="0%" stop-color="#f5921d" stop-opacity="0.14"/>
        <stop offset="100%" stop-color="#f5921d" stop-opacity="0"/>
      </radialGradient>
    </defs>

    <!-- Background -->
    <rect width="1200" height="630" fill="url(#bg)"/>
    <rect width="1200" height="630" fill="url(#glowBlue)"/>
    <rect width="1200" height="630" fill="url(#glowOrange)"/>

    <!-- Brand Wordmark -->
    <text x="${brandX}" y="93" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="30" font-weight="800" letter-spacing="-0.5" fill="#0f172a">
      Tech<tspan fill="#f5921d">Updates</tspan>
    </text>

    <!-- Main Left Headline -->
    <text x="72" y="218" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="58" font-weight="800" letter-spacing="-1.4" fill="#0f172a">Everything you</text>
    <text x="72" y="284" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="58" font-weight="800" letter-spacing="-1.4" fill="#0f172a">need to land</text>
    <text x="72" y="350" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="58" font-weight="800" letter-spacing="-1.4" fill="#0f172a">
      your <tspan fill="#f5921d">tech role.</tspan>
    </text>

    <!-- Subtitle -->
    <text x="72" y="414" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="21" font-weight="500" fill="#475569">
      Verified internships, fresher drives, company-wise
    </text>
    <text x="72" y="445" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="21" font-weight="500" fill="#475569">
      DSA &amp; Aptitude PYQs, OA questions &amp; notes.
    </text>

    <!-- Live Pill Bottom Left -->
    <rect x="72" y="504" width="338" height="40" rx="20" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
    <circle cx="96" cy="524" r="5.5" fill="#16a34a"/>
    <text x="112" y="530" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" font-weight="600" fill="#334155">
      Direct official portals · Updated daily
    </text>

    <!-- Soft Layered Card Shadow -->
    <rect x="596" y="114" width="536" height="404" rx="24" fill="#0f172a" fill-opacity="0.04"/>
    <rect x="594" y="108" width="536" height="404" rx="24" fill="#0f172a" fill-opacity="0.05"/>

    <!-- Right Feature Grid Card -->
    <rect x="592" y="102" width="536" height="404" rx="22" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>

    <!-- Grid Dividers -->
    <line x1="860" y1="102" x2="860" y2="438" stroke="#e2e8f0" stroke-width="1.5"/>
    <line x1="592" y1="270" x2="1128" y2="270" stroke="#e2e8f0" stroke-width="1.5"/>
    <line x1="592" y1="438" x2="1128" y2="438" stroke="#e2e8f0" stroke-width="1.5"/>

    <!-- Cell 1: Jobs -->
    <text x="620" y="144" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="13" font-weight="800" letter-spacing="1" fill="#1d5ba7">LIVE ROLES</text>
    <text x="620" y="182" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="24" font-weight="800" fill="#0f172a">Verified Tech Jobs</text>
    <text x="620" y="214" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" fill="#64748b">Internships &amp; fresher</text>
    <text x="620" y="237" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" fill="#64748b">drives, direct portals</text>

    <!-- Cell 2: Prep Hub -->
    <text x="888" y="144" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="13" font-weight="800" letter-spacing="1" fill="#f5921d">PREP HUB</text>
    <text x="888" y="182" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="24" font-weight="800" fill="#0f172a">DSA &amp; Aptitude</text>
    <text x="888" y="214" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" fill="#64748b">Company-wise sheets,</text>
    <text x="888" y="237" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" fill="#64748b">patterns &amp; PYQ steps</text>

    <!-- Cell 3: OA & Experiences -->
    <text x="620" y="312" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="13" font-weight="800" letter-spacing="1" fill="#1d5ba7">ASSESSMENTS</text>
    <text x="620" y="350" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="24" font-weight="800" fill="#0f172a">OA &amp; Experiences</text>
    <text x="620" y="382" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" fill="#64748b">Real coding tests &amp;</text>
    <text x="620" y="405" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" fill="#64748b">interview round notes</text>

    <!-- Cell 4: Calendar -->
    <text x="888" y="312" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="13" font-weight="800" letter-spacing="1" fill="#16a34a">TIMELINE</text>
    <text x="888" y="350" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="24" font-weight="800" fill="#0f172a">Hiring Calendar</text>
    <text x="888" y="382" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" fill="#64748b">2027–2028 internship</text>
    <text x="888" y="405" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" fill="#64748b">&amp; placement schedule</text>

    <!-- Card Footer Strip -->
    <text x="620" y="479" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" font-weight="700" fill="#f5921d">Start preparing free</text>
    <text x="1100" y="479" text-anchor="end" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="15" font-weight="500" fill="#64748b">No sign-up required</text>

    <!-- Domain Bottom Right -->
    <text x="1128" y="572" text-anchor="end" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="21" font-weight="700" fill="#334155">techupdates.me</text>
  </svg>`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  let pipeline = sharp(Buffer.from(svg));

  if (hasLogo) {
    const logoBuf = await sharp(logoPath)
      .resize(40, 40, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    pipeline = pipeline.composite([{ input: logoBuf, left: 72, top: 62 }]);
  }

  const info = await pipeline
    .png({ compressionLevel: 9, palette: true, quality: 92 })
    .toFile(outPath);

  console.log(`Generated ${outPath} (${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB)`);
}

generateOgImage().catch((err) => {
  console.error('Failed to generate OG image:', err);
  process.exit(1);
});
