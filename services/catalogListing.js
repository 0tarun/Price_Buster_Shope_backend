const Brand = require('../models/Brand');
const Category = require('../models/Category');
const Product = require('../models/Product');
const { parseListingParams, sortForListing } = require('../lib/catalogQuery');
const { serializeProduct } = require('../routes/v1/serialize');

function conjunction(...clauses) {
  const valid = clauses.filter((clause) => clause && Object.keys(clause).length);
  return valid.length > 1 ? { $and: valid } : valid[0] || {};
}

function escapedRegex(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

async function categoryScope(path) {
  if (!path) return { category: null, documents: [], filter: {} };
  const category = await Category.findOne({ path, isActive: true }).lean();
  if (!category) return { category: null, documents: [], filter: { _id: null } };
  const documents = await Category.find({
    isActive: true,
    path: { $regex: `^${category.path}(?:/|$)` },
  }).select('_id slug legacySlugs name path parentId level').lean();
  const ids = documents.map((item) => item._id);
  const slugs = documents.flatMap((item) => [item.slug, ...(item.legacySlugs || [])]);
  return {
    category,
    documents,
    filter: { $or: [{ categoryId: { $in: ids } }, { category: { $in: slugs } }] },
  };
}

function productFilters(params, brands) {
  const clauses = [];
  if (params.brands.length) {
    const selected = brands.filter((brand) => params.brands.includes(brand.slug));
    const values = selected.map((brand) => brand.name);
    clauses.push(selected.length
      ? { $or: [{ brandId: { $in: selected.map((brand) => brand._id) } }, { brand: { $in: values } }] }
      : { _id: null });
  }
  if (params.minPrice !== null || params.maxPrice !== null) {
    const price = {};
    if (params.minPrice !== null) price.$gte = params.minPrice;
    if (params.maxPrice !== null) price.$lte = params.maxPrice;
    clauses.push({ price });
  }
  if (params.rating) clauses.push({ rating: { $gte: params.rating } });
  for (const offer of params.offers) {
    if (offer === 'discount') clauses.push({ $or: [{ discountPercent: { $gt: 0 } }, { $expr: { $gt: ['$oldPrice', '$price'] } }] });
    if (offer === 'free-delivery') clauses.push({ 'delivery.freeDelivery': true });
    if (offer === 'in-stock') clauses.push({ inStock: true });
  }
  return clauses;
}

async function categoryFacets(category, baseFilter, searchFilter) {
  let candidates;
  let candidatesFilter = baseFilter;
  if (!category) {
    candidates = await Category.find({ parentId: null, isActive: true }).sort({ sortOrder: 1 }).lean();
  } else if (category.level === 3) {
    candidates = await Category.find({ parentId: category.parentId, isActive: true }).sort({ sortOrder: 1 }).lean();
    const parent = await Category.findById(category.parentId).lean();
    const parentScope = parent ? await categoryScope(parent.path) : null;
    candidatesFilter = conjunction(parentScope?.filter, searchFilter);
  } else {
    candidates = await Category.find({ parentId: category._id, isActive: true }).sort({ sortOrder: 1 }).lean();
  }
  const rows = await Promise.all(candidates.map(async (candidate) => {
    const subcategories = await Category.find({
      isActive: true,
      path: { $regex: `^${candidate.path}(?:/|$)` },
    }).select('_id slug legacySlugs').lean();
    const ids = subcategories.map((item) => item._id);
    const slugs = subcategories.flatMap((item) => [item.slug, ...(item.legacySlugs || [])]);
    const filter = conjunction(candidatesFilter, {
      $or: [{ categoryId: { $in: ids } }, { category: { $in: slugs } }],
    });
    const count = await Product.countDocuments(filter);
    return { id: String(candidate._id), name: candidate.name, path: candidate.path, count };
  }));
  return rows;
}

async function listProducts(query) {
  const params = parseListingParams(query);
  const scope = await categoryScope(params.categoryPath);
  const search = params.query
    ? { $or: [{ name: escapedRegex(params.query) }, { brand: escapedRegex(params.query) }] }
    : {};
  const baseFilter = conjunction(scope.filter, search);
  const brands = await Brand.find({ isActive: true }).select('_id name slug sortOrder').sort({ sortOrder: 1, name: 1 }).lean();
  const filter = conjunction(baseFilter, ...productFilters(params, brands));
  const pageSize = 12;

  const [products, total, categories, priceRows, brandRows, offers, ratingCounts] = await Promise.all([
    Product.find(filter).sort(sortForListing(params.sort)).skip((params.page - 1) * pageSize).limit(pageSize).lean(),
    Product.countDocuments(filter),
    categoryFacets(scope.category, baseFilter, search),
    Product.aggregate([{ $match: baseFilter }, { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } }]),
    Product.aggregate([
      { $match: baseFilter },
      { $group: { _id: '$brandId', name: { $first: '$brand' }, count: { $sum: 1 } } },
    ]),
    Promise.all([
      Product.countDocuments(conjunction(baseFilter, {
        $or: [{ discountPercent: { $gt: 0 } }, { $expr: { $gt: ['$oldPrice', '$price'] } }],
      })),
      Product.countDocuments(conjunction(baseFilter, { 'delivery.freeDelivery': true })),
      Product.countDocuments(conjunction(baseFilter, { inStock: true })),
    ]),
    Promise.all([
      Product.countDocuments(conjunction(baseFilter, { rating: { $gte: 4 } })),
      Product.countDocuments(conjunction(baseFilter, { rating: { $gte: 3 } })),
    ]),
  ]);
  const countsByBrand = new Map(brandRows.map((row) => [String(row._id), row.count]));
  const brandFacets = brands.map((brand) => ({
    id: String(brand._id),
    slug: brand.slug,
    name: brand.name,
    count: countsByBrand.get(String(brand._id)) || 0,
  }));

  return {
    products: products.map(serializeProduct),
    total,
    page: params.page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
    facets: {
      categories,
      brands: brandFacets,
      price: { min: priceRows[0]?.min ?? 0, max: priceRows[0]?.max ?? 0 },
      ratings: [4, 3].map((rating, index) => ({ rating, count: ratingCounts[index] })),
      offers: [
        { value: 'discount', count: offers[0] },
        { value: 'free-delivery', count: offers[1] },
        { value: 'in-stock', count: offers[2] },
      ],
    },
    filters: params,
  };
}

module.exports = { listProducts, categoryScope };
