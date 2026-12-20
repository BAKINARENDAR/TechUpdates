const mongoose = require('mongoose');

const blogSectionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    heading: { type: String, required: true, trim: true },
    paragraphs: { type: [String], default: [] },
    bullets: { type: [String], default: [] },
    cta: {
      label: { type: String, default: '', trim: true },
      href: { type: String, default: '', trim: true }
    }
  },
  { _id: false }
);

const blogPostSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, default: 'Guide', trim: true },
    readTime: { type: String, default: '5 min read', trim: true },
    displayDate: { type: String, default: '', trim: true },
    publishedAt: { type: String, default: '', trim: true },
    updatedAtDate: { type: String, default: '', trim: true },
    summary: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    targetKeyword: { type: String, default: '', trim: true },
    sections: { type: [blogSectionSchema], default: [] },
    order: { type: Number, default: 100 }
  },
  { timestamps: true }
);

blogPostSchema.index({ order: 1, createdAt: -1 });

module.exports = mongoose.model('BlogPost', blogPostSchema);
