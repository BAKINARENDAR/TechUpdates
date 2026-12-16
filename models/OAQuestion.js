const mongoose = require('mongoose');

const oaQuestionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    company: { type: String, required: true, trim: true, index: true },
    examName: { type: String, default: 'Online Assessment', trim: true }, // e.g., TCS NQT, Infosys SP, Amazon OA
    batch: { type: String, default: '2026 / 2027', trim: true },
    topic: { type: String, default: 'Arrays & Strings', trim: true },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Medium'
    },
    logoUrl: { type: String, default: '', trim: true },
    statement: { type: String, required: true, maxlength: 12000 },
    constraints: { type: String, default: '', maxlength: 2000 },
    sampleIO: { type: String, default: '', maxlength: 3000 },
    approach: { type: String, default: '', maxlength: 6000 },
    solutionCode: { type: String, default: '', maxlength: 12000 },
    language: { type: String, default: 'C++', trim: true },
    views: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('OAQuestion', oaQuestionSchema);
