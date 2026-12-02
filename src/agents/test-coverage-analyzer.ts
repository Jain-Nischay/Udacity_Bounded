import { AgentDefinition } from '@anthropic-ai/claude-agent-sdk';
import { TEST_COVERAGE_ANALYZER_PROMPT } from '../prompts/index.js';

export const testCoverageAnalyzer: AgentDefinition = {
  description: 'Analyzes test coverage, missing assertions, and test gaps for modified code.',
  model: 'inherit',
  tools: ['Skill','Read','Grep','Glob'],
  prompt: TEST_COVERAGE_ANALYZER_PROMPT,
};