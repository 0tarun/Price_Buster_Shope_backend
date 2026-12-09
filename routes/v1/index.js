const express = require('express');

const router = express.Router();

router.use('/categories', require('./categories'));
router.use('/products', require('./products'));
router.use('/search', require('./search'));
router.use('/brands', require('./brands'));

module.exports = router;
