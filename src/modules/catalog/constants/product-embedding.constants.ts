import { AI_EMBEDDING_DIMENSIONS } from '../../../core/ai/constants/ai.constants';

/** Matches product_embeddings.embedding HALFVEC(1024), the size requested from Voyage. */
export const PRODUCT_EMBEDDING_DIMENSIONS = AI_EMBEDDING_DIMENSIONS;

/** Matches product_embeddings.model VARCHAR(100). */
export const PRODUCT_EMBEDDING_MODEL_MAX_LENGTH = 100;

/** Matches product_embeddings.content_hash CHAR(64): a sha256 hex digest. */
export const PRODUCT_EMBEDDING_CONTENT_HASH_LENGTH = 64;
