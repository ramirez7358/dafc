import { expect, type Page } from '@playwright/test';
import { createPublicClient, createWalletClient, http, type Abi, type Address } from 'viem';
import { foundry } from 'viem/chains';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
const rpc = 'http://127.0.0.1:18545';
const accounts = Object.values(manifest.accounts);
// Test-only EIP-1193 provider: unlocked accounts on the isolated Anvil. No keys in the app.
export async function wallet(page: Page) {
  await page.addInitScript(({ rpc, accounts, chainId }) => {
    let selected: string | undefined;
    let chain = `0x${chainId.toString(16)}`;
    let reject = false;
    let lowGas = false;
    let loseSendResponse = false;
    let walletReads = 0;
    const listeners: Record<string, ((...args: unknown[]) => void)[]> = {};
    const emit = (name: string, value: unknown) => (listeners[name] ?? []).forEach(fn => fn(value));
    const provider = {
      on(name: string, fn: (...args: unknown[]) => void) { (listeners[name] ??= []).push(fn); },
      removeListener(name: string, fn: (...args: unknown[]) => void) { listeners[name] = (listeners[name] ?? []).filter(x => x !== fn); },
      async request({ method, params = [] }: { method: string; params?: unknown[] }) {
        if (['eth_accounts', 'eth_requestAccounts', 'eth_chainId'].includes(method)) walletReads++;
        if (method === 'eth_accounts' || method === 'eth_requestAccounts') return selected ? [selected] : [];
        if (method === 'eth_chainId') return chain;
        if (method === 'eth_sendTransaction') {
          if (reject) { reject = false; throw Object.assign(new Error('User rejected request'), { code: 4001 }); }
          if (lowGas) { lowGas = false; (params[0] as Record<string, unknown>).gas = '0xc350'; }
        }
        const response = await fetch(rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
        const body = await response.json();
        if (body.error) throw Object.assign(new Error(body.error.message), body.error);
        if (method === 'eth_sendTransaction' && loseSendResponse) {
          loseSendResponse = false;
          throw Error('Respuesta RPC perdida tras enviar');
        }
        return body.result;
      },
    };
    Object.assign(window, { ethereum: provider, walletTest: {
      account(index: number) { selected = accounts[index]; emit('accountsChanged', [selected]); },
      chain(value: string) { chain = value; emit('chainChanged', chain); },
      reject() { reject = true; }, lowGas() { lowGas = true; },
      loseSendResponse() { loseSendResponse = true; },
      lifecycle() { return { walletReads, listeners: Object.fromEntries(Object.entries(listeners).map(([name, callbacks]) => [name, callbacks.length])) }; },
    } });
  }, { rpc, accounts, chainId: manifest.chainId });
}
export async function choose(page: Page, index: number) {
  console.info(`Seleccionar cuenta ${index}`);
  await page.evaluate(index => (window as unknown as { walletTest: { account(i: number): void } }).walletTest.account(index), index);
  await expect(page.locator('.account-state')).toHaveAttribute('data-account', accounts[index]);
  await expect(page.getByRole('button', { name: 'Conectar wallet' })).toHaveCount(0);
}
const lastConfirmed = new WeakMap<Page, string>();
export async function confirmed(page: Page) {
  const tx = page.getByTestId('transaction');
  const previous = lastConfirmed.get(page);
  // A preflight read can run while the previous task still says confirmed.
  // Require a new receipt, then completion of the shared snapshot refresh.
  if (previous) await expect(tx).not.toHaveAttribute('data-hash', previous);
  await expect(tx).toContainText('Transacción confirmada.');
  await expect(tx).toHaveAttribute('data-hash', /^0x[0-9a-fA-F]{64}$/);
  await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true, includeHidden: true })).toBeEnabled();
  lastConfirmed.set(page, (await tx.getAttribute('data-hash'))!);
}
export async function submit(page: Page, form: string, fields: Record<string, string>, button: string) {
  await revealForm(page, form);
  const scope = page.getByRole('form', { name: form, exact: true });
  for (const [label, text] of Object.entries(fields)) await scope.getByLabel(label, { exact: true }).fill(text);
  if (button === 'Depositar') {
    await scope.getByRole('button', { name: 'Autorizar depósito', exact: true }).click();
  }
  if (button === 'Aportar') {
    await scope.getByRole('button', { name: 'Revisar aporte', exact: true }).click();
    const authorize = scope.getByRole('button', { name: 'Autorizar aporte', exact: true });
    await expect(scope.locator('.flow-review')).toBeVisible();
    if (await authorize.count()) { await authorize.click(); await confirmed(page); }
  }
  if (button === 'Ejecutar pago') { await scope.getByRole('button', { name: 'Revisar pago', exact: true }).click(); await expect(scope.locator('.flow-review')).toBeVisible(); }
  await scope.getByRole('button', { name: button, exact: true }).click();
  await confirmed(page);
}
export async function propose(page: Page, action: string, form: string, fields: Record<string, string>, category?: string) {
  returnPaths.set(page, new URL(page.url()).pathname + new URL(page.url()).search);
  await go(page, '/consejo');
  console.info(`Proponer ${action}`);
  const preparation = page.getByText('Preparar propuesta del consejo', { exact: true });
  if (await preparation.locator('..').getAttribute('open') === null) await preparation.click();
  await page.getByLabel('Acción a proponer', { exact: true }).selectOption(action);
  if (category) await page.getByRole('form', { name: form, exact: true }).getByLabel('Categoría de la acción', { exact: true }).selectOption({ label: category });
  await submit(page, form, fields, 'Proponer acción');
}
export async function enact(page: Page) {
  await go(page, '/consejo');
  let op = page.getByTestId('operation').first();
  await op.getByRole('button', { name: 'Aprobar acción', exact: true }).click(); await confirmed(page);
  await expect(op.getByRole('button', { name: 'Ya aprobaste' })).toBeDisabled();
  await expect(op.getByRole('button', { name: 'Ejecutar acción aprobada' })).toBeDisabled();
  await choose(page, 1);
  op = page.getByTestId('operation').first();
  await op.getByRole('button', { name: 'Aprobar acción', exact: true }).click(); await confirmed(page);
  await choose(page, 9);
  await page.getByTestId('operation').first().getByRole('link', { name: 'Ver detalle de operación' }).click();
  await page.getByTestId('operation').getByRole('button', { name: 'Ejecutar acción aprobada' }).click(); await confirmed(page);
  await go(page, returnPaths.get(page) ?? '/consultas');
  returnPaths.delete(page);
}

