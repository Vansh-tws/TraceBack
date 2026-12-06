/**
 * Serializes a LostItem or FoundItem record, exposing only safe image access endpoints
 * and never leaking underlying Cloudinary public_ids or local storage paths.
 */
export function serializeItem(item) {
  return {
    ...item,
    images: (item.images || []).map((img) => ({
      id: img.id,
      mimeType: img.mimeType,
      byteSize: img.byteSize,
      exifStripped: img.exifStripped,
      isRestricted: img.isRestricted,
      createdAt: img.createdAt,
      accessEndpoint: `/api/v1/images/${img.id}/access`,
    })),
  };
}
