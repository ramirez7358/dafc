import { test, expect } from '@playwright/test';
import { go, wallet, choose } from './helpers';

const routes = [['/', 'Inicio'], ['/tesoreria', 'Tesorería'], ['/decisiones', 'Decisiones'], ['/consejo', 'Consejo'], ['/socios', 'Socios'], ['/campanas', 'Campañas'], ['/consultas', 'Consultas'], ['/propuestas', 'Propuestas vinculantes'], ['/actividad', 'Actividad']];
test('Rutas públicas directas, recarga, historial, anclas y destinos explícitos', async ({ page }) => {
  for (const [path, title] of routes) {
    await page.goto(`${path}?origen=prueba`);
    await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeFocused();
    await expect(page).toHaveTitle(`${title} · DAFC`);
    await expect(page.locator('nav [aria-current="page"]')).toHaveAttribute('href', path);
    await expect(page.locator('.account-state')).toHaveAttribute('data-account', 'public');
    const content = path === '/' ? '.home-summary' : path === '/decisiones' ? '.decisions-page' : path === '/propuestas' ? '.binding-proposals'
      : path === '/actividad' ? '#historial' : `#${path.slice(1)}`;
    await expect(page.locator(`main > ${content}`)).toBeVisible();
    await page.reload(); await expect(page).toHaveURL(new RegExp('\\?origen=prueba$'));
    await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
  }
  await go(page, '/tesoreria'); await go(page, '/socios');
  await expect(page.getByText('Acciones concretas del club', { exact: true })).toHaveCount(0);
  await expect(page.locator('.people')).toBeVisible();
  await page.goBack(); await expect(page.getByTestId('free')).toHaveText('530');
  await page.goForward(); await expect(page.getByRole('heading', { level: 1, name: 'Socios', exact: true })).toBeFocused();
  await page.goto('/?origen=antiguo#historial'); await expect(page).toHaveURL(/\/actividad\?origen=antiguo$/);
  for (const path of ['/campanas/999', '/consultas/999', `/consejo/operaciones/0x${'ab'.repeat(32)}`]) {
    await page.goto(path); await expect(page.getByRole('heading', { level: 1 })).toContainText('Detalle de');
    await expect(page.getByText(/inexistente en la instancia validada/)).toBeVisible(); await expect(page.getByTestId('project-1')).toHaveCount(0); await expect(page.getByTestId('consultation')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Volver a la lista' })).toBeVisible();
  }
  for (const path of ['/campanas/0', '/consultas/1e3', '/consultas/01', '/consultas/' + '9'.repeat(78), '/consejo/operaciones/no-valido']) {
    await page.goto(path); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Identificador inválido');
  }
  await page.goto('/no-existe'); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Página no encontrada');
  await page.getByRole('link', { name: 'Volver al inicio' }).click(); await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Inicio' })).toBeFocused();
  await expect(page.locator('.account-state')).toHaveAttribute('data-account', 'public');
  await page.screenshot({ path: 'test-results/navigation-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await page.locator('.wallet button').boundingBox())!.width).toBeGreaterThanOrEqual(120);
  await page.screenshot({ path: 'test-results/navigation-public-mobile.png', fullPage: true });
});

test('Menú móvil por teclado, foco, cuenta/red conservadas y ancho 320–390', async ({ page }) => {
  await wallet(page); await page.goto('/'); await choose(page, 0);
  const lifecycle = () => page.evaluate(() => (window as unknown as { walletTest: { lifecycle(): unknown } }).walletTest.lifecycle());
  const before = await lifecycle();
  for (const [path] of routes) await go(page, path);
  expect(await lifecycle()).toEqual(before);
  expect((before as { listeners: unknown }).listeners).toEqual({ accountsChanged: 1, chainChanged: 1, disconnect: 1 });
  await go(page, '/');
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const walletButton = page.locator('.wallet button');
    expect((await walletButton.boundingBox())!.width).toBeGreaterThanOrEqual(120);
    const menu = page.getByRole('button', { name: 'Menú de navegación' });
    await menu.focus(); await menu.press('Enter'); await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await menu.press('Tab'); await expect(page.locator('nav a').first()).toBeFocused();
    await page.keyboard.press('Escape'); await expect(menu).toBeFocused(); await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await menu.press('Enter'); await page.locator('nav a[href="/"]').focus(); await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: 'Inicio', exact: true })).toBeFocused();
    await menu.focus(); await menu.press('Enter'); await page.locator('.navigation-transparency > summary').click(); await page.locator('nav a[href="/tesoreria"]').focus(); await page.keyboard.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('heading', { level: 1, name: 'Tesorería' })).toBeFocused();
    await expect(page.locator('.account-state')).toContainText('Consejero');
    await expect(page.getByRole('button', { name: 'Ejecutar pago', exact: true, includeHidden: true })).toBeDisabled();
    await go(page, '/');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/${width === 390 ? 'navigation-mobile' : 'navigation-320'}.png`, fullPage: true });
    if (width === 390) {
      await menu.click(); await page.screenshot({ path: 'test-results/navigation-menu.png', fullPage: true });
      await menu.click();
    }
  }
  await go(page, '/tesoreria'); await choose(page, 4);
  await expect(page.locator('.account-state')).toContainText('Socio');
  await page.evaluate(() => (window as unknown as { walletTest: { chain(s: string): void } }).walletTest.chain('0x1'));
  await expect(page.getByRole('alert')).toContainText('Red incorrecta');
  await go(page, '/campanas'); await expect(page.getByRole('alert')).toContainText('Red incorrecta');
  await go(page, '/tesoreria');
  await expect(page.getByRole('button', { name: 'Autorizar depósito', exact: true, includeHidden: true })).toBeDisabled();
  await page.evaluate(() => (window as unknown as { walletTest: { chain(s: string): void } }).walletTest.chain('0x7a69'));
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Autorizar depósito', exact: true, includeHidden: true })).toBeEnabled();
});


test('Menú por wallet, transparencia y accesos directos públicos', async ({ page }) => {
  await wallet(page); await page.goto('/');
  const primary = page.getByTestId('navigation-primary');
  await expect(page.getByTestId('navigation-profile')).toHaveText('Visitante');
  await expect(primary.locator('a[href="/consejo"]')).toHaveCount(0);
  await expect(primary.getByRole('link', { name: 'Asociarme', exact: true })).toBeVisible();
  await choose(page, 0);
  await expect(page.getByTestId('navigation-profile')).toHaveText('Consejo');
  await expect(primary.locator('a[href="/decisiones"]')).toBeVisible();
  await expect(primary.locator('a[href="/consejo"]')).toHaveCount(0);
  await expect(primary.locator('a[href="/tesoreria"]')).toHaveCount(0);
  await expect(page.getByTestId('profile-shortcuts')).toContainText('Revisar decisiones del consejo');
  await choose(page, 4);
  await expect(page.getByTestId('navigation-profile')).toHaveText('Socio');
  await expect(primary.getByRole('link', { name: 'Mi membresía', exact: true })).toBeVisible();
  await expect(primary.locator('a[href="/decisiones"]')).toBeVisible();
  await expect(primary.locator('a[href="/consultas"]')).toHaveCount(0);
  await expect(primary.locator('a[href="/consejo"]')).toHaveCount(0);
  await choose(page, 9);
  await expect(page.getByTestId('navigation-profile')).toHaveText('Visitante / donante');
  await expect(primary.locator('a[href="/consultas"]')).toHaveCount(0);
  await expect(primary.locator('a[href="/decisiones"]')).toHaveCount(0);
  await go(page, '/consejo');
  await expect(page.locator('nav [aria-current="page"]')).toHaveAttribute('href', '/consejo');
  await expect(page.getByRole('button', { name: 'Proponer acción', exact: true, includeHidden: true })).toBeDisabled();
});
