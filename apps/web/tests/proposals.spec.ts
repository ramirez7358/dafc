import { test, expect, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { createPublicClient, createWalletClient, http, keccak256, parseEventLogs, type Abi, type Address, type Hex } from 'viem';
import { foundry } from 'viem/chains';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
import { validateMetadata, openingParameters, downloadMetadata } from '../src/features/voting/metadata';
import { assertContext, parseProposal, proposalHistory, strictJson, type Proposal } from '../src/features/voting/proposal';
import { inspectProposal, loadSnapshot, client as appClient } from '../src/lib/chain';
import { go, wallet, choose, confirmed, enact, propose } from './helpers';

type Copy = { path: string; uri: string; hash: Hex; title: string };
const root = new URL('../../../', import.meta.url);
const catalog = JSON.parse(await readFile(new URL('deployments/content/proposals/demo-index.json', root), 'utf8')) as Record<string, Copy>;
const copyBytes = (copy: Copy) => readFile(new URL(`deployments/content/${copy.path}`, root));
const equipmentBytes = await copyBytes(catalog['equipment-v1']);
const equipment = JSON.parse(equipmentBytes.toString()) as Proposal;
const calendarBytes = await copyBytes(catalog['calendar-v1']);
const calendar = JSON.parse(calendarBytes.toString()) as Proposal;
const v2Bytes = await copyBytes(catalog['equipment-v2']);
const v2 = JSON.parse(v2Bytes.toString()) as Proposal;
const client = createPublicClient({ chain: foundry, transport: http('http://127.0.0.1:18545') });
const modules = manifest.contracts as unknown as Record<string, { address: Address; abi: Abi }>;
const rpc = (method: string, params: unknown[] = []) => client.request({ method: method as never, params: params as never });
let snapshot: Hex;
test.beforeEach(async () => { snapshot = await rpc('evm_snapshot') as Hex; });
test.afterEach(async () => { await rpc('evm_revert', [snapshot]); });
const bytes = (value: unknown) => Buffer.from(JSON.stringify(value));
const verify = (value: unknown) => { const raw = bytes(value); return validateMetadata(raw, (value as Proposal).title, keccak256(raw)); };
const rawVerify = (raw: Uint8Array) => validateMetadata(raw, equipment.title, keccak256(raw));
async function refresh(page: Page) { await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click(); await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true })).toBeEnabled(); }
async function open(page: Page, copy: Copy) {
  await choose(page, 0);
  await go(page, '/consultas');
  const details = page.locator('#consultas > details').filter({ has: page.getByText('Proponer apertura al consejo', { exact: true }) });
  if (!await details.evaluate(e => (e as HTMLDetailsElement).open)) await details.locator('summary').click();
  const form = page.getByRole('form', { name: 'Abrir consulta no vinculante', exact: true });
  for (const [name, text] of Object.entries({ 'Título de consulta': copy.title, 'URI pública HTTPS o IPFS': copy.uri, 'Hash keccak256 del JSON': copy.hash, 'Duración en días enteros': '3' })) await form.getByLabel(name, { exact: true }).fill(text);
  await form.getByRole('button', { name: 'Proponer apertura', exact: true }).click(); await confirmed(page);
  await go(page, '/consejo');
  await expect(page.getByTestId('operation').first()).toContainText('0/2 aprobaciones');
  await enact(page);
  const last = await page.getByLabel('Consulta a examinar').locator('option').last().getAttribute('value');
  await page.getByLabel('Consulta a examinar').selectOption(last!);
  await expect(page.getByTestId('consultation')).toContainText(copy.title);
}
async function download(page: Page) { await page.getByRole('button', { name: 'Descargar y verificar contenido', exact: true }).click(); }
async function write(fn: string, args: unknown[], account = manifest.accounts.presidente) {
  const wallet = createWalletClient({ account: account as Address, chain: foundry, transport: http('http://127.0.0.1:18545') });
  return client.waitForTransactionReceipt({ hash: await wallet.writeContract({ ...modules.ClubGovernance, functionName: fn, args }) });
}
async function rawOpen(raw: Uint8Array, title = equipment.title, uri = catalog['equipment-v1'].uri) {
  // Direct calls deliberately bypass frontend schema rules; the contract commits bytes only.
  const receipt = await write('proposeOpenConsultation', [title, uri, keccak256(raw), 3]);
  const logs = parseEventLogs({ abi: modules.ClubGovernance.abi, logs: receipt.logs, eventName: 'OperationProposed' });
  const id = (logs[0].args as { id: Hex }).id;
  await write('approve', [id]); await write('approve', [id], manifest.accounts.secretario);
  await write('execute', [id], manifest.accounts.desplegador);
}
async function nextDay() { await rpc('evm_increaseTime', [86400]); await rpc('evm_mine'); }
async function custody() {
  const read = (name: string, functionName: string, args: unknown[] = []) => client.readContract({ ...modules[name], functionName, args });
  return Promise.all([read('MockToken', 'balanceOf', [modules.ClubTreasury.address]), read('MockToken', 'balanceOf', [modules.CommunityProjects.address]), read('ClubTreasury', 'totalReserved'), read('ClubTreasury', 'accountedFunds'), read('CommunityProjects', 'totalObligations'), read('ClubGovernance', 'councilVersion')]);
}

