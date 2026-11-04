import { test, expect } from '@playwright/test';
import { createPublicClient, createWalletClient, http, type Abi, type Address } from 'viem';
import { writeFile } from 'node:fs/promises';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
import { wallet, choose, confirmed, go, revealForm, propose, enact } from './helpers';
const client = createPublicClient({ transport: http('http://127.0.0.1:18545') });
const signer = createWalletClient({ transport: http('http://127.0.0.1:18545') });
const token = { address: manifest.contracts.MockToken.address as Address, abi: manifest.contracts.MockToken.abi as Abi };
const treasury = manifest.contracts.ClubTreasury.address as Address;
const accounts = Object.values(manifest.accounts) as Address[];
let snapshot: `0x${string}`;
test.beforeEach(async () => { snapshot = await client.request({ method: 'evm_snapshot' as never }) as `0x${string}`; });
test.afterEach(async () => { await client.request({ method: 'evm_revert' as never, params: [snapshot] as never }); });
async function allowance(account = accounts[4]) { return await client.readContract({ ...token, functionName: 'allowance', args: [account, treasury] }) as bigint; }
async function approve(value: bigint) {
  const hash = await signer.writeContract({ ...token, account: accounts[4], chain: null, functionName: 'approve', args: [treasury, value] });
  await client.waitForTransactionReceipt({ hash });
}

