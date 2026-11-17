import { test, expect } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createPublicClient, http, type Hex } from 'viem';
import manifest from '../../../deployments/localhost.json' with { type: 'json' };
import { contracts, type ContractName } from '../src/lib/chain';
import { wallet, choose, confirmed, go } from './helpers';

const client = createPublicClient({ transport: http('http://127.0.0.1:18545') });
const rpc = (method: string, params: unknown[] = []) => client.request({ method: method as never, params: params as never });
const read = <T>(name: ContractName, fn: string, args: unknown[] = []) => {
  const c = contracts[name];
  return client.readContract({ address: c.address, abi: c.abi, functionName: fn, args }) as Promise<T>;
};
const revision = (id: bigint) => read<{ state: number; digest: Hex; councilClosesAt: bigint; membersClosesAt: bigint; quorum: bigint; electorate: bigint }>('ClubBindingProposals', 'getRevision', [id]);
const nextRevision = () => read<bigint>('ClubBindingProposals', 'nextRevisionId');

test('Asistente de gasto: permisos, edición, bytes exactos, confirmación y resultado móvil', async ({ page }) => {
  const snapshot = await rpc('evm_snapshot');
  try {
    const next = await nextRevision();
    let writes = 0;
    page.on('request', request => { if (request.postData()?.includes('eth_sendTransaction')) writes++; });
    const btn = (name: string) => page.getByRole('button', { name, exact: true });
    const accept = page.getByRole('checkbox', { name: /Confirmo que revisé/ });
    const title = page.getByLabel('Título', { exact: true });
    const amount = page.getByLabel(/Importe \(MOCK\)/);
    const recipient = page.getByLabel('Destinatario del pago', { exact: true });
    const recipientText = manifest.accounts.beneficiario.toLowerCase();
    const progress = page.getByRole('list', { name: 'Progreso de la propuesta' });
    await page.setViewportSize({ width: 320, height: 844 });
    await wallet(page);
    await page.goto('/decisiones/nueva/vinculante');
    await expect(btn('Siguiente')).toBeDisabled();
    await expect(page.getByRole('radio')).toHaveCount(0);
    await choose(page, 0);
    await go(page, '/decisiones');
    await btn('Nueva decisión').click();
    const dialog = page.getByRole('dialog', { name: 'Nueva decisión' });
    await dialog.getByRole('radio', { name: /Propuesta vinculante de gasto/ }).check();
    await dialog.getByRole('button', { name: 'Continuar' }).click();
    await expect(progress.locator('[aria-current=step]')).toHaveText('1Tipo de propuesta');
    await expect(page.getByRole('radio', { name: /^Gasto/ })).toBeChecked();
    await btn('Siguiente').click();
    await btn('Siguiente').click();
    await expect(title).toHaveAttribute('aria-invalid', 'true');
    await expect(title).toBeFocused();
    await title.fill('Redes y fijaciones');
    await page.getByLabel('Categoría presupuestaria').selectOption(manifest.categories.Cancha);
    await recipient.fill('0x123');
    await amount.fill('1.0000001');
    await page.getByLabel('Motivación', { exact: true }).fill('Primer párrafo.\n\n  Segundo párrafo.');
    await page.getByLabel('Destino de los fondos', { exact: true }).fill('Redes para la cancha.');
    await page.getByLabel('Resultado esperado', { exact: true }).fill('Cancha equipada.');
    await btn('Siguiente').click();
    await expect(recipient).toHaveAttribute('aria-invalid', 'true');
    await expect(amount).toHaveAttribute('aria-invalid', 'true');
    await recipient.fill(recipientText);
    await amount.fill('9007199254.740993');
    await btn('Anterior').click();
    await expect(page.getByRole('radio', { name: /^Gasto/ })).toBeChecked();
    await btn('Siguiente').click();
    await expect(amount).toHaveValue('9007199254.740993');
    await page.getByRole('link', { name: 'Volver a decisiones' }).click();
    await page.goBack();
    await expect(title).toHaveValue('Redes y fijaciones');
    await btn('Siguiente').click();
    const review = page.getByRole('region', { name: 'Revisión del borrador' });
    await expect(review).toContainText('9.007.199.254,740993 MOCK');
    await expect(review).toContainText('9007199254740993 unidades mínimas');
    await expect(review).toContainText(recipientText);
    await expect(review.getByRole('button', { name: `Copiar dirección ${recipientText}` })).toBeVisible();
    await review.getByText('Detalle técnico (bytes y hash)', { exact: true }).click();
    const technical = page.locator('.binding-technical');
    const firstHash = await technical.getByText(/^0x[\da-f]{64}$/).first().textContent();
    await btn('Editar').click();
    await expect(amount).toHaveValue('9007199254.740993');
    await title.fill('Redes y fijaciones — revisión final');
    await expect(btn('Abrir propuesta')).toHaveCount(0);
    await btn('Siguiente').click();
    await review.getByText('Detalle técnico (bytes y hash)', { exact: true }).click();
    const downloaded = page.waitForEvent('download');
    await btn('Descargar bytes revisados').click();
    const bytes = await readFile((await (await downloaded).path())!);
    expect(bytes.toString()).toBe('# Redes y fijaciones — revisión final\n\n## Motivación\nPrimer párrafo.\n\n  Segundo párrafo.\n\n## Destino de los fondos\nRedes para la cancha.\n\n## Resultado esperado\nCancha equipada.\n');
    const digest = '0x' + createHash('sha256').update(bytes).digest('hex');
    await expect(technical).toContainText(digest);
    expect(digest).not.toBe(firstHash);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await btn('Siguiente').click();
    await expect(btn('Abrir propuesta')).toBeDisabled();
    expect(writes).toBe(0);
    await accept.check();
    await page.evaluate(() => (window as unknown as { walletTest: { reject(): void } }).walletTest.reject());
    await btn('Abrir propuesta').click();
    await expect(page.locator('.binding-surface [role=alert]')).toContainText('Transacción rechazada');
    await expect(accept).not.toBeChecked();
    expect(await nextRevision()).toBe(next);

    await accept.check();
    await page.evaluate(() => (window as unknown as { walletTest: { lowGas(): void } }).walletTest.lowGas());
    await btn('Abrir propuesta').click();
    await expect(page.locator('.binding-surface [role=alert]')).toContainText('Transacción revertida en Anvil');
    expect(await nextRevision()).toBe(next);

    await rpc('evm_setAutomine', [false]);
    await accept.check();
    await btn('Abrir propuesta').click();
    await expect(page.locator('.binding-surface [role=status]')).toContainText('pendiente de confirmación');
    await expect(btn('Anterior')).toBeDisabled();
    await expect(btn('Abrir propuesta')).toBeDisabled();
    await expect(page.getByRole('heading', { name: '¡Propuesta creada!' })).toHaveCount(0);
    await rpc('evm_mine');
    await expect(page.getByRole('heading', { name: '¡Propuesta creada!' })).toBeVisible();
    await expect(page.getByText('Consejo', { exact: true }).last()).toBeVisible();
    const receiptRevision = await read<{ digest: Hex; proposalId: bigint; payment: { amount: bigint; recipient: string } }>('ClubBindingProposals', 'getRevision', [next]);
    expect(receiptRevision.digest).toBe(digest);
    expect(receiptRevision.payment.amount).toBe(9007199254740993n);
    expect(receiptRevision.payment.recipient.toLowerCase()).toBe(recipientText);
    expect(await nextRevision()).toBe(next + 1n);
    expect(writes).toBe(2);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: 'test-results/binding-wizard-mobile.png', fullPage: true });
    await page.getByRole('link', { name: 'Ver propuesta', exact: true }).click();
    await expect(page).toHaveURL(`/propuestas/${receiptRevision.proposalId}`);
    await expect(page.getByTestId('binding-state')).toHaveText('Consejo');
  } finally {
    await rpc('evm_setAutomine', [true]);
    await rpc('evm_revert', [snapshot]);
  }
});

