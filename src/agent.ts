import { listContainerForAgent, listForAgent, statsForAgent, type AgentListResult } from './core/agentView';
import type { FollowUp, Stats, Status, Timing } from './core/ledger';
import { visibleIssueIds, visiblePageIds } from './site';
import { listFollowUps, listForContainer } from './store';

export interface AgentErrorResult {
  error: 'invalid_input' | 'visibility_unavailable' | 'internal_error';
  message: string;
}

export type AgentActionResult = AgentListResult | Stats | AgentErrorResult;

export interface AgentDeps {
  listAll: () => Promise<FollowUp[]>;
  listContainer: (product: FollowUp['source']['product'], containerId: string) => Promise<FollowUp[]>;
  visible: (items: FollowUp[]) => Promise<FollowUp[]>;
  now: () => number;
}

const STATUSES = new Set<Status>(['open', 'slipping', 'kept', 'dropped']);
const TIMINGS = new Set<Timing>(['overdue', 'today', 'soon', 'later', 'undated']);

const invalid = (): AgentErrorResult => ({ error: 'invalid_input', message: 'The input was not valid.' });
const visibilityError = (): AgentErrorResult => ({ error: 'visibility_unavailable', message: 'Could not confirm which sources are visible.' });
const internalError = (): AgentErrorResult => ({ error: 'internal_error', message: 'The ledger could not be read.' });

export async function visibleForAgent(items: FollowUp[]): Promise<FollowUp[]> {
  const issueIds = [...new Set(items.filter((f) => f.source.product === 'jira').map((f) => f.source.containerId))];
  const pageIds = [...new Set(items.filter((f) => f.source.product === 'confluence').map((f) => f.source.containerId))];
  const [issues, pages] = await Promise.all([
    issueIds.length ? visibleIssueIds(issueIds) : Promise.resolve(new Set<string>()),
    pageIds.length ? visiblePageIds(pageIds) : Promise.resolve(new Set<string>()),
  ]);
  return items.filter((f) => (f.source.product === 'jira' ? issues.has(f.source.containerId) : pages.has(f.source.containerId)));
}

function textInput(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  return clean.length > 0 && clean.length <= max ? clean : null;
}

function payloadObject(payload: unknown): Record<string, unknown> {
  return typeof payload === 'object' && payload !== null ? payload as Record<string, unknown> : {};
}

async function readVisible(deps: AgentDeps, read: () => Promise<FollowUp[]>): Promise<{ ok: true; items: FollowUp[] } | { ok: false; result: AgentErrorResult }> {
  let items: FollowUp[];
  try {
    items = await read();
  } catch {
    return { ok: false, result: internalError() };
  }
  try {
    return { ok: true, items: await deps.visible(items) };
  } catch {
    return { ok: false, result: visibilityError() };
  }
}

export function createListPromisesHandler(deps: AgentDeps) {
  return async (payload: unknown): Promise<AgentActionResult> => {
    const body = payloadObject(payload);
    const input: { status?: Status; owner?: string; timing?: Timing } = {};
    if (body.status !== undefined) {
      if (typeof body.status !== 'string' || !STATUSES.has(body.status as Status)) return invalid();
      input.status = body.status as Status;
    }
    if (body.timing !== undefined) {
      if (typeof body.timing !== 'string' || !TIMINGS.has(body.timing as Timing)) return invalid();
      input.timing = body.timing as Timing;
    }
    if (body.owner !== undefined) {
      const owner = textInput(body.owner, 100);
      if (!owner) return invalid();
      input.owner = owner;
    }

    const read = await readVisible(deps, deps.listAll);
    if (!read.ok) return read.result;
    return listForAgent(read.items, input, deps.now());
  };
}

export function createPromiseStatsHandler(deps: AgentDeps) {
  return async (_payload?: unknown): Promise<AgentActionResult> => {
    const read = await readVisible(deps, deps.listAll);
    if (!read.ok) return read.result;
    return statsForAgent(read.items, deps.now());
  };
}

export function createOwnerQueueHandler(deps: AgentDeps) {
  return async (payload: unknown): Promise<AgentActionResult> => {
    const accountId = textInput(payloadObject(payload).accountId, 128);
    if (!accountId) return invalid();
    const read = await readVisible(deps, deps.listAll);
    if (!read.ok) return read.result;
    return listForAgent(read.items.filter((item) =>
      item.owner.accountId === accountId && (item.status === 'open' || item.status === 'slipping'),
    ), {}, deps.now());
  };
}

export function createPromisesForItemHandler(deps: AgentDeps) {
  return async (payload: unknown): Promise<AgentActionResult> => {
    const body = payloadObject(payload);
    const product = body.product;
    const containerId = textInput(body.containerId, 120);
    if ((product !== 'jira' && product !== 'confluence') || !containerId) return invalid();

    const read = await readVisible(deps, async () => {
      if (product === 'jira' && !/^\d+$/.test(containerId)) {
        const all = await deps.listAll();
        const wanted = containerId.toLowerCase();
        return all.filter((f) => f.source.product === product && f.source.containerKey.toLowerCase() === wanted);
      }
      return deps.listContainer(product, containerId);
    });
    if (!read.ok) return read.result;
    return listContainerForAgent(read.items, product, containerId, deps.now());
  };
}

const defaultDeps: AgentDeps = {
  listAll: listFollowUps,
  listContainer: listForContainer,
  visible: visibleForAgent,
  now: Date.now,
};

export const listPromises = createListPromisesHandler(defaultDeps);
export const promiseStats = createPromiseStatsHandler(defaultDeps);
export const promisesForItem = createPromisesForItemHandler(defaultDeps);
export const ownerQueue = createOwnerQueueHandler(defaultDeps);
