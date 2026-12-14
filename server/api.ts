import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { cases } from '../fixtures/invoices.ts';
import { createClassifier } from '../app/model.ts';
import { parseCommand, ReviewConflict } from '../app/commands.ts';
import { openStore, type Store } from './store.ts';

export function createStore(path: string) {
  const asset = (name: string) => readFileSync(new URL('../public/model/' + name, import.meta.url));
  const bytes = (name: string) => Uint8Array.from(asset(name)).buffer;
  const classify = createClassifier(JSON.parse(asset('vocabulary.json').toString()), bytes('vectors.bin'), bytes('scales.bin'));
  return openStore(path, classify);
}

class InvalidInput extends Error {}

async function readBody(req: IncomingMessage) {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) throw new InvalidInput('Request exceeds 4 KB.');
    parts.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  } catch {
    throw new InvalidInput('Expected JSON.');
  }
}

export function reviewApi(store: Store) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    function send(status: number, data: unknown) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    }
    const invoice = cases.find(item => req.url === '/api/reviews/' + item.id);
    if (!invoice) return send(404, { error: 'Unknown invoice.' });
    if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) {
      return send(403, { error: 'Use the local workspace.' });
    }

    try {
      if (req.method === 'GET') return send(200, store.read(invoice));
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'GET, POST');
        return send(405, { error: 'Use GET or POST.' });
      }
      if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
        return send(415, { error: 'Expected application/json.' });
      }
      const key = req.headers['idempotency-key'];
      if (typeof key !== 'string' || !/^[a-zA-Z0-9_-]{1,96}$/.test(key)) {
        throw new InvalidInput('Supply an Idempotency-Key header.');
      }
      const body = await readBody(req);
      const revision = body?.revision;
      const command = parseCommand(body?.command);
      if (!Number.isSafeInteger(revision) || revision < 0 || !command) {
        throw new InvalidInput('Expected a revision and a valid review command.');
      }
      send(200, store.write(invoice, revision, key, command));
    } catch (error) {
      if (error instanceof InvalidInput) return send(400, { error: error.message });
      if (error instanceof ReviewConflict) return send(409, { error: error.message, latest: store.read(invoice) });
      console.error(error);
      send(500, { error: 'Could not save this review.' });
    }
  };
}
