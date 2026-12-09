const mongoose = require('mongoose');

const brandSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true },
  logo: {
    publicId: { type: String, trim: true, maxlength: 500, default: '' },
    alt: { type: String, trim: true, maxlength: 180, default: '' },
  },
  sortOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

brandSchema.index({ isActive: 1, sortOrder: 1, name: 1 });

brandSchema.set('toJSON', {
  transform(_doc, brand) {
    brand.id = brand._id.toString();
    delete brand._id;
    delete brand.__v;
    return brand;
  },
});

module.exports = mongoose.model('Brand', brandSchema);
