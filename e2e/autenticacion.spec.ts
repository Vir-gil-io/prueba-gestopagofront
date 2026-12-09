import { expect, test } from './soporte/prueba';
import { registrarCliente } from './soporte/api';
import { esperarCorreo } from './soporte/buzon';
import { ingresar } from './soporte/ui';

test('ingresaConCodigoPorCorreo', async ({ page }) => {
  const cliente = await registrarCliente();

  await ingresar(page, cliente.correo, cliente.password);

  await expect(page).toHaveURL(/\/catalogo$/);
  await expect(page.getByRole('region', { name: 'Tu cuenta' })).toContainText('$1,000.00');
});

test('restableceLaContrasenaOlvidadaConElCodigoDelCorreo', async ({ page }) => {
  const cliente = await registrarCliente();
  const nueva = `${cliente.password}7`;

  await page.goto('/ingresar');
  await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();
  await expect(page).toHaveURL(/\/ingresar\/recuperacion$/);
  await page.getByLabel('Correo', { exact: true }).fill(cliente.correo);
  const desde = new Date();
  await page.getByRole('button', { name: 'Enviar código' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'te enviamos un código de 6 dígitos' })).toBeFocused();

  const correo = await esperarCorreo(cliente.correo, /^Restablece tu contraseña/, desde);
  const codigo = /\b(\d{6})\b/.exec(correo.texto)?.[1] ?? '';
  await page.getByLabel('Código del correo').fill(codigo);
  await page.getByLabel('Contraseña nueva', { exact: true }).fill(nueva);
  await page.getByLabel('Confirma la contraseña nueva', { exact: true }).fill(nueva);
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click();

  await expect(page).toHaveURL(/\/ingresar\?motivo=CONTRASENA_RESTABLECIDA$/);
  await expect(page.getByRole('status')).toContainText('Listo, ya puedes entrar con tu nueva contraseña.');
  await ingresar(page, cliente.correo, nueva);
  await expect(page).toHaveURL(/\/catalogo$/);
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
