# PR Review Agent

An automated pull request review service that listens to GitHub webhooks, fetches PR diffs, reviews them with an LLM, and posts structured review comments back to GitHub.

## Highlights

- GitHub webhook endpoint for `pull_request` events
- HMAC-SHA256 webhook signature verification
- Pull request diff fetching through Octokit
- LLM provider adapter pattern
- Supports OpenAI and Anthropic Claude
- Shared prompt builder for consistent review output
- JSON response parser with safe fallback behavior
- PR size classification and file filtering before LLM calls
- Sequential chunk processing for larger PRs
- Pull Request Review API comments anchored to diff lines
- In-memory commit SHA idempotency to avoid duplicate reviews
- Jest tests for parser, preflight, and runner behavior

## Tech Stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js |
| Language | JavaScript, ESM |
| Server | Express |
| GitHub API | `@octokit/rest` |
| LLM Providers | OpenAI SDK, Anthropic SDK |
| Config | `dotenv` |
| Tests | Jest |
| Dev Reload | Nodemon |

## Architecture

```mermaid
flowchart LR
  A["GitHub Pull Request Event"] --> B["POST /webhook"]
  B --> C["Verify Webhook Signature"]
  C --> D["Run Review Async"]
  D --> E["Fetch PR Metadata and Files"]
  E --> F["Preflight: Filter and Classify PR"]
  F --> G{"Too Large?"}
  G -- Yes --> H["Post Guidance Issue Comment"]
  G -- No --> I["Chunk Reviewable Files"]
  I --> J["LLM Adapter: OpenAI or Claude"]
  J --> K["Parse JSON Review Output"]
  K --> L["Build GitHub Review Payload"]
  L --> M["Post PR Review Comments"]
```

## Project Structure

```text
pr-review-agent/
  src/
    adapters/
      claude.js          # Anthropic adapter
      openai.js          # OpenAI adapter
      index.js           # LLM adapter factory
    github/
      client.js          # Octokit setup and GitHub API helpers
      webhook.js         # Signature verification and event parsing
    review/
      preflight.js       # PR size checks and file filtering
      chunker.js         # Diff batching logic
      prompt.js          # Shared LLM prompt builder
      parser.js          # Safe JSON parser for LLM output
      runner.js          # End-to-end PR review orchestration
    config.js            # Environment validation
    server.js            # Express app and webhook route
  tests/
    parser.test.js
    preflight.test.js
    runner.test.js
```

## Prerequisites

- Node.js 20 or newer
- npm
- GitHub repository admin access for webhook setup
- GitHub personal access token or GitHub App token
- OpenAI API key or Anthropic API key
- Optional: ngrok for local webhook testing

Check your local versions:

```bash
node -v
npm -v
```

## Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/YOUR_USERNAME/pr-review-agent.git
cd pr-review-agent
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

## Environment Variables

Fill in `.env`:

```env
GITHUB_TOKEN=
GITHUB_WEBHOOK_SECRET=
LLM_PROVIDER=openai
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
PORT=3000
```

### `GITHUB_TOKEN`

Create a GitHub token from:

