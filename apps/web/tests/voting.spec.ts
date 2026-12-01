import { test, expect, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { createPublicClient, http, keccak256, type Address, type Abi, type Hex } from 'viem';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
import { go, wallet, choose, confirmed, propose, enact, payMembership, approveTestAdmission } from './helpers';
import { validateMetadata, metadataUrl, openingParameters, downloadMetadata, MAX_CONTENT_BYTES } from '../src/features/voting/metadata';
const client = createPublicClient({ transport: http('http://127.0.0.1:18545') });
const content = await readFile(new URL('../../../deployments/content/consultation.json', import.meta.url));
const title = JSON.parse(content.toString()).title as string;
const uri = `https://127.0.0.1:${process.env.DAFC_CONTENT_PORT ?? '19443'}/consultation.json`;
const hash = keccak256(content);
const module = (manifest.contracts as unknown as Record<string, { address: string; abi: Abi }>).ClubVoting;
const read = <T>(fn: string, args: unknown[] = []) => client.readContract({ address: module.address as Address, abi: module.abi as Abi, functionName: fn, args }) as Promise<T>;
const rpc = (method: string, params: unknown[] = []) => client.request({ method: method as never, params: params as never });
let snapshot: Hex;
test.beforeEach(async () => { snapshot = await rpc('evm_snapshot') as Hex; });
test.afterEach(async () => { await rpc('anvil_setAutomine', [true]); await rpc('evm_revert', [snapshot]); });
async function refresh(page: Page) { await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click(); await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true })).toBeEnabled(); }
async function open(page: Page, customTitle = title, bytes = content) {
  await choose(page, 0);
  await go(page, '/consultas');
  await page.getByText('Proponer apertura al consejo', { exact: true }).click();
  const form = page.getByRole('form', { name: 'Abrir consulta no vinculante', exact: true });
  for (const [label, text] of Object.entries({ 'Título de consulta': customTitle, 'URI pública HTTPS o IPFS': uri, 'Hash keccak256 del JSON': keccak256(bytes), 'Duración en días enteros': '3' })) await form.getByLabel(label, { exact: true }).fill(text);
  await form.getByLabel('Copia JSON para apertura (opcional)').setInputFiles({ name: 'opening.json', mimeType: 'application/json', buffer: bytes });
  expect(await form.evaluate(el => (el as HTMLFormElement).reportValidity())).toBe(true);
  await form.getByRole('button', { name: 'Proponer apertura' }).press('Enter'); await confirmed(page);
  await go(page, '/consejo');
  await expect(page.getByTestId('operation').first()).toContainText('Abrir consulta no vinculante');
  await expect(page.getByTestId('operation').first()).toContainText(keccak256(bytes));
  await expect(page.getByTestId('operation').first()).toContainText('0/2 aprobaciones');
  await go(page, '/consultas');
  await expect(page.getByTestId('consultation')).toHaveCount(0);
  await enact(page);
  await go(page, '/consultas/1');
  await expect(page.getByTestId('consultation')).toContainText(customTitle);
}
async function download(page: Page) { await page.getByRole('button', { name: 'Descargar y verificar contenido' }).click(); }
async function custody() {
  const get = (name: 'ClubTreasury' | 'CommunityProjects' | 'ClubGovernance', fn: string, args: unknown[] = []) => client.readContract({ address: manifest.contracts[name].address as Address, abi: manifest.contracts[name].abi as Abi, functionName: fn, args });
  const balance = (name: 'ClubTreasury' | 'CommunityProjects') => client.readContract({ address: manifest.contracts.MockToken.address as Address, abi: manifest.contracts.MockToken.abi as Abi, functionName: 'balanceOf', args: [manifest.contracts[name].address] });
  return Promise.all([balance('ClubTreasury'), balance('CommunityProjects'), get('ClubTreasury', 'accountedFunds'), get('ClubTreasury', 'totalReserved'), get('CommunityProjects', 'totalObligations'), get('ClubTreasury', 'isDelegate', [manifest.accounts.tesorero, manifest.categories.Cancha]), get('ClubGovernance', 'threshold'), get('ClubGovernance', 'councilVersion')]);
}

