import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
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
      await page.getByLabel('Markdown del borrador').fill(markdown);
      await page.getByLabel('Categoría del pago').selectOption(category);
      await page.getByLabel('Destinatario del pago').fill(recipient);
      await page.getByLabel('Importe mock').fill('1');
      await button('Revisar bytes y pago').click();
      const review = page.getByRole('region', { name: 'Revisión del borrador' });
      await expect(review).toContainText('1000000 unidades mínimas');
      await expect(review).toContainText(recipient);
      expect((await revision(id)).state).toBe(0);
      await send('Congelar y abrir consejo');
      await page.getByRole('link', { name: `Propuesta #${id}`, exact: true }).click();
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