[https://github.com/settings/tokens](https://github.com/settings/tokens)

Recommended fine-grained token permissions:

| Permission | Access |
| --- | --- |
| Metadata | Read |
| Contents | Read |
| Pull requests | Read and write |
| Issues | Read and write |

The token is used to fetch PR data and post review comments.

### `GITHUB_WEBHOOK_SECRET`

Generate a random secret:

```bash
openssl rand -hex 32
```

Use the same value in `.env` and in the GitHub webhook settings.

### `LLM_PROVIDER`

Choose one:

```env
LLM_PROVIDER=openai
```

or:

```env
LLM_PROVIDER=claude
```

### LLM API Keys

If using OpenAI:

```env
OPENAI_API_KEY=your_openai_key
```

If using Claude:

```env
ANTHROPIC_API_KEY=your_anthropic_key
```

The app only requires the key for the selected provider.

### `PORT`

The port where the Express server runs:

```env
PORT=3000
```

If you are tunneling with ngrok on port 80, set:

```env
PORT=80
```

On macOS and Linux, port 80 may require elevated permissions. For local development, port 3000 is usually easier.

## Running Locally

Start in development mode with automatic restarts:

```bash
npm run dev
```

Start normally:

```bash
npm start
```

The webhook endpoint is:

```text
http://localhost:3000/webhook
```

## Exposing the Webhook Locally

GitHub must be able to reach your local server. Use ngrok:

```bash
ngrok http 3000
```

ngrok will give you an HTTPS URL similar to:

```text
https://abc123.ngrok-free.app
```

Your GitHub webhook URL becomes:

```text
https://abc123.ngrok-free.app/webhook
```

## GitHub Webhook Setup

In your GitHub repository:

1. Go to **Settings**
2. Open **Webhooks**
3. Click **Add webhook**
4. Set **Payload URL** to your public webhook URL:

```text
https://abc123.ngrok-free.app/webhook
```

5. Set **Content type**:

```text
application/json
```

6. Set **Secret** to the same value as `GITHUB_WEBHOOK_SECRET`
7. Select **Let me select individual events**
8. Enable **Pull requests**
9. Keep **Active** checked
10. Click **Add webhook**

To test it, open a pull request or push a new commit to an existing pull request.

## How It Works

1. GitHub sends a `pull_request` webhook.
2. Express receives the request at `POST /webhook`.
3. The webhook signature is verified before processing.
4. The server immediately responds `200 OK` to GitHub.
5. Review processing continues asynchronously.
6. The agent fetches PR metadata and changed files.
7. Preflight filters generated/build files and classifies PR size.
8. Extra-large PRs receive a guidance comment and skip LLM review.
9. Small PRs are reviewed directly; medium and large PRs are chunked.
10. The selected LLM provider reviews each file diff.
11. JSON output is parsed into structured review comments.
12. The agent posts a GitHub Pull Request Review.

## PR Size Rules

| Size | Max Reviewable Files | Max Total Churn |
| --- | ---: | ---: |
| small | 3 | 100 |
| medium | 10 | 400 |
| large | 25 | 1000 |
| extra-large | Anything above | Anything above |

Skipped file patterns:

```js
package-lock.json
yarn.lock
pnpm-lock.yaml
*.min.js
dist/
build/
*.generated.*
```

## LLM Output Contract

The model is asked to return strict JSON:

```json
{
  "summary": "string",
  "comments": [
    {
      "line": 12,
      "severity": "nit",
      "comment": "string"
    }
  ]
}
```

Supported severity values:

```text
nit
warning
blocker
```

If any comment has `blocker` severity, the GitHub review verdict is `REQUEST_CHANGES`.
Otherwise, the verdict is `COMMENT`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start server with nodemon |
| `npm start` | Start server normally |
| `npm test` | Run Jest tests |

## Testing

Run:

```bash
npm test
```

Current test coverage focuses on:

- LLM JSON parsing
- Markdown code fence stripping
- Safe parser fallback behavior
- Preflight file filtering
- Extra-large PR handling
- Runner review payload construction
- Duplicate commit SHA idempotency

## Deployment Notes

This service can be deployed anywhere that supports a long-running Node.js server:

- Render
- Railway
- Fly.io
- AWS EC2
- AWS Elastic Beanstalk
- DigitalOcean App Platform

For deployment:

1. Set the same environment variables in your hosting provider.
2. Use `npm install` as the build/install command.
3. Use `npm start` as the start command.
4. Configure your GitHub webhook URL to point to:

```text
https://your-backend-domain.com/webhook
```

## Security Notes

- Never commit `.env`.
- Use a fine-grained GitHub token with the minimum permissions needed.
- Rotate tokens if they are accidentally exposed.
- Keep `GITHUB_WEBHOOK_SECRET` strong and private.
- In production, prefer a GitHub App installation flow over user-provided PATs.
- The current idempotency store is in memory, so it resets when the server restarts.

## Troubleshooting

### `npm: command not found`

Install Node.js from:

[https://nodejs.org/](https://nodejs.org/)

or with Homebrew:

```bash
brew install node
```

### GitHub webhook returns `401`

The webhook signature is invalid. Check that:

- GitHub webhook secret matches `GITHUB_WEBHOOK_SECRET`
- Content type is `application/json`
- The app was restarted after changing `.env`

### OpenAI returns `429 quota exceeded`

The OpenAI API key is valid, but the account has no available quota or billing is not enabled.

Fix it by checking:

- OpenAI billing settings
- Monthly usage limits
- API key project and organization

Or switch to Claude:

```env
LLM_PROVIDER=claude
ANTHROPIC_API_KEY=your_key
```

### Webhook delivery is `200`, but no comments appear

Check server logs. Common causes:

- The PR is extra-large
- The selected LLM API key is missing or out of quota
- The GitHub token does not have pull request write permission
- The PR only changed skipped files

## Roadmap

Ideas for future iterations:

- Web dashboard for repository setup
- Per-repository configuration
- GitHub App installation flow
- Database-backed idempotency
- Manual `/review` command
- Config file support with `.pr-agent.yml`
- Queue-based background processing
- Inline prompt customization
- Model selection from the UI

## Design Decisions

A few intentional choices worth calling out:

- **Adapter pattern for LLM providers** — OpenAI and Claude share the same interface. Swapping providers is a one-line config change, not a code change.
- **Async review after 200 OK** — GitHub expects a fast response on webhooks. The review runs after the response is sent, so GitHub never times out waiting.
- **In-memory idempotency** — Duplicate webhook deliveries for the same commit SHA are silently skipped. The store lives in memory, so it resets on restart. Good enough for most cases; a database would be the next step for production use.
- **Defensive JSON parsing** — LLM output is non-deterministic. The parser strips markdown fences and falls back gracefully instead of crashing the review pipeline.
- **PR size classification before LLM calls** — Sending a 2000-line diff to an LLM is expensive and produces noisy reviews. The preflight step filters out generated files and routes oversized PRs to a guidance comment instead.

## License

MIT
