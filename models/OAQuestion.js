const mongoose = require('mongoose');

const oaLinkSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    url: { type: String, required: true, trim: true, maxlength: 500 },
    source: { type: String, default: 'LeetCode', trim: true, maxlength: 60 },
    examName: { type: String, default: 'Online Assessment', trim: true, maxlength: 100 },
    topic: { type: String, default: 'DSA', trim: true, maxlength: 80 },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Medium'
    },
    batch: { type: String, default: '2026 / 2027', trim: true, maxlength: 40 }
  },
  { _id: true }
);

const oaQuestionSchema = new mongoose.Schema(
  {
    company: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    summary: { type: String, default: '', trim: true, maxlength: 400 },
    logoUrl: { type: String, default: '', trim: true },
    links: { type: [oaLinkSchema], default: [] },
    views: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('OAQuestion', oaQuestionSchema);
