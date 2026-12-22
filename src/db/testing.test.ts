// The global setup itself: what it creates, it must also remove.
import { describe, expect, inject, it, vi } from 'vitest';
import type { TestProject } from 'vitest/node';
import { dropDatabase, listDatabases } from './admin.ts';
import setup from './testing.ts';

const migration = vi.hoisted(() => ({ fails: false, url: '' }));
vi.mock('./migrate.ts', async (original) => {
  const real = await original<typeof import('./migrate.ts')>();
  return {
    ...real,
    migrate: async (url: string, dir: string) => {
      migration.url = url;
      if (migration.fails) throw new Error('broken migration');
      return real.migrate(url, dir);
    },
  };
});

const server = inject('databaseUrl');
const nameIn = (url: string) => new URL(url).pathname.slice(1);
const project = (provide: (url: string) => void) => ({ provide: (_key: string, url: string) => provide(url) }) as unknown as TestProject;

describe('the global setup', () => {
  it('returns a teardown that removes the database it provided', async () => {
    migration.fails = false;
    let provided = '';
    const teardown = await setup(project((url) => (provided = url)));
    const name = nameIn(provided);
    try {
      expect(await listDatabases(server, name)).toEqual([name]);
      await teardown();
      expect(await listDatabases(server, name)).toEqual([]);
    } finally {
      await dropDatabase(server, name);
    }
  });

  it('removes the database when its migration fails', async () => {
    migration.fails = true;
    let provided = false;
    await expect(setup(project(() => (provided = true)))).rejects.toThrow('broken migration');
    const name = nameIn(migration.url);
    try {
      expect(name).toContain('_test_');
      expect(await listDatabases(server, name)).toEqual([]);
      expect(provided).toBe(false);
    } finally {
      await dropDatabase(server, name);
    }
  });
});
