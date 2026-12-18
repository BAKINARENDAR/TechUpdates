const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    passwordHash: {
      type: String,
      default: ''
    },
    provider: {
      type: String,
      enum: ['local', 'google', 'github'],
      default: 'local'
    },
    providerId: {
      type: String,
      default: ''
    },
    avatar: {
      type: String,
      default: ''
    },
    solvedProblems: {
      type: [String],
      default: []
    },
    streak: {
      lastDate: { type: String, default: '' },
      count: { type: Number, default: 0 }
    },
    savedJobs: {
      type: [String],
      default: []
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
