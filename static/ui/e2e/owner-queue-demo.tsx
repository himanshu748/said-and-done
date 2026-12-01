import { createRoot } from 'react-dom/client';
import { sampleQueues } from './bridge-mock';

const root = document.getElementById('owner-queue-demo');
if (root) createRoot(root).render(
  <section aria-labelledby="owner-queue-title" style={{ maxWidth: '68rem', margin: '1rem auto', padding: '0 1rem' }}>
    <h2 id="owner-queue-title">Same name, separate owner queues</h2>
    <p>Both fixture owners are named Alex Chen. The owner-queue filter uses the exact account ID, not the display name. No live Jira, Confluence, or Rovo call.</p>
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
