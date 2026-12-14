# Split Review

[Open the demo](https://baikjy0215.github.io/split-review/) · [Product brief](docs/product-brief.md) · [Architecture](docs/architecture.md) · [API walkthrough](docs/demo.md#try-two-reviewers)

A supplier bills $1,600 for setup and data migration. The purchase order has $2,000 open. Both services match, but how much belongs on each line?

Split Review connects the invoice wording to the order, then checks whether the evidence determines a single split. The model identifies services. A shared TypeScript policy checks each amount against the order in cents. A reviewer decides whether to accept.

**[Try the partial invoice](https://baikjy0215.github.io/split-review/?invoice=INV-2087#workspace)**. Open the supplier breakdown, compare the amounts and accept the split. Select **View record** to see where the $1,600 went and why $400 remains open.

[![A $1,600 charge splits into $700 for setup and $900 for migration, leaving $400 open.](docs/assets/workspace.png)](https://baikjy0215.github.io/split-review/?invoice=INV-2087#workspace)

## Try the decision

| Example | What changes | What to try |
| --- | --- | --- |
| [Matching services](https://baikjy0215.github.io/split-review/?invoice=INV-2084#workspace) | Both services match and both lines are open. | Inspect the evidence, then accept $800 and $1,200. Both lines close. |
| [Different service](https://baikjy0215.github.io/split-review/?invoice=INV-2085#workspace) | “Priority support” replaces migration at the same price. | Inspect the revised description beside the original. Compare the correction and verify both matches. |
| [Used balance](https://baikjy0215.github.io/split-review/?invoice=INV-2086#workspace) | An earlier $300 bill leaves $900 for migration. | Review the supplier’s $1,700 correction. Acceptance applies $800 and $900. |
| [Partial invoice](https://baikjy0215.github.io/split-review/?invoice=INV-2087#workspace) | The total alone permits multiple splits. | The breakdown lists migration first. The order lists setup first. Check that $700 goes to setup and $900 to migration. |

The four cases are independent synthetic examples. Compared documents carry a source reference. Editing a field manually removes the link. Each accepted split has a downloadable JSON record of its source, supporting phrases and before-and-after balances.

The public demo runs entirely in the browser. Compared edits and accepted decisions last for the tab session when storage is available. **Reset case** restores the selected example. No account, API key or payment connection is needed.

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

The tests cover disputed wording, reversed service order, one-cent discrepancies, stale requests and rollback. A [two-tab test](tests/browser/shared.spec.ts) drops the response after a write, checks that the retry records the split once, then compares the downloaded record with the API result. CI runs these checks before publishing `dist/` to GitHub Pages.

| Code | Responsibility |
| --- | --- |
| [Matcher](app/model.ts) | Score service phrases locally and explain uncertain matches |
| [Policy](app/review.ts) and [commands](app/commands.ts) | Validate document references, phrase matches, allocations and balances |
| [Workspace](app/Workspace.tsx) | Compare corrections, inspect evidence and export the decision record |
| [HTTP handler](server/api.ts) and [store](server/store.ts) | Validate commands, serialize writes and persist allocations |
| [Tests](tests/) | Exercise the model, policy, HTTP API and rendered app |

## Why a local embedding model?

Model2Vec Potion 2M matched “Data import” to migration in a 2.29 MB download. Bekko System One 17M, a local decision model, returned “unclear” for that phrase. Potion identified only 7 of 22 in-scope phrases in the [synthetic comparison](docs/architecture.md#model-comparison). This demo favors holding uncertain wording for review. A hosted decision model such as Jev could be evaluated against held-out vendors for coverage, errors, latency and cost.

[Model license](public/model/LICENSE.txt) · [Font license](public/fonts/OFL.txt)
