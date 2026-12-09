const SLUG_PATH = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SORTS = new Set(['recommended', 'price-asc', 'price-desc', 'newest', 'rating']);
const OFFERS = new Set(['discount', 'free-delivery', 'in-stock']);

function parseBound(value) {
  if (typeof value !== 'string' || value.length > 12) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function parseListingParams(query) {
  const minPrice = parseBound(query.minPrice);
  const maxPrice = parseBound(query.maxPrice);
  const pageValue = Number(query.page);
  const ratingValue = Number(query.rating);
  const sort = typeof query.sort === 'string' && SORTS.has(query.sort) ? query.sort : 'recommended';
  const brands = typeof query.brand === 'string'
    ? [...new Set(query.brand.split(',').filter((brand) => SLUG.test(brand)))].slice(0, 20)
    : [];
  const offers = typeof query.offers === 'string'
    ? [...new Set(query.offers.split(',').filter((offer) => OFFERS.has(offer)))].slice(0, 3)
    : [];

  return {
    categoryPath: typeof query.category === 'string' && SLUG_PATH.test(query.category)
      ? query.category
      : null,
    brands,
    minPrice: minPrice !== null && maxPrice !== null && minPrice > maxPrice ? null : minPrice,
    maxPrice: minPrice !== null && maxPrice !== null && minPrice > maxPrice ? null : maxPrice,
    rating: [3, 4].includes(ratingValue) ? ratingValue : null,
    offers,
    sort,
    page: Number.isInteger(pageValue) && pageValue > 0 ? Math.min(pageValue, 100000) : 1,
    query: typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '',
  };
}

function sortForListing(sort) {
  switch (sort) {
    case 'price-asc':
      return { price: 1, _id: 1 };
    case 'price-desc':
      return { price: -1, _id: 1 };
    case 'rating':
      return { rating: -1, reviewCount: -1, _id: 1 };
    case 'newest':
    case 'recommended':
    default:
      return { createdAt: -1, _id: 1 };
  }
}

module.exports = { parseListingParams, sortForListing };
