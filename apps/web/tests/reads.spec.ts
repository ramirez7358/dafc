import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { createPublicClient, http } from 'viem';
const client = createPublicClient({ transport: http('http://127.0.0.1:18545', { retryCount: 0 }) });
const evidence = `../../${process.env.DAFC_READS_EVIDENCE ?? 'docs/evidencia/ui/fase-22/'}`;

test('Medición reproducible: carga inicial y dos refrescos al mismo bloque', async ({ page }) => {
  const checkpoint = await client.request({ method: 'evm_snapshot' as never });
  try {
    await client.request({ method: 'anvil_mine' as never, params: ['0x1000'] as never });
    let calls: { method: string; params: unknown[] }[] = [];
    page.on('request', request => { if (request.url() === 'http://127.0.0.1:18545/') calls.push(...[request.postDataJSON()].flat()); });
    const results: { name: string; durationMs: number; rpc: number; methods: Record<string, number>; logs: unknown[] }[] = [];
    let start = Date.now();
    await page.goto('/actividad');
    await expect(page.getByTestId('activity-event').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true })).toBeEnabled();
    function sample(name: string) { const value = { name, durationMs: Date.now() - start, rpc: calls.length, methods: Object.fromEntries([...new Set(calls.map(c => c.method))].map(m => [m, calls.filter(c => c.method === m).length])), logs: calls.filter(c => c.method === 'eth_getLogs').map(c => c.params[0]) }; results.push(value); calls = []; }
    sample('initial');
    for (const name of ['refresh-1', 'refresh-2']) {
      start = Date.now(); await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true })).toBeEnabled(); sample(name);
    }
    await mkdir(evidence, { recursive: true });
    await writeFile(`${evidence}${process.env.DAFC_READS_BASELINE ? 'baseline' : 'incremental'}-metrics.json`, JSON.stringify({ scenario: 'responses demo + 4096 empty blocks, public account, same target, initial + 2 manual refreshes; Chromium loopback; wall time includes UI for initial', block: String(await client.getBlockNumber({ cacheTime: 0 })), results }, null, 2));
    expect(results).toHaveLength(3);
  } finally { await client.request({ method: 'evm_revert' as never, params: [checkpoint] as never }); }
});

import { createWalletClient, encodeFunctionData, type Abi, type Address } from 'viem';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
import { wallet, choose, go, confirmed } from './helpers';
const token = { address: manifest.contracts.MockToken.address as Address, abi: manifest.contracts.MockToken.abi as Abi };
const signer = createWalletClient({ account: manifest.accounts.socioA as Address, transport: http('http://127.0.0.1:18545') });
async function mint(amount: bigint) { await client.waitForTransactionReceipt({ hash: await signer.writeContract({ ...token, chain: null, functionName: 'mint', args: [manifest.accounts.socioA, amount] }) }); }
async function capture(page: import('@playwright/test').Page, rebuild = false) {
  return page.evaluate(async rebuild => {
    // @ts-expect-error Vite source module in test browser.
    const { loadSnapshot } = await import('/src/lib/chain.ts');
    const data = await loadSnapshot(undefined, { rebuild });
    delete data.lineage;
    return JSON.parse(JSON.stringify(data, (_, v) => typeof v === 'bigint' ? v.toString() : v));
  }, rebuild);
}
let checkpoint: unknown;
test.beforeEach(async () => { checkpoint = await client.request({ method: 'evm_snapshot' as never }); });
test.afterEach(async () => { await client.request({ method: 'evm_revert' as never, params: [checkpoint] as never }); });

