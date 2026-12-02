import { AgentDefinition } from '@anthropic-ai/claude-agent-sdk';
import { REFACTORING_SUGGESTER_PROMPT } from '../prompts/index.js';

export const refactoringSuggester: AgentDefinition = {
  description: 'Suggests clean code refactoring, modernization, and design pattern improvements.',
  model: 'inherit',
  tools: ['Skill','Read','Grep','Glob'],
  prompt: REFACTORING_SUGGESTER_PROMPT,
};