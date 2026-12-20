const mongoose = require('mongoose');

const problemSchema = new mongoose.Schema(
  {
    pid: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    topic: { type: String, default: 'General', trim: true },
    topics: { type: [String], default: [] },
    family: { type: String, default: '', trim: true },
    subtopic: { type: String, default: '', trim: true },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Medium'
    },
    link: { type: String, default: '', trim: true },
    note: { type: String, default: '', trim: true }
  },
  { _id: false }
);

const prepItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    itemType: {
      type: String,
      enum: ['sheet', 'guide'],
      default: 'sheet'
    },
    companyName: { type: String, default: '', trim: true },
    logoUrl: { type: String, default: '', trim: true },
    summary: { type: String, default: '', trim: true },
    content: { type: String, default: '' },
    problems: { type: [problemSchema], default: [] },
    order: { type: Number, default: 100 },
    views: { type: Number, default: 0 }
  },
  { timestamps: true }
);

prepItemSchema.index({ category: 1, order: 1, createdAt: -1 });

module.exports = mongoose.model('PrepItem', prepItemSchema);