test('Incremental equivale a reconstrucción: bloque común, logs acotados y fallo parcial atómico', async ({ page }) => {
  test.skip(!!process.env.DAFC_READS_BASELINE, 'Solo medir implementación anterior');
  await page.goto('/actividad'); await expect(page.getByTestId('activity-event').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true })).toBeEnabled();
  const before = await capture(page);
  await mint(123n); await client.request({ method: 'anvil_mine' as never, params: ['0x800'] as never });
  const requests: { method: string; params: unknown[] }[] = [];
  page.on('request', r => { if (r.url() === 'http://127.0.0.1:18545/') requests.push(...[r.postDataJSON()].flat()); });
  const decimals = encodeFunctionData({ abi: token.abi, functionName: 'decimals' });
  await page.route('http://127.0.0.1:18545/', route => {
    const body = route.request().postDataJSON();
    if (body.method === 'eth_call' && body.params[0].data === decimals) return route.abort();
    return route.continue();
  });
  await expect(capture(page)).rejects.toThrow();
  await page.unroute('http://127.0.0.1:18545/'); requests.length = 0;
  const incremental = await capture(page);
  const used = [...requests];
  const full = await capture(page, true);
  expect(incremental).toEqual(full);
  expect(incremental.events.length).toBe(before.events.length + 1);
  const keys = incremental.events.map((e: { blockNumber: string; transactionHash: string; logIndex: number }) => `${e.blockNumber}:${e.transactionHash}:${e.logIndex}`);
  expect(new Set(keys).size).toBe(keys.length);
  const logs = used.filter(r => r.method === 'eth_getLogs').map(r => r.params[0] as { address: string[]; fromBlock: string; toBlock: string });
  expect(logs).toHaveLength(2); // One multi-contract query per range for 2049 new blocks.
  for (const range of logs) expect(range.address).toHaveLength(Object.keys(manifest.contracts).length);
  for (const range of logs) { expect(BigInt(range.fromBlock)).toBeGreaterThan(BigInt(before.block)); expect(BigInt(range.toBlock) - BigInt(range.fromBlock)).toBeLessThan(2000n); }
  for (const r of used.filter(r => r.method === 'eth_call' || r.method === 'eth_getCode')) expect(BigInt(r.params[1] as string)).toBe(BigInt(incremental.block));
  await writeFile(`${evidence}snapshot-report.json`, JSON.stringify({ block: incremental.block, events: keys.length, logRanges: logs, commonStateBlock: true, partialFailureRetriedSameRange: true, equalsFullRebuild: true }, null, 2));
});

test('Reorganización a igual altura y retroceso reconstruyen sin mezclar historias', async ({ page }) => {
  test.skip(!!process.env.DAFC_READS_BASELINE);
  await page.goto('/actividad'); await expect(page.getByTestId('activity-event').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true })).toBeEnabled();
  const base = await capture(page);
  let fork = await client.request({ method: 'evm_snapshot' as never });
  await mint(17n); const branchA = await capture(page);
  await client.request({ method: 'evm_revert' as never, params: [fork] as never });
  fork = await client.request({ method: 'evm_snapshot' as never });
  await mint(29n); const branchB = await capture(page);
  expect(branchB.block).toBe(branchA.block); expect(branchB.blockHash).not.toBe(branchA.blockHash);
  expect(branchB).toEqual(await capture(page, true));
  expect(branchB.events.some((e: { transactionHash: string }) => e.transactionHash === branchA.events.at(-1).transactionHash)).toBe(false);
  await client.request({ method: 'evm_revert' as never, params: [fork] as never });
  const backward = await capture(page); expect(backward).toEqual(base);
});

test('Falla RPC conserva lectura marcada, bloquea escrituras y oculta cuenta previa; recuperación explícita', async ({ page }) => {
  test.skip(!!process.env.DAFC_READS_BASELINE);
  await wallet(page); await page.goto('/tesoreria'); await choose(page, 4);
  await page.getByRole('button', { name: 'Depositar tokens', exact: true }).click();
  const previousFree = await page.getByTestId('free').textContent();
  const form = page.getByRole('form', { name: 'Depositar tokens', exact: true });
  await form.getByLabel('Importe del depósito', { exact: true }).fill('1');
  await page.route('http://127.0.0.1:18545/', route => route.abort());
  await page.getByRole('button', { name: 'Actualizar estado', exact: true, includeHidden: true }).evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByTestId('connection-status')).toContainText('Datos desactualizados');
  await expect(page.getByTestId('free')).toHaveText(previousFree!);
  await expect(form.getByRole('button', { name: 'Autorizar depósito', exact: true })).toBeDisabled();
  await page.screenshot({ path: `${evidence}stale-desktop.png`, fullPage: true });
  await page.setViewportSize({ width: 320, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `${evidence}stale-mobile.png`, fullPage: true });
  await page.evaluate(() => (window as unknown as { walletTest: { account(n: number): void } }).walletTest.account(5));
  await expect(page.locator('.account-state')).toHaveCount(0);
  await expect(page.getByTestId('free')).toHaveCount(0);
  await page.unroute('http://127.0.0.1:18545/');
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(page.locator('.account-state')).toHaveAttribute('data-account', manifest.accounts.socioB);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { walletTest: { chain(s: string): void } }).walletTest.chain('0x1'));
  await expect(page.getByRole('alert')).toContainText('Red incorrecta');
  await expect(page.locator('.account-state')).toHaveAttribute('data-account', manifest.accounts.socioB);
  await expect(page.getByRole('button', { name: 'Depositar tokens', exact: true })).toBeDisabled();
  await page.evaluate(() => (window as unknown as { walletTest: { chain(s: string): void } }).walletTest.chain('0x7a69'));
  await expect(page.getByRole('alert')).toHaveCount(0);
  await go(page, '/actividad'); await expect(page.getByTestId('activity-event').first()).toBeVisible();
  await page.screenshot({ path: `${evidence}recovered-mobile.png`, fullPage: true });
});

