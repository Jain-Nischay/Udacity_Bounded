export enum ErrorCodes {
  RETRY_EXHAUSTED = 'RETRY_EXHAUSTED',
  AGENT_TIMEOUT = 'AGENT_TIMEOUT',
  TIMEOUT = 'TIMEOUT',
  RATE_LIMITED = 'RATE_LIMITED',
  STRUCTURED_OUTPUT_FAILED = 'STRUCTURED_OUTPUT_FAILED',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  AGENT_ERROR = 'AGENT_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

export class ReviewError extends Error {
  constructor(
    message: string,
    public code: string = ErrorCodes.UNKNOWN_ERROR,
    public metadata?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ReviewError';
  }
}

export function isReviewError(error: unknown): error is ReviewError {
  return error instanceof ReviewError;
}

export function formatError(error: unknown): string {
  if (isReviewError(error)) {
    return `[${error.code}] ${error.message}`;
  }
  return error instanceof Error ? error.message : String(error);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  delayMs = 1000
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries) break;
      const backoff = delayMs * Math.pow(2, attempt) + Math.random() * 100;
      await sleep(backoff);
    }
  }
  throw new ReviewError(
    'Retry attempts exhausted',
    ErrorCodes.RETRY_EXHAUSTED,
    { cause: String(lastError) }
  );
}

export async function withTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  errorMessage = 'Operation timed out'
): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new ReviewError(errorMessage, ErrorCodes.AGENT_TIMEOUT, { timeoutMs }));
    }, timeoutMs);
  });
  return Promise.race([fn(), timeout]).finally(() => clearTimeout(timer));
}