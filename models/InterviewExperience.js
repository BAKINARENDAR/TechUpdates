const mongoose = require('mongoose');

const roundSchema = new mongoose.Schema(
  {
    roundName: { type: String, required: true, trim: true }, // e.g., Round 1: Online Assessment
    details: { type: String, required: true, maxlength: 5000 }
  },
  { _id: false }
);

const interviewExperienceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    company: { type: String, required: true, trim: true, index: true },
    role: { type: String, required: true, trim: true }, // e.g., SDE-1, SDE Intern, GET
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
    batch: { type: String, default: '2026', trim: true },
    ctcOrStipend: { type: String, default: '', trim: true },
    candidateName: { type: String, default: 'Anonymous Candidate', trim: true },
    logoUrl: { type: String, default: '', trim: true },
    summary: { type: String, default: '', maxlength: 600 },
    rounds: { type: [roundSchema], default: [] },
    tips: { type: String, default: '', maxlength: 3000 },
    status: {
      type: String,
      enum: ['published', 'pending'],
      default: 'published',
      index: true
    },
    views: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('InterviewExperience', interviewExperienceSchema);
