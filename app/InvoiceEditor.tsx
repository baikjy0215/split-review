import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { parseCents, type Bill } from './review';

interface Props {
  bill: Bill;
  onSave: (bill: Bill) => void;
  onClose: () => void;
  busy: boolean;
  error: string;
}

export default function InvoiceEditor({ bill, onSave, onClose, busy, error }: Props) {
  const modal = useRef<HTMLDialogElement>(null);
  const [validation, setValidation] = useState('');
  useLayoutEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    dialog.querySelector('input')?.focus();
    return () => dialog.close();
  }, []);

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

  return <dialog ref={modal} aria-labelledby="editor-title" onCancel={event => {
    event.preventDefault();
    if (!busy) onClose();
  }}>
    <form onSubmit={submit}>
      <div className="between">
        <h2 id="editor-title">Edit invoice</h2>
        <button type="button" className="quiet" aria-label="Close" disabled={busy} onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <p>Try a corrected invoice. The purchase order stays the same.</p>
      <label>First billed service<input name="first" required maxLength={70} defaultValue={bill.phrases[0]} /></label>
      <label>Second billed service<input name="second" required maxLength={70} defaultValue={bill.phrases[1]} /></label>
      <label>Invoice total (USD)<input name="amount" required inputMode="decimal" defaultValue={(bill.cents / 100).toFixed(2)} /></label>
      {(validation || error) && <p role="alert">{validation || error}</p>}
      <div className="actions">
        <button type="button" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="primary" disabled={busy}>Compare changes <ArrowRight size={16} aria-hidden="true" /></button>
      </div>
    </form>
  </dialog>;
}
