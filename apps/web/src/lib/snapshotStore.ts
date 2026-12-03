// Derived history. A prepared range is committed only with a complete snapshot.
// Optional persistence (IndexedDB) survives reloads; a persisted checkpoint is trusted only after its block hash matches the chain.
export class InvalidSnapshotError extends Error {}
export interface ChainPoint { number: bigint; hash: string }
interface IndexedEvent { blockNumber: bigint; logIndex: number; transactionHash: string }
export async function retryTransientHeaderRead<T>(
  read: () => Promise<T>,
  wait: (milliseconds: number) => Promise<void> = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)),
): Promise<T> {
  for (const delay of [500, 1000]) {
    try { return await read(); }
    catch (error) {
      if (!(error instanceof Error) || !/header not found/i.test(error.message)) throw error;
      await wait(delay);
    }
  }
  return read();
}

export interface StoredHistory<T> { key: string; point: ChainPoint; events: T[] }
export interface EventPersistence<T> {
  load(): Promise<StoredHistory<T> | undefined>;
  save(history: StoredHistory<T>): void;
  remove(): void;
}
export class EventStore<T extends IndexedEvent> {
  private current?: StoredHistory<T>;
  constructor(private readonly persistence?: EventPersistence<T>) {}
  private revision = 0;
  private branch = 0;
  get lineage() { return this.branch; }
  get epoch() { return this.revision; }
  clear() { this.current = undefined; ++this.revision; ++this.branch; this.persistence?.remove(); }
  async prepare(key: string, target: ChainPoint, origin: bigint, hashAt: (n: bigint) => Promise<string>, fetch: (from: bigint, to: bigint) => Promise<T[]>, rebuild = false) {
    let previous = this.current;
    if (!previous && !rebuild && this.persistence) {
      const stored = await this.persistence.load().catch(() => undefined);
      if (stored?.key === key) previous = stored;
    }
    if (previous && (rebuild || previous.key !== key || target.number < previous.point.number)) { this.clear(); previous = undefined; }
    let revision = this.revision;
    let incoming: T[];
    if (previous) {
      // The checkpoint hash check and the incremental fetch are independent: run them together, and keep the
      // increment only if the checkpoint is still canonical. Otherwise discard it and rebuild from the origin.
      const checkpoint = previous.point;
      const from = checkpoint.number + 1n;
      const increment = from <= target.number ? fetch(from, target.number) : Promise.resolve([]);
      let canonical: boolean;
      try { canonical = await hashAt(checkpoint.number) === checkpoint.hash; }
      catch (error) { increment.catch(() => undefined); throw error; }
      if (canonical) incoming = await increment;
      else {
        increment.catch(() => undefined);
        this.clear(); previous = undefined; revision = this.revision;
        incoming = origin <= target.number ? await fetch(origin, target.number) : [];
      }
    } else incoming = origin <= target.number ? await fetch(origin, target.number) : [];
    const unique = new Map<string, T>();
    for (const event of [...(previous?.events ?? []), ...incoming]) {
      if (event.blockNumber < origin || event.blockNumber > target.number) throw new InvalidSnapshotError('Evento fuera del bloque objetivo.');
      unique.set(`${event.blockNumber}:${event.transactionHash.toLowerCase()}:${event.logIndex}`, event);
    }
    const events = [...unique.values()].sort((a, b) => a.blockNumber === b.blockNumber ? a.logIndex - b.logIndex : a.blockNumber < b.blockNumber ? -1 : 1);
    return { events, commit: () => {
      if (revision !== this.revision) throw new InvalidSnapshotError('Lectura invalidada durante el refresco.');
      this.current = { key, point: target, events }; ++this.revision;
      this.persistence?.save(this.current);
    } };
  }
}

// Shared refresh scheduler: coalesce repeated requests; keep one follow-up for a newer identity/receipt.
export class RefreshQueue {
  private active?: Promise<void>;
  private pending?: () => Promise<void>;
  run(task: () => Promise<void>, replace = false): Promise<void> {
    if (this.active) { if (replace) this.pending = task; return this.active; }
    this.active = (async () => {
      let next: (() => Promise<void>) | undefined = task;
      try { while (next) { await next(); next = this.pending; this.pending = undefined; } }
      finally { this.active = undefined; this.pending = undefined; }
    })();
    return this.active;
  }
}
