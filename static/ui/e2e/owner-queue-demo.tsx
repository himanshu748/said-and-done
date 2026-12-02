import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { readReply } from '../../../src/core/followup';
import jiraKept from '../../../docs/evidence/jira-kept.jpg';
import jiraSlipping from '../../../docs/evidence/jira-slipping.jpg';
import confluenceKept from '../../../docs/evidence/confluence-kept.jpg';
import confluenceSlipping from '../../../docs/evidence/confluence-slipping.jpg';
import { replayOwnerQueue, sampleQueues } from './bridge-mock';
import './owner-queue-demo.css';

const releaseNotesReceipt = {id:'jira-slipping', label:'Jira · release notes', promise:"I'll publish the release notes by Dec 4.", reply:'I need more time to publish the release notes. Can we move it to Dec 7?', observed:'Slipping · original due date Dec 4', image:jiraSlipping};

const receipts = [
  {id:'jira-kept', label:'Jira · budget', promise:"I'll send the updated budget by Friday.", reply:'Sent the updated budget.', observed:'Kept', image:jiraKept},
  releaseNotesReceipt,
  {id:'confluence-kept', label:'Confluence · handover checklist', promise:"I'll send the handover checklist by Dec 4.", reply:'Sent the handover checklist.', observed:'Kept', image:confluenceKept},
  {id:'confluence-slipping', label:'Confluence · escalation map', promise:"I'll publish the escalation map by Dec 4.", reply:'I need more time to publish the escalation map. Can we move it to Dec 7?', observed:'Slipping · original due date Dec 4', image:confluenceSlipping},
];

function ReplyReceipts() {
  const [id, setId] = useState(releaseNotesReceipt.id);
  const receipt = receipts.find(item => item.id === id) ?? releaseNotesReceipt;
  const result = readReply(receipt.reply);
  return (
    <section className="fixture-action" aria-labelledby="reply-receipts-title">
      <h2 id="reply-receipts-title">Check why a promise changed state</h2>
      <p>Replay the reply classifier on test comments recorded in the 28 November Forge check. The capture is from that run; this browser replay does not call Forge or Rovo.</p>
      <label>Recorded reply <select value={id} onChange={event => setId(event.currentTarget.value)}>
        {receipts.map(({id,label}) => <option value={id} key={id}>{label}</option>)}
      </select></label>
      <div aria-live="polite">
        <p>Promise: <q>{receipt.promise}</q></p>
        <p>Reply: <q>{receipt.reply}</q></p>
        <p>Classifier: <strong>{result?.signal === 'done' ? 'Done' : result?.signal === 'slipping' ? 'Slipping' : 'No status change'}</strong>{result && <> · Evidence: <q>{result.evidence}</q></>}</p>
        <p>Recorded ledger: {receipt.observed}.</p>
        <details key={receipt.id}>
          <summary>Show the recorded Forge capture</summary>
          <img src={receipt.image} alt={`Recorded ledger state for ${receipt.label}`} style={{display:'block',maxWidth:'100%',height:'auto'}} />
        </details>
      </div>
      <p><a href="https://github.com/himanshu748/said-and-done/blob/main/docs/evidence/native-forge-2026-11-28.md">Read the native verification notes</a></p>
    </section>
  );
}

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
    <ReplyReceipts />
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
