import { PRODUCT_REVIEW_AI_REASON_MAX_LENGTH } from '../../constants/product-review.constants';
import {
  REVIEW_MODERATION_AUTO_APPROVE_CONFIDENCE,
  REVIEW_MODERATION_CATEGORIES,
  REVIEW_MODERATION_CONFIDENCES,
} from '../../constants/review-moderation.constants';
import {
  ProductReviewAiVerdict,
  ProductReviewStatus,
} from '../../entities/enums/product-review.enum';
import type {
  ReviewModerationCategory,
  ReviewModerationConfidence,
  ReviewModerationInput,
  ReviewModerationResult,
} from '../../models/review-moderation.models';

const isVerdict = (value: unknown): value is ProductReviewAiVerdict =>
  Object.values(ProductReviewAiVerdict).includes(
    value as ProductReviewAiVerdict,
  );

const isConfidence = (value: unknown): value is ReviewModerationConfidence =>
  REVIEW_MODERATION_CONFIDENCES.includes(value as ReviewModerationConfidence);

const isCategory = (value: unknown): value is ReviewModerationCategory =>
  REVIEW_MODERATION_CATEGORIES.includes(value as ReviewModerationCategory);

/**
 * Narrows the model's JSON to a ReviewModerationResult. Structured outputs
 * already enforce the schema; this guards against drift and trims the reason
 * to the column size. Duplicate categories are dropped.
 */
export const parseReviewModerationResult = (
  value: unknown,
): ReviewModerationResult => {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Moderation result is not an object');
  }

  const { verdict, confidence, categories, reason } = value as Record<
    string,
    unknown
  >;

  if (!isVerdict(verdict)) {
    throw new Error('Moderation result has an invalid verdict');
  }

  if (!isConfidence(confidence)) {
    throw new Error('Moderation result has an invalid confidence');
  }

  if (!Array.isArray(categories) || !categories.every(isCategory)) {
    throw new Error('Moderation result has invalid categories');
  }

  if (typeof reason !== 'string') {
    throw new Error('Moderation result has no reason');
  }

  return {
    verdict,
    confidence,
    categories: [...new Set(categories)],
    reason: reason.trim().slice(0, PRODUCT_REVIEW_AI_REASON_MAX_LENGTH),
  };
};

/** The review as JSON data, so its text can't pose as instructions. */
export const buildReviewModerationInput = (
  review: ReviewModerationInput,
): string =>
  `Moderate this review:\n${JSON.stringify({
    authorName: review.name,
    rating: review.rating,
    advantages: review.advantages,
    drawbacks: review.drawbacks,
    comment: review.comment,
  })}`;

/**
 * Status to set after moderation: APPROVED only for a confident "approve",
 * otherwise null (the review stays pending for an admin).
 */
export const resolveModeratedStatus = (
  result: ReviewModerationResult,
): ProductReviewStatus.APPROVED | null =>
  result.verdict === ProductReviewAiVerdict.APPROVE &&
  result.confidence === REVIEW_MODERATION_AUTO_APPROVE_CONFIDENCE &&
  result.categories.length === 0
    ? ProductReviewStatus.APPROVED
    : null;
