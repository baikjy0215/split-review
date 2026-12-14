export const order = {
  id: 'PO-1042',
  vendor: 'Alder Systems',
  buyer: 'Northstar Labs',
  currency: 'USD',
  lines: [
    { id: '01', label: 'setup', name: 'Account setup', cents: 80000 },
    { id: '02', label: 'migration', name: 'Data migration', cents: 120000 },
  ],
} as const;

export type SupplierDocument = {
  id: string;
  note: string;
  phrases: readonly [string, string];
  cents: number;
} & (
  | { kind: 'correction' }
  | { kind: 'breakdown'; amountsByPhrase: readonly [number, number] }
);

export interface Invoice {
  id: string;
  name: string;
  phrases: readonly [string, string];
  cents: number;
  balances: readonly [number, number];
  attachment?: SupplierDocument;
}

// Each scenario is an independent snapshot of the same purchase order.
export const cases: Invoice[] = [
  {
    id: 'INV-2084', name: 'Matching services',
    phrases: ['Setup', 'Data import'], cents: 200000, balances: [80000, 120000],
  },
  {
    id: 'INV-2085', name: 'Different service',
    phrases: ['Setup', 'Priority support'], cents: 200000, balances: [80000, 120000],
    attachment: {
      id: 'INV-2085-R1', kind: 'correction',
      note: 'We used the wrong service description. The second charge was for importing your existing data.',
      phrases: ['Setup', 'Data import'], cents: 200000,
    },
  },
  {
    id: 'INV-2086', name: 'Used balance',
    phrases: ['Setup', 'Data import'], cents: 200000, balances: [80000, 90000],
    attachment: {
      id: 'INV-2086-R1', kind: 'correction',
      note: 'We already billed $300 for migration. This revision removes that amount from the current invoice.',
      phrases: ['Setup', 'Data import'], cents: 170000,
    },
  },
  {
    id: 'INV-2087', name: 'Partial invoice',
    phrases: ['Data import', 'Setup'], cents: 160000, balances: [80000, 120000],
    attachment: {
      id: 'INV-2087-A', kind: 'breakdown',
      note: 'This invoice covers the first phase of implementation. Here are the amounts for each service.',
      phrases: ['Data import', 'Setup'], cents: 160000, amountsByPhrase: [90000, 70000],
    },
  },
];
