export function buildPrompt({ filename, patch, context }) {
  const contextBlock = context ? `\nAdditional context:\n${context}\n` : '';

  return `You are a senior software engineer reviewing a GitHub pull request.

Review the following file diff for correctness, maintainability, security, and test coverage.
Return only strict JSON. Do not include markdown fences or any explanation outside the JSON.

Filename: ${filename}${contextBlock}
Diff patch:
${patch}

Expected JSON shape:
{
  "summary": "string",
  "comments": [
    {
      "line": 12,
      "severity": "nit" | "warning" | "blocker",
      "comment": "string"
    }
  ]
}`;
}
