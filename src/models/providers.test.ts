import { inspect } from 'node:util';
import { APICallError, RetryError } from 'ai';
import { MockEmbeddingModelV4 } from 'ai/test';
import { describe, expect, it } from 'vitest';
import type { Usage } from '../domain/model-catalog.ts';
import { providerError } from './provider-error.ts';
import { createProviders, embedderFor } from './providers.ts';

// Built from parts, so that no string in the repository looks like a key.
const KEY = ['pk', 'planted', 'secret'].join('-');

interface Sent {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

/** A fetch that records the request and answers with `reply`. */
function fakeFetch(reply: unknown, status = 200) {
  const sent: Sent[] = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    const headers = Object.fromEntries(new Headers(init?.headers));
    sent.push({ url: String(url), headers, body: init?.body ? JSON.parse(String(init.body)) : {} });
    return new Response(JSON.stringify(reply), { status, headers: { 'content-type': 'application/json', 'x-echo': KEY } });
  };
  return { sent, fetch: fetch as typeof globalThis.fetch };
}

const voyageReply = { model: 'm', data: [{ index: 0, embedding: [1, 2] }], usage: { total_tokens: 7 } };
const env = { VOYAGE_API_KEY: KEY, ANTHROPIC_API_KEY: KEY };

describe('the suite', () => {
  it('cannot reach a real address', async () => {
    await expect(fetch('https://api.voyageai.com/v1/embeddings')).rejects.toThrow('No network in tests');
  });

  it('has no key of the person who runs it', () => {
    expect([process.env.VOYAGE_API_KEY, process.env.ANTHROPIC_API_KEY]).toEqual([undefined, undefined]);
  });
});

describe('embedding', () => {
  it.each(['document', 'query'] as const)('tells Voyage that it gets a %s, and counts the tokens', async (kind) => {
    const { sent, fetch } = fakeFetch(voyageReply);
    const usage: Usage = {};
    const embedder = createProviders({ env, usage, fetch }).embedder('voyage:voyage-4-lite');
    expect(await embedder.embed(kind, ['text'])).toEqual([[1, 2]]);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.url).toBe('https://api.voyageai.com/v1/embeddings');
    expect(sent[0]!.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(sent[0]!.body).toMatchObject({ model: 'voyage-4-lite', input: ['text'], input_type: kind, output_dimension: 1024 });
    expect(usage).toEqual({ 'voyage:voyage-4-lite': { input: 7, output: 0 } });
  });

  it('gives qwen3 its instruction before a query only, through Ollama, without a key', async () => {
    const { sent, fetch } = fakeFetch({ data: [{ embedding: [1] }], usage: { prompt_tokens: 3 } });
    const embedder = createProviders({ env, usage: {}, fetch }).embedder('ollama:qwen3-embedding:0.6b');
    await embedder.embed('query', ['pumps']);
    await embedder.embed('document', ['pumps']);
    expect(sent.map((s) => s.url)).toEqual(Array(2).fill('http://127.0.0.1:11434/v1/embeddings'));
    expect(sent.map((s) => s.body.input)).toEqual([
      ['Instruct: Given a web search query, retrieve relevant passages that answer the query\nQuery:pumps'],
      ['pumps'],
    ]);
    expect(sent[0]!.body.model).toBe('qwen3-embedding:0.6b');
    expect(JSON.stringify(sent)).not.toContain(KEY);
  });
});

it('says when an embedding request has no count, or is refused', async () => {
  const usage: Usage = {};
  const local = createProviders({ env, usage, fetch: fakeFetch({ data: [{ embedding: [1] }] }).fetch });
  await local.embedder('ollama:qwen3-embedding:0.6b').embed('query', ['x']);
  const refused = createProviders({ env, usage, fetch: fakeFetch({ detail: 'no' }, 400).fetch });
  await expect(refused.embedder('voyage:voyage-4-lite').embed('query', ['x'])).rejects.toThrow('HTTP 400');
  expect(usage).toEqual({
    'ollama:qwen3-embedding:0.6b': { input: 0, output: 0, uncounted: 1 },
    'voyage:voyage-4-lite': { input: 0, output: 0, uncounted: 1 },
  });
});

/** Answers 500, asking to be tried again at once, `failures` times before `reply`. */
function failingFetch(failures: number, reply: unknown) {
  const sent: string[] = [];
  const fetch = (async (url: string | URL | Request) => {
    sent.push(String(url));
    const failed = sent.length <= failures;
    return new Response(JSON.stringify(failed ? { detail: 'busy' } : reply), {
      status: failed ? 500 : 200,
      headers: { 'content-type': 'application/json', 'retry-after': '0' },
    });
  }) as typeof globalThis.fetch;
  return { sent, fetch };
}

