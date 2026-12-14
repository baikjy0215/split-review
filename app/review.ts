import { order, type Invoice } from '../fixtures/invoices.ts';
import type { Classifier } from './model.ts';

export type Bill = { phrases: [string, string]; cents: number };
type ReviewInput = Bill & { documentId?: string };
export type Draft = ReviewInput & { accepted: boolean; recordedAt?: string; record?: DecisionRecord };
export type DecisionRecord = ReturnType<typeof decisionRecord>;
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

export function matchesBill(bill: Bill, source: Pick<Invoice, 'phrases' | 'cents'>) {
  return bill.cents === source.cents && bill.phrases.every((text, i) => text === source.phrases[i]);
}

export function compare(invoice: Invoice, draft: ReviewInput, classify: Classifier) {
  const document = invoice.attachment;
  const source = document && document.id === draft.documentId && matchesBill(draft, document)
    ? document : undefined;
  const breakdown = source?.kind === 'breakdown' ? source : undefined;
  const judgments = draft.phrases.map(classify);
  const matchesByLine = order.lines.map((line, index) => {
    const matches = judgments.flatMap((item, i) => item.label === line.label ? [i] : []);
    const phraseIndex = matches.length === 1 ? matches[0] : null;
    const available = invoice.balances[index];
    // The supplier lists amounts in billed phrase order, which can differ
    // from order-line position. No unique match means no payable amount.
    const amount = breakdown && phraseIndex !== null ? breakdown.amountsByPhrase[phraseIndex] : available;
    return {
      ...line, available, phraseIndex, amount, billed: line.cents - available,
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
  if (!issues.size && matchesByLine.some(row => !row.evidence)) {
    issues.add('Both phrases describe the same service. Confirm what the supplier billed for the other line.');
  }

  const availableCents = matchesByLine.reduce((total, row) => total + row.available, 0);
  const shortfallCents = Math.max(0, draft.cents - availableCents);
  const partialCents = Math.max(0, availableCents - draft.cents);
  const validBalances = matchesByLine.every(row => Number.isSafeInteger(row.available) &&
    row.available > 0 && row.available <= row.cents);
  if (!validBalances) issues.add('Check the open balance on each purchase order line.');

  if (draft.documentId !== undefined && !source) {
    issues.add('The supplier document does not match this invoice. Check the source again.');
  }
  if (breakdown) {
    if (!matchesBill(draft, invoice) || breakdown.amountsByPhrase.reduce((a, b) => a + b, 0) !== draft.cents) {
      issues.add('The breakdown must cover the original invoice exactly.');
    }
    for (const row of matchesByLine) {
      if (!Number.isSafeInteger(row.amount) || row.amount <= 0 || row.amount > row.available) {
        issues.add('Check the supplier amount against the open balance for ' + row.name.toLowerCase() + '.');
      }
    }
  }

  // Without itemization only a full draw determines both amounts uniquely.
  const eligible = isBill(draft) && !issues.size && (breakdown !== undefined || draft.cents === availableCents);
  const rows = matchesByLine.map(({ amount, ...row }) => ({
    ...row,
    allocated: eligible ? amount : 0,
    remaining: eligible ? row.available - amount : row.available,
  }));
  const previouslyBilled = rows.filter(row => row.billed > 0);
  return { rows, previouslyBilled, judgments, issues: [...issues], source, availableCents, shortfallCents, partialCents, eligible };
}

function decisionRecord(invoice: Invoice, draft: Draft, review: Review, recordedAt?: string) {
  const source = review.source?.kind ?? (matchesBill(draft, invoice) ? 'original' : 'manual-edit');
  return {
    version: 1,
    synthetic: true,
    invoiceId: invoice.id,
    orderId: order.id,
    supplier: order.vendor,
    recordedAt: recordedAt ?? null,
    currency: order.currency,
    source,
    documentId: review.source?.id ?? null,
    basis: source === 'breakdown' ? 'supplier-amounts' : 'full-open-balances',
    invoiceCents: draft.cents,
    lines: review.rows.map(row => ({
      lineId: row.id, service: row.name, phrase: row.evidence!,
      openBeforeCents: row.available, appliedCents: row.allocated, openAfterCents: row.remaining,
    })),
  } as const;
}

function recordEligible(invoice: Invoice, draft: Draft, classify: Classifier, recordedAt?: string): Draft {
  const review = compare(invoice, draft, classify);
  if (!review.eligible) return draft;
  return { ...draft, accepted: true, recordedAt, record: decisionRecord(invoice, draft, review, recordedAt) };
}

export function accept(invoice: Invoice, draft: Draft, classify: Classifier): Draft {
  return draft.accepted ? draft : recordEligible(invoice, draft, classify, new Date().toISOString());
}

export function restore(invoice: Invoice, data: unknown, classify: Classifier): Draft {
  if (!isBill(data)) return initialDraft(invoice);
  const saved = data as Draft;
  const draft: Draft = { phrases: saved.phrases, cents: saved.cents, accepted: false };
  if (saved.documentId !== undefined) {
    const document = invoice.attachment;
    if (!document || document.id !== saved.documentId || !matchesBill(draft, document)) return initialDraft(invoice);
    draft.documentId = document.id;
  }
  if (saved.accepted !== true) return draft;
  const timestamp = saved.recordedAt;
  const recordedAt = typeof timestamp === 'string' && Number.isFinite(Date.parse(timestamp))
    ? timestamp : undefined;
  // Rebuild from validated input, including for tabs saved before records existed.
  return recordEligible(invoice, draft, classify, recordedAt);
}
