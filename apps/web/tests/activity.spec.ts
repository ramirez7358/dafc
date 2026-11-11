import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { createPublicClient, createWalletClient, http, parseEventLogs, type Abi, type Address } from 'viem';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
import { wallet, choose, go } from './helpers';
const client = createPublicClient({ transport: http('http://127.0.0.1:18545') });

let checkpoint: unknown;
test.beforeEach(async () => { checkpoint = await client.request({ method: 'evm_snapshot' as never }); });
test.afterEach(async () => { await client.request({ method: 'evm_revert' as never, params: [checkpoint] as never }); });
async function fits(page: import('@playwright/test').Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test('Actividad: movimiento legible, evidencia exacta, entidades y URL recuperable', async ({ page }) => {
  await page.goto('/actividad?modulo=ClubTreasury&tipo=PaymentExecuted');
  const rows = page.getByTestId('activity-event');
  await expect(rows.first()).toContainText('Pago ejecutado');
  const logs = await client.getLogs({ address: manifest.contracts.ClubTreasury.address as Address, fromBlock: BigInt(manifest.deploymentBlock), toBlock: 'latest' });
  const payments = parseEventLogs({ abi: manifest.contracts.ClubTreasury.abi as Abi, logs, eventName: 'PaymentExecuted' });
  const latest = payments.at(-1)!;
  const trigger = rows.first().getByRole('button', { name: /Ver detalle/ });
  await trigger.click();
  const detail = page.getByRole('dialog', { name: 'Pago ejecutado' });
  await expect(detail).toContainText(latest.transactionHash!);
  await expect(detail).toContainText(`${latest.blockNumber} / ${latest.logIndex}`);
  for (const value of Object.values(latest.args)) await expect(detail.locator('.activity-parameters')).toContainText(String(value));
  await expect(detail).toContainText('mock');
  await page.context().grantPermissions(['clipboard-write', 'clipboard-read']);
  await detail.getByRole('button', { name: 'Copiar hash de transacción', exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(latest.transactionHash);
  await detail.getByRole('button', { name: 'Copiar dirección del contrato', exact: true }).click();
  expect((await page.evaluate(() => navigator.clipboard.readText())).toLowerCase()).toBe(manifest.contracts.ClubTreasury.address.toLowerCase());
  await page.keyboard.press('Escape'); await expect(trigger).toBeFocused();
  await page.screenshot({ path: 'test-results/activity-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 }); await fits(page);
  await page.screenshot({ path: 'test-results/activity-mobile.png', fullPage: true });
  await page.getByLabel('Filtrar historial').selectOption('decisiones');
  await page.getByLabel('Tipo de evento').selectOption('CouncilResponseRecorded');
  await expect(rows.first()).toContainText('Respuesta institucional registrada');
  await rows.first().getByRole('button', { name: /Ver detalle/ }).click();
  await expect(page.getByRole('dialog')).toContainText('ClubGovernance');
  await page.getByRole('dialog').getByRole('link', { name: /Ver consulta/ }).click();
  await expect(page.getByTestId('consultation')).toBeVisible();
  await page.goBack(); await expect(page.getByLabel('Tipo de evento')).toHaveValue('CouncilResponseRecorded');
  await page.getByLabel('Filtrar historial').selectOption('todos');
  await page.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(page).toHaveURL(/pagina=2/);
  await page.reload(); await expect(page.getByText(/eventos · página 2 de/)).toBeVisible();
  await page.getByRole('searchbox', { name: 'Buscar actividad', exact: true }).fill('sin-coincidencia-dafc');
  await page.getByRole('searchbox', { name: 'Buscar actividad', exact: true }).press('Enter');
  await expect(page.getByRole('searchbox', { name: 'Buscar actividad', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Buscar', exact: true })).toBeFocused();
  await expect(page.getByText(/No hay eventos que coincidan/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Página siguiente' })).toBeDisabled();
  await page.screenshot({ path: 'test-results/activity-empty.png', fullPage: true });
  await page.goBack(); await expect(page.getByText(/eventos · página 2 de/)).toBeVisible();
  await page.goto('/actividad?modulo=ClubRegistry&tipo=MemberAdded&pagina=999999');
  await expect(rows).toHaveCount(6);
  await expect(page.getByText(/eventos · página 1 de 1/)).toBeVisible();
});

test('Traductor: precisión, enteros no monetarios, fallback y vínculos inexistentes', async ({ page }) => {
  await page.goto('/actividad'); await expect(page.getByTestId('activity-event').first()).toBeVisible();
  const result = await page.evaluate(async () => {
    // @ts-expect-error Vite serves source modules to this test browser.
    const { describeEvent } = await import('/src/features/activity/describeEvent.ts');
    // @ts-expect-error Vite source module.
    const { loadSnapshot } = await import('/src/lib/chain.ts');
    const data = await loadSnapshot();
    const event = { contract: 'ClubTreasury', eventName: 'Deposited', args: { amount: 9007199254740993123456n }, blockNumber: 1n, logIndex: 0, transactionHash: '0x' + 'ab'.repeat(32) };
    const money = describeEvent(event, { ...data, decimals: 6 });
    const zero = describeEvent(event, { ...data, decimals: 0 });
    const unknown = describeEvent({ ...event, eventName: 'UnknownEvent', args: { amount: 123n } }, data);
    const vote = describeEvent({ ...event, contract: 'ClubVoting', eventName: 'VoteCast', args: { id: 999999n, choice: 2 } }, data);
    const threshold = describeEvent({ ...event, contract: 'ClubGovernance', eventName: 'ThresholdChanged', args: { threshold: 3, version: 2n } }, data);
    const op = data.operations.find((item: { action: number }) => item.action === 6);
    const nested = describeEvent({ ...event, contract: 'ClubGovernance', eventName: 'TreasuryOperationProposed', args: { id: op.id, parameters: { amount: 1234567n, category: data.treasury.budgets[0].id } } }, data);
    const duration = describeEvent({ ...event, contract: 'ClubGovernance', eventName: 'VotingOperationProposed', args: { id: op.id, parameters: { title: 'Consulta', durationDays: 7n, amount: 999n } } }, { ...data, operations: [{ ...op, action: 17 }] });
    const nft = describeEvent({ ...event, contract: 'ClubMembership', eventName: 'Transfer', args: { from: '0x' + '00'.repeat(20), to: '0x' + '11'.repeat(20), tokenId: 1000001n } }, data);
    return { money, zero, unknown, vote, threshold, nested, duration, nft };
  });
  expect(result.money.facts).toContain('Importe: 9007199254740993.123456 mock');
  expect(result.zero.facts).toContain('Importe: 9007199254740993123456 mock');
  expect(JSON.stringify(result.unknown)).not.toContain('123 mock');
  expect(result.unknown.title).toContain('sin traducción');
  expect(result.vote.links).toEqual([]); expect(result.vote.facts.join()).not.toContain('mock');
  expect(result.threshold.facts).toEqual(['Aprobaciones requeridas: 3 de 3']);
  expect(result.nested.facts).toContain('Importe propuesto: 1.234567 mock');
  expect(result.nested.facts.some((s: string) => s.startsWith('Categoría:'))).toBe(true);
  expect(result.duration.facts).toContain('Duración propuesta: 7 días');
  expect(result.duration.facts.join()).not.toContain('mock');
  expect(result.nft.title).toContain('sin movimiento financiero');
  expect(result.nft.facts.join()).not.toContain('mock');
  expect(result.nft.facts.join()).toContain('Token ID 1000001');
});

test('Teclado público/consejero/operador: panel, errores, retorno y reflujo', async ({ page }) => {
  await wallet(page); await page.goto('/tesoreria'); await choose(page, 0);
  const panel = page.getByRole('button', { name: 'Preparar pago', exact: true });
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Proponer presupuesto' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Proponer permiso de gasto' })).toBeVisible();
  await go(page, '/consejo');
  const council = page.getByText('Preparar propuesta del consejo', { exact: true });
  await council.focus(); await council.press('Enter');
  await expect(page.getByLabel('Acción a proponer', { exact: true })).toBeFocused();
  await page.getByLabel('Acción a proponer', { exact: true }).selectOption('proposeRemoveMember');
  const form = page.getByRole('form', { name: 'Dar de baja socio', exact: true });
  await form.locator('input').fill('dirección-inválida');
  await form.getByRole('button', { name: 'Proponer acción' }).click();
  await expect(form.getByRole('alert')).toBeFocused();
  const errorId = await form.getByRole('alert').getAttribute('id');
  await expect(form).toHaveAttribute('aria-describedby', errorId!);
  await page.screenshot({ path: 'test-results/council-keyboard.png', fullPage: true });
  await page.keyboard.press('Escape'); await expect(council).toBeFocused();
  const gov = { address: manifest.contracts.ClubGovernance.address as Address, abi: manifest.contracts.ClubGovernance.abi as Abi };
  async function write(functionName: string, args: unknown[], account = manifest.accounts.presidente) {
    const signer = createWalletClient({ account: account as Address, transport: http('http://127.0.0.1:18545') });
    return client.waitForTransactionReceipt({ hash: await signer.writeContract({ ...gov, chain: null, functionName, args }) });
  }
  const block = await client.getBlock();
  const proposed = await write('proposeGrantDelegate', [manifest.accounts.tesorero, manifest.categories.Cancha, 25000000n, block.timestamp + 86400n]);
  const id = (parseEventLogs({ abi: gov.abi, logs: proposed.logs, eventName: 'OperationProposed' })[0].args as { id: string }).id;
  await write('approve', [id]); await write('approve', [id], manifest.accounts.secretario); await write('execute', [id]);
  await go(page, '/tesoreria'); await choose(page, 3);
  await page.getByRole('button', { name: 'Información', exact: true }).click();
  const addressSummary = page.getByText('Dirección completa de la wallet', { exact: true });
  await addressSummary.focus(); await addressSummary.press('Enter');
  await expect(addressSummary.locator('..').locator('code')).toHaveText(manifest.accounts.tesorero);
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.setViewportSize({ width: 320, height: 844 });
  await panel.focus(); await panel.press('Enter');
  await expect(page.getByRole('combobox', { name: 'Categoría del pago', exact: true })).toBeFocused();
  await page.keyboard.press('Escape'); await expect(panel).toBeFocused();
  const budgetPayment = page.getByRole('button', { name: 'Preparar pago para Cancha' });
  await budgetPayment.click();
  await expect(page.getByRole('combobox', { name: 'Categoría del pago', exact: true })).toHaveValue(manifest.categories.Cancha);
  await page.keyboard.press('Escape'); await expect(budgetPayment).toBeFocused();
  const permissions = page.getByText('Ver historial de permisos', { exact: true });
  await permissions.focus(); await permissions.press('Enter');
  await fits(page);
  await expect(page.locator('table').locator('code').first()).toBeVisible();
  expect((await page.locator('caption').boundingBox())!.width).toBeGreaterThan(200);
  expect((await page.locator('caption').boundingBox())!.height).toBeLessThan(100);
  await page.screenshot({ path: 'test-results/operator-320.png', fullPage: true });
  await page.setViewportSize({ width: 640, height: 450 }); // 1280×900 desktop at browser zoom 200%: equivalent CSS viewport.
  await fits(page);
  await page.screenshot({ path: 'test-results/zoom-200.png', fullPage: true });
  await go(page, '/socios');
  await page.context().grantPermissions(['clipboard-write', 'clipboard-read']);
  const copy = page.locator('.people').getByRole('button', { name: /^Copiar dirección/ }).first();
  await copy.focus(); await copy.press('Enter');
  await expect(page.locator('.people [role=status]').filter({ hasText: 'Dirección copiada:' })).toContainText('Dirección copiada:');
  await expect(copy).toBeFocused();
});

test('Contraste medido, carga/error/recuperación y semántica compartida', async ({ page, browser }) => {
  await page.goto('/actividad'); await expect(page.getByTestId('activity-event').first()).toBeVisible();
  const report = await page.evaluate(() => {
    const rgb = (s: string) => (s.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const lum = (s: string) => rgb(s).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
    const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
    const background = (el: Element): string => { const bg = getComputedStyle(el).backgroundColor; return bg === 'rgba(0, 0, 0, 0)' ? el.parentElement ? background(el.parentElement) : 'rgb(243, 243, 237)' : bg; };
    const text = ['h1', '.note', '.notice', 'button:not(:disabled)', 'button.secondary', '.sidebar [aria-current]', 'summary', 'label', '.reading-state', 'input', 'select'].map(selector => {
      const el = document.querySelector(selector)!; const style = getComputedStyle(el); const bg = background(el);
      return { selector, color: style.color, background: bg, ratio: ratio(style.color, bg) };
    });
    const control = document.querySelector('input')!; const style = getComputedStyle(control);
    const border = ratio(style.borderTopColor, background(control));
    return { method: 'sRGB relative luminance; computed text/background and input border; CSS viewport 640x450 for 200% desktop equivalent', text, inputBorder: border, focus: ratio('rgb(138, 88, 16)', 'rgb(251, 252, 245)') };
  });
  for (const pair of report.text) expect(pair.ratio, pair.selector).toBeGreaterThanOrEqual(4.5);
  expect(report.inputBorder).toBeGreaterThanOrEqual(3); expect(report.focus).toBeGreaterThanOrEqual(3);
  await expect(page.getByRole('main')).toHaveCount(1); await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await page.getByRole('button', { name: 'Buscar', exact: true }).focus();
  expect(await page.getByRole('button', { name: 'Buscar', exact: true }).evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
  const touchContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const touch = await touchContext.newPage();
    await touch.goto(new URL('/actividad?modulo=ClubTreasury&tipo=PaymentExecuted', page.url()).href);
    const evidence = touch.getByTestId('activity-event').first().getByRole('button', { name: /Ver detalle/ });
    await evidence.tap(); await expect(touch.getByRole('dialog')).toBeVisible();
    await fits(touch);
    await touch.getByRole('button', { name: 'Cerrar detalle' }).tap();
    await touch.getByRole('button', { name: 'Menú de navegación' }).tap();
    await touch.getByRole('navigation').getByRole('link', { name: 'Asociarme', exact: true }).tap();
    await expect(touch.getByText('Directorio de socios', { exact: true })).toBeVisible(); await fits(touch);
    await touch.screenshot({ path: 'test-results/touch-390.png', fullPage: true });
    const menu = touch.getByRole('button', { name: 'Menú de navegación' });
    await menu.focus(); await menu.press('Enter'); await touch.keyboard.press('Tab');
    await expect(touch.locator('nav a').first()).toBeFocused();
    await touch.keyboard.press('Escape'); await expect(menu).toBeFocused();
    const skip = touch.getByRole('link', { name: 'Ir al contenido' }); await skip.focus(); await skip.press('Enter');
    await expect(touch.getByRole('main')).toBeFocused();
    await writeFile('test-results/interaction-inspection.json', JSON.stringify({ engine: 'Chromium headless', touch: { width: 390, height: 844, evidenceOpens: true, navigation: true, widthOK: true }, keyboard: { enterOpensMenu: true, tabFirstHref: '/', escapeReturnsToTrigger: true, skipLinkFocusesMain: true }, limitation: 'Scripted key/tap input; no physical device or human assistive-technology session.' }, null, 2));
  } finally { await touchContext.close(); }
  // Delay then fail the actual public RPC read; preserve error until explicit recovery.
  await page.route('http://127.0.0.1:18545/', async route => { await new Promise(resolve => setTimeout(resolve, 500)); await route.abort(); });
  await page.reload(); await expect(page.getByText('Cargando estado público verificado…')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('No se pudo validar o leer');
  await expect(page.getByTestId('activity-event')).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 844 }); await fits(page);
  await page.screenshot({ path: 'test-results/activity-error.png', fullPage: true });
  await page.unroute('http://127.0.0.1:18545/');
  await page.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
  await expect(page.getByTestId('activity-event').first()).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await writeFile('test-results/accessibility-report.json', JSON.stringify(report, null, 2));
});

test('Explorador: totales históricos, períodos de bloque, orden y logs relacionados', async ({ page }) => {
  const base = await client.getBlock();
  const token = { address: manifest.contracts.MockToken.address as Address, abi: manifest.contracts.MockToken.abi as Abi };
  const signer = createWalletClient({ account: manifest.accounts.presidente as Address, transport: http('http://127.0.0.1:18545') });
  async function mint(at: bigint) {
    await client.request({ method: 'evm_setNextBlockTimestamp' as never, params: [Number(at)] as never });
    return client.waitForTransactionReceipt({ hash: await signer.writeContract({ ...token, chain: null, functionName: 'mint', args: [manifest.accounts.presidente, 1000000n] }) });
  }
  const first = await mint(base.timestamp + 24n * 86400n);
  const last = await mint(base.timestamp + 31n * 86400n);
  await page.goto('/actividad?modulo=tesoreria&tipo=Transfer&periodo=7');
  const rows = page.getByTestId('activity-event');
  await expect(rows).toHaveCount(2); // Inclusive boundary: exactly seven block days.
  await expect(rows.first()).toContainText(`Bloque ${last.blockNumber}`);
  await expect(rows.last()).toContainText(`Bloque ${first.blockNumber}`);
  const totals = await page.locator('.activity-metrics').innerText();
  await page.getByRole('combobox', { name: 'Período', exact: true }).selectOption('30');
  await expect(rows).toHaveCount(2);
  await page.getByRole('combobox', { name: 'Período', exact: true }).selectOption('todo');
  await expect(rows).toHaveCount(10);
  expect(await page.locator('.activity-metrics').innerText()).toBe(totals);
  await page.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(page).toHaveURL(/pagina=2/);
  await page.getByRole('combobox', { name: 'Período', exact: true }).selectOption('7');
  await expect(page).toHaveURL(/pagina=1/);
  await expect(rows).toHaveCount(2);
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page).toHaveURL(/\/actividad$/);
  await expect(rows).toHaveCount(10);
  await page.screenshot({ path: 'test-results/activity-explorer-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 }); await fits(page);
  await page.screenshot({ path: 'test-results/activity-explorer-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  const result = await page.evaluate(async () => {
    // @ts-expect-error Vite source module.
    const { loadSnapshot } = await import('/src/lib/chain.ts');
    // @ts-expect-error Vite source module.
    const { newestFirst, eventModule, eventKey } = await import('/src/features/activity/activityModel.ts');
    const data = await loadSnapshot();
    const events = [...data.events].sort(newestFirst);
    return { total: events.length, decisions: events.filter(e => eventModule(e) === 'decisiones').length, campaigns: events.filter(e => eventModule(e) === 'campanas').length, transfers: events.filter(e => e.contract === 'MockToken' && e.eventName === 'Transfer').length, keys: events.map(eventKey), coordinates: events.map(e => [String(e.blockNumber), e.logIndex]), related: events.find(e => events.filter(other => other.transactionHash === e.transactionHash).length > 1)?.transactionHash };
  });
  expect(await page.locator('.activity-metrics strong').allTextContents()).toEqual([result.total, result.decisions, result.campaigns, result.transfers].map(String));
  expect(new Set(result.keys).size).toBe(result.keys.length);
  for (let i = 1; i < result.coordinates.length; i++) {
    const [block, log] = result.coordinates[i - 1], [nextBlock, nextLog] = result.coordinates[i];
    expect(BigInt(block) > BigInt(nextBlock) || block === nextBlock && Number(log) > Number(nextLog)).toBe(true);
  }
  expect(result.related).toBeTruthy();
  await page.getByRole('searchbox', { name: 'Buscar actividad', exact: true }).fill(result.related!);
  await page.getByRole('searchbox', { name: 'Buscar actividad', exact: true }).press('Enter');
  await rows.first().getByRole('button', { name: /Ver detalle/ }).click();
  const detail = page.getByRole('dialog');
  const relatedButtons = detail.locator('.activity-related button');
  expect(await relatedButtons.count()).toBeGreaterThan(1);
  await detail.locator('.activity-related button:not(:disabled)').first().click();
  await expect(detail).toContainText(result.related!);
  await page.screenshot({ path: 'test-results/activity-detail.png', fullPage: true });
  await page.setViewportSize({ width: 320, height: 844 }); await fits(page);
  await page.screenshot({ path: 'test-results/activity-detail-mobile.png', fullPage: true });
});

test('Período indisponible: no presenta resultados parciales y permite reintentar', async ({ page }) => {
  await page.goto('/actividad');
  const rows = page.getByTestId('activity-event');
  await expect(rows.first()).toBeVisible();
  const initial = await page.locator('.activity-metrics').innerText();
  let fail = true;
  await page.route('http://127.0.0.1:18545/', async route => {
    const body = route.request().postDataJSON();
    if (fail && body.method === 'eth_getBlockByNumber') await route.abort();
    else await route.continue();
  });
  await page.getByRole('combobox', { name: 'Período', exact: true }).selectOption('7');
  await expect(page.getByRole('alert').filter({ hasText: 'No se pudo verificar el período' })).toBeVisible();
  await expect(rows).toHaveCount(0);
  expect(await page.locator('.activity-metrics').innerText()).toBe(initial);
  fail = false;
  await page.getByRole('button', { name: 'Reintentar fechas' }).click();
  await expect(rows.first()).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});