test('Una respuesta perdida de la wallet se reconcilia antes de permitir otra apertura', async ({ page }) => {
  const snapshot = await rpc('evm_snapshot');
  try {
    const id = await nextRevision();
    const btn = (name: string) => page.getByRole('button', { name, exact: true });
    const accept = page.getByRole('checkbox', { name: /Confirmo que revisé/ });
    await wallet(page);
    await page.goto('/decisiones/nueva/vinculante?tipo=gasto');
    await choose(page, 0);
    async function prepare(title: string) {
      await btn('Siguiente').click();
      await page.getByLabel('Título', { exact: true }).fill(title);
      await page.getByLabel('Categoría presupuestaria').selectOption(manifest.categories.Cancha);
      await page.getByLabel('Destinatario del pago').fill(manifest.accounts.beneficiario);
      await page.getByLabel(/Importe \(MOCK\)/).fill('1');
      for (const label of ['Motivación', 'Destino de los fondos', 'Resultado esperado']) await page.getByLabel(label, { exact: true }).fill('Texto público.');
      await btn('Siguiente').click();
      await btn('Siguiente').click();
      await accept.check();
    }
    await prepare('Primera revisión');
    await rpc('evm_setAutomine', [false]);
    await page.evaluate(() => (window as unknown as { walletTest: { loseSendResponse(): void } }).walletTest.loseSendResponse());
    await btn('Abrir propuesta').click();
    await expect(page.locator('.binding-surface [role=alert]')).toContainText('La apertura queda bloqueada');
    await expect(btn('Abrir propuesta')).toBeDisabled();
    await expect(accept).toBeDisabled();
    await page.getByRole('link', { name: 'Volver a decisiones' }).click();
    await page.goBack();
    await expect(btn('Abrir propuesta')).toBeDisabled();
    await rpc('evm_setAutomine', [true]);
    await rpc('evm_mine');
    await btn('Verificar resultado').click();
    await expect(page.getByRole('heading', { name: '¡Propuesta creada!' })).toBeVisible();
    expect(await nextRevision()).toBe(id + 1n);
    await page.getByRole('link', { name: 'Ver propuesta', exact: true }).click();
    await expect(page.getByTestId('transaction')).toContainText('Apertura verificada en Anvil.');
    await expect(page.getByRole('link', { name: 'Preparar nueva revisión' })).toHaveCount(0);
    await btn('Cancelar revisión').click();
    await confirmed(page);
    await page.getByRole('link', { name: 'Preparar nueva revisión' }).click();
    await prepare('Segunda revisión');
    await btn('Abrir propuesta').click();
    await expect(page.getByRole('heading', { name: '¡Revisión creada!' })).toBeVisible();
    const initial = await read<{ proposalId: bigint; state: number }>('ClubBindingProposals', 'getRevision', [id]);
    const after = await read<{ proposalId: bigint; state: number }>('ClubBindingProposals', 'getRevision', [id + 1n]);
    expect(after.proposalId).toBe(initial.proposalId);
    expect(initial.state).toBe(5);
    expect(after.state).toBe(1);
  } finally {
    await rpc('evm_setAutomine', [true]);
    await rpc('evm_revert', [snapshot]);
  }
});

