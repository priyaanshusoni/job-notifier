import { GoogleGenAI, ThinkingLevel, type Schema } from "@google/genai";
import { CONFIG_PROVIDER } from "../../config";
import { logger } from "../../lib/logger";

const ai = new GoogleGenAI({ apiKey: CONFIG_PROVIDER.GEMINI_API_KEY });

export const EMBEDDING_DIM = 256;
const MAX_RETRIES_PER_MODEL = 2;
const BASE_DELAY_MS = 600;
const EMBED_BATCH_SIZE = 50;

export interface GenerateStructuredOptions {
  systemInstruction: string;
  contents: string;
  responseSchema: Schema;
  thinkingLevel?: ThinkingLevel;
  models?: string[];
}

function getStatusCode(err: unknown): number | undefined {
  const e = err as { status?: number; code?: number; response?: { status?: number } };
  return e?.status ?? e?.response?.status ?? (typeof e?.code === "number" ? e.code : undefined);
}

export function isRetryableError(err: unknown): boolean {
  const status = getStatusCode(err);
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  return (
    msg.includes("rate limit") ||
    msg.includes("resource exhausted") ||
    msg.includes("timeout") ||
    msg.includes("econnreset") ||
    msg.includes("fetch failed")
  );
}

export function shouldFallbackModel(err: unknown): boolean {
  const status = getStatusCode(err);
  if (status === 404 || status === 400 || status === 429) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  return (
    msg.includes("not found") ||
    msg.includes("deprecated") ||
    msg.includes("retired") ||
    msg.includes("unsupported") ||
    msg.includes("quota")
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function defaultModelChain(): string[] {
  const chain = [CONFIG_PROVIDER.GEMINI_MODEL, CONFIG_PROVIDER.GEMINI_FALLBACK_MODEL];
  return [...new Set(chain.filter(Boolean))];
}

/**
 * Execute an async operation across a prioritized model list with exponential
 * backoff retries per model and automatic fallback to secondary models.
 */
export async function withModelFallback<T>(
  models: string[],
  run: (model: string) => Promise<T>,
): Promise<{ result: T; model: string }> {
  let lastError: unknown;

  for (let mIdx = 0; mIdx < models.length; mIdx++) {
    const model = models[mIdx];
    const hasNextModel = mIdx < models.length - 1;

    for (let attempt = 0; attempt <= MAX_RETRIES_PER_MODEL; attempt++) {
      try {
        const result = await run(model);
        return { result, model };
      } catch (err) {
        lastError = err;
        const canRetry = attempt < MAX_RETRIES_PER_MODEL && isRetryableError(err);

        if (canRetry) {
          const jitter = Math.floor(Math.random() * 250);
          const delay = BASE_DELAY_MS * 2 ** attempt + jitter;
          logger.warn({ model, attempt: attempt + 1, delay }, "Gemini transient error; retrying");
          await sleep(delay);
          continue;
        }

        if (hasNextModel && (shouldFallbackModel(err) || isRetryableError(err))) {
          logger.warn(
            { fromModel: model, toModel: models[mIdx + 1], reason: (err as Error)?.message },
            "Falling back to secondary Gemini model",
          );
          break;
        }

        throw err;
      }
    }
  }

  throw lastError;
}

/** Generate schema-validated JSON output using active Gemini models with fallback. */
export async function generateStructured<T>(
  opts: GenerateStructuredOptions,
): Promise<{ data: T; model: string }> {
  const models = opts.models?.length ? opts.models : defaultModelChain();

  const { result, model } = await withModelFallback(models, async (activeModel) => {
    const response = await ai.models.generateContent({
      model: activeModel,
      contents: opts.contents,
      config: {
        systemInstruction: opts.systemInstruction,
        responseMimeType: "application/json",
        responseSchema: opts.responseSchema,
        thinkingConfig: {
          thinkingLevel: opts.thinkingLevel ?? ThinkingLevel.LOW,
        },
      },
    });

    const rawText = response?.text;
    if (!rawText) {
      throw new Error(`Empty response from ${activeModel}`);
    }

    const parsed = JSON.parse(rawText) as T;
    logger.debug(
      {
        model: activeModel,
        promptTokens: response.usageMetadata?.promptTokenCount,
        outputTokens: response.usageMetadata?.candidatesTokenCount,
      },
      "Gemini structured call completed",
    );
    return parsed;
  });

  return { data: result, model };
}

/** Generate compact Matryoshka embeddings in batches via gemini-embedding-001. */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];

  const model = CONFIG_PROVIDER.GEMINI_EMBEDDING_MODEL;
  const vectors: number[][] = [];

  for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
    const batch = texts.slice(i, i + EMBED_BATCH_SIZE);
    const { result } = await withModelFallback([model], async (activeModel) => {
      const response = await ai.models.embedContent({
        model: activeModel,
        contents: batch,
        config: { outputDimensionality: EMBEDDING_DIM },
      });
      return (response.embeddings ?? []).map((e) => e.values ?? []);
    });

    if (result.length !== batch.length) {
      throw new Error(
        `Embedding count mismatch: expected ${batch.length}, got ${result.length}`,
      );
    }
    vectors.push(...result);
  }

  return vectors;
}
