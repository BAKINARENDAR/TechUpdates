const mongoose = require('mongoose');

const expFaqSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 260 },
    answer: { type: String, required: true, trim: true, maxlength: 1000 }
  },
  { _id: false }
);

const expLinkSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 220 },
    url: { type: String, default: '', trim: true, maxlength: 500 },
    articleSlug: { type: String, default: '', lowercase: true, trim: true, maxlength: 120 },
    summary: { type: String, default: '', trim: true, maxlength: 400 },
    content: { type: String, default: '' },
    role: { type: String, default: 'SDE / Intern', trim: true, maxlength: 100 },
    verdict: {
      type: String,
      enum: ['Selected', 'Rejected', 'Pending'],
      default: 'Selected'
    },
    offerType: {
      type: String,
      enum: ['Off-Campus', 'On-Campus', 'Referral'],
      default: 'Off-Campus'
    },
    batch: { type: String, default: '', trim: true, maxlength: 40 },
    source: { type: String, default: 'TechUpdates', trim: true, maxlength: 60 },
    seoTitle: { type: String, default: '', trim: true, maxlength: 180 },
    seoDescription: { type: String, default: '', trim: true, maxlength: 300 },
    targetKeyword: { type: String, default: '', trim: true, maxlength: 200 },
    faqs: { type: [expFaqSchema], default: [] },
    status: {
      type: String,
      enum: ['published', 'pending'],
      default: 'published'
    }
  },
  { _id: true }
);

const interviewExperienceSchema = new mongoose.Schema(
  {
    company: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    h1: { type: String, default: '', trim: true, maxlength: 200 },
    summary: { type: String, default: '', trim: true, maxlength: 400 },
    logoUrl: { type: String, default: '', trim: true },
    seoTitle: { type: String, default: '', trim: true, maxlength: 180 },
    seoDescription: { type: String, default: '', trim: true, maxlength: 300 },
    seoCanonical: { type: String, default: '', trim: true, maxlength: 300 },
    ogTitle: { type: String, default: '', trim: true, maxlength: 180 },
    ogDescription: { type: String, default: '', trim: true, maxlength: 300 },
    ogImage: { type: String, default: '', trim: true, maxlength: 400 },
    targetKeyword: { type: String, default: '', trim: true, maxlength: 220 },
    links: { type: [expLinkSchema], default: [] },
    views: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('InterviewExperience', interviewExperienceSchema);
