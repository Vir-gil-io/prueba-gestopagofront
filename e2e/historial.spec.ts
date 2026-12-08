import { expect, test } from './soporte/prueba';
import { registrarCliente, servicioConDato } from './soporte/api';
import { escaparRegex, referenciaUnica, telefonoAleatorio } from './soporte/datos';
import { botonPagar, elegirServicio, ingresar } from './soporte/ui';

test('historialMuestraSoloLasComprasAplicadas', async ({ page }) => {
  const [cliente, recarga, servicio] = await Promise.all([
    registrarCliente(),
    servicioConDato('TELEFONO'),
    servicioConDato('REFERENCIA'),
  ]);
  await ingresar(page, cliente.correo, cliente.password);

  await elegirServicio(page, recarga, telefonoAleatorio());
  await botonPagar(page).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Pago aplicado' })).toBeVisible();

  await elegirServicio(page, servicio, referenciaUnica('RECHAZO02'));
  await botonPagar(page).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Pago rechazado' })).toBeVisible();

  await page.goto('/historial');
  const aplicada = page.getByRole('link', { name: new RegExp(escaparRegex(recarga.servicio)) });
  await expect(aplicada).toHaveCount(1);
  await expect(page.getByRole('link', { name: new RegExp(escaparRegex(servicio.servicio)) })).toHaveCount(0);

  await aplicada.click();
  await expect(page).toHaveURL(/\/historial\/\d+$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Detalle de la compra' })).toBeVisible();
  await expect(page.getByText(recarga.servicio).first()).toBeVisible();
  await expect(page.getByText('APLICADA').first()).toBeVisible();
});
