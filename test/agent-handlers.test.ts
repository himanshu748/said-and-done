import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FollowUp } from '../src/core/ledger';

const mocks = vi.hoisted(() => ({
  listFollowUps: vi.fn(),
  listForContainer: vi.fn(),
  visibleIssueIds: vi.fn(),
  visiblePageIds: vi.fn(),
}));

vi.mock('../src/store', () => ({
  listFollowUps: mocks.listFollowUps,
  listForContainer: mocks.listForContainer,
}));

vi.mock('../src/site', () => ({
  visibleIssueIds: mocks.visibleIssueIds,
  visiblePageIds: mocks.visiblePageIds,
}));

const { listPromises, promiseStats, promisesForItem, ownerQueue } = await import('../src/agent');
const NOW = Date.UTC(2026, 10, 27, 12);

function make(id: string, containerId = '10001', containerKey = 'ABC-1'): FollowUp {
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
      containerId,
      containerKey,
      title: 'Launch plan',
      itemId: 'c1',
      url: 'https://example.atlassian.net/browse/ABC-1',
    },
    status: 'open',
    createdAt: NOW,
    updatedAt: NOW,
    nudges: [],
    history: [],
  };
}

describe('agent action handlers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.visibleIssueIds.mockResolvedValue(new Set(['10001']));
    mocks.visiblePageIds.mockResolvedValue(new Set(['page1']));
  });

  it('lists only follow-ups whose sources are visible to the calling user', async () => {
    mocks.listFollowUps.mockResolvedValue([make('visible'), make('hidden', '10002', 'ABC-2')]);

    const result = await listPromises({});

    expect(result).toMatchObject({ total: 1, count: 1 });
    expect((result as { promises: { id: string }[] }).promises.map((f) => f.id)).toEqual(['visible']);
    expect(mocks.visibleIssueIds).toHaveBeenCalledExactlyOnceWith(['10001', '10002']);
  });

  it('returns only visible open and slipping promises for an exact account ID', async () => {
    const wanted = make('wanted');
    mocks.listFollowUps.mockResolvedValue([
      wanted, { ...make('slipping'), status: 'slipping' },
      { ...make('same-name'), owner: { ...wanted.owner, accountId: 'acct-2' } },
      { ...make('closed'), status: 'kept' },
      { ...make('dismissed'), dismissed: true },
      make('hidden', '10002'),
    ]);
    const result = await ownerQueue({ accountId: 'acct-1' });
    expect(result).toMatchObject({ total: 2, count: 2 });
    expect((result as { promises: { id: string }[] }).promises.map(({ id }) => id).sort()).toEqual(['slipping', 'wanted']);
    expect(await ownerQueue({ accountId: 'Ana Example' })).toMatchObject({ total: 0 });
    mocks.visibleIssueIds.mockRejectedValue(new Error('jira unavailable'));
    expect(await ownerQueue({ accountId: 'acct-1' })).toMatchObject({ error: 'visibility_unavailable' });
  });

  it('rejects an unknown filter before reading the store', async () => {
    expect(await listPromises({ status: 'done' })).toMatchObject({ error: 'invalid_input' });
    expect(mocks.listFollowUps).not.toHaveBeenCalled();
  });

  it('uses container storage for a numeric id and key fallback for a Jira key', async () => {
    const wanted = make('wanted');
    mocks.listForContainer.mockResolvedValue([wanted]);
    expect(await promisesForItem({ product: 'jira', containerId: '10001' })).toMatchObject({ total: 1 });
    expect(mocks.listForContainer).toHaveBeenCalledExactlyOnceWith('jira', '10001');

    mocks.listFollowUps.mockResolvedValue([wanted, make('other', '10002', 'ABC-2')]);
    expect(await promisesForItem({ product: 'jira', containerId: 'ABC-1' })).toMatchObject({ total: 1 });
    expect(mocks.listFollowUps).toHaveBeenCalledTimes(1);
  });

  it('never returns unfiltered data when visibility cannot be confirmed', async () => {
    mocks.listFollowUps.mockResolvedValue([make('visible')]);
    mocks.visibleIssueIds.mockRejectedValue(new Error('jira unavailable'));

    expect(await listPromises({})).toEqual({
      error: 'visibility_unavailable',
      message: 'Could not confirm which sources are visible.',
    });
  });

  it('returns ledger stats for visible follow-ups', async () => {
    mocks.listFollowUps.mockResolvedValue([make('visible'), { ...make('hidden', '10002', 'ABC-2'), status: 'kept' as const }]);

    expect(await promiseStats({})).toEqual({
      open: 1,
      overdue: 0,
      dueThisWeek: 0,
      kept: 0,
      dropped: 0,
      keptOnTime: null,
    });
  });
});
