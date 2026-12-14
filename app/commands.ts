import type { Invoice } from '../fixtures/invoices.ts';
import type { Classifier } from './model.ts';
import { accept, initialDraft, isBill, matchesBill, type Bill, type Draft } from './review.ts';

export type Snapshot = { revision: number; draft: Draft };
export type Command =
  | { type: 'compare'; bill: Bill }
  | { type: 'apply-document'; documentId: string }
  | { type: 'accept' }
  | { type: 'reset' };

export function initialSnapshot(invoice: Invoice): Snapshot {
  return { revision: 0, draft: initialDraft(invoice) };
}

// Rebuild commands from known fields. A client cannot set balances, scores,
// the acceptance flag, or the amounts to record.
export function parseCommand(data: unknown): Command | null {
  if (!data || typeof data !== 'object') return null;
  const { type, bill, documentId } = data as { type?: unknown; bill?: unknown; documentId?: unknown };
  if (type === 'apply-document' && typeof documentId === 'string' && documentId.length > 0 && documentId.length <= 64) {
    return { type, documentId };
  }
  if (type === 'reset' || type === 'accept') return { type };
  if (type !== 'compare' || !isBill(bill)) return null;
  const [first, second] = bill.phrases;
  return { type, bill: { phrases: [first.trim(), second.trim()], cents: bill.cents } };
}

export class ReviewConflict extends Error {}

export function transition(invoice: Invoice, current: Snapshot, command: Command, classify: Classifier): Snapshot {
  const revision = current.revision + 1;
  if (command.type === 'reset') return { revision, draft: initialDraft(invoice) };
  if (current.draft.accepted) throw new ReviewConflict('This split has already been recorded.');
  if (command.type === 'apply-document') {
    const document = invoice.attachment;
    if (!document || document.id !== command.documentId || current.draft.documentId || !matchesBill(current.draft, invoice)) {
      throw new ReviewConflict('This document does not apply to the current invoice. Check the source again.');
    }
    return { revision, draft: {
      phrases: [...document.phrases], cents: document.cents, documentId: document.id, accepted: false,
    } };
  }
  if (command.type === 'compare') {
    const unchanged = matchesBill(command.bill, current.draft);
    return { revision, draft: unchanged ? current.draft : { ...command.bill, accepted: false } };
  }

  const draft = accept(invoice, current.draft, classify);
  if (!draft.accepted) throw new ReviewConflict('Resolve the hold before accepting this split.');
  return { revision, draft };
}
