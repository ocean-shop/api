export const CLOUDINARY_CONFIG_KEYS = {
  CLOUD_NAME: 'CLOUDINARY_CLOUD_NAME',
  API_KEY: 'CLOUDINARY_API_KEY',
  API_SECRET: 'CLOUDINARY_API_SECRET',
  PRODUCTS_FOLDER: 'CLOUDINARY_PRODUCTS_FOLDER',
} as const;

export const CLOUDINARY_DEFAULT_PRODUCTS_FOLDER = 'shop';
/** Shop logos get their own folder so they stay apart from product images; no new env var. */
export const CLOUDINARY_SHOP_LOGOS_FOLDER = 'shop-logos';
export const CLOUDINARY_RESOURCE_TYPE = 'auto';
