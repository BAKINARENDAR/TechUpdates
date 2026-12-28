require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const pdfParse = require('pdf-parse');
const PrepCategory = require('../models/PrepCategory');
const PrepItem = require('../models/PrepItem');

const PAGE_MARKER = '<<<TU_PAGE_BREAK>>>';

const toSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/\.pdf$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

const toTitleCase = (str) =>
  String(str || '')
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());

// Coordinate-aware PDF page extractor (preserves reading order + detects table column gaps)
const renderPageWithLayout = async (pageData) => {
  const content = await pageData.getTextContent({
    normalizeWhitespace: false,
    disableCombineTextItems: false
  });

  const rows = [];
  for (const item of content.items || []) {
    const str = String(item.str || '').replace(/\u00a0/g, ' ');
    if (!str.trim()) continue;
    const t = item.transform || [1, 0, 0, 1, 0, 0];
    const x = Number(t[4]) || 0;
    const y = Number(t[5]) || 0;
    const w = Number(item.width) || str.length * 4.5;

    let row = rows.find((r) => Math.abs(r.y - y) <= 2.8);
    if (!row) {
      row = { y, items: [] };
      rows.push(row);
    }
    row.items.push({ x, w, str });
  }

  // PDF Y-axis grows upward, so sort descending for top-to-bottom reading order
  rows.sort((a, b) => b.y - a.y);

  const lines = [];
  let prevY = null;

  for (const row of rows) {
    if (prevY !== null && prevY - row.y > 19) {
      lines.push('');
    }
    prevY = row.y;

    row.items.sort((a, b) => a.x - b.x);
    let line = '';
    let prev = null;

    for (const cur of row.items) {
      if (!prev) {
        line = cur.str;
      } else {
        const gap = cur.x - (prev.x + prev.w);
        if (gap > 20) {
          line += '\t' + cur.str.trimStart();
        } else if (gap > 1.5 && !line.endsWith(' ') && !cur.str.startsWith(' ')) {
          line += ' ' + cur.str;
        } else {
          line += cur.str;
        }
      }
      prev = cur;
    }
    lines.push(line.replace(/[ ]{2,}/g, ' ').trim());
  }

  return lines.join('\n') + `\n${PAGE_MARKER}\n`;
};

const normalizeNoiseKey = (line) =>
  String(line || '')
    .replace(/\t+/g, ' ')
    .replace(/\bpage\s*\d+(?:\s*of\s*\d+)?\b/gi, 'page')
    .replace(/\d+/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const isGenericPageArtifact = (line) => {
  const plain = line.replace(/\t+/g, ' ').trim();
  if (!plain) return false;
  if (/^page\s+\d+(?:\s*(?:of|\/)\s*\d+)?$/i.test(plain)) return true;
  if (/^\d{1,4}\s*\/\s*\d{1,4}$/.test(plain)) return true;
  if (/^\d{1,4}$/.test(plain)) return true;
  if (/^[-_=•·|]{3,}$/.test(plain)) return true;
  return false;
};

// Automatically detects headers, footers & watermarks repeating across pages of ANY PDF
const detectRepeatingArtifacts = (pages) => {
  const totalPages = pages.length;
  if (totalPages < 3) return new Set();

  const pageHits = new Map();
  for (const pageLines of pages) {
    const seenOnPage = new Set();
    for (const rawLine of pageLines) {
      const plain = rawLine.replace(/\t+/g, ' ').trim();
      if (!plain || plain.length > 95) continue;
      const key = normalizeNoiseKey(plain);
      if (!key || seenOnPage.has(key)) continue;
      seenOnPage.add(key);
      pageHits.set(key, (pageHits.get(key) || 0) + 1);
    }
  }

  const threshold = Math.max(3, Math.ceil(totalPages * 0.35));
  const repeating = new Set();
  for (const [key, count] of pageHits.entries()) {
    if (count >= threshold) repeating.add(key);
  }
  return repeating;
};

const isChapterHeading = (line) =>
  /^(?:chapter|unit|module|part|section)?\s*\d{1,2}(?:\.\d{1,2})?[\.\):]?\s+[A-Z][^\n]{2,85}$/.test(line) &&
  !/[.!?,;]$/.test(line) &&
  line.split(/\s+/).length <= 13;

