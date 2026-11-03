import { test, expect } from '@playwright/test';
import { createPublicClient, createWalletClient, http, parseEventLogs, keccak256, toBytes, type Abi, type Address, type Hex } from 'viem';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
import { wallet, choose, confirmed } from './helpers';
const client = createPublicClient({ transport: http('http://127.0.0.1:18545') });
const governance = { address: manifest.contracts.ClubGovernance.address as Address, abi: manifest.contracts.ClubGovernance.abi as Abi };
const rpc = (method: string, params: unknown[] = []) => client.request({ method: method as never, params: params as never });
async function write(fn: string, args: unknown[], account = manifest.accounts.presidente) {
  const signer = createWalletClient({ account: account as Address, transport: http('http://127.0.0.1:18545') });
  return client.waitForTransactionReceipt({ hash: await signer.writeContract({ ...governance, chain: null, functionName: fn, args }) });
}
async function proposal(fn: string, args: unknown[]) {
  const receipt = await write(fn, args);
  return (parseEventLogs({ abi: governance.abi, logs: receipt.logs, eventName: 'OperationProposed' })[0].args as { id: Hex }).id;
}
async function execute(id: Hex) { await write('approve', [id]); await write('approve', [id], manifest.accounts.secretario); await write('execute', [id], manifest.accounts.desplegador); }
let snapshot: unknown;
test.beforeEach(async () => { snapshot = await rpc('evm_snapshot'); });
test.afterEach(async () => { await rpc('evm_revert', [snapshot]); });

