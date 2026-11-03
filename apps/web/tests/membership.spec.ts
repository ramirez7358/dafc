import { test, expect } from '@playwright/test';
import { createPublicClient, createWalletClient, http, parseEventLogs, keccak256, toBytes, type Address, type Abi, type Hex } from 'viem';
import { foundry } from 'viem/chains';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
import { wallet, choose, confirmed, go, payMembership } from './helpers';
const client = createPublicClient({ transport: http('http://127.0.0.1:18545') });
const signer = createWalletClient({ chain: foundry, transport: http('http://127.0.0.1:18545') });
const accounts = Object.values(manifest.accounts) as Address[];
const rpc = (method: string, params: unknown[] = []) => client.request({ method: method as never, params: params as never });
const read = <T>(name: keyof typeof manifest.contracts, fn: string, args: unknown[] = []) => client.readContract({ address: manifest.contracts[name].address as Address, abi: manifest.contracts[name].abi as Abi, functionName: fn, args }) as Promise<T>;
async function write(name: keyof typeof manifest.contracts, fn: string, args: unknown[], account = accounts[0]) {
  const c = manifest.contracts[name];
  const receipt = await client.waitForTransactionReceipt({ hash: await signer.writeContract({ address: c.address as Address, abi: c.abi as Abi, functionName: fn, args, account }) });
  expect(receipt.status).toBe('success'); return receipt;
}
async function enact(fn: string, args: unknown[]) {
  const receipt = await write('ClubGovernance', fn, args);
  const id = (parseEventLogs({ abi: manifest.contracts.ClubGovernance.abi as Abi, logs: receipt.logs, eventName: 'OperationProposed' })[0].args as { id: Hex }).id;
  await write('ClubGovernance', 'approve', [id]); await write('ClubGovernance', 'approve', [id], accounts[1]); await write('ClubGovernance', 'execute', [id]);
}
let snapshot: unknown;
test.beforeEach(async () => { snapshot = await rpc('evm_snapshot'); });
test.afterEach(async () => { await rpc('evm_revert', [snapshot]); });

test('Cuota: ingreso propio sin consejo, autorización exacta y contabilidad única', async ({ page }) => {
  const before = await read<bigint>('ClubTreasury', 'accountedFunds');
  const reserved = await read<bigint>('ClubTreasury', 'totalReserved');
  await wallet(page); await page.goto('/socios'); await choose(page, 6);
  const section = page.getByTestId('monthly-membership');
  await expect(section).toContainText('Tu estado: Sin membresía');
  await expect(section).toContainText('gracia: 10 días');
  const form = page.getByRole('form', { name: 'Pagar cuota mensual', exact: true });
  await expect(form.getByLabel('Importe de la cuota mensual')).toHaveValue('10');
  await form.getByRole('button', { name: 'Revisar cuota', exact: true }).click();
  await form.getByRole('button', { name: 'Autorizar cuota', exact: true }).click(); await confirmed(page);
  expect(await read<boolean>('ClubRegistry', 'isMember', [accounts[6]])).toBe(false);
  expect(await read<bigint>('ClubTreasury', 'accountedFunds')).toBe(before);
  expect(await read<bigint>('MockToken', 'allowance', [accounts[6], manifest.contracts.ClubTreasury.address])).toBe(10000000n);
  await form.getByRole('button', { name: 'Pagar cuota mensual', exact: true }).click(); await confirmed(page);
  await expect(section).toContainText('Tu estado: Al día');
  await expect(section).toContainText('00:00:00 UTC');
  await expect(form).toContainText('La cuota de este mes ya está cubierta');
  await expect(form.getByRole('button', { name: 'Pagar cuota mensual', exact: true })).toBeDisabled();
  expect(await read<bigint>('ClubTreasury', 'accountedFunds')).toBe(before + 10000000n);
  expect(await read<bigint>('ClubTreasury', 'totalReserved')).toBe(reserved);
  expect(await read<bigint>('MockToken', 'balanceOf', [manifest.contracts.ClubRegistry.address])).toBe(0n);
  await page.screenshot({ path: 'test-results/membership-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 320, height: 850 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/membership-mobile.png', fullPage: true });
  await go(page, '/consejo'); await choose(page, 0);
  await page.getByText('Preparar propuesta del consejo', { exact: true }).click();
  await expect(page.getByLabel('Acción a proponer', { exact: true }).locator('option[value="proposeAddMember"]')).toHaveCount(0);
});

test('Gracia, mora y regularización conservan el voto histórico y bloquean permisos', async ({ page }) => {
  const [, , end] = await read<bigint[]>('ClubRegistry', 'currentPeriod');
  await enact('proposeGrantDelegate', [accounts[3], manifest.categories.Cancha, 10000000n, end + 30n * 86400n]);
  await rpc('evm_setNextBlockTimestamp', [Number(end + 9n * 86400n)]); await rpc('evm_mine');
  await enact('proposeOpenConsultation', ['Consulta de gracia', 'https://example.org/consulta.json', keccak256(toBytes('consulta')), 14]);
  const id = await read<bigint>('ClubVoting', 'nextConsultationId') - 1n;
  await wallet(page); await page.goto('/socios'); await choose(page, 3);
  await expect(page.getByTestId('monthly-membership')).toContainText('Tu estado: En gracia');
  await rpc('evm_setNextBlockTimestamp', [Number(end + 10n * 86400n)]); await rpc('evm_mine');
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(page.getByTestId('monthly-membership')).toContainText('Tu estado: En mora');
  expect(await read<boolean>('ClubTreasury', 'isDelegate', [accounts[3], manifest.categories.Cancha])).toBe(false);
  await choose(page, 0); await go(page, '/consejo');
  await expect(page.getByText('Cuota en mora: pagá el mes actual para proponer y aprobar.')).toBeVisible();
  await choose(page, 3); await go(page, `/consultas/${id}`);
  await expect(page.getByRole('button', { name: 'Votar Sí', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Votar Sí', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar voto Sí', exact: true }).click(); await confirmed(page);
  expect(await read<number>('ClubVoting', 'voteOf', [id, accounts[3]])).toBe(1);
  await payMembership(page);
  await expect(page.getByTestId('monthly-membership')).toContainText('Tu estado: Al día');
  expect(await read<boolean>('ClubTreasury', 'isDelegate', [accounts[3], manifest.categories.Cancha])).toBe(true);
});
