import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config.js';
import { buildPrompt } from '../review/prompt.js';
import { parseReviewResponse } from '../review/parser.js';

export function createClaudeAdapter() {
  const client = new Anthropic({
    apiKey: config.llm.anthropicKey
  });

  return {
    review: async ({ filename, patch, context }) => {
      const response = await client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: buildPrompt({ filename, patch, context })
          }
        ]
      });

      const text = response.content
        .filter((item) => item.type === 'text')
        .map((item) => item.text)
        .join('\n');

      return parseReviewResponse(text);
    }
  };
}
