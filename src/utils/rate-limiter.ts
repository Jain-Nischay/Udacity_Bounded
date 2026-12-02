export interface RateLimiterConfig {
  maxRequestsPerMinute: number;
  maxTokensPerMinute: number;
  maxConcurrent: number;
}

export class RateLimiter {
  private activeRequests = 0;
  private requestHistory: Array<{ timestamp: number; tokens: number }> = [];
  private waitQueue: Array<() => void> = [];

  constructor(
    private config: RateLimiterConfig = {
      maxRequestsPerMinute: 50,
      maxTokensPerMinute: 100000,
      maxConcurrent: 3,
    }
  ) {}

  public pruneOldRecords(): void {
    const cutoff = Date.now() - 60000;
    this.requestHistory = this.requestHistory.filter((r) => r.timestamp > cutoff);
  }

  public canProceed(estimatedTokens = 1000): boolean {
    this.pruneOldRecords();
    const tokens = this.requestHistory.reduce((sum, r) => sum + r.tokens, 0);
    return (
      this.activeRequests < this.config.maxConcurrent &&
      this.requestHistory.length < this.config.maxRequestsPerMinute &&
      tokens + estimatedTokens <= this.config.maxTokensPerMinute
    );
  }

  public waitForSlot(): Promise<void> {
    return new Promise((resolve) => this.waitQueue.push(resolve));
  }

  public async waitForRateLimit(estimatedTokens = 1000): Promise<void> {
    while (!this.canProceed(estimatedTokens)) {
      this.pruneOldRecords();
      const oldest = this.requestHistory[0]?.timestamp ?? Date.now();
      const waitTime = Math.min(Math.max(oldest + 60000 - Date.now() + 100, 100), 5000);
      await new Promise((resolve) => setTimeout(resolve, waitTime));
    }
  }

  public async acquire(estimatedTokens = 1000): Promise<void> {
    while (this.activeRequests >= this.config.maxConcurrent) {
      await this.waitForSlot();
    }
    await this.waitForRateLimit(estimatedTokens);
    this.activeRequests++;
    this.requestHistory.push({ timestamp: Date.now(), tokens: estimatedTokens });
  }

  public release(actualTokens?: number): void {
    this.activeRequests = Math.max(0, this.activeRequests - 1);
    if (actualTokens !== undefined && this.requestHistory.length > 0) {
      const lastRequest = this.requestHistory[this.requestHistory.length - 1];
      if (lastRequest) {
        lastRequest.tokens = actualTokens;
      }
    }
    if (this.waitQueue.length > 0) {
      const next = this.waitQueue.shift();
      if (next) next();
    }
  }

  public getStatus() {
    this.pruneOldRecords();
    const tokensInWindow = this.requestHistory.reduce((sum, r) => sum + r.tokens, 0);
    return {
      activeRequests: this.activeRequests,
      requestsInWindow: this.requestHistory.length,
      tokensInWindow,
      availableCapacity: {
        concurrent: this.config.maxConcurrent - this.activeRequests,
        requests: this.config.maxRequestsPerMinute - this.requestHistory.length,
        tokens: this.config.maxTokensPerMinute - tokensInWindow,
      },
    };
  }
}

export const globalRateLimiter = new RateLimiter();

export async function withRateLimit<T>(
  rateLimiter: RateLimiter,
  fn: () => Promise<T>,
  estimatedTokens = 1000
): Promise<T> {
  await rateLimiter.acquire(estimatedTokens);
  try {
    return await fn();
  } finally {
    rateLimiter.release();
  }
}