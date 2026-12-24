const mongoose = require('mongoose');

const calendarEventSchema = new mongoose.Schema(
  {
    serial: { type: Number, default: 0 },
    company: { type: String, required: true, trim: true, maxlength: 140 },
    program: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    domain: { type: String, default: '', trim: true, maxlength: 120 },
    logoUrl: { type: String, default: '', trim: true, maxlength: 400 },
    monthKey: {
      type: String,
      required: true,
      enum: ['dec-jan', 'feb', 'mar', 'apr-may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov-dec', 'rolling'],
      index: true
    },
    monthOrder: { type: Number, default: 1, index: true },
    track: {
      type: String,
      required: true,
      enum: ['Internship', 'Full-Time', 'Challenge', 'Diversity', 'Open Source', 'PSU / Research'],
      default: 'Internship'
    },
    typeLabel: { type: String, default: 'Internship', trim: true, maxlength: 80 },
    platform: { type: String, default: 'Company Portal', trim: true, maxlength: 120 },
    batches: { type: [String], default: ['2028'] },
    batchLabel: { type: String, default: '2028', trim: true, maxlength: 100 },
    stipend: { type: String, default: 'Not disclosed', trim: true, maxlength: 200 },
    highPay: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['Open Now', 'Confirmed', 'Expected', 'Closed'],
      default: 'Expected'
    },
    dateLabel: { type: String, default: '', trim: true, maxlength: 140 },
    gcalMonth: { type: Number, default: 1 },
    gcalDay: { type: Number, default: 1 },
    applyUrl: { type: String, default: '', trim: true, maxlength: 500 },
    notes: { type: String, default: '', trim: true, maxlength: 600 },
    order: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('CalendarEvent', calendarEventSchema);
