import { jest } from '@jest/globals';

const createLLMAdapter = jest.fn();
const getPR = jest.fn();
const postIssueComment = jest.fn();
const postReviewComment = jest.fn();
const runPreflight = jest.fn();

jest.unstable_mockModule('../src/adapters/index.js', () => ({
  createLLMAdapter
}));

jest.unstable_mockModule('../src/github/client.js', () => ({
  getPR,
  postIssueComment,
  postReviewComment
}));

jest.unstable_mockModule('../src/review/preflight.js', () => ({
  runPreflight
}));

const { clearReviewedCommitsForTests, runReview } = await import('../src/review/runner.js');

beforeEach(() => {
  jest.clearAllMocks();
  clearReviewedCommitsForTests();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  console.log.mockRestore();
});

describe('runReview', () => {
  test('posts a pull request review with blocker verdict when a blocker is found', async () => {
    getPR.mockResolvedValue({ head: { sha: 'abc123' } });
    runPreflight.mockResolvedValue({
      size: 'small',
      stats: {
        reviewableFiles: 1,
        totalChurn: 10
      },
      files: [{ filename: 'src/app.js', patch: '@@ patch', status: 'modified' }]
    });
    createLLMAdapter.mockReturnValue({
      review: jest.fn().mockResolvedValue({
        summary: 'One issue found.',
        comments: [{ line: 7, severity: 'blocker', comment: 'This can throw.' }]
      })
    });

    await runReview('octo', 'repo', 10);

    expect(postReviewComment).toHaveBeenCalledWith('octo', 'repo', 10, {
      commit_id: 'abc123',
      body: expect.stringContaining('One issue found.'),
      event: 'REQUEST_CHANGES',
      comments: [
        {
          path: 'src/app.js',
          line: 7,
          side: 'RIGHT',
          body: '**blocker**: This can throw.'
        }
      ]
    });
  });

  test('skips duplicate commit SHAs', async () => {
    getPR.mockResolvedValue({ head: { sha: 'abc123' } });
    runPreflight.mockResolvedValue({
      size: 'small',
      stats: {
        reviewableFiles: 0,
        totalChurn: 0
      },
      files: []
    });
    createLLMAdapter.mockReturnValue({
      review: jest.fn()
    });

    await runReview('octo', 'repo', 10);
    await runReview('octo', 'repo', 10);

    expect(postReviewComment).toHaveBeenCalledTimes(1);
    expect(runPreflight).toHaveBeenCalledTimes(1);
  });
});
