import type Anthropic from '@anthropic-ai/sdk';
import {
  PRODUCT_AI_LANDING_CONTENT_VERSION,
  PRODUCT_AI_LANDING_ICONS,
  PRODUCT_AI_LANDING_IMAGE_POSITIONS,
  PRODUCT_AI_LANDING_LIMITS as LIMITS,
  PRODUCT_AI_LANDING_MAX_IMAGES,
} from '../../constants/product-ai-landing.constants';
import type { Product } from '../../entities/product.entity';
import type {
  ProductAiLandingContent,
  ProductAiLandingFacts,
  ProductAiLandingIcon,
  ProductAiLandingImagePosition,
  ProductAiLandingSection,
  ProductAiLandingSectionType,
  StorefrontProduct,
} from '../../models/product-ai-landing.models';

type RawObject = Record<string, unknown>;

const isObject = (value: unknown): value is RawObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Trimmed and cut to `max`; empty string when not a string. */
const toText = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

const isIcon = (value: unknown): value is ProductAiLandingIcon =>
  PRODUCT_AI_LANDING_ICONS.includes(value as ProductAiLandingIcon);

const toImagePosition = (value: unknown): ProductAiLandingImagePosition =>
  PRODUCT_AI_LANDING_IMAGE_POSITIONS.includes(
    value as ProductAiLandingImagePosition,
  )
    ? (value as ProductAiLandingImagePosition)
    : PRODUCT_AI_LANDING_IMAGE_POSITIONS[0];

/** A reference to an existing product image, or null. */
const toImageIndex = (value: unknown, imageCount: number): number | null =>
  Number.isInteger(value) &&
  (value as number) >= 0 &&
  (value as number) < imageCount
    ? (value as number)
    : null;

/** Keeps only well-formed items, at most `max`; null when fewer than `min`. */
const toItems = <T>(
  value: unknown,
  map: (item: RawObject) => T | null,
  min: number,
  max: number,
): T[] | null => {
  if (!Array.isArray(value)) {
    return null;
  }

  const items = value
    .filter(isObject)
    .map(map)
    .filter((item): item is T => item !== null)
    .slice(0, max);

  return items.length >= min ? items : null;
};

/** Parses one section; null drops it (unknown type, empty copy, too few items). */
const parseSection = (
  raw: RawObject,
  imageCount: number,
): ProductAiLandingSection | null => {
  const title = toText(raw.title, LIMITS.TITLE);

  if (!title) {
    return null;
  }

  switch (raw.type as ProductAiLandingSectionType) {
    case 'hero':
      return {
        type: 'hero',
        title,
        subtitle: toText(raw.subtitle, LIMITS.SUBTITLE),
        imageIndex: toImageIndex(raw.imageIndex, imageCount),
        ctaLabel: toText(raw.ctaLabel, LIMITS.CTA_LABEL),
      };
    case 'features': {
      const items = toItems(
        raw.items,
        (item) => {
          const itemTitle = toText(item.title, LIMITS.ITEM_TITLE);
          return isIcon(item.icon) && itemTitle
            ? {
                icon: item.icon,
                title: itemTitle,
                text: toText(item.text, LIMITS.ITEM_TEXT),
              }
            : null;
        },
        LIMITS.MIN_FEATURES,
        LIMITS.MAX_FEATURES,
      );
      return items ? { type: 'features', title, items } : null;
    }
    case 'highlight': {
      const text = toText(raw.text, LIMITS.TEXT);
      return text
        ? {
            type: 'highlight',
            title,
            text,
            imageIndex: toImageIndex(raw.imageIndex, imageCount),
            imagePosition: toImagePosition(raw.imagePosition),
          }
        : null;
    }
    case 'specs': {
      const rows = toItems(
        raw.rows,
        (row) => {
          const label = toText(row.label, LIMITS.SPEC_LABEL);
          const value = toText(row.value, LIMITS.SPEC_VALUE);
          return label && value ? { label, value } : null;
        },
        LIMITS.MIN_SPEC_ROWS,
        LIMITS.MAX_SPEC_ROWS,
      );
      return rows ? { type: 'specs', title, rows } : null;
    }
    case 'faq': {
      const items = toItems(
        raw.items,
        (item) => {
          const question = toText(item.question, LIMITS.QUESTION);
          const answer = toText(item.answer, LIMITS.ANSWER);
          return question && answer ? { question, answer } : null;
        },
        LIMITS.MIN_FAQ_ITEMS,
        LIMITS.MAX_FAQ_ITEMS,
      );
      return items ? { type: 'faq', title, items } : null;
    }
    default:
      return null;
  }
};

