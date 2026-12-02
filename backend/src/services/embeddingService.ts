import { getEnv } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { pseudoEmbedding, toFloatVector } from '../lib/vectorMath.js';
import { isFeatureEnabledSync } from '../modules/featureFlags/featureFlags.service.js';

function resolveOllamaBaseUrl(raw: any) {
  return raw.replace(/\/v1\/?$/, '').replace(/\/$/, '');
}

function resolveOpenAiBaseUrl(raw: any) {
  return raw.replace(/\/$/, '');
}

/**
 * @param provider
 * @param env
 */
function canUseProvider(provider: any, env: any) {
  if (provider === 'openai') {
    return String(env.LLM_API_KEY || '').trim().length > 0;
  }
  return true;
}

/**
 * @param data
 * @returns
 */
function parseEmbeddingResponse(provider: any, data: any) {
  if (provider === 'openai') {
    const vec = data?.data?.[0]?.embedding;
    return toFloatVector(vec);
  }
  return toFloatVector(data?.embedding);
}

/**
 * @param provider
 * @param env
 * @param text
 * @param timeoutMs
 */
async function requestEmbedding(provider: any, env: any, text: any, timeoutMs: any) {
  const model = String(env.LLM_EMBEDDING_MODEL || 'nomic-embed-text').trim();
  const input = String(text || '').slice(0, 8000);
  if (!input.trim()) return [];

  if (provider === 'openai') {
    const base = resolveOpenAiBaseUrl(env.LLM_CLOUD_BASE_URL);
    const res = await fetch(`${base}/embeddings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${String(env.LLM_API_KEY || '').trim()}`,
      },
      body: JSON.stringify({ model, input }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      throw new Error(`embeddings http ${res.status}: ${t.slice(0, 160)}`);
    }
    const data = await res.json();
    return parseEmbeddingResponse('openai', data);
  }

  const base = resolveOllamaBaseUrl(env.LLM_BASE_URL);
  const res = await fetch(`${base}/api/embeddings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, input }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`embeddings http ${res.status}: ${t.slice(0, 160)}`);
  }
  const data = await res.json();
  return parseEmbeddingResponse('ollama', data);
}

/**
 * @param text
 * @param [options]
 * @returns
 */
export async function createEmbedding(text: any, options: any = {}) {
  const env = getEnv();
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 30_000;

  if (process.env.NODE_ENV === 'test') {
    return pseudoEmbedding(text, 64);
  }

  if (!env.LLM_ENABLED || !isFeatureEnabledSync('case_memory_semantic')) {
    return pseudoEmbedding(text, 64);
  }

  const provider = env.LLM_PROVIDER;
  const fallback =
    env.LLM_FALLBACK_ENABLED && env.LLM_FALLBACK_PROVIDER && env.LLM_FALLBACK_PROVIDER !== provider
      ? env.LLM_FALLBACK_PROVIDER
      : null;
  const providers = [provider, fallback].filter(Boolean);

  const failures = [];
  for (const p of providers) {
    if (!canUseProvider(p, env)) {
      failures.push(`${p}: not configured`);
      continue;
    }
    try {
      const vec = await requestEmbedding(p, env, text, timeoutMs);
      if (vec.length) return vec;
      failures.push(`${p}: empty vector`);
    } catch (err) {
      failures.push(`${p}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  logger.warn({ failures }, 'embedding providers failed, using pseudo fallback');
  return pseudoEmbedding(text, 64);
}
