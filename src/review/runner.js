import { createLLMAdapter } from '../adapters/index.js';
import { getPR, postIssueComment, postReviewComment } from '../github/client.js';
import { chunkFiles } from './chunker.js';
import { runPreflight } from './preflight.js';

const reviewedCommits = new Set();

function prId(owner, repo, prNumber) {
  return `${owner}/${repo}#${prNumber}`;
}

function log(owner, repo, prNumber, message) {
  console.log(`[${new Date().toISOString()}] ${prId(owner, repo, prNumber)} — ${message}`);
}

function commentBody(comment) {
  return `**${comment.severity}**: ${comment.comment}`;
}

function buildSummary(results) {
  const summaries = results
    .map((result) => result.summary)
    .filter(Boolean);

  if (summaries.length === 0) {
    return 'Automated PR review completed.';
  }

  return `Automated PR review completed.\n\n${summaries.map((summary) => `- ${summary}`).join('\n')}`;
}

async function reviewFile(adapter, file) {
  const result = await adapter.review({
    filename: file.filename,
    patch: file.patch || '',
    context: file.status ? `GitHub file status: ${file.status}` : undefined
  });

  return {
    ...result,
    comments: result.comments.map((comment) => ({
      path: file.filename,
      line: comment.line,
      side: 'RIGHT',
      body: commentBody(comment),
      severity: comment.severity
    }))
  };
}

export async function runReview(owner, repo, prNumber) {
  try {
    const pr = await getPR(owner, repo, prNumber);
    const sha = pr.head?.sha;

    if (sha && reviewedCommits.has(sha)) {
      log(owner, repo, prNumber, `duplicate review skipped for ${sha}`);
      return;
    }

    const preflight = await runPreflight(owner, repo, prNumber);
    log(
      owner,
      repo,
      prNumber,
      `preflight: ${preflight.size} (${preflight.stats.reviewableFiles} files, ${preflight.stats.totalChurn} churn)`
    );

    if (preflight.size === 'extra-large') {
      if (sha) {
        reviewedCommits.add(sha);
      }
      log(owner, repo, prNumber, 'skipped LLM review because PR is extra-large');
      return;
    }

    const adapter = createLLMAdapter();
    const chunks = preflight.size === 'small' ? [preflight.files] : chunkFiles(preflight.files);
    const results = [];

    try {
      for (const [index, chunk] of chunks.entries()) {
        for (const file of chunk) {
          if (!file.patch) {
            continue;
          }

          results.push(await reviewFile(adapter, file));
        }

        log(owner, repo, prNumber, `reviewed chunk ${index + 1}/${chunks.length} (${chunk.length} files)`);
      }
    } catch (error) {
      log(owner, repo, prNumber, `LLM review failed: ${error.message}`);

      try {
        await postIssueComment(
          owner,
          repo,
          prNumber,
          'Automated review failed. Please comment `/review` to retry manually.'
        );
      } catch (commentError) {
        log(owner, repo, prNumber, `failed to post failure comment: ${commentError.message}`);
      }

      throw error;
    }

    const comments = results.flatMap((result) => result.comments);
    const verdict = comments.some((comment) => comment.severity === 'blocker') ? 'REQUEST_CHANGES' : 'COMMENT';

    await postReviewComment(owner, repo, prNumber, {
      commit_id: sha,
      body: buildSummary(results),
      event: verdict,
      comments: comments.map(({ severity, ...comment }) => comment)
    });

    if (sha) {
      reviewedCommits.add(sha);
    }

    log(owner, repo, prNumber, `review posted: ${comments.length} comments, verdict ${verdict}`);
  } catch (error) {
    log(owner, repo, prNumber, `error: ${error.message}`);
    throw error;
  }
}

export function clearReviewedCommitsForTests() {
  reviewedCommits.clear();
}
