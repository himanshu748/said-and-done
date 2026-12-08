/**
 * Detection evaluation over a synthetic, hand-labelled corpus (test/fixtures/detection-corpus.json).
 * Runs the real ADF reader and detector. Metrics are printed and, with EVAL_WRITE=1, written to
 * docs/detection-eval.json. The floors below are regression guards set from a measured run, not targets.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { adfToBlocks, type AdfNode } from '../src/core/adf';
import { parseYmd } from '../src/core/dates';
import { detectPromises } from '../src/core/detect';

type Label = boolean | 'ambiguous';
interface Case { text: string; promise: Label; owner?: string; due?: string | null; code?: boolean; inlineCode?: string }
type Corpus = { writtenOn: string; cases: Case[] };
const load = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')) as Corpus;
const slug = (name: string) => `acc-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`;

function toDoc(c: Case): AdfNode {
  if (c.code) return { type: 'doc', content: [{ type: 'codeBlock', content: [{ type: 'text', text: c.text }] }] };
  const content: AdfNode[] = [];
  const parts = c.text.split(/(@\[[^\]]+\]|\{code\})/);
  for (const part of parts) {
    if (!part) continue;
    const m = /^@\[([^\]]+)\]$/.exec(part);
    if (m) content.push({ type: 'mention', attrs: { id: slug(m[1] ?? ''), text: `@${m[1] ?? ''}` } });
    else if (part === '{code}') content.push({ type: 'text', text: c.inlineCode ?? '', marks: [{ type: 'code' }] } as AdfNode);
    else content.push({ type: 'text', text: part });
  }
  return { type: 'doc', content: [{ type: 'paragraph', content }] };
}

interface Row { text: string; label: Label; predicted: boolean; ownerOk?: boolean; dueOk?: boolean; got?: { owner: string; due: string | null } }

function evaluate(corpus: Corpus) {
  const writtenOn = parseYmd(corpus.writtenOn);
  const rows: Row[] = corpus.cases.map((c) => {
    const found = detectPromises(adfToBlocks(toDoc(c)), writtenOn);
    const first = found[0];
    const row: Row = { text: c.text, label: c.promise, predicted: found.length > 0 };
    if (first) {
      const owner = first.owner.kind === 'author' ? 'author' : first.owner.name;
      row.got = { owner, due: first.due?.day ?? null };
      if (c.promise === true) {
        row.ownerOk = owner === c.owner;
        if (c.due !== undefined) row.dueOk = c.due === 'any' ? first.due !== null : (first.due?.day ?? null) === c.due;
      }
    }
    return row;
  });
  const scored = rows.filter((r) => r.label !== 'ambiguous');
  const tp = scored.filter((r) => r.label === true && r.predicted).length;
  const fp = scored.filter((r) => r.label === false && r.predicted).length;
  const fn = scored.filter((r) => r.label === true && !r.predicted).length;
  const tn = scored.filter((r) => r.label === false && !r.predicted).length;
  const owner = rows.filter((r) => r.ownerOk !== undefined);
  const due = rows.filter((r) => r.dueOk !== undefined);
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return {
    corpus: { total: rows.length, promises: rows.filter((r) => r.label === true).length, nonPromises: rows.filter((r) => r.label === false).length, ambiguousExcluded: rows.length - scored.length },
    confusion: { tp, fp, fn, tn },
    precision: round(tp / (tp + fp)),
    recall: round(tp / (tp + fn)),
    ownerAccuracy: { correct: owner.filter((r) => r.ownerOk).length, of: owner.length },
    dueAccuracy: { correct: due.filter((r) => r.dueOk).length, of: due.length },
    misses: {
      falseNegatives: scored.filter((r) => r.label === true && !r.predicted).map((r) => r.text),
      falsePositives: scored.filter((r) => r.label === false && r.predicted).map((r) => ({ text: r.text, got: r.got })),
      wrongOwner: owner.filter((r) => !r.ownerOk).map((r) => ({ text: r.text, got: r.got })),
      wrongDue: due.filter((r) => !r.dueOk).map((r) => ({ text: r.text, got: r.got })),
    },
    ambiguous: rows.filter((r) => r.label === 'ambiguous').map((r) => ({ text: r.text, detected: r.predicted })),
  };
}

describe('detection evaluation (synthetic corpus)', () => {
  it('reports measured precision, recall, owner and due accuracy', () => {
    const main = evaluate(load('detection-corpus.json'));
    const holdout = evaluate(load('detection-holdout.json'));
    console.log(JSON.stringify({ main, holdout }, null, 2));
    if (process.env.EVAL_WRITE === '1') writeFileSync(new URL('../docs/detection-eval.json', import.meta.url), `${JSON.stringify({ main, holdout }, null, 2)}\n`);
    expect(main.corpus.total).toBeGreaterThanOrEqual(150);
    // Floors from the measured run recorded in docs/DETECTION_EVAL.md (2026-12-08). Lower only with a written reason.
    expect(main.precision).toBeGreaterThanOrEqual(1);
    expect(main.recall).toBeGreaterThanOrEqual(1);
    expect(main.ownerAccuracy.correct).toBe(main.ownerAccuracy.of);
    expect(main.dueAccuracy.correct).toBe(main.dueAccuracy.of);
    expect(holdout.precision).toBeGreaterThanOrEqual(1);
    expect(holdout.recall).toBeGreaterThanOrEqual(0.857);
  });
});