const isSubHeading = (line) => {
  if (line.length < 4 || line.length > 76) return false;
  if (/[.!?,;]$/.test(line)) return false;
  if (/^(?:[-*•▪▸►➤●○■□]|\d+\.)\s+/.test(line)) return false;
  if (/^(?:example|note|tip|warning|formula|key takeaway|output|input)\s*:/i.test(line)) return false;
  if (/^[A-Z][A-Za-z0-9\s/+&()\-–—:]+$/.test(line) && line.split(/\s+/).length <= 9) {
    return true;
  }
  return false;
};

const isCodeLikeLine = (line) => {
  const t = line.trim();
  if (!t) return false;
  if (/^(?:#include|import\s+|from\s+\S+\s+import|public\s+class|class\s+\w+\s*[:{]|def\s+\w+\(|function\s+\w+\(|const\s+\w+\s*=|let\s+\w+\s*=|int\s+main\s*\(|SELECT\s+|CREATE\s+TABLE|ALTER\s+TABLE|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|WITH\s+\w+\s+AS)/i.test(t)) {
    return true;
  }
  if (/^(?:for|while|if|else|switch|return|try|catch)\s*[\(\{]/.test(t) && /[;{}()]/.test(t)) {
    return true;
  }
  if (/[;{}]$/.test(t) && /(?:\(\vert{}\)|=|::|->|<<|>>)/.test(t)) {
    return true;
  }
  return false;
};

const formatPipeTable = (tabRows) => {
  const parsed = tabRows.map((r) =>
    r
      .split('\t')
      .map((c) => c.replace(/\|/g, '\\|').trim())
      .filter((c) => c.length > 0)
  );
  const valid = parsed.filter((r) => r.length >= 2);
  if (valid.length < 2) return null;

  const colCount = Math.max(...valid.map((r) => r.length));
  if (colCount > 8) return null;

  const normalized = valid.map((r) => {
    const copy = r.slice();
    while (copy.length < colCount) copy.push('');
    return copy;
  });

  const head = `| ${normalized[0].join(' | ')} |`;
  const sep = `| ${normalized[0].map(() => '---').join(' | ')} |`;
  const body = normalized.slice(1).map((r) => `| ${r.join(' | ')} |`);
  return [head, sep, ...body].join('\n');
};

const convertPdfTextToMarkdown = (rawText) => {
  const cleanedRaw = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\uFFFD/g, '')
    .replace(/ﬁ/g, 'fi')
    .replace(/ﬂ/g, 'fl');

  const rawPages = cleanedRaw
    .split(PAGE_MARKER)
    .map((p) => p.split('\n').map((l) => l.trim()))
    .filter((p) => p.some((l) => l.length > 0));

  const repeating = detectRepeatingArtifacts(rawPages);

  // Flatten cleaned lines across pages
  const lines = [];
  for (const page of rawPages) {
    for (const rawLine of page) {
      if (!rawLine) {
        if (lines.length && lines[lines.length - 1] !== '') lines.push('');
        continue;
      }
      if (isGenericPageArtifact(rawLine)) continue;
      if (repeating.has(normalizeNoiseKey(rawLine))) continue;
      lines.push(rawLine);
    }
    if (lines.length && lines[lines.length - 1] !== '') lines.push('');
  }

  const blocks = [];
  let paragraph = '';
  let codeBuf = [];
  let tableBuf = [];

  const flushParagraph = () => {
    if (paragraph.trim()) {
      blocks.push(paragraph.trim());
      paragraph = '';
    }
  };

  const flushCode = () => {
    if (!codeBuf.length) return;
    if (codeBuf.length >= 2) {
      blocks.push('```\n' + codeBuf.join('\n') + '\n```');
    } else {
      blocks.push(codeBuf[0]);
    }
    codeBuf = [];
  };

  const flushTable = () => {
    if (!tableBuf.length) return;
    const mdTable = formatPipeTable(tableBuf);
    if (mdTable) {
      blocks.push(mdTable);
    } else {
      for (const row of tableBuf) {
        blocks.push(row.replace(/\t+/g, ' — '));
      }
    }
    tableBuf = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const plain = rawLine.replace(/\t+/g, ' ').replace(/\s+/g, ' ').trim();

    if (!plain) {
      flushParagraph();
      flushCode();
      flushTable();
      continue;
    }

    // Tab-separated multi-column table rows
    if (rawLine.includes('\t') && rawLine.split('\t').filter((c) => c.trim()).length >= 2) {
      flushParagraph();
      flushCode();
      tableBuf.push(rawLine);
      continue;
    }
    flushTable();

    // Code block detection
    if (isCodeLikeLine(plain)) {
      flushParagraph();
      codeBuf.push(plain);
      continue;
    }
    flushCode();

    // Arrow flow lines -> pure CSS flow diagram box
    if (/(?:->|→|<->|↔)/.test(plain) && plain.split(/(?:->|→|<->|↔)/).length >= 3 && plain.length <= 160) {
      flushParagraph();
      blocks.push(`\`\`\`flow\n${plain}\n\`\`\``);
      continue;
    }

    // Callout / Note / Formula / Key Point boxes -> pure CSS note box
    const calloutMatch = plain.match(/^(Note|Tip|Important|Warning|Formula|Key Takeaway|Remember|Summary)\s*:\s*(.+)$/i);
    if (calloutMatch) {
      flushParagraph();
      blocks.push(`\`\`\`box ${calloutMatch[1]}\n${calloutMatch[2].trim()}\n\`\`\``);
      continue;
    }

    // Bullet points
    if (/^[•▪▸►➤●○■□\-–—]\s+/.test(plain)) {
      flushParagraph();
      const bulletText = plain.replace(/^[•▪▸►➤●○■□\-–—]\s+/, '').trim();
      if (bulletText) blocks.push(`- ${bulletText}`);
      continue;
    }

    // Main chapter heading
    if (isChapterHeading(plain)) {
      flushParagraph();
      blocks.push(`## ${plain}`);
      continue;
    }

    // Q&A question heading
    if (/^(?:Q\d+[\.\):]|Question\s+\d+[\.\):]?)\s+/i.test(plain)) {
      flushParagraph();
      blocks.push(`### ${plain}`);
      continue;
    }

    // Subheading
    const prevBlank = i === 0 || !lines[i - 1];
    const nextBlank = i + 1 >= lines.length || !lines[i + 1];
    if (isSubHeading(plain) && (prevBlank || nextBlank)) {
      flushParagraph();
      blocks.push(`### ${plain}`);
      continue;
    }

    // Example box (handled automatically by prep.js / prep-detail.js)
    if (/^Example\s*:/i.test(plain)) {
      flushParagraph();
      paragraph = plain;
      continue;
    }

    // Rejoin wrapped lines into smooth paragraphs
    if (!paragraph) {
      paragraph = plain;
    } else if (paragraph.endsWith('-')) {
      paragraph = paragraph.slice(0, -1) + plain;
    } else {
      paragraph += ' ' + plain;
    }
  }

  flushParagraph();
  flushCode();
  flushTable();

  // Keep consecutive bullets grouped tightly; separate everything else with blank lines
  const out = [];
  for (const cur of blocks) {
    const prev = out.length ? out[out.length - 1] : '';
    const curBullet = cur.startsWith('- ');
    const prevBullet = prev.startsWith('- ');
    if (out.length && !(curBullet && prevBullet)) {
      out.push('');
    }
    out.push(cur);
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
};

const extractAutoTitle = (pdfInfo, markdown, fileName) => {
  const metaTitle = String(pdfInfo?.Title || '').trim();
  if (
    metaTitle &&
    metaTitle.length >= 3 &&
    metaTitle.length <= 90 &&
    !/^(?:untitled|document|microsoft word|presentation|slide)/i.test(metaTitle) &&
    !/\.(?:pdf|docx?|pptx?)$/i.test(metaTitle)
  ) {
    return metaTitle;
  }
  const firstHeading = markdown
    .split('\n')
    .find((l) => /^#{2,3}\s+/.test(l) && l.length >= 6 && l.length <= 90);
  if (firstHeading) {
    const clean = firstHeading.replace(/^#{2,3}\s+/, '').replace(/^\d+[\.\)]\s+/, '').trim();
    if (clean.length >= 4 && !/^contents$/i.test(clean)) return clean;
  }
  return toTitleCase(fileName);
};

const extractAutoSummary = (markdown, title) => {
  const paragraphs = markdown.split(/\n{2,}/);
  for (const p of paragraphs) {
    const t = p.trim();
    if (!t || t.startsWith('#') || t.startsWith('|') || t.startsWith('```') || t.startsWith('- ')) continue;
    const plain = t.replace(/\s+/g, ' ');
    if (plain.length >= 65) {
      return plain.length > 180 ? plain.slice(0, 177).replace(/\s+\S*$/, '') + '...' : plain;
    }
  }
  return `Complete ${title} study notes and interview preparation guide.`;
};

const collectPdfFiles = (targetPath) => {
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    return /\.pdf$/i.test(targetPath) ? [targetPath] : [];
  }
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && /\.pdf$/i.test(entry.name)) found.push(full);
    }
  };
  walk(targetPath);
  return found.sort();
};

