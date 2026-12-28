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

const aptitudeOptionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    text: { type: String, default: '', trim: true }
  },
  { _id: false }
);

const aptitudeQuestionSchema = new mongoose.Schema(
  {
    qid: { type: String, required: true, trim: true },
    number: { type: Number, required: true },
    section: { type: String, default: 'General Aptitude', trim: true },
    topic: { type: String, default: 'General', trim: true },
    question: { type: String, default: '', trim: true },
    code: { type: String, default: '' },
    codeLang: { type: String, default: '', trim: true },
    options: { type: [aptitudeOptionSchema], default: [] },
    answerKey: { type: String, default: '', trim: true },
    answerText: { type: String, default: '', trim: true },
    answerRaw: { type: String, default: '', trim: true },
    steps: { type: [String], default: [] },
    concept: { type: String, default: '', trim: true }
  },
  { _id: false }
);

const testPatternRowSchema = new mongoose.Schema(
  {
    section: { type: String, default: '', trim: true },
    questions: { type: String, default: '', trim: true },
    time: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true }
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
      enum: ['sheet', 'guide', 'aptitude'],
      default: 'sheet'
    },
    companyName: { type: String, default: '', trim: true },
    logoUrl: { type: String, default: '', trim: true },
    summary: { type: String, default: '', trim: true },
    examSubtitle: { type: String, default: '', trim: true },
    testPattern: {
      rows: { type: [testPatternRowSchema], default: [] },
      notes: { type: [String], default: [] }
    },
    content: { type: String, default: '' },
    problems: { type: [problemSchema], default: [] },
    aptitudeQuestions: { type: [aptitudeQuestionSchema], default: [] },
    order: { type: Number, default: 100 },
    views: { type: Number, default: 0 }
  },
  { timestamps: true }
);

prepItemSchema.index({ category: 1, order: 1, createdAt: -1 });

module.exports = mongoose.model('PrepItem', prepItemSchema);
