const mongoose = require('mongoose');

const prepCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    group: {
      type: String,
      enum: ['Sheets', 'Core CS & AI', 'Other'],
      default: 'Sheets'
    },
    order: { type: Number, default: 100 },
    h1: { type: String, default: '', trim: true },
    intro: { type: String, default: '', trim: true },
    seoTitle: { type: String, default: '', trim: true },
    seoDescription: { type: String, default: '', trim: true },
    seoCanonical: { type: String, default: '', trim: true },
    ogTitle: { type: String, default: '', trim: true },
    ogDescription: { type: String, default: '', trim: true },
    ogImage: { type: String, default: '', trim: true },
    targetKeyword: { type: String, default: '', trim: true }
  },
  { timestamps: true }
);

prepCategorySchema.index({ order: 1, createdAt: 1 });

module.exports = mongoose.model('PrepCategory', prepCategorySchema);
