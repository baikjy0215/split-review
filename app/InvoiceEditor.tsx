import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { parseCents, type Bill, type Draft } from './review';
import ReviewDialog from './ReviewDialog';

interface Props {
  bill: Draft;
  onSave: (bill: Bill) => void;
  onClose: () => void;
  busy: boolean;
  error: string;
}

export default function InvoiceEditor({ bill, onSave, onClose, busy, error }: Props) {
  const [validation, setValidation] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const first = String(data.get('first')).trim();
    const second = String(data.get('second')).trim();
    const cents = parseCents(String(data.get('amount')));
    if (!first || !second || cents === null) {
      const field = !first ? 'first' : !second ? 'second' : 'amount';
      setValidation(field === 'amount'
        ? 'Enter $0.01 to $999,999.99 with up to two decimal places.'
        : 'Enter a description for each service.');
      form.querySelector<HTMLInputElement>('[name=' + field + ']')?.focus();
      return;
    }
    setValidation('');
    onSave({ phrases: [first, second], cents });
  }

  return <ReviewDialog title="Edit invoice" onClose={onClose} busy={busy}>
    <form onSubmit={submit}>
      <p>{bill.documentId ? 'Changing the invoice detaches the supplier document. The order stays the same.'
        : 'Try a corrected invoice. The purchase order stays the same.'}</p>
      <label>First billed service<input name="first" required maxLength={70} defaultValue={bill.phrases[0]} /></label>
      <label>Second billed service<input name="second" required maxLength={70} defaultValue={bill.phrases[1]} /></label>
      <label>Invoice total (USD)<input name="amount" required inputMode="decimal" defaultValue={(bill.cents / 100).toFixed(2)} /></label>
      {(validation || error) && <p role="alert">{validation || error}</p>}
      <div className="actions">
        <button type="button" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="primary" disabled={busy}>Compare changes <ArrowRight size={16} aria-hidden="true" /></button>
      </div>
    </form>
  </ReviewDialog>;
}
