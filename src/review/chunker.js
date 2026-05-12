function estimateTokens(file) {
  return Math.ceil(String(file.patch || '').length / 4);
}

export function chunkFiles(files, maxTokensPerChunk = 6000) {
  const chunks = [];
  let current = [];
  let currentTokens = 0;

  for (const file of files) {
    const tokens = estimateTokens(file);

    if (current.length > 0 && currentTokens + tokens > maxTokensPerChunk) {
      chunks.push(current);
      current = [];
      currentTokens = 0;
    }

    current.push(file);
    currentTokens += tokens;
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}
