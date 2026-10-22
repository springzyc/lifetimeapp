/**
 * streamFetchJSON — fetch a streaming text/plain endpoint, accumulate chunks,
 * call onChunk on each update, then parse the complete text as JSON.
 *
 * Matches the server-side toStreamResponse() helper.
 */
export async function streamFetchJSON<T>(
  url: string,
  body: unknown,
  signal: AbortSignal,
  onChunk?: (accumulated: string) => void,
): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`HTTP ${response.status}: ${text.slice(0, 200)}`);
  }
  if (!response.body) throw new Error('No response body');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let accumulated = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      // Flush any remaining bytes held in decoder buffer
      const tail = decoder.decode();
      if (tail) {
        accumulated += tail;
        onChunk?.(accumulated);
      }
      break;
    }
    accumulated += decoder.decode(value, { stream: true });
    onChunk?.(accumulated);
  }

  // Strip markdown fences if the model adds them, then extract first {...} block
  const cleaned = accumulated
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const match = cleaned.match(/\{[\s\S]*\}/);
  return JSON.parse(match ? match[0] : cleaned) as T;
}
