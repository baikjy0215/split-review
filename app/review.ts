import { order, type Invoice } from '../fixtures/invoices.ts';
import type { Classifier } from './model.ts';

export type Bill = { phrases: [string, string]; cents: number };
export type Draft = Bill & { accepted: boolean; recordedAt?: string };
export type Review = ReturnType<typeof compare>;

export function initialDraft(invoice: Invoice): Draft {
  return { phrases: [...invoice.phrases], cents: invoice.cents, accepted: false };
}

export function parseCents(value: string): number | null {
  const amount = value.trim();
  if (!/^\$?(?:\d{1,6}|\d{1,3},\d{3})(?:\.\d{1,2})?$/.test(amount)) return null;
  const [whole, fraction = ''] = amount.replace(/[$,]/g, '').split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return cents > 0 ? cents : null;
}

export function isBill(data: unknown): data is Bill {
  if (!data || typeof data !== 'object') return false;
  const { phrases, cents } = data as Partial<Bill>;
  return Array.isArray(phrases) && phrases.length === 2 &&
    phrases.every(text => typeof text === 'string' && text.trim().length > 0 && text.length <= 70) &&
    typeof cents === 'number' && Number.isSafeInteger(cents) && cents > 0 && cents <= 99999999;
}

export function compare(invoice: Invoice, draft: Bill, classify: Classifier) {
  const judgments = draft.phrases.map(classify);
  const rows = order.lines.map((line, index) => {
    const matches = judgments.flatMap((item, i) => item.label === line.label ? [i] : []);
    const phraseIndex = matches.length === 1 ? matches[0] : null;
    const available = invoice.balances[index];
    return {
      ...line, available, phraseIndex, billed: line.cents - available,
      evidence: phraseIndex === null ? null : draft.phrases[phraseIndex],
    };
  });

  const issues = new Set<string>();
  judgments.forEach((judgment, index) => {
    const phrase = '“' + draft.phrases[index] + '”';
    if (judgment.label === 'unclear') {
      issues.add(phrase + ' needs review. ' + (judgment.reason ?? 'Confirm which service the supplier billed.'));
    } else if (!order.lines.some(line => line.label === judgment.label)) {
      issues.add('The order covers account setup and data migration. Ask the buyer where they authorized ' + phrase + '.');
    }
  });
  if (!issues.size && rows.some(row => !row.evidence)) {
    issues.add('Both phrases describe the same service. Confirm what the supplier billed for the other line.');
  }

  const previouslyBilled = rows.filter(row => row.billed > 0);
  const availableCents = rows.reduce((total, row) => total + row.available, 0);
  const shortfallCents = Math.max(0, draft.cents - availableCents);
  const partialCents = Math.max(0, availableCents - draft.cents);
  const validBalances = rows.every(row => Number.isSafeInteger(row.available) &&
    row.available > 0 && row.available <= row.cents);
  if (!validBalances) issues.add('Check the open balance on each purchase order line.');

  // A smaller bill has multiple possible splits. Only the exact total uniquely
  // determines both allocations under this two-line, fixed-price policy.
  const eligible = isBill(draft) && !issues.size && draft.cents === availableCents;
  return { rows, previouslyBilled, judgments, issues: [...issues], availableCents, shortfallCents, partialCents, eligible };
}

export function accept(invoice: Invoice, draft: Draft, classify: Classifier): Draft {
  if (draft.accepted || !compare(invoice, draft, classify).eligible) return draft;
  return { ...draft, accepted: true, recordedAt: new Date().toISOString() };
}

export function restore(invoice: Invoice, data: unknown, classify: Classifier): Draft {
  if (!isBill(data)) return initialDraft(invoice);
  const saved = data as Draft;
  const draft: Draft = { phrases: saved.phrases, cents: saved.cents, accepted: false };
  if (saved.accepted !== true || !compare(invoice, draft, classify).eligible) return draft;
  const timestamp = saved.recordedAt;
  const recordedAt = typeof timestamp === 'string' && Number.isFinite(Date.parse(timestamp))
    ? timestamp : undefined;
  return { ...draft, accepted: true, recordedAt };
}