test('Metadatos: bytes, UTF-8, esquema, título, protocolos y descarga acotada', async () => {
  expect(validateMetadata(content, title, hash).title).toBe(title);
  const verify = (value: Uint8Array, expectedTitle = title) => validateMetadata(value, expectedTitle, keccak256(value));
  expect(() => validateMetadata(Buffer.concat([content, Buffer.from('\n')]), title, hash)).toThrow(/hash distinto/);
  for (const obj of [{ title, motivation: '', expectedResult: 'x' }, { title, motivation: 'x' }, { title, motivation: 'x', expectedResult: 'y', version: 99 }]) expect(() => verify(Buffer.from(JSON.stringify(obj)))).toThrow(/Esquema/);
  expect(() => verify(content, 'Otro título')).toThrow(/Título distinto/);
  expect(() => verify(new Uint8Array([255]))).toThrow();
  expect(() => verify(new Uint8Array(MAX_CONTENT_BYTES + 1))).toThrow(/16 KiB/);
  for (const value of ['http://example.org/x', 'javascript:alert(1)', 'data:application/json,{}', 'https://user:pass@example.org/x', 'ipfs://cid/../x#fragment']) expect(() => metadataUrl(value)).toThrow();
  expect(metadataUrl('ipfs://bafy123/content.json')).toBe('https://ipfs.io/ipfs/bafy123/content.json');
  expect(() => openingParameters('é'.repeat(61), uri, hash, '3')).toThrow(/120 bytes/);
  for (const days of ['0', '2', '15', '3.5', '3e0']) expect(() => openingParameters(title, uri, hash, days)).toThrow(/Duración/);
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(8192)); c.enqueue(new Uint8Array(8192)); c.enqueue(new Uint8Array(1)); c.close(); } }));
    await expect(downloadMetadata(uri, title, hash)).rejects.toThrow(/16 KiB/);
    globalThis.fetch = async () => new Response(content, { headers: { 'content-length': '16385' } });
    await expect(downloadMetadata(uri, title, hash)).rejects.toThrow(/16 KiB/);
    globalThis.fetch = async () => new Response(null, { status: 404 });
    await expect(downloadMetadata(uri, title, hash)).rejects.toThrow(/no disponible/);
  } finally { globalThis.fetch = original; }
});

