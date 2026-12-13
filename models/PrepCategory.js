const mongoose = require('mongoose');

const prepCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    group: {
      type: String,
      enum: ['Sheets', 'Core CS & AI', 'Other'],
      default: 'Sheets'
    },
    order: { type: Number, default: 100 }
  },
  { timestamps: true }
);

prepCategorySchema.index({ order: 1, createdAt: 1 });

module.exports = mongoose.model('PrepCategory', prepCategorySchema);
