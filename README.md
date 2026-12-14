# Split Review

[Open the demo](https://baikjy0215.github.io/split-review/) · [Product brief](docs/product-brief.md) · [Architecture](docs/architecture.md) · [API walkthrough](docs/demo.md#try-two-reviewers)

A supplier bills $2,000 for “Setup and Data import.” The purchase order covers $800 of account setup and $1,200 of migration. What if a previous invoice already used $300?

Split Review shows an accounts payable reviewer which phrases support each line, how much remains and whether the evidence determines a single split. The model matches wording. The application checks amounts in cents. A person accepts the split.

[![Review a bundled invoice with highlighted phrases, open balances and two proposed allocations.](docs/assets/workspace.png)](https://baikjy0215.github.io/split-review/)

## Try the decision

| Example | What changes | What to try |
| --- | --- | --- |
| [Matching services](https://baikjy0215.github.io/split-review/?invoice=INV-2084#workspace) | Both services match and both lines are open. | Inspect the evidence, then accept $800 and $1,200. Both lines close. |
| [Different service](https://baikjy0215.github.io/split-review/?invoice=INV-2085#workspace) | “Priority support” replaces migration at the same price. | Look for the unmatched line. Simulate a corrected invoice by changing the second phrase to “Data import.” |
| [Used balance](https://baikjy0215.github.io/split-review/?invoice=INV-2086#workspace) | An earlier $300 bill leaves $900 for migration. | Change the invoice to $1,700 and compare. The split is now $800 and $900. Try $1,600 to see why a breakdown is needed. |

The three cases are independent synthetic examples. The public demo runs entirely in the browser. Compared edits and accepted decisions last for the tab session when storage is available. **Reset case** restores the selected example. No account, API key or payment connection is needed.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. To try the same interface with shared state, run **`npm run dev:api`** and open the local URL in two tabs. Compare a change in one, then submit the old draft in the other. The Node API returns the latest revision and declines the stale edit.

The optional backend uses SQLite. It checks request keys and revisions, recomputes eligibility and writes both allocations in one transaction. The database lives at `~/.split-review/reviews.sqlite`. Each case has fixed order balances. There is no real ledger or multi-user authentication. [Reproduce a conflicting edit or retry](docs/demo.md#try-two-reviewers).

## Check the implementation

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

The tests cover disputed wording, one-cent differences, stale requests, retry safety, rollback, and browser flows at desktop and phone sizes. CI runs these checks before publishing `dist/` to GitHub Pages.

| Code | Responsibility |
| --- | --- |
| [Matcher](app/model.ts) | Score service phrases locally and explain uncertain matches |
| [Policy](app/review.ts) and [commands](app/commands.ts) | Check distinct evidence, exact balances and permitted changes |
| [Workspace](app/Workspace.tsx) | Compare edits, inspect evidence and handle conflicts |
| [HTTP handler](server/api.ts) and [store](server/store.ts) | Validate commands, serialize writes and persist allocations |
| [Tests](tests/) | Exercise the model, policy, HTTP API and rendered app |

## Why a local embedding model?

Model2Vec Potion 2M matched “Data import” to migration in a 2.29 MB download. Bekko System One 17M, a local decision model, returned “unclear” for that phrase. Potion identified only 7 of 22 in-scope phrases in the [synthetic comparison](docs/architecture.md#model-comparison). This demo favors holding uncertain wording for review. A hosted decision model such as Jev could be evaluated against held-out vendors for coverage, errors, latency and cost.

[Model license](public/model/LICENSE.txt) · [Font license](public/fonts/OFL.txt)
