import { useState } from 'react';
import type { FollowUp, Person } from '@core/ledger';
import { open } from './bridge';

export function OwnerDelta({ items, owner, now, scope }: { items: FollowUp[]; owner: Person; now: number; scope: string }) {
  const storageKey = `said-done:handoff:${scope}:${owner.accountId}`;
  const [since, setSince] = useState<number | null>(() => {
    try {
      const value = localStorage.getItem(storageKey);
      return value !== null && Number.isFinite(Number(value)) ? Number(value) : null;
    } catch {
      return null;
    }
  });
  const changes = since === null ? [] : items.filter((item) =>
    item.owner.accountId === owner.accountId && !item.dismissed &&
    (item.createdAt > since || item.updatedAt > since || item.history.some((event) => event.at > since)));
  return (
    <section className="handoff__draft" aria-label="Changes since last owner handoff">
      <h2>Changes since last handoff</h2>
      <p>{owner.name} · Current ledger only. The handoff date is saved in this browser.</p>
      {since === null ? <p>No handoff recorded for this owner yet.</p> : <>
        <p>Since <time dateTime={new Date(since).toISOString()}>{new Date(since).toLocaleString()}</time></p>
        {!changes.length && <p>No visible promise changes.</p>}
        {changes.length > 0 && <ul>
          {changes.map((item) => <li key={item.id}>
            <strong>{item.action}</strong> · {item.status}
            <p>{item.createdAt > since ? 'New promise. ' : ''}{item.history.filter((event) => event.at > since).map((event) => event.what).join(' · ')}</p>
            <button className="btn btn--ghost" type="button" onClick={() => open(item.source.url)}>{item.source.containerKey} · {item.source.title}</button>
          </li>)}
        </ul>}
      </>}
      <button className="btn btn--ghost" type="button" onClick={() => {
        const at = Math.max(now, ...items.filter((item) => item.owner.accountId === owner.accountId).map((item) => item.updatedAt));
        try { localStorage.setItem(storageKey, String(at)); } catch { /* session-only */ }
        setSince(at);
      }}>Record owner handoff</button>
    </section>
  );
}
