/** Shared by the uploader (browser) and the media service (server). */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_BYTES = 20 * 1024 * 1024;

/** Crop aspect (width / height; null = keep the photo's own shape) per image kind (FR-APP-009). */
export const KIND_ASPECT = {
  avatar: 1,
  logo: 1,
  cover: 3,
  service: 4 / 3,
  gallery: null,
  certificate: null,
} as const satisfies Record<string, number | null>;
