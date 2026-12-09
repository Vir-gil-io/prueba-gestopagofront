import { expect, type Page } from '@playwright/test';
import { MENSAJE_ESPERA_PRIMER_ENVIO } from '../../src/funcionalidades/autenticacion/mensajes';
import type { ServicioCatalogo } from './api';
import { esperarCodigo } from './buzon';

/**
 * Ingresa por la interfaz con el código por correo que el backend dejó en el buzón. Con `reemplazar`, espera el
 * diálogo de sesión activa y cierra la otra sesión; con `'si-hay-otra'`, la cierra solo si el diálogo aparece (el
 * ejecutivo es uno solo y otra prueba pudo dejar su sesión abierta).
 *
 * La espera entre envíos es por usuario: si otro ingreso del mismo usuario pidió un código hace menos de 60 s,
 * la pantalla lo explica y envía el código sola al terminar la espera. Devuelve si eso pasó.
 */
export async function ingresar(
  page: Page,
  correo: string,
  password: string,
  { reemplazar = false }: { reemplazar?: boolean | 'si-hay-otra' } = {},
): Promise<{ esperoPrimerEnvio: boolean }> {
  await page.goto('/ingresar');
  await page.getByLabel('Correo', { exact: true }).fill(correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  const desde = new Date();
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await page.waitForURL('**/ingresar/verificacion');
  const aviso = page.getByText(MENSAJE_ESPERA_PRIMER_ENVIO);
  await expect(aviso.or(page.getByText(/^Enviamos un código a /))).toBeVisible();
  const esperoPrimerEnvio = await aviso.isVisible();
  const codigo = await esperarCodigo(correo, desde, esperoPrimerEnvio ? 75_000 : 15_000);
  await page.getByLabel('Código de 6 dígitos').fill(codigo);
  await page.getByRole('button', { name: 'Verificar' }).click();
  if (reemplazar === true) {
    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole('button', { name: 'Cerrar la otra sesión y entrar' }).click();
  } else if (reemplazar === 'si-hay-otra') {
    const dialogo = page.getByRole('dialog', { name: 'Ya tienes una sesión abierta' });
    const fueraDeIngreso = () => !new URL(page.url()).pathname.startsWith('/ingresar');
    await expect.poll(async () => fueraDeIngreso() || (await dialogo.isVisible()), { timeout: 15_000 }).toBe(true);
    if (!fueraDeIngreso() && (await dialogo.isVisible())) {
      await dialogo.getByRole('button', { name: 'Cerrar la otra sesión y entrar' }).click();
    }
  }
  await page.waitForURL((url) => !url.pathname.startsWith('/ingresar'));
  return { esperoPrimerEnvio };
}

/**
 * Abre el detalle del servicio, elige el monto (o el concepto) y captura el dato que pide; termina en la
 * confirmación. En recargas toma el producto más barato de $200 o menos; en pagos de servicio, `monto`.
 */
export async function elegirServicio(
  page: Page,
  servicio: ServicioCatalogo,
  dato: string,
  monto = '150',
): Promise<void> {
  await page.goto(`/catalogo/${servicio.idServicio}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  if (servicio.tipoFront === 1) {
    const precios = servicio.productos.map((producto) => producto.precio);
    const elegido = precios.indexOf(Math.min(...precios.filter((precio) => precio <= 200)));
    await page.getByRole('group', { name: 'Elige el monto' }).getByRole('radio').nth(elegido).check();
  } else {
    if (servicio.productos.length > 1) {
      await page.getByRole('group', { name: '¿Qué vas a pagar?' }).getByRole('radio').first().check();
    }
    await page.getByLabel('Monto a pagar').fill(monto);
  }
  if (servicio.datoPago === 'TELEFONO') {
    await page.getByLabel('Número a recargar').fill(dato);
  } else if (servicio.datoPago === 'REFERENCIA') {
    await page.getByLabel('Referencia').fill(dato);
  }
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForURL('**/compra/confirmacion');
}

/** El botón principal de la confirmación ("Pagar $X"). */
export function botonPagar(page: Page) {
  return page.getByRole('button', { name: /^Pagar \$/ });
}

/**
 * Consulta el BFF desde la página, con la cookie de sesión del navegador, igual que la interfaz. Sirve para
 * afirmar lo que quedó en el servidor (pagos registrados, saldo) sin depender de cómo se dibuja.
 */
export async function consultarBff<T>(page: Page, ruta: string, cuerpo: unknown = {}): Promise<T> {
  return page.evaluate(
    async ({ ruta: destino, cuerpo: datos }) => {
      const respuesta = await fetch(`/api${destino}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Ventanilla': '1' },
        body: JSON.stringify(datos),
      });
      if (!respuesta.ok) {
        throw new Error(`${destino} respondió ${respuesta.status}`);
      }
      return respuesta.json();
    },
    { ruta, cuerpo },
  ) as Promise<T>;
}

export interface Pagina<T> {
  contenido: T[];
  totalElementos: number;
}

/** Ancho total del documento: mayor que el viewport significa desplazamiento horizontal. */
export function anchoDelDocumento(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth);
}

/**
 * Junta los mensajes de consola y los errores de la página desde ya; la función que devuelve da los que mencionan la
 * Content Security Policy (Chrome avisa así cada recurso o script que la CSP bloquea).
 */
export function vigilarCsp(page: Page): () => string[] {
  const mensajes: string[] = [];
  page.on('console', (mensaje) => mensajes.push(mensaje.text()));
  page.on('pageerror', (error) => mensajes.push(error.message));
  return () => mensajes.filter((mensaje) => /Content Security Policy/i.test(mensaje));
}
