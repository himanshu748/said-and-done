import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';

vi.mock('@forge/resolver', () => ({
  default: class {
    define(): void {}
    getDefinitions(): Record<string, never> {
      return {};
    }
  },
}));

vi.mock('@forge/api', () => ({
  default: {
    asApp: () => ({}),
    asUser: () => ({}),
  },
  route: (strings: TemplateStringsArray, ...values: string[]) =>
    strings.reduce((path, part, index) => path + part + encodeURIComponent(values[index] ?? ''), ''),
}));

vi.mock('@forge/kvs', () => ({
  kvs: {
    get: vi.fn(),
    set: vi.fn(),
    query: vi.fn(),
  },
  WhereConditions: { beginsWith: (value: string) => value },
}));

interface Manifest {
  modules: Record<string, Record<string, unknown>[]>;
  resources: { key: string; path: string }[];
}

const root = join(import.meta.dirname, '..');
const manifest = parse(readFileSync(join(root, 'manifest.yml'), 'utf8')) as Manifest;
const mod = (name: string) => manifest.modules[name] ?? [];
const keys = (name: string) => mod(name).map((m) => m.key as string);
const ACTION_KEYS = ['list-promises', 'promise-stats', 'promises-for-item', 'owner-queue'];

describe('Rovo manifest contract', () => {
  it('declares the Promise Keeper agent and exposes the same read-only actions through MCP', () => {
    const agent = mod('rovo:agent').find((m) => m.key === 'promise-keeper');
    expect(agent).toBeDefined();
    expect(agent?.name).toBe('Promise Keeper');
    expect(agent?.actions).toEqual(ACTION_KEYS);
    const server = mod('rovo:mcp').find((m) => m.key === 'promise-keeper-mcp');
    expect(server?.tools).toEqual(ACTION_KEYS);
    for (const action of mod('action').filter((m) => ACTION_KEYS.includes(m.key as string))) {
      expect(action.actionVerb).toBe('GET');
    }
  });

  it('points every agent and MCP action at an existing action function', () => {
    const actionKeys = new Set(keys('action'));
    const functionKeys = new Set(keys('function'));
    for (const key of ACTION_KEYS) {
      expect(actionKeys.has(key)).toBe(true);
      const action = mod('action').find((m) => m.key === key);
      expect(functionKeys.has(action?.function as string)).toBe(true);
    }
  });

  it('maps the action functions to handlers actually exported by src/index.ts', async () => {
    const index = await import('../src/index') as unknown as Record<string, unknown>;
    const wanted = new Set(['list-promises-fn', 'promise-stats-fn', 'promises-for-item-fn', 'owner-queue-fn']);
    for (const fn of mod('function').filter((m) => wanted.has(m.key as string))) {
      const handler = fn.handler as string;
      expect(handler.startsWith('index.')).toBe(true);
      const exported = handler.slice('index.'.length);
      expect(typeof index[exported], `${handler} should be exported`).toBe('function');
    }
  });

  it('uses an existing prompt resource and three conversation starters', () => {
    const agent = mod('rovo:agent').find((m) => m.key === 'promise-keeper');
    const prompt = agent?.prompt as string;
    const match = /^resource:([^;]+);(.+)$/.exec(prompt);
    expect(match).not.toBeNull();
    const resource = manifest.resources.find((r) => r.key === match?.[1]);
    expect(resource).toBeDefined();
    expect(existsSync(join(root, resource?.path ?? '', match?.[2] ?? ''))).toBe(true);
    expect(agent?.conversationStarters).toHaveLength(3);
  });
});
