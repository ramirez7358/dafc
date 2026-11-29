import { test, expect, type Page } from '@playwright/test';
import { createPublicClient, http, type Abi, type Address } from 'viem';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
import { amount, format } from '../src/lib/amounts';
const rpc = 'http://127.0.0.1:18545';
const client = createPublicClient({ transport: http(rpc) });
const token = { address: manifest.contracts.MockToken.address as Address, abi: manifest.contracts.MockToken.abi as Abi };
import { wallet, choose, confirmed, submit, propose, enact, go, revealForm } from './helpers';
const beneficiary = manifest.accounts.beneficiario;
async function future(seconds = 3600) { return new Date(Number((await client.getBlock()).timestamp + BigInt(seconds)) * 1000).toISOString().slice(0, 16); }
async function refresh(page: Page) { await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click(); await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true })).toBeEnabled(); }

test('Importes exactos: rechaza redondeos, exponentes y cero', () => {
  expect(amount('1', 0)).toBe(1n);
  expect(() => amount('1.0', 0)).toThrow();
  expect(amount(String(2n ** 256n - 1n), 0)).toBe(2n ** 256n - 1n);
  expect(() => amount(String(2n ** 256n), 0)).toThrow('El importe debe ser menor que 2²⁵⁶.');
  expect(amount('9007199254740993.123456', 6)).toBe(9007199254740993123456n);
  expect(format(9007199254740993123456n, 6)).toBe('9007199254740993.123456');
  expect(() => amount('0', 6)).toThrow('El importe debe ser mayor que cero.');
  for (const input of ['1.0000001', '1e3', '-1', '0', '1,25', 'Infinity', ' 1']) expect(() => amount(input, 6)).toThrow();
});
test('Lectura pública sin proveedor; capturas desktop y móvil', async ({ page }) => {
  await page.goto('/tesoreria');
  await expect(page.getByTestId('free')).toHaveText('530');
  await expect(page.getByTestId('reserved')).toHaveText('300');
  await go(page, '/campanas');
  await expect(page.getByTestId('obligations')).toHaveText('0');
  await expect(page.getByTestId('project-1')).toContainText('Desembolsada');
  await expect(page.getByTestId('project-2')).toContainText('Fallida');
  await go(page, '/tesoreria');
  await expect(page.getByRole('button', { name: 'Ejecutar pago', exact: true, includeHidden: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Conectar cuenta', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('No se detectó wallet');
  await page.screenshot({ path: 'test-results/public-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/public-mobile.png', fullPage: true });
});
test('Recorrido multicuenta: depósito, umbral, pago, revocación y campañas', async ({ page }) => {
  await wallet(page); await page.goto('/tesoreria');
  await expect(page.getByTestId('free')).toHaveText('530');
  await choose(page, 4);
  await revealForm(page, 'Depositar tokens');
  const depositForm = page.getByRole('form', { name: 'Depositar tokens', exact: true });
  await depositForm.getByLabel('Importe del depósito', { exact: true }).fill('12.345678');
  await depositForm.getByRole('button', { name: 'Autorizar depósito', exact: true }).click(); await confirmed(page);
  await expect(depositForm.getByRole('button', { name: 'Depositar', exact: true })).toBeEnabled();
  // Rejection comes from the injected wallet, before any transaction is sent.
  await page.evaluate(() => (window as unknown as { walletTest: { reject(): void } }).walletTest.reject());
  await page.getByRole('button', { name: 'Depositar', exact: true }).click();
  await expect(page.getByTestId('transaction')).toContainText('rechazada');
  // Real pending transaction, then explicit mining on our isolated node.
  await client.request({ method: 'anvil_setAutomine' as never, params: [false] as never });
  try {
    await page.getByRole('button', { name: 'Depositar', exact: true }).click();
    await expect(page.getByTestId('transaction')).toContainText('pendiente de confirmación');
    await expect(depositForm.getByText('Verificando depósito…', { exact: true })).toHaveCount(0);
    await expect(page.getByTestId('transaction')).toHaveAttribute('data-hash', /^0x[0-9a-fA-F]{64}$/);
    await go(page, '/campanas');
    await expect(page.getByTestId('transaction')).toContainText('pendiente de confirmación');
    await expect(page.locator('.wallet button')).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true })).toBeDisabled();
    await go(page, '/tesoreria');
    await expect(page.getByRole('button', { name: 'Depositar', exact: true, includeHidden: true })).toBeDisabled();
    await client.request({ method: 'evm_mine' as never });
    await confirmed(page);
  } finally { await client.request({ method: 'anvil_setAutomine' as never, params: [true] as never }); }
  await expect(page.getByTestId('free')).toHaveText('542.345678');
  // Deliberately insufficient execution gas: a mined revert, accounting unchanged.
  await revealForm(page, 'Depositar tokens');
  await depositForm.getByLabel('Importe del depósito', { exact: true }).fill('1');
  await depositForm.getByRole('button', { name: 'Autorizar depósito', exact: true }).click(); await confirmed(page);
  await expect(depositForm.getByRole('button', { name: 'Depositar', exact: true })).toBeEnabled();
  await page.evaluate(() => (window as unknown as { walletTest: { lowGas(): void } }).walletTest.lowGas());
  await page.getByRole('button', { name: 'Depositar', exact: true }).click();
  await expect(page.getByTestId('transaction')).toContainText('revertida');
  await expect(page.getByTestId('transaction')).toHaveAttribute('data-hash', /^0x[0-9a-fA-F]{64}$/);
  await expect(page.getByTestId('free')).toHaveText('542.345678');
  await page.evaluate(() => (window as unknown as { walletTest: { chain(s: string): void } }).walletTest.chain('0x1'));
  await expect(page.getByRole('alert')).toContainText('Red incorrecta');
  await expect(page.getByRole('button', { name: 'Autorizar depósito', exact: true, includeHidden: true })).toBeDisabled();
  await page.evaluate(() => (window as unknown as { walletTest: { chain(s: string): void } }).walletTest.chain('0x7a69'));
  await expect(page.getByRole('alert')).toHaveCount(0);
  await choose(page, 0);
  await propose(page, 'proposeGrantDelegate', 'Otorgar delegación', { 'Cuenta de la acción': manifest.accounts.tesorero, 'Límite por operación': '25', 'Vencimiento (hora local)': await future(86400) }, 'Cancha');
  await expect(page.getByTestId('operation').first()).toContainText('hasta 25 mock');
  await enact(page);
  await choose(page, 3);
  await expect(page.getByRole('button', { name: 'Revisar pago', exact: true, includeHidden: true })).toBeEnabled();
  await revealForm(page, 'Pagar desde presupuesto');
  const payment = page.getByRole('form', { name: 'Pagar desde presupuesto', exact: true });
  await payment.getByLabel('Destinatario del pago').fill(beneficiary);
  await payment.getByLabel('Importe del pago').fill('26');
  await payment.getByRole('button', { name: 'Revisar pago', exact: true }).click();
  await expect(payment.getByRole('alert')).toContainText('LimitExceeded');
  await expect(payment.getByRole('button', { name: 'Ejecutar pago', exact: true })).toBeDisabled();
  await expect(page.getByTestId('budget-Cancha')).toHaveText('100 MOCK');
  await submit(page, 'Pagar desde presupuesto', { 'Destinatario del pago': beneficiary, 'Importe del pago': '10' }, 'Ejecutar pago');
  await expect(page.getByTestId('budget-Cancha')).toHaveText('90 MOCK');
  await choose(page, 0);
  await propose(page, 'proposeRevokeDelegate', 'Revocar delegación', { 'Cuenta de la acción': manifest.accounts.tesorero }, 'Cancha');
  await enact(page);
  await choose(page, 3);
  await expect(page.getByRole('button', { name: 'Ejecutar pago', exact: true, includeHidden: true })).toBeDisabled();
  await expect(page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Tu permiso de gasto' }) }).getByText(/Cuenta sin permiso de gasto vigente/)).toBeVisible();
  // Two campaigns funded and refunded entirely through UI transactions.
  await choose(page, 0);
  await propose(page, 'proposeCreateProject', 'Crear campaña', { 'Beneficiario fijo': beneficiary, 'Meta exacta': '10', 'Vencimiento (hora local)': await future() });
  await enact(page);
  await go(page, '/campanas');
  await expect(page.getByTestId('project-3')).toContainText('Activa');
  await choose(page, 6);
  await submit(page, 'Aportar a campaña 3', { 'Importe para campaña 3': '10' }, 'Aportar');
  await expect(page.getByTestId('project-3')).toContainText('Financiada');
  await expect(page.getByTestId('obligations')).toHaveText('10');
  await choose(page, 9);
  await page.getByTestId('project-3').getByRole('button', { name: 'Desembolsar al beneficiario fijo' }).click(); await confirmed(page);
  await expect(page.getByTestId('project-3')).toContainText('Desembolsada');
  await expect(page.getByTestId('obligations')).toHaveText('0');
  await choose(page, 0);
  await propose(page, 'proposeCreateProject', 'Crear campaña', { 'Beneficiario fijo': beneficiary, 'Meta exacta': '10', 'Vencimiento (hora local)': await future() });
  await enact(page);
  await choose(page, 7);
  await submit(page, 'Aportar a campaña 4', { 'Importe para campaña 4': '3' }, 'Aportar');
  await expect(page.getByTestId('obligations')).toHaveText('3');
  await choose(page, 0);
  await propose(page, 'proposeSetProjectsPaused', 'Pausa de campañas', {});
  await enact(page);
  await client.request({ method: 'evm_increaseTime' as never, params: [3601] as never });
  await client.request({ method: 'evm_mine' as never });
  await choose(page, 7); await refresh(page);
  await go(page, '/campanas/4');
  await expect(page.getByTestId('project-4')).toContainText('Fallida');
  const refundBalance = await client.readContract({ ...token, functionName: 'balanceOf', args: [manifest.accounts.aportanteB] }) as bigint;
  const refundBlock = await client.getBlockNumber({ cacheTime: 0 });
  await page.getByTestId('project-4').getByRole('button', { name: 'Reclamar mi reembolso' }).click(); await confirmed(page);
  expect(await client.readContract({ ...token, functionName: 'balanceOf', args: [manifest.accounts.aportanteB] })).toBe(refundBalance + 3000000n);
  expect(await client.getContractEvents({ ...token, eventName: 'Approval', fromBlock: refundBlock + 1n })).toHaveLength(0);
  await expect(page.getByTestId('obligations')).toHaveText('0');
  await expect(page.getByTestId('project-4').getByRole('button', { name: 'Reclamar mi reembolso' })).toBeDisabled();
  await go(page, '/tesoreria');
  await expect(page.getByTestId('free')).toHaveText('542.345678');
  await expect(page.getByTestId('reserved')).toHaveText('290');
  await go(page, '/actividad?modulo=ClubTreasury&tipo=PaymentExecuted');
  const movements = page.getByRole('list', { name: 'Movimientos confirmados' });
  await expect(movements).toContainText('Pago ejecutado');
  await movements.getByRole('button', { name: /Ver detalle/ }).first().click();
  await expect(page.getByRole('dialog', { name: 'Pago ejecutado' })).toContainText('PaymentExecuted');
  await page.screenshot({ path: 'test-results/completed-flows.png', fullPage: true });
});


test('Despliegue obsoleto tras reiniciar Anvil: no muestra saldos antiguos', async ({ page }) => {
  await client.request({ method: 'anvil_reset' as never });
  await page.goto('/tesoreria');
  await expect(page.getByRole('alert')).toContainText('No se pudo validar o leer el despliegue');
  await expect(page.getByTestId('free')).toHaveCount(0);
});