test('Ficha estricta: límites, campos, UTF-8, duplicados anidados e importes uint256', async () => {
  expect(verify(calendar).schemaVersion).toBe(1); expect(verify(equipment).schemaVersion).toBe(1); expect(verify(v2).schemaVersion).toBe(1);
  expect(validateMetadata(equipmentBytes, equipment.title, `0x${catalog['equipment-v1'].hash.slice(2).toUpperCase()}`).schemaVersion).toBe(1);
  const invalid = (change: (p: Proposal) => void) => { const p = structuredClone(equipment); change(p); expect(() => verify(p)).toThrow(); };
  for (const amount of ['0', '-1', '+1', '01', '1.2', '1e6', ' 1', String(2n ** 256n)]) invalid(p => { p.spending!.amount = amount; });
  expect(verify({ ...equipment, spending: { ...equipment.spending, amount: String(2n ** 256n - 1n) } }).schemaVersion).toBe(1);
  for (const value of [120, null, 1.2]) expect(() => verify({ ...equipment, spending: { ...equipment.spending, amount: value } })).toThrow();
  for (const key of Object.keys(equipment)) { const p = { ...equipment } as Record<string, unknown>; delete p[key]; expect(() => verify(p)).toThrow(); }
  invalid(p => { p.title = 'é'.repeat(61); }); expect(verify({ ...equipment, title: 'é'.repeat(60) }).title).toBe('é'.repeat(60));
  for (const key of ['motivation', 'objective', 'expectedResult'] as const) { invalid(p => { p[key] = 'é'.repeat(1025); }); expect(verify({ ...equipment, [key]: 'é'.repeat(1024) }).schemaVersion).toBe(1); }
  invalid(p => { p.authorship = 'é'.repeat(61); }); invalid(p => { p.risks = []; }); invalid(p => { p.risks = Array(6).fill('x'); }); invalid(p => { p.successCriteria = ['é'.repeat(513)]; });
  invalid(p => { p.alternatives[0].id = 'other'; }); invalid(p => { p.alternatives[1].id = 'status-quo'; }); invalid(p => { p.alternatives[1].description = 'x'.repeat(1025); });
  invalid(p => { p.alternatives.push(...Array(4).fill({ id: 'x', description: 'x' })); });
  invalid(p => { p.version = 0; }); invalid(p => { p.version = 4294967296; }); invalid(p => { p.version = 1.5; }); invalid(p => { p.version = 2; });
  invalid(p => { p.proposalId = `0x${'0'.repeat(64)}`; }); invalid(p => { p.spending!.decimals = 18; });
  invalid(p => { p.spending!.budgetReference.remainingBudget = '-1'; });
  expect(() => verify({ ...equipment, extra: 'x' })).toThrow(); expect(() => verify({ ...equipment, schemaVersion: 99 })).toThrow(/schemaVersion/);
  expect(() => verify({ ...equipment, schemaVersion: undefined })).toThrow();
  expect(() => verify({ ...equipment, alternatives: [{ ...equipment.alternatives[0], extra: 1 }, equipment.alternatives[1]] })).toThrow();
  const duplicate = equipmentBytes.toString().replace('"decimals": 6', '"decimals": 6, "deci\\u006dals": 6');
  expect(() => rawVerify(Buffer.from(duplicate))).toThrow(/duplicada/);
  expect(() => strictJson('{"x":{"a":1,"a":2}}')).toThrow(/duplicada/);
  expect(() => strictJson('['.repeat(66) + '0' + ']'.repeat(66))).toThrow(/anidado/);
  expect(() => strictJson('{"a":1,}')).toThrow(); expect(() => rawVerify(new Uint8Array([255]))).toThrow();
  const exact = Buffer.concat([equipmentBytes, Buffer.alloc(16384 - equipmentBytes.length, 32)]);
  expect(rawVerify(exact).schemaVersion).toBe(1); expect(() => rawVerify(Buffer.concat([exact, Buffer.from(' ')]))).toThrow(/16 KiB/);
  expect(() => validateMetadata(Buffer.concat([equipmentBytes, Buffer.from('\n')]), equipment.title, catalog['equipment-v1'].hash)).toThrow(/hash distinto/);
  expect(() => openingParameters('é'.repeat(61), catalog['equipment-v1'].uri, catalog['equipment-v1'].hash, '3')).toThrow();
  const prefix = 'https://example.org/'; const uri = prefix + 'é'.repeat(118);
  expect(new TextEncoder().encode(uri).length).toBe(256);
  expect(openingParameters(equipment.title, uri, catalog['equipment-v1'].hash, '3')[1]).toBe(uri);
  expect(() => openingParameters(equipment.title, uri + 'x', catalog['equipment-v1'].hash, '3')).toThrow(/256 bytes/);
  expect(() => openingParameters(equipment.title, 'https://example.org/#', catalog['equipment-v1'].hash, '3')).toThrow(/inválida/);
  expect(parseProposal(equipment).spending!.amount).toBe('120000000');
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (_url, init) => {
      expect(init).toMatchObject({ redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
      return new Response(equipmentBytes);
    };
    expect((await downloadMetadata(catalog['equipment-v1'].uri, equipment.title, catalog['equipment-v1'].hash)).schemaVersion).toBe(1);
    globalThis.fetch = async (_url, init) => new Promise((_resolve, reject) => {
      init!.signal!.addEventListener('abort', () => reject(Error('timeout abortado')), { once: true });
    });
    await expect(downloadMetadata(catalog['equipment-v1'].uri, equipment.title, catalog['equipment-v1'].hash)).rejects.toThrow(/timeout abortado/);
  } finally { globalThis.fetch = original; }
});

test('Asociación, historial y captura: otra instancia, discrepancias y RPC sin historia', async () => {
  const data = await loadSnapshot();
  expect(await inspectProposal(equipment, data)).toMatchObject({ identity: true, historical: 'Captura presupuestaria contrastada al bloque declarado.' });
  for (const field of Object.keys(equipment.context) as (keyof Proposal['context'])[]) {
    const p = structuredClone(equipment); p.context[field] = field === 'chainId' ? '1' : field === 'deploymentBlock' ? '999999' : `0x${'99'.repeat(field.includes('Hash') ? 32 : 20)}`;
    expect(() => assertContext(p, equipment.context)).toThrow(/otra instancia/);
  }
  for (const field of ['token', 'category'] as const) {
    const p = structuredClone(equipment); p.spending![field] = `0x${'99'.repeat(field === 'token' ? 20 : 32)}`;
    expect((await inspectProposal(p, data)).identity).toBe(false);
  }
  const otherTreasury = structuredClone(equipment); otherTreasury.spending!.budgetReference.treasury = manifest.accounts.aportanteA;
  expect((await inspectProposal(otherTreasury, data)).identity).toBe(false);
  const wrongBlock = structuredClone(equipment); wrongBlock.spending!.budgetReference.blockHash = `0x${'99'.repeat(32)}`;
  expect((await inspectProposal(wrongBlock, data)).historical).toContain('hash de bloque distinto');
  const wrongRemaining = structuredClone(equipment); wrongRemaining.spending!.budgetReference.remainingBudget = '0';
  expect((await inspectProposal(wrongRemaining, data)).historical).toContain('discrepancia');
  const getBlock = appClient.getBlock;
  try { appClient.getBlock = async () => { throw Error('No archive'); }; expect((await inspectProposal(equipment, data)).historical).toContain('no verificable'); }
  finally { appClient.getBlock = getBlock; }
  const first = { proposal: equipment, hash: catalog['equipment-v1'].hash, consultationId: '1' };
  const second = { proposal: v2, hash: catalog['equipment-v2'].hash, consultationId: '2' };
  expect(proposalHistory(second, [second]).complete).toBe(false);
  expect(proposalHistory(second, [second, first]).complete).toBe(true);
  expect(proposalHistory(second, [second, { ...first, hash: second.hash }]).complete).toBe(false);
  expect(proposalHistory(first, [first, { ...first, hash: second.hash }]).collisions).toHaveLength(1);
  expect(proposalHistory(first, [first, { ...first, consultationId: '3' }]).family).toHaveLength(2);
  const before = await client.getBlockNumber({ cacheTime: 0 });
  await expect(client.readContract({ ...modules.ClubVoting, functionName: 'getConsultation', args: [999n] })).rejects.toThrow();
  expect(await client.getBlockNumber({ cacheTime: 0 })).toBe(before);
});

test('Fichas reales multicuenta: versiones conservadas, lectura pública, gasto declarado y voto', async ({ page, browser }) => {
  test.setTimeout(360000);
  await wallet(page); await page.goto('/consultas'); await choose(page, 3);
  await page.getByText('Proponer apertura al consejo', { exact: true }).click(); await expect(page.getByRole('button', { name: 'Proponer apertura', exact: true })).toBeDisabled();
  const before = await custody();
  const startingBlock = await client.getBlockNumber({ cacheTime: 0 });
  await open(page, catalog['equipment-v1']);
  expect(await custody()).toEqual(before);
  await download(page);
  await expect(page.getByTestId('proposal-sheet')).toContainText('Mantener situación actual');
  await expect(page.getByTestId('proposal-budget')).toContainText('contrastada');
  await expect(page.getByTestId('proposal-sheet')).toContainText('120 mock');
  await page.getByTestId('proposal-sheet').screenshot({ path: 'test-results/proposal-desktop.png', style: '.transaction { visibility: hidden; }' });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByTestId('proposal-sheet').screenshot({ path: 'test-results/proposal-mobile.png', style: '.transaction { visibility: hidden; }' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await choose(page, 3); await download(page); await page.getByRole('button', { name: 'Votar Sí', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar voto Sí', exact: true }).click(); await confirmed(page);
  await expect(page.getByRole('button', { name: 'Votar No', exact: true })).toBeDisabled();
  expect(await custody()).toEqual(before);
  // An independent public context loads the actual HTTPS bytes, not a test-intercepted copy.
  const context = await browser.newContext({ ignoreHTTPSErrors: true }); const publicPage = await context.newPage(); await publicPage.goto('/consultas/1'); await download(publicPage);
  await expect(publicPage.getByTestId('proposal-sheet')).toContainText('120 mock');
  await expect(publicPage.getByRole('button', { name: 'Votar Sí', exact: true })).toBeDisabled();
  await context.close();
  await choose(page, 0); await propose(page, 'proposeReleaseBudget', 'Liberar presupuesto', { 'Importe de la acción': '100' }, 'Equipamiento'); await enact(page);
  await download(page);
  await expect(page.getByTestId('proposal-budget')).toContainText('Difiere de la captura declarada');
  await expect(page.getByTestId('proposal-budget')).toContainText('Presupuesto actual insuficiente');
  await expect(page.getByTestId('proposal-budget')).toContainText('contrastada al bloque declarado');
  const afterBudget = await custody();
  await nextDay(); await refresh(page); await open(page, catalog['equipment-v2']); await page.reload(); await download(page);
  await expect(page.getByTestId('proposal-history')).toContainText('Historial no verificado');
  await page.getByLabel('Contrastar copia de versión anterior (sin descarga externa)').setInputFiles({ name: 'v1.json', mimeType: 'application/json', buffer: equipmentBytes });
  await expect(page.getByTestId('proposal-history')).toContainText('Cadena de versiones contrastada');
  await expect(page.getByTestId('proposal-sheet')).toContainText('150 mock');
  await page.getByLabel('Consulta a examinar').selectOption('1'); await download(page);
  await expect(page.getByTestId('proposal-sheet')).toContainText('120 mock');
  expect(await copyBytes(catalog['equipment-v1'])).toEqual(equipmentBytes);
  await nextDay(); await refresh(page); await open(page, catalog['calendar-v1']); await download(page);
  await expect(page.getByTestId('proposal-sheet')).toContainText('Sin gasto solicitado (spending=null)');
  expect(await custody()).toEqual(afterBudget);
  const consultations = await Promise.all([1n, 2n, 3n].map(id => client.readContract({ ...modules.ClubVoting, functionName: 'getConsultation', args: [id] })));
  const block = await client.getBlock();
  const logs = await client.getLogs({ address: [modules.ClubGovernance.address, modules.ClubVoting.address, modules.ClubTreasury.address], fromBlock: startingBlock + 1n, toBlock: block.number });
  const receipts = await Promise.all([...new Set(logs.map(l => l.transactionHash))].map(hash => client.getTransactionReceipt({ hash })));
  await writeFile(new URL(`${process.env.DAFC_PROPOSALS_EVIDENCE ?? 'docs/evidencia/propuestas/fichas'}/ui-report.json`, root), JSON.stringify({ catalog, consultations, logs, receipts, block: block.number, blockHash: block.hash, before, afterOpeningAndVoteUnchanged: true, afterExplicitBudgetRelease: afterBudget, afterAllSheets: await custody(), note: 'La liberación presupuestaria fue una operación independiente, aprobada por umbral.' }, (_, v) => typeof v === 'bigint' ? String(v) : v, 2) + '\n');
});

test('UI conserva anclas ante ficha inválida, contexto ajeno, colisión y sustitución', async ({ page }) => {
  test.setTimeout(240000);
  const changed = { ...equipment, objective: '<img src=x onerror="window.injection=true">https://example.org/no-download' };
  const changedBytes = bytes(changed);
  await rawOpen(equipmentBytes); await nextDay(); await rawOpen(changedBytes);
  await page.goto('/consultas/2');
  const requests: string[] = []; page.on('request', r => requests.push(r.url()));
  await page.route(catalog['equipment-v1'].uri, route => route.fulfill({ body: changedBytes }));
  await download(page); await expect(page.getByTestId('proposal-sheet')).toContainText(changed.objective);
  await expect(page.getByTestId('proposal-sheet').locator('img,a,script')).toHaveCount(0);
  expect(requests.some(u => u.includes('example.org/no-download'))).toBe(false);
  await page.getByLabel('Consulta a examinar').selectOption('1'); await download(page);
  await expect(page.getByRole('alert')).toContainText('hash distinto');
  await expect(page.getByTestId('consultation')).toContainText(catalog['equipment-v1'].hash);
  await page.getByLabel('Verificar copia JSON local', { exact: true }).setInputFiles({ name: 'v1.json', mimeType: 'application/json', buffer: equipmentBytes });
  await expect(page.getByRole('alert')).toContainText('Colisión editorial');
  await expect(page.getByRole('alert')).toContainText(keccak256(changedBytes));
  const foreign = { ...calendar, context: { ...calendar.context, deploymentBlockHash: `0x${'99'.repeat(32)}` } };
  await nextDay(); await rawOpen(bytes(foreign), foreign.title); await refresh(page); await page.getByLabel('Consulta a examinar').selectOption('3');
  await page.getByLabel('Verificar copia JSON local', { exact: true }).setInputFiles({ name: 'foreign.json', mimeType: 'application/json', buffer: bytes(foreign) });
  await expect(page.getByRole('alert')).toContainText('otra instancia'); await expect(page.getByTestId('proposal-sheet')).toHaveCount(0);
  const unknown = { ...equipment, schemaVersion: 99 };
  await nextDay(); await rawOpen(bytes(unknown)); await refresh(page); await page.getByLabel('Consulta a examinar').selectOption('4');
  await page.getByLabel('Verificar copia JSON local', { exact: true }).setInputFiles({ name: 'unknown.json', mimeType: 'application/json', buffer: bytes(unknown) });
  await expect(page.getByRole('alert')).toContainText('schemaVersion desconocida');
  await expect(page.getByTestId('consultation')).toContainText('Padrón histórico: 6');
});

test('Apertura verifica copia exacta antes de solicitar firma', async ({ page }) => {
  await wallet(page); await page.goto('/consultas'); await choose(page, 0); await page.getByText('Proponer apertura al consejo', { exact: true }).click();
  const form = page.getByRole('form', { name: 'Abrir consulta no vinculante', exact: true });
  for (const [name, text] of Object.entries({ 'Título de consulta': calendar.title, 'URI pública HTTPS o IPFS': catalog['calendar-v1'].uri, 'Hash keccak256 del JSON': catalog['calendar-v1'].hash })) await form.getByLabel(name, { exact: true }).fill(text);
  const before = await client.getBlockNumber({ cacheTime: 0 });
  const draftDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar plantilla de ficha (borrador)', exact: true }).click();
  const draft = await draftDownload;
  const localDraft = JSON.parse(await readFile((await draft.path())!, 'utf8')) as Proposal;
  assertContext(parseProposal(localDraft), calendar.context);
  expect(localDraft.spending).toBeNull();
  await form.getByLabel('Copia JSON para apertura (opcional)').setInputFiles({ name: 'changed.json', mimeType: 'application/json', buffer: Buffer.concat([calendarBytes, Buffer.from('\n')]) });
  await form.getByRole('button', { name: 'Proponer apertura', exact: true }).click();
  await expect(form.getByRole('alert')).toContainText('hash distinto');
  expect(await client.getBlockNumber({ cacheTime: 0 })).toBe(before);
  await expect(page.getByTestId('transaction')).toHaveCount(0);
  await expect(page.getByTestId('consultation')).toHaveCount(0);
});
