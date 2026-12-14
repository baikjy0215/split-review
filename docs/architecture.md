# Architecture

The model identifies the services. The order determines the amounts. A reviewer decides whether to record the split.

![The browser matches two phrases against the order. GitHub Pages keeps the result in the tab. In local API mode, Node rechecks the review and commits both lines in one SQLite transaction.](assets/backend-flow.svg)

## Two ways to run it

The **public demo** downloads a static React app, model files and synthetic invoices from GitHub Pages. Comparisons stay in the tab. On reload, the app revalidates saved decisions against the current fixtures. If session storage is blocked, changes last until the next reload.

The **local API** runs with `npm run dev:api`. Two tabs can review the same invoice. Vite mounts a Node HTTP handler on the loopback interface. SQLite stores each revision in `~/.split-review/reviews.sqlite`, outside the web root. The browser previews the decision. The server rechecks eligibility with its own model and order data before recording anything.

Both modes use the same TypeScript policy. Each case has an independent, fixed order snapshot. Accepting consumes every open cent in that case. Reset starts a new review of the original example. In API mode it appends a revision and keeps the previous record.

## Matching and amounts

The matcher screens wording such as “migration estimate” before scoring. For each remaining phrase it compares a normalized embedding with examples of setup, migration and support. It requires a cosine similarity of at least **0.84** and a lead of **0.16** over the next category. Either threshold can force a hold.

For payable services, the words also have to belong to a reviewed vocabulary. “Account setup guide” is close to setup, but the word “guide” could mean a different deliverable. The evidence panel shows the nearest example, runner-up, scores and any exclusion.

A split requires a distinct phrase for each service and positive open balances within the ordered amounts. Each allocation is capped by its line’s open balance. When the invoice equals the sum of those caps, the only possible allocation fills both lines. All comparisons use integer cents. A smaller bill requires a breakdown.

## Recording a decision

The local API accepts `GET` and `POST` at `/api/reviews/{invoiceId}`. A read returns the revision and draft. Each write includes an expected revision, an idempotency key and one command. Only a comparison supplies new phrases and a total. Acceptance carries no allocation amounts.

1. **Lock and check the key.** SQLite starts a write transaction with `BEGIN IMMEDIATE`. The same invoice, key and normalized request return the recorded response. Reusing the key for a different request returns HTTP 409.
2. **Check the revision.** A stale write returns HTTP 409 with the latest snapshot. The UI shows the updated decision. A fresh acceptance still needs an eligible, unrecorded draft.
3. **Commit both lines.** The transaction appends the event and its result. For acceptance it also writes two allocations with their order-line IDs, cents and supporting phrases. A failure on either line rolls back the event, key and both allocations.

The HTTP tests exercise a correction, competing requests, a replay after reset, a database reopen and a forced error on the second allocation.

## Production boundary

The local service demonstrates single-writer transactions on synthetic data. It has no authentication, upstream invoice sync, cross-invoice balance ledger or payment integration.

With real orders, one service would own invoice revisions, permissions and balances. On acceptance it would lock the bill and all affected order lines in a consistent order, recheck both revisions, then atomically record allocations, balances, reviewer identity and the idempotency result. A second invoice spending against the same line must invalidate stale proposals.

A hosted decision model such as Jev could run before that transaction. Store the model version, proposal and supporting text against the source revisions. A timeout or unclear result should leave the invoice in manual review. Compare against the local model on held-out vendors before adopting it.

## Model comparison

A local check covered 38 synthetic phrases labeled setup, migration, support or unclear. All four candidates held the 16 phrases labeled unclear after applying the wording checks and score thresholds. The table counts how often each candidate identified the expected category on the remaining 22 phrases. [Inspect the phrase-level results (CSV)](../public/evaluation/phrase-results.csv)

| Local candidate | Valid phrases identified (of 22) | Approximate asset size |
| --- | --- | --- |
| Potion 2M | 7 | 2.29 MB |
| Potion 4M | 7 | 4.18 MB |
| Blink 8M | 4 | 8.08 MB |
| Bekko System One 17M | 6 | 29.02 MB for weights alone |

The embedding models used the same service examples and similarity thresholds. Bekko used its native four-way Choice head, the same wording exclusions, a minimum top probability of 0.80 and a minimum lead of 0.16. Its first choice for “data import” was unclear even before the probability check. The thresholds were fixed for this comparison. Scores from the two model families have different meanings.

These results cover a single prompt and a small synthetic sample. The current model deferred 15 of the 22 in-scope phrases, including “configure the account.” Improving that coverage requires evaluation on held-out vendor wording. [Potion 2M](https://huggingface.co/minishlab/potion-base-2M) · [Potion 4M](https://huggingface.co/minishlab/potion-base-4M) · [Blink 8M](https://huggingface.co/minishlab/blink-8M) · [Bekko browser model](https://huggingface.co/hotchpotch/bekko-system-one-v0-17m/tree/b886a1f9b91f4e8368d7830080d52d955e2c8dfa/onnx_browser)
