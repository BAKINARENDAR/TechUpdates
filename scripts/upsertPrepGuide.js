require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const mongoose = require('mongoose');
const PrepCategory = require('../models/PrepCategory');
const PrepItem = require('../models/PrepItem');

const toSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/\.md$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

const getArgValue = (args, prefix) => {
  const found = args.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length).trim().replace(/^["']|["']$/g, '') : '';
};

const parseMarkdownInput = (raw) => {
  const normalized = String(raw || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) {
    return { meta: {}, content: normalized.trim() };
  }
  const meta = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    if (key) meta[key] = val;
  }
  return { meta, content: match[2].trim() };
};

// Strips images and fixes indented Markdown headings WITHOUT touching code blocks
const cleanMarkdownContent = (raw) => {
  const lines = String(raw || '').replace(/\r\n/g, '\n').split('\n');
  let inFence = false;
  const out = [];

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
    } else {
      const noImg = line.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
      out.push(noImg.replace(/^[ \t]+(#{1,4}\s+)/, '$1'));
    }
  }
  return out.join('\n').trim();
};

const readClipboardText = () => {
  try {
    if (process.platform === 'win32') {
      return execFileSync(
        'powershell.exe',
        ['-NoProfile', '-Command', '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Get-Clipboard -Raw'],
        { encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 }
      );
    }
    if (process.platform === 'darwin') {
      return execFileSync('pbpaste', [], { encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 });
    }
    return execFileSync('xclip', ['-selection', 'clipboard', '-o'], { encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 });
  } catch (err) {
    throw new Error(`Could not read clipboard: ${err.message}`);
  }
};

const readStdinText = () =>
  new Promise((resolve, reject) => {
    if (process.stdin.isTTY) {
      console.log('Paste your Markdown notes below. When done, press Enter, then Ctrl+Z and Enter (Ctrl+D on Mac/Linux):');
    }
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', reject);
  });

const findExistingCategory = async (input) => {
  const raw = String(input || '').trim();
  if (!raw) return null;
  const slugCandidate = toSlug(raw);
  const allCats = await PrepCategory.find().lean();

  return (
    allCats.find((c) => String(c.slug || '').toLowerCase() === raw.toLowerCase()) ||
    allCats.find((c) => String(c.slug || '').toLowerCase() === slugCandidate) ||
    allCats.find((c) => String(c.name || '').toLowerCase() === raw.toLowerCase()) ||
    allCats.find((c) => toSlug(c.name) === slugCandidate) ||
    null
  );
};

const saveGuideText = async (rawText, sourceLabel, opts) => {
  const { meta, content } = parseMarkdownInput(rawText);
  const cleanContent = cleanMarkdownContent(content);

  if (!cleanContent || cleanContent.length < 20) {
    throw new Error(`Input from ${sourceLabel} is empty or too short.`);
  }

  const firstH1 = cleanContent.match(/^#\s+(.+)$/m);
  const title =
    opts.titleFlag ||
    meta.title ||
    (firstH1 ? firstH1[1].trim() : sourceLabel.replace(/\.md$/i, ''));

  const requestedCategory = opts.categoryFlag || meta.category;
  if (!requestedCategory) {
    throw new Error(`Missing --category=<existing-slug> for ${sourceLabel}`);
  }

  let catDoc = await findExistingCategory(requestedCategory);
  if (!catDoc) {
    if (!opts.createCategory) {
      const existing = await PrepCategory.find().sort({ order: 1 }).lean();
      console.error(`\nCategory "${requestedCategory}" does NOT exist in MongoDB (blocked to prevent duplicates).`);
      console.error('Use one of your existing category slugs:');
      existing.forEach((c) => console.error(`  --category=${c.slug}   (${c.name})`));
      console.error('Or pass --create-category if you intentionally want a new category.\n');
      process.exit(1);
    }
    const newSlug = toSlug(requestedCategory);
    catDoc = await PrepCategory.create({
      slug: newSlug,
      name: meta.categoryName || title,
      group: meta.group || opts.groupFlag,
      order: Number(meta.categoryOrder) || 20,
      h1: meta.categoryH1 || meta.categoryName || title,
      intro: opts.summaryFlag || meta.summary || '',
      seoTitle: meta.seoTitle || title,
      seoDescription: opts.summaryFlag || meta.summary || ''
    });
  }

  const slug = toSlug(opts.slugFlag || meta.slug || title || `${catDoc.slug}-notes`);
  const summary =
    opts.summaryFlag ||
    meta.summary ||
    `Complete ${title} in interview-ready Q&A format with clean syntax-highlighted code and outputs.`;

  if (opts.replaceCategoryItems) {
    const deleted = await PrepItem.deleteMany({ category: catDoc.slug, slug: { $ne: slug } });
    if (deleted.deletedCount) {
      console.log(`Cleaned ${deleted.deletedCount} old item(s) in category "${catDoc.slug}"`);
    }
  }

  // Strip top H1 so the page heading doesn't appear twice
  const finalBody = cleanContent.replace(/^#\s+.+\n+/, '').trim();

  const saved = await PrepItem.findOneAndUpdate(
    { slug },
    {
      $set: {
        title,
        slug,
        category: catDoc.slug,
        itemType: 'guide',
        summary,
        content: finalBody,
        order: Number(meta.order) || 1
      },
      $setOnInsert: {
        problems: [],
        views: 0
      }
    },
    { upsert: true, new: true }
  ).lean();

  const words = finalBody.split(/\s+/).filter(Boolean).length;
  console.log(`Saved /prep/${saved.slug} (${words} words) -> existing category "${catDoc.slug}" (${catDoc.name})`);
};

const run = async () => {
  const args = process.argv.slice(2);
  const listOnly = args.includes('--list');
  const fromClipboard = args.includes('--clipboard') || args.includes('--clip');
  const fromStdin = args.includes('--stdin') || args.includes('-');
  const createCategory = args.includes('--create-category');
  const replaceCategoryItems = args.includes('--replace');

  const opts = {
    categoryFlag: getArgValue(args, '--category='),
    slugFlag: getArgValue(args, '--slug='),
    titleFlag: getArgValue(args, '--title='),
    summaryFlag: getArgValue(args, '--summary='),
    groupFlag: getArgValue(args, '--group=') || 'Core CS & AI',
    createCategory,
    replaceCategoryItems
  };

  const filePaths = args.filter((a) => !a.startsWith('--') && a !== '-');

  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    console.error('Error: MONGO_URI is missing in .env');
    process.exit(1);
  }

  await mongoose.connect(uri);

  try {
    if (listOnly) {
      const cats = await PrepCategory.find().sort({ group: 1, order: 1 }).lean();
      console.log('\nExisting Prep Categories in MongoDB:');
      for (const c of cats) {
        const count = await PrepItem.countDocuments({ category: c.slug });
        console.log(`  slug: "${c.slug}" | name: "${c.name}" | group: "${c.group || 'Sheets'}" | items: ${count}`);
      }
      return;
    }

    if (fromClipboard) {
      const clipText = readClipboardText();
      await saveGuideText(clipText, 'clipboard', opts);
      return;
    }

    if (fromStdin) {
      const stdinText = await readStdinText();
      await saveGuideText(stdinText, 'stdin', opts);
      return;
    }

    if (!filePaths.length) {
      console.error('Usage:');
      console.error('  node scripts/upsertPrepGuide.js --list');
      console.error('  node scripts/upsertPrepGuide.js --clipboard --category=sql --replace');
      console.error('  node scripts/upsertPrepGuide.js --stdin --category=sql --replace');
      console.error('  node scripts/upsertPrepGuide.js path/to/notes.md --category=sql --replace');
      process.exit(1);
    }

    for (const relPath of filePaths) {
      const fullPath = path.resolve(process.cwd(), relPath);
      const raw = fs.readFileSync(fullPath, 'utf8');
      await saveGuideText(raw, path.basename(relPath), opts);
    }
  } finally {
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('Upsert failed:', err.message || err);
  process.exit(1);
});
