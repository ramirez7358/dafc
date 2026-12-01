import { test, expect, type Page } from '@playwright/test';
import { createPublicClient, createWalletClient, http, parseEventLogs, keccak256, toBytes, type Address, type Abi, type Hex } from 'viem';
import { foundry } from 'viem/chains';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
import { wallet, choose, confirmed, go, payMembership, approveTestAdmission } from './helpers';
const client = createPublicClient({ transport: http('http://127.0.0.1:18545') });
const signer = createWalletClient({ chain: { ...foundry, id: manifest.chainId }, transport: http('http://127.0.0.1:18545') });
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

async function submitAdmission(page: Page, firstName: string, email: string) {
  await page.getByRole('button', { name: 'Verificar mi wallet' }).click();
  const application = page.getByRole('form', { name: 'Solicitud de ingreso' });
  await application.getByLabel('Nombre', { exact: true }).fill(firstName);
  await application.getByLabel('Apellido', { exact: true }).fill('Ejemplo');
  await application.getByLabel('Fecha de nacimiento').fill('1995-05-12');
  await application.getByLabel('Email').fill(email);
  await application.getByRole('button', { name: 'Enviar solicitud' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Pendiente de revisión' })).toBeVisible();
}

async function mockWalletBlocks(page: Page) {
  await page.evaluate(() => {
    const provider = window.ethereum as unknown as {
      request(args: { method: string; params?: unknown[] }): Promise<unknown>;
    };
    const request = provider.request.bind(provider);
    provider.request = async args => {
      const result = await request(args);
      if (args.method === 'eth_getBlockByNumber' && result && typeof result === 'object'
        && (args.params?.[0] === 'latest' || sessionStorage.getItem('test-other-anvil') === 'yes')) {
        return { ...result, hash: `0x${'0'.repeat(64)}` };
      }
      return result;
    };
    sessionStorage.setItem('test-other-anvil', 'yes');
  });
}

test('Cuota: solicitud privada, aprobación de Secretaría y primer pago', async ({ page }) => {
  const before = await read<bigint>('ClubTreasury', 'accountedFunds');
  const reserved = await read<bigint>('ClubTreasury', 'totalReserved');
  await wallet(page); await page.goto('/socios'); await choose(page, 6);
  const section = page.getByTestId('monthly-membership');
  await expect(section).toContainText('Sin membresía');
  await expect(section).toContainText('10 días después del vencimiento');
  await expect(page.getByRole('form', { name: 'Pagar cuota mensual' })).toHaveCount(0);
  await submitAdmission(page, 'Lucía', 'lucia@example.test');
  await page.reload();
  await choose(page, 6);
  await expect(page.getByRole('status').filter({ hasText: 'Pendiente de revisión' })).toBeVisible();
  await page.getByRole('button', { name: 'Consultar estado de solicitud' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Estado consultado a las' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Pendiente de revisión' })).toBeVisible();
  await expect(section).toContainText('Pago no habilitado');
  await page.setViewportSize({ width: 320, height: 850 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/admission-pending-mobile.png' });
  await page.setViewportSize({ width: 1280, height: 900 });
  expect(await read<boolean>('ClubRegistry', 'admissionApproved', [accounts[6]])).toBe(false);
  await choose(page, 0);
  await expect(page.getByRole('button', { name: 'Abrir bandeja de solicitudes' })).toHaveCount(0);
  await expect(page.getByText('lucia@example.test')).toHaveCount(0);
  const headers = { Origin: 'http://127.0.0.1:15173' };
  const challengeResponse = await page.request.post('/api/admissions/challenge', { headers, data: { account: accounts[0] } });
  expect(challengeResponse.ok()).toBe(true);
  const { challenge, message } = await challengeResponse.json();
  const signature = await signer.signMessage({ account: accounts[0], message });
  const credentials = { headers, data: { challenge, signature } };
  const session = await page.request.post('/api/admissions/session', credentials);
  expect(session.ok()).toBe(true);
  const { token } = await session.json();
  const denied = await page.request.post('/api/admissions/pending', { headers: { ...headers, Authorization: `Bearer ${token}` }, data: {} });
  expect(denied.status()).toBe(403);
  expect(await denied.text()).not.toContain('lucia@example.test');
  const deniedCount = await page.request.post('/api/admissions/pending-count', { headers: { ...headers, Authorization: `Bearer ${token}` }, data: {} });
  expect(deniedCount.status()).toBe(403);
  await go(page, '/decisiones');
  await expect(page.getByRole('region', { name: 'Solicitudes de ingreso' })).toHaveCount(0);
  expect((await page.request.post('/api/admissions/session', credentials)).status()).toBe(401);
  await choose(page, 1);
  const admissionsDecision = page.getByRole('region', { name: 'Solicitudes de ingreso' });
  await expect(admissionsDecision).toContainText('bandeja privada de Secretaría');
  await admissionsDecision.getByRole('link', { name: 'Ir a la bandeja' }).click();
  await expect(page).toHaveURL(/\/socios#solicitudes-de-ingreso$/);
  const inbox = page.getByRole('region', { name: 'Solicitudes de ingreso' });
  await expect(inbox).toContainText('La firma demuestra que controlás la wallet de Secretaría');
  await expect(inbox.getByText('lucia@example.test')).toHaveCount(0);
  await inbox.getByRole('button', { name: 'Abrir bandeja de solicitudes' }).click();
  await expect(inbox.getByText('1 pendiente', { exact: true })).toBeVisible();
  await expect(inbox.getByText('lucia@example.test')).toBeVisible();
  await expect(inbox.getByText('12/05/1995')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 850 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await inbox.screenshot({ path: 'test-results/secretary-inbox-mobile.png' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await go(page, '/');
  await expect(page.getByTestId('personal-tasks')).toContainText('1 solicitud requiere tu revisión.');
  await expect(page.getByText('lucia@example.test')).toHaveCount(0);
  await go(page, '/decisiones');
  await page.getByRole('button', { name: /Requieren mi acción/ }).click();
  await expect(admissionsDecision).toContainText('1 solicitud requiere tu revisión.');
  await expect(page.getByText('lucia@example.test')).toHaveCount(0);
  await admissionsDecision.getByRole('link', { name: 'Ir a la bandeja' }).click();
  await expect(inbox).toBeFocused();
  await inbox.getByRole('button', { name: 'Actualizar solicitudes' }).click();
  await expect(inbox.getByText('Bandeja actualizada.')).toBeVisible();
  await inbox.getByRole('button', { name: 'Aprobar solicitud' }).click();
  await confirmed(page);
  await expect(inbox.getByText('No hay solicitudes pendientes.')).toBeVisible();
  await go(page, '/decisiones');
  await expect(page.getByRole('button', { name: /Requieren mi acción/ }).locator('strong')).toHaveText('0');
  await expect(admissionsDecision).toHaveCount(0);
  await go(page, '/socios');
  expect(await read<boolean>('ClubRegistry', 'admissionApproved', [accounts[6]])).toBe(true);
  expect(await read<boolean>('ClubRegistry', 'isMember', [accounts[6]])).toBe(false);
  await choose(page, 6);
  await expect(page.getByText('lucia@example.test')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Solicitud aprobada' })).toBeVisible();
  await page.getByText('Pagar primera cuota', { exact: true }).click();
  const form = page.getByRole('form', { name: 'Pagar cuota mensual', exact: true });
  await expect(form.getByLabel('Importe de la cuota mensual')).toHaveValue('10');
  await form.getByRole('button', { name: 'Revisar cuota', exact: true }).click();
  await mockWalletBlocks(page);
  const authorize = form.getByRole('button', { name: 'Autorizar cuota', exact: true });
  await authorize.click();
  await expect(page.getByTestId('transaction')).toContainText('La wallet no devolvió un bloque que coincida');
  await page.evaluate(() => sessionStorage.removeItem('test-other-anvil'));
  await authorize.click(); await confirmed(page);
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

test('Conectar wallet solicita el cambio a la red configurada y permite reintentar si se cancela', async ({ page }) => {
  await wallet(page); await page.goto('/socios');
  await page.evaluate(() => {
    const { ethereum, walletTest } = window as unknown as {
      ethereum: { request(args: { method: string; params?: unknown[] }): Promise<unknown> };
      walletTest: { account(index: number): void; chain(id: string): void };
    };
    const request = ethereum.request.bind(ethereum);
    let cancelSwitch = true;
    let networkAdded = false;
    walletTest.chain('0x1');
    ethereum.request = async args => {
      if (args.method === 'eth_requestAccounts') walletTest.account(8);
      if (args.method === 'wallet_switchEthereumChain') {
        const { chainId } = args.params?.[0] as { chainId: string };
        if (cancelSwitch) {
          cancelSwitch = false;
          throw Object.assign(Error('User rejected request'), { code: 4001 });
        }
        if (!networkAdded) throw Object.assign(Error('Unrecognized chain'), { code: 4902 });
        walletTest.chain(chainId);
        return null;
      }
      if (args.method === 'wallet_addEthereumChain') {
        sessionStorage.setItem('test-added-anvil', JSON.stringify(args.params?.[0]));
        networkAdded = true;
        return null;
      }
      return request(args);
    };
  });
  await page.getByRole('button', { name: 'Conectar wallet', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Cancelaste la solicitud en la wallet' })).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: 'Red incorrecta' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Verificar mi wallet' })).toHaveCount(0);

  await page.locator('.wallet button').click();
  await expect(page.getByRole('alert').filter({ hasText: 'Red incorrecta' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Verificar mi wallet' })).toBeEnabled();
  const network = await page.evaluate(() => JSON.parse(sessionStorage.getItem('test-added-anvil') ?? 'null'));
  expect(network).toMatchObject({
    chainId: `0x${manifest.chainId.toString(16)}`,
    rpcUrls: [new URL(process.env.VITE_RPC_URL || manifest.rpcUrl).href],
  });
  if (process.env.VITE_CHAIN_NAME) expect(network.chainName).toBe(process.env.VITE_CHAIN_NAME);
});

test('La sesión de solicitudes dura una hora y se recupera solo para la misma wallet', async ({ page }) => {
  await wallet(page); await page.goto('/socios'); await choose(page, 8);
  await mockWalletBlocks(page);
  const verify = page.getByRole('button', { name: 'Verificar mi wallet' });
  const issuedAfter = Date.now();
  const response = page.waitForResponse(r => r.url().endsWith('/api/admissions/session') && r.ok());
  await page.getByRole('button', { name: 'Verificar mi wallet' }).click();
  const { expires } = await (await response).json();
  expect(expires).toBeGreaterThanOrEqual(issuedAfter + 60 * 60_000);
  expect(expires).toBeLessThanOrEqual(Date.now() + 60 * 60_000);
  const form = page.getByRole('form', { name: 'Solicitud de ingreso' });
  await expect(form).toBeVisible();

  await page.reload(); await choose(page, 9);
  await expect(verify).toBeVisible();
  await expect(form).toHaveCount(0);
  await choose(page, 8);
  await expect(form).toBeVisible();

  await page.clock.setFixedTime(new Date(expires + 1));
  await page.reload(); await choose(page, 8);
  await expect(verify).toBeVisible();
  await expect(form).toHaveCount(0);
});

test('Solicitud rechazada queda privada y el primer pago sigue bloqueado', async ({ page, context }) => {
  await wallet(page); await page.goto('/socios'); await choose(page, 7);
  await submitAdmission(page, 'Bruno', 'bruno@example.test');
  const secretaryPage = await context.newPage();
  await wallet(secretaryPage); await secretaryPage.goto('/socios'); await choose(secretaryPage, 1);
  await secretaryPage.getByRole('button', { name: 'Abrir bandeja de solicitudes' }).click();
  const application = secretaryPage.getByRole('listitem').filter({ hasText: 'bruno@example.test' });
  await expect(application).toBeVisible();
  await secretaryPage.reload(); await choose(secretaryPage, 1);
  await expect(application).toBeVisible();
  await application.getByRole('button', { name: 'Rechazar solicitud' }).click();
  await expect(secretaryPage.getByText('Solicitud rechazada.', { exact: true })).toBeVisible();
  await secretaryPage.close();
  await page.getByRole('button', { name: 'Consultar estado de solicitud' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Estado consultado a las' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Solicitud rechazada' })).toBeVisible();
  await expect(page.getByRole('form', { name: 'Pagar cuota mensual' })).toHaveCount(0);
  expect(await read<boolean>('ClubRegistry', 'admissionApproved', [accounts[7]])).toBe(false);
  expect(await read<boolean>('ClubRegistry', 'isMember', [accounts[7]])).toBe(false);
  const unauthenticated = await page.request.post('/api/admissions/pending', {
    headers: { Origin: 'http://127.0.0.1:15173' }, data: {},
  });
  expect(unauthenticated.status()).toBe(401);
  expect(await unauthenticated.text()).not.toContain('bruno@example.test');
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
  await approveTestAdmission(6);
  await wallet(page); await page.goto('/socios'); await choose(page, 6);
  const personal = page.getByTestId('monthly-membership');
  await expect(personal).toContainText('Carnet NFT todavía no emitido');
  await payMembership(page);
  const card = personal.getByTestId('membership-card');
  await expect(card).toContainText('Carnet NFT emitido');
  await expect(card).toContainText('Habilitado para integrar nuevos padrones');
  const id = await read<bigint>('ClubMembership', 'memberIdOf', [accounts[6]]);
  const tokenId = await read<bigint>('ClubMembership', 'tokenOf', [id]);
  await expect(card).toContainText(String(tokenId));
  expect(await read<bigint>('ClubMembership', 'balanceOf', [accounts[6]])).toBe(1n);
  await enact('proposeRemoveMember', [accounts[6]]);
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(card).toContainText('Dado de baja · carnet conservado');
  await expect(card).toContainText('Sin elegibilidad actual');
  expect(await read<string>('ClubMembership', 'ownerOf', [tokenId])).toBe(accounts[6]);
  await approveTestAdmission(6);
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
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
  await approveTestAdmission(6);
  await wallet(page); await page.goto('/socios'); await choose(page, 6);
  const personal = page.getByTestId('monthly-membership');
  await page.getByText('Pagar primera cuota', { exact: true }).click();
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
    await expect(personal.getByTestId('membership-card')).toContainText('Carnet NFT emitido');
    expect(await read<bigint>('ClubMembership', 'balanceOf', [accounts[6]])).toBe(1n);
  } finally {
    await rpc('evm_setAutomine', [true]); await rpc('evm_mine');
  }
});
