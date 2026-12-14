# Product brief

A supplier sends one $2,000 charge for two services. Should accounts payable split it across the order, or send it back for clarification?

## The reviewer’s decision

The buyer approved $800 for account setup and $1,200 for data migration. The supplier calls the second service “Data import.” A reviewer has to connect those words to the right line and check what remains after earlier bills.

Split Review presents the billed phrase beside each proposed amount. A reviewer can inspect the evidence, compare a corrected invoice or accept a split. A hold explains what is missing. Attached supplier documents let the reviewer compare a correction or itemized amounts before acting.

## Four invoices, one order

### Matching services

“Setup” and “Data import” support different lines. Both lines are fully open. The only way to fit $2,000 without exceeding either limit is to allocate **$800 to setup and $1,200 to migration**.

### Different service

The amount is still $2,000, but the second phrase is “Priority support.” The order contains no support line. The reviewer needs evidence of buyer authorization or a corrected invoice from the supplier. Matching the dollar total alone would miss this substitution.

### Used balance

A previous bill used $300 of the migration line, leaving $900. Setup still has $800 available. That gives the $2,000 bill a **$300 shortfall**.

A corrected $1,700 invoice fits exactly. At $1,600, both $800 + $800 and $700 + $900 would fit. The reviewer needs a breakdown before deciding.

### Partial invoice

A separate $1,600 invoice arrives with both order lines still fully open. The supplier’s breakdown lists $900 for “Data import” and $700 for “Setup.” The order lists setup first. The reviewer checks the matching phrases, allocates $700 to setup and $900 to migration, and leaves **$100 and $300 open** for future billing.

## Acceptance criteria

- Each service has its own supporting phrase. A duplicate, an unfamiliar qualifier or a weak match puts the bill on hold.
- Both lines have positive open balances. A full invoice uses those balances exactly. A partial invoice needs a linked breakdown whose amounts fit each matched line and sum to the invoice to the cent.
- Comparing a document leaves the order untouched. Acceptance applies the two amounts and keeps any unused balance open.
- The decision record shows the original or revised source, the supporting phrases and each balance change. A reviewer can reload a saved decision, export the record or reset the selected example.
- In shared local reviews, a stale submission must show the latest revision. A retry must never record the same allocation twice.

## Scope

The demo starts with two separated phrases, a linked fixed-price order, one vendor, one buying entity, one service period and USD. Each invoice is an independent synthetic example. Editing simulates receiving corrected information. The workflow assumes the underlying work was received. Document extraction, payment and ledger posting remain outside this demo.

## Pilot design

Start with ten recent manual splits, including one sent back to a buyer. Ask two reviewers to reconstruct the decision independently. Separate time spent matching services from time spent waiting for missing authorization. Only the first part is likely to improve here.

| Stage | What would justify continuing |
| --- | --- |
| Offline review | On held-out vendors, measure exact two-line allocations and incorrect suggestions. Compare literal matching, Model2Vec and a hosted decision model such as Jev at the same error limit. |
| Shadow mode | Show no suggestions to reviewers yet. Check how often each model can propose the correct split, the latency and the cost per correct proposal. Include holds in the denominator for coverage. |
| Reviewer trial | Compare similar cases with and without suggestions. A proposed target is 25% less median active time to a correct resolution, including corrections, with no increase in wrong allocations. |

Set the maximum error rate with the controls owner before the trial. For scale, zero errors in 300 independent suggestions gives a one-sided 95% upper bound just under 1%. Repeated vendor templates weaken that estimate.

The local matcher identified 7 of 22 in-scope phrases in a small synthetic comparison. Those are phrase-level results. We have no estimate yet of accuracy or time savings on real invoices. See the [architecture and model comparison](architecture.md).
