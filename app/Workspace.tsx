import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, CircleCheck, Database, HardDrive, History, ListChecks, ScanText, ShieldQuestion } from 'lucide-react';
import { cases, type Invoice } from '../fixtures/invoices';
import { type Command, type Snapshot } from './commands';
import { loadClassifier, type Classifier } from './model';
import { inMemory, load, save, shared } from './persistence';
import { compare, matchesBill } from './review';
import Decision, { decisionTitle } from './Decision';
import InvoiceEditor from './InvoiceEditor';
import Sources from './Sources';
import SupplierDialog from './SupplierDialog';
import RecordDialog from './RecordDialog';

let model: Promise<Classifier> | undefined;
const caseIcons = [CircleCheck, ShieldQuestion, History, ListChecks];

function selectedCase() {
  const id = new URLSearchParams(location.search).get('invoice');
  return cases.find(item => item.id === id) ?? cases[0];
}

function ReviewCase({ invoice }: { invoice: Invoice }) {
  const [session, setSession] = useState<{ classify: Classifier; current: Snapshot }>();
  const [dialog, showDialog] = useState<'edit' | 'document' | 'record' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const focusResult = useRef(false);

  useEffect(() => {
    let active = true;
    async function open() {
      const classify = await (model ??= loadClassifier());
      const current = await load(invoice, classify);
      if (active) setSession({ classify, current });
    }
    open().catch(() => {
      if (active) setError('Could not load the matching model' + (shared ? ' or the local review API' : '') + '.');
    });
    return () => { active = false; };
  }, [invoice]);

  useLayoutEffect(() => {
    if (focusResult.current) heading.current?.focus();
    focusResult.current = false;
  }, [session]);

  async function run(command: Command) {
    if (!session || busy) return;
    setBusy(true);
    setError('');
    try {
      const { snapshot, conflict } = await save(invoice, session.current, command, session.classify);
      showDialog(null);
      setError(conflict ?? '');
      focusResult.current = true;
      setSession({ classify: session.classify, current: snapshot });
    } catch {
      setError('Could not confirm this change. Reload to check the saved review before trying again.');
    } finally {
      setBusy(false);
    }
  }

  if (!session) return <div className="loading" role="status">
    {error ? <>{error} <button onClick={() => location.reload()}>Reload</button></> : 'Loading invoice and service matches…'}
  </div>;
  const { draft } = session.current;
  const review = compare(invoice, draft, session.classify);
  const attachment = !draft.accepted && !draft.documentId && matchesBill(draft, invoice)
    ? invoice.attachment : undefined;
  function inspect() {
    setError('');
    showDialog('document');
  }
  function close() {
    showDialog(null);
  }

  return <>
    {!dialog && error && <p className="notice" role="alert">{error}</p>}
    <button className="jump" onClick={() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start' });
    }}>
      <span>{decisionTitle(draft, review)}</span>
      <span>See details <ArrowDown size={14} aria-hidden="true" /></span>
    </button>
    <div className="desk" aria-busy={busy}>
      <Sources invoice={invoice} draft={draft} review={review} busy={busy} onInspect={inspect} onEdit={() => {
        setError('');
        showDialog('edit');
      }} />
      <Decision draft={draft} review={review} heading={heading} busy={busy}
        attachment={attachment} onInspect={inspect} onRecord={() => showDialog('record')}
        onAccept={() => run({ type: 'accept' })} onReset={() => run({ type: 'reset' })} />
    </div>
    {dialog === 'edit' && <InvoiceEditor bill={draft} error={error} busy={busy}
      onSave={bill => run({ type: 'compare', bill })} onClose={close} />}
    {dialog === 'document' && invoice.attachment && <SupplierDialog invoice={invoice}
      document={invoice.attachment} busy={busy} error={error} onClose={close}
      onApply={attachment ? () => run({ type: 'apply-document', documentId: attachment.id }) : undefined} />}
    {dialog === 'record' && draft.record && <RecordDialog record={draft.record} onClose={close} />}
    {inMemory(invoice) && <p role="status" className="notice">Tab storage is unavailable. Changes last until you reload the page.</p>}
  </>;
}

export default function Workspace() {
  const [invoice, select] = useState(selectedCase);
  useEffect(() => {
    const restore = () => select(selectedCase());
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  function switchTo(next: Invoice) {
    const url = new URL(location.href);
    url.searchParams.set('invoice', next.id);
    history.replaceState(null, '', url);
    select(next);
  }

  return <>
    <div className="mast">
      <div>
        <h1>Invoice review</h1>
        <p>Match one bundled charge to two purchase order lines.</p>
      </div>
      <nav className="cases" aria-label="Example invoices">
        {cases.map((item, i) => {
          const Icon = caseIcons[i];
          return <button key={item.id} aria-pressed={item === invoice} onClick={() => switchTo(item)}>
            <Icon size={16} aria-hidden="true" />{item.name}
          </button>;
        })}
      </nav>
    </div>
    <ReviewCase key={invoice.id} invoice={invoice} />
    <footer>
      <span><Database />Synthetic data · USD</span>
      <span><ScanText />Model2Vec · potion-base-2M</span>
      <span><HardDrive />{shared ? 'Local API · SQLite' : 'Runs in your browser · This tab only'}</span>
    </footer>
  </>;
}
