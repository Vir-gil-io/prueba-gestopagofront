import type { Page, TestInfo } from '@playwright/test';
import { expect, ipAleatoria, test } from './soporte/prueba';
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

test('ejecutivoDaDeBajaAlClienteSinBorrarloYLoReactiva', async ({ page, browser }, testInfo) => {
  // Dos ingresos con código por correo; el del ejecutivo puede esperar hasta 60 s si la prueba anterior pidió uno.
  test.slow();
  const violacionesCsp = vigilarCsp(page);
  const cliente = await registrarCliente();
  await ingresar(page, EJECUTIVO.correo, EJECUTIVO.password, { reemplazar: 'si-hay-otra' });
  await expect(page).toHaveURL(/\/ejecutivo\/clientes$/);
  const tabla = page.getByRole('table', { name: 'Clientes' });
  const buscar = async () => {
    await page.getByLabel('Buscar por').selectOption('correo');
    await page.getByLabel('Correo', { exact: true }).fill(cliente.correo);
    await page.getByRole('button', { name: 'Buscar' }).click();
    await expect(tabla.getByRole('row')).toHaveCount(2);
  };
  await buscar();
  await tabla.getByRole('link', { name: /^Ver/ }).click();
  await expect(page).toHaveURL(/\/ejecutivo\/clientes\/\d+$/);

  await page.getByRole('button', { name: 'Dar de baja' }).click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo).toContainText('Sus datos, cuentas y movimientos se conservan.');
  await capturar(page, testInfo, 'baja-confirmacion');
  await dialogo.getByRole('button', { name: 'Dar de baja' }).click();

  await expect(page.getByText(/^Dimos de baja a .+\. Su información y su historial se conservan\.$/)).toBeVisible();
  await expect(page.getByText('Fecha de baja')).toBeVisible();
  await expect(page.getByText('Esta cuenta está inactiva; no se le puede abonar.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dar de baja' })).toHaveCount(0);
  await capturar(page, testInfo, 'baja-hecha');

  // No se borró: sigue en la búsqueda, marcado como dado de baja.
  await page.getByRole('link', { name: 'Volver a clientes' }).click();
  await buscar();
  await expect(tabla).toContainText('Dado de baja');

  // Y ya no puede entrar: Spring rechaza al usuario inactivo antes del segundo factor.
  const contexto = await browser.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': ipAleatoria() } });
  const delCliente = await contexto.newPage();
  await delCliente.goto('/ingresar');
  await delCliente.getByLabel('Correo', { exact: true }).fill(cliente.correo);
  await delCliente.getByLabel('Contraseña', { exact: true }).fill(cliente.password);
  await delCliente.getByRole('button', { name: 'Ingresar' }).click();
  await expect(delCliente.getByRole('alert').filter({ hasText: 'El usuario está inactivo' })).toBeVisible();
  await expect(delCliente).toHaveURL(/\/ingresar$/);

  // Reactivar: el cliente y su cuenta vuelven a operar, y entra con su misma contraseña.
  await tabla.getByRole('link', { name: /^Ver/ }).click();
  await page.getByRole('button', { name: 'Reactivar' }).click();
  await expect(page.getByRole('dialog')).toContainText('Las cuentas bloqueadas o canceladas no cambian.');
  await page.getByRole('dialog').getByRole('button', { name: 'Reactivar' }).click();
  await expect(page.getByText(/^Reactivamos a .+ y su cuenta\.$/)).toBeVisible();
  await expect(page.getByRole('region', { name: /^Cuenta \d{10}$/ }).getByLabel('Monto')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dar de baja' })).toBeVisible();
  await capturar(page, testInfo, 'reactivacion-hecha');
  await ingresar(delCliente, cliente.correo, cliente.password);
  await expect(delCliente).not.toHaveURL(/\/ingresar/);
  await contexto.close();

  expect(violacionesCsp()).toEqual([]);
});
