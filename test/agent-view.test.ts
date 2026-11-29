import { describe, expect, it } from 'vitest';
import { AGENT_LIST_LIMIT, listContainerForAgent, listForAgent, statsForAgent } from '../src/core/agentView';
import type { FollowUp } from '../src/core/ledger';

const NOW = Date.UTC(2026, 10, 27, 12);
const DAY = 86_400_000;

function make(id: string, patch: Partial<FollowUp> = {}): FollowUp {
  return {
    id,
    fingerprint: id,
    action: `action ${id}`,
    quote: `I will finish ${id}`,
    owner: { accountId: 'acct-1', name: 'Ana Example' },
    author: { accountId: 'acct-2', name: 'Ben Example' },
    confidence: 'high',
    due: null,
    source: {
      product: 'jira',
      kind: 'comment',
      containerId: '10001',
      containerKey: 'ABC-1',
      title: 'Launch plan',
      itemId: 'c1',
      url: 'https://example.atlassian.net/browse/ABC-1',
    },
    status: 'open',
    createdAt: NOW - 10 * DAY,
    updatedAt: NOW - DAY,
    nudges: [],
    history: [],
    ...patch,
  };
}

function dueIn(ms: number): NonNullable<FollowUp['due']> {
  return { day: '2026-11-28', phrase: 'tomorrow', precision: 'day', at: NOW + ms };
}

describe('agentView', () => {
  it('filters by status', () => {
    const open = make('open');
    const kept = make('kept', { status: 'kept' });
    const result = listForAgent([open, kept], { status: 'kept' }, NOW);
    expect(result.promises.map((f) => f.id)).toEqual(['kept']);
    expect(result.total).toBe(1);
  });

  it('filters owner by account id and display-name substring without case sensitivity', () => {
    const ana = make('ana');
    const kai = make('kai', { owner: { accountId: 'acct-9', name: 'Kai Example' } });
    expect(listForAgent([ana, kai], { owner: 'ACCT-9' }, NOW).promises.map((f) => f.id)).toEqual(['kai']);
    expect(listForAgent([ana, kai], { owner: 'ana ex' }, NOW).promises.map((f) => f.id)).toEqual(['ana']);
  });

  it('filters by timing and shapes the due time and source', () => {
    const overdue = make('overdue', { due: dueIn(-2 * DAY) });
    const soon = make('soon', { due: dueIn(2 * DAY) });
    const result = listForAgent([overdue, soon], { timing: 'overdue' }, NOW);
    expect(result.promises).toHaveLength(1);
    expect(result.promises[0]).toMatchObject({
      id: 'overdue',
      text: 'I will finish overdue',
      owner: 'Ana Example',
      due: new Date(NOW - 2 * DAY).toISOString(),
      timing: 'overdue',
      source: {
        product: 'jira',
        title: 'Launch plan',
        key: 'ABC-1',
        url: 'https://example.atlassian.net/browse/ABC-1',
      },
    });
  });

  it('truncates at 25 and keeps the total before truncation', () => {
    const items = Array.from({ length: AGENT_LIST_LIMIT + 5 }, (_, index) =>
      make(`p${index}`, { updatedAt: NOW - index * 1000 }),
    );
    const result = listForAgent(items, {}, NOW);
    expect(result.total).toBe(AGENT_LIST_LIMIT + 5);
    expect(result.count).toBe(AGENT_LIST_LIMIT);
    expect(result.promises).toHaveLength(AGENT_LIST_LIMIT);
    expect(result.promises[0]?.id).toBe('p0');
  });

  it('excludes dismissed promises and returns an empty result', () => {
    const result = listForAgent([make('gone', { dismissed: true })], {}, NOW);
    expect(result).toEqual({ total: 0, count: 0, promises: [] });
  });

  it('scopes by container id or Jira key', () => {
    const wanted = make('wanted');
    const other = make('other', {
      source: { ...wanted.source, containerId: '10002', containerKey: 'ABC-2' },
    });
    expect(listContainerForAgent([wanted, other], 'jira', '10001', NOW).promises.map((f) => f.id)).toEqual(['wanted']);
    expect(listContainerForAgent([wanted, other], 'jira', 'abc-1', NOW).promises.map((f) => f.id)).toEqual(['wanted']);
    expect(listContainerForAgent([wanted, other], 'confluence', '10001', NOW).promises).toEqual([]);
  });

  it('returns the existing ledger stats shape', () => {
    expect(statsForAgent([make('open'), make('kept', { status: 'kept' })], NOW)).toEqual({
      open: 1,
      overdue: 0,
      dueThisWeek: 0,
      kept: 1,
      dropped: 0,
      keptOnTime: null,
    });
  });
});