test('Listas y detalles: filtros/páginas en URL, atrás, recarga y contenido aislado', async ({ page }) => {
  await page.goto('/socios');
  await expect(page.getByTestId('monthly-membership')).toContainText('sin aprobación del consejo');
  await expect(page.getByRole('link', { name: 'Proponer incorporación de socio' })).toHaveCount(0);
  await page.goto('/consejo?estado=historial&pagina=2');
  await expect(page.getByLabel('Filtrar estado')).toHaveValue('historial');
  await expect(page.getByText(/registros · página 2 de/)).toBeVisible();
  const firstId = await page.getByTestId('operation').first().locator('code').first().textContent();
  await page.getByTestId('operation').first().getByRole('link', { name: 'Ver detalle de operación' }).click();
  await expect(page).toHaveURL(new RegExp(`/consejo/operaciones/${firstId}\\?estado=historial&pagina=2$`));
  await expect(page.getByRole('heading', { name: 'Parámetros completos e inmutables' })).toBeVisible();
  await expect(page.getByTestId('operation').locator('pre')).toContainText(firstId!);
  await page.reload(); await expect(page.getByTestId('operation').locator('pre')).toContainText(firstId!);
  await page.getByRole('link', { name: 'Volver a la lista' }).click();
  await expect(page.getByText(/registros · página 2 de/)).toBeVisible();
  await page.goBack(); await expect(page.getByTestId('operation').locator('pre')).toContainText(firstId!);
  await page.goto('/campanas?estado=activas&pagina=999');
  await expect(page.getByText('No hay registros para este filtro.')).toBeVisible();
  await page.getByLabel('Filtrar estado').selectOption('finalizadas');
  await expect(page).toHaveURL(/estado=finalizadas&pagina=1$/);
  await page.getByRole('link', { name: 'Ver detalle de campaña #1', exact: true }).click();
  await expect(page.getByTestId('project-1')).toContainText(manifest.accounts.beneficiario);
  await expect(page.getByTestId('project-2')).toHaveCount(0);
  await expect(page.getByTestId('project-1')).toContainText('tu aporte registrado: cuenta no conectada');
  await page.screenshot({ path: 'test-results/campaign-detail.png', fullPage: true });
  await page.goto('/consultas?estado=cerradas&pagina=1');
  await expect(page.getByTestId('consultation-summary')).toHaveCount(3);
  await expect(page.getByTestId('consultation')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/consultation-list.png', fullPage: true });
  await page.getByRole('link', { name: 'Ver detalle de consulta #1', exact: true }).click();
  await page.getByRole('button', { name: 'Descargar y verificar contenido', exact: true }).click();
  await expect(page.getByTestId('proposal-sheet')).toContainText('120 mock');
  await page.getByLabel('Consulta a examinar').selectOption('2');
  await expect(page.getByTestId('verified-content')).toHaveCount(0);
  await expect(page.getByTestId('consultation')).not.toContainText('120 mock');
  await page.reload(); await expect(page.getByTestId('consultation')).toContainText('#2');
  await page.setViewportSize({ width: 320, height: 800 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/consultation-detail-mobile.png', fullPage: true });
});

test('Operación con umbral: invalidación y vencimiento concurrentes sin acciones habilitadas', async ({ page }) => {
  const id = await proposal('proposeAllocateBudget', [manifest.categories.Equipamiento, 1n]);
  await write('approve', [id]); await write('approve', [id], manifest.accounts.secretario);
  const threshold = await proposal('proposeSetThreshold', [3]); await execute(threshold);
  await rpc('evm_increaseTime', [604801]); await rpc('evm_mine');
  await wallet(page); await page.goto(`/consejo/operaciones/${id}`); await choose(page, 0);
  const op = page.getByTestId('operation');
  await expect(op).toContainText('Invalidada por versión del consejo · Vencida');
  await expect(op).toContainText('Tu aprobación: registrada');
  await expect(op.getByRole('button', { name: 'Ya aprobaste', exact: true })).toBeDisabled();
  await expect(op.getByRole('button', { name: 'Ejecutar acción aprobada', exact: true })).toBeDisabled();
  await expect(op.getByRole('listitem')).toHaveCount(2);
  await page.screenshot({ path: 'test-results/operation-invalid.png', fullPage: true });
});

test('Voto directo con contenido inválido: revisión, cancelación y cambio de cuenta antes de firma', async ({ page }) => {
  const now = (await client.getBlock()).timestamp;
  const voting = manifest.contracts as unknown as Record<string, { address: Address; abi: Abi }>;
  const nextId = await client.readContract({ ...voting.ClubVoting, functionName: 'nextConsultationId' }) as bigint;
  const last = await client.readContract({ ...voting.ClubVoting, functionName: 'lastOpenedAt' }) as bigint;
  if (now < last + 86400n) { await rpc('evm_setNextBlockTimestamp', [Number(last + 86400n)]); await rpc('evm_mine'); }
  const id = await proposal('proposeOpenConsultation', ['Contenido no verificable', 'https://example.invalid/no-content.json', keccak256(toBytes('invalid')), 3]); await execute(id);
  await wallet(page); await page.goto(`/consultas/${nextId}`); await choose(page, 0);
  await page.route('https://example.invalid/no-content.json', route => route.fulfill({ status: 503, body: 'unavailable' }));
  await page.getByRole('button', { name: 'Descargar y verificar contenido', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Metadatos no verificados');
  await page.getByRole('button', { name: 'Votar Sí', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Revisión de voto' })).toContainText('público e inmutable');
  await expect(page.getByRole('region', { name: 'Revisión de voto' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Votar Sí', exact: true })).toBeFocused();
  await expect(page.getByRole('region', { name: 'Revisión de voto' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Votar Sí', exact: true }).press('Enter');
  await expect(page.getByTestId('votes-yes')).toHaveText('0');
  await choose(page, 1); await expect(page.getByRole('button', { name: 'Confirmar voto Sí', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Votar No', exact: true }).click();
  await page.getByRole('button', { name: 'Cancelar revisión del voto', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Confirmar voto No', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Votar Sí', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar voto Sí', exact: true }).click(); await confirmed(page);
  await expect(page.getByTestId('votes-yes')).toHaveText('1');
  await expect(page.getByRole('button', { name: 'Votar No', exact: true })).toBeDisabled();
});
