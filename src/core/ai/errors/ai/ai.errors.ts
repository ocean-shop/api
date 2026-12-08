import { AI_ERROR_MESSAGES } from '../../constants/ai.constants';

/**
 * AI errors are plain Errors, not HTTP exceptions: each feature decides how to
 * degrade (e.g. a review stays pending, search falls back to keywords).
 */
export class AiUnavailableError extends Error {
  constructor(message: string = AI_ERROR_MESSAGES.ANTHROPIC_UNAVAILABLE) {
    super(message);
    this.name = AiUnavailableError.name;
  }
}

/** The model (and its fallback, if any) declined the request. */
export class AiRefusalError extends Error {
  constructor(readonly category: string | null) {
    super(AI_ERROR_MESSAGES.REFUSED);
    this.name = AiRefusalError.name;
  }
}

/** The answer was cut off (max_tokens, context window) or otherwise unfinished. */
export class AiIncompleteResponseError extends Error {
  constructor(readonly stopReason: string | null) {
    super(AI_ERROR_MESSAGES.INCOMPLETE);
    this.name = AiIncompleteResponseError.name;
  }
}

/** The answer is not valid JSON or does not pass the caller's parser. */
export class AiInvalidOutputError extends Error {
  constructor(message: string = AI_ERROR_MESSAGES.INVALID_OUTPUT) {
    super(message);
    this.name = AiInvalidOutputError.name;
  }
}
