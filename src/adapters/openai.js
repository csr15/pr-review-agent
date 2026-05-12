import OpenAI from 'openai';
import { config } from '../config.js';
import { buildPrompt } from '../review/prompt.js';
import { parseReviewResponse } from '../review/parser.js';

export function createOpenAIAdapter() {
  const client = new OpenAI({
    apiKey: config.llm.openaiKey
  });

  return {
    review: async ({ filename, patch, context }) => {
      const response = await client.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: buildPrompt({ filename, patch, context })
          }
        ]
      });

      return parseReviewResponse(response.choices?.[0]?.message?.content || '');
    }
  };
}
