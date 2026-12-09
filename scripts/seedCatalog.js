require('dotenv').config();
const connectDB = require('../config/db');
const Brand = require('../models/Brand');
const Category = require('../models/Category');
const Product = require('../models/Product');

const categories = [
  { name: 'Beauty & personal care', slug: 'beauty', legacySlugs: ['beauty-personal-care'], icon: 'Sparkles' },
  { name: 'Home & living', slug: 'home-living', icon: 'Home' },
  { name: 'Electronics', slug: 'electronics', icon: 'CircleDot' },
  { name: 'Fashion & accessories', slug: 'fashion-accessories', icon: 'Gem' },
  { name: 'Health & wellness', slug: 'health-wellness', icon: 'HeartPulse' },
  { name: 'Baby & kids', slug: 'baby-kids', icon: 'Star' },
  { name: 'Sports & outdoors', slug: 'sports-outdoors', icon: 'Target' },
  { name: 'Grocery & essentials', slug: 'grocery-essentials', icon: 'LayoutGrid' },
  { name: 'Haircare', slug: 'haircare', path: 'beauty/haircare', parentPath: 'beauty' },
  { name: 'Shampoo', slug: 'shampoo', path: 'beauty/haircare/shampoo', parentPath: 'beauty/haircare' },
];

function slugify(value) {
  return String(value).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function seedCatalog() {
  const saved = new Map();
  for (const [index, category] of categories.entries()) {
    const path = category.path || category.slug;
    const parent = category.parentPath ? saved.get(category.parentPath) : null;
    if (category.parentPath && !parent) throw new Error(`Missing parent category: ${category.parentPath}`);
    const values = {
      name: category.name,
      slug: category.slug,
      path,
      level: path.split('/').length,
      parentId: parent?._id || null,
      legacySlugs: category.legacySlugs || [],
      icon: category.icon || '',
      sortOrder: index,
      isActive: true,
    };
    const result = await Category.findOneAndUpdate(
      { path },
      { $setOnInsert: values },
      { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
    );
    saved.set(path, result);
  }

  const brandNames = await Product.distinct('brand');
  for (const [index, name] of brandNames.filter((value) => typeof value === 'string' && value.trim()).entries()) {
    const slug = slugify(name);
    if (!slug) continue;
    await Brand.updateOne(
      { slug },
      { $setOnInsert: { name: name.trim(), slug, sortOrder: index, isActive: true } },
      { upsert: true },
    );
  }

  const brandRecords = await Brand.find({ isActive: true }).select('_id name').lean();
  const categoriesByLegacy = new Map();
  const allCategories = await Category.find({ isActive: true }).lean();
  allCategories.forEach((category) => {
    [category.slug, ...(category.legacySlugs || [])].forEach((slug) => categoriesByLegacy.set(slug, category));
  });
  for (const category of allCategories) {
    const parent = category.parentId ? allCategories.find((item) => item._id.equals(category.parentId)) : null;
    if (parent) categoriesByLegacy.set(`${parent.slug}/${category.slug}`, category);
  }
  for (const brand of brandRecords) {
    await Product.updateMany(
      { brand: brand.name, $or: [{ brandId: { $exists: false } }, { brandId: null }] },
      { $set: { brandId: brand._id } },
    );
  }
  for (const [legacySlug, category] of categoriesByLegacy) {
    await Product.updateMany(
      { category: legacySlug, $or: [{ categoryId: { $exists: false } }, { categoryId: null }] },
      { $set: { categoryId: category._id, categoryPath: category.path } },
    );
  }
}

connectDB()
  .then(seedCatalog)
  .then(() => process.stdout.write('Catalog seed completed.\n'))
  .catch((error) => {
    process.stderr.write(`Catalog seed failed: ${error.message}\n`);
    process.exitCode = 1;
  })
  .finally(() => require('mongoose').disconnect());
