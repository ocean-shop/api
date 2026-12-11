export const PAGE_CONTENT_CONSTRAINTS = {
  /** Violated when content is saved for a shop that does not exist. */
  SHOP_FK: 'fk_page_contents_shop',
  /** One row per shop and page; the draft save upserts on it. */
  SHOP_PAGE_UNIQUE: 'uq_page_contents_shop_page_key',
} as const;
