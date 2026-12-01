import { randomBytes } from 'node:crypto';
import { chmodSync, mkdirSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isAddress, recoverMessageAddress, type Address, type Hex } from 'viem';
import type { Plugin } from 'vite';
import { client, manifest, read, same, secretaryAdmission, validateDeployment } from '../src/lib/chain';

const api = '/api/admissions/';
const challengeLifetime = 2 * 60_000;
const sessionLifetime = 60 * 60_000;

type Timed = { account: Address; expires: number; instance: string };
type Challenge = Timed & { message: string };
type Application = { account: Address; generation: string; firstName: string; lastName: string; birthDate: string; email: string };
type Instance = { key: string; block: bigint };

class RequestError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

async function json(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (req.headers['content-type'] !== 'application/json') throw new RequestError(415, 'Se requiere JSON.');
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 4096) throw new RequestError(413, 'Solicitud demasiado grande.');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error();
    return value;
  } catch { throw new RequestError(400, 'Solicitud JSON inválida.'); }
}

function address(value: unknown): Address {
  if (typeof value !== 'string' || !isAddress(value)) throw new RequestError(400, 'Wallet inválida.');
  return value.toLowerCase() as Address;
}

function profile(body: Record<string, unknown>) {
  const get = (key: string) => typeof body[key] === 'string' ? body[key].trim() : '';
  const firstName = get('firstName');
  const lastName = get('lastName');
  const birthDate = get('birthDate');
  const email = get('email');
  const validName = (value: string) => value.length <= 80 && /\p{L}/u.test(value) && !/[\p{Cc}\p{Cf}]/u.test(value);
  if (!validName(firstName) || !validName(lastName)) throw new RequestError(400, 'Ingresá un nombre y un apellido válidos.');
  const date = new Date(birthDate + 'T00:00:00Z');
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(birthDate) || birthDate.startsWith('0000')
    || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== birthDate || date.getTime() > Date.now()) {
    throw new RequestError(400, 'Ingresá una fecha de nacimiento válida.');
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email) || /[\p{Cc}\p{Cf}]/u.test(email)) {
    throw new RequestError(400, 'Ingresá un email válido.');
  }
  return { firstName, lastName, birthDate, email };
}

async function currentInstance(): Promise<Instance> {
  if (!secretaryAdmission) throw new RequestError(409, 'Este despliegue no usa solicitudes de ingreso.');
  const block = await client.getBlockNumber();
  await validateDeployment(block);
  const genesis = await client.getBlock({ blockNumber: 0n });
  return { key: `${genesis.hash}/${manifest.deploymentBlockHash}`, block };
}

async function admission(account: Address, block: bigint) {
  const [member, approved, generation] = await Promise.all([
    read<boolean>('ClubRegistry', 'isMember', [account], block),
    read<boolean>('ClubRegistry', 'admissionApproved', [account], block),
    read<bigint>('ClubRegistry', 'membershipGeneration', [account], block),
  ]);
  return { member, approved, generation: String(generation) };
}

function consume<T extends Timed>(entries: Map<string, T>, value: unknown) {
  const entry = typeof value === 'string' ? entries.get(value) : undefined;
  if (!entry || entry.expires <= Date.now()) throw new RequestError(401, 'La firma o sesión venció. Volvé a verificar tu wallet.');
  return entry;
}

function remember<T extends Timed>(entries: Map<string, T>, entry: T) {
  for (const [key, saved] of entries) if (saved.expires <= Date.now()) entries.delete(key);
  if (entries.size >= 256) entries.delete(entries.keys().next().value!);
  const key = randomBytes(32).toString('hex');
  entries.set(key, entry);
  return key;
}

