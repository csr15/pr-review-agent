const FALLBACK = Object.freeze({
  summary: 'Could not parse review output.',
  comments: []
});

function stripCodeFence(raw) {
  const trimmed = String(raw || '').trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function normalizeComment(comment) {
  return {
    line: Number(comment.line),
    severity: ['nit', 'warning', 'blocker'].includes(comment.severity) ? comment.severity : 'warning',
    comment: String(comment.comment || '')
  };
}

export function parseReviewResponse(raw) {
  try {
    const parsed = JSON.parse(stripCodeFence(raw));

    return {
      summary: typeof parsed.summary === 'string' ? parsed.summary : '',
      comments: Array.isArray(parsed.comments)
        ? parsed.comments
            .filter((comment) => Number.isInteger(Number(comment?.line)) && comment?.comment)
            .map(normalizeComment)
        : []
    };
  } catch (error) {
    console.log('Could not parse review output:', raw);
    return { ...FALLBACK };
  }
}
