import type { Page, TestInfo } from '@playwright/test';
import { expect, test } from './soporte/prueba';
import { registrarCliente } from './soporte/api';
import { EJECUTIVO } from './soporte/entorno';
import { anchoDelDocumento, ingresar, vigilarCsp } from './soporte/ui';

/** Captura a 1280 y a 320 px para la revisión visual, y afirma que a 320 no hay desplazamiento horizontal. */
async function capturar(page: Page, testInfo: TestInfo, nombre: string): Promise<void> {
  for (const ancho of [1280, 320]) {
    await page.setViewportSize({ width: ancho, height: ancho === 320 ? 640 : 900 });
    const ruta = testInfo.outputPath(`${nombre}-${ancho}.png`);
    await page.screenshot({ path: ruta, fullPage: true });
    await testInfo.attach(`${nombre}-${ancho}`, { path: ruta, contentType: 'image/png' });
    if (ancho === 320) {
      expect(await anchoDelDocumento(page), `${nombre} a 320 px`).toBeLessThanOrEqual(320);
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

test('ejecutivoAbonaSaldoConConfirmacion', async ({ page }, testInfo) => {
  // El panel del ejecutivo tiene su propio layout: también se revisa que no viole la CSP.
  const violacionesCsp = vigilarCsp(page);
  const cliente = await registrarCliente();
  await ingresar(page, EJECUTIVO.correo, EJECUTIVO.password);
  await expect(page).toHaveURL(/\/ejecutivo\/clientes$/);

  await page.getByLabel('Buscar por').selectOption('correo');
  await page.getByLabel('Correo', { exact: true }).fill(cliente.correo);
  await page.getByRole('button', { name: 'Buscar' }).click();
  const tabla = page.getByRole('table', { name: 'Clientes' });
  await expect(tabla.getByRole('row')).toHaveCount(2);
  await capturar(page, testInfo, 'clientes');

  await tabla.getByRole('link', { name: /^Ver/ }).click();
  await expect(page).toHaveURL(/\/ejecutivo\/clientes\/\d+$/);
  const cuenta = page.getByRole('region', { name: /^Cuenta \d{10}$/ });
  await expect(cuenta.locator('[data-saldo]')).toContainText('$1,000.00');

  await cuenta.getByLabel('Monto').fill('250');
  await cuenta.getByLabel('Concepto').fill('Depósito en ventanilla');
  await expect(cuenta.getByRole('group', { name: 'Vista previa del abono' })).toContainText('$1,250.00');
  await capturar(page, testInfo, 'ficha');

  await cuenta.getByRole('button', { name: 'Abonar $250.00' }).click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo).toContainText('¿Abonar $250.00 a la cuenta');
  await expect(dialogo).toContainText('El saldo pasará de $1,000.00 a $1,250.00.');
  await dialogo.getByRole('button', { name: 'Abonar $250.00' }).click();

  await expect(page.getByText('Abonamos $250.00. Saldo nuevo: $1,250.00.')).toBeVisible();
  await expect(cuenta.locator('[data-saldo]')).toContainText('$1,250.00');
  await expect(cuenta.getByRole('table', { name: 'Últimos movimientos' })).toContainText('Depósito en ventanilla');

  await page.getByRole('link', { name: 'Abonos realizados' }).click();
  await expect(page).toHaveURL(/\/ejecutivo\/abonos$/);
  await expect(page.getByRole('table', { name: 'Abonos realizados' })).toContainText('$250.00');
  await capturar(page, testInfo, 'abonos');

  expect(violacionesCsp()).toEqual([]);
});
