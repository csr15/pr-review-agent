import { jest } from '@jest/globals';

const getPR = jest.fn();
const getPRFiles = jest.fn();
const postIssueComment = jest.fn();

jest.unstable_mockModule('../src/github/client.js', () => ({
  getPR,
  getPRFiles,
  postIssueComment
}));

const { runPreflight } = await import('../src/review/preflight.js');

beforeEach(() => {
  jest.clearAllMocks();
});

describe('runPreflight', () => {
  test('filters skipped files before classification', async () => {
    getPR.mockResolvedValue({
      changed_files: 4,
      additions: 50,
      deletions: 20
    });
    getPRFiles.mockResolvedValue([
      { filename: 'src/app.js', patch: 'patch' },
      { filename: 'package-lock.json', patch: 'lock patch' },
      { filename: 'dist/bundle.js', patch: 'bundle patch' },
      { filename: 'src/view.generated.js', patch: 'generated patch' }
    ]);

    const result = await runPreflight('octo', 'repo', 10);

    expect(result.size).toBe('small');
    expect(result.stats).toEqual({
      totalFiles: 4,
      reviewableFiles: 1,
      additions: 50,
      deletions: 20,
      totalChurn: 70
    });
    expect(result.files).toEqual([{ filename: 'src/app.js', patch: 'patch' }]);
    expect(postIssueComment).not.toHaveBeenCalled();
  });

  test('posts a guidance comment for extra-large PRs', async () => {
    getPR.mockResolvedValue({
      changed_files: 26,
      additions: 900,
      deletions: 200
    });
    getPRFiles.mockResolvedValue(
      Array.from({ length: 26 }, (_, index) => ({
        filename: `src/file-${index}.js`,
        patch: 'patch'
      }))
    );

    const result = await runPreflight('octo', 'repo', 10);

    expect(result.size).toBe('extra-large');
    expect(postIssueComment).toHaveBeenCalledWith(
      'octo',
      'repo',
      10,
      expect.stringContaining('too large')
    );
  });
});
