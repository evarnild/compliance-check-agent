import { describe, expect, it } from 'vitest';
import { runDbCommand, type DbDeps, type DockerResult } from './db-commands.ts';

function fakes(docker: (args: readonly string[]) => DockerResult) {
  const out: string[] = [];
  const calls: string[][] = [];
  const deps: DbDeps = {
    env: {},
    root: 'C:\\src\\project',
    log: (line) => out.push(line),
    error: (line) => out.push(line),
    docker: (args) => {
      calls.push([...args]);
      return docker(args);
    },
  };
  return { deps, calls, text: () => out.join('\n') };
}

const ok: DockerResult = { status: 0, stdout: '29.0.0\n', missing: false };

describe('db up and down', () => {
  it('starts the server and waits until it is healthy', async () => {
    const f = fakes(() => ok);
    expect(await runDbCommand(['up'], f.deps)).toBe(0);
    expect(f.calls.at(-1)).toEqual(['compose', '-f', 'compose.yaml', 'up', '-d', '--wait']);
  });

  it.each<[string, DockerResult]>([
    ['the engine refuses the connection', { status: 1, stdout: '', missing: false }],
    ['docker exits 0 without a server version', { status: 0, stdout: '\n', missing: false }],
  ])('says Docker is not running when %s', async (_name, result) => {
    const f = fakes(() => result);
    expect(await runDbCommand(['up'], f.deps)).toBe(1);
    expect(f.text()).toMatch(/Docker isn't running/);
    expect(f.calls).toHaveLength(1);
  });

  it('says so when docker is not installed', async () => {
    const f = fakes(() => ({ status: null, stdout: '', missing: true }));
    expect(await runDbCommand(['up'], f.deps)).toBe(1);
    expect(f.text()).toMatch(/docker was not found/);
  });

  it('passes on a failing compose run', async () => {
    const f = fakes((args) => (args[0] === 'info' ? ok : { status: 17, stdout: '', missing: false }));
    expect(await runDbCommand(['up'], f.deps)).toBe(17);
  });

  it('stops the server without removing the volume', async () => {
    const f = fakes(() => ok);
    expect(await runDbCommand(['down'], f.deps)).toBe(0);
    expect(f.calls.at(-1)).toEqual(['compose', '-f', 'compose.yaml', 'down']);
  });

  it('rejects an unknown command without touching anything', async () => {
    const f = fakes(() => ok);
    expect(await runDbCommand(['drop'], f.deps)).toBe(1);
    expect(f.calls).toEqual([]);
    expect(f.text()).toMatch(/up\|down/);
  });
});
