// Client for the DAFC subgraph, reached through the allow-listed /api/graphql proxy.
// Non-authoritative: it only seeds the event history. Callers verify the indexed block hash against the RPC,
// fill the tail with getLogs, and fall back to RPC on any problem. Contract state is always read from the chain.
import { decodeAbiParameters, type AbiEvent, type Hex } from 'viem';
import type { ActivityEvent, ContractName } from './chain';

export interface IndexerMeta { number: bigint; hash: Hex; hasIndexingErrors: boolean }
interface IndexedLog {
  id: string; contract: string; eventName: string; args: Hex | null; blockNumber: string; blockHash: Hex;
  timestamp: string; transactionHash: Hex; transactionIndex: string; logIndex: string;
}
const PAGE = 1000;
const pad = (n: bigint) => n.toString().padStart(12, '0');

export function createIndexer(endpoint: string, contracts: Record<string, { abi: readonly unknown[] }>) {
  async function get<T>(params: Record<string, string>): Promise<T> {
    const response = await fetch(`${endpoint}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw Error(`Indexador HTTP ${response.status}`);
    const { data } = await response.json() as { data?: T };
    if (!data) throw Error('Indexador sin datos');
    return data;
  }

  async function meta(): Promise<IndexerMeta> {
    const { _meta } = await get<{ _meta: { block: { number: number; hash: Hex }; hasIndexingErrors: boolean } }>({ op: 'meta' });
    return { number: BigInt(_meta.block.number), hash: _meta.block.hash, hasIndexingErrors: _meta.hasIndexingErrors };
  }

  function decode(log: IndexedLog): ActivityEvent {
    const contract = contracts[log.contract];
    const event = contract?.abi.find((item): item is AbiEvent =>
      (item as AbiEvent).type === 'event' && (item as AbiEvent).name === log.eventName);
    if (!event || !log.args) throw Error(`Evento indexado desconocido o sin argumentos: ${log.contract}.${log.eventName}`);
    const [args] = decodeAbiParameters([{ type: 'tuple', components: event.inputs }], log.args);
    return {
      contract: log.contract as ContractName, eventName: log.eventName, args: args as unknown as Record<string, unknown>,
      blockNumber: BigInt(log.blockNumber), blockHash: log.blockHash, transactionHash: log.transactionHash,
      transactionIndex: Number(log.transactionIndex), logIndex: Number(log.logIndex),
    };
  }

  /** All indexed logs with from <= blockNumber <= to, read consistently at block `pin`. */
  async function logs(from: bigint, to: bigint, pin: bigint): Promise<ActivityEvent[]> {
    const events: ActivityEvent[] = [];
    let after = `${pad(from)}-`;
    for (;;) {
      const { logs } = await get<{ logs: IndexedLog[] }>({
        op: 'logs', block: String(pin), from: String(from), to: String(to), after,
      });
      events.push(...logs.map(decode));
      if (logs.length < PAGE) return events;
      after = logs[logs.length - 1].id;
    }
  }

  /** True when the indexer has any log after `block` (cheap, CDN-cached change detection). */
  async function hasLogsAfter(block: bigint, current: IndexerMeta): Promise<boolean> {
    if (current.number <= block) return false;
    const { logs } = await get<{ logs: IndexedLog[] }>({
      op: 'logs', block: String(current.number), from: String(block + 1n), to: String(current.number), after: `${pad(block + 1n)}-`,
    });
    return logs.length > 0;
  }

  return { meta, logs, hasLogsAfter };
}
