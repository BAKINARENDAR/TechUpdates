const mongoose = require('mongoose');

const expLinkSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 220 },
    url: { type: String, required: true, trim: true, maxlength: 500 },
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
    batch: { type: String, default: '2026', trim: true, maxlength: 40 },
    source: { type: String, default: 'GeeksforGeeks', trim: true, maxlength: 60 },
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
    summary: { type: String, default: '', trim: true, maxlength: 400 },
    logoUrl: { type: String, default: '', trim: true },
    links: { type: [expLinkSchema], default: [] },
    views: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('InterviewExperience', interviewExperienceSchema);
