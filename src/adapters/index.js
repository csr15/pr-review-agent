import { config } from '../config.js';
import { createClaudeAdapter } from './claude.js';
import { createOpenAIAdapter } from './openai.js';

export function createLLMAdapter(provider = config.llm.provider) {
  if (provider === 'claude') {
    return createClaudeAdapter();
  }

  if (provider === 'openai') {
    return createOpenAIAdapter();
  }

  throw new Error(`Unknown LLM provider: ${provider}`);
}
