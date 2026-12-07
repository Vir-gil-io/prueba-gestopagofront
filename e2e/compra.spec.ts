import { expect, test } from './soporte/prueba';
import { registrarCliente, servicioConDato } from './soporte/api';
import { esperarCorreo } from './soporte/buzon';
import { escaparRegex, referenciaUnica, telefonoAleatorio } from './soporte/datos';
import { botonPagar, consultarBff, elegirServicio, ingresar, type Pagina } from './soporte/ui';

interface Cuenta {
  numeroCuenta: string;
  saldo: number;
}

test('compraAplicadaMuestraComprobanteYLlegaAlCorreo', async ({ page }) => {
  const [cliente, recarga] = await Promise.all([registrarCliente(), servicioConDato('TELEFONO')]);
  await ingresar(page, cliente.correo, cliente.password);
  await elegirServicio(page, recarga, telefonoAleatorio());

  const desde = new Date();
  await botonPagar(page).click();

  await expect(page).toHaveURL(/\/compra\/resultado/);
  await expect(page.getByRole('heading', { level: 1, name: 'Pago aplicado' })).toBeVisible();
  await expect(page.getByText(recarga.servicio).first()).toBeVisible();
  await esperarCorreo(cliente.correo, /^Comprobante de tu pago/, desde);
});

test('dobleClicRegistraUnSoloPago', async ({ page }) => {
  const [cliente, recarga] = await Promise.all([registrarCliente(), servicioConDato('TELEFONO')]);
  await ingresar(page, cliente.correo, cliente.password);
  await elegirServicio(page, recarga, telefonoAleatorio());

  await botonPagar(page).dblclick();

  await expect(page.getByRole('heading', { level: 1, name: 'Pago aplicado' })).toBeVisible();
  const pagos = await consultarBff<Pagina<unknown>>(page, '/pagos/consulta', { pagina: 0, tamanio: 10 });
  expect(pagos.totalElementos).toBe(1);
});

test('tiempoAgotadoTerminaEnVerificacionYLuegoSeAplica', async ({ page }) => {
  // sendTx se corta a los 3 s y confirmTx solo se permite después de 62 s: la prueba dura más de un minuto.
  test.slow();
  const [cliente, servicio] = await Promise.all([registrarCliente(), servicioConDato('REFERENCIA')]);
  await ingresar(page, cliente.correo, cliente.password);
  await elegirServicio(page, servicio, referenciaUnica('TIMEOUT'));

  await botonPagar(page).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Pago en verificación' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Tu saldo no se ha reintegrado')).toBeVisible();

  // La conciliación confirma la venta con confirmTx y el pago aparece en el historial (que solo muestra aplicados).
  const fila = page.getByRole('link', { name: new RegExp(escaparRegex(servicio.servicio)) });
  await expect(async () => {
    await page.goto('/historial');
    await expect(fila).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 120_000, intervals: [5_000] });
});

test('rechazoDelProveedorReintegraElSaldo', async ({ page }) => {
  const [cliente, servicio] = await Promise.all([registrarCliente(), servicioConDato('REFERENCIA')]);
  await ingresar(page, cliente.correo, cliente.password);
  await elegirServicio(page, servicio, referenciaUnica('RECHAZO02'));

  await botonPagar(page).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Pago rechazado' })).toBeVisible();
  const cuentas = await consultarBff<Pagina<Cuenta>>(page, '/cuentas/consulta', { pagina: 0, tamanio: 1 });
  const cuenta = cuentas.contenido[0];
  expect(cuenta?.saldo).toBe(1000);
  const reintegros = await consultarBff<Pagina<unknown>>(page, '/cuentas/movimientos/consulta', {
    numeroCuenta: cuenta?.numeroCuenta,
    tipo: 'REINTEGRO',
    pagina: 0,
    tamanio: 10,
  });
  expect(reintegros.totalElementos).toBe(1);
});