export async function go(page: Page, path: string) {
  if (new URL(page.url()).pathname === path) return;
  const depositDialog = page.getByRole('dialog', { name: 'Depositar tokens', exact: true });
  if (await depositDialog.isVisible()) await depositDialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
  if (!['/', '/tesoreria', '/decisiones', '/consejo', '/socios', '/campanas', '/consultas', '/propuestas', '/actividad'].includes(path)) {
    await page.evaluate(async path => { window.history.pushState(null, '', path); window.dispatchEvent(new PopStateEvent('popstate')); }, path);
    await expect.poll(() => new URL(page.url()).pathname + new URL(page.url()).search).toBe(path); return;
  }
  const menu = page.getByRole('button', { name: 'Menú de navegación', exact: true });
  if (await menu.isVisible() && await menu.getAttribute('aria-expanded') !== 'true') await menu.click();
  const link = page.locator(`nav a[href="${path}"]`);
  if (!await link.isVisible()) await page.locator('.navigation-transparency > summary').click();
  await link.click();
  await expect(page).toHaveURL(new RegExp(path === '/' ? '/$' : path + '$'));
}
const returnPaths = new WeakMap<Page, string>();

export async function revealForm(page: Page, name: string) {
  const campaign = name.match(/^Aportar a campaña (\d+)$/);
  if (campaign) await go(page, `/campanas/${campaign[1]}`);
  const form = page.locator(`form[aria-label="${name}"]`);
  await form.waitFor({ state: 'attached' });
  if (!await form.isVisible()) {
    const trigger = { 'Depositar tokens': 'Depositar tokens', 'Pagar desde presupuesto': 'Preparar pago' }[name];
    if (trigger) await page.getByRole('button', { name: trigger, exact: true }).click();
  }
  const panels = form.locator('xpath=ancestor::details');
  for (const panel of await panels.all()) if (!await panel.getAttribute('open').then(v => v !== null)) await panel.locator(':scope > summary').click();
}

export async function approveTestAdmission(index: number) {
  const client = createPublicClient({ transport: http(rpc) });
  const wallet = createWalletClient({ chain: { ...foundry, id: manifest.chainId }, transport: http(rpc) });
  const registry = { address: manifest.contracts.ClubRegistry.address as Address, abi: manifest.contracts.ClubRegistry.abi as Abi };
  const secretary = await client.readContract({ ...registry, functionName: 'secretary' }) as Address;
  const hash = await wallet.writeContract({ ...registry, account: secretary, functionName: 'approveAdmission', args: [accounts[index]] });
  expect((await client.waitForTransactionReceipt({ hash })).status).toBe('success');
}

export async function payMembership(page: Page) {
  await go(page, '/socios');
  await revealForm(page, 'Pagar cuota mensual');
  const form = page.getByRole('form', { name: 'Pagar cuota mensual', exact: true });
  await form.getByRole('button', { name: 'Revisar cuota', exact: true }).click();
  await expect(form.locator('.flow-review')).toBeVisible();
  const authorize = form.getByRole('button', { name: 'Autorizar cuota', exact: true });
  if (await authorize.count()) { await authorize.click(); await confirmed(page); }
  await form.getByRole('button', { name: 'Pagar cuota mensual', exact: true }).click();
  await confirmed(page);
}
