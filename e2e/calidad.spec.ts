import type { Page } from '@playwright/test';
import { expect, test } from './soporte/prueba';
import { registrarCliente, servicioConDato } from './soporte/api';
import { esperarCodigo } from './soporte/buzon';
import { telefonoAleatorio } from './soporte/datos';
import { anchoDelDocumento, botonPagar, elegirServicio, ingresar, vigilarCsp } from './soporte/ui';

test('paginasPrincipalesSinViolacionesDeCsp', async ({ page }) => {
  const violacionesCsp = vigilarCsp(page);
  const [cliente, recarga] = await Promise.all([registrarCliente(), servicioConDato('TELEFONO')]);

  // La 404 se revisa con y sin sesión: es la única página que Next puede servir sin pasar por el layout de la zona.
  for (const ruta of ['/ingresar', '/registro', '/pagina-que-no-existe']) {
    await page.goto(ruta);
    await page.waitForLoadState('networkidle');
  }
  await ingresar(page, cliente.correo, cliente.password);
  for (const ruta of ['/catalogo', `/catalogo/${recarga.idServicio}`, '/historial', '/seguridad', '/pagina-que-no-existe']) {
    await page.goto(ruta);
    await page.waitForLoadState('networkidle');
  }
  // El QR de la app autenticadora es una imagen data: que la CSP debe permitir (img-src 'self' data:). Basta con
  // mostrarlo: sin confirmar el código la cuenta queda como estaba.
  await page.goto('/seguridad');
  await page.getByRole('button', { name: 'Activar app autenticadora' }).click();
  await expect(page.getByRole('img', { name: 'Código QR para tu app autenticadora' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  // Confirmación y resultado de una compra.
  await elegirServicio(page, recarga, telefonoAleatorio());
  await page.waitForLoadState('networkidle');
  await botonPagar(page).click();
  await expect(page).toHaveURL(/\/compra\/resultado/);
  await page.waitForLoadState('networkidle');

  expect(violacionesCsp()).toEqual([]);
});

test('pantallasSinDesplazamientoHorizontalA320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const [cliente, recarga] = await Promise.all([registrarCliente(), servicioConDato('TELEFONO')]);
  const revisar = async (nombre: string) => {
    await page.waitForLoadState('networkidle');
    expect(await anchoDelDocumento(page), `${nombre} a 320 px`).toBeLessThanOrEqual(320);
  };

  await page.goto('/ingresar');
  await revisar('/ingresar');
  await page.goto('/registro');
  await revisar('/registro');
  await ingresar(page, cliente.correo, cliente.password);
  await page.goto('/catalogo');
  await revisar('/catalogo');
  // Sin un producto elegido la confirmación redirige: se llega a ella como lo haría el cliente.
  await elegirServicio(page, recarga, telefonoAleatorio());
  await revisar('/compra/confirmacion');
  await page.goto(`/catalogo/${recarga.idServicio}`);
  await revisar('detalle del servicio');
  for (const ruta of ['/historial', '/seguridad']) {
    await page.goto(ruta);
    await revisar(ruta);
  }
});

/** Pulsa Tab hasta que el foco llegue al elemento que cumple `selector`; falla si no llega en `maximo` pasos. */
async function tabularHasta(page: Page, selector: string, maximo = 15): Promise<void> {
  for (let paso = 0; paso < maximo; paso += 1) {
    if (await page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector)) {
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw new Error(`El foco no llegó a ${selector} con el teclado`);
}

test('ingresoCompletoSoloConTeclado', async ({ page }) => {
  const cliente = await registrarCliente();
  await page.goto('/ingresar');

  await tabularHasta(page, '#correo');
  await page.keyboard.type(cliente.correo);
  await tabularHasta(page, '#password');
  await page.keyboard.type(cliente.password);
  const desde = new Date();
  await page.keyboard.press('Enter');

  await page.waitForURL('**/ingresar/verificacion');
  const codigo = await esperarCodigo(cliente.correo, desde);
  await tabularHasta(page, 'input[autocomplete="one-time-code"]');
  await page.keyboard.type(codigo);
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/\/catalogo$/);
});

test('catalogoSinPeticionesDuplicadasNiPrecargaDeFilas', async ({ page }) => {
  const cliente = await registrarCliente();
  await ingresar(page, cliente.correo, cliente.password);
  // El catálogo al que lleva el ingreso termina de cargar antes de empezar a contar.
  await page.waitForLoadState('networkidle');
  const consultas: string[] = [];
  const precargas: string[] = [];
  page.on('request', (peticion) => {
    const url = new URL(peticion.url());
    if (url.pathname === '/api/productos/consulta') {
      consultas.push(peticion.postData() ?? '');
    }
    if (/^\/catalogo\/\d+$/.test(url.pathname)) {
      precargas.push(url.pathname);
    }
  });

  await page.goto('/catalogo');
  await page.waitForLoadState('networkidle');

  // En producción no hay doble efecto de StrictMode: una sola consulta; y las filas no se precargan.
  expect(consultas).toHaveLength(1);
  expect(precargas).toEqual([]);
});
