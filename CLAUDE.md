# PR Review Agent

Automated GitHub pull request review agent. It receives GitHub webhooks, fetches PR data,
reviews diffs with a configurable LLM adapter, and posts structured pull request review
comments back to GitHub.

See `src/` for the implementation modules and `tests/` for Jest coverage.