test('Invalidación de código/instancia y reinicio con mismo chainId nunca se ocultan con caché', async ({ page }) => {
  test.skip(!!process.env.DAFC_READS_BASELINE);
  await page.goto('/actividad'); await expect(page.getByTestId('activity-event').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true })).toBeEnabled();
  const code = await client.getCode({ address: token.address });
  await client.request({ method: 'anvil_setCode' as never, params: [token.address, '0x00'] as never });
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(page.getByTestId('activity-event')).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText('Código distinto');
  await client.request({ method: 'anvil_setCode' as never, params: [token.address, code] as never });
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(page.getByTestId('activity-event').first()).toBeVisible();
  // Simulate a restarted RPC's latest header while keeping this runner's chain intact.
  // The final dashboard regression performs an actual anvil_reset after all other suites.
  const genesis = await client.request({ method: 'eth_getBlockByNumber', params: ['0x0', false] });
  await page.route('http://127.0.0.1:18545/', route => {
    const body = route.request().postDataJSON();
    if (body.method === 'eth_getBlockByNumber' && body.params[0] === 'latest')
      return route.fulfill({ json: { jsonrpc: '2.0', id: body.id, result: genesis } });
    return route.continue();
  });
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(page.getByTestId('activity-event')).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText('cadena reiniciada');
  await page.screenshot({ path: `${evidence}reset-invalid.png`, fullPage: true });
  await page.unroute('http://127.0.0.1:18545/');
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(page.getByTestId('activity-event').first()).toBeVisible();
});

test('Caché deduplica y aísla claves; scheduler agrupa solicitudes y conserva un seguimiento', async ({ page }) => {
  test.skip(!!process.env.DAFC_READS_BASELINE);
  await page.goto('/');
  const result = await page.evaluate(async () => {
    // @ts-expect-error Vite source module.
    const { EventStore, RefreshQueue } = await import('/src/lib/snapshotStore.ts');
    const store = new EventStore();
    const event = { blockNumber: 1n, transactionHash: '0xabc', logIndex: 0 };
    const first = await store.prepare('instance-a', { number: 1n, hash: 'a' }, 1n, async () => 'a', async () => [event, event]); first.commit();
    const other = await store.prepare('instance-b', { number: 1n, hash: 'b' }, 1n, async () => 'a', async () => []); other.commit();
    const queue = new RefreshQueue(); const seen: string[] = []; let release!: () => void;
    const gate = new Promise<void>(r => { release = r; });
    const one = queue.run(async () => { seen.push('one'); await gate; });
    const duplicate = queue.run(async () => { seen.push('duplicate'); });
    queue.run(async () => { seen.push('obsolete'); }, true);
    queue.run(async () => { seen.push('latest'); }, true);
    const shared = one === duplicate; release(); await one;
    return { deduplicated: first.events.length, other: other.events.length, seen, shared };
  });
  expect(result).toEqual({ deduplicated: 1, other: 0, seen: ['one', 'latest'], shared: true });
});

test('Lectura Sepolia reintenta encabezados transitorios y propaga fallas persistentes', async ({ page }) => {
  test.skip(!!process.env.DAFC_READS_BASELINE);
  await page.goto('/');
  const result = await page.evaluate(async () => {
    // @ts-expect-error Vite source module.
    const { retryTransientHeaderRead } = await import('/src/lib/snapshotStore.ts');
    let attempts = 0;
    const waits: number[] = [];
    const recovered = await retryTransientHeaderRead(async () => {
      attempts++;
      if (attempts === 1) throw Error('RPC error: header not found');
      return 'snapshot';
    }, async (milliseconds: number) => { waits.push(milliseconds); });
    let persistentAttempts = 0;
    let persistentFailure = false;
    try {
      await retryTransientHeaderRead(async () => {
        persistentAttempts++;
        throw Error('RPC error: header not found');
      }, async () => {});
    } catch (error) {
      persistentFailure = error instanceof Error && /header not found/i.test(error.message);
    }
    let permanentAttempts = 0;
    try {
      await retryTransientHeaderRead(async () => {
        permanentAttempts++;
        throw Error('Invalid contract configuration');
      }, async () => {});
    } catch {}
    return { recovered, attempts, waits, persistentAttempts, persistentFailure, permanentAttempts };
  });
  expect(result).toEqual({
    recovered: 'snapshot', attempts: 2, waits: [500],
    persistentAttempts: 3, persistentFailure: true, permanentAttempts: 1,
  });
});

