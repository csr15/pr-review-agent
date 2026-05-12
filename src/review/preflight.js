import { getPR, getPRFiles, postIssueComment } from '../github/client.js';

export const SKIP_PATTERNS = [
  /package-lock\.json$/,
  /yarn\.lock$/,
  /pnpm-lock\.yaml$/,
  /\.min\.js$/,
  /dist\//,
  /build\//,
  /\.generated\./
];

function isReviewable(file) {
  return !SKIP_PATTERNS.some((pattern) => pattern.test(file.filename));
}

function classifySize(reviewableFiles, totalChurn) {
  if (reviewableFiles <= 3 && totalChurn <= 100) {
    return 'small';
  }

  if (reviewableFiles <= 10 && totalChurn <= 400) {
    return 'medium';
  }

  if (reviewableFiles <= 25 && totalChurn <= 1000) {
    return 'large';
  }

  return 'extra-large';
}

export async function runPreflight(owner, repo, prNumber) {
  const [pr, files] = await Promise.all([
    getPR(owner, repo, prNumber),
    getPRFiles(owner, repo, prNumber)
  ]);

  const reviewableFiles = files.filter(isReviewable);
  const additions = Number(pr.additions || 0);
  const deletions = Number(pr.deletions || 0);
  const totalChurn = additions + deletions;
  const size = classifySize(reviewableFiles.length, totalChurn);

  const result = {
    stats: {
      totalFiles: Number(pr.changed_files || files.length),
      reviewableFiles: reviewableFiles.length,
      additions,
      deletions,
      totalChurn
    },
    size,
    files: reviewableFiles
  };

  if (size === 'extra-large') {
    await postIssueComment(
      owner,
      repo,
      prNumber,
      'This pull request is too large for an automated review. Please split it into smaller PRs so each change can receive focused feedback.'
    );
  }

  return result;
}