test('Consulta real multicuenta: umbral, padrón, votos, bajas, cierre y custodia', async ({ page, browser }) => {
  test.setTimeout(300000);
  const before = await custody();
  await wallet(page); await page.goto('/consultas');
  await expect(page.getByText('No hay consultas abiertas ni históricas.')).toBeVisible();
  await choose(page, 3);
  await page.getByText('Proponer apertura al consejo', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Proponer apertura', exact: true })).toBeDisabled();
  await page.getByText('Proponer apertura al consejo', { exact: true }).click();
  await open(page);
  const consultation = page.getByTestId('consultation');
  await expect(consultation).toContainText('Padrón histórico: 6 wallets');
  await expect(consultation).toContainText('Parcial · sin resultado definitivo');
  // A separate browser context proves public reads without an injected provider.
  const publicContext = await browser.newContext();
  const publicPage = await publicContext.newPage(); await publicPage.goto('/consultas/1');
  await expect(publicPage.getByTestId('consultation')).toContainText(title);
  await expect(publicPage.getByRole('button', { name: 'Votar Sí', exact: true })).toBeDisabled();
  await publicContext.close();
  await download(page); await expect(page.getByTestId('verified-content')).toContainText('Consultar prioridades');
  await choose(page, 6);
  await expect(page.getByTestId('voting-eligibility')).toContainText('Cuenta inelegible');
  await expect(page.getByRole('button', { name: 'Votar Sí', exact: true })).toBeDisabled();
  await approveTestAdmission(6); await choose(page, 6); await payMembership(page); await go(page, '/consultas/1');
  await choose(page, 6); await expect(page.getByTestId('voting-eligibility')).toContainText('Cuenta inelegible');
  await choose(page, 0);
  await page.evaluate(() => (window as unknown as { walletTest: { reject(): void } }).walletTest.reject());
  await page.getByRole('button', { name: 'Votar Sí', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar voto Sí', exact: true }).click();
  await expect(page.getByTestId('transaction')).toContainText('rechazada');
  await expect(page.getByTestId('votes-yes')).toHaveText('0');
  await rpc('anvil_setAutomine', [false]);
  try {
    await page.getByRole('button', { name: 'Votar Sí', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar voto Sí', exact: true }).click();
    await expect(page.getByTestId('transaction')).toContainText('pendiente de confirmación');
    await rpc('evm_mine'); await confirmed(page);
  } finally { await rpc('anvil_setAutomine', [true]); }
  await expect(page.getByTestId('voting-eligibility')).toContainText('Tu voto: Sí');
  await expect(page.getByRole('button', { name: 'Votar No', exact: true })).toBeDisabled();
  await choose(page, 3);
  await expect(page.getByTestId('voting-eligibility')).toContainText('Tu voto: No emitido');
  await page.evaluate(() => (window as unknown as { walletTest: { chain(s: string): void } }).walletTest.chain('0x1'));
  await expect(page.getByRole('alert')).toContainText('Red incorrecta');
  await expect(page.getByRole('button', { name: 'Votar No', exact: true })).toBeDisabled();
  await page.evaluate(() => (window as unknown as { walletTest: { chain(s: string): void } }).walletTest.chain('0x7a69'));
  await expect(page.getByRole('button', { name: 'Votar No', exact: true })).toBeEnabled();
  // Mined revert is distinct from a signature rejection and leaves counts unchanged.
  await page.evaluate(() => (window as unknown as { walletTest: { lowGas(): void } }).walletTest.lowGas());
  await page.getByRole('button', { name: 'Votar No', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar voto No', exact: true }).click();
  await expect(page.getByTestId('transaction')).toContainText('revertida');
  await page.getByRole('button', { name: 'Votar No', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar voto No', exact: true }).click(); await confirmed(page);
  await choose(page, 0);
  await propose(page, 'proposeRemoveMember', 'Dar de baja socio', { 'Cuenta de la acción': manifest.accounts.socioA }); await enact(page);
  await choose(page, 4);
  await expect(page.locator('.account-state')).toContainText('Cuenta externa');
  await expect(page.getByTestId('voting-eligibility')).toContainText('Elegible según el padrón histórico');
  await page.getByRole('button', { name: 'Votar Abstención', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar voto Abstención', exact: true }).click(); await confirmed(page);
  await approveTestAdmission(4); await refresh(page); await choose(page, 4); await payMembership(page); await go(page, '/consultas/1');
  await choose(page, 4); await expect(page.getByTestId('voting-eligibility')).toContainText('Tu voto: Abstención');
  await expect(page.getByRole('button', { name: 'Votar Sí', exact: true })).toBeDisabled();
  await choose(page, 5); await page.getByRole('button', { name: 'Votar Sí', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar voto Sí', exact: true }).click(); await confirmed(page);
  await expect(page.getByTestId('participation')).toContainText('4/6');
  await expect(consultation).toContainText('Parcial · sin resultado definitivo');
  await consultation.screenshot({ path: 'test-results/voting-open.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await consultation.screenshot({ path: 'test-results/voting-mobile.png' });
  const c = await read<{ closesAt: bigint }>('getConsultation', [1n]);
  await rpc('evm_setNextBlockTimestamp', [Number(c.closesAt)]); await rpc('evm_mine'); await refresh(page);
  await expect(consultation).toContainText('Cerrada · Orientación favorable');
  await expect(page.getByRole('button', { name: 'Votar Sí', exact: true })).toBeDisabled();
  await choose(page, 2); await expect(page.getByRole('button', { name: 'Votar Sí', exact: true })).toBeDisabled();
  await expect(page.getByTestId('voting-eligibility')).toContainText('Tu voto: No emitido');
  await choose(page, 3); await go(page, '/tesoreria'); await expect(page.getByRole('button', { name: 'Ejecutar pago', exact: true, includeHidden: true })).toBeDisabled(); await go(page, '/consultas/1');
  const after = await custody();
  expect(after[0]).toBe((before[0] as bigint) + 20000000n);
  expect(after[2]).toBe((before[2] as bigint) + 20000000n);
  expect(after.map((v, i) => i === 0 || i === 2 ? before[i] : v)).toEqual(before);
  await consultation.screenshot({ path: 'test-results/voting-closed.png' });
  const final = await read<Record<string, unknown>>('getConsultation', [1n]);
  const block = await client.getBlock();
  const logs = await client.getLogs({ address: module.address as Address, fromBlock: BigInt(manifest.deploymentBlock), toBlock: block.number });
  const receipts = await Promise.all([...new Set(logs.map(log => log.transactionHash))].map(hash => client.getTransactionReceipt({ hash })));
  await writeFile(new URL(`${process.env.DAFC_VOTING_EVIDENCE ?? '../../../docs/evidencia/propuestas/fichas/regresion'}/ui-report.json`, import.meta.url), JSON.stringify({ scenario: 'UI real Anvil; copia pública HTTPS local, certificado de desarrollo', consultation: final, result: await read<number>('result', [1n]), before, after: await custody(), custodyUnchanged: false, explicitMembershipFees: "20000000", block: block.number, blockHash: block.hash, address: module.address, logs, receipts }, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2) + '\n');
});

test('Metadatos en UI: indisponibilidad, integridad, esquema y HTML como texto', async ({ page }) => {
  await wallet(page); await page.goto('/consultas');
  const text = '<img src=x onerror="window.injection=true"><script>alert(1)</script>';
  const bytes = Buffer.from(JSON.stringify({ title, motivation: text, expectedResult: 'Orientación pública.' }));
  await open(page, title, bytes);
  await page.route(uri, route => route.fulfill({ status: 404, body: 'Missing' }));
  await download(page); await expect(page.getByRole('alert')).toContainText('no disponible');
  await page.unroute(uri); await page.route(uri, route => route.fulfill({ body: content }));
  await download(page); await expect(page.getByRole('alert')).toContainText('hash distinto');
  await page.unroute(uri); await page.route(uri, route => route.fulfill({ body: Buffer.alloc(16385, 65) }));
  await download(page); await expect(page.getByRole('alert')).toContainText('16 KiB');
  await page.unroute(uri); await page.route(uri, route => route.fulfill({ body: bytes }));
  await download(page); await expect(page.getByTestId('verified-content')).toContainText(text);
  await expect(page.getByTestId('verified-content').locator('img, script, a')).toHaveCount(0);
  await page.getByLabel('Verificar copia JSON local').setInputFiles({ name: 'copy.json', mimeType: 'application/json', buffer: bytes });
  await expect(page.getByTestId('verified-content')).toContainText(text);
});

test('Cierre sin quórum y operación de apertura vencida', async ({ page }) => {
  await wallet(page); await page.goto('/consultas'); await open(page);
  await choose(page, 0);
  await page.getByRole('button', { name: 'Votar Sí', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar voto Sí', exact: true }).click(); await confirmed(page);
  const c = await read<{ closesAt: bigint }>('getConsultation', [1n]);
  await rpc('evm_setNextBlockTimestamp', [Number(c.closesAt)]); await rpc('evm_mine'); await refresh(page);
  await expect(page.getByTestId('consultation')).toContainText('Sin quórum · sin conclusión');
  await go(page, '/consultas');
  await page.getByText('Proponer apertura al consejo', { exact: true }).click();
  const form = page.getByRole('form', { name: 'Abrir consulta no vinculante', exact: true });
  for (const [label, text] of Object.entries({ 'Título de consulta': title, 'URI pública HTTPS o IPFS': uri, 'Hash keccak256 del JSON': hash, 'Duración en días enteros': '3' })) await form.getByLabel(label, { exact: true }).fill(text);
  await form.getByLabel('Copia JSON para apertura (opcional)').setInputFiles({ name: 'opening.json', mimeType: 'application/json', buffer: content });
  await form.getByRole('button', { name: 'Proponer apertura', exact: true }).click(); await confirmed(page);
  const block = await client.getBlock();
  await rpc('evm_setNextBlockTimestamp', [Number(block.timestamp + 7n * 86400n)]); await rpc('evm_mine'); await refresh(page);
  await go(page, '/consejo');
  await page.getByLabel('Filtrar estado').selectOption('historial');
  await expect(page.getByTestId('operation').first()).toContainText('Vencida');
  await expect(page.getByTestId('operation').first().getByRole('button', { name: 'Aprobar acción', exact: true })).toBeDisabled();
});

for (const mode of ['empate', 'solo abstenciones'] as const) test(`Resultado sin conclusión: ${mode}`, async ({ page }) => {
  await wallet(page); await page.goto('/consultas'); await open(page);
  for (const [account, choice] of (mode === 'empate' ? [[0, 'Sí'], [3, 'No'], [4, 'Abstención']] : [[0, 'Abstención'], [3, 'Abstención'], [4, 'Abstención']]) as [number, string][]) {
    await choose(page, account); await page.getByRole('button', { name: `Votar ${choice}`, exact: true }).click(); await page.getByRole('button', { name: `Confirmar voto ${choice}`, exact: true }).click(); await confirmed(page);
  }
  const c = await read<{ closesAt: bigint }>('getConsultation', [1n]);
  await rpc('evm_setNextBlockTimestamp', [Number(c.closesAt)]); await rpc('evm_mine'); await refresh(page);
  await expect(page.getByTestId('consultation')).toContainText('Cerrada · Sin conclusión · empate o solo abstenciones');
  await expect(page.getByTestId('participation')).toContainText('3/6');
  await expect(page.getByTestId('participation')).toContainText('quórum requerido: 3 · alcanzado');
});
