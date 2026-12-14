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

export interface Invoice {
  id: string;
  name: string;
  phrases: readonly [string, string];
  cents: number;
  balances: readonly [number, number];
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
  },
  {
    id: 'INV-2086', name: 'Used balance',
    phrases: ['Setup', 'Data import'], cents: 200000, balances: [80000, 90000],
  },
];
