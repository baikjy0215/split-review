# Running and reviewing the demo

Use Node.js 24 and npm. Install the locked dependencies with `npm ci`. Run `npm run dev` for the browser demo or `npm run dev:api` for the shared local review. Open the address printed by Vite.

## Walkthrough

1. Open **Matching services**. Compare the invoice phrases against the two order lines. Accept the split and check both open balances. Reload the tab to see the recorded decision.
2. Open **Different service**. The invoice total is the same, but priority support has no matching order line. Open **Review supplier correction** to see the service description the supplier revised. **Compare correction** reruns the checks.
3. Open **Used balance**. A prior invoice used $300 for migration, leaving $900. The $2,000 invoice exceeds the combined open balances by $300. Compare the attached $1,700 correction. Accept the $800 setup and $900 migration split to close both lines.
4. Open **Partial invoice**. Both services match, but the $1,600 total alone leaves several options. Select **Review supplier breakdown**, then **Compare breakdown**. Accept the $700 and $900 allocations. Check that $100 of setup and $300 of migration are still open.
5. Select **View record** and **Download JSON**. The export contains the source document ID, billed phrases, order lines, cents applied and before-and-after balances. It stays on your device.
6. Open **Inspect matching evidence** to see the closest example, runner-up, cosine similarity and margin for scored phrases. Wording such as “data import tax” shows the reason the check stopped before scoring. Use **Reset case** to restore that example independently.

![Used balance shows a $300 migration shortfall and a disabled acceptance button.](assets/used-balance.png)

## What actually runs

React and TypeScript render four independent synthetic cases. In the static demo, the browser saves compared edits and accepted decisions in the tab’s session storage. If the browser blocks storage, the app keeps changes in memory while the page is open and explains the reload limit. An exact match closes both order lines. The itemized example leaves unused balances open. Manual edits detach supplier evidence. Use **Reset case** to return to the original invoice and review its attachment. Vendor, currency and the two order lines are fixed. The demo assumes a shared service period.

The browser downloads the bundled vocabulary, scales and quantized embeddings from the same origin. A greedy WordPiece tokenizer and normalized mean pooling produce a phrase vector. A candidate must clear both a cosine similarity threshold and a margin over the runner-up. For the two payable services, a final check holds phrases with words outside the reviewed vocabulary for that line. For example, “account setup guide” scores close to setup, but “guide” changes what the supplier may have delivered. The evidence panel shows the score and the word to check. These thresholds still need calibration on vendor data.

Weights are adapted from [potion-base-2M at the pinned revision](https://huggingface.co/minishlab/potion-base-2M/tree/389b9f64be5aa4ae7a6bc6fe95ef20ce485ae5da). The complete 64-dimensional embedding table uses symmetric int8 quantization per token with little-endian float32 scales. The upstream [license](../public/model/LICENSE.txt) accompanies the files.

## Try two reviewers

1. Run `npm run dev:api` and open [Used balance](http://127.0.0.1:5180/?invoice=INV-2086#workspace). Select **Reset case**, then open the same URL in a second tab.
2. In the first tab, compare a corrected total of $1,700.
3. In the second tab, try comparing $1,600. The server declines the stale edit and returns the current $1,700 draft. Review the updated split before accepting.
4. Reload either tab to see the recorded result. Reset restores the example and preserves the earlier events in SQLite.

The database lives at `~/.split-review/reviews.sqlite`. Use synthetic inputs only. The local server binds to the loopback address and has no user accounts.

## Inspect the API

Read `GET /api/reviews/INV-2086` to get the latest revision. On a new database this starts at 0. The following shell example simulates a correction followed by acceptance on that initial revision.

```sh
url=http://127.0.0.1:5180/api/reviews/INV-2086
curl "$url"
curl "$url" -H 'Content-Type: application/json' -H 'Idempotency-Key: compare-1' \
  -d '{"revision":0,"command":{"type":"compare","bill":{"phrases":["Setup","Data import"],"cents":170000}}}'
curl "$url" -H 'Content-Type: application/json' -H 'Idempotency-Key: accept-1' \
  -d '{"revision":1,"command":{"type":"accept"}}'
```

Repeat the last request verbatim to retrieve the original result. Try the same revision with a new key to see a conflict. Use fresh keys and the current revision for new operations. A reset command takes the form `{"type":"reset"}`.

To try the itemized path, read `GET /api/reviews/INV-2087`. Send `{"type":"apply-document","documentId":"INV-2087-A"}` as the command using the current revision. The API resolves the supplier amounts. Submit the next revision with `{"type":"accept"}` and a new key. The response includes `draft.record`, the same data offered by **Download JSON**.

## Checks

- `npm test` runs the policy, matcher, phrase comparison and HTTP transaction tests using disposable databases.
- `npm run build` type-checks the browser, local API and browser tests, then builds the static demo. `npm run preview` serves it locally.
- After building, run `npx playwright install chromium` and `npm run test:browser` for desktop, phone and two-tab flows. The API browser test uses a separate in-memory database. CI runs these checks before publishing the static build.

[Architecture and model comparison](architecture.md)