test('Depósito guiado: cancelaciones, importe modificado, autorización exacta, navegación y saldos/eventos', async ({ page }) => {
  await wallet(page); await page.goto('/tesoreria'); await choose(page, 4);
  await revealForm(page, 'Depositar tokens');
  const form = page.getByRole('form', { name: 'Depositar tokens', exact: true });
  const field = form.getByLabel('Importe del depósito', { exact: true });
  for (const invalid of ['1,25', '1.0000001', '1e3', '0', '1,000.00']) {
    await field.fill(invalid); await form.getByRole('button', { name: 'Autorizar depósito', exact: true }).click();
    await expect(field).toHaveAttribute('aria-invalid', 'true'); await expect(page.locator('[data-sonner-toast][data-type=error]').last()).toContainText('importe', { ignoreCase: true });
  }
  await field.fill('2.123456');
  await expect(form.getByRole('button', { name: 'Depositar', exact: true })).toHaveCount(0);
  await page.evaluate(() => (window as any).walletTest.reject());
  await form.getByRole('button', { name: 'Autorizar depósito', exact: true }).click();
  await expect(page.getByTestId('transaction')).toContainText('Cancelada antes del envío');
  await expect(page.getByTestId('transaction')).not.toHaveAttribute('data-hash', /.+/);
  const dialog = page.getByRole('dialog', { name: 'Depositar tokens', exact: true });
  await expect(dialog.locator('.transaction-toast').getByTestId('transaction')).toBeVisible();
  await expect(form.getByTestId('transaction')).toHaveCount(0);
  await expect(dialog.locator('[aria-current=step]')).toContainText('Autorizar');
  await dialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(page.locator('.transaction-toast').getByTestId('transaction')).toBeVisible();
  await revealForm(page, 'Depositar tokens');
  await expect(dialog.getByTestId('transaction')).toBeVisible();
  expect(await allowance()).toBe(0n);
  await form.getByRole('button', { name: 'Autorizar depósito', exact: true }).click(); await confirmed(page);
  await expect(form.getByRole('button', { name: 'Depositar', exact: true })).toBeEnabled();
  expect(await allowance()).toBe(2123456n);
  await expect(dialog.locator('[aria-current=step]')).toContainText('Depositar');
  await expect(dialog.locator('.deposit-steps')).toContainText('Autorizado');
  await field.fill('3.123456'); await expect(form.getByRole('button', { name: 'Depositar', exact: true })).toHaveCount(0);
  await form.getByRole('button', { name: 'Autorizar depósito', exact: true }).click(); await confirmed(page);
  await expect(form.getByRole('button', { name: 'Depositar', exact: true })).toBeEnabled();
  expect(await allowance()).toBe(3123456n);
  await page.evaluate(() => (window as any).walletTest.reject());
  await form.getByRole('button', { name: 'Depositar', exact: true }).click();
  await expect(page.getByTestId('transaction')).toContainText('Cancelada antes del envío');
  expect(await allowance()).toBe(3123456n);
  await go(page, '/campanas'); await go(page, '/tesoreria'); await revealForm(page, 'Depositar tokens');
  await expect(field).toHaveValue('3.123456');
  await expect(form.getByRole('button', { name: 'Autorizar depósito', exact: true })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/deposit-review.png', fullPage: true });
  await page.setViewportSize({ width: 320, height: 780 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/deposit-mobile.png', fullPage: true });
  const before = await client.readContract({ ...token, functionName: 'balanceOf', args: [accounts[4]] }) as bigint;
  const block = await client.getBlockNumber();
  await form.getByRole('button', { name: 'Depositar', exact: true }).click(); await confirmed(page);
  await expect(form).not.toContainText('Depósito confirmado');
  await page.getByRole('button', { name: 'Ver detalle', exact: true }).click();
  const detail = page.getByRole('dialog', { name: 'Detalle de la transacción' });
  await expect(detail.getByTestId('transaction-hash')).toHaveText(/^0x[0-9a-fA-F]{64}$/);
  await detail.getByRole('button', { name: 'Cerrar', exact: true }).click();
  expect(await allowance()).toBe(0n);
  expect(await client.readContract({ ...token, functionName: 'balanceOf', args: [accounts[4]] })).toBe(before - 3123456n);
  const logs = await client.getContractEvents({ ...token, eventName: 'Transfer', fromBlock: block + 1n });
  expect(logs).toHaveLength(1);
  await writeFile('test-results/flows-report.json', JSON.stringify({ account: accounts[4], amount: '3123456', allowanceAfter: '0', walletBefore: String(before), walletAfter: String(before - 3123456n), transferHash: logs[0].transactionHash, providerFaults: 'EIP-1193 code 4001 before eth_sendTransaction, twice; real Anvil for writes/reads' }, null, 2));
});

test('Allowance suficiente/insuficiente y cambio cuenta/red invalidan revisión sin reutilizar autorización', async ({ page }) => {
  await approve(5000000n);
  await wallet(page); await page.goto('/tesoreria'); await choose(page, 4); await revealForm(page, 'Depositar tokens');
  const form = page.getByRole('form', { name: 'Depositar tokens', exact: true });
  const field = form.getByLabel('Importe del depósito', { exact: true });
  await field.fill('4'); await form.getByRole('button', { name: 'Autorizar depósito', exact: true }).click();
  await expect(form.getByRole('button', { name: 'Autorizar depósito', exact: true })).toHaveCount(0);
  // Change allowance on-chain after review: the transfer step must re-read it.
  await approve(1000000n);
  await form.getByRole('button', { name: 'Depositar', exact: true }).click();
  await expect(page.locator('[data-sonner-toast][data-type=error]').last()).toContainText('autorización actual no alcanza');
  await expect(form.getByRole('button', { name: 'Autorizar depósito', exact: true })).toBeVisible();
  await choose(page, 6); await revealForm(page, 'Depositar tokens');
  await expect(field).toHaveValue(''); await expect(form.locator('.flow-review')).toHaveCount(0);
  await choose(page, 4); await revealForm(page, 'Depositar tokens');
  await expect(field).toHaveValue(''); await field.fill('1');
  await form.getByRole('button', { name: 'Autorizar depósito', exact: true }).click();
  await page.evaluate(() => (window as any).walletTest.chain('0x1'));
  await expect(page.getByRole('alert')).toContainText('Red incorrecta');
  await page.evaluate(() => (window as any).walletTest.chain('0x7a69'));
  await expect(page.getByRole('alert')).toHaveCount(0);
  await revealForm(page, 'Depositar tokens');
  await expect(field).toHaveValue(''); await expect(form.locator('.flow-review')).toHaveCount(0);
  await field.fill('1'); await form.getByRole('button', { name: 'Autorizar depósito', exact: true }).click();
  await form.getByRole('button', { name: 'Depositar', exact: true }).click(); await confirmed(page);
  expect(await allowance()).toBe(0n);
});

test('Pago revisado: dirección completa, límite, presupuesto insuficiente y efecto real', async ({ page }) => {
  await wallet(page); await page.goto('/tesoreria'); await choose(page, 0);
  const future = new Date(Number((await client.getBlock()).timestamp + 86400n) * 1000).toISOString().slice(0, 16);
  await propose(page, 'proposeGrantDelegate', 'Otorgar delegación', { 'Cuenta de la acción': manifest.accounts.tesorero, 'Límite por operación': '1000', 'Vencimiento (hora local)': future }, 'Cancha');
  await enact(page); await choose(page, 3); await revealForm(page, 'Pagar desde presupuesto');
  const form = page.getByRole('form', { name: 'Pagar desde presupuesto', exact: true });
  await form.getByLabel('Destinatario del pago').fill('0x123');
  await form.getByLabel('Importe del pago').fill('101');
  await form.getByRole('button', { name: 'Revisar pago', exact: true }).click();
  await expect(form.getByRole('alert').filter({ hasText: 'Presupuesto restante insuficiente' })).toBeVisible();
  await expect(form.getByRole('alert').filter({ hasText: 'dirección completa válida' })).toBeVisible();
  await expect(form.getByRole('button', { name: 'Ejecutar pago', exact: true })).toBeDisabled();
  await form.getByLabel('Destinatario del pago').fill(manifest.accounts.beneficiario);
  await form.getByLabel('Importe del pago').fill('10');
  await form.getByRole('button', { name: 'Revisar pago', exact: true }).click();
  await expect(form.locator('.flow-review')).toContainText(manifest.accounts.beneficiario);
  await expect(form.locator('.payment-breakdown')).toContainText('Límite por pago1000 MOCK');
  await page.screenshot({ path: 'test-results/payment-review.png', fullPage: true });
  const before = await client.readContract({ ...token, functionName: 'balanceOf', args: [manifest.accounts.beneficiario] }) as bigint;
  await form.getByRole('button', { name: 'Ejecutar pago', exact: true }).click(); await confirmed(page);
  await expect(page.getByTestId('budget-Cancha')).toHaveText('90 MOCK');
  expect(await client.readContract({ ...token, functionName: 'balanceOf', args: [manifest.accounts.beneficiario] })).toBe(before + 10000000n);
});

test('Aporte guiado: sobreaporte y saldo insuficiente se bloquean antes de autorizar, meta exacta', async ({ page }) => {
  // The seed leaves allowance on Projects; explicitly test a real zero allowance.
  const reset = await signer.writeContract({ ...token, account: accounts[6], chain: null, functionName: 'approve', args: [manifest.contracts.CommunityProjects.address, 0n] });
  await client.waitForTransactionReceipt({ hash: reset });
  await wallet(page); await page.goto('/campanas'); await choose(page, 0);
  const future = new Date(Number((await client.getBlock()).timestamp + 3600n) * 1000).toISOString().slice(0, 16);
  await propose(page, 'proposeCreateProject', 'Crear campaña', { 'Beneficiario fijo': manifest.accounts.beneficiario, 'Meta exacta': '10', 'Vencimiento (hora local)': future });
  await enact(page); await choose(page, 6); await revealForm(page, 'Aportar a campaña 3');
  const form = page.getByRole('form', { name: 'Aportar a campaña 3', exact: true });
  const input = form.getByLabel('Importe para campaña 3', { exact: true });
  await input.fill('10.000001'); await form.getByRole('button', { name: 'Revisar aporte', exact: true }).click();
  await expect(form.getByRole('alert')).toContainText('supera lo faltante');
  await expect(form.getByRole('button', { name: 'Autorizar aporte', exact: true })).toHaveCount(0);
  await input.fill('10'); await form.getByRole('button', { name: 'Revisar aporte', exact: true }).click();
  await expect(form.locator('.flow-review')).toContainText(manifest.contracts.CommunityProjects.address);
  await form.getByRole('button', { name: 'Autorizar aporte', exact: true }).click(); await confirmed(page);
  await expect(form.getByRole('button', { name: 'Aportar', exact: true })).toBeEnabled();
  const projectAllowance = async () => client.readContract({ ...token, functionName: 'allowance', args: [accounts[6], manifest.contracts.CommunityProjects.address] });
  expect(await projectAllowance()).toBe(10000000n);
  // Approval cannot move tokens or fill the goal by itself.
  await expect(page.getByTestId('project-3')).toContainText('Recaudación histórica: 0 / 10 mock');
  await form.getByRole('button', { name: 'Aportar', exact: true }).click(); await confirmed(page);
  await expect(page.getByTestId('project-3')).toContainText('Financiada');
  await expect(page.getByTestId('obligations')).toHaveText('10');
  expect(await projectAllowance()).toBe(0n);
  await go(page, '/tesoreria'); await revealForm(page, 'Depositar tokens');
  const deposit = page.getByRole('form', { name: 'Depositar tokens', exact: true });
  await deposit.getByLabel('Importe del depósito', { exact: true }).fill('999999999999');
  await deposit.getByRole('button', { name: 'Autorizar depósito', exact: true }).click();
  await expect(page.locator('[data-sonner-toast][data-type=error]').last()).toContainText('Saldo insuficiente');
  await expect(deposit.getByRole('button', { name: 'Depositar', exact: true })).toHaveCount(0);
});