/**
 * Narrows the model's JSON to landing content. Structured outputs enforce the
 * shape; this applies the limits the schema can't express: text lengths, item
 * counts, image indexes that exist, one section per type, 2-3 sections.
 */
export const parseAiLandingContent = (
  value: unknown,
  imageCount: number,
): ProductAiLandingContent => {
  if (!isObject(value) || !Array.isArray(value.sections)) {
    throw new Error('Landing result has no sections');
  }

  const seenTypes = new Set<ProductAiLandingSectionType>();
  const sections = value.sections
    .filter(isObject)
    .map((raw) => parseSection(raw, imageCount))
    .filter((section): section is ProductAiLandingSection => {
      if (!section || seenTypes.has(section.type)) {
        return false;
      }
      seenTypes.add(section.type);
      return true;
    })
    .slice(0, LIMITS.MAX_SECTIONS);

  if (sections.length < LIMITS.MIN_SECTIONS) {
    throw new Error('Landing result has too few valid sections');
  }

  return { version: PRODUCT_AI_LANDING_CONTENT_VERSION, sections };
};

/** Product facts the copy may rely on (no ids, SEO fields or internal flags). */
export const buildAiLandingFacts = (
  product: Product,
): ProductAiLandingFacts => ({
  name: product.name,
  description: product.description,
  price: product.price,
  oldPrice: product.oldPrice,
  available: product.available,
  categories: (product.categories ?? []).map((category) => category.name),
  tags: (product.tags ?? []).map((tag) => tag.name),
  attributes: (product.attributes ?? []).map(({ name, value }) => ({
    name,
    value,
  })),
  variations: (product.variations ?? []).map((variation) => ({
    name: variation.name,
    price: variation.price,
    oldPrice: variation.oldPrice,
    available: variation.available,
    attributes: (variation.attributes ?? [])
      .filter((attribute) => attribute.attributeType)
      .map(({ attributeType: { name, value } }) => ({ name, value })),
  })),
  imageCount: Math.min(
    product.images?.length ?? 0,
    PRODUCT_AI_LANDING_MAX_IMAGES,
  ),
});

/** Images in storefront order, capped at what the model sees. */
export const getAiLandingImageUrls = (product: Product): string[] =>
  [...(product.images ?? [])]
    .sort((a, b) => a.sort - b.sort)
    .slice(0, PRODUCT_AI_LANDING_MAX_IMAGES)
    .map((image) => image.url);

/**
 * User message: the facts as JSON data (so shop text can't pose as
 * instructions), then the photos in index order.
 */
export const buildAiLandingInput = (
  product: Product,
): Anthropic.Beta.BetaMessageParam[] => [
  {
    role: 'user',
    content: [
      {
        type: 'text',
        text: `Design the landing for this product:\n${JSON.stringify(
          buildAiLandingFacts(product),
        )}`,
      },
      ...getAiLandingImageUrls(product).map(
        (url): Anthropic.Beta.BetaImageBlockParam => ({
          type: 'image',
          source: { type: 'url', url },
        }),
      ),
    ],
  },
];

/**
 * The storefront sees the last successfully generated landing of a product
 * that has it switched on (also while a regeneration is pending or after it
 * failed), and never the internal fields (status, model, error code).
 */
export const toStorefrontAiLanding = (product: Product): StorefrontProduct => {
  const { aiLanding, ...rest } = product;

  return {
    ...rest,
    aiLanding:
      product.useAiLanding && aiLanding?.content
        ? { content: aiLanding.content, generatedAt: aiLanding.generatedAt }
        : null,
  };
};
