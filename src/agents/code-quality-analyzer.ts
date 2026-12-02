import { AgentDefinition } from '@anthropic-ai/claude-agent-sdk';
import { CODE_QUALITY_ANALYZER_PROMPT } from '../prompts/index.js';

export const codeQualityAnalyzer: AgentDefinition = {
  description: 'Analyzes pull request code for security issues, performance bottlenecks, and best practices. Leverages Claude Skills.',
  model: 'inherit',
  tools: ['Skill','Read','Grep','Glob'],
  prompt: CODE_QUALITY_ANALYZER_PROMPT,
};