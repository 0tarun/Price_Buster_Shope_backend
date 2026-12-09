const assert = require('node:assert/strict');
const test = require('node:test');
const { parseListingParams, sortForListing } = require('../lib/catalogQuery');

test('accepts only supported category, filter, sort, and pagination parameters', () => {
  const parsed = parseListingParams({
    category: 'beauty/haircare/shampoo',
    brand: 'botanic,pure,bad--slug,botanic',
    minPrice: '500',
    maxPrice: '1500',
    rating: '4',
    offers: 'discount,in-stock,unknown,discount',
    sort: 'price-asc',
    page: '2',
    q: ' shampoo ',
  });

  assert.deepEqual(parsed, {
    categoryPath: 'beauty/haircare/shampoo',
    brands: ['botanic', 'pure'],
    minPrice: 500,
    maxPrice: 1500,
    rating: 4,
    offers: ['discount', 'in-stock'],
    sort: 'price-asc',
    page: 2,
    query: 'shampoo',
  });
});

test('ignores malformed and reversed query parameters without widening numeric bounds', () => {
  const parsed = parseListingParams({
    category: '../beauty',
    brand: 'botanic,all,not valid',
    minPrice: '2000',
    maxPrice: '500',
    rating: '4.5',
    offers: 'discount;in-stock',
    sort: 'untrusted',
    page: '-2',
  });

  assert.equal(parsed.categoryPath, null);
  assert.deepEqual(parsed.brands, ['botanic', 'all']);
  assert.equal(parsed.minPrice, null);
  assert.equal(parsed.maxPrice, null);
  assert.equal(parsed.rating, null);
  assert.deepEqual(parsed.offers, []);
  assert.equal(parsed.sort, 'recommended');
  assert.equal(parsed.page, 1);
});

test('maps public sort options to stable Mongo ordering', () => {
  assert.deepEqual(sortForListing('price-asc'), { price: 1, _id: 1 });
  assert.deepEqual(sortForListing('rating'), { rating: -1, reviewCount: -1, _id: 1 });
  assert.deepEqual(sortForListing('recommended'), { createdAt: -1, _id: 1 });
});
