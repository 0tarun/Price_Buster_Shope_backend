const express = require('express');
const Brand = require('../../models/Brand');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const brands = await Brand.find({ isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .lean();
    return res.json({
      brands: brands.map(({ _id, __v, ...brand }) => ({
        ...brand,
        id: String(_id),
        logo: { ...(brand.logo || {}), cloudName: process.env.CLOUDINARY_CLOUD_NAME || '' },
      })),
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
