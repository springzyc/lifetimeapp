import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { ProxyAgent, fetch as undiciFetch } from "undici";

/**
 * Build a proxy-aware fetch function.
 * Reads HTTP_PROXY / http_proxy from env.
 */
function getProxyFetch(): typeof globalThis.fetch | undefined {
  const proxyUrl =
    process.env.HTTP_PROXY ||
    process.env.http_proxy ||
    process.env.HTTPS_PROXY ||
    process.env.https_proxy;

  if (!proxyUrl) return undefined;

  const dispatcher = new ProxyAgent(proxyUrl);
  return ((input: unknown, init?: unknown) =>
    undiciFetch(
      input as Parameters<typeof undiciFetch>[0],
      {
        ...(init as Record<string, unknown>),
        dispatcher,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any,
    )) as unknown as typeof globalThis.fetch;
}

/**
 * Model tier:
 *   'fast'  → AI_MODEL_FAST  (e.g. gpt-4o-mini / qwen-turbo / deepseek-chat)  — quick tasks
 *   'smart' → AI_MODEL_SMART (e.g. gpt-4o / qwen-max / mimo-v2.5-pro)         — deep analysis
 * Falls back to AI_MODEL if the tier-specific var is not set.
 */
export type ModelTier = "fast" | "smart" | "vision";

/** Pre-configured base URLs for named providers. */
const PROVIDER_BASE_URLS: Record<string, string> = {
  // OpenAI
  openai: "https://api.openai.com/v1",
  // Anthropic handled separately
  // DeepSeek — https://platform.deepseek.com
  deepseek: "https://api.deepseek.com",
  // Xiaomi MiMo — China region (set MIMO_REGION=sgp for Singapore/overseas)
  mimo: "https://token-plan-cn.xiaomimimo.com/v1",
  // Alibaba Qwen via DashScope
  qwen: "https://dashscope.aliyuncs.com/compatible-mode/v1",
  // Moonshot / Kimi
  moonshot: "https://api.moonshot.cn/v1",
};

/** Default fallback models per named provider. */
const PROVIDER_DEFAULT_MODELS: Record<string, string> = {
  deepseek: "deepseek-chat",
  mimo: "mimo-v2.5-pro",
  qwen: "qwen-plus",
  moonshot: "moonshot-v1-8k",
};

/**
 * Get the configured AI model instance.
 *
 * Supported AI_PROVIDER values:
 *   'openai'    — OpenAI or any OpenAI-compatible endpoint via AI_BASE_URL
 *   'anthropic' — Anthropic Claude via ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN
 *   'deepseek'  — DeepSeek (base URL pre-configured, only AI_API_KEY needed)
 *   'mimo'      — Xiaomi MiMo (base URL pre-configured; set MIMO_REGION=sgp for overseas)
 *   'qwen'      — Alibaba Qwen / DashScope (base URL pre-configured)
 *   'moonshot'  — Moonshot / Kimi (base URL pre-configured)
 *
 * Automatically uses HTTP_PROXY when configured.
 */
export function getAIModel(tier: ModelTier = "smart") {
  const providerType = process.env.AI_PROVIDER || "openai";

  // Determine base URL: explicit AI_BASE_URL always wins; then named provider table.
  let resolvedBaseUrl =
    process.env.AI_BASE_URL ||
    PROVIDER_BASE_URLS[providerType] ||
    PROVIDER_BASE_URLS.openai;

  // MiMo: override China base URL with Singapore endpoint when MIMO_REGION=sgp
  if (providerType === "mimo" && process.env.MIMO_REGION === "sgp") {
    resolvedBaseUrl =
      process.env.AI_BASE_URL || "https://token-plan-sgp.xiaomimimo.com/v1";
  }

  // Determine model name
  const providerDefault = PROVIDER_DEFAULT_MODELS[providerType] || "gpt-4o";
  const fallback = process.env.AI_MODEL || providerDefault;
  const model =
    tier === "vision"
      ? process.env.AI_MODEL_VISION || fallback
      : tier === "fast"
        ? process.env.AI_MODEL_FAST || fallback
        : process.env.AI_MODEL_SMART || fallback;

  const proxyFetch = getProxyFetch();

  if (providerType === "anthropic") {
    const anthropic = createAnthropic({
      apiKey:
        process.env.ANTHROPIC_AUTH_TOKEN ||
        process.env.ANTHROPIC_API_KEY ||
        process.env.AI_API_KEY,
      ...(process.env.ANTHROPIC_BASE_URL && {
        baseURL: process.env.ANTHROPIC_BASE_URL,
      }),
      ...(proxyFetch && { fetch: proxyFetch }),
    });
    return anthropic(model);
  }

  const debugFetch: typeof globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : (input as Request).url;
    console.log("[ai-provider] →", url);
    const baseFetch = proxyFetch ?? globalThis.fetch;
    const res = await baseFetch(
      input as Parameters<typeof globalThis.fetch>[0],
      init,
    );
    if (!res.ok) {
      const body = await res.clone().text();
      console.error(
        "[ai-provider] ← HTTP",
        res.status,
        url,
        body.slice(0, 400),
      );
    }
    return res;
  };

  const openai = createOpenAI({
    apiKey: process.env.AI_API_KEY,
    baseURL: resolvedBaseUrl,
    fetch: debugFetch,
  });
  // .chat() forces /chat/completions — works with all OpenAI-compatible providers
  return openai.chat(model);
}
