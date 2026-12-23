// Vitest setup file: no test calls a provider (§3 spec, AC13). A forgotten fake
// fails here instead of spending money, and no key of the person running the
// tests can reach one.
const KEYS = ['VOYAGE_API_KEY', 'ANTHROPIC_API_KEY', 'CCA_EMBEDDING_MODEL', 'CCA_RERANKER'];
for (const name of KEYS) delete process.env[name];

globalThis.fetch = async () => {
  throw new Error('No network in tests: pass a fake model or a fake fetch');
};
