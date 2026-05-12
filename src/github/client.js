import { Octokit } from '@octokit/rest';
import { config } from '../config.js';

export const octokit = new Octokit({
  auth: config.github.token
});

export async function getPR(owner, repo, prNumber) {
  const { data } = await octokit.pulls.get({
    owner,
    repo,
    pull_number: prNumber
  });

  return data;
}

export async function getPRFiles(owner, repo, prNumber) {
  return octokit.paginate(octokit.pulls.listFiles, {
    owner,
    repo,
    pull_number: prNumber,
    per_page: 100
  });
}

export async function postReviewComment(owner, repo, prNumber, reviewPayload) {
  const { data } = await octokit.pulls.createReview({
    owner,
    repo,
    pull_number: prNumber,
    ...reviewPayload
  });

  return data;
}

export async function postIssueComment(owner, repo, prNumber, body) {
  const { data } = await octokit.issues.createComment({
    owner,
    repo,
    issue_number: prNumber,
    body
  });

  return data;
}
