import dotenv from 'dotenv';

dotenv.config();

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const provider = required('LLM_PROVIDER');

if (!['claude', 'openai'].includes(provider)) {
  throw new Error(`Unsupported LLM_PROVIDER: ${provider}. Expected "claude" or "openai".`);
}

const github = Object.freeze({
  token: required('GITHUB_TOKEN'),
  webhookSecret: required('GITHUB_WEBHOOK_SECRET')
});

const llm = Object.freeze({
  provider,
  anthropicKey: provider === 'claude' ? required('ANTHROPIC_API_KEY') : process.env.ANTHROPIC_API_KEY,
  openaiKey: provider === 'openai' ? required('OPENAI_API_KEY') : process.env.OPENAI_API_KEY
});

const port = Number.parseInt(process.env.PORT || '3000', 10);

if (!Number.isInteger(port) || port <= 0) {
  throw new Error('PORT must be a positive integer.');
}

export const config = Object.freeze({
  github,
  llm,
  port
});
