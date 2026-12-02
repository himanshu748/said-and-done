/**
 * Mock of the parts of @forge/bridge the UI uses, selected by vite.config.e2e.ts.
 * Query: module=jira-ledger (default) | jira-issue-promises | confluence-ledger | confluence-page-promises
 *        empty=1 starts with no promises      theme=dark
 * Calls are recorded on window.__sdCalls and router navigations on window.__sdNav.
 */
import { dayInZone, endOfDayInZone, parseDue } from '../../../src/core/dates';
import { ownerQueueForAgent } from '../../../src/core/agentView';
import type { FollowUp } from '../../../src/core/ledger';

declare global {
  interface Window {
    __sdCalls?: { name: string; payload: unknown }[];
    __sdNav?: string[];
    __sdAllowStartup?: boolean;
    __sdAllowScanRefresh?: boolean;
  }
}

const params = new URLSearchParams(window.location.search);
const moduleKey = params.get('module') ?? 'jira-ledger';
const NOW = Date.UTC(2026, 10, 25, 10);
const ndaCreatedAt = Date.UTC(2026, 10, 20, 10);
const lead = { accountId: 'a-legal', name: 'Legal lead' };
const design = { accountId: 'a-design', name: params.get('duplicateOwner') === '1' ? lead.name : 'Design lead' };

function item(id: string, action: string, quote: string, extra: Partial<FollowUp> = {}): FollowUp {
  const createdAt = extra.createdAt ?? NOW - 86_400_000;
  const due = parseDue(quote, dayInZone(new Date(createdAt), 'UTC'));
  return {
    id,
    fingerprint: id,
    action,
    quote,
    owner: lead,
    author: lead,
    confidence: 'high',
    due: due && { ...due, at: endOfDayInZone(due.day, 'UTC') },
    source: { product: 'jira', kind: 'comment', containerId: '10001', containerKey: 'LEO-4', title: 'Vendor MSA renewal', itemId: '2000' + id, url: '/browse/LEO-4' },
    status: 'open',
    createdAt,
    updatedAt: createdAt,
    nudges: [],
    history: [{ at: createdAt, what: 'Promise found' }],
    ...extra,
  };
}

let items: FollowUp[] =
  params.get('empty') === '1'
    ? []
    : [
        item('1', 'send the redlined MSA', "I'll send the redlined MSA by Tuesday."),
        item('2', 'share the final banner set', 'I will share the final banner set tomorrow', { owner: design, author: design }),
        item('3', 'book the review session', "I'll book the review session next Tuesday", { confidence: 'medium' }),
        item('4', 'update the checklist', "I'll update the checklist."),
        item('5', 'file the signed NDA', "I'll file the signed NDA by Monday", { createdAt: ndaCreatedAt, status: 'kept', history: [{ at: ndaCreatedAt, what: 'Promise found' }, { at: NOW - 2e8, what: 'Kept — Legal lead replied' }] }),
      ];

window.__sdCalls = [];
window.__sdNav = [];

const legalOwner = { ...lead, name: 'Alex Chen' };
const designOwner = { ...design, name: 'Alex Chen' };
const queueItems = [
  item('queue-legal', 'review the renewal clause', "I'll review the renewal clause by Tuesday.", { owner: legalOwner, author: legalOwner }),
  item('queue-design', 'upload the launch artwork', "I'll upload the launch artwork tomorrow.", {
    owner: designOwner, author: designOwner,
    source: { product: 'confluence', kind: 'comment', containerId: '10002', containerKey: 'DESIGN-42', title: 'Launch assets', itemId: '20002', url: '/wiki/spaces/DESIGN/pages/10002' },
  }),
];

export function replayOwnerQueue(accountId: string, visibleProducts: ReadonlySet<FollowUp['source']['product']>) {
  return ownerQueueForAgent(queueItems.filter(({ source }) => visibleProducts.has(source.product)), accountId, NOW);
}

export const sampleQueues = [legalOwner, designOwner].map((owner) => ({
  owner, queue: replayOwnerQueue(owner.accountId, new Set(['jira', 'confluence'])),
}));

function stats() {
  const live = items.filter((f) => !f.dismissed).filter((f) => f.status === 'open' || f.status === 'slipping');
  return { open: live.length, overdue: live.filter((f) => f.due && f.due.at < NOW).length, dueThisWeek: live.filter((f) => f.due && f.due.at >= NOW && f.due.at - NOW < 7 * 86_400_000).length, kept: items.filter((f) => f.status === 'kept').length, dropped: 0, keptOnTime: 100 };
}

export async function invoke(name: string, payload?: Record<string, unknown>): Promise<unknown> {
  window.__sdCalls?.push({ name, payload });
  await new Promise((r) => setTimeout(r, 30));
  if (name === 'list') {
    if (params.get('startupError') === 'list' && !window.__sdAllowStartup) throw new Error('Could not load promises');
    if (params.get('failScanRefresh') === '1' && !window.__sdAllowScanRefresh && window.__sdCalls?.some((call) => call.name === 'scan')) {
      throw new Error('Could not load promises after scanning');
    }
    if (params.get('holdScanRefresh') === '1' && window.__sdCalls?.some((call) => call.name === 'scan')) {
      while (!window.__sdAllowScanRefresh) await new Promise((resolve) => setTimeout(resolve, 20));
    }
    const now = params.has('advanceLedgerClock') && (window.__sdCalls?.filter((call) => call.name === 'list').length ?? 0) > 1 ? NOW + 2000 : NOW;
    return { product: moduleKey.startsWith('confluence') ? 'confluence' : 'jira', now, viewer: 'a-legal', scoped: !moduleKey.endsWith('ledger'), items, stats: stats() };
  }
  if (name === 'setStatus' || name === 'setDue') {
    const f = items.find((x) => x.id === payload?.['id']);
    if (!f) throw new Error('missing');
    const next: FollowUp =
      name === 'setStatus'
        ? { ...f, updatedAt: NOW + 1000, status: payload?.['status'] as FollowUp['status'], history: [...f.history, { at: NOW + 1000, what: `${String(payload?.['status'])} by Legal lead` }] }
        : { ...f, due: { day: String(payload?.['day']), phrase: 'set by hand', precision: 'day', at: Date.parse(`${String(payload?.['day'])}T23:59:59Z`) } };
    items = items.map((x) => (x.id === f.id ? next : x));
    return next;
  }
  if (name === 'dismiss') {
    const f = items.find((x) => x.id === payload?.['id']);
    if (!f) throw new Error('missing');
    const next: FollowUp = { ...f, dismissed: Boolean(payload?.['dismissed']) };
    items = items.map((x) => (x.id === f.id ? next : x));
    return next;
  }
  if (name === 'scan') {
    items = [...items, item('9', 'send the onboarding pack', "I'll send the onboarding pack by Dec 3")];
    return { scanned: 12, found: 1, partial: params.get('partialScan') === '1' };
  }
  throw new Error(`unknown ${name}`);
}

export const view = {
  getContext: async () => {
    if (params.get('startupError') === 'context' && !window.__sdAllowStartup) throw new Error('Could not load the Atlassian context');
    return { moduleKey, extension: {}, siteUrl: 'https://example.atlassian.net' };
  },
  theme: {
    enable: async () => {
      document.documentElement.dataset['colorMode'] = params.get('theme') === 'dark' ? 'dark' : 'light';
    },
  },
};

export const router = {
  navigate: async (url: string) => {
    window.__sdNav?.push(url);
  },
};