export function admissions(directory: string): Plugin {
  const challenges = new Map<string, Challenge>();
  const sessions = new Map<string, Timed>();
  let database: DatabaseSync | undefined;
  function db() {
    if (!database) {
      mkdirSync(directory, { recursive: true, mode: 0o700 });
      chmodSync(directory, 0o700);
      const file = join(directory, 'admissions.sqlite');
      database = new DatabaseSync(file);
      chmodSync(file, 0o600);
      database.exec(`CREATE TABLE IF NOT EXISTS applications (
        instance TEXT NOT NULL, account TEXT NOT NULL, generation TEXT NOT NULL,
        firstName TEXT NOT NULL, lastName TEXT NOT NULL, birthDate TEXT NOT NULL, email TEXT NOT NULL,
        rejected INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(instance, account, generation)
      ) STRICT`);
    }
    return database;
  }

  async function handle(req: IncomingMessage, origin: string, action: string) {
    if (req.method !== 'POST') throw new RequestError(405, 'Usá POST.');
    if (req.headers.host !== new URL(origin).host || req.headers.origin !== origin) {
      throw new RequestError(403, 'Origen no autorizado.');
    }
    const body = await json(req);
    const instance = await currentInstance();
    const { key, block } = instance;
    if (action === 'challenge') {
      const account = address(body.account);
      const expires = Date.now() + challengeLifetime;
      const message = [
        'DAFC · Acceso privado a solicitudes de ingreso', `Origen: ${origin}`, `Instancia: ${key}`,
        `Wallet: ${account}`, `Vence: ${new Date(expires).toISOString()}`, `Nonce: ${randomBytes(16).toString('hex')}`,
      ].join('\n');
      return { message, challenge: remember(challenges, { account, expires, message, instance: key }) };
    }
    if (action === 'session') {
      const challenge = consume(challenges, body.challenge);
      challenges.delete(body.challenge as string);
      if (challenge.instance !== key || typeof body.signature !== 'string' || !/^0x[0-9a-f]{130}$/i.test(body.signature)) {
        throw new RequestError(401, 'Firma inválida.');
      }
      const signer = await recoverMessageAddress({ message: challenge.message, signature: body.signature as Hex }).catch(() => undefined);
      if (!same(signer, challenge.account)) throw new RequestError(401, 'Firma inválida.');
      const expires = Date.now() + sessionLifetime;
      return { token: remember(sessions, { account: challenge.account, instance: key, expires }), expires };
    }

    const authorization = req.headers.authorization;
    const session = consume(sessions, authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined);
    if (session.instance !== key) throw new RequestError(401, 'Cambió el despliegue. Volvé a verificar tu wallet.');
    if (action === 'mine' || action === 'submit') {
      const { member, approved, generation } = await admission(session.account, block);
      if (action === 'mine') {
        if (member || approved) return { status: member ? 'active' : 'approved' };
        const record = db().prepare('SELECT rejected FROM applications WHERE instance = ? AND account = ? AND generation = ?')
          .get(key, session.account, generation);
        return { status: record ? record.rejected ? 'rejected' : 'pending' : 'none' };
      }
      if (member || approved) throw new RequestError(409, 'Esta wallet ya tiene membresía o autorización.');
      const { firstName, lastName, birthDate, email } = profile(body);
      const result = db().prepare('INSERT OR IGNORE INTO applications (instance, account, generation, firstName, lastName, birthDate, email) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(key, session.account, generation, firstName, lastName, birthDate, email);
      if (!result.changes) throw new RequestError(409, 'Ya existe una solicitud para esta wallet.');
      return { status: 'pending' };
    }

    if (action !== 'pending' && action !== 'pending-count' && action !== 'check' && action !== 'reject') throw new RequestError(404, 'Acción desconocida.');
    const secretary = await read<Address>('ClubRegistry', 'secretary', [], block);
    if (!same(session.account, secretary)) throw new RequestError(403, 'Solo Secretaría puede revisar solicitudes.');
    if (action === 'check' || action === 'reject') {
      const account = address(body.account);
      const { member, approved, generation } = await admission(account, block);
      if (member || approved || generation !== body.generation) throw new RequestError(409, 'La solicitud ya cambió. Actualizá la bandeja.');
      if (action === 'check') {
        const pending = db().prepare('SELECT 1 FROM applications WHERE instance = ? AND account = ? AND generation = ? AND rejected = 0')
          .get(key, account, generation);
        if (!pending) throw new RequestError(409, 'La solicitud ya no está pendiente.');
        return { status: 'pending' };
      }
      const result = db().prepare('UPDATE applications SET rejected = 1 WHERE instance = ? AND account = ? AND generation = ? AND rejected = 0')
        .run(key, account, generation);
      if (!result.changes) throw new RequestError(409, 'La solicitud ya no está pendiente.');
      return { status: 'rejected' };
    }

    const candidates = db().prepare('SELECT account, generation FROM applications WHERE instance = ? AND rejected = 0')
      .all(key) as Pick<Application, 'account' | 'generation'>[];
    const eligible = await Promise.all(candidates.map(async row => {
      const state = await admission(row.account, block);
      return !state.member && !state.approved && state.generation === row.generation;
    }));
    if (action === 'pending-count') {
      const pending = db().prepare('SELECT 1 FROM applications WHERE instance = ? AND account = ? AND generation = ? AND rejected = 0');
      return { count: candidates.filter((row, index) => eligible[index] && pending.get(key, row.account, row.generation)).length };
    }
    const select = db().prepare('SELECT account, generation, firstName, lastName, birthDate, email FROM applications WHERE instance = ? AND account = ? AND generation = ? AND rejected = 0');
    return { applications: candidates.flatMap((row, index) => {
      const details = eligible[index] && select.get(key, row.account, row.generation);
      return details ? [details] : [];
    }) };
  }

  function middleware(port: () => number | undefined) {
    return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
      if (!req.url?.startsWith(api)) return next();
      const action = req.url.slice(api.length);
      const reply = (status: number, body: object) => {
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        res.end(JSON.stringify(body));
      };
      void handle(req, `http://127.0.0.1:${port()}`, action).then(
        result => reply(200, result),
        error => reply(error instanceof RequestError ? error.status : 503, { error: error instanceof RequestError ? error.message : 'No pudimos acceder a las solicitudes o verificar el despliegue.' }),
      );
    };
  }
  return {
    name: 'dafc-admissions',
    configureServer(server) {
      server.middlewares.use(middleware(() => server.config.server.port));
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware(() => {
        const listening = server.httpServer.address();
        return listening && typeof listening === 'object' ? listening.port : server.config.preview.port;
      }));
    },
  };
}
