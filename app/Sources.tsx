import { FileText, Paperclip, Pencil, ReceiptText } from 'lucide-react';
import { order, type Invoice } from '../fixtures/invoices';
import { matchesBill, type Draft, type Review } from './review';
import { usd } from './money';

interface Props {
  invoice: Invoice;
  draft: Draft;
  review: Review;
  onEdit: () => void;
  onInspect: () => void;
  busy: boolean;
}

function VendorMark() {
  return <svg className="vendor-mark" width="32" height="30" viewBox="0 0 32 30" fill="currentColor" aria-hidden="true">
    <path d="M0 28 13 2h6L6 28zm10 0 10.9-21.7L32 28h-6.9l-4.2-8.8-4.2 8.8z" />
  </svg>;
}

export default function Sources({ invoice, draft, review, onEdit, onInspect, busy }: Props) {
  const colors = draft.phrases.map((_, i) => review.rows.find(row => row.phraseIndex === i)?.label ?? 'missing');

  return <div className="sources">
    <section className="card invoice" aria-labelledby="invoice-title">
      <div className="card-head">
        <h2 id="invoice-title"><ReceiptText aria-hidden="true" /> Vendor invoice</h2>
        {!draft.accepted && <button className="quiet edit" disabled={busy} onClick={onEdit}>
          <Pencil size={14} aria-hidden="true" /> Edit invoice
        </button>}
      </div>
      <div className="paper-tray">
        <div className="paper">
          <div className="between">
            <div className="vendor"><VendorMark />{order.vendor}</div>
            <div className="invoice-id">{invoice.id}</div>
          </div>
          <div className="metadata">
            <span>Bill to <b>{order.buyer}</b></span>
            <span>PO reference <b>{order.id}</b></span>
          </div>
          {!review.source && !matchesBill(draft, invoice) && <div className="edit-label">Manually edited invoice</div>}
          {review.source && <button className="document-link" onClick={onInspect} disabled={busy}>
            <Paperclip size={14} aria-hidden="true" />
            {review.source.kind === 'correction' ? 'Supplier correction' : 'Supplier breakdown'} · {review.source.id}
          </button>}
          <div className="charge">
            <span>Description</span><span>Amount</span>
            <div>
              <mark className={colors[0]}>{draft.phrases[0]}</mark> and <mark className={colors[1]}>{draft.phrases[1]}</mark>
            </div>
            <strong>{usd(draft.cents)}</strong>
          </div>
          <div className="due"><span>Total due <span>(USD)</span></span><strong>{usd(draft.cents)}</strong></div>
        </div>
      </div>
    </section>
    <section className="card purchase" aria-labelledby="po-title">
      <div className="card-head">
        <h2 id="po-title"><FileText aria-hidden="true" /> Purchase order</h2>
        <span className="reference">{order.id}</span>
      </div>
      <table aria-labelledby="po-title">
        <thead>
          <tr><th>Service</th><th>Ordered</th><th>Billed</th><th>Open</th></tr>
        </thead>
        <tbody>
          {review.rows.map(row => <tr key={row.id}>
            <th scope="row"><span className={'swatch ' + row.label} />{row.name}</th>
            <td>{usd(row.cents)}</td>
            <td>{usd(row.billed + (draft.accepted ? row.allocated : 0))}</td>
            <td><strong>{usd(draft.accepted ? row.remaining : row.available)}</strong></td>
          </tr>)}
        </tbody>
      </table>
    </section>
  </div>;
}
