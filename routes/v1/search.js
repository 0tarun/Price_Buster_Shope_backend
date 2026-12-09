const express = require('express');
const Brand = require('../../models/Brand');
const Category = require('../../models/Category');
const Product = require('../../models/Product');
const { listProducts } = require('../../services/catalogListing');
const { serializeProduct } = require('./serialize');

const router = express.Router();

function termPattern(value) {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(escaped, 'i');
}

router.get('/suggest', async (req, res, next) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  if (query.length < 2) return res.json({ products: [], categories: [], brands: [] });
  const pattern = termPattern(query);

  try {
    const [products, categories, brands] = await Promise.all([
      Product.find({ $or: [{ name: pattern }, { brand: pattern }] }).sort({ rating: -1 }).limit(5).lean(),
      Category.find({ isActive: true, name: pattern }).sort({ sortOrder: 1 }).limit(5).lean(),
      Brand.find({ isActive: true, name: pattern }).sort({ sortOrder: 1 }).limit(5).lean(),
    ]);
    return res.json({
      products: products.map(serializeProduct),
      categories: categories.map(({ _id, name, path }) => ({ id: String(_id), name, path })),
      brands: brands.map(({ _id, name, slug }) => ({ id: String(_id), name, slug })),
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    return res.json(await listProducts({ ...req.query, q: req.query.q }));
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
