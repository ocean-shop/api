import type {
  PRODUCT_AI_LANDING_ERROR_CODES,
  PRODUCT_AI_LANDING_ICONS,
  PRODUCT_AI_LANDING_IMAGE_POSITIONS,
} from '../constants/product-ai-landing.constants';
import type { ProductAiLanding } from '../entities/product-ai-landing.entity';
import type { Product } from '../entities/product.entity';

export type ProductAiLandingIcon = (typeof PRODUCT_AI_LANDING_ICONS)[number];

export type ProductAiLandingImagePosition =
  (typeof PRODUCT_AI_LANDING_IMAGE_POSITIONS)[number];

/**
 * Images are referenced by index into `product.images` (sorted), never by
 * URL: the storefront maps the index to the product's own image.
 */
export type ProductAiLandingHeroSection = {
  type: 'hero';
  title: string;
  subtitle: string;
  imageIndex: number | null;
  ctaLabel: string;
};

export type ProductAiLandingFeaturesSection = {
  type: 'features';
  title: string;
  items: { icon: ProductAiLandingIcon; title: string; text: string }[];
};

export type ProductAiLandingHighlightSection = {
  type: 'highlight';
  title: string;
  text: string;
  imageIndex: number | null;
  imagePosition: ProductAiLandingImagePosition;
};

export type ProductAiLandingSpecsSection = {
  type: 'specs';
  title: string;
  rows: { label: string; value: string }[];
};

export type ProductAiLandingFaqSection = {
  type: 'faq';
  title: string;
  items: { question: string; answer: string }[];
};

export type ProductAiLandingSection =
  | ProductAiLandingHeroSection
  | ProductAiLandingFeaturesSection
  | ProductAiLandingHighlightSection
  | ProductAiLandingSpecsSection
  | ProductAiLandingFaqSection;

export type ProductAiLandingSectionType = ProductAiLandingSection['type'];

/** Stored in product_ai_landings.content; `version` lets the format evolve. */
export type ProductAiLandingContent = {
  version: number;
  sections: ProductAiLandingSection[];
};

export type ProductAiLandingErrorCode =
  (typeof PRODUCT_AI_LANDING_ERROR_CODES)[keyof typeof PRODUCT_AI_LANDING_ERROR_CODES];

/** What a finished generation writes to the landing row. */
export type ProductAiLandingResultUpdate = Pick<ProductAiLanding, 'status'> & {
  errorCode: ProductAiLandingErrorCode | null;
} & Partial<Pick<ProductAiLanding, 'content' | 'model' | 'generatedAt'>>;

export type ProductAiLandingJobData = {
  productId: string;
  /** ISO string: job data is serialized to JSON in Redis. */
  requestedAt: string;
};

/** Product facts shown to the model. */
export type ProductAiLandingFacts = {
  name: string;
  description: string | null;
  price: string;
  oldPrice: string | null;
  available: boolean;
  categories: string[];
  tags: string[];
  attributes: { name: string; value: string }[];
  variations: {
    name: string | null;
    price: string;
    oldPrice: string | null;
    available: boolean;
    attributes: { name: string; value: string }[];
  }[];
  imageCount: number;
};

/** The public part of a landing, as the storefront receives it. */
export type StorefrontAiLanding = Pick<
  ProductAiLanding,
  'content' | 'generatedAt'
>;

export type StorefrontProduct = Omit<Product, 'aiLanding'> & {
  aiLanding: StorefrontAiLanding | null;
};
