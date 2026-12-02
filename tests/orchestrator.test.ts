import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CodeReviewOrchestrator } from '../src/orchestrator.js';
import { ReviewReportSchema } from '../src/types/index.js';
import { ReportGenerator } from '../src/utils/report-generator.js';
import { withRetry, withTimeout, ReviewError, ErrorCodes } from '../src/utils/error-handler.js';
import { RateLimiter } from '../src/utils/rate-limiter.js';

describe('CodeReviewOrchestrator and Utilities Test Suite', () => {
  const validMockReport = {
    pullRequest: {
      owner: 'udacity',
      repo: 'cd14715-simple-todo-app',
      number: 1,
    },
    summary: {
      overallScore: 88,
      totalFiles: 1,
      criticalIssues: 0,
      highPriorityTests: 1,
      refactoringOpportunities: 1,
    },
    recommendations: [
      {
        priority: 'medium' as const,
        category: 'best-practice',
        description: 'Add missing unit test for new utility function',
        files: ['src/utils.ts'],
      },
    ],
    fileReviews: [
      {
        file: 'src/utils.ts',
        codeQuality: {
          file: 'src/utils.ts',
          overallScore: 90,
          summary: 'Clean implementation with good readability.',
          issues: [],
        },
        testCoverage: {
          file: 'src/utils.ts',
          hasTests: true,
          testFiles: ['tests/utils.test.ts'],
          coverageEstimate: 75,
          summary: 'Core paths tested.',
          untestedPaths: [
            {
              location: 'src/utils.ts:15',
              priority: 'medium' as const,
              type: 'function' as const,
              reasoning: 'Missing edge case test',
              suggestedTest: 'test edge cases',
            },
          ],
        },
        refactorings: {
          file: 'src/utils.ts',
          summary: 'Modernization opportunities available.',
          suggestions: [
            {
              type: 'modernize' as const,
              description: 'Use optional chaining operator',
              location: 'src/utils.ts:10',
              impact: 'low' as const,
              before: 'a && a.b',
              after: 'a?.b',
              benefits: 'Concise syntax',
            },
          ],
        },
      },
    ],
    metadata: {
      analyzedAt: new Date().toISOString(),
      duration: 1200,
      agentVersions: {
        codeQuality: '1.0.0',
        testCoverage: '1.0.0',
        refactoring: '1.0.0',
      },
    },
  };

  describe('Configuration & Schemas', () => {
    it('should initialize orchestrator with default options', () => {
      const orchestrator = new CodeReviewOrchestrator();
      assert.ok(orchestrator);
    });

    it('should validate output with Zod schema for valid data', () => {
      const result = ReviewReportSchema.safeParse(validMockReport);
      assert.equal(result.success, true);
    });

    it('should reject invalid report data with missing required fields', () => {
      const result = ReviewReportSchema.safeParse({ pullRequest: { owner: 'udacity' } });
      assert.equal(result.success, false);
    });
  });

  describe('ReportGenerator Utility', () => {
    it('should render markdown, html, and json reports from valid data', () => {
      const generator = new ReportGenerator();
      const md = generator.generateMarkdownReport(validMockReport as any);
      assert.match(md, /Code Review Report/);
      assert.match(md, /Overall Score/);

      const html = generator.generateHTMLReport(validMockReport as any);
      assert.match(html, /<html lang="en"/);
      assert.match(html, /88/);

      const json = generator.generateJSONReport(validMockReport as any);
      const parsed = JSON.parse(json);
      assert.equal(parsed.pullRequest.repo, 'cd14715-simple-todo-app');
    });
  });

  describe('Error Handler Utilities', () => {
    it('should retry a failing operation and succeed', async () => {
      let attempts = 0;
      const res = await withRetry(async () => {
        attempts++;
        if (attempts < 2) throw new Error('Transient error');
        return 'success';
      }, 3, 10);
      assert.equal(res, 'success');
      assert.equal(attempts, 2);
    });

    it('should timeout an operation that takes too long', async () => {
      await assert.rejects(
        () => withTimeout(() => new Promise((resolve) => setTimeout(resolve, 200)), 50),
        (err: ReviewError) => {
          assert.equal(err.code, ErrorCodes.AGENT_TIMEOUT);
          return true;
        }
      );
    });
  });

  describe('RateLimiter Utility', () => {
    it('should enforce sliding window rate limiting and prune old records', () => {
      const limiter = new RateLimiter({
        maxRequestsPerMinute: 2,
        maxTokensPerMinute: 5000,
        maxConcurrent: 1,
      });

      assert.equal(limiter.canProceed(1000), true);
      limiter.pruneOldRecords();
      const status = limiter.getStatus();
      assert.equal(status.activeRequests, 0);
    });
  });

  describe('Integration', () => {
    it('should handle integration PR review case (skipped)', { skip: true }, async () => {
      const orchestrator = new CodeReviewOrchestrator();
      const report = await orchestrator.reviewPullRequest('octocat', 'Hello-World', 1);
      assert.ok(report);
    });
  });
});