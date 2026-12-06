import { kvs, WhereConditions } from '@forge/kvs';
import type { FollowUp, Nudge, Source } from './core/ledger';

const PREFIX = 'fu:';

export const getFollowUp = (id: string): Promise<FollowUp | undefined> => kvs.get<FollowUp>(PREFIX + id);

export async function saveFollowUp(f: FollowUp): Promise<void> {
  await kvs.set(PREFIX + f.id, f);
}

const reminderKey = (id: string, dueAt: number, kind: Nudge): string => `reminder:${id}:${dueAt}:${kind}`;

export async function claimReminder(id: string, dueAt: number, kind: Nudge): Promise<boolean> {
  const key = reminderKey(id, dueAt, kind);
  try {
    await kvs.set(key, true, { keyPolicy: 'FAIL_IF_EXISTS', ttl: { value: 14, unit: 'DAYS' } });
    return true;
  } catch (error) {
    if (await kvs.get(key) === true) return false;
    throw error;
  }
}

export const releaseReminder = (id: string, dueAt: number, kind: Nudge): Promise<void> =>
  kvs.delete(reminderKey(id, dueAt, kind));

export async function listFollowUps(): Promise<FollowUp[]> {
  const out: FollowUp[] = [];
  let cursor: string | undefined;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith(PREFIX)).limit(100);
    if (cursor) q = q.cursor(cursor);
    const page = await q.getMany<FollowUp>();
    for (const r of page.results) out.push(r.value);
    cursor = page.nextCursor;
  } while (cursor);
  return out;
}

export async function listForContainer(product: Source['product'], containerId: string): Promise<FollowUp[]> {
  return (await listFollowUps()).filter((f) => f.source.product === product && f.source.containerId === containerId);
}
