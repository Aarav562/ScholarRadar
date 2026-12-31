/**
 * Limits for the Groq account. Groq's documentation lists these for openai/gpt-oss-120b,
 * but the exact numbers depend on your plan: check https://console.groq.com/settings/limits.
 */
export const LIMITS = {
  requestsPerMinute: 10,
  requestsPerDay: 100,
  tokensPerMinute: 8_000,
  tokensPerDay: 200_000,
};

export const MODEL = 'openai/gpt-oss-120b';

/** Room for the model's reasoning and answer. */
export const MAX_OUTPUT_TOKENS = 3_000;

/** Page text per request. About 3.5 characters make a token, and instructions and schema use about 900 tokens. */
export const MAX_PAGE_CHARS = 12_000;

/** Changed pages sent to the model in one run. */
export const MAX_EXTRACTIONS = 25;

/** Pages are checked again after this many days. */
export const RECHECK_DAYS = 6;
