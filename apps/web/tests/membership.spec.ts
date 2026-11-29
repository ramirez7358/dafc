import { test, expect } from '@playwright/test';
import { createPublicClient, createWalletClient, http, parseEventLogs, keccak256, toBytes, type Address, type Abi, type Hex } from 'viem';
import { foundry } from 'viem/chains';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
import { wallet, choose, confirmed, go, payMembership } from './helpers';
const client = createPublicClient({ transport: http('http://127.0.0.1:18545') });
const signer = createWalletClient({ chain: foundry, transport: http('http://127.0.0.1:18545') });
const accounts = Object.values(manifest.accounts) as Address[];
const rpc = (method: string, params: unknown[] = []) => client.request({ method: method as never, params: params as never });
const read = <T>(name: keyof typeof manifest.contracts | 'ClubMembership', fn: string, args: unknown[] = []) => {
  const c = (manifest.contracts as Record<string, { address: string; abi: Abi }>)[name];
  return client.readContract({ address: c.address as Address, abi: c.abi, functionName: fn, args }) as Promise<T>;
};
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

test('Faucet de MOCK obtiene la cantidad indicada en la wallet conectada; MetaMask puede importar el token', async ({ page }) => {
  const before = await read<bigint>('MockToken', 'balanceOf', [accounts[9]]);
  await wallet(page); await page.goto('/socios'); await choose(page, 9);
  const faucet = page.getByTestId('mock-token-faucet');
  await expect(faucet).not.toHaveAttribute('open', '');
  await faucet.locator('summary').click();
  const form = page.getByRole('form', { name: 'Obtener MOCK', exact: true });
  await expect(faucet).toContainText('no te convierte en socio');
  await form.getByLabel('Cantidad de MOCK').fill('12.5');
  const obtainButton = form.getByRole('button', { name: 'Obtener 12.5 MOCK' });
  await expect(obtainButton).toBeVisible();
  await obtainButton.click(); await confirmed(page);
  expect(await read<bigint>('MockToken', 'balanceOf', [accounts[9]])).toBe(before + 12500000n);
  const display = page.getByTestId('mock-token-display');
  await display.locator('summary').click();
  await display.getByRole('button', { name: 'Agregar MOCK a MetaMask' }).click();
  await expect(display.getByRole('status')).toContainText('MOCK agregado a la wallet');
  const watchedAssets = await page.evaluate(() =>
    (window as unknown as { walletTest: { watchedAssets(): { type: string; options: { address: string; symbol: string; decimals: number } }[] } })
      .walletTest.watchedAssets());
  expect(watchedAssets).toEqual([{
    type: 'ERC20', options: { address: manifest.contracts.MockToken.address, symbol: 'MOCK', decimals: 6 },
  }]);
});

test('Faucet rechaza cantidades inválidas antes de solicitar una transacción', async ({ page }) => {
  await wallet(page); await page.goto('/socios'); await choose(page, 9);
  const faucet = page.getByTestId('mock-token-faucet');
  await faucet.locator('summary').click();
  const form = page.getByRole('form', { name: 'Obtener MOCK', exact: true });
  await form.getByLabel('Cantidad de MOCK').fill('1.0000001');
  await form.getByRole('button', { name: 'Obtener 1.0000001 MOCK' }).click();
  await expect(faucet.getByRole('alert')).toContainText('hasta 6 decimales');
});

test('Faucet usa como destino la wallet conectada al momento de obtener MOCK', async ({ page }) => {
  const before = await read<bigint>('MockToken', 'balanceOf', [accounts[8]]);
  await wallet(page); await page.goto('/socios'); await choose(page, 9);
  const faucet = page.getByTestId('mock-token-faucet');
  await page.evaluate(() => (window as unknown as { walletTest: { account(index: number): void } }).walletTest.account(8));
  await expect(page.locator('.account-state')).toHaveAttribute('data-account', accounts[8]);
  await expect(faucet).toContainText(accounts[8]);
  await faucet.locator('summary').click();
  const form = page.getByRole('form', { name: 'Obtener MOCK', exact: true });
  await form.getByLabel('Cantidad de MOCK').fill('2');
  await form.getByRole('button', { name: 'Obtener 2 MOCK' }).click(); await confirmed(page);
  expect(await read<bigint>('MockToken', 'balanceOf', [accounts[8]])).toBe(before + 2000000n);
});

test('Faucet ofrece importación manual si la wallet no admite wallet_watchAsset', async ({ page }) => {
  await wallet(page); await page.goto('/socios'); await choose(page, 9);
  const display = page.getByTestId('mock-token-display');
  await page.evaluate(() => (window as unknown as { walletTest: { watchAssetUnsupported(): void } }).walletTest.watchAssetUnsupported());
  await display.locator('summary').click();
  await display.getByRole('button', { name: 'Agregar MOCK a MetaMask' }).click();
  await expect(display.getByRole('status')).toContainText('Usá las instrucciones manuales');
  await display.getByText('Importar token manualmente').click();
  await expect(display).toContainText(manifest.contracts.MockToken.address);
  await expect(display).toContainText('decimales: 6');
});