test('Lectura tardía de cuenta anterior no se publica; cambios rápidos comparten un solo refresco', async ({ page }) => {
  test.skip(!!process.env.DAFC_READS_BASELINE);
  await wallet(page); await page.goto('/'); await choose(page, 4);
  let release!: () => void; let entered!: () => void;
  const gate = new Promise<void>(r => { release = r; });
  const started = new Promise<void>(r => { entered = r; });
  const balanceData = encodeFunctionData({ abi: token.abi, functionName: 'balanceOf', args: [manifest.accounts.socioA] });
  let intercepted = false;
  await page.route('http://127.0.0.1:18545/', async route => {
    const body = route.request().postDataJSON();
    if (!intercepted && body.method === 'eth_call' && body.params[0].data.toLowerCase() === balanceData.toLowerCase()) {
      intercepted = true; entered(); await gate;
    }
    await route.continue();
  });
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click(); await started;
  await page.evaluate(() => {
    const w = window as unknown as { walletTest: { account(n: number): void }; observedAccounts: string[] };
    w.observedAccounts = [];
    new MutationObserver(() => { const a = document.querySelector('.account-state')?.getAttribute('data-account'); if (a) w.observedAccounts.push(a); }).observe(document.querySelector('.app-shell')!, { childList: true, subtree: true, attributes: true });
    w.walletTest.account(5); w.walletTest.account(9);
  });
  await expect(page.locator('.account-state')).toHaveCount(0);
  release();
  await expect(page.locator('.account-state')).toHaveAttribute('data-account', manifest.accounts.desplegador);
  const observation = await page.evaluate(() => {
    const w = window as unknown as { observedAccounts: string[]; walletTest: { lifecycle(): unknown } };
    return { accounts: w.observedAccounts, lifecycle: w.walletTest.lifecycle() };
  });
  expect(observation.accounts.every(a => a === manifest.accounts.desplegador)).toBe(true);
  expect(observation.lifecycle).toMatchObject({ listeners: { accountsChanged: 1, chainChanged: 1, disconnect: 1 } });
  await page.unroute('http://127.0.0.1:18545/');
});

test('Cambio de hash durante lecturas descarta snapshot completo y permite reconstrucción', async ({ page }) => {
  test.skip(!!process.env.DAFC_READS_BASELINE);
  await page.goto('/actividad'); await expect(page.getByTestId('activity-event').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true })).toBeEnabled();
  const target = await client.getBlockNumber({ cacheTime: 0 });
  let reads = 0;
  await page.route('http://127.0.0.1:18545/', async route => {
    const body = route.request().postDataJSON();
    // The checkpoint hash is checked first; the final header must reject a changed branch.
    if (body.method === 'eth_getBlockByNumber' && body.params[0] === `0x${target.toString(16)}` && ++reads >= 2) {
      const response = await route.fetch(); const rpc = await response.json();
      rpc.result.hash = '0x' + 'ab'.repeat(32); return route.fulfill({ json: rpc });
    }
    return route.continue();
  });
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('cadena cambió durante la lectura');
  await expect(page.getByTestId('activity-event')).toHaveCount(0);
  await page.unroute('http://127.0.0.1:18545/');
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(page.getByTestId('activity-event').first()).toBeVisible();
});

