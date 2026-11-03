import { test, expect, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { createPublicClient, createWalletClient, http, keccak256, parseEventLogs, type Address, type Hex } from 'viem';
import { foundry } from 'viem/chains';
import { loadSnapshot, proposalContext, contracts, type Operation } from '../src/lib/chain';
import { associateResponse, validateResponse, responseTiming, type ResponseContent } from '../src/features/voting/response';
import { inspectReference, parseReference, parameterFields, operationState, type OperationReference } from '../src/features/voting/operationReferences';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
import { go, wallet, choose, confirmed, enact } from './helpers';
const root = new URL('../../../', import.meta.url);
const report = JSON.parse(await readFile(new URL('deployments/responses-report.json', root), 'utf8')) as { copies: { path: string; uri: string; hash: Hex; content: ResponseContent }[] };
const raw = (value: unknown) => Buffer.from(JSON.stringify(value));
const verify = (value: unknown) => { const b = raw(value); return validateResponse(b, keccak256(b)); };
const client = createPublicClient({ chain: foundry, transport: http('http://127.0.0.1:18545') });
const rpc = (method: string, params: unknown[] = []) => client.request({ method: method as never, params: params as never });
let snapshot: Hex;
test.beforeEach(async () => { snapshot = await rpc('evm_snapshot') as Hex; });
test.afterEach(async () => { await rpc('evm_revert', [snapshot]); });
async function write(fn: string, args: unknown[], account = manifest.accounts.presidente) {
  const w = createWalletClient({ account: account as Address, chain: foundry, transport: http('http://127.0.0.1:18545') });
  return client.waitForTransactionReceipt({ hash: await w.writeContract({ ...contracts.ClubGovernance, functionName: fn, args }) });
}
async function operation(fn: string, args: unknown[]) {
  const r = await write(fn, args);
  return (parseEventLogs({ abi: contracts.ClubGovernance.abi, logs: r.logs, eventName: 'OperationProposed' })[0].args as { id: Hex }).id;
}
async function refresh(page: Page) { await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click(); await expect(page.getByRole('button', { name: 'Actualizar estado', exact: true })).toBeEnabled(); }
function reference(op: Operation): OperationReference {
  const parameters = Object.fromEntries(Object.keys(parameterFields(op.action)).map(key => {
    const source = op.action <= 3 ? op as unknown as Record<string, unknown> : op.parameters;
    return [key, typeof source[key] === 'boolean' ? source[key] : String(source[key])];
  }));
  return { context: proposalContext(), governance: contracts.ClubGovernance.address, operationId: op.id, action: op.action, parameters };
}

test('Esquema de respuesta estricto y asociaciones independientes de ancla/ficha', async () => {
  const good = report.copies[1].content;
  expect(verify(good).decision).toBe('accept'); expect(verify(report.copies[2].content).position).toBe('departs');
  for (const key of Object.keys(good)) { const changed = { ...good } as Record<string, unknown>; delete changed[key]; expect(() => verify(changed)).toThrow(); }
  for (const field of ['rationale', 'conflicts', 'decision', 'orientation', 'position', 'reviewAt', 'previousResponseId'] as const) expect(() => verify({ ...good, [field]: '' })).toThrow();
  expect(() => verify({ ...good, extra: true })).toThrow(); expect(() => verify({ ...good, schemaVersion: 2 })).toThrow();
  expect(() => verify({ ...good, reviewAt: '1' })).toThrow(); expect(() => verify({ ...good, previousResponseId: '01' })).toThrow();
  expect(() => verify({ ...good, rationale: 'é'.repeat(2049) })).toThrow(); expect(verify({ ...good, rationale: 'é'.repeat(2048) }).rationale).toHaveLength(2048);
  expect(() => verify({ ...good, conflicts: 'é'.repeat(513) })).toThrow();
  expect(() => verify({ ...report.copies[2].content, departureReason: null })).toThrow();
  expect(() => verify({ ...good, departureReason: 'not null' })).toThrow();
  expect(() => verify({ ...good, position: 'departs' })).toThrow();
  const b = raw(good); const duplicate = Buffer.from(b.toString().replace('"schemaVersion":1', '"schemaVersion":1,"schemaVersion":1'));
  expect(() => validateResponse(duplicate, keccak256(duplicate))).toThrow(/duplicada/);
  expect(() => validateResponse(Buffer.concat([b, Buffer.from('\n')]), keccak256(b))).toThrow(/hash/);
  expect(() => validateResponse(new Uint8Array([255]), keccak256(new Uint8Array([255])))).toThrow();
  const exact = Buffer.concat([b, Buffer.alloc(16384 - b.length, 32)]); expect(validateResponse(exact, keccak256(exact)).decision).toBe('accept');
  const over = Buffer.concat([exact, Buffer.from(' ')]); expect(() => validateResponse(over, keccak256(over))).toThrow(/16 KiB/);
  const data = await loadSnapshot(); const c = data.consultations[0]; const anchor = data.responses[1].parameters;
  const sheet = JSON.parse(await readFile(new URL(`deployments/content/${JSON.parse(await readFile(new URL('deployments/content/proposals/demo-index.json', root), 'utf8'))['equipment-v1'].path}`, root), 'utf8'));
  expect(associateResponse(good, anchor, c, sheet, proposalContext())).toBe(true);
  expect(associateResponse(good, anchor, c, undefined, proposalContext())).toBe(false);
  expect(() => associateResponse({ ...good, proposal: { ...good.proposal, version: 2 } }, anchor, c, sheet, proposalContext())).toThrow(/versión/);
  expect(() => associateResponse({ ...good, consultation: { ...good.consultation, id: '2' } }, anchor, c, sheet, proposalContext())).toThrow();
  for (const changed of [{ ...anchor, decision: 2 }, { ...anchor, voting: manifest.accounts.socioA }, { ...anchor, reviewAt: 1n }, { ...anchor, previousResponseId: 0n }]) expect(() => associateResponse(good, changed, c, sheet, proposalContext())).toThrow();
});

test('Referencias completas 0–17 y estados efectivos con operaciones reales', async () => {
  await operation('proposeRemoveMember', [manifest.accounts.socioB]);
  let data = await loadSnapshot();
  expect(data.operations.some(o => o.action === 0)).toBe(false);
  // Bootstrap references remain parseable; the paid demo has no manual admissions.
  expect(parseReference({ ...reference(data.operations.find(o => o.action === 1)!), action: 0 }).action).toBe(0);
  for (const action of [1, 6, 10, 14, 17]) {
    const op = data.operations.find(o => o.action === action)!;
    const ref = reference(op); expect(parseReference(ref).action).toBe(action);
    expect(inspectReference(ref, proposalContext(), data).integrity).toBe('Referencia verificada');
    for (const key of Object.keys(ref.parameters)) {
      const wrong = structuredClone(ref); wrong.parameters[key] = typeof wrong.parameters[key] === 'boolean' ? !wrong.parameters[key] : `${wrong.parameters[key]}0`;
      expect(inspectReference(wrong, proposalContext(), data).integrity).toContain('Discrepancia');
      delete wrong.parameters[key]; expect(() => parseReference(wrong)).toThrow();
    }
  }
  const executed = reference(data.operations.find(o => o.id.toLowerCase() === report.copies[1].content.operations[0].operationId.toLowerCase())!);
  expect(inspectReference(executed, proposalContext(), data).state).toBe('Ejecutada');
  const wrong = structuredClone(executed); wrong.context.deploymentBlockHash = keccak256(raw('other'));
  expect(inspectReference(wrong, proposalContext(), data).integrity).toContain('otra instancia');
  expect(inspectReference({ ...executed, operationId: keccak256(raw('missing')) }, proposalContext(), data).integrity).toContain('inexistente');
  expect(inspectReference({ ...executed, action: 7 }, proposalContext(), data).integrity).toContain('acción distinta');
  expect(() => parseReference({ ...executed, action: 18 })).toThrow();
  expect(() => verify({ ...report.copies[1].content, operations: [executed, executed] })).toThrow(/duplicada/);
  const eight = Array.from({ length: 8 }, (_, i) => ({ ...executed, operationId: keccak256(raw(i)) }));
  expect(verify({ ...report.copies[1].content, operations: eight }).operations).toHaveLength(8);
  expect(() => verify({ ...report.copies[1].content, operations: [...eight, executed] })).toThrow(/ocho/);
  const id = await operation('proposeAllocateBudget', [manifest.categories!.Equipamiento, 1n]);
  data = await loadSnapshot(); const op = data.operations.find(o => o.id === id)!;
  expect(operationState(op, data)).toContain('Pendiente');
  await write('approve', [id]); await write('approve', [id], manifest.accounts.secretario);
  data = await loadSnapshot(); expect(operationState(data.operations.find(o => o.id === id)!, data)).toContain('Lista');
  expect(operationState({ ...data.operations.find(o => o.id === id)!, effectiveApprovals: 0 }, data)).toContain('cuotas');
  const threshold = await operation('proposeSetThreshold', [3]); await write('approve', [threshold]); await write('approve', [threshold], manifest.accounts.secretario); await write('execute', [threshold]);
  data = await loadSnapshot(); expect(operationState(data.operations.find(o => o.id === id)!, data)).toBe('Invalidada');
  expect(inspectReference(executed, proposalContext(), data).state).toBe('Ejecutada');
  await rpc('evm_increaseTime', [604800]); await rpc('evm_mine'); data = await loadSnapshot();
  expect(operationState(data.operations.find(o => o.id === id)!, data)).toContain('también expirada');
  // Same-version expiration is checked at equality before readiness.
  expect(operationState({ ...op, version: data.version }, { ...data, timestamp: op.expiresAt })).toBe('Expirada');
});

test('Lectura pública: historial, apartamiento, referencia ejecutada e integridad fallida', async ({ page }) => {
  await page.goto('/consultas/3'); await expect(page.getByTestId('responses')).toContainText('Diferida');
  await page.getByRole('button', { name: 'Verificar respuesta y ficha' }).click();
  await expect(page.getByTestId('response-content')).toContainText('Sin quórum');
  await page.getByTestId('responses').screenshot({ path: 'test-results/responses-deferred.png' });
  await page.getByLabel('Consulta a examinar').selectOption('2'); await page.getByRole('button', { name: 'Verificar respuesta y ficha' }).click();
  await expect(page.getByTestId('response-content')).toContainText('Apartamiento justificado');
  await page.getByLabel('Consulta a examinar').selectOption('1');
  await expect(page.getByTestId('council-response')).toHaveCount(2);
  const latest = page.getByTestId('council-response').last();
  await latest.getByRole('button', { name: 'Verificar respuesta y ficha' }).click();
  await expect(page.getByTestId('operation-reference')).toContainText('Referencia verificada · Ejecutada');
  await page.getByTestId('responses').screenshot({ path: 'test-results/responses-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId('responses').screenshot({ path: 'test-results/responses-mobile.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const copy = report.copies[1];
  await page.route(copy.uri, route => route.fulfill({ body: Buffer.from('altered') }));
  await latest.getByRole('button', { name: 'Verificar respuesta y ficha' }).click();
  await expect(latest.getByRole('alert')).toContainText('Justificación no verificable');
  await expect(latest).toContainText('Ancla institucional registrada por umbral');
  await expect(page.getByTestId('operation-reference')).toHaveCount(0);
  await page.unroute(copy.uri);
  await latest.getByLabel('Copia JSON de respuesta').setInputFiles(new URL(`deployments/content/${copy.path}`, root).pathname);
  await expect(page.getByTestId('operation-reference')).toContainText('Referencia verificada');
  const catalog = JSON.parse(await readFile(new URL('deployments/content/proposals/demo-index.json', root), 'utf8'));
  await page.route(catalog['equipment-v1'].uri, route => route.fulfill({ status: 503, body: 'unavailable' }));
  await latest.getByRole('button', { name: 'Verificar respuesta y ficha' }).click();
  await expect(latest.getByRole('alert')).toContainText('Ficha/versión no verificable');
  await expect(page.getByTestId('operation-reference')).toContainText('Declarada');
  await expect(latest).toContainText('Ancla institucional registrada por umbral');
});

test('Propuesta UI, dos aprobaciones explícitas, ejecución pública y cambios cuenta/red', async ({ page }) => {
  await wallet(page); await page.goto('/consultas'); await choose(page, 3);
  await page.getByLabel('Consulta a examinar').selectOption('1');
  await page.getByText('Proponer respuesta institucional', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Proponer respuesta', exact: true, includeHidden: true })).toBeDisabled();
  const c = structuredClone(report.copies[1].content); c.previousResponseId = '2'; c.operations = []; c.decision = 'reject'; c.position = 'departs'; c.departureReason = 'Se posterga la solicitud por prioridades organizativas genéricas.'; c.rationale = 'Nueva justificación pública aprobada por el cauce normal.';
  const content = raw(c); const uri = `https://127.0.0.1:${process.env.DAFC_CONTENT_PORT ?? '19443'}/responses/test-correction.json`;
  let served = content;
  await page.route(uri, route => route.fulfill({ contentType: 'application/json', body: served }));
  await choose(page, 0); await page.getByLabel('Consulta a examinar').selectOption('1'); await page.getByText('Proponer respuesta institucional', { exact: true }).click();
  await page.getByLabel('URI pública de justificación', { exact: true }).fill(uri);
  await page.getByLabel('JSON de justificación para proponer').setInputFiles({ name: 'response.json', mimeType: 'application/json', buffer: content });
  const before = await loadSnapshot();
  await page.getByRole('button', { name: 'Proponer respuesta', exact: true }).click(); await confirmed(page);
  await go(page, '/consejo');
  await expect(page.getByTestId('operation').first()).toContainText('0/2 aprobaciones');
  await go(page, '/consultas'); await page.getByLabel('Consulta a examinar').selectOption('1');
  await expect(page.getByTestId('council-response')).toHaveCount(2);
  await go(page, '/consejo');
  served = Buffer.from('altered after proposal');
  await page.getByTestId('operation').first().getByRole('button', { name: 'Aprobar acción', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Contenido no verificable');
  expect((await loadSnapshot()).operations.at(-1)!.approvals).toBe(0);
  served = content;
  await enact(page);
  await page.getByLabel('Consulta a examinar').selectOption('1');
  await expect(page.getByTestId('council-response')).toHaveCount(3);
  await page.getByTestId('council-response').last().getByRole('button', { name: 'Verificar respuesta y ficha' }).click();
  await expect(page.getByTestId('response-content')).toContainText(c.rationale);
  const after = await loadSnapshot(); expect(after.treasury).toEqual(before.treasury); expect(after.campaigns).toEqual(before.campaigns);
  await page.evaluate(() => (window as unknown as { walletTest: { chain(s: string): void } }).walletTest.chain('0x1'));
  await expect(page.getByRole('button', { name: 'Proponer respuesta', exact: true, includeHidden: true })).toBeDisabled();
  await page.evaluate(() => (window as unknown as { walletTest: { chain(s: string): void } }).walletTest.chain('0x7a69'));
  await choose(page, 4); await expect(page.getByRole('button', { name: 'Proponer respuesta', exact: true, includeHidden: true })).toBeDisabled();
  await writeFile(new URL(`${process.env.DAFC_RESPONSES_EVIDENCE ?? 'docs/evidencia/ui/fase-17'}/ui-report.json`, root), JSON.stringify({ realResponses: after.responses, before: before.treasury, after: after.treasury, custodiasConservadas: true }, (_, v) => typeof v === 'bigint' ? String(v) : v, 2));
});

test('Reloj de bloque: silencio exacto/+1, diferimiento y fechas heredadas', async ({ page }) => {
  const data = await loadSnapshot(); const c = data.consultations[0]; const due = c.closesAt + 604800n;
  expect(responseTiming(c, [], due).initial).toBe('Respuesta pendiente en plazo');
  expect(responseTiming(c, [], due + 1n).initial).toBe('Respuesta vencida');
  const deferred = data.responses.at(-1)!;
  expect(responseTiming(data.consultations[2], [deferred], deferred.parameters.reviewAt).review).toBe('Revisión pendiente');
  expect(responseTiming(data.consultations[2], [deferred], deferred.parameters.reviewAt + 1n).review).toBe('Revisión vencida');
  await page.goto('/consultas/3');
  await rpc('evm_setNextBlockTimestamp', [Number(deferred.parameters.reviewAt + 1n)]); await rpc('evm_mine'); await refresh(page);
  await expect(page.getByTestId('response-timing')).toContainText('Revisión vencida');
  expect((await loadSnapshot()).responses).toHaveLength(4);
  // Create a real fourth consultation with no institutional response, preserving cooldown.
  const catalog = JSON.parse(await readFile(new URL('deployments/content/proposals/demo-index.json', root), 'utf8')); const copy = catalog['calendar-v1'];
  const id = await operation('proposeOpenConsultation', [copy.title, copy.uri, copy.hash, 3]); await write('approve', [id]); await write('approve', [id], manifest.accounts.secretario); await write('execute', [id]);
  let state = await loadSnapshot(); const absent = state.consultations.at(-1)!;
  await rpc('evm_setNextBlockTimestamp', [Number(absent.closesAt + 604800n)]); await rpc('evm_mine'); await refresh(page); await page.getByLabel('Consulta a examinar').selectOption('4');
  await expect(page.getByTestId('response-timing')).toContainText('Respuesta pendiente en plazo');
  await rpc('evm_setNextBlockTimestamp', [Number(absent.closesAt + 604801n)]); await rpc('evm_mine'); await refresh(page);
  await expect(page.getByTestId('response-timing')).toContainText('Respuesta vencida');
  state = await loadSnapshot(); expect(state.responses).toHaveLength(4); expect(state.treasury).toEqual(data.treasury);
});
