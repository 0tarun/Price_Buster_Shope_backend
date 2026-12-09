const express = require('express');
const mongoose = require('mongoose');
const Category = require('../../models/Category');
const Product = require('../../models/Product');
const { serializeProduct } = require('./serialize');

const router = express.Router();
const PATH_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,2}$/;

function categoryView(category) {
  return {
    ...category,
    id: String(category._id),
    parentId: category.parentId ? String(category.parentId) : null,
    image: { ...(category.image || {}), cloudName: process.env.CLOUDINARY_CLOUD_NAME || '' },
    hero: { ...(category.hero || {}), cloudName: process.env.CLOUDINARY_CLOUD_NAME || '' },
    children: [],
  };
}

function buildTree(categories) {
  const nodes = new Map(categories.map((category) => [String(category._id), categoryView(category)]));
  const roots = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : null;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

function findByPath(nodes, path) {
  for (const node of nodes) {
    if (node.path === path) return node;
    const found = findByPath(node.children, path);
    if (found) return found;
  }
  return null;
}

router.get('/tree', async (_req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .lean();
    return res.json({ tree: buildTree(categories) });
  } catch (error) {
    return next(error);
  }
});

router.get('/resolve', async (req, res, next) => {
  const path = typeof req.query.path === 'string' ? req.query.path.trim().toLowerCase() : '';
  if (!PATH_PATTERN.test(path)) return res.status(400).json({ message: 'Invalid category path.' });

  try {
    const categories = await Category.find({ isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .lean();
    const tree = buildTree(categories);
    const category = findByPath(tree, path);
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    const trail = path.split('/').map((_, index, segments) => {
      const trailPath = segments.slice(0, index + 1).join('/');
      return findByPath(tree, trailPath);
    }).filter(Boolean).map(({ children, ...item }) => item);
    return res.json({ category, trail });
  } catch (error) {
    return next(error);
  }
});

router.get('/:id/popular-products', async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid category ID.' });
  }

  try {
    const category = await Category.findOne({ _id: req.params.id, isActive: true }).lean();
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    const descendants = await Category.find({
      isActive: true,
      path: { $regex: `^${category.path}(?:/|$)` },
    }).select('_id slug legacySlugs').lean();
    const ids = descendants.map((item) => item._id);
    const slugs = descendants.flatMap((item) => [item.slug, ...(item.legacySlugs || [])]);
    const products = await Product.find({
      $or: [{ categoryId: { $in: ids } }, { category: { $in: slugs } }],
    }).sort({ rating: -1, reviewCount: -1, createdAt: -1 }).limit(8).lean();
    return res.json({ products: products.map(serializeProduct) });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