test('Cuota: ingreso propio sin consejo, autorización exacta y contabilidad única', async ({ page }) => {
  const before = await read<bigint>('ClubTreasury', 'accountedFunds');
  const reserved = await read<bigint>('ClubTreasury', 'totalReserved');
  await wallet(page); await page.goto('/socios'); await choose(page, 6);
  const section = page.getByTestId('monthly-membership');
  await expect(section).toContainText('Sin membresía');
  await expect(section).toContainText('10 días después del vencimiento');
  await page.getByText('Registrar mi membresía', { exact: true }).click();
  const form = page.getByRole('form', { name: 'Pagar cuota mensual', exact: true });
  await expect(form.getByLabel('Importe de la cuota mensual')).toHaveValue('10');
  await form.getByRole('button', { name: 'Revisar cuota', exact: true }).click();
  await form.getByRole('button', { name: 'Autorizar cuota', exact: true }).click(); await confirmed(page);
  expect(await read<boolean>('ClubRegistry', 'isMember', [accounts[6]])).toBe(false);
  expect(await read<bigint>('ClubTreasury', 'accountedFunds')).toBe(before);
  expect(await read<bigint>('MockToken', 'allowance', [accounts[6], manifest.contracts.ClubTreasury.address])).toBe(10000000n);
  await form.getByRole('button', { name: 'Pagar cuota mensual', exact: true }).click(); await confirmed(page);
  await expect(section).toContainText('Al día');
  await section.getByText('Ver detalle de mi membresía', { exact: true }).click();
  await expect(section).toContainText('00:00:00 UTC');
  await expect(form).toContainText('La cuota de este mes ya está cubierta');
  await expect(form.getByRole('button', { name: 'Pagar cuota mensual', exact: true })).toBeDisabled();
  expect(await read<bigint>('ClubTreasury', 'accountedFunds')).toBe(before + 10000000n);
  expect(await read<bigint>('ClubTreasury', 'totalReserved')).toBe(reserved);
  expect(await read<bigint>('MockToken', 'balanceOf', [manifest.contracts.ClubRegistry.address])).toBe(0n);
  const directory = page.getByRole('region', { name: 'Directorio de socios' });
  await directory.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(directory.locator('article')).toHaveCount(1);
  await expect(page).toHaveURL(/pagina=2/);
  await directory.getByRole('button', { name: 'Página anterior' }).click();
  await expect(directory.locator('article')).toHaveCount(6);
  await section.getByText('Ver cuota cubierta', { exact: true }).click();
  await section.getByText('Ver detalle de mi membresía', { exact: true }).click();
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
  await expect(page.getByTestId('monthly-membership')).toContainText('En gracia');
  await rpc('evm_setNextBlockTimestamp', [Number(end + 10n * 86400n)]); await rpc('evm_mine');
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(page.getByTestId('monthly-membership')).toContainText('En mora');
  expect(await read<boolean>('ClubTreasury', 'isDelegate', [accounts[3], manifest.categories.Cancha])).toBe(false);
  await choose(page, 0); await go(page, '/consejo');
  await expect(page.getByText('Cuota en mora: pagá el mes actual para proponer y aprobar.')).toBeVisible();
  await choose(page, 3); await go(page, `/consultas/${id}`);
  await expect(page.getByRole('button', { name: 'Votar Sí', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Votar Sí', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar voto Sí', exact: true }).click(); await confirmed(page);
  expect(await read<number>('ClubVoting', 'voteOf', [id, accounts[3]])).toBe(1);
  await payMembership(page);
  await expect(page.getByTestId('monthly-membership')).toContainText('Al día');
  expect(await read<boolean>('ClubTreasury', 'isDelegate', [accounts[3], manifest.categories.Cancha])).toBe(true);
});

test('Socios: directorio público, búsqueda y filtros en URL, detalle y copia accesible', async ({ page, context }) => {
  await wallet(page); await page.goto('/socios');
  await expect(page.getByRole('heading', { name: 'Socios', exact: true }).last()).toBeVisible();
  await expect(page.getByTestId('monthly-membership')).toContainText('Conectá tu wallet');
  await expect(page.getByRole('link', { name: '+ Nueva membresía' })).toHaveCount(0);
  await expect(page.getByRole('form', { name: 'Pagar cuota mensual', exact: true })).toHaveCount(0);
  const directory = page.getByRole('region', { name: 'Directorio de socios' });
  await expect(directory.locator('article')).toHaveCount(6);
  await directory.getByRole('button', { name: /^Consejo \(/ }).click();
  await expect(directory.locator('article')).toHaveCount(3);
  await expect(page).toHaveURL(/estado=council/);
  await directory.getByLabel('Buscar etiqueta o dirección').fill('tesorero');
  await expect(directory).toContainText('No encontramos membresías');
  await directory.getByRole('button', { name: 'Limpiar búsqueda y filtros' }).click();
  await directory.getByLabel('Buscar etiqueta o dirección').fill(accounts[3].toUpperCase());
  await expect(directory.locator('article')).toHaveCount(1);
  await page.reload();
  await expect(directory.locator('article')).toHaveCount(1);
  await directory.getByText('Detalle de membresía', { exact: true }).click();
  await expect(directory).toContainText(accounts[3].toLowerCase());
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const copy = directory.getByRole('button', { name: /^Copiar dirección/ });
  await copy.focus(); await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(accounts[3].toLowerCase());
  await expect(copy).toBeFocused();
  await page.keyboard.press('Escape');
  await directory.getByLabel('Buscar etiqueta o dirección').fill('');
  await choose(page, 0);
  await expect(page.getByTestId('monthly-membership')).toContainText('Al día');
  await expect(page.getByRole('form', { name: 'Pagar cuota mensual', exact: true })).toBeHidden();
  await expect(page.getByRole('link', { name: '+ Nueva membresía' })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/members-directory-desktop.png', fullPage: true });
  for (const width of [768, 640, 390]) {
    await page.setViewportSize({ width, height: 850 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 320, height: 850 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await page.locator('.personal-actions .member-copy button').boundingBox())!.width).toBeGreaterThan(200);
  await page.screenshot({ path: 'test-results/members-directory-mobile.png', fullPage: true });
});

test('Socios: vencimiento por bloque, mora, baja y lectura fallida bloquean acciones', async ({ page }) => {
  const [, , end] = await read<bigint[]>('ClubRegistry', 'currentPeriod');
  await enact('proposeRemoveMember', [accounts[4]]);
  await rpc('evm_setNextBlockTimestamp', [Number(end - 2n * 86400n)]); await rpc('evm_mine');
  await wallet(page); await page.goto('/socios'); await choose(page, 0);
  await expect(page.getByTestId('monthly-membership')).toContainText('Vence pronto');
  await page.getByRole('button', { name: /^Dadas de baja \(/ }).click();
  await expect(page.locator('.people article')).toHaveCount(1);
  await expect(page.locator('.people article')).toContainText('socioA');
  await choose(page, 4);
  await expect(page.getByTestId('monthly-membership')).toContainText('Dada de baja');
  await rpc('evm_setNextBlockTimestamp', [Number(end + 10n * 86400n)]); await rpc('evm_mine');
  await choose(page, 3);
  await expect(page.getByTestId('monthly-membership')).toContainText('En mora');
  await page.getByRole('button', { name: /^En mora \(/ }).click();
  await expect(page.locator('.people article')).toHaveCount(5);
  await page.screenshot({ path: 'test-results/members-overdue.png', fullPage: true });
  await page.getByText('Pagar cuota', { exact: true }).click();
  const form = page.getByRole('form', { name: 'Pagar cuota mensual', exact: true });
  await page.route('http://127.0.0.1:18545/', route => route.abort());
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(page.locator('.members-page')).toContainText('Datos desactualizados');
  await expect(form.getByRole('button', { name: 'Revisar cuota', exact: true })).toBeDisabled();
  await page.unroute('http://127.0.0.1:18545/');
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(form.getByRole('button', { name: 'Revisar cuota', exact: true })).toBeEnabled();
  await form.getByRole('button', { name: 'Revisar cuota', exact: true }).click();
  await page.evaluate(() => (window as unknown as { walletTest: { reject(): void } }).walletTest.reject());
  await form.getByRole('button', { name: 'Autorizar cuota', exact: true }).click();
  await expect(page.getByTestId('transaction')).toContainText('Cancelada antes del envío');
  await expect(page.getByTestId('monthly-membership')).toContainText('En mora');
  await expect(form.getByRole('button', { name: 'Pagar cuota mensual', exact: true })).toBeDisabled();
});

test('Socios: carga inicial, error sin datos y recuperación explícita', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('http://127.0.0.1:18545/', async route => { await gate; await route.abort(); });
  await page.goto('/socios');
  await expect(page.locator('.members-page [aria-busy=true]')).toContainText('Cargando membresías verificadas');
  release();
  await expect(page.locator('.members-page')).toContainText('No pudimos cargar las membresías');
  await expect(page.locator('.members-metrics')).toHaveCount(0);
  await page.unroute('http://127.0.0.1:18545/');
  await page.getByRole('button', { name: 'Reintentar lectura', exact: true }).click();
  await expect(page.locator('.members-metrics')).toBeVisible();
  await expect(page.locator('.people article')).toHaveCount(6);
});

test('Carnet Soulbound: alta atómica, mora, baja y reingreso sin duplicar identidad', async ({ page }) => {
  await wallet(page); await page.goto('/socios'); await choose(page, 6);
  const personal = page.getByTestId('monthly-membership');
  await expect(personal).toContainText('Carnet NFT todavía no emitido');
  await payMembership(page);
  const card = page.getByTestId('membership-card');
  await expect(card).toContainText('Carnet NFT emitido');
  await expect(card).toContainText('Habilitado para integrar nuevos padrones');
  expect(await card.evaluate(element => {
    const obtain = document.querySelector('[data-testid="mock-token-faucet"]');
    return !!obtain && !!(element.compareDocumentPosition(obtain) & Node.DOCUMENT_POSITION_FOLLOWING);
  })).toBe(true);
  const id = await read<bigint>('ClubMembership', 'memberIdOf', [accounts[6]]);
  const tokenId = await read<bigint>('ClubMembership', 'tokenOf', [id]);
  await expect(card).toContainText(String(tokenId));
  expect(await read<bigint>('ClubMembership', 'balanceOf', [accounts[6]])).toBe(1n);
  await enact('proposeRemoveMember', [accounts[6]]);
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(card).toContainText('Dado de baja · carnet conservado');
  await expect(card).toContainText('Sin elegibilidad actual');
  expect(await read<string>('ClubMembership', 'ownerOf', [tokenId])).toBe(accounts[6]);
  await payMembership(page);
  await expect(card).toContainText('Habilitado para integrar nuevos padrones');
  expect(await read<bigint>('ClubMembership', 'memberIdOf', [accounts[6]])).toBe(id);
  expect(await read<bigint>('ClubMembership', 'tokenOf', [id])).toBe(tokenId);
  const [, , end] = await read<bigint[]>('ClubRegistry', 'currentPeriod');
  await rpc('evm_setNextBlockTimestamp', [Number(end + 10n * 86400n)]); await rpc('evm_mine');
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(card).toContainText('En mora');
  await expect(card).toContainText('Sin elegibilidad actual');
  expect(await read<boolean>('ClubMembership', 'valid', [id])).toBe(true);
  await payMembership(page);
  await expect(card).toContainText('Habilitado para integrar nuevos padrones');
  expect(await read<bigint>('ClubMembership', 'balanceOf', [accounts[6]])).toBe(1n);
  await page.setViewportSize({ width: 320, height: 850 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/soulbound-mobile.png', fullPage: true });
});

test('Carnet: reversión minada, emisión pendiente y cambio de wallet antes de confirmar', async ({ page }) => {
  await wallet(page); await page.goto('/socios'); await choose(page, 6);
  const personal = page.getByTestId('monthly-membership');
  await page.getByText('Registrar mi membresía', { exact: true }).click();
  const form = page.getByRole('form', { name: 'Pagar cuota mensual', exact: true });
  await form.getByRole('button', { name: 'Revisar cuota', exact: true }).click();
  await form.getByRole('button', { name: 'Autorizar cuota', exact: true }).click(); await confirmed(page);
  // Simulation succeeds; the test wallet then submits insufficient gas to force a real mined revert.
  await page.evaluate(() => (window as unknown as { walletTest: { lowGas(): void } }).walletTest.lowGas());
  await form.getByRole('button', { name: 'Pagar cuota mensual', exact: true }).click();
  await expect(page.getByTestId('transaction')).toContainText('revertida');
  await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true, includeHidden: true })).toBeEnabled();
  expect(await read<bigint>('ClubMembership', 'memberIdOf', [accounts[6]])).toBe(0n);
  await expect(personal.getByTestId('membership-card')).toHaveCount(0);
  await rpc('evm_setAutomine', [false]);
  try {
    await form.getByRole('button', { name: 'Pagar cuota mensual', exact: true }).click();
    await expect(personal).toContainText('Emisión pendiente de confirmación');
    expect(await read<bigint>('ClubMembership', 'memberIdOf', [accounts[6]])).toBe(0n);
    await choose(page, 7);
    await expect(personal).not.toContainText('Emisión pendiente de confirmación');
    await expect(personal.getByTestId('membership-card')).toHaveCount(0);
    await rpc('evm_mine'); await rpc('evm_setAutomine', [true]); await confirmed(page);
    await expect(personal.getByTestId('membership-card')).toHaveCount(0);
    await choose(page, 6);
    await expect(page.getByTestId('membership-card')).toContainText('Carnet NFT emitido');
    expect(await read<bigint>('ClubMembership', 'balanceOf', [accounts[6]])).toBe(1n);
  } finally {
    await rpc('evm_setAutomine', [true]); await rpc('evm_mine');
  }
});
