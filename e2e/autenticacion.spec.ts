import { expect, test } from './soporte/prueba';
import { registrarCliente } from './soporte/api';
import { ingresar } from './soporte/ui';

test('ingresaConCodigoPorCorreo', async ({ page }) => {
  const cliente = await registrarCliente();

  await ingresar(page, cliente.correo, cliente.password);

  await expect(page).toHaveURL(/\/catalogo$/);
  await expect(page.getByRole('region', { name: 'Tu cuenta' })).toContainText('$1,000.00');
});

test('paginaProtegidaSinSesionLlevaAIngresar', async ({ page }) => {
  for (const ruta of ['/catalogo', '/historial', '/compra/confirmacion', '/seguridad', '/ejecutivo/clientes']) {
    await page.goto(ruta);
    await expect(page, `sin sesión, ${ruta} debe llevar a ingresar`).toHaveURL(/\/ingresar/);
    await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible();
  }
});

test('cerrarSesionImpideVolverAtras', async ({ page }) => {
  const cliente = await registrarCliente();
  await ingresar(page, cliente.correo, cliente.password);
  await page.getByRole('link', { name: 'Historial' }).first().click();
  await page.waitForURL('**/historial');

  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/ingresar\?motivo=CIERRE/);

  await page.goBack();
  await expect(page).toHaveURL(/\/ingresar/);
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible();

  // La sesión se cerró en el servidor, no solo en el navegador.
  const estado = await page.evaluate(async () => {
    const respuesta = await fetch('/api/auth/sesion/consulta', { method: 'POST', headers: { 'X-Ventanilla': '1' } });
    return respuesta.status;
  });
  expect(estado).toBe(401);
});