it('tries an embedding request five more times', async () => {
  const { sent, fetch } = failingFetch(5, voyageReply);
  const embedder = createProviders({ env, usage: {}, fetch }).embedder('voyage:voyage-4-lite');
  expect(await embedder.embed('query', ['x'])).toEqual([[1, 2]]);
  expect(sent).toHaveLength(6);
});

describe('a provider error', () => {
  const apiError = (statusCode?: number) =>
    new APICallError({
      message: `bad key ${KEY}`,
      url: `https://host/?key=${KEY}`,
      requestBodyValues: { key: KEY },
      responseHeaders: { 'x-echo': KEY },
      responseBody: KEY,
      statusCode,
      cause: new Error(KEY),
      isRetryable: false,
    });

  it.each<[string, unknown, string]>([
    ['an HTTP error', apiError(401), 'HTTP 401'],
    ['an error after retries', new RetryError({ message: KEY, reason: 'maxRetriesExceeded', errors: [apiError(429)] }), 'HTTP 429'],
    ['no reply at all', apiError(undefined), 'no HTTP reply'],
    ['anything else', new Error(KEY, { cause: new Error(KEY) }), 'no HTTP reply'],
  ])('of %s names the model and the status, and nothing else', (_name, error, status) => {
    const made = providerError('voyage:rerank-3', error);
    expect(made.message).toBe(`voyage:rerank-3 failed (${status})`);
    expect(made.cause).toBeUndefined();
    expect(Object.keys(made)).toEqual([]);
    expect(inspect(made, { depth: 9 })).not.toContain(KEY);
  });

  it('is what an embedder throws', async () => {
    const model = new MockEmbeddingModelV4({
      doEmbed: async () => {
        throw apiError(400);
      },
    });
    const error = await embedderFor('voyage:voyage-4-large', model, {}).embed('query', ['x']).catch((e: unknown) => e);
    expect((error as Error).message).toBe('voyage:voyage-4-large failed (HTTP 400)');
    expect(inspect(error, { depth: 9 })).not.toContain(KEY);
  });

  it('is what a real reply with the key in it becomes', async () => {
    const { fetch } = fakeFetch({ detail: `no such key ${KEY}` }, 403);
    const embedder = createProviders({ env, usage: {}, fetch }).embedder('voyage:voyage-4-lite');
    const error = await embedder.embed('document', ['x']).catch((e: unknown) => e);
    expect((error as Error).message).toBe('voyage:voyage-4-lite failed (HTTP 403)');
    expect(inspect(error, { depth: 9 })).not.toContain(KEY);
  });
});

describe('what a run is missing', () => {
  const problems = (given: Record<string, string>, names: Parameters<ReturnType<typeof createProviders>['problems']>[0], fetch?: typeof globalThis.fetch) =>
    createProviders({ env: given, usage: {}, fetch }).problems(names);

  it('names each key once, and only those the models need', async () => {
    expect(await problems({}, ['voyage:voyage-4-lite', 'voyage:voyage-4-lite', 'none'])).toEqual(['voyage:voyage-4-lite needs VOYAGE_API_KEY, which is not set.']);
    expect(await problems({ VOYAGE_API_KEY: '  ' }, ['voyage:rerank-3', 'anthropic:claude-haiku-5-5'])).toEqual([
      'voyage:rerank-3 needs VOYAGE_API_KEY, which is not set.',
      'anthropic:claude-haiku-5-5 needs ANTHROPIC_API_KEY, which is not set.',
    ]);
    expect(await problems(env, ['voyage:rerank-3', 'anthropic:claude-haiku-5-5', 'none'])).toEqual([]);
  });

  const ollama = 'ollama:qwen3-embedding:0.6b';

  it('asks Ollama for the model', async () => {
    const has = fakeFetch({ models: [{ name: 'qwen3-embedding:0.6b' }] });
    expect(await problems({}, [ollama], has.fetch)).toEqual([]);
    expect(has.sent.map((s) => s.url)).toEqual(['http://127.0.0.1:11434/api/tags']);
    expect(await problems({}, [ollama], fakeFetch({ models: [] }).fetch)).toEqual([expect.stringContaining('ollama pull qwen3-embedding:0.6b')]);
  });

  it('says when Ollama does not answer', async () => {
    expect(await problems({}, [ollama])).toEqual([expect.stringContaining("Ollama isn't answering")]);
  });
});
