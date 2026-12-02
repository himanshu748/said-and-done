import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { replayOwnerQueue, sampleQueues } from './bridge-mock';
import './owner-queue-demo.css';

function ActionReplay() {
  const [snapshot, setSnapshot] = useState<{ accountId: string; jiraOnly: boolean } | null>(null);
  const result = snapshot && replayOwnerQueue(snapshot.accountId, new Set(snapshot.jiraOnly ? ['jira'] : ['jira', 'confluence']));
  return (
    <section className="fixture-action" aria-labelledby="fixture-action-title">
      <h2 id="fixture-action-title">Try a Promise Keeper action</h2>
      <p>Run the read-only <code>owner-queue</code> filter on fixtures and see how the result changes when the caller cannot see Confluence. No native Rovo invocation or live permission check.</p>
      <form className="fixture-action__form" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setSnapshot({ accountId: String(data.get('owner')), jiraOnly: data.get('access') === 'jira' });
      }}>
        <label>Fixture account ID
          <select name="owner" defaultValue="a-design">
            {sampleQueues.map(({ owner }) => <option key={owner.accountId} value={owner.accountId}>{owner.name} · {owner.accountId}</option>)}
          </select>
        </label>
        <label>Fixture caller access
          <select name="access">
            <option value="both">Jira and Confluence</option>
            <option value="jira">Jira only</option>
          </select>
        </label>
        <button className="btn btn--primary" type="submit">Run action replay</button>
      </form>
      <div className="fixture-action__result" role="region" aria-label="Action response" aria-live="polite">
        {snapshot && result && <>
          <h3>Action result</h3>
          <p><code>owner-queue</code> · <code>{JSON.stringify({ accountId: snapshot.accountId })}</code> · {snapshot.jiraOnly ? 'Jira-only fixture access' : 'Jira and Confluence fixture access'}</p>
          <p>{result.total} visible open or slipping {result.total === 1 ? 'promise' : 'promises'}</p>
          {result.promises.length === 0 ? <p>No visible promises for this owner.</p> : result.promises.map(({ id, text, source, timing, status }) => (
            <article key={id}>
              <blockquote>{text}</blockquote>
              <p>{source.product === 'jira' ? 'Jira' : 'Confluence'} · {source.key} · {source.title} · {status} · {timing}</p>
            </article>
          ))}
        </>}
      </div>
    </section>
  );
}

const root = document.getElementById('owner-queue-demo');
if (root) createRoot(root).render(
  <section aria-labelledby="owner-queue-title" style={{ maxWidth: '68rem', margin: '1rem auto', padding: '0 1rem' }}>
    <ActionReplay />
    <h2 id="owner-queue-title">Same name, separate owner queues</h2>
    <p>Full-access fixture examples: both owners are named Alex Chen. The owner-queue filter uses the exact account ID, not the display name. No live Jira, Confluence, or Rovo call.</p>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 18rem), 1fr))', gap: '1rem' }}>
      {sampleQueues.map(({ owner, queue }) => (
        <section key={owner.accountId} aria-label={owner.accountId} style={{ border: '1px solid var(--line, currentColor)', borderRadius: '.75rem', padding: '0 1rem' }}>
          <h3>{owner.name} · <code>{owner.accountId}</code></h3>
          <p>{queue.total} open promise{queue.total === 1 ? '' : 's'}</p>
          {queue.promises.map(({ id, text, source }) => (
            <article key={id}>
              <blockquote>{text}</blockquote>
              <p>{source.product === 'jira' ? 'Jira' : 'Confluence'} · {source.key} · {source.title}</p>
            </article>
          ))}
        </section>
      ))}
    </div>
  </section>,
);
