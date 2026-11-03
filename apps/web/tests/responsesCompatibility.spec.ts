import { test, expect } from '@playwright/test';
test('Manifiesto 2 conserva Voting y muestra ausencia de registro institucional', async ({ page }) => {
  await page.goto('/consultas');
  await expect(page.getByTestId('voting-unavailable')).toHaveCount(0);
  // No consultation is required to detect the capability, and no ABI 3 call is made.
  await expect(page.getByText('No hay consultas abiertas ni históricas.')).toBeVisible();
  await expect(page.getByText('Registro institucional de respuestas no disponible en este despliegue.')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});
