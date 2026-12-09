const express = require('express');
const mongoose = require('mongoose');
const Product = require('../../models/Product');
const { listProducts } = require('../../services/catalogListing');
const { serializeProduct } = require('./serialize');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    return res.json(await listProducts(req.query));
  } catch (error) {
    return next(error);
  }
});

router.get('/:idOrSlug/related', async (req, res, next) => {
  const { idOrSlug } = req.params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(idOrSlug) && !mongoose.isValidObjectId(idOrSlug)) {
    return res.status(400).json({ message: 'Invalid product identifier.' });
  }

  try {
    const product = mongoose.isValidObjectId(idOrSlug)
      ? await Product.findById(idOrSlug).lean()
      : await Product.findOne({ slug: idOrSlug.toLowerCase() }).lean();
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    const related = await Product.find({
      ...(product.categoryId ? { categoryId: product.categoryId } : { category: product.category }),
      _id: { $ne: product._id },
    }).sort({ rating: -1, reviewCount: -1 }).limit(8).lean();
    return res.json({ products: related.map(serializeProduct) });
  } catch (error) {
    return next(error);
  }
});

router.get('/:idOrSlug', async (req, res, next) => {
  const { idOrSlug } = req.params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(idOrSlug) && !mongoose.isValidObjectId(idOrSlug)) {
    return res.status(400).json({ message: 'Invalid product identifier.' });
  }

  try {
    const product = mongoose.isValidObjectId(idOrSlug)
      ? await Product.findById(idOrSlug).lean()
      : await Product.findOne({ slug: idOrSlug.toLowerCase() }).lean();
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    return res.json(serializeProduct(product));
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
