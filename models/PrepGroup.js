const mongoose = require('mongoose');

const prepGroupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    order: { type: Number, default: 100 }
  },
  { timestamps: true }
);

prepGroupSchema.index({ order: 1, name: 1 });

module.exports = mongoose.model('PrepGroup', prepGroupSchema);
