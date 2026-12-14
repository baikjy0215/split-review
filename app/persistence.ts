import type { Invoice } from '../fixtures/invoices';
import { transition, type Command, type Snapshot } from './commands';
import type { Classifier } from './model';
import { restore } from './review';

export const shared = import.meta.env.REVIEW_API === true;
const memory = new Map<string, Snapshot>();
const key = (invoice: Invoice) => 'split-review/v1/' + invoice.id;
const url = (invoice: Invoice) => './api/reviews/' + invoice.id;

export function inMemory(invoice: Invoice) {
  return memory.has(invoice.id);
}

export async function load(invoice: Invoice, classify: Classifier): Promise<Snapshot> {
  if (shared) {
    const response = await fetch(url(invoice), { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error('Review unavailable.');
    const snapshot: Snapshot = await response.json();
    // Older local databases have timestamped decisions without a line record.
    if (snapshot.draft.accepted && !snapshot.draft.record) {
      snapshot.draft = restore(invoice, snapshot.draft, classify);
    }
    return snapshot;
  }
  const cached = memory.get(invoice.id);
  if (cached) return cached;
  let data;
  try {
    data = JSON.parse(sessionStorage.getItem(key(invoice)) ?? 'null');
  } catch {
    // A blocked or damaged tab store should still allow a fresh review.
  }
  return { revision: 0, draft: restore(invoice, data, classify) };
}

type Result = { snapshot: Snapshot; conflict?: string };

async function submit(invoice: Invoice, revision: number, command: Command): Promise<Result> {
  // Keep the same key through one network retry, including a lost response.
  const headers = { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() };
  async function attempt() {
    const response = await fetch(url(invoice), {
      method: 'POST', headers, body: JSON.stringify({ revision, command }), signal: AbortSignal.timeout(6000),
    });
    return { response, body: await response.json() };
  }
  const { response, body } = await attempt().catch(attempt);
  if (response.status === 409) return { snapshot: body.latest, conflict: body.error };
  if (!response.ok) throw new Error('Review unavailable.');
  return { snapshot: body };
}

export async function save(
  invoice: Invoice, current: Snapshot, command: Command, classify: Classifier,
): Promise<Result> {
  if (shared) return submit(invoice, current.revision, command);
  const snapshot = transition(invoice, current, command, classify);
  try {
    sessionStorage.setItem(key(invoice), JSON.stringify(snapshot.draft));
    memory.delete(invoice.id);
  } catch {
    memory.set(invoice.id, snapshot);
  }
  return { snapshot };
}
