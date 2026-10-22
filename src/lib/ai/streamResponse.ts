/**
 * streamResponse — wrap streamText in a plain text/plain ReadableStream.
 *
 * Why plain text instead of Vercel AI SDK data-stream format:
 *   Our prompts ask for raw JSON.  We accumulate the full text client-side and
 *   parse JSON once the stream ends — no partial-JSON incremental parsing needed.
 *   Plain text keeps the client code simple and works with any provider.
 */
import { streamText } from 'ai';
import type { LanguageModel } from 'ai';

interface StreamResponseOptions {
  model: LanguageModel;
  system: string;
  prompt: string;
}

const JSON_REMINDER =
  '\n\nCRITICAL: Your entire response must be a single valid JSON object. ' +
  'Do NOT include markdown fences, explanations, or any text outside the JSON.';

export function toStreamResponse({ model, system, prompt }: StreamResponseOptions): Response {
  const { textStream } = streamText({
    model,
    system: system + JSON_REMINDER,
    prompt,
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of textStream) {
          controller.enqueue(encoder.encode(chunk));
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Accel-Buffering': 'no', // disable nginx buffering in production
    },
  });
}
