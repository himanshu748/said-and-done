import { sortForLedger, stats as ledgerStats, timing as timingOf, type FollowUp, type Stats, type Status, type Timing } from './ledger';

export const AGENT_LIST_LIMIT = 25;

export interface AgentListInput {
  status?: Status;
  owner?: string;
  timing?: Timing;
}

export interface AgentPromise {
  id: string;
  text: string;
  owner: string;
  status: Status;
  due: string | null;
  timing: Timing;
  source: {
    product: FollowUp['source']['product'];
    title: string;
    key: string;
    url: string | null;
  };
}

export interface AgentListResult {
  total: number;
  count: number;
  promises: AgentPromise[];
}

function active(items: FollowUp[]): FollowUp[] {
  return items.filter((f) => !f.dismissed);
}

export function toAgentPromise(f: FollowUp, now: number): AgentPromise {
  return {
    id: f.id,
    text: f.quote,
    owner: f.owner.name,
    status: f.status,
    due: f.due ? new Date(f.due.at).toISOString() : null,
    timing: timingOf(f, now),
    source: {
      product: f.source.product,
      title: f.source.title,
      key: f.source.containerKey,
      url: f.source.url || null,
    },
  };
}

function matchesOwner(f: FollowUp, owner: string | undefined): boolean {
  const query = owner?.trim().toLowerCase();
  if (!query) return true;
  return f.owner.accountId.toLowerCase() === query || f.owner.name.toLowerCase().includes(query);
}

export function listForAgent(items: FollowUp[], input: AgentListInput, now: number): AgentListResult {
  const filtered = active(items).filter(
    (f) =>
      (!input.status || f.status === input.status) &&
      (!input.timing || timingOf(f, now) === input.timing) &&
      matchesOwner(f, input.owner),
  );
  const sorted = sortForLedger(filtered);
  const promises = sorted.slice(0, AGENT_LIST_LIMIT).map((f) => toAgentPromise(f, now));
  return { total: sorted.length, count: promises.length, promises };
}

export function statsForAgent(items: FollowUp[], now: number): Stats {
  return ledgerStats(active(items), now);
}

export function ownerQueueForAgent(items: FollowUp[], accountId: string, now: number): AgentListResult {
  return listForAgent(items.filter((item) =>
    item.owner.accountId === accountId && (item.status === 'open' || item.status === 'slipping'),
  ), {}, now);
}

export function listContainerForAgent(items: FollowUp[], product: FollowUp['source']['product'], containerId: string, now: number): AgentListResult {
  const wanted = containerId.trim().toLowerCase();
  const scoped = items.filter(
    (f) =>
      f.source.product === product &&
      (f.source.containerId === containerId.trim() || f.source.containerKey.toLowerCase() === wanted),
  );
  return listForAgent(scoped, {}, now);
}
