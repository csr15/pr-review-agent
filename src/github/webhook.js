import crypto from 'node:crypto';
import { config } from '../config.js';

function timingSafeEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export function verifyWebhook(req) {
  const signature = req.get('X-Hub-Signature-256');

  if (!signature) {
    return false;
  }

  const body = Buffer.isBuffer(req.rawBody) ? req.rawBody : Buffer.from(JSON.stringify(req.body || {}));
  const expected = `sha256=${crypto
    .createHmac('sha256', config.github.webhookSecret)
    .update(body)
    .digest('hex')}`;

  return timingSafeEqual(signature, expected);
}

export function parseWebhook(req) {
  const event = req.get('X-GitHub-Event');
  const payload = req.body;

  if (event !== 'pull_request' || !['opened', 'synchronize'].includes(payload?.action)) {
    return null;
  }

  return {
    owner: payload.repository.owner.login,
    repo: payload.repository.name,
    prNumber: payload.pull_request.number
  };
}