const getArgValue = (args, prefix) => {
  const found = args.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length).trim() : '';
};

const run = async () => {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const categoryOverride = getArgValue(args, '--category=');
  const groupOverride = getArgValue(args, '--group=') || 'Core CS & AI';
  const targetArg = args.find((a) => !a.startsWith('--')) || 'pdfs';
  const targetPath = path.resolve(process.cwd(), targetArg);

  if (!fs.existsSync(targetPath)) {
    console.error(`Path not found: ${targetPath}`);
    console.error('Usage: node scripts/importPdfsToPrep.js <pdf-file-or-folder> [--category=slug] [--group="Core CS & AI"] [--dry-run]');
    process.exit(1);
  }

  const pdfPaths = collectPdfFiles(targetPath);
  if (!pdfPaths.length) {
    console.error(`No .pdf files found at ${targetPath}`);
    process.exit(1);
  }

  if (!dryRun) {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) {
      console.error('Error: MONGO_URI is missing in .env');
      process.exit(1);
    }
    await mongoose.connect(uri);
  }

  const previewDir = path.resolve(process.cwd(), 'data', 'extracted');
  if (dryRun) fs.mkdirSync(previewDir, { recursive: true });

  const baseIsDir = fs.statSync(targetPath).isDirectory();

  try {
    let orderCounter = 10;

    for (const fullPath of pdfPaths) {
      const fileName = path.basename(fullPath);
      const buffer = fs.readFileSync(fullPath);
      const parsed = await pdfParse(buffer, { pagerender: renderPageWithLayout });

      const cleanContent = convertPdfTextToMarkdown(parsed.text);
      const words = cleanContent.split(/\s+/).filter(Boolean).length;
      const slug = toSlug(fileName);
      const title = extractAutoTitle(parsed.info, cleanContent, fileName);
      const summary = extractAutoSummary(cleanContent, title);

      // Category resolution: --category flag > subfolder name (e.g. pdfs/ai/file.pdf -> ai) > PDF filename slug
      let categorySlug = categoryOverride ? toSlug(categoryOverride) : '';
      let categoryName = categoryOverride ? toTitleCase(categoryOverride) : '';

      if (!categorySlug && baseIsDir) {
        const relDir = path.relative(targetPath, path.dirname(fullPath));
        if (relDir && relDir !== '.') {
          const topFolder = relDir.split(path.sep)[0];
          categorySlug = toSlug(topFolder);
          categoryName = toTitleCase(topFolder);
        }
      }

      if (!categorySlug) {
        categorySlug = slug;
        categoryName = toTitleCase(fileName);
      }

      if (dryRun) {
        const outPath = path.join(previewDir, `${slug}.md`);
        fs.writeFileSync(outPath, cleanContent, 'utf8');
        console.log(`[DRY RUN] ${fileName} -> ${outPath} | category=${categorySlug} | ${parsed.numpages} pages | ${words} words`);
        continue;
      }

      await PrepCategory.findOneAndUpdate(
        { slug: categorySlug },
        {
          $setOnInsert: {
            slug: categorySlug,
            name: categoryName,
            group: groupOverride,
            order: orderCounter++,
            h1: categoryName,
            intro: summary,
            seoTitle: title,
            seoDescription: summary
          }
        },
        { upsert: true, new: true }
      );

      await PrepItem.findOneAndUpdate(
        { slug },
        {
          $set: {
            title,
            slug,
            category: categorySlug,
            itemType: 'guide',
            summary,
            content: cleanContent,
            order: 1
          },
          $setOnInsert: {
            problems: [],
            views: 0
          }
        },
        { upsert: true, new: true }
      );

      console.log(`[SAVED] ${fileName} -> /prep/${slug} | category="${categorySlug}" (${groupOverride}) | ${parsed.numpages} pages | ${words} words`);
    }
  } finally {
    if (!dryRun) await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
