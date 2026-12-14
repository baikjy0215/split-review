import { ArrowRight, FileText } from 'lucide-react';
import { order, type Invoice, type SupplierDocument } from '../fixtures/invoices';
import { usd } from './money';
import ReviewDialog from './ReviewDialog';

interface Props {
  invoice: Invoice;
  document: SupplierDocument;
  onClose: () => void;
  onApply?: () => void;
  busy: boolean;
  error: string;
}

export default function SupplierDialog({ invoice, document, onClose, onApply, busy, error }: Props) {
  const itemized = document.kind === 'breakdown';
  return <ReviewDialog title={itemized ? 'Supplier breakdown' : 'Supplier correction'} wide onClose={onClose} busy={busy}>
    <p>{order.vendor} · {invoice.id} · {order.id}</p>
    <div className="supplier-note">
      <div className="between">
        <strong><FileText size={17} aria-hidden="true" />{document.id}</strong>
        <span>Sample document</span>
      </div>
      <p>{document.note}</p>
    </div>
    {itemized ? <table className="ledger" aria-label="Supplier amounts">
      <thead><tr><th>Billed service</th><th>Amount</th></tr></thead>
      <tbody>{document.phrases.map((phrase, index) =>
        <tr key={index}><th scope="row">{phrase}</th><td>{usd(document.amountsByPhrase[index])}</td></tr>)}</tbody>
      <tfoot><tr><th>Invoice total</th><td>{usd(document.cents)}</td></tr></tfoot>
    </table> : <table className="ledger" aria-label="Original and corrected invoice">
      <thead><tr><th>Field</th><th>Original</th><th>Revised</th></tr></thead>
      <tbody>
        {invoice.phrases.map((phrase, i) => <tr key={i}>
          <th scope="row">Service {i + 1}</th><td>{phrase}</td>
          <td>{phrase === document.phrases[i] ? phrase : <ins>{document.phrases[i]}</ins>}</td>
        </tr>)}
        <tr><th scope="row">Total</th><td>{usd(invoice.cents)}</td>
          <td>{invoice.cents === document.cents ? usd(document.cents) : <ins>{usd(document.cents)}</ins>}</td>
        </tr>
      </tbody>
    </table>}
    {onApply && <p className="dialog-hint">Compare this document against the order. You’ll review the split before accepting.</p>}
    {error && <p role="alert">{error}</p>}
    <div className="actions">
      <button onClick={onClose} disabled={busy}>{onApply ? 'Cancel' : 'Done'}</button>
      {onApply && <button className="primary" disabled={busy} onClick={onApply}>
        {itemized ? 'Compare breakdown' : 'Compare correction'} <ArrowRight size={16} aria-hidden="true" />
      </button>}
    </div>
  </ReviewDialog>;
}