test('Un refresco durante preflight espera sin perder la autorización explícita ni transferir fondos', async ({ page }) => {
  test.skip(!!process.env.DAFC_READS_BASELINE);
  await client.waitForTransactionReceipt({ hash: await signer.writeContract({ ...token, chain: null, functionName: 'approve', args: [manifest.contracts.ClubTreasury.address, 0n] }) });
  await wallet(page); await page.goto('/tesoreria'); await choose(page, 4);
  await page.getByRole('button', { name: 'Depositar tokens', exact: true }).click();
  const form = page.getByRole('form', { name: 'Depositar tokens', exact: true });
  await form.getByLabel('Importe del depósito', { exact: true }).fill('1');
  await expect(form.getByRole('button', { name: 'Autorizar depósito', exact: true })).toBeEnabled();
  const balance = await client.readContract({ ...token, functionName: 'balanceOf', args: [manifest.accounts.socioA] });
  const block = await client.getBlockNumber({ cacheTime: 0 });
  const allowanceCall = encodeFunctionData({ abi: token.abi, functionName: 'allowance', args: [manifest.accounts.socioA, manifest.contracts.ClubTreasury.address] }).toLowerCase();
  const decimalsCall = encodeFunctionData({ abi: token.abi, functionName: 'decimals' });
  let allow!: () => void; let read!: () => void; let allowanceStarted!: () => void; let snapshotStarted!: () => void;
  const allowanceGate = new Promise<void>(r => { allow = r; }); const snapshotGate = new Promise<void>(r => { read = r; });
  const waitingAllowance = new Promise<void>(r => { allowanceStarted = r; }); const waitingSnapshot = new Promise<void>(r => { snapshotStarted = r; });
  let holdAllowance = true; let holdSnapshot = false;
  await page.route('http://127.0.0.1:18545/', async route => {
    const body = route.request().postDataJSON(); const data = body.params?.[0]?.data?.toLowerCase();
    if (body.method === 'eth_call' && data === allowanceCall && holdAllowance) {
      holdAllowance = false; allowanceStarted(); await allowanceGate;
    } else if (body.method === 'eth_call' && data === decimalsCall && holdSnapshot) {
      holdSnapshot = false; snapshotStarted(); await snapshotGate;
    }
    await route.continue();
  });
  try {
    await form.getByRole('button', { name: 'Autorizar depósito', exact: true }).click(); await waitingAllowance;
    holdSnapshot = true;
    await page.getByRole('button', { name: 'Actualizar estado', exact: true, includeHidden: true }).evaluate((button: HTMLButtonElement) => button.click()); await waitingSnapshot;
    allow();
    // Give preflight a turn to reach Send while the shared snapshot remains in flight.
    await page.waitForTimeout(200); read(); await confirmed(page);
    expect(await client.readContract({ ...token, functionName: 'allowance', args: [manifest.accounts.socioA, manifest.contracts.ClubTreasury.address] })).toBe(1000000n);
    expect(await client.readContract({ ...token, functionName: 'balanceOf', args: [manifest.accounts.socioA] })).toBe(balance);
    const logs = await client.getLogs({ address: token.address, fromBlock: block + 1n, toBlock: 'latest' });
    const transferTopic = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
    expect(logs.filter(log => log.topics[0] === transferTopic)).toHaveLength(0);
  } finally { allow(); read(); await page.unroute('http://127.0.0.1:18545/'); }
});

test('Refresco normal conserva controles utilizables y espera antes de firmar', async ({ page }) => {
  test.skip(!!process.env.DAFC_READS_BASELINE);
  await client.waitForTransactionReceipt({ hash: await signer.writeContract({ ...token, chain: null, functionName: 'approve', args: [manifest.contracts.ClubTreasury.address, 0n] }) });
  await wallet(page); await page.goto('/tesoreria'); await choose(page, 4);
  await page.getByRole('button', { name: 'Depositar tokens', exact: true }).click();
  const form = page.getByRole('form', { name: 'Depositar tokens', exact: true });
  await form.getByLabel('Importe del depósito', { exact: true }).fill('1');
  const authorize = form.getByRole('button', { name: 'Autorizar depósito', exact: true }); await expect(authorize).toBeEnabled();
  let release!: () => void; let entered!: () => void;
  const gate = new Promise<void>(r => { release = r; }); const started = new Promise<void>(r => { entered = r; });
  const decimals = encodeFunctionData({ abi: token.abi, functionName: 'decimals' }); let hold = true;
  let sends = 0;
  page.on('request', request => { if (request.url() === 'http://127.0.0.1:18545/' && request.postDataJSON().method === 'eth_sendTransaction') sends++; });
  await page.route('http://127.0.0.1:18545/', async route => {
    const body = route.request().postDataJSON();
    if (hold && body.method === 'eth_call' && body.params[0].data === decimals) { hold = false; entered(); await gate; }
    await route.continue();
  });
  try {
    await page.getByRole('button', { name: 'Actualizar estado', exact: true, includeHidden: true }).evaluate((button: HTMLButtonElement) => button.click()); await started;
    await expect(authorize).toBeEnabled();
    await authorize.click(); await page.waitForTimeout(200);
    expect(sends).toBe(0);
    release(); await confirmed(page);
    expect(sends).toBe(1);
    expect(await client.readContract({ ...token, functionName: 'allowance', args: [manifest.accounts.socioA, manifest.contracts.ClubTreasury.address] })).toBe(1000000n);
  } finally { release(); await page.unroute('http://127.0.0.1:18545/'); }
});
