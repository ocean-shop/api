import type {
  REVIEW_MODERATION_CATEGORIES,
  REVIEW_MODERATION_CONFIDENCES,
} from '../constants/review-moderation.constants';
import type { ProductReviewAiVerdict } from '../entities/enums/product-review.enum';
import type { ProductReview } from '../entities/product-review.entity';

export type ReviewModerationCategory =
  (typeof REVIEW_MODERATION_CATEGORIES)[number];

export type ReviewModerationConfidence =
  (typeof REVIEW_MODERATION_CONFIDENCES)[number];

/** The model's answer, validated. */
export type ReviewModerationResult = {
  verdict: ProductReviewAiVerdict;
  confidence: ReviewModerationConfidence;
  categories: ReviewModerationCategory[];
  reason: string;
};

/** Review fields shown to the model. */
export type ReviewModerationInput = Pick<
  ProductReview,
  'name' | 'rating' | 'advantages' | 'drawbacks' | 'comment'
>;

/** What gets written to the review after moderation. */
export type ReviewModerationUpdate = Pick<
  ProductReview,
  'aiVerdict' | 'aiReason' | 'aiCategories' | 'aiModeratedAt'
> &
  Partial<Pick<ProductReview, 'status'>>;

export type ReviewModerationJobData = {
  reviewId: string;
};
