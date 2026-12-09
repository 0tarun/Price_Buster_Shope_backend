const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema({
  publicId: { type: String, trim: true, maxlength: 500, default: '' },
  alt: { type: String, trim: true, maxlength: 180, default: '' },
}, { _id: false });

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, trim: true, lowercase: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  path: { type: String, required: true, trim: true, lowercase: true, unique: true },
  level: { type: Number, required: true, min: 1, max: 3 },
  parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
  legacySlugs: { type: [String], default: [] },
  icon: { type: String, trim: true, maxlength: 40, default: '' },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  subtitle: { type: String, trim: true, maxlength: 500, default: '' },
  image: { type: imageSchema, default: () => ({}) },
  hero: { type: imageSchema, default: () => ({}) },
  seo: {
    title: { type: String, trim: true, maxlength: 160, default: '' },
    description: { type: String, trim: true, maxlength: 320, default: '' },
  },
  sortOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

categorySchema.index({ parentId: 1, isActive: 1, sortOrder: 1 });
categorySchema.index({ slug: 1, parentId: 1 }, { unique: true });
categorySchema.index({ legacySlugs: 1 });

categorySchema.set('toJSON', {
  transform(_doc, category) {
    category.id = category._id.toString();
    delete category._id;
    delete category.__v;
    return category;
  },
});

module.exports = mongoose.model('Category', categorySchema);
