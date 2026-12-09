function serializeProduct(product) {
  const id = product.slug || String(product._id);
  return {
    ...product,
    mongoId: String(product._id),
    id,
    current: product.price,
    old: product.oldPrice,
    badge: product.discountPercent,
    categoryId: product.categoryId ? String(product.categoryId) : null,
    brandId: product.brandId ? String(product.brandId) : null,
    imagePublicIds: product.imagePublicIds || [],
    imageAsset: {
      publicId: product.imagePublicId || product.imagePublicIds?.[0] || '',
      alt: product.thumbnailAlt || product.name,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    },
  };
}

module.exports = { serializeProduct };
