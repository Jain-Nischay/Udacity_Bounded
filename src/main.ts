import * as dotenv from 'dotenv';
import process from 'node:process';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { CodeReviewOrchestrator } from './orchestrator.js';
import { ReportGenerator } from './utils/report-generator.js';
import { logger } from './utils/logger.js';

// Load environment variables
dotenv.config();

/**
 * Main entry point for the Claude Multi-Agent Code Review System
 * Usage: npm run dev <owner> <repo> <pr-number>
 */
async function main() {
  const [owner, repo, prStr] = process.argv.slice(2);

  // 1. Validate command line arguments
  if (!owner || !repo || !prStr) {
    console.error('❌ Error: Missing required arguments.');
    console.error('Usage: npm run dev -- <owner> <repo> <pr-number>');
    console.error('Example: npm run dev -- udacity cd14715-simple-todo-app 1');
    process.exit(1);
  }

  const prNumber = parseInt(prStr, 10);
  if (isNaN(prNumber) || prNumber <= 0 || !Number.isInteger(Number(prStr))) {
    console.error(`❌ Error: PR number must be a positive integer. Received: "${prStr}"`);
    process.exit(1);
  }

  // 2. Validate authentication (Anthropic API or AWS Bedrock)
  const hasAnthropic = !!process.env.ANTHROPIC_API_KEY;
  const hasAws = !!process.env.AWS_ACCESS_KEY_ID && !!process.env.AWS_SECRET_ACCESS_KEY;

  if (hasAws) {
    if (!process.env.AWS_REGION) {
      console.error('❌ Error: AWS Bedrock authentication detected, but AWS_REGION is missing.');
      process.exit(1);
    }
    console.log('🔐 Using AWS Bedrock authentication');
  } else if (hasAnthropic) {
    console.log('🔐 Using Anthropic API authentication');
  } else {
    console.error('❌ Error: No valid authentication credentials found.');
    console.error('Please configure ONE of the following in your .env file:');
    console.error('  1. ANTHROPIC_API_KEY (for direct Anthropic API)');
    console.error('  2. AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and AWS_REGION (for AWS Bedrock)');
    process.exit(1);
  }

  // 3. Validate ANTHROPIC_MODEL environment variable
  if (!process.env.ANTHROPIC_MODEL) {
    console.error('❌ Error: ANTHROPIC_MODEL environment variable is required.');
    console.error('Example models:');
    console.error('  - Anthropic API: claude-sonnet-4-5-20250929');
    console.error('  - AWS Bedrock: us.anthropic.claude-sonnet-4-5-20250929-v1:0');
    process.exit(1);
  }

  console.log(`🚀 Starting Multi-Agent Code Review for ${owner}/${repo} PR #${prNumber}...`);

  try {
    // 4. Run orchestrator
    const orchestrator = new CodeReviewOrchestrator();
    const report = await orchestrator.reviewPullRequest(owner, repo, prNumber);

    // 5. Generate formatted reports using ReportGenerator
    const generator = new ReportGenerator();
    const mdContent = generator.generateMarkdownReport(report);
    const htmlContent = generator.generateHTMLReport(report);
    const jsonContent = generator.generateJSONReport(report);

    // 6. Save reports to reports/ directory
    const reportsDir = path.resolve(process.cwd(), 'reports');
    await fs.mkdir(reportsDir, { recursive: true });

    const baseFileName = `${owner}_${repo}_${prNumber}`;
    const mdPath = path.join(reportsDir, `${baseFileName}.md`);
    const htmlPath = path.join(reportsDir, `${baseFileName}.html`);
    const jsonPath = path.join(reportsDir, `${baseFileName}.json`);

    await fs.writeFile(mdPath, mdContent, 'utf-8');
    await fs.writeFile(htmlPath, htmlContent, 'utf-8');
    await fs.writeFile(jsonPath, jsonContent, 'utf-8');

    console.log(`\n✅ Review successfully completed for ${owner}/${repo} PR #${prNumber}!`);
    console.log(`📊 Overall Score: ${report.summary.overallScore}/100`);
    console.log('📁 Generated Reports:');
    console.log(`   - ${mdPath}`);
    console.log(`   - ${htmlPath}`);
    console.log(`   - ${jsonPath}`);
  } catch (error: any) {
    logger.error('Execution failure:', error);
    console.error(`\n❌ Review failed: ${error.message || error}`);
    process.exit(1);
  }
}

main();