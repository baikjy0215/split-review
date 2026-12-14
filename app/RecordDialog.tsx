import { Download } from 'lucide-react';
import type { DecisionRecord } from './review';
import { usd } from './money';
import ReviewDialog from './ReviewDialog';

const sources = {
  'original': 'Original invoice',
  'manual-edit': 'Manual edit',
  'correction': 'Supplier correction',
  'breakdown': 'Supplier breakdown',
};

export default function RecordDialog({ record, onClose }: { record: DecisionRecord; onClose: () => void }) {
  const before = record.lines.reduce((sum, line) => sum + line.openBeforeCents, 0);
  const after = record.lines.reduce((sum, line) => sum + line.openAfterCents, 0);
  const data = encodeURIComponent(JSON.stringify(record, null, 2));

  return <ReviewDialog title="Decision record" wide onClose={onClose}>
    <p>{record.supplier} · {record.invoiceId} · {record.orderId}</p>
    <dl className="record-meta">
      <div><dt>Source</dt><dd>{sources[record.source]} {record.documentId}</dd></div>
      <div><dt>Split based on</dt><dd>{record.basis === 'supplier-amounts' ? 'Itemized amounts' : 'Full open balances'}</dd></div>
      {record.recordedAt && <div><dt>Recorded</dt><dd>
        <time dateTime={record.recordedAt}>{new Date(record.recordedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</time>
      </dd></div>}
    </dl>
    <table className="ledger" aria-label="Balance changes in USD">
      <thead><tr><th>Service</th><th>Before</th><th>Applied</th><th>Open</th></tr></thead>
      <tbody>
        {record.lines.map(line => <tr key={line.lineId}>
          <th scope="row">{line.service}<span>“{line.phrase}”</span></th>
          <td>{usd(line.openBeforeCents)}</td><td>{usd(line.appliedCents)}</td><td>{usd(line.openAfterCents)}</td>
        </tr>)}
      </tbody>
      <tfoot>
        <tr><th scope="row">Total</th><td>{usd(before)}</td><td>{usd(record.invoiceCents)}</td><td>{usd(after)}</td></tr>
      </tfoot>
    </table>
    <p className="dialog-hint">Synthetic review in USD. The JSON file contains the displayed phrases and amounts in cents.</p>
    <div className="actions">
      <button onClick={onClose}>Done</button>
      <a className="export" download={record.invoiceId + '-split.json'} href={'data:application/json;charset=utf-8,' + data}>
        <Download size={16} aria-hidden="true" /> Download JSON
      </a>
    </div>
  </ReviewDialog>;
}
