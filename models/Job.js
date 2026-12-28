const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    company: {
      type: String,
      required: true,
      trim: true
    },
    location: {
      type: String,
      default: 'India / Remote',
      trim: true
    },
    content: {
      type: String,
      required: true
    },
    applyLink: {
      type: String,
      required: true,
      trim: true
    },
    logoUrl: {
      type: String,
      default: '',
      trim: true
    },
    companyImage: {
      type: String,
      default: ''
    },
    views: {
      type: Number,
      default: 0
    },
    dailyViews: {
      type: Map,
      of: Number,
      default: {}
    },
    applyClicks: {
      type: Number,
      default: 0
    },
    source: {
      type: String,
      enum: ['tracker', 'manual'],
      default: 'manual'
    },
    telegramMessageId: {
      type: Number,
      default: null
    },
    isActive: {
      type: Boolean,
      default: true
    },
    expiredAt: {
      type: Date,
      default: null
    },
    lastSeenAt: {
      type: Date,
      default: Date.now
    },
    missedScans: {
      type: Number,
      default: 0
    }
  },
  { timestamps: true }
);

jobSchema.index({ createdAt: -1 });
jobSchema.index({ isActive: 1, createdAt: -1 });

jobSchema.pre('save', async function () {
  this._wasNewJob = this.isNew;
});

jobSchema.post('save', function (doc) {
  if (!this._wasNewJob) return;
  this._wasNewJob = false;
  if (!doc || doc.isActive === false) return;

  try {
    const { broadcastNewJobPush } = require('../utils/webPush');
    const payload = typeof doc.toObject === 'function' ? doc.toObject() : doc;
    broadcastNewJobPush(payload).catch((err) => {
      console.error('Job post-save push broadcast error:', err.message);
    });
  } catch (err) {
    console.error('Job post-save push init error:', err.message);
  }
});

module.exports = mongoose.model('Job', jobSchema);
