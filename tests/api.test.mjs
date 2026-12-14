import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createStore, reviewApi } from '../server/api.ts';

async function workspace(t) {
  const folder = mkdtempSync(join(tmpdir(), 'split-review-'));
  const path = join(folder, 'reviews.sqlite');
  let store = createStore(path);
  const server = createServer((req, res) => reviewApi(store)(req, res));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/api/reviews/';
  const db = new DatabaseSync(path);
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
    store.close();
    rmSync(folder, { recursive: true, force: true });
  });
  async function request(id, options) {
    const response = await fetch(url + id, options);
    return { status: response.status, body: await response.json() };
  }
  function post(id, key, revision, command, headers = {}) {
    return request(id, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key, ...headers },
      body: JSON.stringify({ revision, command }),
    });
  }
  return { get: request, post, db, reopen: () => { store.close(); store = createStore(path); } };
}

const accept = { type: 'accept' };
const reset = { type: 'reset' };
const match = 'INV-2084';
const held = 'INV-2086';
const correction = { type: 'compare', bill: { cents: 170000, phrases: ['Data import', 'Setup'] } };

test('server enforces the hold, then records the corrected amounts and their sources', async t => {
  const api = await workspace(t);
  const forged = { ...accept, eligible: true, balances: [80000, 120000], bill: correction.bill };
  assert.equal((await api.post(held, 'forged', 0, forged)).status, 409);
  assert.equal((await api.post('INV-2085', 'forged', 0, forged)).status, 409);
  const corrected = await api.post(held, 'correct', 0, correction);
  assert.equal(corrected.body.revision, 1);
  assert.equal(corrected.body.draft.accepted, false);
  const stale = await api.post(held, 'old', 0, accept);
  assert.equal(stale.status, 409);
  assert.deepEqual(stale.body.latest, corrected.body);
  const recorded = await api.post(held, 'record', 1, accept);
  assert.equal(recorded.body.draft.accepted, true);
  assert.deepEqual(api.db.prepare('SELECT line, cents, evidence FROM allocations ORDER BY line').all()
    .map(row => ({ ...row })), [
    { line: '01', cents: 80000, evidence: 'Setup' },
    { line: '02', cents: 90000, evidence: 'Data import' },
  ]);
  api.reopen();
  assert.deepEqual(await api.get(held), recorded);
  assert.equal((await api.post(held, 'edit', 2, correction)).status, 409);
  assert.equal((await api.get(match)).body.revision, 0);
});

test('competing submissions commit once and a retry recovers its original snapshot', async t => {
  const { post, get, db } = await workspace(t);
  const results = await Promise.all(['a', 'b'].map(key => post(match, key, 0, accept)));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const winner = results.findIndex(r => r.status === 200);
  const key = ['a', 'b'][winner];
  assert.equal((await post(match, key, 0, reset)).status, 409);
  assert.equal((await post(match, 'another', 1, accept)).status, 409);
  const cleared = await post(match, 'clear', 1, reset);
  assert.equal(cleared.body.revision, 2);
  assert.equal(cleared.body.draft.accepted, false);
  assert.deepEqual(await post(match, key, 0, accept), results[winner]);
  assert.deepEqual(await get(match), cleared);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM allocations').get().n, 2);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM review_events').get().n, 2);
});

test('failure on the second allocation rolls back the first line, event and key', async t => {
  const { db, post, get } = await workspace(t);
  db.exec("CREATE TRIGGER fail BEFORE INSERT ON allocations WHEN NEW.line = '02' BEGIN SELECT RAISE(ABORT, 'test failure'); END");
  t.mock.method(console, 'error', () => {});
  assert.equal((await post(match, 'try', 0, accept)).status, 500);
  assert.equal((await get(match)).body.revision, 0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM allocations').get().n, 0);
  db.exec('DROP TRIGGER fail');
  assert.equal((await post(match, 'try', 0, accept)).status, 200);
});

test('rejects malformed, oversized and cross-origin requests without advancing the invoice', async t => {
  const { post, get } = await workspace(t);
  assert.equal((await get('missing')).status, 404);
  assert.equal((await get(match, { method: 'DELETE' })).status, 405);
  assert.equal((await post(match, '', 0, accept)).status, 400);
  assert.equal((await post(match, 'a', -1, accept)).status, 400);
  assert.equal((await post(match, 'a', 0, { ...correction, bill: { ...correction.bill, cents: 1.5 } })).status, 400);
  assert.equal((await post(match, 'a', 0, { ...accept, note: 'x'.repeat(5000) })).status, 400);
  assert.equal((await post(match, 'a', 0, accept, { Origin: 'https://other.example' })).status, 403);
  assert.equal((await get(match)).body.revision, 0);
});

test('only the linked supplier document can supply partial amounts, even on replay', async t => {
  const { post, get, db, reopen } = await workspace(t);
  const id = 'INV-2087';
  const apply = { type: 'apply-document', documentId: 'INV-2087-A' };
  const forged = {
    cents: 160000, phrases: ['Data import', 'Setup'], documentId: apply.documentId,
    amountsByPhrase: [80000, 80000], accepted: true,
  };
  const manual = await post(id, 'manual', 0, { type: 'compare', bill: forged });
  assert.equal(manual.body.draft.documentId, undefined);
  assert.equal((await post(id, 'forged', 1, { ...accept, ...forged })).status, 409);
  assert.equal((await post(id, 'wrong', 1, { ...apply, documentId: 'INV-2085-R1' })).status, 409);
  assert.equal((await post(id, 'invalid', 1, { type: 'apply-document' })).status, 400);

  const documented = await post(id, 'doc', 1, { ...apply, amountsByPhrase: forged.amountsByPhrase });
  assert.equal(documented.body.draft.accepted, false);
  assert.equal(documented.body.draft.documentId, apply.documentId);
  assert.equal((await post(id, 'stale', 1, accept)).status, 409);
  const recorded = await post(id, 'save', 2, accept);
  assert.equal(recorded.body.draft.record.documentId, apply.documentId);
  assert.equal(recorded.body.draft.record.basis, 'supplier-amounts');
  assert.deepEqual(recorded.body.draft.record.lines.map(row => row.openAfterCents), [10000, 30000]);
  assert.deepEqual(await post(id, 'save', 2, accept), recorded);
  assert.deepEqual(db.prepare('SELECT cents FROM allocations ORDER BY line').all().map(row => row.cents), [70000, 90000]);
  reopen();
  assert.deepEqual(await get(id), recorded);
  const cleared = await post(id, 'reset', 3, reset);
  assert.equal(cleared.body.draft.record, undefined);
  assert.equal(cleared.body.draft.documentId, undefined);
});
