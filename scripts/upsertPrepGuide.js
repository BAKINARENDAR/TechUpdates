require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const PrepCategory = require('../models/PrepCategory');
const PrepItem = require('../models/PrepItem');

const parseFrontmatter = (raw) => {
  const normalized = String(raw || '').replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) {
    throw new Error('Missing YAML frontmatter block (--- ... ---) at top of file.');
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

const run = async () => {
  const inputPaths = process.argv.slice(2);
  if (!inputPaths.length) {
    console.error('Usage: node scripts/upsertPrepGuide.js data/guides/<guide>.md [more.md ...]');
    process.exit(1);
  }

  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    console.error('Error: MONGO_URI is missing in .env');
    process.exit(1);
  }

  await mongoose.connect(uri);

  try {
    for (const relPath of inputPaths) {
      const fullPath = path.resolve(process.cwd(), relPath);
      const raw = fs.readFileSync(fullPath, 'utf8');
      const { meta, content } = parseFrontmatter(raw);

      if (!meta.slug || !meta.title || !meta.category) {
        throw new Error(`File ${relPath} must define slug, title, and category in frontmatter.`);
      }

      // Ensure category exists in PrepCategory
      const catSlug = meta.category.toLowerCase();
      const catName = meta.categoryName || meta.title;
      const catGroup = meta.group || 'Core CS & AI';
      const catOrder = Number(meta.categoryOrder) || 10;

      await PrepCategory.findOneAndUpdate(
        { slug: catSlug },
        {
          $setOnInsert: {
            slug: catSlug,
            name: catName,
            group: catGroup,
            order: catOrder,
            h1: meta.categoryH1 || catName,
            intro: meta.summary || '',
            seoTitle: meta.seoTitle || catName,
            seoDescription: meta.summary || ''
          }
        },
        { upsert: true, new: true }
      );

      // Strip any image tags just in case
      const cleanContent = content.replace(/!\[[^\]]*\]\([^)]*\)/g, '').trim();

      const itemUpdate = {
        title: meta.title,
        slug: meta.slug.toLowerCase(),
        category: catSlug,
        itemType: meta.itemType || 'guide',
        summary: meta.summary || '',
        content: cleanContent,
        order: Number(meta.order) || 1
      };

      const saved = await PrepItem.findOneAndUpdate(
        { slug: itemUpdate.slug },
        { $set: itemUpdate, $setOnInsert: { problems: [], views: 0 } },
        { upsert: true, new: true }
      ).lean();

      const words = cleanContent.split(/\s+/).filter(Boolean).length;
      console.log(`Upserted /prep/${saved.slug} (${words} words) under category "${catSlug}" [${catGroup}]`);
    }
  } finally {
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('Upsert failed:', err.message || err);
  process.exit(1);
});
