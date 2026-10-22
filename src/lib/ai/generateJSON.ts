/** Generate and validate JSON through ordinary text completions, for providers
 * that do not implement the structured response_format used by generateObject. */
import { generateText } from "ai";
import type { LanguageModel, ModelMessage } from "ai";
import type { ZodType } from "zod";

interface GenerateJSONOptions<T> {
  model: LanguageModel;
  schema: ZodType<T>;
  system: string;
  prompt?: string;
  messages?: ModelMessage[];
  abortSignal?: AbortSignal;
  /** Max output tokens. Default 8192 — prevents truncated JSON on large responses. */
  maxOutputTokens?: number;
}

/** Sleep for `ms` milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Transient upstream errors worth retrying: 429 rate limits and 5xx overload. */
const TRANSIENT_STATUS = new Set([429, 500, 502, 503, 529]);

function isTransientError(err: unknown): boolean {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (
      msg.includes("429") ||
      msg.includes("rate limit") ||
      msg.includes("too many") ||
      msg.includes("overloaded") ||
      msg.includes("try again later") ||
      msg.includes("service unavailable") ||
      msg.includes("503")
    ) {
      return true;
    }
    // Vercel AI SDK wraps provider errors as APICallError with statusCode
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const status = (err as any).statusCode;
    if (typeof status === "number" && TRANSIENT_STATUS.has(status)) return true;
  }
  return false;
}

export async function generateJSON<T>(
  opts: GenerateJSONOptions<T>,
): Promise<T> {
  const { model, schema, system, prompt, maxOutputTokens = 8192 } = opts;

  // Retry up to 3 times on transient upstream errors (429 rate limit, 5xx
  // overload) with exponential back-off — on top of the AI SDK's internal
  // short retries, this covers provider overload windows of a few seconds.
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      const waitMs = 2000 * Math.pow(2, attempt - 1); // 2 s, 4 s
      console.warn(
        `[generateJSON] transient upstream error — retrying in ${waitMs}ms (attempt ${attempt + 1}/3)`,
      );
      await sleep(waitMs);
    }
    try {
      const { text } = await generateText({
        model,
        system:
          system +
          "\n\nCRITICAL: Your entire response must be a single valid JSON object. " +
          "Do NOT include markdown fences, explanations, or any text outside the JSON.",
        ...(opts.messages
          ? { messages: opts.messages }
          : { prompt: prompt ?? "" }),
        abortSignal: opts.abortSignal,
        maxOutputTokens,
      });
      // ── parse + validate (moved inside retry loop) ──────────────────────
      // Strip accidental markdown fences if the model adds them anyway
      const cleaned = text
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      let parsed: unknown;
      try {
        parsed = JSON.parse(cleaned);
      } catch {
        const repaired = repairTruncatedJSON(cleaned);
        try {
          parsed = JSON.parse(repaired);
        } catch {
          const match = cleaned.match(/\{[\s\S]*\}/);
          if (!match)
            throw new Error(
              `Model did not return valid JSON. Raw: ${cleaned.slice(0, 200)}`,
            );
          parsed = JSON.parse(match[0]);
        }
      }

      const result = schema.safeParse(parsed);
      if (!result.success) {
        const issues = result.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ");
        console.error("[generateJSON] Schema validation failed:", issues);
        throw new Error(`Schema validation failed: ${issues}`);
      }
      return result.data;
    } catch (err) {
      lastError = err;
      if (!isTransientError(err)) throw err; // permanent error — propagate immediately
    }
  }
  throw lastError;
}

/**
 * Attempt to close a truncated JSON string by:
 * 1. Removing the last incomplete object (no closing `}`)
 * 2. Closing any open arrays with `]`
 * 3. Closing any open objects with `}`
 *
 * This handles the most common AI truncation pattern where the last node
 * gets cut off mid-field, producing "Expected ',' or ']'" errors.
 */
function repairTruncatedJSON(raw: string): string {
  // Remove the last incomplete JSON object: find last `},` or `}` that closes properly,
  // then drop everything after the last well-formed array element.
  let s = raw.trimEnd();

  // If it ends inside a string, drop back to the last complete field
  // by finding the last `},` or `}` boundary inside an array.
  const lastCompleteObject = s.lastIndexOf("},");
  const lastObjectClose = s.lastIndexOf("}");
  const cutPoint = Math.max(
    lastCompleteObject >= 0 ? lastCompleteObject + 1 : -1,
    0,
  );

  if (lastObjectClose < s.length - 5) {
    // Last `}` is not near end — JSON was cut off mid-object; truncate to last complete item
    s = s.slice(0, cutPoint).trimEnd().replace(/,\s*$/, "");
  }

  // Count unclosed [ and { to figure out what needs closing
  let inString = false;
  let escape = false;
  const stack: string[] = [];

  for (const ch of s) {
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === "\\" && inString) {
      escape = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === "{" || ch === "[") stack.push(ch);
    else if (ch === "}" || ch === "]") stack.pop();
  }

  // Close in reverse order
  for (let i = stack.length - 1; i >= 0; i--) {
    s += stack[i] === "{" ? "}" : "]";
  }

  return s;
}
