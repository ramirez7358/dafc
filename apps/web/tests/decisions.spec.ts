import { test, expect } from '@playwright/test';
import { choose, wallet } from './helpers';
import type { Snapshot, Consultation, BindingRevision } from '../src/lib/chain';

test('Listado público con búsqueda, filtros, paginación y recarga sin firmas', async ({ page }) => {
  let writes = 0;
  page.on('request', request => { if (/eth_sendTransaction|eth_sendRawTransaction|personal_sign/.test(request.postData() ?? '')) writes++; });
  await page.goto('/decisiones');
  await expect(page.getByRole('heading', { name: 'Decisiones', exact: true, level: 2 })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Todas las decisiones' })).toBeVisible();
  await page.getByRole('button', { name: /Finalizadas \(/ }).click();
  await expect(page.getByTestId('decision-row').first()).toBeVisible();
  await page.getByRole('button', { name: 'Página siguiente', exact: true }).click();
  await expect(page).toHaveURL(/pagina=2/);
  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: /registros · página/ })).toContainText('página 2');
  const row = page.getByTestId('decision-row').first();
  const title = await row.locator('h3').innerText();
  await page.getByRole('searchbox', { name: 'Buscar decisión' }).fill(title);
  await expect(page).toHaveURL(/pagina=1/);
  await expect(page.getByTestId('decision-row').first()).toContainText(title);
  await page.getByRole('searchbox').fill('inexistente-zzzz');
  await expect(page.getByRole('heading', { name: 'No hay decisiones que coincidan' })).toBeVisible();
  await page.getByRole('searchbox').fill('');
  await page.screenshot({ path: 'test-results/decisions-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Nueva decisión', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Nueva decisión', exact: true });
  await expect(dialog.getByRole('radio')).toHaveCount(3);
  await expect(dialog.getByRole('radio').first()).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Nueva decisión', exact: true })).toBeFocused();
  expect(writes).toBe(0);
});

test('Modal por teclado, flujos específicos y permisos al cambiar wallet o red', async ({ page }) => {
  await wallet(page); await page.goto('/decisiones'); await choose(page, 0);
  await page.getByRole('button', { name: 'Nueva decisión', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Nueva decisión', exact: true });
  await expect(dialog.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  const administrative = dialog.getByRole('radio', { name: /Decisión administrativa/ });
  await administrative.focus(); await page.keyboard.press('Space');
  await expect(administrative).toBeChecked();
  await page.screenshot({ path: 'test-results/decisions-modal.png', fullPage: true });
  await dialog.getByRole('button', { name: 'Continuar' }).click();
  await expect(page).toHaveURL('/decisiones/nueva/administrativa');
  await expect(page.getByRole('form', { name: 'Asignar presupuesto', exact: true })).toBeVisible();
  await expect(page.getByTestId('operation')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Proponer acción', exact: true })).toBeEnabled();
  await choose(page, 4);
  await expect(page.getByRole('button', { name: 'Proponer acción', exact: true })).toBeDisabled();
  await page.goto('/decisiones/nueva/vinculante');
  await choose(page, 0);
  await page.getByRole('radio', { name: /^Gasto/ }).check();
  await expect(page.getByRole('button', { name: 'Siguiente', exact: true })).toBeEnabled();
  await page.evaluate(() => (window as unknown as { walletTest: { chain(value: string): void } }).walletTest.chain('0x1'));
  await expect(page.getByRole('button', { name: 'Siguiente', exact: true })).toBeDisabled();
  await page.goto('/decisiones/nueva/consulta');
  await choose(page, 0);
  await expect(page.getByRole('button', { name: 'Publicar ficha en IPFS', exact: true })).toBeEnabled();
  await expect(page.getByTestId('consultation-summary')).toHaveCount(0);
});

test('La propuesta administrativa muestra solo los campos de cada acción', async ({ page }) => {
  await wallet(page);
  await page.goto('/decisiones/nueva/administrativa?accion=proposeReallocateBudget');
  await choose(page, 0);
  const action = page.getByRole('combobox', { name: 'Acción a proponer' });
  await expect(action).toHaveValue('proposeReallocateBudget');
  const approval = page.getByRole('complementary', { name: 'Aprobación del consejo' });
  await expect(approval).toContainText(/2 de 3\s+aprobaciones requeridas/);
  await expect(page.getByText('Presentar una propuesta cuenta como 0 aprobaciones.')).toBeVisible();

  const examples = [
    ['proposeAllocateBudget', 'Asignar presupuesto', 'Presupuestos', ['Categoría', 'Importe']],
    ['proposeReleaseBudget', 'Liberar presupuesto', 'Presupuestos', ['Categoría', 'Importe']],
    ['proposeReallocateBudget', 'Reasignar presupuesto', 'Presupuestos', ['Categoría de origen', 'Categoría destino', 'Importe']],
    ['proposeRecognizeSurplus', 'Reconocer excedente', 'Presupuestos', ['Importe']],
    ['proposeCreateCategory', 'Crear categoría', 'Presupuestos', ['Etiqueta genérica de categoría']],
    ['proposeRevokeDelegate', 'Revocar delegación', 'Permisos', ['Categoría', 'Cuenta delegada']],
    ['proposeGrantDelegate', 'Otorgar delegación', 'Permisos', ['Categoría', 'Cuenta delegada', 'Límite por operación', 'Vencimiento (hora local)']],
    ['proposeRemoveMember', 'Dar de baja socio', 'Membresía y consejo', ['Cuenta de la acción']],
    ['proposeReplaceCouncil', 'Reemplazar consejero', 'Membresía y consejo', ['Cuenta del consejero actual', 'Cuenta del nuevo consejero']],
    ['proposeSetThreshold', 'Cambiar umbral', 'Membresía y consejo', ['Umbral solicitado']],
    ['proposeCreateProject', 'Crear campaña', 'Campañas', ['Beneficiario fijo', 'Meta exacta', 'Vencimiento (hora local)']],
    ['proposeSetTreasuryPaused', 'Pausa de tesorería', 'Pausas', ['Estado solicitado']],
    ['proposeSetProjectsPaused', 'Pausa de campañas', 'Pausas', ['Estado solicitado']],
  ] as const;
  for (const [method, name, group, labels] of examples) {
    await action.selectOption(method);
    const form = page.getByRole('form', { name, exact: true });
    await expect(page.locator('.proposal-card-heading')).toContainText(group);
    await expect(form.locator('input, select')).toHaveCount(labels.length);
    for (const label of labels) await expect(form.getByLabel(label, { exact: true })).toBeVisible();
    await expect(form.getByRole('button', { name: 'Proponer acción' })).toBeEnabled();
  }

  await action.selectOption('proposeReallocateBudget');
  await page.setViewportSize({ width: 1920, height: 947 });
  const grid = page.locator('.administrative-proposal');
  const edges = await grid.evaluate(element => {
    const main = element.closest('main')!.getBoundingClientRect();
    const form = element.firstElementChild!.getBoundingClientRect();
    const approval = element.lastElementChild!.getBoundingClientRect();
    return { left: form.left - main.left, right: main.right - approval.right, top: form.top - approval.top };
  });
  expect(edges.left).toBeCloseTo(0);
  expect(edges.right).toBeCloseTo(0);
  expect(edges.top).toBeCloseTo(0);
  await page.screenshot({ path: 'test-results/administrative-proposal-desktop.png', fullPage: true });
  await action.selectOption('proposeCreateProject');
  await page.setViewportSize({ width: 320, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/administrative-proposal-mobile.png', fullPage: true });
});

test('Móvil sin desborde, ayuda secundaria y pago delegado en Tesorería', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/decisiones?estado=todos');
  await expect(page.getByTestId('decision-row').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/decisions-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Nueva decisión', exact: true }).click();
  await expect.poll(() => page.evaluate(() => document.querySelector('dialog[open]')!.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await page.getByRole('link', { name: 'Pagos delegados en Tesorería', exact: true }).click();
  await expect(page).toHaveURL('/tesoreria');
});

test('Cómo funciona explica los cuatro circuitos, sus efectos y quórum sin depender de RPC', async ({ page }) => {
  await page.route('http://127.0.0.1:18545/', route => route.abort());
  await page.goto('/como-funciona');
  const guide = page.locator('#decisiones');
  await expect(guide.getByRole('heading', { level: 3 })).toHaveCount(4);
  await expect(guide.locator('ol')).toHaveCount(4);
  await expect(guide).toContainText('No requiere voto de socios.');
  await expect(guide).toContainText('La operación vence a los 7 días.');
  await expect(guide).toContainText('Dura entre 3 y 14 días.');
  await expect(guide).toContainText('No reserva fondos ni aumenta el presupuesto.');
  await expect(guide).toContainText('dos sí y una abstención aprueban');
  await expect(guide).toContainText('Una consulta favorable no obliga a pagar');
  await page.screenshot({ path: 'test-results/decisions-guide-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 320, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/decisions-guide-mobile.png', fullPage: true });
  await guide.getByRole('link', { name: 'Ver propuesta vinculante de gasto', exact: true }).click();
  await expect(page).toHaveURL('/decisiones/nueva/vinculante');
});

test('Estados por etapa, padrón histórico, mora y finalización se traducen sin porcentajes ambiguos', async ({ page }) => {
  await page.goto('/decisiones');
  const result = await page.evaluate(async () => {
    const chainPath = '/src/lib/chain.ts';
    const { loadSnapshot, manifest } = await import(chainPath) as typeof import('../src/lib/chain');
    const decisionsPath = '/src/lib/decisions.ts';
    const { decisionRecords } = await import(decisionsPath) as typeof import('../src/lib/decisions');
    const account = manifest.accounts.presidente as `0x${string}`;
    const data = await loadSnapshot(account);
    const context = { data, account, network: 31337 };
    const empty = decisionRecords({ ...data, operations: [], consultations: [], binding: undefined }, context);
    const consultation: Consultation = { id: 91n, title: 'Consulta de prueba', uri: '', contentHash: `0x${'1'.repeat(64)}`, revision: 1n, electorate: 6n, openedAt: data.timestamp - 1n, closesAt: data.timestamp + 100n, yes: 1n, no: 0n, abstain: 0n, state: 0, result: 0, eligible: true, vote: 0 };
    const revision: BindingRevision = { id: 1n, proposalId: 1n, author: account, digest: consultation.contentHash, state: 1, payment: { category: data.treasury.budgets[0].id, recipient: account, amount: 1n }, councilClosesAt: data.timestamp + 100n, councilThreshold: 2n, councilYes: 1n, councilNo: 0, membersOpenedAt: 0n, membersClosesAt: 0n, membershipRevision: 1n, electorate: 6n, quorum: 3n, yes: 0n, no: 0n, abstain: 0n, councilEligible: true, councilVote: 0, memberEligible: true, memberVote: 0 };
    function records(revisionChange = {}, consultationChange = {}) {
      const snapshot: Snapshot = { ...data, operations: [], consultations: [{ ...consultation, ...consultationChange }], binding: { window: 604800n, revisions: [{ ...revision, ...revisionChange }] } };
      return decisionRecords(snapshot, { ...context, data: snapshot });
    }
    const council = records();
    const members = records({ state: 3, membersOpenedAt: data.timestamp - 1n, membersClosesAt: data.timestamp + 100n, councilYes: 2n }, { vote: 1 });
    const executed = records({ state: 8 }, { state: 1, result: 2 });
    const late = records({ state: 1, councilClosesAt: data.timestamp });
    const wrong = decisionRecords(data, { ...context, network: 1 });
    return { empty: empty.length, council: council.map(r => ({ type: r.type, action: r.needsAction, progress: r.progress })), members: members.map(r => ({ type: r.type, action: r.needsAction, progress: r.progress })), final: executed.every(r => !r.active && !r.needsAction), late: late.find(r => r.type === 'vinculante')?.status, wrong: wrong.every(r => !r.needsAction) };
  });
  expect(result.empty).toBe(0);
  expect(result.council.find(r => r.type === 'vinculante')).toMatchObject({ action: true, progress: 'Consejo: 1/2 sí · 0 no · Socios: aún sin apertura' });
  expect(result.council.find(r => r.type === 'consulta')?.action).toBe(true);
  expect(result.members.find(r => r.type === 'consulta')?.action).toBe(false);
  expect(result.members.find(r => r.type === 'vinculante')?.progress).toContain('Socios: 0/6 participaron · quórum 3');
  expect(result.final).toBe(true); expect(result.wrong).toBe(true);
  expect(result.late).toBe('Consejo · cierre pendiente');
});

test('Carga con skeleton y error recuperable sin decisiones ficticias', async ({ page }) => {
  let blocked = false;
  let release: (() => void) | undefined;
  const hold = new Promise<void>(resolve => { release = resolve; });
  await page.route('http://127.0.0.1:18545/', async route => {
    if (!blocked) { blocked = true; await hold; }
    await route.continue();
  });
  await page.goto('/decisiones');
  await expect(page.locator('.decision-skeleton')).toHaveCount(3);
  release?.();
  await expect(page.getByRole('region', { name: 'Todas las decisiones' })).toBeVisible();
  await page.unroute('http://127.0.0.1:18545/');
  await page.route('http://127.0.0.1:18545/', route => route.abort());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'No pudimos cargar las decisiones' })).toBeVisible();
  await page.unroute('http://127.0.0.1:18545/');
  await page.getByRole('button', { name: 'Reintentar lectura', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Todas las decisiones' })).toBeVisible();
});

test('Una aprobación real actualiza pendientes y conserva el acceso al detalle', async ({ page }) => {
  const { createPublicClient, createWalletClient, http, parseEventLogs } = await import('viem');
  const { foundry } = await import('viem/chains');
  const { manifest } = await import('../src/lib/chain');
  const client = createPublicClient({ transport: http('http://127.0.0.1:18545') });
  const sender = createWalletClient({ chain: foundry, transport: http('http://127.0.0.1:18545') });
  const snapshot = await client.request({ method: 'evm_snapshot' as never });
  try {
    const contract = manifest.contracts.ClubGovernance;
    const hash = await sender.writeContract({ address: contract.address as `0x${string}`, abi: contract.abi, functionName: 'proposeSetThreshold', args: [3], account: manifest.accounts.presidente as `0x${string}` });
    const receipt = await client.waitForTransactionReceipt({ hash });
    const id = (parseEventLogs({ abi: contract.abi, logs: receipt.logs }).find(e => e.eventName === 'OperationProposed')!.args as { id: `0x${string}` }).id;
    await wallet(page); await page.goto('/decisiones'); await choose(page, 0);
    const personalCount = page.locator('.decision-metric').first().locator('strong');
    const pendingBefore = Number(await personalCount.innerText());
    expect(pendingBefore).toBeGreaterThanOrEqual(1);
    const row = page.getByTestId('decision-row').filter({ hasText: 'Cambiar umbral del consejo' });
    await expect(row).toContainText('Consejo: 0/2');
    await expect(row).toContainText('Requiere tu acción');
    await row.getByRole('link', { name: 'Revisar y aprobar' }).click();
    await expect(page).toHaveURL(new RegExp(`/consejo/operaciones/${id}`));
    await page.getByRole('button', { name: 'Aprobar acción', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Ya aprobaste', exact: true })).toBeDisabled();
    await page.goto('/decisiones');
    await choose(page, 0);
    await expect(page.locator('.decision-metric').first().locator('strong')).toHaveText(String(pendingBefore - 1));
    await expect(page.getByTestId('decision-row').filter({ hasText: 'Cambiar umbral del consejo' })).toContainText('Consejo: 1/2');
    await page.screenshot({ path: 'test-results/decisions-active.png', fullPage: true });
  } finally { await client.request({ method: 'evm_revert' as never, params: [snapshot] as never }); }
});
