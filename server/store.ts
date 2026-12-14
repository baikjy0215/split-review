import { DatabaseSync } from 'node:sqlite';
import type { Invoice } from '../fixtures/invoices.ts';
import type { Classifier } from '../app/model.ts';
import {
  initialSnapshot, ReviewConflict, transition, type Command, type Snapshot,
} from '../app/commands.ts';

export function openStore(path: string, classify: Classifier) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS review_events (
      invoice TEXT NOT NULL,
      revision INTEGER NOT NULL CHECK (revision > 0),
      request_key TEXT NOT NULL,
      command TEXT NOT NULL,
      snapshot TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (invoice, revision),
      UNIQUE (invoice, request_key)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS allocations (
      invoice TEXT NOT NULL,
      revision INTEGER NOT NULL,
      line TEXT NOT NULL,
      cents INTEGER NOT NULL CHECK (cents > 0),
      evidence TEXT NOT NULL,
      PRIMARY KEY (invoice, revision, line),
      FOREIGN KEY (invoice, revision) REFERENCES review_events(invoice, revision)
    ) STRICT;
  `);

  const latest = db.prepare('SELECT snapshot FROM review_events WHERE invoice = ? ORDER BY revision DESC LIMIT 1');
  const prior = db.prepare('SELECT command, snapshot FROM review_events WHERE invoice = ? AND request_key = ?');
  const append = db.prepare('INSERT INTO review_events (invoice, revision, request_key, command, snapshot) VALUES (?, ?, ?, ?, ?)');
  const allocate = db.prepare('INSERT INTO allocations (invoice, revision, line, cents, evidence) VALUES (?, ?, ?, ?, ?)');

  function read(invoice: Invoice): Snapshot {
    const row = latest.get(invoice.id);
    return row ? JSON.parse(String(row.snapshot)) : initialSnapshot(invoice);
  }

  function write(invoice: Invoice, revision: number, key: string, command: Command): Snapshot {
    const request = JSON.stringify({ revision, command });
    // Serialize writers before checking the revision. Check replay first so a
    // lost response can be recovered even after a later change to the case.
    db.exec('BEGIN IMMEDIATE');
    try {
      const existing = prior.get(invoice.id, key);
      if (existing) {
        if (existing.command !== request) throw new ReviewConflict('This request key belongs to a different change.');
        const replay: Snapshot = JSON.parse(String(existing.snapshot));
        db.exec('COMMIT');
        return replay;
      }
      const current = read(invoice);
      if (revision !== current.revision) throw new ReviewConflict('Another tab changed this invoice. Review the latest version.');
      const next = transition(invoice, current, command, classify);
      append.run(invoice.id, next.revision, key, request, JSON.stringify(next));
      if (next.draft.accepted) {
        // Write exactly the amounts returned to the reviewer, including partial draws.
        if (!next.draft.record) throw new Error('Missing allocation record.');
        for (const line of next.draft.record.lines) {
          allocate.run(invoice.id, next.revision, line.lineId, line.appliedCents, line.phrase);
        }
      }
      db.exec('COMMIT');
      return next;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return { read, write, close: () => db.close() };
}

export type Store = ReturnType<typeof openStore>;
