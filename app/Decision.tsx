import { type Ref } from 'react';
import { ArrowRight, Check, ChevronDown, CircleCheck, CirclePause, FileCheck2, Paperclip, RotateCcw, ScanSearch, Split } from 'lucide-react';
import type { SupplierDocument } from '../fixtures/invoices';
import { matchThreshold } from './model';
import { usd } from './money';
import { shared } from './persistence';
import type { Draft, Review } from './review';

interface Props {
  draft: Draft;
  review: Review;
  heading: Ref<HTMLHeadingElement>;
  busy: boolean;
  attachment?: SupplierDocument;
  onInspect: () => void;
  onRecord: () => void;
  onAccept: () => void;
  onReset: () => void;
}

function Explanation({ draft, review }: Pick<Props, 'draft' | 'review'>) {
  if (draft.accepted) return <p>
    {review.partialCents > 0
      ? <><b>{usd(review.partialCents)}</b> remains open on this order.</>
      : 'Both lines are closed.'} Recorded {shared ? 'in local SQLite' : 'in this tab'}
    {draft.recordedAt && <> at <time dateTime={draft.recordedAt}>{new Date(draft.recordedAt).toLocaleTimeString('en-US', { timeStyle: 'short' })}</time></>}.
    No payment was sent.
  </p>;
  return <>
    {review.previouslyBilled.map(row =>
      <p key={row.id}>An earlier invoice used <b>{usd(row.billed)}</b> of the {usd(row.cents)} for {row.name.toLowerCase()},
        leaving <b>{usd(row.available)}</b> available.</p>)}
    {review.eligible && (review.source?.kind === 'breakdown'
      ? <p>The supplier amounts match the invoice and fit both lines. <b>{usd(review.partialCents)}</b> will remain open.</p>
      : <p>Each service matches a separate order line. The invoice uses both open balances in full.</p>)}
    {review.issues.map(issue => <p key={issue}>{issue}</p>)}
    {review.shortfallCents > 0 && <p>Confirm the extra {usd(review.shortfallCents)} with the buyer or request a corrected invoice.</p>}
    {review.partialCents > 0 && !review.source && <p>The invoice is {usd(review.partialCents)} below the open total. More than one split fits. Check how much the supplier billed for each service.</p>}
  </>;
}

function Evidence({ draft, review }: Pick<Props, 'draft' | 'review'>) {
  return <details className="trace">
    <summary><ScanSearch aria-hidden="true" size={17} />Inspect matching evidence<ChevronDown size={16} aria-hidden="true" /></summary>
    <div className="trace-body">
      <p>Model2Vec compares each phrase to examples of setup, migration and support. A match needs at least <b>{matchThreshold.similarity}</b> cosine similarity and a <b>{matchThreshold.margin}</b> lead over the next category.</p>
      <dl>
        {review.judgments.map((judgment, index) => <div key={index}>
          <dt>{draft.phrases[index]}</dt>
          <dd>
            <strong>{judgment.label}</strong>
            {'similarity' in judgment
              ? ' · similarity ' + judgment.similarity.toFixed(3) + ' · margin ' + judgment.margin.toFixed(3)
              : ' · Held before scoring.'}
            {'similarity' in judgment && <p>Closest example “{judgment.example}” · Runner-up {judgment.runnerUp}</p>}
            {judgment.reason && <p>{judgment.reason}</p>}
          </dd>
        </div>)}
      </dl>
      <p>Scores measure how closely the phrases match. The order caps each amount. A partial invoice also needs itemized amounts from the supplier.</p>
    </div>
  </details>;
}

export function decisionTitle(draft: Draft, review: Review) {
  if (draft.accepted) return 'Split recorded';
  if (review.eligible) return 'Suggested split';
  if (review.shortfallCents) return usd(review.shortfallCents) + ' shortfall';
  if (review.partialCents) return review.source ? 'Check breakdown' : 'Breakdown needed';
  return review.judgments.some(j => j.label === 'support') ? 'Service mismatch' : 'Check service wording';
}

export default function Decision({
  draft, review, heading, busy, attachment, onInspect, onRecord, onAccept, onReset,
}: Props) {
  const held = !review.eligible;
  const partial = review.eligible && review.partialCents > 0;
  const showRemaining = draft.accepted || partial;
  const status = held ? 'On hold' : draft.accepted ? 'Accepted' : 'Ready to accept';
  return <section className={'card decision' + (held ? ' held' : '')} aria-label="Review decision">
    <div className="card-head">
      <h2><Split aria-hidden="true" /> Allocation review</h2>
      <span className="status">
        {held ? <CirclePause size={14} aria-hidden="true" /> : <CircleCheck size={14} aria-hidden="true" />}{status}
      </span>
    </div>
    <div className="decision-body">
      <div aria-live="polite">
        <h3 tabIndex={-1} ref={heading}>{decisionTitle(draft, review)}</h3>
        <div className="reason"><Explanation review={review} draft={draft} /></div>
      </div>
      {attachment && <button className="source-action" disabled={busy} onClick={onInspect}>
        <Paperclip size={16} aria-hidden="true" />
        {attachment.kind === 'breakdown' ? 'Review supplier breakdown' : 'Review supplier correction'}
        <ArrowRight size={17} aria-hidden="true" />
      </button>}
      <div className="amounts">
        <div className="between">
          {showRemaining ? <>
            <span>{draft.accepted ? 'Applied to order' : 'Proposed split'} <b>{usd(draft.cents)}</b></span>
            <span>Remaining <b>{usd(review.partialCents)}</b></span>
          </> : <>
            <span>Available to bill <b>{usd(review.availableCents)}</b></span>
            <span>Invoice <b>{usd(draft.cents)}</b></span>
          </>}
        </div>
        <div className="split-bar" aria-hidden="true">
          {review.rows.map(row => <span key={row.id} className={row.label} style={{ flexGrow: held ? row.available : row.allocated }} />)}
          {review.shortfallCents > 0 && <span className="deficit" style={{ flexGrow: review.shortfallCents }} />}
        </div>
      </div>
      <ul className="allocations" aria-label={held ? 'Open balances' : 'Split amounts'}>
        {review.rows.map(row => <li key={row.id} className="allocation">
          <span className={'swatch ' + row.label} />
          <div>
            <strong>{row.name}</strong>
            <div className="phrase">{row.evidence
              ? <>From <mark className={row.label}>{row.evidence}</mark></>
              : <span className="unmatched">No distinct matching phrase</span>}</div>
          </div>
          <div className="allocated">
            <strong>{usd(held ? row.available : row.allocated)}</strong>
            <span>{held ? 'available' : partial ? usd(row.remaining) + ' left'
              : (row.allocated * 100 / draft.cents).toLocaleString('en-US', { maximumFractionDigits: 1 }) + '%'}</span>
          </div>
        </li>)}
      </ul>
      <div className="actions">
        {!draft.accepted && <button className="primary" disabled={held || busy} onClick={onAccept}>
          <Check size={17} aria-hidden="true" /> Accept split
        </button>}
        {draft.record && <button className="primary" disabled={busy} onClick={onRecord}>
          <FileCheck2 size={17} aria-hidden="true" /> View record
        </button>}
        <button disabled={busy} onClick={onReset}><RotateCcw size={15} aria-hidden="true" /> Reset case</button>
      </div>
    </div>
    <Evidence review={review} draft={draft} />
  </section>;
}
