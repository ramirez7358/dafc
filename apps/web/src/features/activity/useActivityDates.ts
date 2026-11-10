import { useEffect, useState } from 'react';
import { client, manifest, type ActivityEvent, type Snapshot } from '../../lib/chain';

// Bounded, session-only header cache. Rebuilds/reorgs change lineage.
let cacheScope = '';
const headers = new Map<string, Awaited<ReturnType<typeof client.getBlock>>>();
async function header(blockNumber: bigint, scope: string) {
  const key = `${scope}:${blockNumber}`;
  const cached = headers.get(key);
  if (cached) return cached;
  const block = await client.getBlock({ blockNumber });
  if (cacheScope === scope) {
    if (headers.size >= 512) headers.delete(headers.keys().next().value!);
    headers.set(key, block);
  }
  return block;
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
        if ((await header(mid, scope)).timestamp < threshold) lo = mid + 1n;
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
      for (const event of visible) {
        if (!active) return;
        if (values.has(String(event.blockNumber))) continue;
        const block = await header(event.blockNumber, scope);
        if (event.blockHash && event.blockHash !== block.hash) throw Error('Bloque cambiado');
        values.set(String(event.blockNumber), block.timestamp);
      }
      if (active) setDates({ key: datesKey, values });
    })().catch(() => { if (active) setDates({ key: datesKey, values: new Map(), error: 'Fechas no disponibles. La evidencia del snapshot se conserva.' }); });
    return () => { active = false; };
  }, [datesKey]);
  return { dates: dates?.key === datesKey ? dates.values : new Map<string, bigint>(),
    datesError: dates?.key === datesKey ? dates.error : undefined };
}
