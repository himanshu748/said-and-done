import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { FollowUp } from '../src/core/ledger';

const { listFollowUps, getFollowUp, saveFollowUp, claimReminder, releaseReminder, requestJira, requestConfluence } = vi.hoisted(() => ({
  listFollowUps: vi.fn(),
  getFollowUp: vi.fn(),
  saveFollowUp: vi.fn(),
  claimReminder: vi.fn(),
  releaseReminder: vi.fn(),
  requestJira: vi.fn(),
  requestConfluence: vi.fn(),
}));

vi.mock('../src/store', () => ({ listFollowUps, getFollowUp, saveFollowUp, claimReminder, releaseReminder }));
vi.mock('@forge/api', () => ({
  default: { asApp: () => ({ requestJira, requestConfluence }) },
  route: (strings: TemplateStringsArray, ...values: string[]) => String.raw(strings, ...values),
}));
vi.mock('../src/resolver', () => ({ handler: {} }));
vi.mock('../src/agent', () => ({ listPromises: vi.fn(), promiseStats: vi.fn(), promisesForItem: vi.fn() }));

const { sendReminders } = await import('../src/index');
const now = Date.UTC(2026, 10, 24, 12);
const person = { accountId: 'acc', name: 'Sam' };
const due = { day: '2026-11-23', phrase: 'by Monday', precision: 'day' as const, at: now - 86_400_000 };
const record: FollowUp = {
  id: 'promise',
  fingerprint: 'promise',
  action: 'send the redlines',
  quote: "I'll send the redlines by Monday",
  owner: person,
  author: person,
  confidence: 'high',
  due,
  source: { product: 'jira', kind: 'comment', containerId: '10001', containerKey: 'LEO-4', title: 'Vendor MSA', itemId: '1', url: 'https://x/browse/LEO-4' },
  status: 'open',
  createdAt: now - 2 * 86_400_000,
  updatedAt: now - 2 * 86_400_000,
  nudges: [],
  history: [],
};

beforeEach(() => {
  requestJira.mockResolvedValue(new Response(null, { status: 201 }));
  requestConfluence.mockResolvedValue(new Response(null, { status: 201 }));
});

afterEach(() => {
  vi.resetAllMocks();
  vi.useRealTimers();
});

it.each([
  { ...record, status: 'kept' },
  { ...record, due: { ...due, day: '2026-11-27', at: now + 3 * 86_400_000 } },
  undefined,
])('skips a reminder when its listed snapshot is no longer owed', async (current) => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  listFollowUps.mockResolvedValue([record]);
  getFollowUp.mockResolvedValue(current);

  await sendReminders();

  expect(requestJira).not.toHaveBeenCalled();
  expect(claimReminder).not.toHaveBeenCalled();
  expect(saveFollowUp).not.toHaveBeenCalled();
});

it('posts and records a reminder that the current promise still owes', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  listFollowUps.mockResolvedValue([record]);
  getFollowUp.mockResolvedValue(record);
  claimReminder.mockResolvedValue(true);

  await sendReminders();

  expect(requestJira).toHaveBeenCalledOnce();
  expect(saveFollowUp).toHaveBeenCalledWith(expect.objectContaining({ id: 'promise', nudges: ['overdue'] }));
});

it('does not repost after Jira accepted the reminder but saving the ledger receipt failed', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  listFollowUps.mockResolvedValue([record]);
  getFollowUp.mockResolvedValue(record);
  claimReminder.mockResolvedValueOnce(true).mockResolvedValue(false);
  saveFollowUp.mockRejectedValueOnce(new Error('receipt write failed'));

  await sendReminders();
  await sendReminders();

  expect(claimReminder.mock.calls).toEqual([
    [record.id, due.at, 'overdue'],
    [record.id, due.at, 'overdue'],
  ]);
  expect(requestJira).toHaveBeenCalledOnce();
  expect(releaseReminder).not.toHaveBeenCalled();
  expect(saveFollowUp).toHaveBeenCalledOnce();
});

it.each(['jira', 'confluence'] as const)('retries a %s reminder after HTTP 429 releases its claim', async (product) => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  const followUp = { ...record, source: { ...record.source, product } };
  listFollowUps.mockResolvedValue([followUp]);
  getFollowUp.mockResolvedValue(followUp);
  let claimed = false;
  claimReminder.mockImplementation(async () => {
    if (claimed) return false;
    claimed = true;
    return true;
  });
  releaseReminder.mockImplementation(async () => { claimed = false; });
  const post = product === 'jira' ? requestJira : requestConfluence;
  post.mockResolvedValueOnce(new Response(null, { status: 429 }));

  await sendReminders();
  expect(releaseReminder).toHaveBeenCalledExactlyOnceWith(record.id, due.at, 'overdue');
  expect(saveFollowUp).not.toHaveBeenCalled();

  await sendReminders();
  expect(post).toHaveBeenCalledTimes(2);
  expect(releaseReminder).toHaveBeenCalledOnce();
  expect(saveFollowUp).toHaveBeenCalledWith(expect.objectContaining({ nudges: ['overdue'] }));
});

it.each([new Error('connection interrupted'), new Response(null, { status: 502 })])(
  'keeps the claim when the comment outcome is unknown (%s)',
  async (failure) => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    listFollowUps.mockResolvedValue([record]);
    getFollowUp.mockResolvedValue(record);
    claimReminder.mockResolvedValueOnce(true).mockResolvedValue(false);
    if (failure instanceof Error) requestJira.mockRejectedValueOnce(failure);
    else requestJira.mockResolvedValueOnce(failure);

    await sendReminders();
    await sendReminders();

    expect(requestJira).toHaveBeenCalledOnce();
    expect(releaseReminder).not.toHaveBeenCalled();
    expect(saveFollowUp).not.toHaveBeenCalled();
  },
);
