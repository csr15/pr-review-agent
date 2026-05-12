import { jest } from '@jest/globals';
import { parseReviewResponse } from '../src/review/parser.js';

describe('parseReviewResponse', () => {
  test('parses strict JSON', () => {
    const result = parseReviewResponse(
      JSON.stringify({
        summary: 'Looks good overall.',
        comments: [{ line: 12, severity: 'warning', comment: 'Handle null input.' }]
      })
    );

    expect(result).toEqual({
      summary: 'Looks good overall.',
      comments: [{ line: 12, severity: 'warning', comment: 'Handle null input.' }]
    });
  });

  test('strips markdown JSON fences', () => {
    const result = parseReviewResponse('```json\n{"summary":"ok","comments":[]}\n```');

    expect(result).toEqual({ summary: 'ok', comments: [] });
  });

  test('returns a safe fallback for invalid JSON', () => {
    const spy = jest.spyOn(console, 'log').mockImplementation(() => {});

    expect(parseReviewResponse('not json')).toEqual({
      summary: 'Could not parse review output.',
      comments: []
    });

    spy.mockRestore();
  });
});
