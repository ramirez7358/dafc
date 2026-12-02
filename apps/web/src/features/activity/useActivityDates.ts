import { useEffect, useState } from 'react';
import { client, manifest, type ActivityEvent, type Snapshot } from '../../lib/chain';
import { cacheGet, cacheSet } from '../../lib/persist';

type Header = { hash: string; timestamp: bigint };
// Bounded session header cache. Rebuilds/reorgs change lineage.
let cacheScope = '';
const headers = new Map<string, Header>();
// Finalized headers (far below the snapshot head) also persist across reloads on Sepolia. A reorg cannot change them.
const FINALITY = 128n;
const finalKey = `headers:${manifest.chainId}:${manifest.deploymentBlockHash}`;
const persistent = manifest.chainId !== 31337;
let final: Promise<Map<string, Header>> | undefined;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const finalHeaders = () => final ??= cacheGet<Map<string, Header>>(finalKey).then(m => m instanceof Map ? m : new Map(), () => new Map());
async function header(blockNumber: bigint, scope: string, head: bigint): Promise<Header> {
  const isFinal = persistent && blockNumber + FINALITY <= head;
  const stored = isFinal ? (await finalHeaders()).get(String(blockNumber)) : undefined;
  if (stored) return stored;
  const key = `${scope}:${blockNumber}`;
  const cached = headers.get(key);
  if (cached) return cached;
  const block = await client.getBlock({ blockNumber });
  const value = { hash: block.hash, timestamp: block.timestamp };
  if (cacheScope === scope) {
    if (headers.size >= 512) headers.delete(headers.keys().next().value!);
    headers.set(key, value);
  }
  if (isFinal) {
    const map = await finalHeaders();
    map.set(String(blockNumber), value);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void cacheSet(finalKey, map), 500);
  }
  return value;
}
export function useActivityPeriod(data: Snapshot, period: string, attempt: number) {
  const scope = `${data.instance}:${data.lineage}`;
  if (cacheScope !== scope) { headers.clear(); cacheScope = scope; }
  const rangeKey = `${scope}:${data.blockHash}:${period}:${attempt}`;
  const [range, setRange] = useState<{ key: string; from?: bigint; error?: string }>();
  useEffect(() => {
    if (period === 'todo') return;
    let active = true;
    (async () => {
      const check = async () => { if ((await client.getBlock({ blockNumber: data.block })).hash !== data.blockHash) throw Error('El historial cambió. Actualizá el estado para consultar las fechas.'); };
      await check();
      const threshold = data.timestamp - BigInt(period === '7' ? 7 : 30) * 86400n;
      let lo = BigInt(manifest.deploymentBlock), hi = data.block + 1n;
      // Find the first block in the period, without fetching every historical header.
      while (lo < hi) {
        if (!active) return;
        const mid = (lo + hi) / 2n;
        if ((await header(mid, scope, data.block)).timestamp < threshold) lo = mid + 1n;
        else hi = mid;
      }
      await check();
      if (active) setRange({ key: rangeKey, from: lo });
    })().catch(() => { if (active) setRange({ key: rangeKey, error: 'No se pudo verificar el período. Reintentá o actualizá el estado.' }); });
    return () => { active = false; };
  }, [rangeKey]); // Keys include the snapshot anchor and all query inputs.
  return { from: period === 'todo' ? undefined : range?.key === rangeKey ? range.from : undefined,
    pending: period !== 'todo' && range?.key !== rangeKey,
    error: period !== 'todo' && range?.key === rangeKey ? range.error : undefined };
}
export function useBlockDates(data: Snapshot, visible: ActivityEvent[], attempt: number) {
  const scope = `${data.instance}:${data.lineage}`;
  if (cacheScope !== scope) { headers.clear(); cacheScope = scope; }
  const [dates, setDates] = useState<{ key: string; values: Map<string, bigint>; error?: string }>();
  const visibleKey = visible.map(e => `${e.blockNumber}:${e.blockHash ?? ''}`).join(',');
  const datesKey = `${scope}:${visibleKey}:${attempt}`;
  useEffect(() => {
    let active = true;
    (async () => {
      const values = new Map<string, bigint>();
      const pending = [...new Map(visible.map(e => [String(e.blockNumber), e])).values()];
      // A few header requests in flight at once; finalized ones usually come from the persistent cache.
      await Promise.all(Array.from({ length: Math.min(4, pending.length) }, async () => {
        for (let event = pending.shift(); event && active; event = pending.shift()) {
          const block = await header(event.blockNumber, scope, data.block);
          if (event.blockHash && event.blockHash !== block.hash) throw Error('Bloque cambiado');
          values.set(String(event.blockNumber), block.timestamp);
        }
      }));
      if (!active) return;
      if (active) setDates({ key: datesKey, values });
    })().catch(() => { if (active) setDates({ key: datesKey, values: new Map(), error: 'Fechas no disponibles. La evidencia del snapshot se conserva.' }); });
    return () => { active = false; };
  }, [datesKey]);
  return { dates: dates?.key === datesKey ? dates.values : new Map<string, bigint>(),
    datesError: dates?.key === datesKey ? dates.error : undefined };
}
