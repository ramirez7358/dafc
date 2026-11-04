import { test, expect } from '@playwright/test';
test('Esquema 1: MVP público continúa sin inferir un módulo Voting', async ({ page }) => {
  await page.goto('/tesoreria');
  await expect(page.getByTestId('free')).toHaveText('530');
  await page.goto('/consultas');
  await expect(page.getByTestId('voting-unavailable')).toContainText('Módulo de consultas no disponible');
  await expect(page.getByTestId('consultation')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Proponer apertura', exact: true })).toHaveCount(0);
  await page.goto('/propuestas/1');
  await expect(page.getByText('Las propuestas vinculantes requieren un despliegue con manifiesto 5.')).toBeVisible();
  await page.goto('/campanas');
  await expect(page.getByTestId('project-1')).toContainText('Desembolsada');
});
