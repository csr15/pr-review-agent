import express from 'express';
import { config } from './config.js';
import { parseWebhook, verifyWebhook } from './github/webhook.js';
import { runReview } from './review/runner.js';

const app = express();

app.use(
  express.json({
    verify: (req, _res, buffer) => {
      req.rawBody = buffer;
    }
  })
);

app.post('/webhook', (req, res) => {
  if (!verifyWebhook(req)) {
    res.status(401).send('Invalid signature');
    return;
  }

  const parsed = parseWebhook(req);
  res.status(200).send('OK');

  if (!parsed) {
    return;
  }

  runReview(parsed.owner, parsed.repo, parsed.prNumber).catch((error) => {
    console.log(
      `[${new Date().toISOString()}] ${parsed.owner}/${parsed.repo}#${parsed.prNumber} — runReview failed: ${error.message}`
    );
  });
});

app.get('/health', (_req, res) => {
  res.status(200).send('OK');
});

app.listen(config.port, () => {
  console.log(`[${new Date().toISOString()}] server — listening on port ${config.port}`);
});

export { app };
