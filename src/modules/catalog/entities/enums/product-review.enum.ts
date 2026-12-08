export enum ProductReviewStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

/** Suggestion of the AI moderator; the final decision stays in `status`. */
export enum ProductReviewAiVerdict {
  APPROVE = 'approve',
  REJECT = 'reject',
  NEEDS_REVIEW = 'needs_review',
}