test('Propuestas vinculantes: bytes exactos, aprobación, pago y mayoría sin quórum', async ({ page }) => {
  const snapshot = await rpc('evm_snapshot');
  try {
    const markdown = '# Redes para cancha\n\n## Motivación\nReemplazar redes.\n\n## Destino de los fondos\nUna red mock.\n\n## Resultado esperado\nCancha equipada.\n';
    const exactFile = { name: 'cancha.md', mimeType: 'text/markdown', buffer: Buffer.from(markdown) };
    const recipient = manifest.accounts.beneficiario;
    const category = manifest.categories.Cancha;
    const balance = () => read<bigint>('MockToken', 'balanceOf', [recipient]);
    const budget = () => read<bigint>('ClubTreasury', 'remainingBudget', [category]);
    const beforeBalance = await balance();
    const beforeBudget = await budget();
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const state = page.getByTestId('binding-state');
    async function send(name: string) { await button(name).click(); await confirmed(page); }
    async function advance(timestamp: bigint) {
      await rpc('evm_setNextBlockTimestamp', [Number(timestamp)]);
      await rpc('evm_mine');
      await button('Actualizar estado').click();
    }
    const importCopy = async () => page.getByLabel('Copia congelada del Markdown').setInputFiles(exactFile);
    await wallet(page);
    await page.goto('/propuestas');
    await expect(page.getByText('Todavía no hay propuestas vinculantes.')).toBeVisible();
    await choose(page, 0);
    for (const id of [1n, 2n]) {
      await go(page, '/propuestas');
      await page.getByRole('link', { name: 'Nueva propuesta vinculante' }).click();
      if (id === 2n) {
        await page.getByRole('link', { name: 'Crear otra propuesta' }).click();
      }
      await page.getByRole('radio', { name: /^Gasto/ }).check();
      await button('Siguiente').click();
      await page.getByLabel('Título', { exact: true }).fill('Redes para cancha');
      await page.getByLabel('Categoría presupuestaria').selectOption(category);
      await page.getByLabel('Destinatario del pago').fill(recipient);
      await page.getByLabel(/Importe \(MOCK\)/).fill('1');
      await page.getByLabel('Motivación', { exact: true }).fill('Reemplazar redes.');
      await page.getByLabel('Destino de los fondos', { exact: true }).fill('Una red mock.');
      await page.getByLabel('Resultado esperado', { exact: true }).fill('Cancha equipada.');
      await button('Siguiente').click();
      const review = page.getByRole('region', { name: 'Revisión del borrador' });
      await expect(review).toContainText('1000000 unidades mínimas');
      await expect(review).toContainText(recipient);
      expect((await revision(id)).state).toBe(0);
      await button('Siguiente').click();
      await page.getByRole('checkbox', { name: /Confirmo que revisé/ }).check();
      await button('Abrir propuesta').click();
      await expect(page.getByRole('heading', { name: '¡Propuesta creada!' })).toBeVisible();
      await page.getByRole('link', { name: 'Ver propuesta', exact: true }).click();
      await expect(page).toHaveURL(`/propuestas/${id}`);
      if (id === 1n) {
        await go(page, '/');
        await expect(page.getByTestId('personal-tasks').locator('a[href="/propuestas/1"]')).toContainText('Revisar y votar');
        await expect(page.locator('.home-activity')).toContainText('Propuesta vinculante abierta al consejo');
        await expect(page.locator('.home-metric[href="/decisiones"] strong')).toHaveText('1');
        await page.screenshot({ path: 'test-results/home-binding-council.png', fullPage: true });
        await go(page, '/propuestas/1');
      }
      await importCopy();
      await send('Consejo: votar sí');
      if (id === 1n) {
        await go(page, '/');
        await expect(page.getByTestId('personal-tasks').locator('a[href="/propuestas/1"]')).toHaveCount(0);
        await go(page, '/propuestas/1');
      }
      await choose(page, 1);
      await importCopy();
      await send('Consejo: votar sí');
      await choose(page, 0);
    }
    await advance((await revision(2n)).councilClosesAt);
    for (const id of [1n, 2n]) {
      await go(page, `/propuestas/${id}`);
      await send('Cerrar votación del consejo');
      await importCopy();
      await button('Publicar en IPFS').click();
      await expect(button('Abrir votación de socios')).toBeEnabled();
      await send('Abrir votación de socios');
      await expect(state).toHaveText('Votación de socios');
      expect((await revision(id)).quorum).toBe(3n);
      for (const voter of (id === 1n ? [4, 3, 5] : [4, 3])) {
        await choose(page, voter);
        if (id === 1n && voter === 4) {
          await go(page, '/');
          await expect(page.getByTestId('personal-tasks').locator('a[href="/propuestas/1"]')).toContainText('Revisar y votar');
          await go(page, '/propuestas/1');
        }
        if (id === 1n && voter === 4) {
          await page.route('**/api/binding/content/*', route => route.fulfill({ status: 200, body: markdown + 'alterado' }));
          await button('Verificar documento IPFS').click();
          await expect(page.getByRole('alert').filter({ hasText: 'El SHA-256 del bloque no coincide.' })).toBeVisible();
          await expect(button('Confirmar voto de socios')).toBeDisabled();
          await expect(page.getByTestId('markdown-sheet')).toHaveCount(0);
          expect(await read('ClubBindingProposals', 'memberVoteOf', [id, manifest.accounts.socioA])).toBe(0);
          await page.screenshot({ path: 'test-results/binding-content-error.png', fullPage: true });
          await page.unroute('**/api/binding/content/*');
          await button('Reintentar verificación IPFS').click();
        } else await button('Verificar documento IPFS').click();
        await page.getByLabel('Voto de socios').selectOption(voter === 5 ? '3' : '1');
        await send('Confirmar voto de socios');
        if (id === 1n && voter === 4) {
          await go(page, '/');
          await expect(page.getByTestId('personal-tasks').locator('a[href="/propuestas/1"]')).toHaveCount(0);
          await go(page, '/propuestas/1');
        }
      }
      await choose(page, 0);
    }
    await choose(page, 9);
    await advance((await revision(2n)).membersClosesAt);
    await send('Cerrar votación de socios');
    await expect(state).toHaveText('Sin quórum');
    await expect(page.getByText(/Participación 2 de .*quórum 3.*2 sí/)).toBeVisible();
    await expect(button('Ejecutar pago vinculante')).toHaveCount(0);
    await page.screenshot({ path: 'test-results/binding-no-quorum.png', fullPage: true });
    await go(page, '/propuestas/1');
    await send('Cerrar votación de socios');
    await expect(state).toHaveText('Aprobada');
    expect(await balance()).toBe(beforeBalance);
    await go(page, '/');
    const paymentTask = page.getByTestId('personal-tasks').locator('a[href="/propuestas/1"]');
    await expect(paymentTask).toContainText('Revisar pago');
    await paymentTask.click();
    await expect(page).toHaveURL('/propuestas/1');
    expect(await balance()).toBe(beforeBalance);
    await send('Ejecutar pago vinculante');
    await expect(state).toHaveText('Ejecutada');
    await expect(button('Ejecutar pago vinculante')).toHaveCount(0);
    await go(page, '/');
    await expect(page.getByTestId('personal-tasks').locator('a[href="/propuestas/1"]')).toHaveCount(0);
    await go(page, '/propuestas/1');
    const recipientDelta = await balance() - beforeBalance;
    const budgetDelta = await budget() - beforeBudget;
    expect(recipientDelta).toBe(1000000n);
    expect(budgetDelta).toBe(-1000000n);
    await page.screenshot({ path: 'test-results/binding-executed.png', fullPage: true });
    await writeFile('test-results/binding-report.json', JSON.stringify({
      executionTx: await page.getByTestId('transaction').getAttribute('data-hash'),
      executed: await revision(1n), noQuorum: await revision(2n), recipientDelta, budgetDelta,
    }, (_, v) => typeof v === 'bigint' ? String(v) : v, 2) + '\n');
  } finally {
    await rpc('evm_revert', [snapshot]);
  }
});
