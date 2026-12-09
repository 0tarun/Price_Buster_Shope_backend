require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Brand = require('../models/Brand');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Session = require('../models/Session');
const SiteSettings = require('../models/SiteSettings');
const User = require('../models/User');

connectDB()
  .then(() => Promise.all([
    Brand.createIndexes(),
    Category.createIndexes(),
    Product.createIndexes(),
    Session.createIndexes(),
    SiteSettings.createIndexes(),
    User.createIndexes(),
  ]))
  .then(() => process.stdout.write('MongoDB indexes verified.\n'))
  .catch((error) => {
    process.stderr.write(`Index creation failed: ${error.message}\n`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
